import "dotenv/config";
import { z } from "zod";

// Eksik bir ayar, ilk istekte değil sunucu açılırken fark edilsin.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string("DATABASE_URL gerekli").min(1, "DATABASE_URL gerekli"),
  // Uygulamanın önündeki proxy sayısı. Yanlış olursa hız sınırı herkesi tek IP sanır.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Secure çerezler yalnızca HTTPS üzerinden gönderilir.
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Ayarlar geçersiz:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}
const env = parsed.data;

export const config = {
  isProduction: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  trustProxy: env.TRUST_PROXY,
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === "true" : env.NODE_ENV === "production",
};
