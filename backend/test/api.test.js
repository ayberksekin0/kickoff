import { once } from "node:events";
import { createServer } from "node:http";
import sharp from "sharp";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { app } from "../src/app.js";
import { db } from "../src/db.js";
import { attachRealtime } from "../src/realtime.js";

afterAll(() => db.$disconnect());

/** Çerezini taşıyan ayrı bir tarayıcı gibi davranır. */
const browser = () => request.agent(app);

async function newSquad(agent = browser()) {
  const { body } = await agent.post("/api/squads").send({ title: "Salı maçı" }).expect(201);
  const url = `/api/squads/${body.squad.id}`;
  const put = (spot, fields, image) => {
    const req = agent.put(`${url}/players/${spot}`);
    for (const [key, value] of Object.entries(fields)) req.field(key, value);
    return image ? req.attach("image", image, "a.jpg") : req;
  };
  return { agent, id: body.squad.id, squad: body.squad, url, put };
}

const at = (squad, spot) => squad.players.find((p) => `${p.side}/${p.slot}` === spot);
const picture = (width = 900, height = 600) =>
  sharp({ create: { width, height, channels: 3, background: "#ff6a1a" } });

describe("kadro", () => {
  it("üyeliksiz kurulur; mevkiye ad ve puan yazılır, ortalama hesaplanır", async () => {
    const { put, squad } = await newSquad();
    expect(squad).toMatchObject({ canEdit: true, players: [] });
    expect(squad.teams.map((t) => t.average)).toEqual([null, null]);

    await put("A/0", { name: "Ahmet", rating: "8" }).expect(200);
    const { body } = await put("A/3", { name: "Mehmet", rating: "6.5" }).expect(200);
    expect(at(body.squad, "A/3")).toMatchObject({ name: "Mehmet", rating: 6.5, photoId: null });
    expect(body.squad.teams.map((t) => t.average)).toEqual([7.25, null]);
  });

  it("yanlış ad, puan ve yeri reddeder", async () => {
    const { put } = await newSquad();
    const empty = await put("A/1", { name: "  ", rating: "7" }).expect(400);
    expect(empty.body.fields.name).toBeTruthy();
    await put("A/1", { name: "Ali", rating: "11" }).expect(400);
    await put("A/1", { name: "Ali", rating: "abc" }).expect(400);
    await put("A/7", { name: "Ali", rating: "7" }).expect(400);
    await put("C/1", { name: "Ali", rating: "7" }).expect(400);
  });

  it("linki olan görür ama değiştiremez, kendine kopyalayabilir", async () => {
    const { url, put } = await newSquad();
    await put("A/1", { name: "Ali", rating: "7" }, await picture().jpeg().toBuffer()).expect(200);
    const friend = browser();

    const seen = await friend.get(url).expect(200);
    expect(seen.body.squad.canEdit).toBe(false);
    expect(JSON.stringify(seen.body)).not.toMatch(/owner/i);
    expect(seen.headers["set-cookie"]).toBeUndefined();

    await friend.patch(url).send({ title: "Ele geçirdim" }).expect(403);
    await friend.delete(url).expect(403);
    await friend.put(`${url}/players/A/1`).field("name", "X").field("rating", "1").expect(403);
    await friend.post(`${url}/move`).send({ from: { side: "A", slot: 1 }, to: { side: "B", slot: 1 } }).expect(403);
    await friend.post(`${url}/balance`).expect(403);

    const copy = await friend.post(`${url}/copy`).send({ title: "Benimki" }).expect(201);
    expect(copy.body.squad).toMatchObject({ canEdit: true, title: "Benimki" });
    expect(at(copy.body.squad, "A/1").name).toBe("Ali");

    // Kopyalayan kendi oyuncusunu silse de asıl kadrodaki fotoğraf yerinde kalır.
    const { photoId } = at(seen.body.squad, "A/1");
    await friend.delete(`/api/players/${at(copy.body.squad, "A/1").id}`).expect(204);
    await friend.get(`/api/photos/${photoId}`).expect(200);
    expect((await friend.get(url)).body.squad.players).toHaveLength(1);
  });

  it("silinen kadro bulunamaz", async () => {
    const { agent, url } = await newSquad();
    await agent.delete(url).expect(204);
    await agent.get(url).expect(404);
    await agent.get("/api/squads/abc").expect(400);
  });
});

