/**
 * Lines that say the learner's name ("Giỏi lắm, Po!").
 *
 * A name is typed in by the player, so these lines cannot ship as recordings.
 * They are spoken once, in the same voice as the recorded lessons, by whatever
 * can do that on this computer, and kept (IndexedDB) so each line costs its
 * wait only the first time:
 *
 *   Vietnamese - the desktop shell asks a voice service on the same Mac
 *                (desktop/src/voice.js). Absent elsewhere.
 *   English    - a provider registered with setNameVoiceProvider().
 *
 * Nothing here ever blocks a lesson: `namedClip` answers at once with what is
 * already stored, and the narrator falls back when it is not there yet.
 */

import { STORAGE_PREFIX } from "@game/messages";
import { namedKey, namedLines, type VoiceLang } from "../core/narration";
import "../net/desktopLan";

export type NameSynth = (text: string) => Promise<ArrayBuffer | null>;

export interface ClipStore {
  get(key: string): Promise<ArrayBuffer | null>;
  set(key: string, bytes: ArrayBuffer): Promise<void>;
}

const DB_NAME = `${STORAGE_PREFIX}-voice`;
const STORE = "named";
/** Roughly 25 learners' worth of lines; the oldest go first. */
const MAX_STORED = 600;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE).createIndex("at", "at");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Stored clips in IndexedDB; quietly does nothing where there is no storage. */
function browserStore(): ClipStore {
  let db: Promise<IDBDatabase | null> | null = null;
  const open = (): Promise<IDBDatabase | null> => (db ??= openDb());
  return {
    async get(key) {
      const handle = await open();
      if (!handle) return null;
      return new Promise((resolve) => {
        try {
          const request = handle.transaction(STORE, "readonly").objectStore(STORE).get(key);
          request.onsuccess = () => {
            const bytes = (request.result as { bytes?: unknown } | undefined)?.bytes;
            resolve(bytes instanceof ArrayBuffer ? bytes : null);
          };
          request.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    },
    async set(key, bytes) {
      const handle = await open();
      if (!handle) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = handle.transaction(STORE, "readwrite");
          const store = tx.objectStore(STORE);
          store.put({ bytes, at: Date.now() }, key);
          const count = store.count();
          count.onsuccess = () => {
            let extra = count.result - MAX_STORED;
            if (extra <= 0) return;
            store.index("at").openKeyCursor().onsuccess = (event) => {
              const cursor = (event.target as IDBRequest<IDBCursor | null>).result;
              if (!cursor || extra <= 0) return;
              store.delete(cursor.primaryKey);
              extra -= 1;
              cursor.continue();
            };
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      });
    },
  };
}

const desktopVietnamese: NameSynth = async (text) => {
  const voice = typeof window === "undefined" ? undefined : window.desktop?.voice;
  if (!voice) return null;
  try {
    const bytes = await voice.synth(text, "vi");
    if (!bytes || bytes.byteLength === 0) return null;
    // Over IPC the bytes arrive as a Uint8Array view; keep only its own span.
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  } catch {
    return null;
  }
};

export class NameVoice {
  private memory = new Map<string, ArrayBuffer>();
  private inFlight = new Map<string, Promise<ArrayBuffer | null>>();
  private providers: Partial<Record<VoiceLang, NameSynth>>;
  private listeners = new Set<() => void>();

  constructor(
    private store: ClipStore,
    providers: Partial<Record<VoiceLang, NameSynth>> = {},
  ) {
    this.providers = { ...providers };
  }

  setProvider(lang: VoiceLang, synth: NameSynth | null): void {
    if (synth) this.providers[lang] = synth;
    else delete this.providers[lang];
  }

  /** The stored recording of this exact line, or null when it has not been spoken yet. Never synthesises. */
  async clip(lang: VoiceLang, text: string): Promise<ArrayBuffer | null> {
    const key = namedKey(lang, text);
    const held = this.memory.get(key);
    if (held) return held;
    const stored = await this.store.get(key);
    if (stored) this.memory.set(key, stored);
    return stored;
  }

  /** Speaks and stores one line unless it is already there. Null when nothing here can speak it. */
  ensure(lang: VoiceLang, text: string): Promise<ArrayBuffer | null> {
    const key = namedKey(lang, text);
    const running = this.inFlight.get(key);
    if (running) return running;
    const task = (async () => {
      const known = await this.clip(lang, text);
      if (known) return known;
      const synth = this.providers[lang];
      if (!synth) return null;
      const bytes = await synth(text).catch(() => null);
      if (!bytes || bytes.byteLength === 0) return null;
      this.memory.set(key, bytes);
      await this.store.set(key, bytes);
      for (const listener of this.listeners) listener();
      return bytes;
    })();
    this.inFlight.set(key, task);
    void task.finally(() => this.inFlight.delete(key));
    return task;
  }

  /**
   * Gets every line with this learner's name ready, one after another, in the
   * background. Resolves with how many are ready. Safe to call again and again.
   */
  async warm(lang: VoiceLang, name: string | null | undefined): Promise<number> {
    let ready = 0;
    for (const [, text] of namedLines(lang, name)) {
      if (await this.ensure(lang, text)) ready += 1;
      // Nothing can speak this language here: do not ask eleven more times.
      else if (!this.providers[lang]) break;
    }
    return ready;
  }

  /** Called whenever a new line has been stored. Returns an unsubscribe function. */
  onStored(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const nameVoice = new NameVoice(browserStore(), { vi: desktopVietnamese });
