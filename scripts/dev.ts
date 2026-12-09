// `pnpm dev`: the Dev instance. Runs the server in watch mode and Vite side by side, and
// stops both together. The Dev instance keeps its data in ./.data, uses the tmux socket
// "k-factory-dev" and port 7790; Vite proxies /api to it. Set K_FACTORY_ALLOWED_LOGIN to the
// login Vite should send, since no `tailscale serve` adds it in dev.
import { spawn } from "node:child_process";

const env = {
  ...process.env,
  K_FACTORY_INSTANCE: "dev",
  K_FACTORY_ALLOWED_LOGIN: process.env.K_FACTORY_ALLOWED_LOGIN || "dev@example.com",
};
const children = [
  spawn("node", ["--watch", "src/server/main.ts"], { env, stdio: "inherit" }),
  spawn("pnpm", ["exec", "vite", "--host", "127.0.0.1"], { env, stdio: "inherit" }),
];

let exiting = false;
function shutdown(code: number): void {
  if (exiting) return;
  exiting = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
for (const child of children) child.on("exit", (code) => shutdown(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => shutdown(0));
