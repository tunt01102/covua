import { Chess } from "chess.js";
import { beforeEach, describe, expect, it } from "vitest";
import { analyseGame, grade, isSacrifice, moveAccuracy, sideReport, winChance, MATE_SCORE, type Evaluation } from "../core/analysis";
import { canStillMate, illegalPenalty, judgeTap, ILLEGAL_MOVE_BONUS_MS, type Tap } from "../core/fairPlay";
import { GameController } from "../core/gameController";
import { addProfile, getBook, removeProfile, resetProfileStoreForTests } from "../core/profileStore";
import { ALL_BADGES, TIER_PRIZE, TOURNAMENT_BADGES, createProfile, highestTrophy, recordTournament, reviveProfile } from "../core/progress";
import {
  GRADES,
  PLAYER_ID,
  TIERS,
  abandonTournament,
  canEnter,
  createTournament,
  opponentCount,
  playerPairing,
  playerStanding,
  reportPlayerGame,
  reviveTournament,
  seeded,
  standings,
  summariseTournament,
  withSavedGame,
  type PlayedGame,
  type Tournament,
  type TournamentSummary,
} from "../core/tournament";
import {
  HISTORY_KEPT,
  TOURNAMENTS_KEY,
  getTournamentBook,
  parseTournamentBook,
  resetTournamentStoreForTests,
  saveTournament,
  tournamentWriteFailed,
} from "../core/tournamentStore";

const NOW = "2026-12-28T00:00:00.000Z";
const played = (outcome: PlayedGame["outcome"], over: Partial<PlayedGame> = {}): PlayedGame => ({
  outcome,
  reason: outcome === "draw" ? "stalemate" : "checkmate",
  sans: ["e4", "e5"],
  violations: [],
  ...over,
});
function playOut(tournament: Tournament, outcome: (round: number) => PlayedGame["outcome"]): Tournament {
  let current = tournament;
  while (current.status === "active") current = reportPlayerGame(current, played(outcome(current.rounds.length)), NOW);
  return current;
}

describe("the six competitions", () => {
  it("have 10 to 30 computer opponents, an even field and get harder tier by tier", () => {
    let previous = 0;
    for (const tier of TIERS) {
      const opponents = opponentCount(tier);
      expect(opponents).toBeGreaterThanOrEqual(10);
      expect(opponents).toBeLessThanOrEqual(30);
      expect(opponents % 2).toBe(1);
      const total = Object.entries(tier.field).reduce((sum, [grade, count]) => sum + GRADES[grade as keyof typeof GRADES].rating * (count ?? 0), 0);
      expect(total / opponents).toBeGreaterThan(previous);
      previous = total / opponents;
      expect(tier.prize).toBe(TIER_PRIZE[tier.id]);
    }
  });

  it("mix the levels the way each event is described", () => {
    const [klass, school, , , asia, world] = TIERS;
    expect(klass.field.beginner).toBeGreaterThan(0);
    expect(klass.field.medium).toBeGreaterThan(0);
    expect(klass.field.easy).toBeGreaterThan((klass.field.beginner ?? 0) + (klass.field.medium ?? 0));
    // The school event is the class event one level up.
    expect(Object.keys(school.field)).toEqual(["easy", "medium", "hard"]);
    expect((asia.field.expert ?? 0) + (asia.field.elite ?? 0)).toBeGreaterThan(opponentCount(asia) * 0.8);
    expect(world.field).toEqual({ elite: 29 });
  });

  it("open only after the one below has been won", () => {
    expect(canEnter("class", {})).toBe(true);
    expect(canEnter("school", {})).toBe(false);
    expect(canEnter("school", { class: 1 })).toBe(true);
    expect(canEnter("city", { class: 3 })).toBe(false);
    expect(canEnter("world", { class: 1, school: 1, city: 1, national: 1 })).toBe(false);
    expect(canEnter("world", { asia: 1 })).toBe(true);
  });
});

