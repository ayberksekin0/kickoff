// Docker kurmadan gerçek bir PostgreSQL çalıştırır. Yalnızca geliştirme ve testler içindir.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { join } from "node:path";

export async function startPostgres({ databaseDir, port, persistent, database }) {
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    persistent,
    user: "kickoff",
    password: "kickoff",
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
    autoRehydrateSymlinks: true,
    onLog: () => {},
    onError: (error) => {
      const text = String(error);
      if (/FATAL|PANIC|could not/.test(text)) console.error(text);
    },
  });

  const isNew = !existsSync(join(databaseDir, "PG_VERSION"));
  if (isNew) await pg.initialise();
  await pg.start();
  if (isNew) await pg.createDatabase(database);

  return {
    url: `postgresql://kickoff:kickoff@127.0.0.1:${port}/${database}`,
    stop: () => pg.stop(),
  };
}
