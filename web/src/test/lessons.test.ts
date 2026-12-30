import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { after } from "../core/lessonKit";
import { CHAPTERS, LESSONS, LESSON_IDS, LEVELS, lessonsIn, meetsGoal, stepPositions, type Lesson } from "../core/lessons";

const lesson = (id: string): Lesson => {
  const found = LESSONS.find((entry) => entry.id === id);
  if (!found) throw new Error(`no lesson ${id}`);
  return found;
};
const play = (chess: Chess, uci: string) =>
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" });

describe("chess school: structure", () => {
  it("has unique lesson ids, valid chapters and no empty chapter", () => {
    expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
    expect(LESSONS.length).toBeGreaterThanOrEqual(15);
    const chapters = new Set(CHAPTERS.map((chapter) => chapter.id));
    for (const entry of LESSONS) expect(chapters.has(entry.chapter), entry.id).toBe(true);
    for (const chapter of CHAPTERS) expect(lessonsIn(chapter.id).length, chapter.id).toBeGreaterThan(0);
  });

  it("says everything in both languages", () => {
    const texts = [
      ...CHAPTERS.flatMap((chapter) => [chapter.title]),
      ...LESSONS.flatMap((entry) => [entry.title, entry.about, ...entry.steps.map((step) => step.say)]),
    ];
    for (const words of texts) {
      expect(words.vi.trim().length).toBeGreaterThan(3);
      expect(words.en.trim().length).toBeGreaterThan(3);
    }
  });
});

describe("chess school: every position and every answer is checked by the rules", () => {
  for (const entry of LESSONS) {
    it(`${entry.id}: positions are playable and the answers are right`, () => {
      const positions = stepPositions(entry);
      expect(positions).toHaveLength(entry.steps.length);
      entry.steps.forEach((step, index) => {
        const label = `${entry.id} step ${index + 1}`;
        const fen = positions[index];
        const chess = new Chess(fen);
        // The learner is White, has something to do, and the game is not already over.
        expect(chess.turn(), label).toBe("w");
        expect(chess.isGameOver(), `${label} is already over`).toBe(false);

        const legal = chess.moves({ verbose: true });
        if (step.goal.kind === "move") {
          expect(step.goal.accept.length, label).toBeGreaterThan(0);
          for (const uci of step.goal.accept) {
            expect(() => play(new Chess(fen), uci), `${label}: ${uci} is not legal`).not.toThrow();
            expect(meetsGoal(fen, step.goal, uci.slice(0, 2), uci.slice(2, 4), uci[4]), `${label}: ${uci}`).toBe(true);
          }
        } else if (step.goal.kind === "piece") {
          const piece = step.goal.piece;
          expect(legal.some((move) => move.piece === piece), label).toBe(true);
        } else {
          const mates = legal.filter((move) => {
            const copy = new Chess(fen);
            copy.move(move);
            return copy.isCheckmate();
          });
          expect(mates.length, `${label} has no mate in one`).toBeGreaterThan(0);
        }

        // The hint points at a move that really solves the step.
        expect(step.hint.length, label).toBeGreaterThanOrEqual(2);
        expect(meetsGoal(fen, step.goal, step.hint[0], step.hint[1]), `${label}: hint ${step.hint.join("-")} does not solve it`).toBe(true);

        // A wrong move is recognised as wrong (unless every legal move is accepted).
        const wrong = legal.filter((move) => !meetsGoal(fen, step.goal, move.from, move.to, move.promotion));
        if (step.goal.kind !== "piece") expect(wrong.length, `${label} accepts every move`).toBeGreaterThan(0);

        // The scripted reply is legal after the solution.
        if (step.reply) {
          const after = new Chess(fen);
          play(after, step.hint[0] + step.hint[1]);
          expect(() => play(after, step.reply as string), `${label}: reply ${step.reply} is not legal`).not.toThrow();
          expect(after.isGameOver(), label).toBe(false);
        }
      });
    });
  }

  it("rejects illegal moves outright", () => {
    const step = lesson("rook").steps[0];
    expect(meetsGoal(step.fen as string, step.goal, "a1", "b2")).toBe(false);
    expect(meetsGoal(step.fen as string, step.goal, "e8", "e7")).toBe(false);
  });
});

