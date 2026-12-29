import { describe, expect, it } from "vitest";
import { BLACK, FastBoard, Go, WHITE, chainAt, emptyBoard, pointIndex, suggestDead } from "../../../server/rules/go.js";

const play = (game: Go, ...actions: string[]) => actions.map((action) => game.play(action));
const random = (seed: number) => () => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return seed / 0x80000000;
};

/** A second, deliberately simple reading of the rules to hold the real one against. */
class Plain {
  rows: string[][];
  history = new Set<string>();
  constructor(private size: number) {
    this.rows = Array.from({ length: size }, () => Array<string>(size).fill("."));
    this.history.add(this.text(this.rows));
  }
  private text = (rows: string[][]) => rows.map((row) => row.join("")).join("/");
  private group(rows: string[][], x: number, y: number) {
    const stones = new Set<number>();
    let free = false;
    const visit = (cx: number, cy: number): void => {
      if (stones.has(cy * 100 + cx)) return;
      stones.add(cy * 100 + cx);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = rows[cy + dy]?.[cx + dx];
        if (next === ".") free = true;
        else if (next === rows[y][x]) visit(cx + dx, cy + dy);
      }
    };
    visit(x, y);
    return { stones, free };
  }
  after(x: number, y: number, color: string): string[][] | null {
    if (this.rows[y][x] !== ".") return null;
    const rows = this.rows.map((row) => row.slice());
    rows[y][x] = color;
    for (let r = 0; r < this.size; r += 1) {
      for (let c = 0; c < this.size; c += 1) {
        if (rows[r][c] === "." || rows[r][c] === color) continue;
        const { stones, free } = this.group(rows, c, r);
        if (!free) for (const stone of stones) rows[Math.floor(stone / 100)][stone % 100] = ".";
      }
    }
    return this.group(rows, x, y).free && !this.history.has(this.text(rows)) ? rows : null;
  }
  play(rows: string[][]): void {
    this.rows = rows;
    this.history.add(this.text(rows));
  }
}

describe("Go: playing", () => {
  it("agrees with a plain reading of the rules over whole random games", () => {
    const next = random(7);
    const size = 9;
    for (let round = 0; round < 3; round += 1) {
      const game = new Go(emptyBoard(size));
      const plain = new Plain(size);
      for (let turn = 0; turn < 180; turn += 1) {
        const color = game.turn() === "b" ? "X" : "O";
        const legal: number[] = [];
        for (let point = 0; point < size * size; point += 1) {
          const expected = plain.after(point % size, Math.floor(point / size), color) !== null;
          expect(game.probe(point).ok, `${game.fen()} point ${point}`).toBe(expected);
          if (expected) legal.push(point);
        }
        if (legal.length === 0) break;
        const point = legal[Math.floor(next() * legal.length)];
        plain.play(plain.after(point % size, Math.floor(point / size), color)!);
        expect(game.play("ABCDEFGHJ"[point % size] + (Math.floor(point / size) + 1))).not.toBeNull();
      }
    }
  });

  it("captures a chain, forbids suicide and the immediate retake of a ko", () => {
    const game = new Go("9 9/9/9/9/9/9/2XO5/1XO1O4/2XO5 b 7.5");
    expect(game.play("D2")?.captured.map((stone) => stone.square)).toEqual(["C2"]);
    expect(game.probe(pointIndex("C2", 9))).toEqual({ ok: false, why: "ko" });
    expect(game.play("C2")).toBeNull();
    const corner = new Go("9 9/9/9/9/9/9/9/X8/1X7 w 7.5");
    expect(corner.probe(pointIndex("A1", 9))).toEqual({ ok: false, why: "suicide" });
  });

  it("the ko may be retaken once something else has been played on both sides", () => {
    const game = new Go("9 9/9/9/9/9/9/2XO5/1XO1O4/2XO5 b 7.5");
    play(game, "D2", "A9", "J9");
    expect(game.play("C2")?.captured.map((stone) => stone.square)).toEqual(["D2"]);
  });

  it("refuses moves out of turn and malformed input", () => {
    const game = new Go();
    expect(game.play("D4", "w")).toBeNull();
    for (const junk of ["I5", "K1", "A10", "d4", "", "mark", "accept", null, 5]) expect(game.play(junk as string), String(junk)).toBeNull();
    expect(game.play("D4", "b")).not.toBeNull();
  });

  it("undo gives back the board, the turn and the ko history", () => {
    const game = new Go();
    const next = random(3);
    const before: string[] = [];
    for (let i = 0; i < 120; i += 1) {
      const legal = game.legal().filter((action) => action !== "pass");
      if (legal.length === 0) break;
      before.push(`${game.fen()} ${game.legal().join()}`);
      game.play(legal[Math.floor(next() * legal.length)]);
    }
    expect(before.length).toBeGreaterThan(50);
    while (before.length) {
      game.undo();
      expect(`${game.fen()} ${game.legal().join()}`).toBe(before.pop());
    }
  });
});

