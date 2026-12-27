// One-shot: mirror every remote asset referenced by src/assets/generated.ts into
// public/, so the game runs fully offline (required for the packaged desktop app).
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/assets/generated.ts");
let src = readFileSync(file, "utf8");
const bases = {
  MODEL_BASE: /const MODEL_BASE = "([^"]+)";/.exec(src)?.[1],
  CRY_BASE: /const CRY_BASE = "([^"]+)";/.exec(src)?.[1],
};
const jobs = new Map(); // url -> public-relative path
for (const m of src.matchAll(/\$\{(MODEL_BASE|CRY_BASE)\}\/([\w.-]+)/g)) {
  const dir = m[1] === "MODEL_BASE" ? "models/classic" : "audio/cries";
  jobs.set(`${bases[m[1]]}/${m[2]}`, `${dir}/${m[2]}`);
}
for (const m of src.matchAll(/"(https:\/\/r2-pub\.rork\.com\/generated-audio\/[^"]+\/([\w.-]+\.mp3))"/g)) {
  jobs.set(m[1], `audio/${m[2]}`);
}
let done = 0, bytes = 0; const failed = [];
const list = [...jobs];
async function worker() {
  for (;;) {
    const job = list.pop(); if (!job) return;
    const [url, rel] = job; const out = join(root, "public", rel);
    if (existsSync(out) && statSync(out).size > 0) { done++; bytes += statSync(out).size; continue; }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const magic = buf.subarray(0, 4).toString("latin1");
      if (rel.endsWith(".glb") && magic !== "glTF") throw new Error("not a GLB");
      mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, buf);
      done++; bytes += buf.length;
    } catch (e) { failed.push(`${url}: ${e.message}`); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`mirrored ${done}/${jobs.size} files, ${(bytes / 1048576).toFixed(1)} MB`);
if (failed.length) { console.error("FAILED:\n" + failed.join("\n")); process.exit(1); }
if (process.argv.includes("--rewrite")) {
  src = src
    .replace(/const MODEL_BASE = "[^"]+";/, 'const MODEL_BASE = `${LOCAL_BASE}models/classic`;')
    .replace(/const CRY_BASE = "[^"]+";/, 'const CRY_BASE = `${LOCAL_BASE}audio/cries`;')
    .replace(/"https:\/\/r2-pub\.rork\.com\/generated-audio\/[^"]+\/([\w.-]+\.mp3)"/g, "`${LOCAL_BASE}audio/$1`");
  writeFileSync(file, src);
  console.log("rewrote generated.ts to local paths");
}
