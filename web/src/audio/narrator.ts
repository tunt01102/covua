/**
 * The chess school's teacher: says lines out loud, one after another.
 *
 *   narrator.say([{ reaction: "hello" }, { clip: introId("rook") }, { clip: stepId("rook", 0) }]);
 *
 * A new `say` cuts off whatever was being said. Recorded lines are clips under
 * `public/voice/<lang>/`. A line with the learner's name in it is played from
 * the stored recording when there is one (audio/nameVoice.ts); until then the
 * system voice reads it, so the name is still heard; and where there is no
 * system voice for the language the recorded line without a name is used.
 */

import { useSyncExternalStore } from "react";

import { reactionId, reactionText, speakableName, type ReactionId, type VoiceLang } from "../core/narration";
import { getActiveProfile } from "../core/profileStore";
import { getLang } from "../i18n";
import { audio } from "./audioManager";
import { englishNameSynth } from "./englishNameVoice";
import { nameVoice } from "./nameVoice";

export type Utterance = { clip: string } | { reaction: ReactionId };

export interface NarratorState {
  enabled: boolean;
  /** What is being said right now: a clip id, "named:<reaction>" or "system:<reaction>". Null when silent. */
  speaking: string | null;
}

/** Everything the narrator needs from the outside world; swapped out in tests. */
export interface NarratorDeps {
  lang(): VoiceLang;
  name(): string | null;
  /** Bytes of a recorded clip, or null when it cannot be loaded. */
  loadClip(lang: VoiceLang, id: string): Promise<ArrayBuffer | null>;
  /** Stored recording of a line with the learner's name in it, or null. */
  namedClip(lang: VoiceLang, text: string): Promise<ArrayBuffer | null>;
  /**
   * Plays encoded audio, `gain` times as loud, calling `onStart` at the moment
   * it becomes audible. True: played to the end. False: cut off. Null: could
   * not be played at all (not audio, or sound is off).
   */
  play(bytes: ArrayBuffer, cacheKey: string, gain: number, onStart: () => void): Promise<boolean | null>;
  /** Reads text with the system voice. Null when there is no voice for the language; else true when it finished. */
  systemSpeak(lang: VoiceLang, text: string): Promise<boolean | null>;
  stop(): void;
  ready(): Promise<void>;
  loadEnabled(): boolean;
  saveEnabled(enabled: boolean): void;
}

export const NARRATION_KEY = "covua.narration";

/**
 * Lines spoken at run time against the recorded ones (levelled to -19 LUFS):
 * the Vietnamese service delivers -16 LUFS, the English worker levels its own.
 */
const NAMED_GAIN: Record<VoiceLang, number> = { vi: 0.71, en: 1 };

export class Narrator {
  private turn = 0;
  private state: NarratorState;
  private listeners = new Set<() => void>();
  /** Every line said since start-up, newest last (capped): lets a test see what was heard. */
  readonly heard: string[] = [];

  constructor(private deps: NarratorDeps) {
    this.state = { enabled: deps.loadEnabled(), speaking: null };
  }

  getState = (): NarratorState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<NarratorState>): void {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.state.enabled) return;
    this.deps.saveEnabled(enabled);
    if (!enabled) this.stop();
    this.set({ enabled });
  }

  /** Stops talking at once. */
  stop(): void {
    this.turn += 1;
    this.deps.stop();
    if (this.state.speaking !== null) this.set({ speaking: null });
  }

  /**
   * Says these lines in order, cutting off anything being said. Resolves true
   * when all of them were said to the end, false when cut off or switched off.
   */
  async say(lines: readonly Utterance[], options: { delayMs?: number } = {}): Promise<boolean> {
    this.stop();
    if (!this.state.enabled || lines.length === 0) return false;
    const turn = this.turn;
    const lang = this.deps.lang();
    const name = this.deps.name();
    if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
    await this.deps.ready();
    for (const line of lines) {
      if (turn !== this.turn) return false;
      const finished = "clip" in line ? await this.sayClip(turn, lang, line.clip) : await this.sayReaction(turn, lang, name, line.reaction);
      if (turn !== this.turn) return false;
      this.set({ speaking: null });
      // A line that could not be played at all is skipped; one cut off ends the turn.
      if (finished === false) return false;
    }
    return true;
  }

  private mark(label: string): void {
    this.heard.push(label);
    if (this.heard.length > 500) this.heard.shift();
    this.set({ speaking: label });
  }

  /** True: said to the end. False: cut off. Null: could not be played. */
  private async sayClip(turn: number, lang: VoiceLang, id: string): Promise<boolean | null> {
    const bytes = await this.deps.loadClip(lang, id);
    if (turn !== this.turn) return false;
    if (!bytes) return null;
    return this.deps.play(bytes, `${lang}/${id}`, 1, () => this.mark(id));
  }

  private async sayReaction(turn: number, lang: VoiceLang, name: string | null, id: ReactionId): Promise<boolean | null> {
    const text = reactionText(id, lang, name);
    const hasName = speakableName(name) !== null && text !== reactionText(id, lang, null);
    if (hasName) {
      const stored = await this.deps.namedClip(lang, text);
      if (turn !== this.turn) return false;
      if (stored) {
        const played = await this.deps.play(stored, `named/${lang}/${text}`, NAMED_GAIN[lang], () => this.mark(`named:${id}`));
        if (turn !== this.turn) return false;
        if (played !== null) return played;
        // A stored recording that will not play: carry on as if there were none.
      }
      this.mark(`system:${id}`);
      const spoken = await this.deps.systemSpeak(lang, text);
      if (turn !== this.turn) return false;
      if (spoken !== null) return spoken;
      // No system voice for this language: fall through to the recorded line.
      this.heard.pop();
    }
    return this.sayClip(turn, lang, reactionId(id));
  }
}

