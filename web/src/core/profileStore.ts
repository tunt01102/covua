/**
 * Where player profiles live: one versioned localStorage record holding every
 * profile on this computer and which one is playing. Several children can
 * share a Mac, each with their own name, title and badges.
 *
 * Storage can be missing or throw (private windows, blocked site data); the
 * store then simply keeps working in memory for the session.
 */
import { pick } from "../i18n";
import { STORAGE_PREFIX } from "@game/messages";
import { useSyncExternalStore } from "react";
import { createProfile, reviveProfile, type Profile } from "./progress";
import { removeTournaments } from "./tournamentStore";

export const PROFILES_KEY = `${STORAGE_PREFIX}.profiles.v1`;
export const MAX_PROFILES = 8;

export interface ProfileBook {
  active: string;
  profiles: Profile[];
}

const DEFAULT_NAME = "Kỳ thủ";

/**
 * A player's name as it should be shown. Someone who has not given a name is kept under the Vietnamese word for
 * "player" (records made before there were two languages have it); an English screen shows "Player" instead.
 */
export const shownName = (name: string): string => (name === DEFAULT_NAME ? pick({ vi: DEFAULT_NAME, en: "Player" }) : name);

function newId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Parses a stored record; anything unreadable yields a fresh single-profile book. */
export function parseBook(text: string | null): ProfileBook {
  let raw: unknown = null;
  try {
    raw = text ? JSON.parse(text) : null;
  } catch {
    raw = null;
  }
  const data = raw && typeof raw === "object" ? (raw as Partial<ProfileBook>) : {};
  const list = Array.isArray(data.profiles) ? data.profiles : [];
  const profiles = list.slice(0, MAX_PROFILES).map((entry, index) => reviveProfile(entry, `p${index}`, DEFAULT_NAME));
  // Ids must be unique or two children would share one record.
  const seen = new Set<string>();
  for (const profile of profiles) {
    while (seen.has(profile.id)) profile.id = newId();
    seen.add(profile.id);
  }
  if (profiles.length === 0) profiles.push(createProfile(newId(), DEFAULT_NAME));
  const active = typeof data.active === "string" && seen.has(data.active) ? data.active : profiles[0].id;
  return { active, profiles };
}

/** The name handed over by the game the player came from (`?player=`, desktop/src/main.js). */
function visitorName(): string | null {
  try {
    const name = new URLSearchParams(globalThis.location?.search ?? "").get("player")?.trim().slice(0, 20);
    return name && name !== DEFAULT_NAME ? name : null;
  } catch {
    return null;
  }
}

let book: ProfileBook | null = null;
const listeners = new Set<() => void>();

function read(): ProfileBook {
  if (book) return book;
  let text: string | null = null;
  try {
    text = globalThis.localStorage?.getItem(PROFILES_KEY) ?? null;
  } catch {
    text = null;
  }
  book = parseBook(text);
  // Coming from another game of the same app, a first-time player keeps the name they have there.
  if (text === null) book.profiles[0].name = visitorName() ?? book.profiles[0].name;
  // A brand-new player gets a random id. It is stored at once, because other
  // records (a tournament in progress) are filed under it and must still be
  // found after a restart.
  if (text === null) {
    try {
      globalThis.localStorage?.setItem(PROFILES_KEY, JSON.stringify(book));
    } catch {
      // Storage unavailable: progress lasts for this session only.
    }
  }
  return book;
}

function write(next: ProfileBook): void {
  book = next;
  try {
    globalThis.localStorage?.setItem(PROFILES_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: progress lasts for this session only.
  }
  for (const listener of listeners) listener();
}

export function getBook(): ProfileBook {
  return read();
}

export function getActiveProfile(): Profile {
  const current = read();
  return current.profiles.find((profile) => profile.id === current.active) ?? current.profiles[0];
}

/** Replaces the stored copy of a profile (matched by id). */
export function saveProfile(profile: Profile): void {
  const current = read();
  write({ ...current, profiles: current.profiles.map((entry) => (entry.id === profile.id ? profile : entry)) });
}

export function setActiveProfile(id: string): void {
  const current = read();
  if (current.profiles.some((profile) => profile.id === id)) write({ ...current, active: id });
}

/** Adds a player and makes them the active one. Returns null when the book is full. */
export function addProfile(name: string): Profile | null {
  const current = read();
  if (current.profiles.length >= MAX_PROFILES) return null;
  const profile = createProfile(newId(), name.trim().slice(0, 20) || DEFAULT_NAME);
  write({ active: profile.id, profiles: [...current.profiles, profile] });
  return profile;
}

export function renameProfile(id: string, name: string): void {
  const clean = name.trim().slice(0, 20);
  if (!clean) return;
  const current = read();
  write({ ...current, profiles: current.profiles.map((entry) => (entry.id === id ? { ...entry, name: clean } : entry)) });
}

/** Removes a player. The last remaining profile cannot be removed. */
export function removeProfile(id: string): void {
  const current = read();
  if (current.profiles.length <= 1) return;
  const profiles = current.profiles.filter((profile) => profile.id !== id);
  removeTournaments(id);
  write({ active: current.active === id ? profiles[0].id : current.active, profiles });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The whole book, re-rendering on any change. */
export function useProfileBook(): ProfileBook {
  return useSyncExternalStore(subscribe, getBook, getBook);
}

/** The active profile, re-rendering on any change. */
export function useActiveProfile(): Profile {
  const current = useProfileBook();
  return current.profiles.find((profile) => profile.id === current.active) ?? current.profiles[0];
}

/** Test hook: forget the in-memory copy so the next read hits storage again. */
export function resetProfileStoreForTests(): void {
  book = null;
  listeners.clear();
}