describe("Swiss pairing", () => {
  it("pairs everyone every round with no rematch, for every tier and many seeds", () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const done = playOut(createTournament(tier.id, "Po", seed, NOW), (round) => (["win", "draw", "loss"] as const)[(round + seed) % 3]);
        expect(done.rounds).toHaveLength(tier.rounds);
        const met = new Set<string>();
        for (const round of done.rounds) {
          const seen = new Set<string>();
          for (const pairing of round.pairings) {
            expect(pairing.result).not.toBeNull();
            seen.add(pairing.white);
            seen.add(pairing.black);
            const key = [pairing.white, pairing.black].sort().join("|");
            expect(met.has(key)).toBe(false);
            met.add(key);
          }
          expect(seen.size).toBe(done.entrants.length);
        }
      }
    }
  });

  it("never fails or stalls, whatever the player's results", () => {
    const started = Date.now();
    for (const tier of TIERS) {
      for (let seed = 1000; seed < 1150; seed += 1) {
        const dice = seeded(seed * 7919);
        const done = playOut(createTournament(tier.id, "Po", seed, NOW), () => (["win", "draw", "loss"] as const)[Math.floor(dice() * 3)]);
        expect(done.rounds).toHaveLength(tier.rounds);
        const pairs = done.rounds.flatMap((round) => round.pairings.map((pairing) => [pairing.white, pairing.black].sort().join("|")));
        expect(new Set(pairs).size).toBe(pairs.length);
      }
    }
    // 900 whole events, 6300 rounds drawn: a search that blew up would show here.
    expect(Date.now() - started).toBeLessThan(20_000);
  });

  it("keeps colours fair: nobody is more than two games out of balance", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const done = playOut(createTournament("world", "Po", seed, NOW), () => "draw");
      for (const entrant of done.entrants) {
        let balance = 0;
        for (const round of done.rounds) {
          for (const pairing of round.pairings) {
            if (pairing.white === entrant.id) balance += 1;
            if (pairing.black === entrant.id) balance -= 1;
          }
        }
        expect(Math.abs(balance)).toBeLessThanOrEqual(2);
      }
    }
  });

  it("puts leaders against leaders", () => {
    const done = playOut(createTournament("city", "Po", 7, NOW), () => "win");
    const last = done.rounds[done.rounds.length - 1];
    const before = { ...done, rounds: done.rounds.slice(0, -1) };
    const table = standings(before).filter((row) => row.entrant.id !== PLAYER_ID);
    const me = last.pairings.find((pairing) => pairing.white === PLAYER_ID || pairing.black === PLAYER_ID)!;
    const rival = me.white === PLAYER_ID ? me.black : me.white;
    const met = new Set(before.rounds.flatMap((round) => round.pairings).flatMap((pairing) => (pairing.white === PLAYER_ID ? [pairing.black] : pairing.black === PLAYER_ID ? [pairing.white] : [])));
    // After winning every game the player meets the best-placed rival not yet faced.
    const fresh = table.filter((row) => !met.has(row.entrant.id));
    expect(table.find((row) => row.entrant.id === rival)!.points).toBe(fresh[0].points);
    expect(met.size).toBe(before.rounds.length);
  });

  it("is reproducible from the seed and differs between seeds", () => {
    const a = playOut(createTournament("school", "Po", 42, NOW), () => "win");
    const b = playOut(createTournament("school", "Po", 42, NOW), () => "win");
    const c = playOut(createTournament("school", "Po", 43, NOW), () => "win");
    expect(a).toEqual(b);
    expect(a.entrants.map((entrant) => entrant.name)).not.toEqual(c.entrants.map((entrant) => entrant.name));
  });
});