// ------------------------------------------------------------ the real thing

const VOICE_BASE = ((): string => {
  const base = import.meta.env?.BASE_URL ?? "/";
  return `${base.endsWith("/") ? base : base + "/"}voice`;
})();

export const clipUrl = (lang: VoiceLang, id: string): string => `${VOICE_BASE}/${lang}/${id}.mp3`;

const clipBytes = new Map<string, Promise<ArrayBuffer | null>>();
const decoded = new Map<string, AudioBuffer>();

function loadClip(lang: VoiceLang, id: string): Promise<ArrayBuffer | null> {
  const url = clipUrl(lang, id);
  let pending = clipBytes.get(url);
  if (!pending) {
    pending = fetch(url)
      // A server that answers a missing file with its home page is not a clip.
      .then((response) => (response.ok && !(response.headers.get("content-type") ?? "").startsWith("text/") ? response.arrayBuffer() : null))
      .catch(() => null);
    clipBytes.set(url, pending);
    // A failed load is tried again next time rather than remembered.
    void pending.then((bytes) => {
      if (!bytes) clipBytes.delete(url);
    });
  }
  return pending;
}

async function play(bytes: ArrayBuffer, cacheKey: string, gain: number, onStart: () => void): Promise<boolean | null> {
  let buffer = decoded.get(cacheKey);
  if (!buffer) {
    const fresh = await audio.decode(bytes);
    if (!fresh) return null;
    if (decoded.size > 150) decoded.clear();
    decoded.set(cacheKey, fresh);
    buffer = fresh;
  }
  if (!audio.canSpeak) return null;
  onStart();
  return audio.speak(buffer, gain);
}

/** Gentle female voices to prefer when the system has several for a language. */
const PREFERRED: Record<VoiceLang, readonly string[]> = {
  vi: ["Linh"],
  en: ["Ava", "Zoe", "Samantha", "Allison", "Susan", "Karen", "Moira", "Tessa"],
};

function systemVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(lang));
  if (voices.length === 0) return null;
  for (const wanted of PREFERRED[lang]) {
    const match = voices.find((voice) => voice.name.startsWith(wanted));
    if (match) return match;
  }
  return voices[0];
}

let pendingUtterance: SpeechSynthesisUtterance | null = null;

function systemSpeak(lang: VoiceLang, text: string): Promise<boolean | null> {
  const voice = systemVoice(lang);
  if (!voice || audio.isMuted) return Promise.resolve(null);
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    audio.holdBeds(true);
    let settled = false;
    const end = (finished: boolean) => () => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      if (pendingUtterance === utterance) pendingUtterance = null;
      audio.holdBeds(false);
      resolve(finished);
    };
    // Chromium sometimes never reports the end of an utterance, which would
    // leave the rest of the lesson waiting behind a greeting: allow a generous
    // time for the length of the line, then move on.
    const guard = setTimeout(end(true), 3000 + text.length * 140);
    utterance.onend = end(true);
    utterance.onerror = end(false);
    // Held on to: an utterance nothing refers to can be collected mid-sentence and never end.
    pendingUtterance = utterance;
    speechSynthesis.speak(utterance);
  });
}

function stopAll(): void {
  audio.stopSpeech();
  if (typeof speechSynthesis !== "undefined" && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
}

export const narrator = new Narrator({
  lang: getLang,
  name: () => getActiveProfile().name,
  loadClip,
  namedClip: (lang, text) => nameVoice.clip(lang, text),
  play,
  systemSpeak,
  stop: stopAll,
  ready: () => audio.unlock(),
  loadEnabled: () => {
    try {
      return globalThis.localStorage?.getItem(NARRATION_KEY) !== "off";
    } catch {
      return true;
    }
  },
  saveEnabled: (enabled) => {
    try {
      globalThis.localStorage?.setItem(NARRATION_KEY, enabled ? "on" : "off");
    } catch {
      // Not persisted - the choice still holds for this session.
    }
  },
});

/** Gets the lines with this learner's name ready in the background. */
export function warmNameVoice(): void {
  void nameVoice.warm(getLang(), getActiveProfile().name);
}

/** React hook: the narrator's state, re-rendering when it changes. */
export function useNarrator(): NarratorState {
  return useSyncExternalStore(narrator.subscribe, narrator.getState, narrator.getState);
}

if (typeof window !== "undefined") {
  if (typeof Worker !== "undefined") nameVoice.setProvider("en", englishNameSynth);
  // Lets the end-to-end flow check what was actually said.
  Object.assign(window, { __covuaNarrator: narrator, __covuaNameVoice: nameVoice });
  // The system voice list loads late in Chromium; asking once starts it.
  if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices();
}
