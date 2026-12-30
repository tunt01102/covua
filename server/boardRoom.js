// Rooms for the other board games (xiangqi, Go). The rules are the very files
// the players' own screens run (server/rules/), so the two cannot disagree.
//
// A move arrives as one short text, the action, in `from`: "h3e3", "D4",
// "pass", "mark D4 E5", "accept", "resume". Seats, codes, reconnecting,
// rematches and the clock are the chess room's.

import { Go, KOMI, SIZES, emptyBoard } from "./rules/go.js";
import { Xiangqi } from "./rules/xiangqi.js";
import { Room } from "./room.js";

export class BoardRoom extends Room {
  /** @param {{ create: () => object }} game  Makes a fresh game with the chosen setup. */
  constructor(code, options, game) {
    super(code, options);
    this.create = game.create;
    this.game = this.create();
  }

  settleClock() {
    // Nobody is on the clock while the two sides agree on the count.
    if (this.game?.phase() === "scoring") {
      if (this.clockRunningSince !== null) this.clockRunningSince = Date.now();
      return;
    }
    if (!this.clock.enabled || this.clockRunningSince === null || this.over) return;
    const now = Date.now();
    const elapsed = now - this.clockRunningSince;
    this.clockRunningSince = now;
    const key = this.game.turn() === "w" ? "whiteMs" : "blackMs";
    this.clock[key] = Math.max(0, this.clock[key] - elapsed);
  }

  applyMove(color, action) {
    if (this.over) return { ok: false, code: "game-over" };
    if (!this.started) return { ok: false, code: "not-seated" };
    const counting = this.game.phase() === "scoring";
    if (!counting && this.game.turn() !== color) return { ok: false, code: "not-your-turn" };
    // Agreeing twice changes nothing, so it is not worth a line in the record.
    if (counting && action === "accept" && this.game.accepted[color]) return { ok: false, code: "illegal-move" };

    this.settleClock();
    const record = this.game.play(action, color);
    if (!record) return { ok: false, code: "illegal-move" };
    // Only what a client needs to play the game again: a long game of Go sent
    // with every position in it would be too big a message.
    const wire = { ply: this.moves.length, color: record.color, from: record.action, to: record.action, promotion: null, san: record.text.en };
    this.moves.push(wire);
    this.rematchOffers.clear();
    this.touch();
    return { ok: true, move: { ...wire, fen: this.game.fen() }, result: this.evaluateEnd() };
  }

  evaluateEnd() {
    const outcome = this.game.outcome();
    return outcome ? this.finish(outcome) : null;
  }

  resetForRematch() {
    super.resetForRematch();
    this.game = this.create();
    if (this.started) this.startClock();
  }

  toState() {
    const state = super.toState();
    return { ...state, start: this.game.start, fen: this.game.fen(), turn: this.game.turn() };
  }
}

const GAMES = {
  xiangqi: { isAction: Xiangqi.isAction, setup: () => () => new Xiangqi() },
  go: {
    isAction: Go.isAction,
    setup: (choice) => {
      const size = SIZES.includes(Number(choice)) ? Number(choice) : SIZES[0];
      return () => new Go(emptyBoard(size, KOMI));
    },
  },
};

/** What `startRelay({ rules })` takes for a game, or undefined for chess, the relay's own. */
export function rulesFor(game) {
  const entry = Object.hasOwn(GAMES, game) ? GAMES[game] : null;
  if (!entry) return undefined;
  return {
    createRoom: (code, { clockMinutes, setup }) => new BoardRoom(code, { clockMinutes }, { create: entry.setup(setup) }),
    isMove: (message) => entry.isAction(message.from),
  };
}