describe("chess school: the positions teach what the text says", () => {
  it("escape-check: the king really is in check in all three positions", () => {
    for (const fen of stepPositions(lesson("escape-check"))) expect(new Chess(fen).isCheck(), fen).toBe(true);
  });

  it("en passant: the capture is an en passant capture", () => {
    const chess = new Chess(lesson("en-passant").steps[0].fen as string);
    expect(play(chess, "e5f6").flags).toContain("e");
  });

  it("castling: both castles are castling moves", () => {
    const [short, long] = lesson("castling").steps;
    expect(play(new Chess(short.fen as string), "e1g1").flags).toContain("k");
    expect(play(new Chess(long.fen as string), "e1c1").flags).toContain("q");
  });

  it("hanging: the bishop is free and the knight is defended", () => {
    const fen = lesson("hanging").steps[0].fen as string;
    const free = new Chess(fen);
    play(free, "d2h2");
    expect(free.moves({ verbose: true }).some((move) => move.to === "h2")).toBe(false);
    const defended = new Chess(fen);
    play(defended, "d2d5");
    expect(defended.moves({ verbose: true }).some((move) => move.to === "d5" && move.captured === "r")).toBe(true);
  });

  it("fork: the knight checks the king and wins the rook", () => {
    const chess = new Chess(lesson("fork").steps[0].fen as string);
    play(chess, "d5c7");
    expect(chess.isCheck()).toBe(true);
    // Whatever Black does, the rook on a8 can still be taken.
    for (const reply of chess.moves({ verbose: true })) {
      const line = new Chess(chess.fen());
      line.move(reply);
      expect(line.moves({ verbose: true }).some((move) => move.from === "c7" && move.to === "a8" && move.captured === "r"), reply.san).toBe(true);
    }
  });

  it("pin: the pinned knight has no legal move", () => {
    const chess = new Chess(lesson("pin").steps[0].fen as string);
    play(chess, "d1e1");
    expect(chess.isCheck()).toBe(false);
    expect(chess.moves({ verbose: true }).filter((move) => move.piece === "n")).toEqual([]);
  });

  it("skewer: the check forces the king away and the queen falls", () => {
    const chess = new Chess(lesson("skewer").steps[0].fen as string);
    play(chess, "h1h4");
    expect(chess.isCheck()).toBe(true);
    // The queen cannot save herself by taking or blocking: only king moves are legal.
    expect(chess.moves({ verbose: true }).every((move) => move.piece === "k")).toBe(true);
    play(chess, "d4d5");
    expect(play(chess, "h4a4").captured).toBe("q");
  });

  it("opening: the four moves end with White castled", () => {
    const positions = stepPositions(lesson("opening"));
    const last = new Chess(positions[positions.length - 1]);
    expect(play(last, "e1g1").flags).toContain("k");
  });
});

/** The squares-and-turn part of a position: what "the same position" means on the board. */
const board = (fen: string): string => fen.split(" ").slice(0, 2).join(" ");

/** The move a step asks for: the first accepted move, or the hinted one. */
const answer = (entry: Lesson, index: number): string => {
  const step = entry.steps[index];
  return step.goal.kind === "move" ? step.goal.accept[0] : step.hint[0] + step.hint[1];
};

/** Plays a lesson's whole scripted line from step `from` and returns the game. */
const line = (id: string, from = 0): Chess => {
  const entry = lesson(id);
  const chess = new Chess(stepPositions(entry)[from]);
  for (let index = from; index < entry.steps.length; index += 1) {
    if (index > from && entry.steps[index].fen) break;
    play(chess, answer(entry, index));
    const reply = entry.steps[index].reply;
    if (reply) play(chess, reply);
  }
  return chess;
};

const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** White's material minus Black's, in pawns. */
const balance = (chess: Chess): number =>
  chess
    .board()
    .flat()
    .reduce((sum, piece) => sum + (piece ? (piece.color === "w" ? 1 : -1) * WORTH[piece.type] : 0), 0);
/** Black can give checkmate on the move. */
const blackMates = (chess: Chess): boolean =>
  chess.moves({ verbose: true }).some((move) => {
    const next = new Chess(chess.fen());
    next.move(move);
    return next.isCheckmate();
  });

