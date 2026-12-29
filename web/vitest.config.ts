import path from "path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["src/test/games/**", "src/**/*.browser.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@game": path.resolve(__dirname, "./src/chess"), "@": path.resolve(__dirname, "./src") },
  },
});
