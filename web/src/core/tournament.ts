/**
 * Tournaments ("Thi đấu"): six competitions, from the classroom to the world
 * championship, each a Swiss-system event against computer opponents.
 *
 * Pure TypeScript: no DOM, no storage, no engine. Everything random comes from
 * a seed stored in the tournament, so a saved event reloads to exactly the same
 * field, pairings and results.
 *
 * HOW AN EVENT RUNS
 * -----------------
 * - The field is the player plus an odd number of computer opponents (11 to
 *   29), so it is always even and nobody sits a round out.
 * - Each round pairs players on equal (or nearest) points who have not met
 *   before, balancing colours. The player's own game is really played; games
 *   between two computers are decided by their ratings and stored, never
 *   replayed.
 * - Win 1, draw ½, loss 0. Ties are split by Buchholz (the sum of the
 *   opponents' scores), then Sonneborn-Berger, then number of wins.
 * - A game that is not played is lost by forfeit. Withdrawing forfeits every
 *   remaining game and the event is kept in the history as abandoned.
 *
 * The pairing is a simplified Swiss, not the full FIDE Dutch system: it keeps
 * the rules that matter to a player (same score, no rematch, fair colours).
 */

import { GRADE_LEVELS } from "@game/grades";
import type { Words } from "./progress";
import type { Difficulty, EndReason, Faction, TierId, ViolationCount } from "./types";

export const TOURNAMENT_VERSION = 1;

// ------------------------------------------------------------------- grades

/** Opponent strengths, weakest first. Finer than the five menu levels. */
export type GradeId = "beginner" | "easy" | "medium" | "hard" | "strong" | "expert" | "elite";

export interface Grade {
  id: GradeId;
  /** The menu level this grade counts as for ranking points and badges. */
  base: Difficulty;
  /** Nominal rating, used for seeding and for games between two computers. */
  rating: number;
  /** Engine settings, in whatever form this game's engine takes them. */
  level: unknown;
  label: Words;
}

export const GRADES: Record<GradeId, Grade> = {
  beginner: { id: "beginner", base: "beginner", rating: 400, level: GRADE_LEVELS.beginner, label: { vi: "Mới bắt đầu", en: "Beginner" } },
  easy: { id: "easy", base: "easy", rating: 700, level: GRADE_LEVELS.easy, label: { vi: "Dễ", en: "Easy" } },
  medium: { id: "medium", base: "medium", rating: 1000, level: GRADE_LEVELS.medium, label: { vi: "Trung bình", en: "Medium" } },
  hard: { id: "hard", base: "hard", rating: 1400, level: GRADE_LEVELS.hard, label: { vi: "Khó", en: "Hard" } },
  strong: {
    id: "strong",
    base: "hard",
    rating: 1800,
    level: GRADE_LEVELS.strong,
    label: { vi: "Rất khó", en: "Very Hard" },
  },
  expert: { id: "expert", base: "expert", rating: 2300, level: GRADE_LEVELS.expert, label: { vi: "Chuyên gia", en: "Expert" } },
  // Full strength with twice the thinking time: as strong as this app can play.
  elite: {
    id: "elite",
    base: "expert",
    rating: 2700,
    level: GRADE_LEVELS.elite,
    label: { vi: "Siêu đại kiện tướng", en: "Super Grandmaster" },
  },
};

export const GRADE_ORDER: readonly GradeId[] = ["beginner", "easy", "medium", "hard", "strong", "expert", "elite"];

// -------------------------------------------------------------------- tiers

export interface Tier {
  id: TierId;
  /** 0 = class ... 5 = world. */
  rank: number;
  name: Words;
  /** What winning it makes the player. */
  title: Words;
  /** How many opponents of each grade. The total is odd. */
  field: Partial<Record<GradeId, number>>;
  rounds: number;
  /** Minutes on each clock, and seconds added after every move. */
  minutes: number;
  increment: number;
  /** The tier that must have been won first, or null. */
  requires: TierId | null;
  /** Ranking points for the champion; second and third get a share. */
  prize: number;
}

