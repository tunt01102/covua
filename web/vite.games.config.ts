import fs from "fs";
import path from "path";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Builds one of the games that live beside chess:
 *
 *   BOARD_GAME=xiangqi bunx vite build --config vite.games.config.ts   -> dist-xiangqi/
 *   BOARD_GAME=go      bunx vite build --config vite.games.config.ts   -> dist-go/
 *   BOARD_GAME=cube    bunx vite build --config vite.games.config.ts   -> dist-cube/
 *
 * `@game/...` in the shared code points at that game's own folder in src/, so
 * no build carries another's rules, lessons or art. The two board games share
 * the chess game's interface; the cube school (src/cube) has its own.
 */
const GAMES = ["xiangqi", "go", "cube"] as const;
const game = process.env.BOARD_GAME ?? "";
if (!(GAMES as readonly string[]).includes(game)) throw new Error(`Set BOARD_GAME to one of: ${GAMES.join(", ")}`);

const here = __dirname;
// The cube school has no network play; its entry only keeps the table whole.
const RELAY_PORT = { xiangqi: 8788, go: 8789, cube: 8790 }[game as (typeof GAMES)[number]];
const RELAY_TARGET = process.env.MULTIPLAYER_TARGET ?? `http://localhost:${RELAY_PORT}`;

/** Folders of static files that a build needs besides its own public/. */
const SHARED: [from: string, to: string, only?: RegExp][] = [["public/audio", "audio"]];
// The voice that says the learner's name in English (tools/voice/fetch-model.mjs); the system's voice stands in for it.
if (fs.existsSync(path.join(here, "public/voice-model"))) SHARED.push(["public/voice-model", "voice-model"]);
if (game === "go") SHARED.push(["node_modules/onnxruntime-web/dist", "engine/ort", /^ort-wasm-simd-threaded\.(mjs|wasm)$/]);

function sharedFiles(): Plugin {
  return {
    name: "shared-static-files",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = decodeURIComponent((request.url ?? "").split("?")[0]);
        for (const [from, to, only] of SHARED) {
          if (!url.startsWith(`/${to}/`)) continue;
          const name = path.normalize(url.slice(to.length + 2));
          const file = path.join(here, from, name);
          if (name.startsWith("..") || (only && !only.test(name)) || !fs.existsSync(file)) continue;
          response.setHeader("content-type", { ".mp3": "audio/mpeg", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json" }[path.extname(name)] ?? "application/octet-stream");
          fs.createReadStream(file).pipe(response);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const out = path.join(here, `dist-${game}`);
      for (const [from, to, only] of SHARED) {
        fs.cpSync(path.join(here, from), path.join(out, to), {
          recursive: true,
          filter: (source) => fs.statSync(source).isDirectory() || !only || only.test(path.basename(source)),
        });
      }
    },
  };
}

/** The engines run on several threads, which browsers allow only on an isolated page. */
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
const proxy = {
  "/ws": { target: RELAY_TARGET, ws: true, changeOrigin: true },
  "/health": { target: RELAY_TARGET, changeOrigin: true },
};

export default defineConfig({
  root: path.join(here, "games", game),
  base: process.env.PUBLIC_BASE ?? "/",
  publicDir: "public",
  build: { outDir: path.join(here, `dist-${game}`), emptyOutDir: true },
  worker: { format: "es" },
  css: { postcss: here },
  server: { host: "::", port: 8081, headers, proxy, fs: { allow: [path.join(here, "..")] } },
  preview: { headers, proxy },
  define: { "import.meta.env.VITE_BOARD_GAME": JSON.stringify(game) },
  plugins: [react(), sharedFiles()],
  resolve: {
    alias: {
      "@game": path.join(here, "src", game),
      "@": path.join(here, "src"),
    },
  },
});
