import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The Dev instance's server listens on 7790 unless overridden.
const serverTarget = `http://127.0.0.1:${process.env.K_FACTORY_PORT ?? 7790}`;
const login = process.env.K_FACTORY_ALLOWED_LOGIN;

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve("web/src") } },
  build: { outDir: "../dist/web", emptyOutDir: true, chunkSizeWarningLimit: 1000 },
  server: {
    proxy: {
      // Behind `tailscale serve` the login header is added for us; in dev the proxy adds it.
      "/api": {
        target: serverTarget,
        ws: true,
        headers: login ? { "Tailscale-User-Login": login } : undefined,
      },
    },
  },
});
