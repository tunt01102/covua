// Writes every recorded line of a game's school to reports/voice/, for
// tools/voice/record.mjs. Run with bun (it reads the TypeScript sources):
//   bun tools/voice/dump-lines.ts                                         (chess)
//   bun --tsconfig-override tsconfig.xiangqi.json tools/voice/dump-lines.ts
//   bun --tsconfig-override tsconfig.go.json tools/voice/dump-lines.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { GAME_ID } from "@game/messages";
import { FIXED_LINES, VOICES, textHash } from "../../src/core/narration";

const out = join(dirname(fileURLToPath(import.meta.url)), "../../reports/voice", GAME_ID === "chess" ? "" : GAME_ID, "lines.json");
mkdirSync(dirname(out), { recursive: true });
const lines = FIXED_LINES.map((line) => ({
  id: line.id,
  vi: { text: line.text.vi, hash: textHash(line.text.vi) },
  en: { text: line.text.en, hash: textHash(line.text.en) },
}));
writeFileSync(out, JSON.stringify({ voices: { vi: VOICES.vi.id, en: VOICES.en.id }, lines }, null, 2));
console.log(`${lines.length} lines -> ${out}`);