export const TIERS: readonly Tier[] = [
  {
    id: "class",
    rank: 0,
    name: { vi: "Giải lớp", en: "Class Tournament" },
    title: { vi: "Vô địch lớp", en: "Class Champion" },
    field: { beginner: 2, easy: 7, medium: 2 },
    rounds: 5,
    minutes: 15,
    increment: 10,
    requires: null,
    prize: 60,
  },
  {
    id: "school",
    rank: 1,
    name: { vi: "Giải trường", en: "School Tournament" },
    title: { vi: "Vô địch trường", en: "School Champion" },
    field: { easy: 3, medium: 7, hard: 3 },
    rounds: 5,
    minutes: 15,
    increment: 10,
    requires: "class",
    prize: 120,
  },
  {
    id: "city",
    rank: 2,
    name: { vi: "Giải thành phố", en: "City Championship" },
    title: { vi: "Vô địch thành phố", en: "City Champion" },
    field: { medium: 4, hard: 9, strong: 4 },
    rounds: 6,
    minutes: 25,
    increment: 10,
    requires: "school",
    prize: 220,
  },
  {
    id: "national",
    rank: 3,
    name: { vi: "Giải quốc gia", en: "National Championship" },
    title: { vi: "Vô địch quốc gia", en: "National Champion" },
    field: { hard: 5, strong: 11, expert: 5 },
    rounds: 7,
    minutes: 25,
    increment: 10,
    requires: "city",
    prize: 400,
  },
  {
    id: "asia",
    rank: 4,
    name: { vi: "Giải châu Á", en: "Asian Championship" },
    title: { vi: "Vô địch châu Á", en: "Champion of Asia" },
    field: { strong: 4, expert: 19, elite: 2 },
    rounds: 8,
    minutes: 45,
    increment: 15,
    requires: "national",
    prize: 700,
  },
  {
    id: "world",
    rank: 5,
    name: { vi: "Giải thế giới", en: "World Championship" },
    title: { vi: "Vô địch thế giới", en: "World Champion" },
    field: { elite: 29 },
    rounds: 9,
    minutes: 45,
    increment: 15,
    requires: "asia",
    prize: 1200,
  },
];

export const TIER_IDS: readonly TierId[] = TIERS.map((tier) => tier.id);

export function tierOf(id: TierId): Tier {
  return TIERS.find((tier) => tier.id === id) ?? TIERS[0];
}

export function opponentCount(tier: Tier): number {
  return Object.values(tier.field).reduce((sum, count) => sum + (count ?? 0), 0);
}

/** A tier is open once the one below it has been won at least once. */
export function canEnter(tier: TierId, trophies: Partial<Record<TierId, number>>): boolean {
  const needs = tierOf(tier).requires;
  return needs === null || (trophies[needs] ?? 0) > 0;
}

// ---------------------------------------------------------------- randomness

