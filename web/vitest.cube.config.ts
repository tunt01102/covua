import path from "path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/** Tests of the cube school, with `@game` pointing at it. */
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    // The method is proved on thousands of mixed cubes: seconds here, several times that on a small machine.
    testTimeout: 120_000,
    include: ["src/test/games/cube/**/*.test.{ts,tsx}"],
  },
  resolve: {
    alias: { "@game": path.resolve(__dirname, "./src/cube"), "@": path.resolve(__dirname, "./src") },
  },
});