describe("forma", () => {
  it("kadro kurulurken seçilir, sonradan değişir, kopyada korunur", async () => {
    const agent = browser();
    const create = (teams) => agent.post("/api/squads").send({ title: "Maç", teams });
    await create({ A: { kit: "pembe-gri" } }).expect(400);
    const { body } = await create({ A: { kit: "siyah-beyaz" } }).expect(201);
    expect(body.squad.teams.map((t) => t.kit)).toEqual(["siyah-beyaz", "mavi-siyah"]);

    const url = `/api/squads/${body.squad.id}`;
    await agent.patch(`${url}/teams/B`).send({ kit: "yok" }).expect(400);
    await agent.patch(`${url}/teams/B`).send({ kit: "bordo-mavi" }).expect(200);
    const copy = await browser().post(`${url}/copy`).send({ title: "Kopya" }).expect(201);
    expect(copy.body.squad.teams.map((t) => t.kit)).toEqual(["siyah-beyaz", "bordo-mavi"]);
  });

  it("varsayılan takımlar geçerli bir forma kullanır", async () => {
    const { body } = await browser().get("/api/setup").expect(200);
    for (const team of body.defaultTeams) {
      expect(body.kits.map((kit) => kit.id)).toContain(team.kit);
    }
  });
});

describe("oyuncu listesi", () => {
  it("gelmeyenin yerine başkası konur; yazılan oyuncu sonraki kadroda hazırdır", async () => {
    const agent = browser();
    const first = await newSquad(agent);
    await first.put("B/2", { name: "Ali", rating: "7" }).expect(200);
    const { body } = await first.put("B/2", { name: "Veli", rating: "8" }).expect(200);
    expect(body.squad.players.map((p) => p.name)).toEqual(["Veli"]);

    const pool = (await agent.get("/api/players").expect(200)).body.players;
    expect(pool.map((p) => p.name).sort()).toEqual(["Ali", "Veli"]);
    expect((await browser().get("/api/players")).body.players).toEqual([]);

    // Bu haftaki puan, geçen haftanın kadrosunu değiştirmez.
    const second = await newSquad(agent);
    const veli = pool.find((p) => p.name === "Veli");
    await second.put("A/5", { playerId: veli.id, name: "Veli", rating: "5" }).expect(200);
    expect(at((await agent.get(first.url)).body.squad, "B/2").rating).toBe(8);
  });

  it("aynı kişiyi iki yere koymaz, büyük-küçük harfe takılmaz", async () => {
    const { put } = await newSquad();
    await put("A/1", { name: "İsmail", rating: "7" }).expect(200);
    const { body } = await put("B/1", { name: "ismail", rating: "7" }).expect(409);
    expect(body.error).toMatch(/zaten kadroda/);
    await put("B/1", { name: "İsmail K.", rating: "7" }).expect(200);
  });

  it("ad düzeltilebilir ama başka bir oyuncunun adını alamaz", async () => {
    const { put } = await newSquad();
    await put("A/1", { name: "Ali", rating: "7" });
    const { body } = await put("A/2", { name: "Vli", rating: "7" });
    const { id } = at(body.squad, "A/2");
    await put("A/2", { playerId: id, name: "Ali", rating: "7" }).expect(409);
    const fixed = await put("A/2", { playerId: id, name: "Veli", rating: "7" }).expect(200);
    expect(at(fixed.body.squad, "A/2")).toMatchObject({ id, name: "Veli" });
  });

  it("başkasının oyuncusunu kullandırmaz ve sildirmez", async () => {
    const mine = await newSquad();
    const { body } = await mine.put("A/1", { name: "Ali", rating: "7" });
    const { id } = at(body.squad, "A/1");
    const other = await newSquad();
    await other.put("A/1", { playerId: id, name: "Ali", rating: "7" }).expect(404);
    await other.agent.delete(`/api/players/${id}`).expect(404);
  });
});

