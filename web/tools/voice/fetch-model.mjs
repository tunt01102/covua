// Puts the English voice model where the game can load it with no network:
// public/voice-model/ (about 115 MB, not kept in git).
//
//   node tools/voice/fetch-model.mjs
//
// The model speaks the lines that carry the learner's name ("Well done, Po!")
// in the same voice as the recorded English lessons. Without it the game still
// works: those lines are read by the system voice instead.
//
//   model    onnx-community/Kokoro-82M-v1.0-ONNX (Apache-2.0), 8-bit weights
//   voice    af_heart, from the kokoro-js package
//   runtime  onnxruntime-web's WebAssembly build, from @huggingface/transformers

import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(web, "public/voice-model");
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const modelFiles = ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"];
const cache = join(web, "node_modules/@huggingface/transformers/.cache", MODEL);

for (const file of modelFiles) {
  const target = join(out, MODEL, file);
  mkdirSync(dirname(target), { recursive: true });
  if (existsSync(target) && statSync(target).size > 0) continue;
  const cached = join(cache, file);
  if (existsSync(cached)) {
    copyFileSync(cached, target);
    console.log("copied  ", file);
    continue;
  }
  const response = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${file}`);
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  console.log("fetched ", file);
}

const copies = [
  ["node_modules/kokoro-js/voices/af_heart.bin", "voices/af_heart.bin"],
  ["node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs", "ort/ort-wasm-simd-threaded.jsep.mjs"],
  ["node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm", "ort/ort-wasm-simd-threaded.jsep.wasm"],
];
for (const [from, to] of copies) {
  const target = join(out, to);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(web, from), target);
}
console.log(`English voice model ready in ${out}`);
