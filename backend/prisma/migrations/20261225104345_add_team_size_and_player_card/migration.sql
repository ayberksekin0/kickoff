-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "nickname" TEXT,
ADD COLUMN     "stats" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- AlterTable
ALTER TABLE "Squad" ADD COLUMN     "teamSize" INTEGER NOT NULL DEFAULT 7;