/** Small seeded generator (mulberry32): the same seed always gives the same event. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(...parts: (string | number)[]): number {
  let value = 0x811c9dc5;
  for (const unit of parts.join("|")) {
    value ^= unit.charCodeAt(0);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

// --------------------------------------------------------------------- names
//
// Invented opponents. Given names and family names are combined at random, so
// none of these is meant to be a real person.

const VI_FAMILY = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý", "Phan", "Võ"];
const VI_GIVEN = [
  "An", "Bình", "Chi", "Dũng", "Giang", "Hà", "Hải", "Hoa", "Khoa", "Lan", "Linh", "Long", "Mai", "Minh", "Nam",
  "Ngọc", "Nhi", "Phúc", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Thu", "Trang", "Trí", "Tuấn", "Tú", "Vy", "Yến",
];

const ASIA: [string, string[], string[]][] = [
  ["VN", VI_GIVEN, VI_FAMILY],
  ["CN", ["Wei", "Jun", "Mei", "Hao", "Lian", "Bo", "Xue", "Tao"], ["Shen", "Guo", "Fang", "Qiu", "Tang", "Luo", "Meng"]],
  ["IN", ["Arjun", "Meera", "Rohan", "Anika", "Dev", "Kavya", "Nikhil"], ["Rao", "Menon", "Bhatt", "Sethi", "Nair", "Joshi"]],
  ["JP", ["Haruto", "Yui", "Ren", "Aoi", "Sora", "Mio"], ["Hayashi", "Mori", "Ishii", "Okada", "Fujita"]],
  ["KR", ["Min-jun", "Seo-yeon", "Ji-ho", "Ha-eun", "Do-yun"], ["Kang", "Yoon", "Jang", "Lim", "Han"]],
  ["PH", ["Miguel", "Althea", "Joaquin", "Bea", "Rafael"], ["Dela Cruz", "Navarro", "Salazar", "Aquino"]],
  ["ID", ["Budi", "Sari", "Agus", "Dewi", "Rizky"], ["Santoso", "Wijaya", "Hidayat", "Pratama"]],
  ["KZ", ["Aruzhan", "Daniyar", "Aigerim", "Timur"], ["Akhmetov", "Serik", "Bekov", "Omarov"]],
  ["UZ", ["Jasur", "Dilnoza", "Bekzod", "Malika"], ["Rakhimov", "Yusupov", "Karimov"]],
  ["IR", ["Arman", "Shirin", "Kian", "Darya"], ["Rostami", "Ahmadi", "Karimi"]],
];

const WORLD: [string, string[], string[]][] = [
  ...ASIA,
  ["NO", ["Henrik", "Ingrid", "Sander", "Astrid"], ["Lunde", "Bakke", "Solberg", "Moen"]],
  ["US", ["Caleb", "Nora", "Marcus", "Elena"], ["Whitfield", "Harlan", "Brooks", "Castellano"]],
  ["RU", ["Dmitri", "Polina", "Artyom", "Vera"], ["Sokolov", "Belov", "Zaitsev", "Orlov"]],
  ["FR", ["Lucien", "Camille", "Bastien", "Elodie"], ["Marchand", "Renaud", "Lefort"]],
  ["DE", ["Jonas", "Lena", "Moritz", "Frieda"], ["Brandt", "Keller", "Vogel"]],
  ["NL", ["Daan", "Fenna", "Stijn", "Lotte"], ["Visser", "Bakker", "Smit"]],
  ["ES", ["Iker", "Lucia", "Alvaro", "Noa"], ["Ortega", "Vidal", "Cano"]],
  ["PL", ["Kacper", "Zofia", "Marek", "Hanna"], ["Nowak", "Wrona", "Lis"]],
  ["AR", ["Mateo", "Abril", "Tomas", "Juana"], ["Peralta", "Acosta", "Luna"]],
  ["BR", ["Caio", "Luiza", "Davi", "Marina"], ["Teixeira", "Barros", "Pinto"]],
  ["EG", ["Omar", "Salma", "Youssef", "Nour"], ["Mansour", "Fahmy", "Saleh"]],
  ["AU", ["Lachlan", "Matilda", "Cooper", "Isla"], ["Fraser", "Walsh", "Doyle"]],
];

function makeName(tier: Tier, random: () => number, taken: Set<string>): { name: string; country: string } {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let name: string;
    let country = "VN";
    if (tier.rank <= 1) {
      // Classmates go by their given name, like "Bé Na" would.
      name = attempt < 40 ? pick(VI_GIVEN) : `${pick(VI_GIVEN)} ${pick(VI_GIVEN)}`;
    } else if (tier.rank <= 3) {
      name = `${pick(VI_FAMILY)} ${pick(VI_GIVEN)} ${pick(VI_GIVEN)}`;
    } else {
      const [code, given, family] = pick(tier.rank === 4 ? ASIA : WORLD);
      country = code;
      name = code === "VN" ? `${pick(family)} ${pick(given)} ${pick(given)}` : `${pick(given)} ${pick(family)}`;
    }
    if (!taken.has(name)) {
      taken.add(name);
      return { name, country };
    }
  }
  const fallback = `Kỳ thủ ${taken.size + 1}`;
  taken.add(fallback);
  return { name: fallback, country: "VN" };
}

// --------------------------------------------------------------------- model

export const PLAYER_ID = "you";

export interface Entrant {
  id: string;
  name: string;
  /** ISO country code, shown at the Asian and world events. */
  country: string;
  /** Null for the human player. */
  grade: GradeId | null;
  rating: number;
}

