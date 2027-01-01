import { fileURLToPath } from "node:url";
import { runner } from "node-pg-migrate";
import { dbConfig } from "./config.js";

// Takes a database lock, so two runs at once can't clash.
const applied = await runner({
  databaseUrl: dbConfig,
  dir: fileURLToPath(new URL("../migrations", import.meta.url)),
  direction: "up",
  migrationsTable: "pgmigrations",
});
console.log(`Migrations applied: ${applied.length}`);
