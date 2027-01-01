import pg from "pg";
import { buildApp } from "./app.js";
import { dbConfig, httpPort } from "./config.js";

const db = new pg.Pool({ ...dbConfig, max: 10, query_timeout: 5000 });
const app = buildApp(db);

// Without this handler, a dropped idle connection would crash the process.
// Log only the message: the error object carries the whole database client.
db.on("error", (err) => app.log.error(`idle database connection failed: ${err.message}`));

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  app.log.info(`${signal} received, shutting down`);
  // Kubernetes sends SIGKILL after 30 seconds by default, so give up before that.
  setTimeout(() => process.exit(1), 20_000).unref();
  try {
    await app.close(); // stop accepting requests, finish the ones in progress
    await db.end();
    process.exit(0);
  } catch (err) {
    app.log.error(err, "shutdown failed");
    process.exit(1);
  }
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

await app.listen({ host: "0.0.0.0", port: httpPort });