/** "w" / "b" = that colour won, "d" = draw, null = not played yet. */
export type PairingResult = Faction | "d" | null;

export interface Pairing {
  white: string;
  black: string;
  result: PairingResult;
  /** The loser never played (forfeit). */
  forfeit?: boolean;
}

export interface Round {
  pairings: Pairing[];
}

/** How good one move was, from the post-game analysis. */
export type MoveLabel = "brilliant" | "best" | "good" | "inaccuracy" | "mistake" | "blunder";

export interface MoveNote {
  label: MoveLabel;
  /** Winning chances given away by the move, in percentage points. */
  loss: number;
  /** Engine score after the move, in centipawns for White. */
  cp: number;
  /** The move the engine preferred, in notation, when it differs from the one played. */
  better: string | null;
  /**
   * Who made the move, "w" being the seat that opens the game. Left out where
   * moves simply alternate; null for an action that is not a move at all
   * (agreeing on the count in Go).
   */
  by?: Faction | null;
  /** `better` in each language, for games that write their moves differently in each. */
  betterText?: Words;
}

export interface Violation {
  kind: "illegal" | "touch";
  /** Half-move number at which it happened. */
  ply: number;
  /** For an illegal move: what happened as a result. */
  penalty?: "warning" | "loss";
}

/** One game the player sat down to (or forfeited), kept for the history. */
export interface GameRecord {
  id: string;
  /** 1-based round number. */
  round: number;
  opponent: string;
  playerColor: Faction;
  outcome: "win" | "draw" | "loss";
  reason: EndReason;
  /** Every move in standard notation. Empty for a forfeit. */
  sans: string[];
  violations: Violation[];
  /** Per-move analysis, same length as `sans`, or null if it has not been run. */
  analysis: MoveNote[] | null;
  date: string;
}

/** A game in progress, saved after every move so it can be picked up later. */
export interface SavedGame {
  round: number;
  sans: string[];
  whiteMs: number;
  blackMs: number;
  violations: ViolationCount;
  log: Violation[];
  thinkSeconds: number;
}

export type TournamentStatus = "active" | "finished" | "abandoned";

export interface Tournament {
  version: number;
  id: string;
  tier: TierId;
  seed: number;
  startedAt: string;
  finishedAt: string | null;
  status: TournamentStatus;
  entrants: Entrant[];
  /** Rounds drawn so far; the last one may still be in progress. */
  rounds: Round[];
  /** The player's games, oldest first. */
  games: GameRecord[];
  /** The game on the board right now, if one was left unfinished. */
  saved: SavedGame | null;
  /** Final place (1 = champion) once the event is over. */
  place: number | null;
}

// ------------------------------------------------------------------ creation

