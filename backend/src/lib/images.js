import multer from "multer";
import sharp from "sharp";
import { badRequest } from "../errors.js";

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 8, fieldSize: 1024 },
}).single("image");

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif"]);
const MAX_PIXELS = 50_000_000;
const MAX_FRAMES = 60;
const SIZE = 512;
const ANIMATED_SIZE = 256;

/**
 * Yüklenen dosyayı baştan, kare bir WebP olarak üretir. Uzantıya veya
 * Content-Type'a güvenilmez. Yeniden üretmek boyutu küçültür, dosyaya gizlenmiş
 * içeriği atar ve telefonun fotoğrafa yazdığı konum bilgisini (EXIF) siler.
 */
export async function processImage(file) {
  try {
    const options = { limitInputPixels: MAX_PIXELS };
    const meta = await sharp(file.buffer, options).metadata();
    if (!ALLOWED_FORMATS.has(meta.format)) throw new Error("unsupported format");

    const frames = Math.min(meta.pages ?? 1, MAX_FRAMES);
    const animated = frames > 1;
    let image = sharp(file.buffer, { ...options, pages: frames });
    if (!animated) image = image.rotate(); // EXIF yönünü piksellere uygula
    const size = animated ? ANIMATED_SIZE : SIZE;
    return await image.resize(size, size, { fit: "cover" }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw badRequest("Bu dosya açılamadı. JPG, PNG, WebP veya GIF yükleyebilirsin.");
  }
}

export function sendImage(res, data) {
  // Bir fotoğrafın adresindeki içerik hiç değişmez, o yüzden tarayıcı uzun süre saklayabilir.
  res.set("Cache-Control", "private, max-age=31536000, immutable");
  res.type("image/webp").send(Buffer.from(data));
}
