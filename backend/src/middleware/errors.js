import multer from "multer";
import { AppError, notFound } from "../errors.js";

export function handleNotFound() {
  throw notFound();
}

// Express hata middleware'ini dört parametresinden tanır; next kullanılmasa da kalmalı.
export function handleErrors(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message, fields: error.fields });
  }
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res
      .status(tooLarge ? 413 : 400)
      .json({ error: tooLarge ? "Dosya çok büyük. En fazla 10 MB olabilir." : "Dosya yüklenemedi." });
  }
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Gönderilen JSON okunamadı." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Gönderilen veri çok büyük." });
  }

  // Beklenmeyen hatanın ayrıntısı loga gider, kullanıcıya gitmez.
  console.error(`${req.method} ${req.path}`, error);
  res.status(500).json({ error: "Bir şeyler ters gitti. Biraz sonra tekrar dene." });
}
