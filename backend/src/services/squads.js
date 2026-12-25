import { db } from "../db.js";
import { badRequest, conflict, forbidden, notFound } from "../errors.js";
import {
  DEFAULT_FORMATIONS,
  DEFAULT_TEAM_SIZE,
  getFormation,
  isBench,
} from "../lib/formations.js";

export const DEFAULT_TEAMS = [
  { side: "A", name: "A Takımı", kit: "kirmizi-beyaz" },
  { side: "B", name: "B Takımı", kit: "mavi-siyah" },
];

const MAX_SQUADS = 300;
const MAX_PLAYERS = 500;

const average = (items) =>
  items.length ? items.reduce((sum, item) => sum + item.rating, 0) / items.length : null;

const include = {
  teams: { orderBy: { side: "asc" } },
  placements: {
    orderBy: [{ side: "asc" }, { slot: "asc" }],
    include: { player: { select: { name: true, nickname: true, stats: true, photoId: true } } },
  },
};

/** ownerId dışarı verilmez; istemci yalnızca düzenleyip düzenleyemeyeceğini bilir. */
function present(squad, ownerId) {
  return {
    id: squad.id,
    title: squad.title,
    teamSize: squad.teamSize,
    updatedAt: squad.updatedAt,
    canEdit: squad.ownerId === ownerId,
    teams: squad.teams.map(({ side, name, formation, kit }) => ({
      side,
      name,
      formation,
      kit,
      average: average(squad.placements.filter((item) => item.side === side && !isBench(item.slot))),
    })),
    players: squad.placements.map(({ playerId, side, slot, rating, player }) => ({
      id: playerId,
      side,
      slot,
      rating,
      ...player,
    })),
  };
}

export async function getSquad(id, ownerId) {
  const squad = await db.squad.findUnique({ where: { id }, include });
  if (!squad) throw notFound("Bu kadro bulunamadı. Silinmiş olabilir.");
  return present(squad, ownerId);
}

export async function listSquads(ownerId) {
  if (!ownerId) return [];
  const squads = await db.squad.findMany({
    where: { ownerId },
    orderBy: { updatedAt: "desc" },
    include,
  });
  return squads.map((squad) => present(squad, ownerId));
}

export function assertFormation(name, teamSize) {
  if (getFormation(name).size !== teamSize) throw badRequest("Bu diziliş oyuncu sayısına uymuyor.");
}

/** Yer, bu kadronun oyuncu sayısında var mı? */
export function assertSpot(squad, { slot }) {
  if (!isBench(slot) && slot >= squad.teamSize) throw badRequest("Sahada böyle bir yer yok.");
}

/** teams: varsayılan takımlardan farklı olan alanlar, ör. { A: { kit: "siyah-beyaz" } } */
export async function createSquad(ownerId, { title, teamSize = DEFAULT_TEAM_SIZE, teams = {} }) {
  const formation = DEFAULT_FORMATIONS[teamSize];
  const chosen = DEFAULT_TEAMS.map((team) => ({ ...team, formation, ...teams[team.side] }));
  for (const team of chosen) assertFormation(team.formation, teamSize);
  await assertRoomForSquad(db, ownerId);
  const squad = await db.squad.create({
    data: {
      ownerId,
      title,
      teamSize,
      teams: { create: chosen },
    },
  });
  return squad.id;
}

async function assertRoomForSquad(client, ownerId) {
  if ((await client.squad.count({ where: { ownerId } })) >= MAX_SQUADS) {
    throw conflict("Çok fazla kadron var. Yenisi için eskilerden birini sil.");
  }
}

/**
 * Kadroyu değiştiren her işlem buradan geçer: önce sahiplik kontrol edilir, sonra
 * satır kilitlenir. Kilit olmasa iki sekmeden aynı yere aynı anda konan iki
 * oyuncu birbirini ezebilirdi.
 */
