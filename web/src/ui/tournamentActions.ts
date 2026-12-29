/**
 * What the shell and the tournament screens do to a tournament: enter one,
 * save the game on the board, enter a result, withdraw, analyse a game.
 * Each action reads the stored event, applies a pure step from
 * core/tournament.ts and writes the result back.
 */
import { useSyncExternalStore } from "react";
import { game as definition } from "@game/definition";
import { toSide } from "../kit/core/seat";
import type { AnalystLike } from "../kit/contract";
import { summariseMatch } from "../core/matchSummary";
import { getBook, saveProfile } from "../core/profileStore";
import { recordMatch, recordTournament, type Profile, type Reward } from "../core/progress";
import {
  GRADES,
  PLAYER_ID,
  abandonTournament,
  createTournament,
  playerPairing,
  reportPlayerGame,
  summariseTournament,
  withAnalysis,
  withSavedGame,
  type GameRecord,
  type Tournament,
  type Violation,
} from "../core/tournament";
import { getTournamentBook, saveTournament } from "../core/tournamentStore";
import type { GameSnapshot, TierId } from "../core/types";

function profileOf(profileId: string): Profile | null {
  return getBook().profiles.find((profile) => profile.id === profileId) ?? null;
}

export function findTournament(profileId: string, tournamentId: string): Tournament | null {
  const book = getTournamentBook(profileId);
  if (book.active?.id === tournamentId) return book.active;
  return book.history.find((entry) => entry.id === tournamentId) ?? null;
}

/** Hands out what a closed event earned. Safe to call twice: rewards are keyed by event id. */
function rewardEvent(profileId: string, tournament: Tournament): Reward | null {
  const profile = profileOf(profileId);
  const summary = summariseTournament(tournament);
  if (!profile || !summary) return null;
  const reward = recordTournament(profile, summary);
  if (reward.counted) saveProfile(reward.profile);
  return reward;
}

/** Withdraws from the running event: unplayed games are forfeited and it moves to the history. */
export function withdraw(profileId: string): Tournament | null {
  const active = getTournamentBook(profileId).active;
  if (!active) return null;
  const closed = abandonTournament(active);
  saveTournament(profileId, closed);
  rewardEvent(profileId, closed);
  return closed;
}

/** Starts a new event. One already running is withdrawn from first. Returns whether it was saved. */
export function enterTournament(profile: Profile, tier: TierId, seed = Math.floor(Math.random() * 0xffffffff)): { tournament: Tournament; saved: boolean } {
  withdraw(profile.id);
  const tournament = createTournament(tier, profile.name, seed);
  return { tournament, saved: saveTournament(profile.id, tournament) };
}

/** Writes the game on the board into the event, so it can be picked up after a restart. */
export function saveBoard(profileId: string, tournamentId: string, snapshot: GameSnapshot, log: Violation[]): boolean {
  const tournament = findTournament(profileId, tournamentId);
  if (!tournament || tournament.status !== "active" || !playerPairing(tournament)) return false;
  return saveTournament(
    profileId,
    withSavedGame(tournament, {
      round: tournament.rounds.length,
      sans: [...snapshot.sanList],
      whiteMs: Math.round(snapshot.clock.whiteMs),
      blackMs: Math.round(snapshot.clock.blackMs),
      violations: { ...snapshot.violations },
      log: log.map((entry) => ({ ...entry })),
      thinkSeconds: 0,
    }),
  );
}

export interface GameClosed {
  tournament: Tournament;
  record: GameRecord;
  /** Ranking points and badges for the game itself. */
  gameReward: Reward | null;
  /** Set when this game was the last of the event. */
  eventReward: Reward | null;
  saved: boolean;
}

/** Enters the finished game on the board as the player's result for the round. */
export function closeGame(profileId: string, tournamentId: string, snapshot: GameSnapshot, log: Violation[]): GameClosed | null {
  const tournament = findTournament(profileId, tournamentId);
  const current = tournament ? playerPairing(tournament) : null;
  if (!tournament || !current || snapshot.status !== "over" || !snapshot.result) return null;
  const side = toSide(current.colour);
  const outcome = snapshot.result.winner === null ? "draw" : snapshot.result.winner === side ? "win" : "loss";
  const next = reportPlayerGame(tournament, { outcome, reason: snapshot.result.reason, sans: snapshot.sanList, violations: log });
  const saved = saveTournament(profileId, next);
  const record = next.games[next.games.length - 1];

  // The game also counts as a ranked game against that opponent's level.
  let gameReward: Reward | null = null;
  const profile = profileOf(profileId);
  const grade = current.opponent.grade ? GRADES[current.opponent.grade] : null;
  if (profile && grade) {
    const clock = snapshot.clock;
    const mine = snapshot.moves.filter((move) => move.color === side).length;
    const left = side === "w" ? clock.whiteMs : clock.blackMs;
    const used = Math.max(0, clock.initialMs + (clock.incrementMs ?? 0) * mine - left) / 1000;
    const summary = summariseMatch({ ...snapshot, difficulty: grade.base }, { id: record.id, undoCount: 0, thinkSeconds: used });
    if (summary) {
      gameReward = recordMatch(profile, summary);
      if (gameReward.counted) saveProfile(gameReward.profile);
    }
  }
  return { tournament: next, record, gameReward, eventReward: next.status === "active" ? null : rewardEvent(profileId, next), saved };
}

// ------------------------------------------------------------------ analysis

let analyst: AnalystLike | null = null;
const queue: { profileId: string; tournamentId: string; gameId: string }[] = [];
/** Game id -> 0..1 while it is being analysed; "failed" if the engine gave up. */
const progress = new Map<string, number | "failed">();
const listeners = new Set<() => void>();
let running = false;
let version = 0;

function notify(): void {
  version += 1;
  for (const listener of listeners) listener();
}

async function drain(): Promise<void> {
  if (running) return;
  running = true;
  while (queue.length > 0) {
    const job = queue.shift()!;
    const game = findTournament(job.profileId, job.tournamentId)?.games.find((entry) => entry.id === job.gameId);
    if (!game || game.analysis || game.sans.length === 0) {
      progress.delete(job.gameId);
      continue;
    }
    analyst ??= definition.createAnalyst();
    const tier = findTournament(job.profileId, job.tournamentId)?.tier;
    const notes = await analyst.analyse(
      game.sans,
      (done) => {
        progress.set(job.gameId, done);
        notify();
      },
      tier,
    );
    // Read the event again: the player may have moved on a round while the engine worked.
    const latest = findTournament(job.profileId, job.tournamentId);
    if (notes && latest) {
      saveTournament(job.profileId, withAnalysis(latest, job.gameId, notes));
      progress.delete(job.gameId);
    } else {
      progress.set(job.gameId, "failed");
    }
    notify();
  }
  running = false;
}

/** Queues a game for analysis. The result is stored in the event when it is ready. */
export function requestAnalysis(profileId: string, tournamentId: string, gameId: string): void {
  if (typeof progress.get(gameId) === "number") return;
  progress.set(gameId, 0);
  queue.push({ profileId, tournamentId, gameId });
  notify();
  void drain();
}

/** Progress of a game's analysis: 0..1 while running, "failed", or null when idle. */
export function useAnalysisProgress(gameId: string | null): number | "failed" | null {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => 0,
  );
  return gameId ? (progress.get(gameId) ?? null) : null;
}

/** Which engine did the analysing, for the small print under a report. */
export function analysisEngine(): "stockfish" | "builtin" {
  return analyst?.engine ?? "stockfish";
}

export { PLAYER_ID };
