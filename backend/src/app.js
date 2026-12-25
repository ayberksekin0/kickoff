import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { db } from "./db.js";
import {
  BENCH_SLOTS,
  DEFAULT_FORMATIONS,
  DEFAULT_TEAM_SIZE,
  FORMATIONS,
  TEAM_SIZES,
} from "./lib/formations.js";
import { KITS } from "./lib/kits.js";
import { handleErrors, handleNotFound } from "./middleware/errors.js";
import { readOwner } from "./middleware/owner.js";
import { photosRouter, playersRouter } from "./routes/players.js";
import { squadsRouter } from "./routes/squads.js";
import { DEFAULT_TEAMS } from "./services/squads.js";

export const app = express();

app.set("trust proxy", config.trustProxy);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "blob:"],
        upgradeInsecureRequests: config.cookieSecure ? [] : null,
      },
    },
    strictTransportSecurity: config.cookieSecure,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: "50kb" }));

const api = express.Router();

api.get("/health", async (req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});
// Arayüzün sahayı çizmek için bilmesi gereken, değişmeyen seçenekler.
api.get("/setup", (req, res) => {
  res.json({
    formations: FORMATIONS,
    teamSizes: TEAM_SIZES,
    defaultTeamSize: DEFAULT_TEAM_SIZE,
    defaultFormations: DEFAULT_FORMATIONS,
    benchSlots: BENCH_SLOTS,
    kits: KITS,
    defaultTeams: DEFAULT_TEAMS,
  });
});

api.use("/photos", photosRouter);
api.use(readOwner);
api.use("/squads", squadsRouter);
api.use("/players", playersRouter);
api.use(handleNotFound);

app.use("/api", api);

// Yayında arayüzü de bu sunucu verir: tek adres olduğu için CORS gerekmez.
const frontend = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
if (config.isProduction && existsSync(frontend)) {
  app.use(
    express.static(frontend, {
      setHeaders: (res, path) => {
        // Vite dosya adına içerik özeti ekler; index.html ise her seferinde taze olmalı.
        const hashed = path.includes("/assets/");
        res.set("Cache-Control", hashed ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );
  // /k/123 gibi adresler sunucuda yok, React Router'da var.
  app.get("/{*path}", (req, res) => {
    // Kadrolarda gerçek isimler var; linki bilen görsün ama arama motorları bulmasın.
    if (req.path.startsWith("/k/")) res.set("X-Robots-Tag", "noindex");
    res.set("Cache-Control", "no-cache").sendFile("index.html", { root: frontend });
  });
}

app.use(handleErrors);