describe("standings", () => {
  it("score 1 / ½ / 0 and make the winner of every game champion", () => {
    const done = playOut(createTournament("class", "Po", 3, NOW), () => "win");
    const me = playerStanding(done);
    expect(me.points).toBe(5);
    expect(me.place).toBe(1);
    expect(done.status).toBe("finished");
    expect(done.place).toBe(1);
    const mixed = playOut(createTournament("class", "Po", 3, NOW), (round) => (round === 1 ? "draw" : round === 2 ? "loss" : "win"));
    expect(playerStanding(mixed).points).toBe(3.5);
    const total = standings(mixed).reduce((sum, row) => sum + row.points, 0);
    // Every game hands out exactly one point.
    expect(total).toBe((mixed.entrants.length / 2) * mixed.rounds.length);
  });

  it("split ties by Buchholz", () => {
    const done = playOut(createTournament("national", "Po", 11, NOW), () => "draw");
    const table = standings(done);
    for (let index = 1; index < table.length; index += 1) {
      const above = table[index - 1];
      const row = table[index];
      expect(above.points).toBeGreaterThanOrEqual(row.points);
      if (above.points === row.points) expect(above.buchholz).toBeGreaterThanOrEqual(row.buchholz);
      expect(row.place).toBeGreaterThanOrEqual(above.place);
    }
  });
});

describe("saving, withdrawing and history", () => {
  it("survives a round trip through storage text mid-event, saved game included", () => {
    let current = createTournament("class", "Po", 5, NOW);
    current = reportPlayerGame(current, played("win"), NOW);
    current = withSavedGame(current, {
      round: 2,
      sans: ["d4", "d5", "c4"],
      whiteMs: 800_000,
      blackMs: 790_000,
      violations: { illegal: 1, touch: 2 },
      log: [{ kind: "illegal", ply: 2, penalty: "warning" }],
      thinkSeconds: 12,
    });
    const back = reviveTournament(JSON.parse(JSON.stringify(current)));
    expect(back).toEqual(current);
    // Continuing from the reloaded copy gives the same event as continuing from memory.
    expect(playOut(back!, () => "win")).toEqual(playOut(current, () => "win"));
  });

  it("rejects records it cannot trust", () => {
    const good = createTournament("class", "Po", 5, NOW);
    expect(reviveTournament(null)).toBeNull();
    expect(reviveTournament({ ...good, version: 99 })).toBeNull();
    expect(reviveTournament({ ...good, tier: "galaxy" })).toBeNull();
    expect(reviveTournament({ ...good, entrants: good.entrants.filter((entrant) => entrant.id !== PLAYER_ID) })).toBeNull();
    expect(reviveTournament({ ...good, rounds: [{ pairings: [{ white: "nobody", black: PLAYER_ID, result: null }] }] })).toBeNull();
  });

  it("forfeits every unplayed game on withdrawal and keeps the event as abandoned", () => {
    let current = createTournament("school", "Po", 9, NOW);
    current = reportPlayerGame(current, played("win"), NOW);
    current = withSavedGame(current, { round: 2, sans: ["e4"], whiteMs: 1, blackMs: 1, violations: { illegal: 0, touch: 0 }, log: [], thinkSeconds: 0 });
    const gone = abandonTournament(current, NOW);
    expect(gone.status).toBe("abandoned");
    expect(gone.rounds).toHaveLength(5);
    expect(gone.games.map((game) => game.reason)).toEqual(["checkmate", "forfeit", "forfeit", "forfeit", "forfeit"]);
    expect(gone.games.slice(1).every((game) => game.outcome === "loss")).toBe(true);
    // The game that was on the board keeps its moves.
    expect(gone.games[1].sans).toEqual(["e4"]);
    expect(playerStanding(gone).points).toBe(1);
    expect(playerPairing(gone)).toBeNull();
    expect(summariseTournament(gone)?.abandoned).toBe(true);
  });
});

/** In-memory stand-in so tests never touch a real player's events. */
class MemoryStorage {
  data = new Map<string, string>();
  fail = false;
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.fail) throw new Error("QuotaExceededError");
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

