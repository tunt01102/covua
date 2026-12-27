/// <reference types="node" />
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { DIFFICULTIES, LEVELS, builtinFor } from "../ai/levels";
import { parseBestMove, parseInfo } from "../ai/stockfishClient";

const require = createRequire(import.meta.url);

/** Runs the same engine build the game ships, as a UCI child process. */
function askStockfish(fen: string, skill: number, moveTimeMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const enginePath: string = require("stockfish").findEngine("lite-single");
    const child = spawn(process.execPath, [enginePath], { stdio: ["pipe", "pipe", "ignore"] });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("stockfish timed out"));
    }, 25_000);
    let buffer = "";
    child.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.trim();
        if (line === "uciok") {
          child.stdin.write(`setoption name Skill Level value ${skill}\n`);
          child.stdin.write(`position fen ${fen}\n`);
          child.stdin.write(`go movetime ${moveTimeMs}\n`);
        } else if (line.startsWith("bestmove")) {
          clearTimeout(timer);
          child.kill();
          resolve(line);
        }
      }
    });
    child.on("error", reject);
    child.stdin.write("uci\n");
  });
}

describe("computer levels", () => {
  it("offers five strengths from beginner to expert", () => {
    expect(DIFFICULTIES).toEqual(["beginner", "easy", "medium", "hard", "expert"]);
    for (const difficulty of DIFFICULTIES) expect(LEVELS[difficulty]).toBeDefined();
  });

  it("never gets weaker as the level goes up", () => {
    // Built-in levels search deeper and blunder less; Stockfish levels raise skill.
    const builtin = DIFFICULTIES.map((difficulty) => LEVELS[difficulty]).filter((level) => level.engine === "builtin");
    for (let i = 1; i < builtin.length; i += 1) {
      expect(builtin[i].depth).toBeGreaterThan(builtin[i - 1].depth);
      expect(builtin[i].blunder).toBeLessThanOrEqual(builtin[i - 1].blunder);
    }
    const hard = LEVELS.hard;
    const expert = LEVELS.expert;
    expect(hard.engine).toBe("stockfish");
    expect(expert.engine).toBe("stockfish");
    if (hard.engine === "stockfish" && expert.engine === "stockfish") {
      expect(expert.skill).toBeGreaterThan(hard.skill);
      expect(expert.skill).toBe(20);
      expect(expert.moveTimeMs).toBeGreaterThanOrEqual(hard.moveTimeMs);
    }
    // The engine levels sit above every built-in one, even on their fallback.
    expect(builtinFor("hard").depth).toBeGreaterThan(builtinFor("medium").depth);
    expect(builtinFor("expert").depth).toBeGreaterThanOrEqual(builtinFor("hard").depth);
  });

  it("parses UCI output", () => {
    expect(parseBestMove("bestmove e2e4 ponder e7e5")).toEqual({ from: "e2", to: "e4", promotion: null });
    expect(parseBestMove("bestmove a7a8q")).toEqual({ from: "a7", to: "a8", promotion: "q" });
    expect(parseBestMove("bestmove (none)")).toBeNull();
    expect(parseInfo("info depth 12 seldepth 18 score cp 34 nodes 1000 pv e2e4")).toEqual({ depth: 12, score: 34 });
    expect(parseInfo("info depth 5 score mate 2 pv h5f7")?.score).toBeGreaterThan(90000);
    expect(parseInfo("info string NNUE evaluation")).toBeNull();
  });

  it("expert (the shipped Stockfish build) finds a forced mate", async () => {
    // Scholar's mate is on the board: Qxf7#.
    const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    const expert = LEVELS.expert;
    if (expert.engine !== "stockfish") throw new Error("expert must be a stockfish level");
    const line = await askStockfish(fen, expert.skill, expert.moveTimeMs);
    const move = parseBestMove(line);
    expect(move).toEqual({ from: "h5", to: "f7", promotion: null });
    const chess = new Chess(fen);
    chess.move({ from: move!.from, to: move!.to });
    expect(chess.isCheckmate()).toBe(true);
  }, 30_000);

  it("hard plays a legal move in a normal position", async () => {
    const chess = new Chess();
    const hard = LEVELS.hard;
    if (hard.engine !== "stockfish") throw new Error("hard must be a stockfish level");
    const move = parseBestMove(await askStockfish(chess.fen(), hard.skill, hard.moveTimeMs));
    expect(move).not.toBeNull();
    expect(() => chess.move({ from: move!.from, to: move!.to })).not.toThrow();
  }, 30_000);
});
