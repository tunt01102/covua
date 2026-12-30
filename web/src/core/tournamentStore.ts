/**
 * Where tournaments live: one localStorage record per player, holding the
 * event in progress (if any) and the finished ones as a history.
 *
 * Kept apart from the profile record so a long history can never crowd out a
 * player's title and badges, and capped so it cannot grow without limit. A
 * failed write is reported to the caller: "saved" must not be claimed when it
 * was not.
 */
import { STORAGE_PREFIX } from "@game/messages";
import { useSyncExternalStore } from "react";
import { reviveTournament, type Tournament } from "./tournament";

export const TOURNAMENTS_KEY = `${STORAGE_PREFIX}.tournaments.v1`;
/** Finished events kept per player. Older ones drop off the end. */
export const HISTORY_KEPT = 12;

export interface TournamentBook {
  active: Tournament | null;
  /** Finished and abandoned events, newest first. */
  history: Tournament[];
}

const EMPTY: TournamentBook = { active: null, history: [] };

const keyFor = (profileId: string): string => `${TOURNAMENTS_KEY}.${profileId}`;

export function parseTournamentBook(text: string | null): TournamentBook {
  let raw: unknown = null;
  try {
    raw = text ? JSON.parse(text) : null;
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== "object") return { active: null, history: [] };
  const data = raw as { active?: unknown; history?: unknown };
  const active = reviveTournament(data.active);
  const history = (Array.isArray(data.history) ? data.history : [])
    .map(reviveTournament)
    .filter((entry): entry is Tournament => entry !== null && entry.status !== "active")
    .slice(0, HISTORY_KEPT);
  return { active: active && active.status === "active" ? active : null, history };
}

const cache = new Map<string, TournamentBook>();
const listeners = new Set<() => void>();
/** Set when the last write did not reach storage. */
let lastWriteFailed = false;

export function getTournamentBook(profileId: string): TournamentBook {
  const cached = cache.get(profileId);
  if (cached) return cached;
  let text: string | null = null;
  try {
    text = globalThis.localStorage?.getItem(keyFor(profileId)) ?? null;
  } catch {
    text = null;
  }
  const book = parseTournamentBook(text);
  cache.set(profileId, book);
  return book;
}

/** Returns false when the record could not be written (storage full or blocked). */
function write(profileId: string, book: TournamentBook): boolean {
  cache.set(profileId, book);
  let ok = true;
  try {
    const storage = globalThis.localStorage;
    if (!storage) ok = false;
    else storage.setItem(keyFor(profileId), JSON.stringify(book));
  } catch {
    ok = false;
  }
  lastWriteFailed = !ok;
  for (const listener of listeners) listener();
  return ok;
}

export function tournamentWriteFailed(): boolean {
  return lastWriteFailed;
}

/**
 * Stores the current state of an event. An event that is over moves to the
 * front of the history; one still running stays as the active event.
 */
export function saveTournament(profileId: string, tournament: Tournament): boolean {
  const book = getTournamentBook(profileId);
  const others = book.history.filter((entry) => entry.id !== tournament.id);
  if (tournament.status === "active") return write(profileId, { active: tournament, history: others });
  const active = book.active && book.active.id === tournament.id ? null : book.active;
  return write(profileId, { active, history: [tournament, ...others].slice(0, HISTORY_KEPT) });
}

/** Forgets everything stored for a player who has been removed. */
export function removeTournaments(profileId: string): void {
  cache.delete(profileId);
  try {
    globalThis.localStorage?.removeItem(keyFor(profileId));
  } catch {
    // Nothing to remove.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTournamentBook(profileId: string): TournamentBook {
  const read = (): TournamentBook => getTournamentBook(profileId);
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Test hook: forget the in-memory copies so the next read hits storage again. */
export function resetTournamentStoreForTests(): void {
  cache.clear();
  listeners.clear();
  lastWriteFailed = false;
}