describe("saha", () => {
  it("diziliş değişince yerler korunur, oyuncular taşınır ve yer değiştirir", async () => {
    const { agent, url, put } = await newSquad();
    await put("A/6", { name: "Ali", rating: "7" });
    await put("B/0", { name: "Veli", rating: "8" });

    await agent.patch(`${url}/teams/A`).send({ formation: "9-9" }).expect(400);
    let { body } = await agent.patch(`${url}/teams/A`).send({ formation: "2-3-1" }).expect(200);
    expect(body.squad.teams.map((t) => t.formation)).toEqual(["2-3-1", "3-3"]);
    expect(at(body.squad, "A/6").name).toBe("Ali");

    const move = (from, to) =>
      agent.post(`${url}/move`).send({
        from: { side: from[0], slot: Number(from[2]) },
        to: { side: to[0], slot: Number(to[2]) },
      });
    ({ body } = await move("A/6", "B/0").expect(200));
    expect([at(body.squad, "B/0").name, at(body.squad, "A/6").name]).toEqual(["Ali", "Veli"]);
    ({ body } = await move("A/6", "A/1").expect(200));
    expect([at(body.squad, "A/1").name, at(body.squad, "A/6")]).toEqual(["Veli", undefined]);
    await move("A/5", "A/2").expect(404);
  });

  it("aynı yere aynı anda konan oyunculardan tam olarak biri kalır", async () => {
    const { agent, url, put } = await newSquad();
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, i) => put("A/1", { name: `Oyuncu ${i}`, rating: "7" })),
    );
    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(200));
    expect((await agent.get(url)).body.squad.players).toHaveLength(1);
  });

  it("takımları dengeler ve kalecileri ayırır", async () => {
    const { agent, url, put } = await newSquad();
    await agent.post(`${url}/balance`).expect(409);
    const spots = ["A/0", "A/1", "A/2", "A/3", "B/0", "B/1", "B/2", "B/3"];
    for (const [i, spot] of spots.entries()) await put(spot, { name: `O${i}`, rating: i < 4 ? "9" : "5" });
    const { body } = await agent.post(`${url}/balance`).expect(200);
    expect(body.squad.teams.map((t) => t.average)).toEqual([7, 7]);
    expect(["A/0", "B/0"].map((spot) => at(body.squad, spot).name).sort()).toEqual(["O0", "O4"]);
    expect(body.squad.players).toHaveLength(8);
  });
});

describe("oyuncu sayısı ve yedekler", () => {
  it("yedek ortalamaya girmez, dengelemede yerinde kalır, sahaya alınabilir", async () => {
    const { agent, url, put } = await newSquad();
    await put("A/0", { name: "Ali", rating: "8" }).expect(200);
    await put("B/0", { name: "Can", rating: "6" }).expect(200);
    let { body } = await put("A/11", { name: "Veli", rating: "2" }).expect(200);
    expect(body.squad.teams.map((t) => t.average)).toEqual([8, 6]);
    await put("A/16", { name: "X", rating: "2" }).expect(400);

    ({ body } = await agent.post(`${url}/balance`).expect(200));
    expect(at(body.squad, "A/11").name).toBe("Veli");
    ({ body } = await agent
      .post(`${url}/move`)
      .send({ from: { side: "A", slot: 11 }, to: { side: "A", slot: 4 } })
      .expect(200));
    expect(at(body.squad, "A/4").name).toBe("Veli");
  });

  it("azalınca oyuncular yedeğe geçer, artınca geri girer; yerler ve dizilişler sayıya uyar", async () => {
    const { agent, url, put } = await newSquad();
    for (let slot = 0; slot < 7; slot++) await put(`A/${slot}`, { name: `O${slot}`, rating: "6" }).expect(200);
    const setSize = (teamSize) => agent.patch(url).send({ teamSize });
    await setSize(9).expect(400);

    let { body } = await setSize(6).expect(200);
    expect(body.squad).toMatchObject({ teamSize: 6, title: "Salı maçı" });
    expect(body.squad.teams.map((t) => t.formation)).toEqual(["3-2", "3-2"]);
    expect(at(body.squad, "A/11").name).toBe("O6");
    await put("B/6", { name: "Fazla", rating: "6" }).expect(400);
    await agent.patch(`${url}/teams/A`).send({ formation: "3-3" }).expect(400);
    await agent
      .post(`${url}/move`)
      .send({ from: { side: "A", slot: 1 }, to: { side: "A", slot: 6 } })
      .expect(400);

    ({ body } = await setSize(8).expect(200));
    expect(at(body.squad, "A/6").name).toBe("O6");
    const copy = await browser().post(`${url}/copy`).send({ title: "Kopya" }).expect(201);
    expect(copy.body.squad.teamSize).toBe(8);
  });

  it("kadro istenen sayıyla kurulur, uymayan diziliş reddedilir", async () => {
    const create = (body) => browser().post("/api/squads").send({ title: "Maç", ...body });
    const { body } = await create({ teamSize: 5, teams: { A: { formation: "1-2-1" } } }).expect(201);
    expect(body.squad.teams.map((t) => t.formation)).toEqual(["1-2-1", "2-2"]);
    await create({ teamSize: 5, teams: { A: { formation: "3-3" } } }).expect(400);
  });
});

