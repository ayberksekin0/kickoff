-- CreateEnum
CREATE TYPE "Side" AS ENUM ('A', 'B');

-- CreateTable
CREATE TABLE "Squad" (
    "id" UUID NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Squad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "squadId" UUID NOT NULL,
    "side" "Side" NOT NULL,
    "name" TEXT NOT NULL,
    "formation" TEXT NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("squadId","side")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" UUID NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,
    "photoId" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Placement" (
    "squadId" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "side" "Side" NOT NULL,
    "slot" INTEGER NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Placement_pkey" PRIMARY KEY ("squadId","playerId")
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" UUID NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Squad_ownerId_updatedAt_idx" ON "Squad"("ownerId", "updatedAt");

-- CreateIndex
CREATE INDEX "Player_photoId_idx" ON "Player"("photoId");

-- CreateIndex
CREATE UNIQUE INDEX "Player_ownerId_nameKey_key" ON "Player"("ownerId", "nameKey");

-- CreateIndex
CREATE INDEX "Placement_playerId_idx" ON "Placement"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "Placement_squadId_side_slot_key" ON "Placement"("squadId", "side", "slot");

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "Photo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Placement" ADD CONSTRAINT "Placement_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Placement" ADD CONSTRAINT "Placement_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
