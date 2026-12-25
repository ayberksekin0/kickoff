import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { config } from "./config.js";

export const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
  // Aynı maça yüklenen istekler sırayla işlenir; sıradakilere beklemeleri için süre tanı.
  transactionOptions: { maxWait: 10_000, timeout: 15_000 },
});
