import { createHash, randomBytes } from "node:crypto";
import { config } from "../config.js";

const COOKIE = "kickoff_owner";
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, // JavaScript okuyamaz
  sameSite: "lax", // başka sitelerden gelen değiştirme isteklerine eklenmez (CSRF koruması)
  secure: config.cookieSecure,
  path: "/",
  maxAge: YEAR_MS,
};

/**
 * Üyelik yok; kadroyu kuran tarayıcıyı rastgele bir anahtardan tanırız.
 * Veritabanına anahtarın kendisi değil özeti yazılır: veritabanı sızsa bile
 * kimse başkasının kadrosunu düzenleyemez.
 */
const hash = (key) => createHash("sha256").update(key).digest("hex");

export function readOwner(req, res, next) {
  const key = req.cookies[COOKIE];
  req.ownerId = typeof key === "string" && key.length >= 40 ? hash(key) : null;
  next();
}

/** İlk kadrosunu kuran tarayıcıya anahtar verir. Yalnızca bakanlara çerez konmaz. */
export function ensureOwner(req, res, next) {
  if (!req.ownerId) {
    const key = randomBytes(32).toString("base64url");
    res.cookie(COOKIE, key, cookieOptions);
    req.ownerId = hash(key);
  }
  next();
}