describe("the tournament store", () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
    (globalThis as { localStorage?: unknown }).localStorage = storage;
    resetTournamentStoreForTests();
    resetProfileStoreForTests();
  });

  it("keeps the running event and moves finished ones into a capped history", () => {
    const running = createTournament("class", "Po", 1, NOW);
    expect(saveTournament("p1", running)).toBe(true);
    resetTournamentStoreForTests();
    expect(getTournamentBook("p1").active).toEqual(running);
    for (let seed = 2; seed < 2 + HISTORY_KEPT + 3; seed += 1) {
      saveTournament("p1", playOut(createTournament("class", "Po", seed, `2026-12-28T00:00:${String(seed).padStart(2, "0")}.000Z`), () => "win"));
    }
    resetTournamentStoreForTests();
    const book = getTournamentBook("p1");
    expect(book.history).toHaveLength(HISTORY_KEPT);
    expect(book.active?.id).toBe(running.id);
    saveTournament("p1", abandonTournament(running, NOW));
    expect(getTournamentBook("p1").active).toBeNull();
    expect(getTournamentBook("p1").history[0].status).toBe("abandoned");
    // Another player sees none of it.
    expect(getTournamentBook("p2")).toEqual({ active: null, history: [] });
  });

  it("says so when a save does not reach storage", () => {
    storage.fail = true;
    expect(saveTournament("p1", createTournament("class", "Po", 1, NOW))).toBe(false);
    expect(tournamentWriteFailed()).toBe(true);
    storage.fail = false;
    expect(saveTournament("p1", createTournament("class", "Po", 1, NOW))).toBe(true);
    expect(tournamentWriteFailed()).toBe(false);
  });

  it("drops unreadable text and a removed player's events", () => {
    expect(parseTournamentBook("{not json")).toEqual({ active: null, history: [] });
    const first = getBook().profiles[0];
    const extra = addProfile("Na")!;
    saveTournament(extra.id, createTournament("class", "Na", 1, NOW));
    expect(storage.getItem(`${TOURNAMENTS_KEY}.${extra.id}`)).not.toBeNull();
    removeProfile(extra.id);
    expect(storage.getItem(`${TOURNAMENTS_KEY}.${extra.id}`)).toBeNull();
    expect(getBook().profiles).toHaveLength(1);
    expect(getBook().profiles[0].id).toBe(first.id);
  });
});