export function createTournament(tierId: TierId, playerName: string, seed: number, now = new Date().toISOString()): Tournament {
  const tier = tierOf(tierId);
  const random = seeded(hash("field", seed, tierId));
  const taken = new Set<string>([playerName]);
  const entrants: Entrant[] = [];
  let index = 0;
  for (const gradeId of GRADE_ORDER) {
    const count = tier.field[gradeId] ?? 0;
    for (let n = 0; n < count; n += 1) {
      const grade = GRADES[gradeId];
      const { name, country } = makeName(tier, random, taken);
      index += 1;
      entrants.push({ id: `c${index}`, name, country, grade: gradeId, rating: Math.round(grade.rating + (random() - 0.5) * 240) });
    }
  }
  // The player is seeded in the middle of the field: neither favourite nor outsider.
  const sorted = entrants.map((entrant) => entrant.rating).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  entrants.push({ id: PLAYER_ID, name: playerName, country: "VN", grade: null, rating: median });
  const tournament: Tournament = {
    version: TOURNAMENT_VERSION,
    id: `t${seed.toString(36)}${hash(now, tierId).toString(36)}`,
    tier: tierId,
    seed,
    startedAt: now,
    finishedAt: null,
    status: "active",
    entrants,
    rounds: [],
    games: [],
    saved: null,
    place: null,
  };
  tournament.rounds.push({ pairings: pairRound(tournament) });
  return tournament;
}

// ----------------------------------------------------------------- standings

export interface Standing {
  entrant: Entrant;
  /** 1-based place; equal on every tie-break means equal place. */
  place: number;
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  buchholz: number;
  sonneborn: number;
}

function scoreOf(pairing: Pairing, id: string): number | null {
  if (pairing.result === null) return null;
  if (pairing.result === "d") return 0.5;
  const colour: Faction = pairing.white === id ? "w" : "b";
  return pairing.result === colour ? 1 : 0;
}

function gamesOf(tournament: Tournament, id: string): { pairing: Pairing; opponent: string; colour: Faction }[] {
  const out: { pairing: Pairing; opponent: string; colour: Faction }[] = [];
  for (const round of tournament.rounds) {
    for (const pairing of round.pairings) {
      if (pairing.white === id) out.push({ pairing, opponent: pairing.black, colour: "w" });
      else if (pairing.black === id) out.push({ pairing, opponent: pairing.white, colour: "b" });
    }
  }
  return out;
}

export function standings(tournament: Tournament): Standing[] {
  const points = new Map<string, number>();
  for (const entrant of tournament.entrants) {
    let total = 0;
    for (const game of gamesOf(tournament, entrant.id)) total += scoreOf(game.pairing, entrant.id) ?? 0;
    points.set(entrant.id, total);
  }
  const rows: Standing[] = tournament.entrants.map((entrant) => {
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let buchholz = 0;
    let sonneborn = 0;
    for (const game of gamesOf(tournament, entrant.id)) {
      const score = scoreOf(game.pairing, entrant.id);
      if (score === null) continue;
      const theirs = points.get(game.opponent) ?? 0;
      buchholz += theirs;
      sonneborn += score * theirs;
      if (score === 1) wins += 1;
      else if (score === 0.5) draws += 1;
      else losses += 1;
    }
    return { entrant, place: 0, points: points.get(entrant.id) ?? 0, played: wins + draws + losses, wins, draws, losses, buchholz, sonneborn };
  });
  const order = (a: Standing, b: Standing): number =>
    b.points - a.points || b.buchholz - a.buchholz || b.sonneborn - a.sonneborn || b.wins - a.wins;
  // Rating, then id, only fixes the order rows are listed in; it does not split a tie.
  rows.sort((a, b) => order(a, b) || b.entrant.rating - a.entrant.rating || a.entrant.id.localeCompare(b.entrant.id));
  rows.forEach((row, index) => {
    const above = rows[index - 1];
    row.place = above && order(above, row) === 0 ? above.place : index + 1;
  });
  return rows;
}

// ------------------------------------------------------------------- pairing

function metBefore(tournament: Tournament): Set<string> {
  const met = new Set<string>();
  for (const round of tournament.rounds) {
    for (const pairing of round.pairings) {
      met.add(`${pairing.white}|${pairing.black}`);
      met.add(`${pairing.black}|${pairing.white}`);
    }
  }
  return met;
}

