import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The Dev instance's server listens on 7790 unless overridden.
const serverTarget = `http://127.0.0.1:${process.env.K_FACTORY_PORT ?? 7790}`;
const login = process.env.K_FACTORY_ALLOWED_LOGIN;

/**
 * Preloads the two font files every page draws with, so text doesn't wait on the stylesheet to
 * ask for them: Geist's Latin file for the UI (ticket 123), and Monaspace Neon's Regular for the
 * terminal (ticket 125). Only a build knows their hashed names.
 */
const PRELOADED_FONTS = [
  /^assets\/geist-latin-wght-normal-[^/]+\.woff2$/,
  /^assets\/MonaspaceNeon-Regular-[^/]+\.woff2$/,
];

function preloadFonts(): Plugin {
  return {
    name: "k-factory:preload-fonts",
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle }) {
        const files = Object.keys(bundle ?? {});
        return PRELOADED_FONTS.flatMap((pattern) => {
          const font = files.find((name) => pattern.test(name));
          return font
            ? [
                {
                  tag: "link",
                  attrs: {
                    rel: "preload",
                    as: "font",
                    type: "font/woff2",
                    href: `/${font}`,
                    crossorigin: "",
                  },
                  injectTo: "head" as const,
                },
              ]
            : [];
        });
      },
    },
  };
}

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss(), preloadFonts()],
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