describe("tournament rewards", () => {
  const event = (over: Partial<TournamentSummary> = {}): TournamentSummary => ({
    id: `t${Math.random()}`,
    tier: "class",
    place: 1,
    fieldSize: 10,
    wins: 4,
    draws: 1,
    losses: 0,
    violations: 0,
    abandoned: false,
    ...over,
  });
  const ids = (list: { id: string }[]) => list.map((badge) => badge.id);

  it("give the champion the cup, the medal, the prize and the next tier", () => {
    const reward = recordTournament(createProfile("p", "Po"), event(), NOW);
    expect(reward.points).toBe(60);
    expect(ids(reward.badges)).toEqual(["medal-class", "cup-class", "tour-first", "tour-fairplay", "tour-unbeaten"]);
    expect(reward.profile.trophies.class).toBe(1);
    expect(highestTrophy(reward.profile)).toBe("class");
    expect(canEnter("school", reward.profile.trophies)).toBe(true);
  });

  it("give the podium a medal but no cup, and the rest a little for finishing", () => {
    const third = recordTournament(createProfile("p", "Po"), event({ place: 3, losses: 1, violations: 2 }), NOW);
    expect(third.points).toBe(18);
    expect(ids(third.badges)).toEqual(["medal-class", "tour-first"]);
    expect(third.profile.trophies.class).toBe(0);
    expect(canEnter("school", third.profile.trophies)).toBe(false);
    const sixth = recordTournament(createProfile("p", "Po"), event({ place: 6, losses: 3 }), NOW);
    expect(sixth.points).toBe(10);
    expect(ids(sixth.badges)).toEqual(["tour-first", "tour-fairplay"]);
  });

  it("give nothing for an abandoned event and never pay twice", () => {
    const start = createProfile("p", "Po");
    const quit = recordTournament(start, event({ abandoned: true, place: 1 }), NOW);
    expect(quit.points).toBe(0);
    expect(quit.badges).toEqual([]);
    expect(quit.profile.trophies.class).toBe(0);
    const once = recordTournament(start, event({ id: "same" }), NOW);
    const twice = recordTournament(once.profile, event({ id: "same" }), NOW);
    expect(twice.counted).toBe(false);
    expect(twice.profile.points).toBe(once.profile.points);
  });

  it("rewards a clean sweep and keeps trophies through storage", () => {
    const sweep = recordTournament(createProfile("p", "Po"), event({ tier: "world", wins: 9, draws: 0 }), NOW);
    expect(ids(sweep.badges)).toContain("tour-sweep");
    expect(ids(sweep.badges)).toContain("cup-world");
    expect(sweep.points).toBe(1200);
    const back = reviveProfile(JSON.parse(JSON.stringify(sweep.profile)), "x", "x");
    expect(back.trophies.world).toBe(1);
    expect(back.podiums.world).toBe(1);
    expect(back.recentEvents).toEqual(sweep.profile.recentEvents);
    // A profile saved before tournaments existed still loads.
    expect(reviveProfile({ id: "old", name: "Cũ", points: 5 }, "x", "x").trophies).toEqual({ class: 0, school: 0, city: 0, national: 0, asia: 0, world: 0 });
  });

  it("has one cup and one medal per tier, grander with each tier", () => {
    for (const kind of ["cup", "medal"] as const) {
      const row = TOURNAMENT_BADGES.filter((badge) => badge.trophy?.kind === kind);
      expect(row.map((badge) => badge.trophy?.tier)).toEqual([0, 1, 2, 3, 4, 5]);
    }
    expect(new Set(ALL_BADGES.map((badge) => badge.id)).size).toBe(ALL_BADGES.length);
  });
});

describe("conduct at the board", () => {
  const tap = (over: Partial<Tap>): Tap => ({ touchMove: true, holding: true, canMove: true, offBoard: false, sameSquare: false, legalTarget: false, ownPiece: false, ...over });

  it("binds the player to a touched piece that can move", () => {
    expect(judgeTap(tap({ holding: false, ownPiece: true }))).toBe("select");
    expect(judgeTap(tap({ legalTarget: true }))).toBe("move");
    expect(judgeTap(tap({ sameSquare: true, ownPiece: true }))).toBe("touch");
    expect(judgeTap(tap({ ownPiece: true }))).toBe("touch");
    expect(judgeTap(tap({ offBoard: true }))).toBe("ignore");
    expect(judgeTap(tap({}))).toBe("illegal");
  });

  it("with touch-move off, lets the player put a piece down or pick another", () => {
    const free = (over: Partial<Tap>): Tap => tap({ touchMove: false, ...over });
    expect(judgeTap(free({ holding: false, ownPiece: true }))).toBe("select");
    expect(judgeTap(free({ legalTarget: true }))).toBe("move");
    expect(judgeTap(free({ sameSquare: true, ownPiece: true }))).toBe("release");
    expect(judgeTap(free({ ownPiece: true }))).toBe("select");
    expect(judgeTap(free({ offBoard: true }))).toBe("release");
    // The illegal-move rule is a separate one and still applies.
    expect(judgeTap(free({}))).toBe("illegal");
  });

  it("lets go of a piece that has no legal move", () => {
    expect(judgeTap(tap({ canMove: false, ownPiece: true }))).toBe("select");
    expect(judgeTap(tap({ canMove: false, sameSquare: true, ownPiece: true }))).toBe("release");
    expect(judgeTap(tap({ canMove: false }))).toBe("release");
    expect(judgeTap(tap({ canMove: false, offBoard: true }))).toBe("release");
  });

  it("warns once for an illegal move, then takes the game", () => {
    expect(illegalPenalty(1)).toEqual({ kind: "warning", opponentBonusMs: ILLEGAL_MOVE_BONUS_MS });
    expect(illegalPenalty(2)).toEqual({ kind: "loss" });
    expect(canStillMate(["k"])).toBe(false);
    expect(canStillMate(["k", "n"])).toBe(false);
    expect(canStillMate(["k", "b"])).toBe(false);
    expect(canStillMate(["k", "p"])).toBe(true);
    expect(canStillMate(["k", "n", "b"])).toBe(true);
  });
});

