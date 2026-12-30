import path from "path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/** Tests of one board game with `@game` pointing at it: BOARD_GAME=xiangqi|go. */
const game = process.env.BOARD_GAME ?? "";
if (!["xiangqi", "go"].includes(game)) throw new Error("Set BOARD_GAME to xiangqi or go");

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    // Some lessons are proved by reading every line of play: seconds here, several times that on a small machine.
    testTimeout: 60_000,
    include: [`src/test/games/shared/**/*.test.{ts,tsx}`, `src/test/games/${game}/**/*.test.{ts,tsx}`],
  },
  define: { "import.meta.env.VITE_BOARD_GAME": JSON.stringify(game) },
  resolve: {
    alias: { "@game": path.resolve(__dirname, "./src", game), "@": path.resolve(__dirname, "./src") },
  },
});
