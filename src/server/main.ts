/** Runs the server for the instance the environment names (`config.ts`). */
import { loadConfig } from "./config.ts";
import { startServer } from "./server.ts";

const config = loadConfig();
if (config.allowedLogin === "") {
  console.warn(
    "k-factory: K_FACTORY_ALLOWED_LOGIN is not set, so every request is refused",
  );
}
const server = await startServer(config);
console.log(`k-factory: listening on http://127.0.0.1:${server.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void server.stop().then(() => process.exit(0));
  });
}
