import { describe, expect, it } from "vitest";
import {
  ALL_BADGES,
  LESSON_STAR_POINTS,
  LOSS_POINTS,
  MATCH_BADGES,
  RANKS,
  WIN_POINTS,
  createProfile,
  nextRank,
  pointsFor,
  rankFor,
  recordLesson,
  recordMatch,
  reviveProfile,
  starsFor,
  type MatchSummary,
} from "../core/progress";

let counter = 0;
function game(over: Partial<MatchSummary> = {}): MatchSummary {
  counter += 1;
  return {
    id: `g${counter}`,
    difficulty: "medium",
    outcome: "win",
    reason: "checkmate",
    playerColor: "w",
    playerMoves: 40,
    thinkSeconds: 600,
    undoCount: 0,
    matePiece: "q",
    promotions: 0,
    castled: false,
    piecesLost: ["p", "p", "n", "b", "r"],
    ...over,
  };
}
const ids = (badges: { id: string }[]) => badges.map((badge) => badge.id);

describe("ranking points", () => {
  it("pays more for stronger opponents and something for every finished game", () => {
    expect(WIN_POINTS.beginner).toBeLessThan(WIN_POINTS.easy);
    expect(WIN_POINTS.easy).toBeLessThan(WIN_POINTS.medium);
    expect(WIN_POINTS.medium).toBeLessThan(WIN_POINTS.hard);
    expect(WIN_POINTS.hard).toBeLessThan(WIN_POINTS.expert);
    expect(pointsFor(game({ outcome: "loss" }))).toBe(LOSS_POINTS);
    expect(pointsFor(game({ outcome: "draw", difficulty: "expert" }))).toBe(36);
  });

  it("halves a win that used take-backs", () => {
    expect(pointsFor(game({ difficulty: "hard" }))).toBe(70);
    expect(pointsFor(game({ difficulty: "hard", undoCount: 2 }))).toBe(35);
  });

  it("does not pay for starting a game and giving up at once", () => {
    const start = createProfile("p", "An");
    for (const reason of ["resignation", "timeout"] as const) {
      const quit = recordMatch(start, game({ outcome: "loss", reason, playerMoves: 0, matePiece: null }));
      expect(quit.counted).toBe(false);
      expect(quit.points).toBe(0);
      expect(quit.profile.games).toBe(0);
    }
    // A real fight that ends in resignation, or a quick checkmate, still counts.
    expect(recordMatch(start, game({ outcome: "loss", reason: "resignation", playerMoves: 25, matePiece: null })).profile.games).toBe(1);
    expect(recordMatch(start, game({ outcome: "loss", reason: "checkmate", playerMoves: 3, matePiece: null })).points).toBe(LOSS_POINTS);
  });

  it("never rewards the same game twice", () => {
    const first = recordMatch(createProfile("p", "An"), game({ id: "same" }));
    const again = recordMatch(first.profile, game({ id: "same" }));
    expect(first.counted).toBe(true);
    expect(again.counted).toBe(false);
    expect(again.points).toBe(0);
    expect(again.badges).toEqual([]);
    expect(again.profile).toBe(first.profile);
    expect(first.profile.wins).toBe(1);
  });

  it("derives the title from points and reports a promotion once", () => {
    expect(rankFor(0).id).toBe("recruit");
    expect(rankFor(RANKS[3].points).id).toBe(RANKS[3].id);
    expect(rankFor(RANKS[3].points - 1).id).toBe(RANKS[2].id);
    expect(rankFor(10 ** 6).id).toBe(RANKS[RANKS.length - 1].id);
    expect(nextRank(10 ** 6)).toBeNull();
    expect(nextRank(15)).toMatchObject({ missing: 15, progress: 0.5 });
    for (let i = 1; i < RANKS.length; i += 1) expect(RANKS[i].points).toBeGreaterThan(RANKS[i - 1].points);

    // 40 points for a Medium win crosses the 30-point line exactly once.
    const first = recordMatch(createProfile("p", "An"), game());
    expect(first.promotedTo?.id).toBe("squire");
    const second = recordMatch(first.profile, game({ outcome: "loss" }));
    expect(second.promotedTo).toBeNull();
  });
});

