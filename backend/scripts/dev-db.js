import { fileURLToPath } from "node:url";
import { startPostgres } from "./postgres.js";

const databaseDir = fileURLToPath(new URL("../.data/postgres", import.meta.url));
const { url } = await startPostgres({ databaseDir, port: 5433, persistent: true, database: "kickoff_kadro" });

console.log(`PostgreSQL hazır: ${url}`);
console.log("Durdurmak için Ctrl+C. Veriler backend/.data klasöründe kalır.");
