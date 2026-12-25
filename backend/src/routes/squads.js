import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config } from "../config.js";
import { badRequest, conflict, notFound } from "../errors.js";
import { assignSlots, splitTeams } from "../lib/balance.js";
import {
  BENCH_SLOTS,
  DEFAULT_FORMATIONS,
  FORMATION_NAMES,
  getFormation,
  isBench,
  TEAM_SIZES,
} from "../lib/formations.js";
import { processImage, uploadImage } from "../lib/images.js";
import { KIT_IDS } from "../lib/kits.js";
import { resizeTeam } from "../lib/lineup.js";
import { ensureOwner } from "../middleware/owner.js";
import { checkId, parseBody } from "../middleware/validate.js";
import { announceSquad } from "../realtime.js";
import {
  assertFormation,
  assertSpot,
  changeSquad,
  copySquad,
  createSquad,
  getSquad,
  listSquads,
  placePlayer,
} from "../services/squads.js";

export const squadsRouter = Router();
squadsRouter.param("squadId", checkId);

// Üyelik olmadığı için kötüye kullanımı yavaşlatan tek şey bu sınırlar.
const limit = (max, windowMinutes) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { error: "Çok fazla işlem yaptın. Biraz sonra tekrar dene." },
  });
const createLimit = limit(40, 60);
const changeLimit = limit(600, 15);

const title = z.string("Kadroya bir ad ver.").trim().min(1, "Kadroya bir ad ver.").max(60, "Ad çok uzun.");
const side = z.enum(["A", "B"], "Takım seçmelisin.");
// Kadronun kendi oyuncu sayısına uyup uymadığına assertSpot bakar.
const slot = z.coerce
  .number()
  .int()
  .refine((value) => (value >= 0 && value < Math.max(...TEAM_SIZES)) || BENCH_SLOTS.includes(value));
const teamSize = z.literal(TEAM_SIZES, "Takımlar 5 ile 8 kişi arasında olabilir.");
const teamSchema = z.object({
  name: z.string().trim().min(1, "Takıma bir ad ver.").max(24, "Takım adı çok uzun.").optional(),
  formation: z.enum(FORMATION_NAMES, "Böyle bir diziliş yok.").optional(),
  kit: z.enum(KIT_IDS, "Böyle bir forma yok.").optional(),
});
const squadSchema = z.object({
  title,
  teamSize: teamSize.optional(),
  teams: z.object({ A: teamSchema, B: teamSchema }).partial().optional(),
});

const spotSchema = z.object({ side, slot });

/** Adresteki /A/3 gibi yeri okur. */
function readSpot(req) {
  const spot = spotSchema.safeParse(req.params);
  if (!spot.success) throw badRequest("Sahada böyle bir yer yok.");
  return spot.data;
}

/** Değişikliği duyurur ve kadronun son halini döndürür. */
async function respond(req, res, squadId, status = 200) {
  announceSquad(squadId);
  res.status(status).json({ squad: await getSquad(squadId, req.ownerId) });
}

squadsRouter.get("/", async (req, res) => {
  res.json({ squads: await listSquads(req.ownerId) });
});

squadsRouter.post("/", createLimit, ensureOwner, async (req, res) => {
  const body = parseBody(squadSchema, req);
  await respond(req, res, await createSquad(req.ownerId, body), 201);
});

squadsRouter.get("/:squadId", async (req, res) => {
  res.json({ squad: await getSquad(req.params.squadId, req.ownerId) });
});

/** Linki olan herkes kendine bir kopya çıkarabilir. */
squadsRouter.post("/:squadId/copy", createLimit, ensureOwner, async (req, res) => {
  const body = parseBody(z.object({ title }), req);
  await respond(req, res, await copySquad(req.params.squadId, req.ownerId, body.title), 201);
});

squadsRouter.use("/:squadId", changeLimit);

squadsRouter.patch("/:squadId", async (req, res) => {
  const { squadId } = req.params;
  const data = parseBody(z.object({ title, teamSize }).partial(), req);
  await changeSquad(squadId, req.ownerId, async (tx, squad) => {
    if (data.teamSize && data.teamSize !== squad.teamSize) await resize(tx, squad, data.teamSize);
    await tx.squad.update({ where: { id: squadId }, data });
  });
  await respond(req, res, squadId);
});

/** Oyuncu sayısı değişince diziliş de değişir; açıkta kalan oyuncular yedeğe geçer. */
async function resize(tx, squad, newSize) {
  const placements = squad.teams.flatMap(({ side, name }) => {
    const players = squad.placements.filter((p) => p.side === side);
    const resized = resizeTeam(players, squad.teamSize, newSize);
    if (!resized) throw conflict(`${name} yedek kulübesinde yer yok. Önce birini kadrodan çıkar.`);
    return resized;
  });
  await tx.team.updateMany({
    where: { squadId: squad.id },
    data: { formation: DEFAULT_FORMATIONS[newSize] },
  });
  await replacePlacements(tx, squad.id, placements);
}

squadsRouter.delete("/:squadId", async (req, res) => {
  const { squadId } = req.params;
  await changeSquad(squadId, req.ownerId, (tx) => tx.squad.delete({ where: { id: squadId } }));
  announceSquad(squadId);
  res.status(204).end();
});