describe("a game under tournament rules", () => {
  const start = (over: Partial<Parameters<GameController["start"]>[0]> = {}) => {
    const controller = new GameController();
    controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: 15, incrementSeconds: 10, rules: "tournament", ...over });
    return controller;
  };

  it("adds the increment to the mover and never takes a move back", async () => {
    const controller = start();
    await controller.tryMove("e2", "e4");
    const snapshot = controller.getSnapshot();
    expect(snapshot.clock.whiteMs).toBeGreaterThan(15 * 60_000 + 9_000);
    expect(snapshot.clock.blackMs).toBeLessThanOrEqual(15 * 60_000);
    expect(snapshot.canUndo).toBe(false);
    expect(controller.undo()).toBe(false);
    expect(controller.getSnapshot().sanList).toEqual(["e4"]);
    controller.dispose();
  });

  it("still allows take-backs in a casual game", async () => {
    const controller = new GameController();
    controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: null });
    await controller.tryMove("e2", "e4");
    expect(controller.undo()).toBe(true);
    controller.reportIllegalMove();
    expect(controller.getSnapshot().violations.illegal).toBe(0);
    controller.dispose();
  });

  it("gives the opponent two minutes for the first illegal move and the game for the second", () => {
    const controller = start();
    const seen: string[] = [];
    controller.on("violation", (event) => seen.push(`${event.kind}:${event.penalty ?? ""}`));
    controller.reportTouchViolation();
    controller.reportIllegalMove();
    let snapshot = controller.getSnapshot();
    expect(snapshot.status).toBe("playing");
    expect(snapshot.violations).toEqual({ illegal: 1, touch: 1 });
    expect(snapshot.clock.blackMs).toBe(15 * 60_000 + ILLEGAL_MOVE_BONUS_MS);
    controller.reportIllegalMove();
    snapshot = controller.getSnapshot();
    expect(snapshot.status).toBe("over");
    expect(snapshot.result).toEqual({ winner: "b", reason: "illegal" });
    expect(seen).toEqual(["touch:", "illegal:warning", "illegal:loss"]);
    controller.dispose();
  });

  it("draws instead when the opponent could never mate", () => {
    const controller = start({ fen: "8/8/8/4k3/8/8/4P3/4K3 w - - 0 1" });
    controller.reportIllegalMove();
    controller.reportIllegalMove();
    expect(controller.getSnapshot().result).toEqual({ winner: null, reason: "illegal" });
    controller.dispose();
  });

  it("picks an adjourned game up with its moves, clocks and breaches", () => {
    const controller = start({ resume: { sans: ["e4", "e5", "Nf3"], whiteMs: 500_000, blackMs: 400_000, violations: { illegal: 1, touch: 3 } } });
    const snapshot = controller.getSnapshot();
    expect(snapshot.sanList).toEqual(["e4", "e5", "Nf3"]);
    expect(snapshot.turn).toBe("b");
    expect(snapshot.moves).toHaveLength(3);
    expect(snapshot.clock.whiteMs).toBe(500_000);
    expect(snapshot.clock.blackMs).toBe(400_000);
    expect(snapshot.violations).toEqual({ illegal: 1, touch: 3 });
    // One more illegal move after the adjournment is the second one.
    controller.reportIllegalMove();
    expect(controller.getSnapshot().status).toBe("over");
    controller.dispose();
  });
});

