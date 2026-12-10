import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The Dev instance's server listens on 7790 unless overridden.
const serverTarget = `http://127.0.0.1:${process.env.K_FACTORY_PORT ?? 7790}`;
const login = process.env.K_FACTORY_ALLOWED_LOGIN;

/**
 * Preloads Geist's Latin file, the one every page draws with, so text doesn't wait on the
 * stylesheet to ask for it (ticket 123). Only a build knows the file's hashed name.
 */
function preloadGeist(): Plugin {
  return {
    name: "k-factory:preload-geist",
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle }) {
        const font = Object.keys(bundle ?? {}).find((name) =>
          /^assets\/geist-latin-wght-normal-[^/]+\.woff2$/.test(name),
        );
        if (!font) return [];
        return [
          {
            tag: "link",
            attrs: {
              rel: "preload",
              as: "font",
              type: "font/woff2",
              href: `/${font}`,
              crossorigin: "",
            },
            injectTo: "head",
          },
        ];
      },
    },
  };
}

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss(), preloadGeist()],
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
