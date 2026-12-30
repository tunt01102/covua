// Records the chess school's spoken lines as clips in public/voice/<lang>/.
//
//   bun tools/voice/dump-lines.ts            (first: export the lines)
//   node tools/voice/record.mjs --lang vi    (Vietnamese, voice "Nữ · Bắc · Tin tức")
//   node tools/voice/record.mjs --lang en    (English, Kokoro voice "af_heart")
//
// --game xiangqi, go or cube records that game's school instead: its clips go
// to games/<game>/public/voice/ and its manifest to src/<game>/.
//
// Only lines whose text changed since the last recording (or whose file is
// missing) are recorded again; --force redoes all, --only <id> picks one.
//
// Vietnamese comes from a MediaForge service on this machine (MEDIAFORGE_URL,
// default http://127.0.0.1:8765). English is synthesised in-process by
// kokoro-js. Both are levelled to the same loudness and stored as mono MP3.
// The manifest (src/assets/voiceManifest.json) ties each clip to the hash of
// the sentence it says; src/test/narration.test.ts fails when they drift.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "../..");
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const lang = flag("--lang");
const only = flag("--only");
const force = args.includes("--force");
const game = flag("--game");
if (game && !["xiangqi", "go", "cube"].includes(game)) throw new Error("--game is xiangqi, go or cube; leave it out for chess");
if (lang !== "vi" && lang !== "en") throw new Error("pass --lang vi or --lang en");

const reports = join(web, "reports/voice", game ?? "");
const { voices, lines } = JSON.parse(readFileSync(join(reports, "lines.json"), "utf8"));
const manifestPath = join(web, game ? `src/${game}` : "src/assets", "voiceManifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : { voices: {}, clips: { vi: {}, en: {} } };
manifest.voices = voices;
const outDir = join(web, game ? `games/${game}/public` : "public", "voice", lang);
const tmpDir = join(reports, "tmp");
mkdirSync(outDir, { recursive: true });
mkdirSync(tmpDir, { recursive: true });
const saveManifest = () => {
  // The other language may be recording at the same moment: take its clips
  // from the file as it is now, and replace only this language's.
  const onDisk = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : { clips: {} };
  const other = lang === "vi" ? "en" : "vi";
  manifest.clips[other] = onDisk.clips?.[other] ?? {};
  // Sorted, so recording in a different order does not churn the file.
  for (const code of ["vi", "en"]) manifest.clips[code] = Object.fromEntries(Object.entries(manifest.clips[code] ?? {}).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
};

/** Levels a recording to -19 LUFS (two-pass, linear gain) and writes a mono MP3. Returns its length in seconds. */
function level(wav, mp3) {
  // ffmpeg prints the loudnorm measurement on stderr.
  const stderr = execFileSync("/bin/sh", ["-c", 'ffmpeg -hide_banner -nostats -i "$0" -af loudnorm=I=-19:TP=-1.5:LRA=11:print_format=json -f null - 2>&1', wav], { encoding: "utf8" });
  const open = stderr.lastIndexOf("{");
  const stats = JSON.parse(stderr.slice(open, stderr.indexOf("}", open) + 1));
  const filter = Number.isFinite(Number(stats.input_i))
    ? `loudnorm=I=-19:TP=-1.5:LRA=11:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true`
    : "anull";
  // A short tail of silence so one clip does not run straight into the next.
  execFileSync("ffmpeg", ["-hide_banner", "-nostats", "-y", "-i", wav, "-af", `${filter},apad=pad_dur=0.12`, "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "64k", mp3], { stdio: "ignore" });
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3], { encoding: "utf8" }).trim());
  return Math.round(seconds * 100) / 100;
}

// ------------------------------------------------------------- Vietnamese
const MEDIAFORGE = process.env.MEDIAFORGE_URL ?? "http://127.0.0.1:8765";
const qaPath = join(reports, "vi-qa.json");
const qa = existsSync(qaPath) ? JSON.parse(readFileSync(qaPath, "utf8")) : {};

async function recordVi(line) {
  const response = await fetch(`${MEDIAFORGE}/api/jobs?wait=true&timeout=900`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "tts", params: { text: line.vi.text, voice: voices.vi, lang: "vi", one_voice: true } }),
  });
  const job = await response.json();
  if (job.status !== "done") throw new Error(`job ${job.id} ended as ${job.status}: ${job.error ?? job.message}`);
  // What speech recognition heard back, kept for a human to read through.
  qa[line.id] = job.result.sentences.map((sentence) => ({ text: sentence.text, heard: sentence.heard, passed: sentence.passed }));
  writeFileSync(qaPath, JSON.stringify(qa, null, 2));
  return job.result.audio;
}

// ---------------------------------------------------------------- English
let kokoro = null;
async function recordEn(line) {
  if (!kokoro) {
    const { KokoroTTS } = await import("kokoro-js");
    kokoro = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
  }
  const audio = await kokoro.generate(line.en.text, { voice: voices.en, speed: 0.95 });
  const wav = join(tmpDir, `${line.id}.en.wav`);
  await audio.save(wav);
  return wav;
}

let made = 0;
for (const line of lines) {
  if (only && line.id !== only) continue;
  const mp3 = join(outDir, `${line.id}.mp3`);
  const known = manifest.clips[lang]?.[line.id];
  if (!force && known?.hash === line[lang].hash && existsSync(mp3)) continue;
  const started = Date.now();
  const wav = lang === "vi" ? await recordVi(line) : await recordEn(line);
  const seconds = level(wav, mp3);
  manifest.clips[lang] ??= {};
  manifest.clips[lang][line.id] = { hash: line[lang].hash, seconds };
  saveManifest();
  made += 1;
  console.log(`${lang} ${line.id}  ${seconds}s  (${((Date.now() - started) / 1000).toFixed(0)}s)`);
}
// Drop clips whose line no longer exists.
if (!only) {
  const wanted = new Set(lines.map((line) => line.id));
  for (const id of Object.keys(manifest.clips[lang] ?? {})) if (!wanted.has(id)) delete manifest.clips[lang][id];
  saveManifest();
}
console.log(`${lang}: recorded ${made}, ${Object.keys(manifest.clips[lang] ?? {}).length} clips in the manifest`);
// onnxruntime can abort while tearing down its threads; everything is saved, so leave now.
process.exit(0);