/** Numaralar defanstan forveta sıralı: diziliş değişince oyuncular yerini korur, koordinatlar değişir. */
squadsRouter.patch("/:squadId/teams/:side", async (req, res) => {
  const { squadId } = req.params;
  const parsedSide = side.safeParse(req.params.side);
  if (!parsedSide.success) throw notFound();
  const data = parseBody(teamSchema, req);
  await changeSquad(squadId, req.ownerId, async (tx, squad) => {
    if (data.formation) assertFormation(data.formation, squad.teamSize);
    await tx.team.update({ where: { squadId_side: { squadId, side: parsedSide.data } }, data });
  });
  await respond(req, res, squadId);
});

// Form verisi olarak gelir (fotoğraf yüzünden), o yüzden sayılar metindir.
const playerSchema = z.object({
  playerId: z.uuid().optional(),
  name: z.string("Oyuncunun adını yaz.").trim().min(1, "Oyuncunun adını yaz.").max(30, "Ad en fazla 30 karakter olabilir."),
  rating: z.coerce
    .number("Puan 1 ile 10 arasında olmalı.")
    .min(1, "Puan en az 1 olabilir.")
    .max(10, "Puan en fazla 10 olabilir.")
    .transform((value) => Math.round(value * 10) / 10),
  nickname: z
    .string()
    .trim()
    .max(24, "Lakap en fazla 24 karakter olabilir.")
    .transform((value) => value || null)
    .optional(),
  // "70,65,80,72,55,60"; boş metin otomatiğe döndürür.
  stats: z
    .string()
    .regex(/^([1-9]\d?(,[1-9]\d?){5})?$/, "Özellikler 1 ile 99 arasında altı sayı olmalı.")
    .transform((value) => (value ? value.split(",").map(Number) : []))
    .optional(),
  removePhoto: z.stringbool().default(false),
});

const ownersOnly = async (req, res, next) => {
  // Yetkisiz birinin dosyası hiç belleğe alınmasın; kesin kontrol kilit altında tekrar yapılır.
  const squad = await getSquad(req.params.squadId, req.ownerId);
  if (!squad.canEdit) return changeSquad(req.params.squadId, req.ownerId, () => {});
  next();
};

squadsRouter.put("/:squadId/players/:side/:slot", ownersOnly, uploadImage, async (req, res) => {
  const spot = readSpot(req);
  const body = parseBody(playerSchema, req);
  const image = req.file && (await processImage(req.file));
  await placePlayer(req.params.squadId, req.ownerId, spot, { ...body, image });
  await respond(req, res, req.params.squadId);
});

/** Yeri boşaltır. Oyuncu listede kalır, sonraki hafta tekrar seçilebilir. */
squadsRouter.delete("/:squadId/players/:side/:slot", async (req, res) => {
  const { squadId } = req.params;
  const spot = readSpot(req);
  await changeSquad(squadId, req.ownerId, (tx) => tx.placement.deleteMany({ where: { squadId, ...spot } }));
  await respond(req, res, squadId);
});

/** Oyuncuyu taşır. Gittiği yer doluysa iki oyuncu yer değiştirir. */
squadsRouter.post("/:squadId/move", async (req, res) => {
  const { squadId } = req.params;
  const { from, to } = parseBody(z.object({ from: spotSchema, to: spotSchema }), req);
  await changeSquad(squadId, req.ownerId, async (tx, squad) => {
    const at = (spot) => squad.placements.find((p) => p.side === spot.side && p.slot === spot.slot);
    const moving = at(from);
    const occupant = at(to);
    assertSpot(squad, to);
    if (!moving) throw notFound("Taşınacak oyuncu bulunamadı.");
    if (moving === occupant) return;
    await replacePlacements(tx, squadId, [
      { ...moving, ...to },
      ...(occupant ? [{ ...occupant, ...from }] : []),
    ]);
  });
  await respond(req, res, squadId);
});

/** Sil ve yeniden yaz: tek tek güncellense (squadId, side, slot) tekilliği ara adımda çakışırdı. */
async function replacePlacements(tx, squadId, placements) {
  await tx.placement.deleteMany({
    where: { squadId, playerId: { in: placements.map((p) => p.playerId) } },
  });
  await tx.placement.createMany({
    data: placements.map(({ playerId, side, slot, rating }) => ({ squadId, playerId, side, slot, rating })),
  });
}

/** Sahadaki oyuncuları, ortalamalar en yakın olacak şekilde iki takıma dağıtır. Yedekler yerinde kalır. */
squadsRouter.post("/:squadId/balance", async (req, res) => {
  const { squadId } = req.params;
  await changeSquad(squadId, req.ownerId, async (tx, squad) => {
    const onPitch = squad.placements.filter((p) => !isBench(p.slot));
    if (onPitch.length < 2) throw conflict("Dengelemek için en az 2 oyuncu gerekir.");
    const formationOf = Object.fromEntries(squad.teams.map((team) => [team.side, team.formation]));
    // Herkes şu an oynadığı hatta kalmaya çalışır; kaleciler ayrı takımlara düşer.
    const players = onPitch.map((p) => ({
      id: p.playerId,
      rating: p.rating,
      position: getFormation(formationOf[p.side]).slots[p.slot].role,
    }));
    const split = splitTeams(players);
    await replacePlacements(
      tx,
      squadId,
      ["A", "B"].flatMap((side, index) =>
        assignSlots(split[index], formationOf[side]).map(({ id, rating, slot }) => ({
          playerId: id,
          rating,
          side,
          slot,
        })),
      ),
    );
  });
  await respond(req, res, squadId);
});
