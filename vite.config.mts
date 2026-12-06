/// <reference types="vitest/config" />
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// package.json is the single source of the app version (web and desktop).
const pkg = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

// Content Security Policy for production builds only (the dev server needs inline
// scripts and a websocket for hot reload). Everything is bundled and served from
// our own origin: the web host, or app://trainer in the desktop app.
// style-src needs 'unsafe-inline' because the UI sets inline style attributes.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

const csp = (): Plugin => ({
  name: "pad-coach-csp",
  apply: "build",
  transformIndexHtml(html) {
    // Insert right after the charset tag, whatever its formatting (`<meta charset="utf-8">`
    // or `<meta charset="utf-8" />`). Fail the build rather than ship without a policy.
    const charset = /<meta\s+charset=["']?utf-8["']?\s*\/?>/i;
    if (!charset.test(html)) {
      throw new Error(
        "pad-coach-csp: no <meta charset> tag in index.html to anchor the CSP",
      );
    }
    return html.replace(
      charset,
      (tag) =>
        `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
    );
  },
});

export default defineConfig({
  // Relative base so the Electron app:// protocol and any static host (including a
  // sub-path) both resolve assets.
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    // Fixed so `npm run dev:desktop` knows where to find the dev server.
    port: 5173,
    strictPort: true,
  },
  build: {
    // Web build. The desktop entry compiles to dist/electron (see electron/tsconfig.json).
    outDir: "dist/web",
    sourcemap: true,
  },
  plugins: [
    csp(),
    VitePWA({
      // 'prompt': a new version waits until the user chooses to reload (see app.ts),
      // instead of reloading mid-lesson. app.ts registers the service worker itself.
      registerType: "prompt",
      injectRegister: false,
      // Icons are rendered from icons/icon.svg by `yarn icons` (scripts/icons.mjs).
      includeAssets: ["icons/*"],
      manifest: {
        name: "Pad Coach",
        short_name: "Pad Coach",
        description:
          "Learn the Maschine Mikro MK3 with a virtual controller, lessons, a quiz and MIDI support.",
        start_url: "./index.html",
        display: "standalone",
        background_color: "#0d0f12",
        theme_color: "#111317",
        icons: [
          {
            src: "icons/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
