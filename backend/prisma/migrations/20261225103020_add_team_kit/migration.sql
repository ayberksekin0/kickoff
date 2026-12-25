-- Sütun önce boş eklenir, var olan takımlar doldurulur, ancak ondan sonra zorunlu yapılır.
-- Tek adımda NOT NULL eklemek, içinde kadro olan bir veritabanında hata verirdi.
ALTER TABLE "Team" ADD COLUMN "kit" TEXT;
UPDATE "Team" SET "kit" = CASE "side" WHEN 'A' THEN 'kirmizi-beyaz' ELSE 'mavi-siyah' END;
ALTER TABLE "Team" ALTER COLUMN "kit" SET NOT NULL;