it("oyuncu kartı: lakap ve özellikler kaydedilir, gönderilmezse korunur, kopyaya geçer", async () => {
  const { put, url } = await newSquad();
  const save = async (fields) =>
    at((await put("A/1", { name: "Ali", rating: "7", ...fields }).expect(200)).body.squad, "A/1");
  expect(await save({})).toMatchObject({ nickname: null, stats: [] });
  const card = { nickname: "Duvar", stats: [50, 40, 60, 45, 99, 88] };
  expect(await save({ nickname: " Duvar ", stats: "50,40,60,45,99,88" })).toMatchObject(card);
  expect(await save({ rating: "8" })).toMatchObject(card);
  const copy = await browser().post(`${url}/copy`).send({ title: "Kopya" }).expect(201);
  expect(at(copy.body.squad, "A/1")).toMatchObject(card);

  await put("A/1", { name: "Ali", rating: "7", stats: "50,40" }).expect(400);
  await put("A/1", { name: "Ali", rating: "7", stats: "0,40,60,45,99,100" }).expect(400);
  expect(await save({ nickname: "", stats: "" })).toMatchObject({ nickname: null, stats: [] });
});

describe("fotoğraf", () => {
  it("kareye çevirir, konum bilgisini siler, eskisini temizler", async () => {
    const { agent, put } = await newSquad();
    const file = await picture()
      .withExif({ IFD3: { GPSLatitude: "41/1 0/1 0/1" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(file).metadata()).exif).toBeTruthy();
    const save = async (fields, image) =>
      at((await put("A/1", { name: "Ali", rating: "7", ...fields }, image).expect(200)).body.squad, "A/1");

    const first = await save({}, file);
    const image = await agent.get(`/api/photos/${first.photoId}`).buffer().expect(200);
    expect(image.headers["content-type"]).toBe("image/webp");
    const meta = await sharp(image.body).metadata();
    expect(meta).toMatchObject({ width: 512, height: 512 });
    expect(meta.exif).toBeUndefined();

    expect((await save({ rating: "9" })).photoId).toBe(first.photoId); // puan değişince foto kalır
    const second = await save({}, file);
    expect(second.photoId).not.toBe(first.photoId);
    await agent.get(`/api/photos/${first.photoId}`).expect(404);
    expect((await save({ removePhoto: "true" })).photoId).toBeNull();
    await agent.get(`/api/photos/${second.photoId}`).expect(404);
  });

  it("GIF hareketli kalır, görsel olmayan dosya reddedilir", async () => {
    const { agent, put } = await newSquad();
    const frames = await Promise.all(
      ["red", "green", "blue"].map((background) =>
        sharp({ create: { width: 60, height: 40, channels: 3, background } }).png().toBuffer(),
      ),
    );
    const gif = await sharp(frames, { join: { animated: true } }).gif().toBuffer();
    const { body } = await put("A/1", { name: "Ali", rating: "7" }, gif).expect(200);
    const image = await agent.get(`/api/photos/${at(body.squad, "A/1").photoId}`).buffer();
    expect((await sharp(image.body).metadata()).pages).toBe(3);

    await put("A/2", { name: "Veli", rating: "7" }, Buffer.from("<script>")).expect(400);
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    await put("A/2", { name: "Veli", rating: "7" }, svg).expect(400);
  });
});

it("linki açık tutanlara yalnızca kendi kadrosu değişince haber verir", async () => {
  const server = createServer(app);
  const close = attachRealtime(server);
  await once(server.listen(0), "listening");
  const watched = await newSquad();
  const other = await newSquad();
  const socket = new WebSocket(`ws://localhost:${server.address().port}/ws/${watched.id}`);
  await once(socket, "open");
  const messages = [];
  socket.on("message", (data) => messages.push(String(data)));

  await other.put("A/1", { name: "Ali", rating: "7" }).expect(200);
  const first = once(socket, "message");
  await watched.put("A/1", { name: "Ali", rating: "7" }).expect(200);
  await first;
  expect(messages).toEqual(["changed"]);

  socket.terminate();
  close();
  server.close();
});