describe("Go: counting", () => {
  const split = "9 3XO4/3XO4/3XO4/3XO4/3XO4/3XO4/3XO4/3XO4/3XO4 b 7.5";

  it("counts stones and surrounded points, with komi for White", () => {
    const game = new Go(split);
    play(game, "pass", "pass");
    expect(game.phase()).toBe("scoring");
    expect(game.outcome()).toBeNull();
    game.play("accept", "b");
    expect(game.outcome()).toBeNull();
    game.play("accept", "w");
    expect(game.outcome()).toEqual({ winner: "w", reason: "score", score: { b: 36, w: 52.5 } });
  });

  it("dead stones are lifted from the count, and a change needs both to accept again", () => {
    const game = new Go(split.replace("3XO4/3XO4 b", "3XO1X2/3XO4 b"));
    play(game, "pass", "pass");
    game.play("mark", "b");
    const alive = game.score().w;
    game.play("accept", "b");
    game.play("mark G2", "w");
    expect(game.accepted).toEqual({ w: false, b: false });
    expect(game.score()).toMatchObject({ b: 36, w: 52.5 });
    expect(alive).toBeLessThan(52.5);
  });

  it("whoever disputes the count lets the other side move", () => {
    const game = new Go(split);
    play(game, "pass", "pass");
    game.play("resume", "b");
    expect(game.phase()).toBe("play");
    expect(game.turn()).toBe("w");
    expect(game.play("pass", "w")).not.toBeNull();
    expect(game.phase()).toBe("play");
  });

  it("sees a stone with no way to live as dead, and settled chains as alive", () => {
    // Black's single stone sits inside a white corner two points wide.
    const { cells } = new Go("9 5XO1X/5XOO1/5XO2/5XOOO/5XXXX/9/9/9/9 b 7.5");
    const dead = suggestDead(cells, 9);
    expect([...dead]).toEqual([pointIndex("J9", 9)]);
    expect(suggestDead(new Go(split).cells, 9).size).toBe(0);
  });
});

describe("Go: the fast board used for random games", () => {
  it("bars the immediate retake of a ko, and frees it a move later", () => {
    const board = new FastBoard(9).load(new Go("9 9/9/9/9/9/9/2XO5/1XO1O4/2XO5 b 7.5").cells);
    expect(board.play(pointIndex("D2", 9), BLACK)).toBe(1);
    expect(board.legal(pointIndex("C2", 9), WHITE)).toBe(false);
    board.play(pointIndex("A9", 9), WHITE);
    board.play(pointIndex("J9", 9), BLACK);
    expect(board.legal(pointIndex("C2", 9), WHITE)).toBe(true);
  });

  it("allows and captures the same as the rules, on every size", () => {
    const next = random(11);
    for (const size of [9, 13, 19]) {
      const game = new Go(emptyBoard(size));
      const fast = new FastBoard(size).load(game.cells);
      for (let turn = 0; turn < 260; turn += 1) {
        const color = game.turn() === "b" ? BLACK : WHITE;
        const legal: number[] = [];
        let same = true;
        for (let point = 0; point < size * size; point += 1) {
          const probe = game.probe(point);
          if (probe.ok) legal.push(point);
          if (probe.ok === true || probe.why !== "ko") same &&= probe.ok === fast.legal(point, color);
        }
        expect(same).toBe(true);
        if (legal.length === 0) break;
        const point = legal[Math.floor(next() * legal.length)];
        const taken = game.play("ABCDEFGHJKLMNOPQRST"[point % size] + (Math.floor(point / size) + 1))!.captured.length;
        expect(fast.play(point, color)).toBe(taken);
        expect(Array.from(fast.cells)).toEqual(Array.from(game.cells));
      }
      expect(chainAt(game.cells, size, game.cells.findIndex((code) => code !== 0)).stones.length).toBeGreaterThan(0);
    }
  });
});
