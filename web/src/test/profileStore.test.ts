import { beforeEach, describe, expect, it } from "vitest";
import { summariseMatch } from "../core/matchSummary";
import { recordMatch } from "../core/progress";
import {
  MAX_PROFILES,
  PROFILES_KEY,
  addProfile,
  getActiveProfile,
  getBook,
  parseBook,
  removeProfile,
  renameProfile,
  resetProfileStoreForTests,
  saveProfile,
  setActiveProfile,
} from "../core/profileStore";
import type { GameSnapshot, LedgerMove } from "../core/types";

/** In-memory stand-in so tests never touch a real player's progress. */
class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
  (globalThis as { localStorage?: unknown }).localStorage = storage;
  resetProfileStoreForTests();
});

const move = (over: Partial<LedgerMove>): LedgerMove => ({
  ply: 0,
  number: 1,
  color: "w",
  kind: "p",
  san: "e4",
  from: "e2",
  to: "e4",
  capture: false,
  castle: false,
  promotion: null,
  check: false,
  mate: false,
  ...over,
});

type Finished = Parameters<typeof summariseMatch>[0];
const finished = (over: Partial<Finished>): Finished => ({
  status: "over",
  mode: "ai",
  difficulty: "easy",
  playerColor: "w",
  result: { winner: "w", reason: "checkmate" },
  moves: [],
  captured: [],
  ...over,
});
const tracking = { id: "g1", undoCount: 0, thinkSeconds: 91.6 };

describe("match summary", () => {
  it("only summarises finished games against the computer", () => {
    for (const mode of ["hotseat", "online", "demo", "attract"] as GameSnapshot["mode"][]) {
      expect(summariseMatch(finished({ mode }), tracking)).toBeNull();
    }
    expect(summariseMatch(finished({ status: "playing" }), tracking)).toBeNull();
    expect(summariseMatch(finished({ result: null }), tracking)).toBeNull();
    expect(summariseMatch(finished({}), tracking)).not.toBeNull();
  });

  it("reads the player's own moves, losses and the mating piece", () => {
    const summary = summariseMatch(
      finished({
        moves: [
          move({ san: "O-O", kind: "k", castle: true }),
          move({ color: "b", san: "Nf6", kind: "n" }),
          move({ san: "a8=N#", kind: "p", promotion: "n", mate: true, check: true }),
        ],
        captured: [
          { kind: "q", color: "w" },
          { kind: "p", color: "w" },
          { kind: "r", color: "b" },
        ],
      }),
      tracking,
    );
    expect(summary).toMatchObject({
      outcome: "win",
      playerMoves: 2,
      thinkSeconds: 92,
      castled: true,
      promotions: 1,
      // Mated as the knight it became, not as a pawn.
      matePiece: "n",
      piecesLost: ["q", "p"],
    });
  });

  it("scores from the player's side, whichever colour they hold", () => {
    const asBlack = finished({ playerColor: "b", result: { winner: "w", reason: "checkmate" }, moves: [move({ mate: true })] });
    expect(summariseMatch(asBlack, tracking)).toMatchObject({ outcome: "loss", matePiece: null, playerMoves: 0 });
    expect(summariseMatch(finished({ result: { winner: null, reason: "stalemate" } }), tracking)?.outcome).toBe("draw");
  });
});

describe("profile store", () => {
  it("starts with one profile and keeps progress across a reload", () => {
    const first = getActiveProfile();
    expect(getBook().profiles).toHaveLength(1);
    const summary = summariseMatch(finished({ moves: [move({ mate: true, kind: "q" })] }), tracking);
    saveProfile(recordMatch(first, summary!).profile);
    expect(storage.getItem(PROFILES_KEY)).toContain('"wins":1');

    // "Quit and relaunch": drop the in-memory copy and read storage again.
    resetProfileStoreForTests();
    const again = getActiveProfile();
    expect(again.id).toBe(first.id);
    expect(again.wins).toBe(1);
    expect(again.badges["wins-1"]).toBeTruthy();
  });

  it("keeps each player's progress separate", () => {
    const an = getActiveProfile();
    renameProfile(an.id, "An");
    const binh = addProfile("Bình");
    expect(getActiveProfile().id).toBe(binh!.id);
    saveProfile({ ...binh!, points: 50 });
    setActiveProfile(an.id);
    expect(getActiveProfile()).toMatchObject({ name: "An", points: 0 });
    resetProfileStoreForTests();
    expect(getBook().profiles.map((profile) => [profile.name, profile.points])).toEqual([
      ["An", 0],
      ["Bình", 50],
    ]);
  });

  it("caps the number of players and never removes the last one", () => {
    for (let i = 0; i < MAX_PROFILES + 3; i += 1) addProfile(`P${i}`);
    expect(getBook().profiles).toHaveLength(MAX_PROFILES);
    for (const profile of [...getBook().profiles]) removeProfile(profile.id);
    expect(getBook().profiles).toHaveLength(1);
    expect(getBook().active).toBe(getBook().profiles[0].id);
  });

  it("recovers from corrupt or foreign data", () => {
    for (const junk of ["{not json", "42", '{"profiles":"x"}', '{"active":"ghost","profiles":[{"id":"a"},{"id":"a"}]}']) {
      const book = parseBook(junk);
      expect(book.profiles.length).toBeGreaterThan(0);
      expect(new Set(book.profiles.map((profile) => profile.id)).size).toBe(book.profiles.length);
      expect(book.profiles.some((profile) => profile.id === book.active)).toBe(true);
    }
  });

  it("keeps working when storage throws", () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    resetProfileStoreForTests();
    const profile = getActiveProfile();
    expect(() => saveProfile({ ...profile, points: 7 })).not.toThrow();
    expect(getActiveProfile().points).toBe(7);
  });
});