describe("post-game analysis", () => {
  it("turns scores into winning chances", () => {
    expect(winChance(0)).toBe(50);
    expect(winChance(100)).toBeGreaterThan(58);
    expect(winChance(100)).toBeLessThan(60);
    expect(winChance(MATE_SCORE)).toBeGreaterThan(99.9);
    expect(winChance(-300) + winChance(300)).toBeCloseTo(100);
    expect(moveAccuracy(0)).toBeCloseTo(100, 2);
    expect(moveAccuracy(30)).toBeLessThan(30);
  });

  it("grades by winning chances given away", () => {
    const base = { isBest: false, sacrifice: false, before: 50, after: 50 };
    expect(grade({ ...base, loss: 0, isBest: true })).toBe("best");
    expect(grade({ ...base, loss: 3 })).toBe("good");
    expect(grade({ ...base, loss: 7 })).toBe("inaccuracy");
    expect(grade({ ...base, loss: 15 })).toBe("mistake");
    expect(grade({ ...base, loss: 35 })).toBe("blunder");
  });

  it("calls a move brilliant only for a sound sacrifice in a game not yet won", () => {
    const sound = { loss: 0, isBest: true, sacrifice: true, before: 55, after: 60 };
    expect(grade(sound)).toBe("brilliant");
    expect(grade({ ...sound, sacrifice: false })).toBe("best");
    expect(grade({ ...sound, before: 97, after: 98 })).toBe("best");
    expect(grade({ ...sound, isBest: false, loss: 25 })).toBe("blunder");
  });

  it("recognises a piece left to be taken", () => {
    const offer = new Chess("r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1");
    const sacrifice = offer.move("Bxf7+");
    expect(isSacrifice(offer, sacrifice)).toBe(true);
    const quiet = new Chess();
    expect(isSacrifice(quiet, quiet.move("Nf3"))).toBe(false);
    const trade = new Chess("rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2");
    expect(isSacrifice(trade, trade.move("exd5"))).toBe(false);
  });

  it("grades a whole game: the fool's mate blunders and the mating move", async () => {
    const sans = ["f3", "e5", "g4", "Qh4#"];
    // Scores for the side to move in each position, as an engine would give them.
    const script: Evaluation[] = [
      { score: 30, best: "e2e4" },
      { score: 60, best: "e7e5" },
      { score: -60, best: "b1c3" },
      { score: MATE_SCORE - 1, best: "d8h4" },
    ];
    let calls = 0;
    const progress: number[] = [];
    const notes = await analyseGame(sans, async () => script[calls++], (done) => progress.push(done));
    expect(calls).toBe(4);
    expect(progress[progress.length - 1]).toBe(1);
    expect(notes).not.toBeNull();
    expect(notes!.map((note) => note.label)).toEqual(["inaccuracy", "best", "blunder", "best"]);
    expect(notes![0].better).toBe("e4");
    expect(notes![2].better).toBe("Nc3");
    expect(notes![3].cp).toBe(-MATE_SCORE);
    const white = sideReport(notes!, "w");
    const black = sideReport(notes!, "b");
    expect(white.counts.blunder).toBe(1);
    expect(black.counts.best).toBe(2);
    expect(black.accuracy).toBe(100);
    expect(white.accuracy).toBeLessThan(60);
  });

  it("gives up cleanly on moves that do not replay or an engine that does not answer", async () => {
    expect(await analyseGame(["e4", "Ke5"], async () => ({ score: 0, best: null }))).toBeNull();
    expect(await analyseGame(["e4"], async () => null)).toBeNull();
  });
});
