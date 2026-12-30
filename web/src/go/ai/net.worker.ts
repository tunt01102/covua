/** Runs the Go computer off the main thread: the network, and the random playouts. */
import * as ort from "onnxruntime-web/wasm";

import { Go } from "../../../../server/rules/go.js";
import type { Answer, Ask } from "../../kit/ai/workerClient";
import { GLOBALS, PLANES, encode, type NetPosition } from "./features";
import { NetSearch, playoutSearch, type GoLevel, type Judgement } from "./search";

/** The page tells the worker where the site lives; a worker's own URL is under assets/. */
let base = "/";
let session: Promise<ort.InferenceSession> | null = null;
let broken = false;

function load(): Promise<ort.InferenceSession> {
  session ??= (async () => {
    ort.env.wasm.wasmPaths = new URL("engine/ort/", base).href;
    ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2))) : 1;
    return ort.InferenceSession.create(new URL("engine/go.onnx", base).href, { executionProviders: ["wasm"] });
  })();
  return session;
}

export function softmax(values: ArrayLike<number>): Float32Array {
  let top = -Infinity;
  for (let i = 0; i < values.length; i += 1) if (values[i] > top) top = values[i];
  const out = new Float32Array(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += out[i] = Math.exp(values[i] - top);
  for (let i = 0; i < out.length; i += 1) out[i] /= sum;
  return out;
}

async function judge(positions: NetPosition[]): Promise<Judgement[]> {
  const net = await load();
  const out: Judgement[] = [];
  for (const position of positions) {
    const { size } = position;
    const count = size * size;
    const spatial = new Float32Array(PLANES * count);
    const global = new Float32Array(GLOBALS);
    encode(position, spatial, global);
    const result = await net.run({
      spatial: new ort.Tensor("float32", spatial, [1, PLANES, size, size]),
      global: new ort.Tensor("float32", global, [1, GLOBALS]),
    });
    const logits = new Float32Array(count + 1);
    logits.set(result.policy.data as Float32Array);
    logits[count] = (result.pass.data as Float32Array)[0];
    const policy = softmax(logits);
    const value = softmax(result.value.data as Float32Array);
    out.push({
      policy: policy.subarray(0, count),
      pass: policy[count],
      win: value[0] + value[2] / 2,
      lead: (result.score.data as Float32Array)[2] * 20,
      ownership: Float32Array.from(result.ownership.data as Float32Array, Math.tanh),
    });
  }
  return out;
}

const tree = new NetSearch(judge);

self.onmessage = async (event: MessageEvent<Ask<GoLevel> | { cancel: number } | { base: string }>) => {
  const { data } = event;
  if ("base" in data) {
    base = data.base;
    return;
  }
  if ("cancel" in data) {
    tree.cancel();
    return;
  }
  const { id, position, level } = data;
  const answer: Answer = { id, suggestion: null };
  try {
    const game = new Go(position.start);
    for (const action of position.actions) game.play(action);
    if (level.engine === "net" && !broken) {
      try {
        answer.suggestion = await tree.search(game, level);
      } catch (error) {
        broken = true;
        answer.error = `the Go network is unavailable, playing on without it: ${String(error)}`;
        answer.suggestion = playoutSearch(game, level.fallback);
      }
    } else answer.suggestion = playoutSearch(game, level.engine === "net" ? level.fallback : level);
  } catch (error) {
    answer.error = String(error);
  }
  self.postMessage(answer);
};
