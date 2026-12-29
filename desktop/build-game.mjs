/**
 * Builds the installers of a game from its already built web files (web/dist-<game>).
 *
 *   node build-game.mjs xiangqi mac win
 *   node build-game.mjs go win
 *
 * macOS gets a universal .dmg (needs a Mac), Windows an NSIS .exe for x64 (from either system).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [game, ...targets] = process.argv.slice(2);
const FLAGS = { mac: ["--mac", "dmg", "--universal"], win: ["--win", "nsis", "--x64"] };

if (game !== "xiangqi" && game !== "go") throw new Error("first argument: xiangqi or go");
if (targets.length === 0 || targets.some((target) => !FLAGS[target])) throw new Error("then one or both of: mac win");
if (!existsSync(path.join(here, `../web/dist-${game}/index.html`))) throw new Error(`web/dist-${game} is missing: run "npm run build:web:${game}" first`);

for (const target of targets) {
  const builder = path.join(here, "node_modules/electron-builder/cli.js");
  const run = spawnSync(process.execPath, [builder, "--config", "electron-builder.games.cjs", ...FLAGS[target]], {
    cwd: here,
    stdio: "inherit",
    env: { ...process.env, BOARD_GAME: game },
  });
  if (run.status !== 0) process.exit(run.status ?? 1);
}
