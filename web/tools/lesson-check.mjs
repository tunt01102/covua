// Asks Stockfish about every step of the chess school's lessons:
//   node tools/lesson-check.mjs [--depth 16] [--only <lesson id>]
// For each step it prints the engine's best moves and where the move the
// lesson asks for ranks among them. A step is flagged when the lesson's move
// is clearly worse than the engine's best, or when a move the lesson rejects
// is clearly better. Opening and strategy steps are a matter of taste, so they
// are only flagged when the lesson's move actually loses ground.
import { execFileSync, spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "..");
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const depth = Number(flag("--depth") ?? 16);
const only = flag("--only");

const lessons = JSON.parse(
  execFileSync("bun", ["-e", "import { LESSONS, stepPositions } from './src/core/lessons.ts'; console.log(JSON.stringify(LESSONS.map((l) => ({ ...l, positions: stepPositions(l) }))));"], { cwd: web, encoding: "utf8", maxBuffer: 1 << 26 }),
);

const engine = spawn("node", [join(web, "node_modules/stockfish/bin/stockfish-19-lite-single.js")], { stdio: ["pipe", "pipe", "ignore"] });
let buffer = "";
let waiting = null;
engine.stdout.on("data", (chunk) => {
  buffer += chunk;
  let at;
  while ((at = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, at).trim();
    buffer = buffer.slice(at + 1);
    waiting?.(line);
  }
});
const send = (text) => engine.stdin.write(text + "\n");
const until = (test) => new Promise((resolve) => { const lines = []; waiting = (line) => { lines.push(line); if (test(line)) { waiting = null; resolve(lines); } }; });

/** Centipawns from the mover's side; a mate in n is +/-(100000 - n). */
const value = (kind, n) => (kind === "mate" ? (n > 0 ? 100000 - n : -100000 - n) : n);
const show = (score) => (Math.abs(score) > 90000 ? `#${score > 0 ? 100000 - score : -(100000 + score)}` : (score / 100).toFixed(2));

async function analyse(fen, lines) {
  send(`setoption name MultiPV value ${lines}`);
  send(`position fen ${fen}`);
  send(`go depth ${depth}`);
  const out = await until((line) => line.startsWith("bestmove"));
  const best = new Map();
  for (const line of out) {
    const match = line.match(/ multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/);
    if (match) best.set(Number(match[1]), { move: match[4], score: value(match[2], Number(match[3])) });
  }
  return [...best.entries()].sort(([a], [b]) => a - b).map(([, entry]) => entry);
}

send("uci");
await until((line) => line === "uciok");
let flagged = 0;
for (const lesson of lessons) {
  if (only && lesson.id !== only) continue;
  const loose = ["openings", "opening", "strategy", "pieces", "special"].includes(lesson.chapter);
  for (let i = 0; i < lesson.steps.length; i += 1) {
    const step = lesson.steps[i];
    if (step.goal.kind !== "move") continue;
    const ranked = await analyse(lesson.positions[i], 40);
    const top = ranked[0];
    const accepted = step.goal.accept.map((uci) => ranked.find((entry) => entry.move === uci) ?? { move: uci, score: -Infinity });
    const ours = Math.max(...accepted.map((entry) => entry.score));
    const rivals = ranked.filter((entry) => !step.goal.accept.includes(entry.move));
    const rival = rivals[0];
    // How much the lesson's move gives away, and whether that matters: a
    // slower mate or a smaller winning margin is fine, a lost half point is not.
    const gap = top.score - ours;
    const stillWinning = ours > 300 || (Math.abs(top.score) < 60 && Math.abs(ours) < 60);
    const bad = loose ? gap > 60 && ours < -30 : gap > 80 && !stillWinning;
    const note = bad ? "  <-- CHECK" : "";
    if (bad) flagged += 1;
    console.log(`${lesson.id} s${i + 1}: asks ${step.goal.accept.join("/")} (${show(ours)}), best ${top.move} (${show(top.score)})${rival ? `, best rejected ${rival.move} (${show(rival.score)})` : ""}${note}`);
  }
}
console.log(flagged === 0 ? "\nno step flagged" : `\n${flagged} step(s) flagged`);
engine.stdin.end();
process.exit(flagged === 0 ? 0 : 1);
