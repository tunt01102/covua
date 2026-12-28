/**
 * The English side of audio/nameVoice.ts: lines with the learner's name are
 * spoken by the Kokoro model in a worker (audio/kokoro.worker.ts). The worker
 * and its 100 MB model are only started the first time a line is asked for.
 */

import type { NameSynth } from "./nameVoice";

const ROOT = ((): string => {
  const base = import.meta.env?.BASE_URL ?? "/";
  return `${base.endsWith("/") ? base : base + "/"}voice-model/`;
})();

let worker: Worker | null = null;
let broken = false;
let nextId = 1;
const waiting = new Map<number, (wav: ArrayBuffer | null) => void>();

function giveUp(): void {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const resolve of waiting.values()) resolve(null);
  waiting.clear();
}

function start(): Worker | null {
  if (worker || broken) return worker;
  try {
    worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" });
  } catch {
    broken = true;
    return null;
  }
  worker.onmessage = (event: MessageEvent<{ id: number; wav: ArrayBuffer | null }>) => {
    const resolve = waiting.get(event.data.id);
    waiting.delete(event.data.id);
    resolve?.(event.data.wav);
  };
  worker.onerror = giveUp;
  return worker;
}

export const englishNameSynth: NameSynth = (text) => {
  const target = start();
  if (!target) return Promise.resolve(null);
  return new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    target.postMessage({ id, text, root: new URL(ROOT, location.href).href });
  });
};
