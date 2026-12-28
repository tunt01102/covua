/// <reference lib="webworker" />
/**
 * Speaks short English lines in the lessons' recorded voice (Kokoro, "Heart"),
 * for the lines that carry the learner's name. Runs the model in WebAssembly,
 * off the main thread, entirely from files shipped with the game
 * (public/voice-model/, see tools/voice/fetch-model.mjs): nothing is fetched
 * from the network.
 *
 *   in   { id, text }
 *   out  { id, wav: ArrayBuffer | null }
 */

import { env as hub } from "@huggingface/transformers";
import { KokoroTTS, env as kokoroEnv } from "kokoro-js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const VOICE = "af_heart";
/** Level of the recorded lessons (tools/voice/record.mjs levels them to -19 LUFS). */
const TARGET_RMS = 0.13;

const scope = self as unknown as DedicatedWorkerGlobalScope;
let root = "/voice-model/";
let model: Promise<KokoroTTS | null> | null = null;

function load(): Promise<KokoroTTS | null> {
  hub.allowRemoteModels = false;
  hub.allowLocalModels = true;
  hub.localModelPath = root;
  hub.useBrowserCache = false;
  // Left unset, the runtime is fetched from a CDN: point it at the bundled copy.
  kokoroEnv.wasmPaths = `${root}ort/`;
  // kokoro-js asks huggingface.co for the voice file; hand it the bundled copy.
  const realFetch = scope.fetch.bind(scope);
  scope.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const voice = url.match(/^https:\/\/huggingface\.co\/.*\/voices\/([a-z_]+\.bin)$/);
    return realFetch(voice ? `${root}voices/${voice[1]}` : input, init);
  }) as typeof fetch;
  return KokoroTTS.from_pretrained(MODEL, { dtype: "q8", device: "wasm" }).catch((error: unknown) => {
    console.warn("[voice] the English voice model could not be loaded", error);
    return null;
  });
}

/** 16-bit mono WAV, levelled to match the recorded lessons. */
function toWav(samples: Float32Array, rate: number): ArrayBuffer {
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (const sample of samples) {
    const size = Math.abs(sample);
    if (size > peak) peak = size;
    // Silence between words is left out of the level, or short lines come out too loud.
    if (size > 0.01) {
      sum += sample * sample;
      count += 1;
    }
  }
  const rms = count > 0 ? Math.sqrt(sum / count) : 0;
  const gain = rms > 0 ? Math.min(TARGET_RMS / rms, 0.9 / Math.max(peak, 1e-6)) : 1;
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const tag = (at: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) out.setUint8(at + i, text.charCodeAt(i));
  };
  tag(0, "RIFF");
  out.setUint32(4, 36 + samples.length * 2, true);
  tag(8, "WAVEfmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  tag(36, "data");
  out.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i] * gain));
    out.setInt16(44 + i * 2, Math.round(value * 32767), true);
  }
  return out.buffer;
}

let chain: Promise<void> = Promise.resolve();

scope.onmessage = (event: MessageEvent<{ id: number; text: string; root?: string }>) => {
  const { id, text } = event.data;
  if (event.data.root) root = event.data.root;
  chain = chain.then(async () => {
    let wav: ArrayBuffer | null = null;
    try {
      const tts = await (model ??= load());
      if (tts) {
        const audio = await tts.generate(text, { voice: VOICE, speed: 0.95 });
        wav = toWav(audio.audio as Float32Array, audio.sampling_rate);
      }
    } catch (error) {
      console.warn("[voice] could not speak", error);
    }
    scope.postMessage({ id, wav }, wav ? [wav] : []);
  });
};
