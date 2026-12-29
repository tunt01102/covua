/**
 * Tiny i18n layer: two flat dictionaries (Vietnamese is the default), a plain
 * `t()` for non-React code and a `useT()` hook that re-renders on a switch.
 *
 *   import { t, useT, getLang, setLang } from "../i18n";
 *
 *   function Panel() {
 *     const t = useT();                       // re-renders when the language changes
 *     return <p>{t("net.room", { code })}</p>;
 *   }
 *
 * Call `useT()` in every component that shows text (memoised children do not
 * re-render from their parent). Never cache `t(...)` results at module level.
 */
import { useSyncExternalStore } from "react";

import { GAME_TEXT, STORAGE_PREFIX } from "@game/messages";
import type { Difficulty, Faction, PieceKind } from "../core/types";
import { en } from "./en";
import { vi, type MessageKey } from "./vi";

export type { MessageKey };
export type Lang = "vi" | "en";
export type Vars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: Vars) => string;

export const LANGS: readonly Lang[] = ["vi", "en"];
export const DEFAULT_LANG: Lang = "vi";
export const LANG_STORAGE_KEY = `${STORAGE_PREFIX}.lang`;
/** The shared lines, with the game's own laid over them. */
export const DICTIONARIES: Record<Lang, Record<MessageKey, string>> = { vi: { ...vi, ...GAME_TEXT.vi }, en: { ...en, ...GAME_TEXT.en } };

function isLang(value: unknown): value is Lang {
  return value === "vi" || value === "en";
}

function readStoredLang(): Lang {
  try {
    const stored = globalThis.localStorage?.getItem(LANG_STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // Storage blocked (private mode, sandboxed webview) - use the default.
  }
  return DEFAULT_LANG;
}

function applyToDocument(lang: Lang): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.title = DICTIONARIES[lang]["app.docTitle"];
}

let current: Lang = readStoredLang();
const listeners = new Set<() => void>();
applyToDocument(current);

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (!isLang(lang) || lang === current) return;
  current = lang;
  try {
    globalThis.localStorage?.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Not persisted - the choice still holds for this session.
  }
  applyToDocument(lang);
  for (const listener of listeners) listener();
}

export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function fill(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}

function lookup(lang: Lang, key: string): string | undefined {
  const table = DICTIONARIES[lang] as Record<string, string>;
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

/** Translate `key` into the current language, filling `{name}` placeholders. */
export function t(key: MessageKey, vars?: Vars): string {
  return fill(lookup(current, key) ?? lookup(DEFAULT_LANG, key) ?? key, vars);
}

/**
 * Translate a key built at runtime (e.g. `era.${id}.label`), returning
 * `fallback` when neither dictionary has it - so data files can gain entries
 * before their translations exist.
 */
export function tOr(key: string, fallback: string, vars?: Vars): string {
  return fill(lookup(current, key) ?? fallback, vars);
}

/** React hook: returns `t` and re-renders the caller on a language change. */
export function useT(): Translate {
  useSyncExternalStore(subscribeLang, getLang, () => DEFAULT_LANG);
  return t;
}

/** React hook: the current language and its setter. */
export function useLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(subscribeLang, getLang, () => DEFAULT_LANG);
  return [lang, setLang];
}

// ------------------------------------------------------------ domain labels

export function pieceName(kind: PieceKind): string {
  return t(`piece.${kind}` as MessageKey);
}

export function sideName(side: Faction): string {
  return t(`side.${side}` as MessageKey);
}

/** "Mã Trắng" / "White Knight" - word order follows the language. */
export function pieceOfSide(kind: PieceKind, side: Faction): string {
  return t("piece.ofSide", { piece: pieceName(kind), side: sideName(side) });
}

export function difficultyName(level: Difficulty): string {
  return tOr(`difficulty.${level}`, level);
}

export function difficultyNote(level: Difficulty): string {
  return tOr(`difficulty.${level}.note`, "");
}

/** Picks the current language from a two-language text (lessons, badges, titles). */
export function pick(words: { vi: string; en: string }): string {
  return words[getLang()];
}