describe("chess school: the course runs from beginner to advanced", () => {
  it("has three levels, each with chapters and lessons, studied in order", () => {
    expect(LEVELS.map((level) => level.id)).toEqual(["basic", "intermediate", "advanced"]);
    const order = LEVELS.map((level) => level.id as string);
    const levels = CHAPTERS.map((chapter) => order.indexOf(chapter.level));
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    const count = (level: string): number => CHAPTERS.filter((chapter) => chapter.level === level).reduce((sum, chapter) => sum + lessonsIn(chapter.id).length, 0);
    expect(count("basic")).toBeGreaterThanOrEqual(20);
    expect(count("intermediate")).toBeGreaterThanOrEqual(25);
    expect(count("advanced")).toBeGreaterThanOrEqual(10);
    expect(LESSONS.length).toBeGreaterThanOrEqual(55);
    // Lessons come chapter by chapter, so "next lesson" never jumps back a level.
    const chapters = CHAPTERS.map((chapter) => chapter.id);
    const seen = LESSONS.map((entry) => chapters.indexOf(entry.chapter));
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
  });

  it("keeps the ids of the first course, which stars and clips are stored under", () => {
    for (const id of ["rook", "bishop", "queen", "king", "knight", "pawn", "castling", "promotion", "en-passant", "escape-check", "mate-in-one", "hanging", "fork", "pin", "skewer", "opening"]) {
      expect(LESSON_IDS, id).toContain(id);
    }
  });

  it("covers openings, traps, tactics, attack, defence, strategy and endgames", () => {
    for (const chapter of ["openings", "traps", "tactics2", "defence", "endgame", "attack", "strategy", "endgame2"]) {
      expect(lessonsIn(chapter).length, chapter).toBeGreaterThanOrEqual(3);
    }
  });

  it("only lets a line carry on from a step with a single answer", () => {
    for (const entry of LESSONS) {
      entry.steps.forEach((step, index) => {
        const next = entry.steps[index + 1];
        if (next && !next.fen && step.goal.kind === "move") expect(step.goal.accept, `${entry.id} step ${index + 1}`).toHaveLength(1);
      });
    }
  });
});

