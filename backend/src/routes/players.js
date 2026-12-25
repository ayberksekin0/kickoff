import { Router } from "express";
import { db } from "../db.js";
import { notFound } from "../errors.js";
import { sendImage } from "../lib/images.js";
import { checkId } from "../middleware/validate.js";
import { announceSquad } from "../realtime.js";
import { deleteUnusedPhoto } from "../services/squads.js";

export const playersRouter = Router();
playersRouter.param("playerId", checkId);

/** Bu tarayıcıdan daha önce yazılmış oyuncular, son kullanılan önce. */
playersRouter.get("/", async (req, res) => {
  const players = req.ownerId
    ? await db.player.findMany({
        where: { ownerId: req.ownerId },
        orderBy: { updatedAt: "desc" },
        select: { id: true, name: true, nickname: true, stats: true, rating: true, photoId: true },
      })
    : [];
  res.json({ players });
});

/** Oyuncuyu fotoğrafıyla birlikte, bulunduğu bütün kadrolardan siler. */
playersRouter.delete("/:playerId", async (req, res) => {
  const player = await db.player.findFirst({
    where: { id: req.params.playerId, ownerId: req.ownerId ?? "" },
    include: { placements: { select: { squadId: true } } },
  });
  if (!player) throw notFound("Bu oyuncu listende yok.");
  await db.$transaction(async (tx) => {
    await tx.player.delete({ where: { id: player.id } });
    await deleteUnusedPhoto(tx, player.photoId);
  });
  for (const { squadId } of player.placements) announceSquad(squadId);
  res.status(204).end();
});

export const photosRouter = Router();
photosRouter.param("photoId", checkId);

// Kadro linki herkese açık olduğundan fotoğraf da öyledir; adresi tahmin edilemez bir UUID'dir.
photosRouter.get("/:photoId", async (req, res) => {
  const photo = await db.photo.findUnique({ where: { id: req.params.photoId } });
  if (!photo) throw notFound("Fotoğraf bulunamadı.");
  sendImage(res, photo.data);
});
