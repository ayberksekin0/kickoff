import { createServer } from "node:http";
import { app } from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";
import { attachRealtime } from "./realtime.js";

const server = createServer(app);
const closeRealtime = attachRealtime(server);

server.listen(config.port, () => {
  console.log(`Kickoff API: http://localhost:${config.port}`);
});

// Yeni sürüm yayınlanırken platform SIGTERM gönderir: süren istekler bitsin, sonra kapan.
function shutdown() {
  closeRealtime();
  server.close(async () => {
    await db.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