/** Whites minus blacks, and the colour of the last game, for one player. */
function colourHistory(tournament: Tournament, id: string): { balance: number; last: Faction | null; run: number } {
  let balance = 0;
  let last: Faction | null = null;
  let run = 0;
  for (const game of gamesOf(tournament, id)) {
    balance += game.colour === "w" ? 1 : -1;
    run = game.colour === last ? run + 1 : 1;
    last = game.colour;
  }
  return { balance, last, run };
}

/** Draws the next round. Throws only if no complete pairing without a rematch exists. */
export function pairRound(tournament: Tournament): Pairing[] {
  const table = standings(tournament);
  const met = metBefore(tournament);
  const random = seeded(hash("pair", tournament.seed, tournament.rounds.length));
  // Before the first round everyone is level: seed by rating, top half against bottom half.
  const order = table
    .map((row) => ({ id: row.entrant.id, points: row.points, rating: row.entrant.rating, jitter: random() }))
    .sort((a, b) => b.points - a.points || b.rating - a.rating || a.jitter - b.jitter);

  const pairs: [string, string][] = [];
  const used = new Set<string>();
  const balance = new Map(order.map((entry) => [entry.id, colourHistory(tournament, entry.id).balance]));
  // Two players who have both had two more whites (or blacks) than the other
  // colour cannot both be put right, so they are kept apart while possible.
  const clash = (a: string, b: string): number => {
    const x = balance.get(a) ?? 0;
    const y = balance.get(b) ?? 0;
    if (x * y <= 0) return 0;
    return Math.abs(x) >= 2 && Math.abs(y) >= 2 ? 2 : 1;
  };

  const solve = (strict: boolean): boolean => {
    const first = order.find((entry) => !used.has(entry.id));
    if (!first) return true;
    const rest = order.filter((entry) => !used.has(entry.id) && entry.id !== first.id);
    const group = rest.filter((entry) => entry.points === first.points);
    // Within a score group the top half meets the bottom half.
    const ideal = group.length > 0 ? group[Math.floor((group.length - 1) / 2)].id : null;
    const idealIndex = ideal ? rest.findIndex((entry) => entry.id === ideal) : 0;
    const candidates = rest
      .map((entry, index) => ({
        entry,
        cost: Math.abs(entry.points - first.points) * 1000 + Math.abs(index - idealIndex) + clash(first.id, entry.id) * 3,
      }))
      .sort((a, b) => a.cost - b.cost);
    for (const { entry } of candidates) {
      if (met.has(`${first.id}|${entry.id}`)) continue;
      if (strict && clash(first.id, entry.id) === 2) continue;
      used.add(first.id);
      used.add(entry.id);
      pairs.push([first.id, entry.id]);
      if (solve(strict)) return true;
      pairs.pop();
      used.delete(first.id);
      used.delete(entry.id);
    }
    return false;
  };

  if (!solve(true) && !solve(false)) throw new Error("no legal pairing for this round");

  return pairs.map(([a, b], board) => {
    const ha = colourHistory(tournament, a);
    const hb = colourHistory(tournament, b);
    let aWhite: boolean;
    if (ha.balance !== hb.balance) aWhite = ha.balance < hb.balance;
    else if (ha.last !== hb.last && ha.last !== null && hb.last !== null) aWhite = ha.last === "b";
    // Level in every way (always so in round one): alternate down the boards.
    else aWhite = (board + tournament.rounds.length) % 2 === 0;
    // Nobody takes the same colour three times running if it can be helped,
    // but never at the price of a worse colour balance.
    const level = ha.balance === hb.balance;
    if (level && aWhite && ha.run >= 2 && ha.last === "w" && !(hb.run >= 2 && hb.last === "w")) aWhite = false;
    else if (level && !aWhite && hb.run >= 2 && hb.last === "w" && !(ha.run >= 2 && ha.last === "w")) aWhite = true;
    return aWhite ? { white: a, black: b, result: null } : { white: b, black: a, result: null };
  });
}