describe("badges", () => {
  it("has unique ids and a title and instructions in both languages", () => {
    const seen = new Set(ALL_BADGES.map((badge) => badge.id));
    expect(seen.size).toBe(ALL_BADGES.length);
    expect(ALL_BADGES.length).toBeGreaterThanOrEqual(30);
    for (const badge of ALL_BADGES) {
      for (const text of [badge.title.vi, badge.title.en, badge.how.vi, badge.how.en]) {
        expect(text.trim().length, badge.id).toBeGreaterThan(2);
      }
    }
  });

  it("awards the first win, the opponent and the manner of winning", () => {
    const reward = recordMatch(
      createProfile("p", "An"),
      game({ difficulty: "easy", matePiece: "n", playerMoves: 18, castled: true, piecesLost: ["p"] }),
    );
    expect(ids(reward.badges)).toEqual(
      expect.arrayContaining(["wins-1", "beat-easy", "mate-n", "swift-30", "swift-20", "castle-win", "keep-queen", "iron-army"]),
    );
    expect(ids(reward.badges)).not.toContain("swift-10");
    expect(ids(reward.badges)).not.toContain("mate-q");
    expect(ids(reward.badges)).not.toContain("black-win");
  });

  it("gives nothing for the manner of winning when the game was lost", () => {
    const reward = recordMatch(createProfile("p", "An"), game({ outcome: "loss", matePiece: null, playerMoves: 8, piecesLost: [] }));
    expect(reward.badges).toEqual([]);
    expect(reward.profile.losses).toBe(1);
  });

  it("refuses the Hard and Expert badges to a win that took moves back", () => {
    const tainted = recordMatch(createProfile("p", "An"), game({ difficulty: "expert", undoCount: 1 }));
    expect(ids(tainted.badges)).not.toContain("beat-expert");
    expect(ids(tainted.badges)).not.toContain("no-takeback");
    const clean = recordMatch(tainted.profile, game({ difficulty: "expert" }));
    expect(ids(clean.badges)).toEqual(expect.arrayContaining(["beat-expert", "no-takeback"]));
  });

  it("counts winning streaks and resets them on a loss", () => {
    let profile = createProfile("p", "An");
    const earned: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const reward = recordMatch(profile, game());
      profile = reward.profile;
      earned.push(...ids(reward.badges));
    }
    expect(earned).toContain("streak-3");
    expect(profile.streak).toBe(3);
    profile = recordMatch(profile, game({ outcome: "loss" })).profile;
    expect(profile.streak).toBe(0);
    expect(profile.bestStreak).toBe(3);
    const back = recordMatch(profile, game());
    expect(ids(back.badges)).toContain("never-give-up");
  });

  it("does not hand out the comeback badge for a win that follows a win", () => {
    let profile = recordMatch(createProfile("p", "An"), game()).profile;
    const reward = recordMatch(profile, game());
    expect(ids(reward.badges)).not.toContain("never-give-up");
    profile = reward.profile;
    expect(profile.badges["never-give-up"]).toBeUndefined();
  });

  it("rewards effort as well as results", () => {
    let profile = createProfile("p", "An");
    const earned: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const reward = recordMatch(profile, game({ outcome: "loss", difficulty: "expert", reason: "checkmate", matePiece: null }));
      profile = reward.profile;
      earned.push(...ids(reward.badges));
    }
    expect(earned).toEqual(expect.arrayContaining(["brave", "games-10"]));
    expect(profile.points).toBe(10 * LOSS_POINTS);
  });

  it("never awards a badge twice", () => {
    let profile = createProfile("p", "An");
    const all: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      const reward = recordMatch(profile, game({ matePiece: "q" }));
      profile = reward.profile;
      all.push(...ids(reward.badges));
    }
    expect(new Set(all).size).toBe(all.length);
    expect(Object.keys(profile.badges).sort()).toEqual([...all].sort());
  });

  it("every match badge can actually be earned by some game", () => {
    // Guards against a badge whose rule can never be true.
    const reachable = new Set<string>();
    let profile = createProfile("p", "An");
    const kinds = ["q", "r", "b", "n", "p"] as const;
    const levels = ["beginner", "easy", "medium", "hard", "expert"] as const;
    const play = (over: Partial<MatchSummary>) => {
      const reward = recordMatch(profile, game(over));
      profile = reward.profile;
      for (const badge of reward.badges) reachable.add(badge.id);
    };
    play({ outcome: "loss" });
    play({ outcome: "draw", difficulty: "hard", reason: "stalemate", matePiece: null });
    play({ outcome: "loss" });
    for (const level of levels) play({ difficulty: level });
    for (const kind of kinds) play({ matePiece: kind });
    play({ playerMoves: 9, thinkSeconds: 60, promotions: 1, castled: true, piecesLost: [], playerColor: "b" });
    for (let i = 0; i < 110; i += 1) play({});
    expect(MATCH_BADGES.map((badge) => badge.id).filter((id) => !reachable.has(id))).toEqual([]);
  });
});

describe("lessons", () => {
  const lessons = ["a", "b", "c", "d"];

  it("turns slips into stars", () => {
    expect(starsFor(0, 0)).toBe(3);
    expect(starsFor(1, 0)).toBe(2);
    expect(starsFor(1, 1)).toBe(2);
    expect(starsFor(2, 1)).toBe(1);
  });

  it("pays only for stars not earned before", () => {
    const first = recordLesson(createProfile("p", "An"), "a", 2, lessons);
    expect(first.points).toBe(2 * LESSON_STAR_POINTS);
    expect(ids(first.badges)).toEqual(["school-first"]);
    const same = recordLesson(first.profile, "a", 2, lessons);
    expect(same.points).toBe(0);
    const worse = recordLesson(same.profile, "a", 1, lessons);
    expect(worse.profile.lessons.a).toBe(2);
    const better = recordLesson(worse.profile, "a", 3, lessons);
    expect(better.points).toBe(LESSON_STAR_POINTS);
    expect(better.profile.lessons.a).toBe(3);
  });

  it("awards the school badges at half, all, and all gold", () => {
    let profile = createProfile("p", "An");
    const earned: string[] = [];
    for (const id of lessons) {
      const reward = recordLesson(profile, id, 2, lessons);
      profile = reward.profile;
      earned.push(...ids(reward.badges));
    }
    expect(earned).toEqual(["school-first", "school-half", "school-all"]);
    for (const id of lessons) {
      const reward = recordLesson(profile, id, 3, lessons);
      profile = reward.profile;
      earned.push(...ids(reward.badges));
    }
    expect(earned[earned.length - 1]).toBe("school-stars");
  });
});

describe("stored profiles", () => {
  it("survives a round trip through JSON", () => {
    const played = recordMatch(createProfile("p1", "Bình"), game()).profile;
    expect(reviveProfile(JSON.parse(JSON.stringify(played)), "x", "y")).toEqual(played);
  });

  it("replaces unreadable data with a fresh profile instead of throwing", () => {
    for (const junk of [null, 42, "x", [], { points: -5, winsBy: "no", badges: 7, name: "   " }]) {
      const profile = reviveProfile(junk, "id", "Bạn");
      expect(profile.points).toBe(0);
      expect(profile.name).toBe("Bạn");
      expect(profile.winsBy.expert).toBe(0);
      expect(profile.badges).toEqual({});
    }
  });
});
