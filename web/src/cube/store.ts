/**
 * What each player has done with the cube beyond the lessons: solves, best
 * times and certificates. Kept beside the shared profile (name, points, badges,
 * lesson stars), under the same player id, in one localStorage record.
 */
import { SIZES } from "./model";
import { useSyncExternalStore } from "react";

import { STORAGE_PREFIX } from "./messages";

export const RECORDS_KEY = `${STORAGE_PREFIX}.records.v1`;
export type Grade = "bronze" | "silver" | "gold";
export const GRADES: readonly Grade[] = ["bronze", "silver", "gold"];

/** What a record is kept for: each size of cube by its number, then the Megaminx (12), the Square-1 (1) and the Mirror cube (33), as puzzles.ts numbers them. */
export const RECORD_KEYS: readonly string[] = [...SIZES.map(String), "12", "1", "33"];

export interface SizeRecord {
  /** Solves finished, with or without hints. */
  solves: number;
  /** Solves finished without a single hint. */
  clean: number;
  /** Best time without hints, in milliseconds. */
  best: number | null;
  /** The latest times without hints, newest last (at most twelve). */
  recent: number[];
}

export interface Certificate {
  exam: string;
  grade: Grade;
  /** Time of the examination's solve, in milliseconds. */
  ms: number;
  /** ISO date it was earned. */
  date: string;
  /** Name on the certificate, as it was that day. */
  name: string;
}

export interface CubeRecord {
  sizes: Record<string, SizeRecord>;
  certificates: Record<string, Certificate>;
  /** Examinations sat, passed or not. */
  attempts: number;
}

const emptySize = (): SizeRecord => ({ solves: 0, clean: 0, best: null, recent: [] });
export const emptyRecord = (): CubeRecord => ({ sizes: {}, certificates: {}, attempts: 0 });

type Book = Record<string, CubeRecord>;
let book: Book | null = null;
const listeners = new Set<() => void>();

const number = (value: unknown, fallback = 0): number => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback);

/** Repairs a record read from storage; anything unreadable becomes an empty one. */
export function reviveRecord(raw: unknown): CubeRecord {
  const record = emptyRecord();
  if (!raw || typeof raw !== "object") return record;
  const data = raw as Partial<CubeRecord>;
  for (const [size, value] of Object.entries(data.sizes ?? {})) {
    if (!RECORD_KEYS.includes(size) || !value || typeof value !== "object") continue;
    const best = number(value.best, -1);
    record.sizes[size] = {
      solves: Math.floor(number(value.solves)),
      clean: Math.floor(number(value.clean)),
      best: best > 0 ? best : null,
      recent: Array.isArray(value.recent) ? value.recent.filter((ms) => typeof ms === "number" && ms > 0).slice(-12) : [],
    };
  }
  for (const [exam, value] of Object.entries(data.certificates ?? {})) {
    if (!value || typeof value !== "object" || !GRADES.includes(value.grade)) continue;
    record.certificates[exam] = { exam, grade: value.grade, ms: number(value.ms), date: String(value.date ?? ""), name: String(value.name ?? "").slice(0, 20) };
  }
  record.attempts = Math.floor(number(data.attempts));
  return record;
}

function read(): Book {
  if (book) return book;
  book = {};
  try {
    const raw: unknown = JSON.parse(globalThis.localStorage?.getItem(RECORDS_KEY) ?? "{}");
    if (raw && typeof raw === "object") for (const [id, value] of Object.entries(raw)) book[id] = reviveRecord(value);
  } catch {
    book = {};
  }
  return book;
}

function write(next: Book): void {
  book = next;
  try {
    globalThis.localStorage?.setItem(RECORDS_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the records last for this session only.
  }
  for (const listener of listeners) listener();
}

const EMPTY = emptyRecord();
export const getRecord = (playerId: string): CubeRecord => read()[playerId] ?? EMPTY;
export const saveRecord = (playerId: string, record: CubeRecord): void => write({ ...read(), [playerId]: record });
export const sizeRecord = (record: CubeRecord, size: number): SizeRecord => record.sizes[String(size)] ?? emptySize();

/** The record after one more finished solve. A solve with hints counts, but sets no time. */
export function withSolve(record: CubeRecord, size: number, ms: number, hints: number): CubeRecord {
  const before = sizeRecord(record, size);
  const clean = hints === 0;
  const after: SizeRecord = {
    solves: before.solves + 1,
    clean: before.clean + (clean ? 1 : 0),
    best: clean ? Math.min(before.best ?? Infinity, ms) : before.best,
    recent: clean ? [...before.recent, ms].slice(-12) : before.recent,
  };
  return { ...record, sizes: { ...record.sizes, [String(size)]: after } };
}

/** The record after an examination: a certificate is kept only when it is better than the one held. */
export function withCertificate(record: CubeRecord, certificate: Certificate | null): CubeRecord {
  const next = { ...record, attempts: record.attempts + 1 };
  if (!certificate) return next;
  const held = record.certificates[certificate.exam];
  const better = !held || GRADES.indexOf(certificate.grade) > GRADES.indexOf(held.grade) || (certificate.grade === held.grade && certificate.ms < held.ms);
  return better ? { ...next, certificates: { ...record.certificates, [certificate.exam]: certificate } } : next;
}

/** The mean of the last five times without hints, or null before there are five. */
export function averageOfFive(record: SizeRecord): number | null {
  if (record.recent.length < 5) return null;
  const last = record.recent.slice(-5);
  return last.reduce((sum, ms) => sum + ms, 0) / 5;
}

/** Minutes and seconds, with tenths under ten minutes: "1:07.4". */
export function clock(ms: number): string {
  const total = Math.max(0, ms);
  const minutes = Math.floor(total / 60_000);
  const seconds = (total % 60_000) / 1000;
  return `${minutes}:${seconds < 10 ? "0" : ""}${minutes >= 10 ? Math.floor(seconds) : seconds.toFixed(1)}`;
}

export function useRecord(playerId: string): CubeRecord {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => getRecord(playerId),
    () => getRecord(playerId),
  );
}

export function resetRecordsForTests(): void {
  book = null;
}