// ----------------------------------------------------------------- simulation

const WHITE_EDGE = 35;

/** Decides a game between two computers from their ratings. */
export function simulateResult(white: Entrant, black: Entrant, random: () => number): Exclude<PairingResult, null> {
  const expected = 1 / (1 + 10 ** ((black.rating - (white.rating + WHITE_EDGE)) / 400));
  const average = (white.rating + black.rating) / 2;
  // Stronger players draw more, and evenly matched ones most of all.
  const drawish = 0.08 + 0.34 * Math.min(1, Math.max(0, (average - 500) / 2200));
  const draw = drawish * (1 - Math.abs(2 * expected - 1));
  const win = Math.max(0, expected - draw / 2);
  const roll = random();
  if (roll < win) return "w";
  if (roll < win + draw) return "d";
  return "b";
}

function entrantOf(tournament: Tournament, id: string): Entrant {
  const found = tournament.entrants.find((entrant) => entrant.id === id);
  if (!found) throw new Error(`unknown entrant ${id}`);
  return found;
}

// -------------------------------------------------------------------- queries

export function roundNumber(tournament: Tournament): number {
  return tournament.rounds.length;
}

/** The player's pairing in the round being played, or null once the event is over. */
export function playerPairing(tournament: Tournament): { pairing: Pairing; opponent: Entrant; colour: Faction } | null {
  if (tournament.status !== "active") return null;
  const round = tournament.rounds[tournament.rounds.length - 1];
  const pairing = round?.pairings.find((entry) => entry.white === PLAYER_ID || entry.black === PLAYER_ID);
  if (!pairing || pairing.result !== null) return null;
  const colour: Faction = pairing.white === PLAYER_ID ? "w" : "b";
  return { pairing, colour, opponent: entrantOf(tournament, colour === "w" ? pairing.black : pairing.white) };
}

export function playerStanding(tournament: Tournament): Standing {
  const row = standings(tournament).find((entry) => entry.entrant.id === PLAYER_ID);
  if (!row) throw new Error("the player is not in this tournament");
  return row;
}

// ------------------------------------------------------------------- progress

export interface PlayedGame {
  outcome: "win" | "draw" | "loss";
  reason: EndReason;
  sans: string[];
  violations: Violation[];
}

/**
 * Enters the result of the player's game for the current round, plays out the
 * other boards, then either draws the next round or closes the event.
 * Returns a new tournament; the one passed in is not changed.
 */
export function reportPlayerGame(tournament: Tournament, game: PlayedGame, now = new Date().toISOString()): Tournament {
  const current = playerPairing(tournament);
  if (!current) return tournament;
  const next: Tournament = JSON.parse(JSON.stringify(tournament)) as Tournament;
  const tier = tierOf(next.tier);
  const round = next.rounds[next.rounds.length - 1];
  const number = next.rounds.length;
  const random = seeded(hash("results", next.seed, number));
  for (const pairing of round.pairings) {
    if (pairing.white === PLAYER_ID || pairing.black === PLAYER_ID) {
      const colour: Faction = pairing.white === PLAYER_ID ? "w" : "b";
      pairing.result = game.outcome === "draw" ? "d" : game.outcome === "win" ? colour : colour === "w" ? "b" : "w";
      if (game.reason === "forfeit") pairing.forfeit = true;
    } else if (pairing.result === null) {
      pairing.result = simulateResult(entrantOf(next, pairing.white), entrantOf(next, pairing.black), random);
    }
  }
  next.games.push({
    id: `${next.id}-r${number}`,
    round: number,
    opponent: current.opponent.id,
    playerColor: current.colour,
    outcome: game.outcome,
    reason: game.reason,
    sans: [...game.sans],
    violations: game.violations.map((entry) => ({ ...entry })),
    analysis: null,
    date: now,
  });
  next.saved = null;
  if (number >= tier.rounds) {
    next.status = "finished";
    next.finishedAt = now;
    next.place = playerStanding(next).place;
  } else {
    next.rounds.push({ pairings: pairRound(next) });
  }
  return next;
}