describe("chess school: the openings are the lines they are named after", () => {
  const BOOK: Record<string, string> = {
    italian: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O",
    "ruy-lopez": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3",
    scotch: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3",
    "queens-gambit": "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3",
    london: "d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3",
    sicilian: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2",
    french: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2",
    "kings-indian": "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2",
    "fools-mate": "e4 f6 d4 g5 Qh5#",
    "scholars-mate": "e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#",
    "defend-scholars": "e4 e5 Nc3 Bc5 Bc4 Qh4 Qe2 Nf6 Nf3",
    "legals-mate": "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#",
    "fried-liver": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3",
  };
  for (const [id, moves] of Object.entries(BOOK)) {
    it(`${id}: ${moves}`, () => {
      expect(board(line(id).fen())).toBe(board(after(moves.replace(/[+#]/g, ""))));
    });
  }

  it("every lesson of the openings chapter is in the book", () => {
    for (const entry of [...lessonsIn("openings"), ...lessonsIn("traps")]) expect(BOOK[entry.id], entry.id).toBeTruthy();
  });

  it("the traps end the way the text says", () => {
    for (const id of ["fools-mate", "scholars-mate", "legals-mate"]) expect(line(id).isCheckmate(), id).toBe(true);
    // Légal's mate is given a queen down, by the small pieces.
    expect(balance(line("legals-mate"))).toBeLessThanOrEqual(-5);
    // The Fried Liver drags the king to the middle for a knight.
    const liver = line("fried-liver");
    expect(liver.get("e6")?.type).toBe("k");
    expect(balance(liver)).toBe(-3 + 1);
    // Stopping the Scholar's Mate: the threat is real, and the answer ends it.
    const [threat] = stepPositions(lesson("defend-scholars"));
    const careless = new Chess(threat);
    careless.move("a3");
    expect(blackMates(careless)).toBe(true);
    const guarded = new Chess(threat);
    play(guarded, "d1e2");
    expect(blackMates(guarded)).toBe(false);
  });
});

describe("chess school: the tactics win what the text says", () => {
  const GAIN: Record<string, number> = { "double-attack": 5, discovered: 9, "remove-defender": 3, decoy: 4, "pin-attack": 3 };
  for (const [id, gain] of Object.entries(GAIN)) {
    it(`${id}: White comes out ${gain} points better`, () => {
      const entry = lesson(id);
      // The last line of the lesson, from where it was set up.
      const start = entry.steps.map((step, index) => (step.fen ? index : -1)).filter((index) => index >= 0).pop() as number;
      expect(balance(line(id, start)) - balance(new Chess(stepPositions(entry)[start]))).toBe(gain);
    });
  }

  it("double attack: the pawn hits two pieces and is itself guarded", () => {
    const chess = new Chess(lesson("double-attack").steps[0].fen as string);
    play(chess, "d3d4");
    expect(chess.attackers("c5", "w")).toContain("d4");
    expect(chess.attackers("e5", "w")).toContain("d4");
    expect(chess.attackers("d4", "w").length).toBeGreaterThan(0);
    // Whatever Black does, a piece can be taken next move.
    for (const reply of chess.moves({ verbose: true })) {
      const next = new Chess(chess.fen());
      next.move(reply);
      expect(next.moves({ verbose: true }).some((move) => move.captured === "n" || move.captured === "b"), reply.san).toBe(true);
    }
  });

  it("values: the rook takes the queen, and the queen takes the piece nobody guards", () => {
    const [first, second] = lesson("values").steps;
    expect(play(new Chess(first.fen as string), "e4h4").captured).toBe("q");
    const chess = new Chess(second.fen as string);
    expect(chess.attackers("b2", "b")).toEqual([]);
    expect(chess.attackers("g6", "b").length).toBeGreaterThan(0);
  });

  it("discovered attack: the check comes from the rook behind, not from the knight that moved", () => {
    const chess = new Chess(lesson("discovered").steps[0].fen as string);
    play(chess, "e4c5");
    expect(chess.attackers("e8", "w")).toEqual(["e1"]);
    expect(chess.attackers("a6", "w")).toContain("c5");
  });

  it("double check: two pieces give check at once, both times", () => {
    const entry = lesson("double-check");
    const first = new Chess(entry.steps[0].fen as string);
    play(first, "e4g6");
    expect(first.attackers("e8", "w").sort()).toEqual(["e1", "g6"]);
    expect(first.isCheckmate()).toBe(true);
    const reti = new Chess(entry.steps[1].fen as string);
    play(reti, "d3d8");
    play(reti, "e8d8");
    play(reti, "d2g5");
    expect(reti.attackers("d8", "w").sort()).toEqual(["d1", "g5"]);
    expect(line("double-check", 1).isCheckmate()).toBe(true);
  });

  it("deflection: the rook must be taken by the queen, and then it is mate", () => {
    const chess = new Chess(lesson("deflection").steps[0].fen as string);
    play(chess, "e1e8");
    // Every answer loses to a mate in one.
    for (const reply of chess.moves({ verbose: true })) {
      const next = new Chess(chess.fen());
      next.move(reply);
      const mates = next.moves({ verbose: true }).some((move) => {
        const end = new Chess(next.fen());
        end.move(move);
        return end.isCheckmate();
      });
      expect(mates, reply.san).toBe(true);
    }
    expect(line("deflection").isCheckmate()).toBe(true);
  });

  it("decoy: the king has to take the rook", () => {
    const chess = new Chess(lesson("decoy").steps[0].fen as string);
    play(chess, "h1h8");
    expect(chess.moves()).toEqual(["Kxh8"]);
  });

  it("pin: the attacked knight cannot move away", () => {
    const chess = new Chess(lesson("pin-attack").steps[0].fen as string);
    play(chess, "d4d5");
    expect(chess.moves({ verbose: true }).filter((move) => move.piece === "n")).toEqual([]);
  });
});

describe("chess school: the mating patterns are mates", () => {
  it("stalemate: the move the text warns against really is stalemate", () => {
    const chess = new Chess(lesson("stalemate").steps[0].fen as string);
    play(chess, "g5g6");
    expect(chess.isStalemate()).toBe(true);
  });

  for (const id of ["ladder-mate", "back-rank", "queen-mate", "rook-mate", "battery", "smothered", "swine-mate", "greek-gift"]) {
    it(`${id}: every line ends in checkmate`, () => {
      const entry = lesson(id);
      entry.steps.forEach((step, index) => {
        if (step.fen) expect(line(id, index).isCheckmate(), `${id} from step ${index + 1}`).toBe(true);
      });
    });
  }

  it("mate nets: rook, rook, bishop and queen each mate in one, and no other move does", () => {
    const entry = lesson("mate-nets");
    expect(entry.steps.map((step) => new Chess(step.fen as string).get(step.hint[0] as "a1")?.type)).toEqual(["r", "r", "b", "q"]);
    for (const step of entry.steps) {
      const fen = step.fen as string;
      const mates = new Chess(fen).moves({ verbose: true }).filter((move) => {
        const next = new Chess(fen);
        next.move(move);
        return next.isCheckmate();
      });
      expect(mates.map((move) => move.from + move.to)).toEqual([step.hint[0] + step.hint[1]]);
    }
  });

  it("smothered mate: the knight mates a king boxed in by its own pieces", () => {
    const chess = line("smothered");
    expect(chess.history({ verbose: true }).pop()?.piece).toBe("n");
    for (const square of ["g8", "g7", "h7"] as const) expect(chess.get(square)?.color, square).toBe("b");
  });

  it("Greek gift: it starts with the bishop taking on h7 with check", () => {
    const chess = new Chess(lesson("greek-gift").steps[0].fen as string);
    const move = play(chess, "d3h7");
    expect([move.piece, move.captured, chess.isCheck()]).toEqual(["b", "p", true]);
  });
});

describe("chess school: the defences hold", () => {
  it("escape square: the mate threat is real, and each accepted pawn move stops it", () => {
    const step = lesson("escape-square").steps[0];
    const fen = step.fen as string;
    const idle = new Chess(fen);
    idle.move("Qb7");
    expect(blackMates(idle)).toBe(true);
    if (step.goal.kind !== "move") throw new Error("escape-square asks for a move");
    for (const uci of step.goal.accept) {
      const safe = new Chess(fen);
      play(safe, uci);
      expect(blackMates(safe), uci).toBe(false);
    }
  });

  it("trading when ahead: both trades are even swaps that leave White a bishop up", () => {
    const entry = lesson("trade-ahead");
    const queens = line("trade-ahead", 0);
    expect(balance(queens)).toBe(3);
    expect(queens.board().flat().filter((piece) => piece?.type === "q")).toEqual([]);
    const rooks = new Chess(entry.steps[1].fen as string);
    expect(balance(rooks)).toBe(3 - 1);
    expect(play(rooks, "d1d4").captured).toBe("r");
    expect(rooks.moves({ verbose: true }).some((move) => move.to === "d4" && move.captured === "r")).toBe(true);
  });

  it("perpetual check: every move is a check and the position comes round again", () => {
    const entry = lesson("perpetual");
    const chess = new Chess(entry.steps[0].fen as string);
    expect(balance(chess)).toBeLessThan(0);
    play(chess, "d5g5");
    const first = board(chess.fen());
    expect(chess.isCheck()).toBe(true);
    play(chess, "g8h8");
    play(chess, "g5f6");
    expect(chess.isCheck()).toBe(true);
    play(chess, "h8g8");
    play(chess, "f6g5");
    expect(chess.isCheck()).toBe(true);
    expect(board(chess.fen())).toBe(first);
  });

  it("stalemate trick: every way of answering the queen's check is stalemate", () => {
    const chess = new Chess(lesson("stalemate-trick").steps[0].fen as string);
    expect(chess.moves({ verbose: true }).every((move) => move.piece === "q")).toBe(true);
    play(chess, "g6g3");
    const replies = chess.moves({ verbose: true });
    expect(replies.length).toBeGreaterThan(0);
    for (const reply of replies) {
      const next = new Chess(chess.fen());
      next.move(reply);
      expect(next.isStalemate(), reply.san).toBe(true);
    }
  });

  it("saving a piece: each of the three is attacked before and safe after", () => {
    const [, guard, take] = lesson("save-piece").steps;
    const guarded = new Chess(guard.fen as string);
    expect(guarded.attackers("e4", "w")).toEqual([]);
    play(guarded, "d2d3");
    expect(guarded.attackers("e4", "w")).toEqual(["d3"]);
    const taken = new Chess(take.fen as string);
    expect(taken.attackers("b2", "b")).toEqual(["c4"]);
    play(taken, "e2c4");
    expect(taken.attackers("b2", "b")).toEqual([]);
  });
});

describe("chess school: strategy and endgames", () => {
  it("open file: the d-file is the only file without pawns", () => {
    const chess = new Chess(lesson("open-file").steps[0].fen as string);
    const open = "abcdefgh".split("").filter((file) => !chess.board().some((row) => row.some((piece) => piece?.type === "p" && piece.square[0] === file)));
    expect(open).toEqual(["d"]);
  });

  it("seventh rank: the rook lands among the pawns and attacks two of them", () => {
    const chess = new Chess(lesson("seventh-rank").steps[0].fen as string);
    play(chess, "d1d7");
    const hit = (["c7", "f7"] as const).filter((square) => chess.attackers(square, "w").includes("d7"));
    expect(hit).toEqual(["c7", "f7"]);
  });

  it("outpost: no black pawn can ever attack d5, and a white pawn guards it", () => {
    const chess = new Chess(lesson("outpost").steps[0].fen as string);
    const pawns = chess.board().flat().filter((piece) => piece?.type === "p" && piece.color === "b").map((piece) => piece?.square as string);
    expect(pawns.filter((square) => (square[0] === "c" || square[0] === "e") && Number(square[1]) > 5)).toEqual([]);
    play(chess, "c3d5");
    expect(chess.attackers("d5", "w")).toContain("e4");
  });

  it("the pawn endings end with a new queen that cannot be taken", () => {
    for (const id of ["pawn-square", "breakthrough"]) {
      const chess = line(id);
      const last = chess.history({ verbose: true }).pop();
      expect(last?.promotion, id).toBe("q");
      expect(chess.moves({ verbose: true }).some((move) => move.captured === "q"), id).toBe(false);
    }
  });

  it("opposition: the king ends up guarding the pawn's whole road", () => {
    const chess = line("opposition");
    for (const square of ["e6", "e7", "e8"] as const) expect(chess.attackers(square, "w"), square).toContain("f7");
  });

  it("Lucena: the rook's last move blocks a check on the fourth row", () => {
    const entry = lesson("lucena");
    const positions = stepPositions(entry);
    const before = new Chess(positions[positions.length - 1]);
    expect(before.isCheck()).toBe(true);
    const move = play(before, "d4b4");
    expect(move.piece).toBe("r");
    // Trading rooks does not help: the pawn still queens.
    play(before, "b1b4");
    play(before, "b5b4");
    before.move(before.moves()[0]);
    expect(before.moves().some((san) => san.startsWith("b8=Q"))).toBe(true);
  });

  it("Philidor: the rook waits on the third row, then checks from behind", () => {
    const entry = lesson("philidor");
    expect(entry.steps[0].hint.map((square) => square[1])).toEqual(["3", "3"]);
    expect(balance(new Chess(entry.steps[0].fen as string))).toBe(-1);
    expect(line("philidor").isCheck()).toBe(true);
  });
});

describe("lesson runner: stale board guard", () => {
  it("accepts moves played from the step's position and nothing else", async () => {
    const { playedFrom } = await import("../chess/lessons");
    const fork = lesson("fork").steps[0].fen as string;
    const after = new Chess(fork);
    play(after, "d5c7");
    const move = { from: "d5", to: "c7", promotion: null };
    expect(playedFrom(fork, [move], after.fen())).toBe(true);
    // The previous lesson's last move, still on the ledger for one render.
    const stale = { from: "a4", to: "d4", promotion: null };
    expect(playedFrom(fork, [stale], "4k3/8/8/8/3R4/8/8/4K3 b - - 0 1")).toBe(false);
    // Right move, but the board shown is not the one it leads to.
    expect(playedFrom(fork, [move], fork)).toBe(false);
  });
});