export function changeSquad(id, ownerId, change) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Squad" WHERE id = ${id}::uuid FOR UPDATE`;
    const squad = await tx.squad.findUnique({ where: { id }, include });
    if (!squad) throw notFound("Bu kadro bulunamadı. Silinmiş olabilir.");
    if (squad.ownerId !== ownerId) throw forbidden();
    await change(tx, squad);
    await tx.squad.updateMany({ where: { id }, data: { updatedAt: new Date() } });
  });
}

export const nameKey = (name) => name.toLocaleLowerCase("tr");

/** Hiçbir oyuncunun kullanmadığı fotoğrafı siler. */
export async function deleteUnusedPhoto(tx, photoId) {
  if (photoId) await tx.photo.deleteMany({ where: { id: photoId, players: { none: {} } } });
}

/**
 * Bir yere oyuncu koyar ya da oradaki oyuncuyu günceller.
 * playerId verilirse listedeki o oyuncudur (adı da düzeltilebilir). Verilmezse aynı
 * adlı oyuncu listede aranır, yoksa eklenir. Gönderilmeyen lakap ve özellikler değişmez.
 */
export function placePlayer(squadId, ownerId, spot, { playerId, name, rating, nickname, stats, image, removePhoto }) {
  return changeSquad(squadId, ownerId, async (tx, squad) => {
    assertSpot(squad, spot);
    const key = nameKey(name);
    const sameName = await tx.player.findUnique({
      where: { ownerId_nameKey: { ownerId, nameKey: key } },
    });
    let player = sameName;
    if (playerId) {
      player = await tx.player.findFirst({ where: { id: playerId, ownerId } });
      if (!player) throw notFound("Bu oyuncu listende yok.");
      if (sameName && sameName.id !== player.id) {
        throw conflict(`Listende zaten bir ${sameName.name} var. Ayırt edecek bir ad yaz.`);
      }
    }

    const current = squad.placements.find((item) => item.playerId === player?.id);
    if (current && (current.side !== spot.side || current.slot !== spot.slot)) {
      throw conflict(`${player.name} zaten kadroda. Başka biriyse ayırt edecek bir ad yaz.`);
    }

    const oldPhotoId = player?.photoId;
    const data = { name, nameKey: key, rating, nickname, stats };
    if (image) data.photoId = (await tx.photo.create({ data: { data: image } })).id;
    else if (removePhoto) data.photoId = null;

    if (player) {
      await tx.player.update({ where: { id: player.id }, data });
      if ("photoId" in data) await deleteUnusedPhoto(tx, oldPhotoId);
    } else {
      if ((await tx.player.count({ where: { ownerId } })) >= MAX_PLAYERS) {
        throw conflict("Oyuncu listen dolu. Yenisi için eskilerden birini sil.");
      }
      player = await tx.player.create({ data: { ...data, ownerId } });
    }

    await tx.placement.deleteMany({ where: { squadId, ...spot } });
    await tx.placement.create({ data: { squadId, playerId: player.id, ...spot, rating } });
  });
}

/** Kadronun bir kopyasını, kopyalayan kişinin kendi oyuncu listesiyle kurar. */
export async function copySquad(sourceId, ownerId, title) {
  return db.$transaction(async (tx) => {
    const source = await tx.squad.findUnique({ where: { id: sourceId }, include });
    if (!source) throw notFound("Bu kadro bulunamadı. Silinmiş olabilir.");
    await assertRoomForSquad(tx, ownerId);

    const placements = [];
    for (const { side, slot, rating, playerId, player } of source.placements) {
      let id = playerId;
      if (source.ownerId !== ownerId) {
        const key = nameKey(player.name);
        const own = await tx.player.upsert({
          where: { ownerId_nameKey: { ownerId, nameKey: key } },
          update: {},
          create: { ownerId, nameKey: key, rating, ...player },
        });
        id = own.id;
      }
      placements.push({ playerId: id, side, slot, rating });
    }

    const copy = await tx.squad.create({
      data: {
        ownerId,
        title,
        teamSize: source.teamSize,
        teams: {
          create: source.teams.map(({ side, name, formation, kit }) => ({ side, name, formation, kit })),
        },
        placements: { create: placements },
      },
    });
    return copy.id;
  });
}