/**
 * Withdraws from the event: the game on the board and every game still to come
 * are lost by forfeit, and the event closes as abandoned.
 */
export function abandonTournament(tournament: Tournament, now = new Date().toISOString()): Tournament {
  let next = tournament;
  while (next.status === "active") {
    const saved = next.saved;
    next = reportPlayerGame(
      next,
      { outcome: "loss", reason: "forfeit", sans: saved && saved.round === next.rounds.length ? saved.sans : [], violations: saved?.log ?? [] },
      now,
    );
  }
  return next.status === "finished" && tournament.status === "active" ? { ...next, status: "abandoned" } : next;
}

/** Stores the analysis of one of the player's games. */
export function withAnalysis(tournament: Tournament, gameId: string, analysis: MoveNote[]): Tournament {
  return { ...tournament, games: tournament.games.map((game) => (game.id === gameId ? { ...game, analysis } : game)) };
}

export function withSavedGame(tournament: Tournament, saved: SavedGame | null): Tournament {
  return { ...tournament, saved };
}

// -------------------------------------------------------------------- summary

/** What the reward rules need to know about a finished event (see progress.ts). */
export interface TournamentSummary {
  id: string;
  tier: TierId;
  place: number;
  fieldSize: number;
  wins: number;
  draws: number;
  losses: number;
  violations: number;
  abandoned: boolean;
}

export function summariseTournament(tournament: Tournament): TournamentSummary | null {
  if (tournament.status === "active") return null;
  const row = playerStanding(tournament);
  return {
    id: tournament.id,
    tier: tournament.tier,
    place: row.place,
    fieldSize: tournament.entrants.length,
    wins: row.wins,
    draws: row.draws,
    losses: row.losses,
    violations: tournament.games.reduce((sum, game) => sum + game.violations.length, 0),
    abandoned: tournament.status === "abandoned",
  };
}

// --------------------------------------------------------------------- revive

/** Checks a tournament read from storage. Anything malformed is dropped, never repaired by guesswork. */
export function reviveTournament(raw: unknown): Tournament | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<Tournament>;
  if (data.version !== TOURNAMENT_VERSION) return null;
  if (typeof data.id !== "string" || typeof data.seed !== "number" || !TIER_IDS.includes(data.tier as TierId)) return null;
  if (data.status !== "active" && data.status !== "finished" && data.status !== "abandoned") return null;
  if (!Array.isArray(data.entrants) || !Array.isArray(data.rounds) || !Array.isArray(data.games)) return null;
  const ids = new Set<string>();
  for (const entrant of data.entrants) {
    if (!entrant || typeof entrant.id !== "string" || typeof entrant.name !== "string" || typeof entrant.rating !== "number") return null;
    if (entrant.grade !== null && !GRADE_ORDER.includes(entrant.grade)) return null;
    ids.add(entrant.id);
  }
  if (!ids.has(PLAYER_ID)) return null;
  for (const round of data.rounds) {
    if (!round || !Array.isArray(round.pairings)) return null;
    for (const pairing of round.pairings) {
      if (!pairing || !ids.has(pairing.white) || !ids.has(pairing.black)) return null;
      if (pairing.result !== null && pairing.result !== "w" && pairing.result !== "b" && pairing.result !== "d") return null;
    }
  }
  const saved = data.saved && Array.isArray(data.saved.sans) && typeof data.saved.whiteMs === "number" ? data.saved : null;
  return { ...(data as Tournament), saved, place: typeof data.place === "number" ? data.place : null };
}
