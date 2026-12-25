import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startPostgres } from "../scripts/postgres.js";

const freePort = () =>
  new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/** Testler her seferinde boş, geçici bir veritabanında çalışır; geliştirme verisine dokunmaz. */
export default async function setup() {
  const folder = mkdtempSync(join(tmpdir(), "kickoff-test-"));
  const postgres = await startPostgres({
    databaseDir: join(folder, "db"),
    port: await freePort(),
    persistent: false,
    database: "test",
  });
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: postgres.url,
  });
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "pipe" });

  return async () => {
    await postgres.stop();
    rmSync(folder, { recursive: true, force: true });
  };
}
