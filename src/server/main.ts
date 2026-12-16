/** Runs the server for the instance the environment names (`config.ts`). */
import { loadConfig } from "./config.ts";
import { startServer } from "./server.ts";
import { RefusedDatabase } from "./store-migrations.ts";
import { launchdUpdater } from "./updater.ts";

const config = loadConfig();
if (config.allowedLogin === "") {
  console.warn(
    "k-factory: K_FACTORY_ALLOWED_LOGIN is not set, so every request is refused",
  );
}
// Only the Installed instance has the hourly update's LaunchAgent to start (ticket 390).
const updater =
  process.env.K_FACTORY_INSTANCE === "installed" ? launchdUpdater() : undefined;
const server = await startServer(config, { updater }).catch((error: unknown) => {
  // Said in one line, for server.log: the Owner fixes this by hand (docs/setup.md, Updates).
  if (!(error instanceof RefusedDatabase)) throw error;
  console.error(`k-factory: ${error.message}`);
  process.exit(1);
});
console.log(`k-factory: listening on http://127.0.0.1:${server.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void server.stop().then(() => process.exit(0));
  });
}
