/**
 * Turns a small KataGo network (.bin.gz, model version 8) into an ONNX file the
 * browser can run with onnxruntime-web.
 *
 *   node tools/go-net/convert.mjs <network.bin.gz> <out.onnx>
 *
 * The input shape is free in height and width, so one file serves the 9x9,
 * 13x13 and 19x19 boards. Boards are fed at their own size (never padded), so
 * the on-board mask KataGo uses for padding is not needed here.
 *
 * Inputs : "spatial" [1,22,H,W], "global" [1,19]
 * Outputs: "policy" [1,H*W], "pass" [1,1], "value" [1,3] (win/loss/no-result logits),
 *          "score" [1,4] (mean, stdev, lead, var-time), "ownership" [1,H*W] (before tanh)
 *
 * The ONNX file is written by a small protobuf writer below, so no Python or
 * ONNX tooling is needed to rebuild it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const [, , source, target] = process.argv;
if (!source || !target) throw new Error("usage: convert.mjs <network.bin.gz> <out.onnx>");
const bytes = gunzipSync(readFileSync(source));
let at = 0;

// ------------------------------------------------------------ KataGo reader

function token() {
  while (bytes[at] <= 32) at += 1;
  const from = at;
  while (bytes[at] > 32) at += 1;
  return bytes.toString("latin1", from, at);
}
const int = () => {
  const value = Number(token());
  if (!Number.isInteger(value)) throw new Error(`expected an integer at byte ${at}`);
  return value;
};
function floats(count) {
  while (bytes[at] <= 32) at += 1;
  if (bytes.toString("latin1", at, at + 5) !== "@BIN@") throw new Error(`expected weights at byte ${at}`);
  at += 5;
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) out[i] = bytes.readFloatLE(at + i * 4);
  at += count * 4;
  return out;
}
function conv() {
  token();
  const [h, w, cin, cout] = [int(), int(), int(), int()];
  const [dy, dx] = [int(), int()];
  const raw = floats(h * w * cin * cout);
  // KataGo stores [y][x][in][out]; ONNX wants [out][in][y][x].
  const weights = new Float32Array(raw.length);
  let i = 0;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1)
      for (let a = 0; a < cin; a += 1)
        for (let b = 0; b < cout; b += 1) weights[((b * cin + a) * h + y) * w + x] = raw[i++];
  return { h, w, cin, cout, dy, dx, weights };
}
function norm() {
  token();
  const c = int();
  const epsilon = Number(token());
  const hasScale = int();
  const hasBias = int();
  const mean = floats(c);
  const variance = floats(c);
  const scale = hasScale ? floats(c) : new Float32Array(c).fill(1);
  const bias = hasBias ? floats(c) : new Float32Array(c);
  // Folded into y = x * mul + add.
  const mul = scale.map((s, i) => s / Math.sqrt(variance[i] + epsilon));
  const add = bias.map((b, i) => b - mean[i] * mul[i]);
  return { c, mul, add };
}
const activation = () => void token();
function matmul() {
  token();
  const [cin, cout] = [int(), int()];
  return { cin, cout, weights: floats(cin * cout) };
}
function matbias() {
  token();
  const c = int();
  return { c, weights: floats(c) };
}

// ------------------------------------------------------------ ONNX writer

const chunks = (list) => Buffer.concat(list.map((entry) => (Buffer.isBuffer(entry) ? entry : Buffer.from(entry))));
function varint(value) {
  const out = [];
  let rest = BigInt.asUintN(64, BigInt(value));
  do {
    let byte = Number(rest & 127n);
    rest >>= 7n;
    if (rest) byte |= 128;
    out.push(byte);
  } while (rest);
  return Buffer.from(out);
}
const vInt = (field, value) => chunks([varint(field << 3), varint(value)]);
const vBytes = (field, value) => {
  const data = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return chunks([varint((field << 3) | 2), varint(data.length), data]);
};

const nodes = [];
const initializers = [];
let serial = 0;
const fresh = (hint) => `${hint}_${(serial += 1)}`;

function tensor(hint, dims, data) {
  const name = fresh(hint);
  const isInt = data instanceof BigInt64Array;
  initializers.push(
    chunks([...dims.map((d) => vInt(1, d)), vInt(2, isInt ? 7 : 1), vBytes(8, name), vBytes(9, Buffer.from(data.buffer, data.byteOffset, data.byteLength))]),
  );
  return name;
}
const ints = (values) => tensor("shape", [values.length], BigInt64Array.from(values.map(BigInt)));
function node(op, inputs, attributes = {}, output = fresh(op.toLowerCase())) {
  const attrs = Object.entries(attributes).map(([key, value]) =>
    vBytes(
      5,
      Array.isArray(value)
        ? chunks([vBytes(1, key), ...value.map((v) => vInt(8, v)), vInt(20, 7)])
        : chunks([vBytes(1, key), vInt(3, value), vInt(20, 2)]),
    ),
  );
  nodes.push(chunks([...inputs.map((i) => vBytes(1, i)), vBytes(2, output), vBytes(4, op), ...attrs]));
  return output;
}

const applyConv = (x, c) =>
  node("Conv", [x, tensor("w", [c.cout, c.cin, c.h, c.w], c.weights)], {
    dilations: [c.dy, c.dx],
    kernel_shape: [c.h, c.w],
    pads: [((c.h - 1) / 2) * c.dy, ((c.w - 1) / 2) * c.dx, ((c.h - 1) / 2) * c.dy, ((c.w - 1) / 2) * c.dx],
    strides: [1, 1],
  });
const applyNorm = (x, n, flat = false) => {
  const dims = flat ? [1, n.c] : [1, n.c, 1, 1];
  return node("Add", [node("Mul", [x, tensor("m", dims, n.mul)]), tensor("a", dims, n.add)]);
};
const relu = (x) => node("Relu", [x]);
const applyMatmul = (x, m) => node("MatMul", [x, tensor("w", [m.cin, m.cout], m.weights)]);
const asBias = (x, c) => node("Reshape", [x, ints([1, c, 1, 1])]);
/**
 * KataGo's board-size-aware pooling. (sqrt(area) - 14) / 10 is worked out from
 * the input's own shape, so the one file is right on every board size.
 */
const area = node("ReduceSum", [node("Gather", ["spatial", tensor("i", [1], BigInt64Array.of(0n))], { axis: 1 })], { axes: [1, 2, 3], keepdims: 0 });
const span = node(
  "Reshape",
  [node("Mul", [node("Sub", [node("Sqrt", [area]), tensor("c", [1], Float32Array.of(14))]), tensor("c", [1], Float32Array.of(0.1))]), ints([1, 1])],
);
const span2 = node("Sub", [node("Mul", [span, span]), tensor("c", [1], Float32Array.of(0.1))]);
const meanOf = (x) => node("ReduceMean", [x], { axes: [2, 3], keepdims: 0 });
/** Trunk and policy head: [mean, mean * span, max]. */
function pool(x) {
  const mean = meanOf(x);
  const max = node("ReduceMax", [x], { axes: [2, 3], keepdims: 0 });
  return node("Concat", [mean, node("Mul", [mean, span]), max], { axis: 1 });
}
/** Value head: [mean, mean * span, mean * (span^2 - 0.1)]. */
function valuePool(x) {
  const mean = meanOf(x);
  return node("Concat", [mean, node("Mul", [mean, span]), node("Mul", [mean, span2])], { axis: 1 });
}

// ------------------------------------------------------------------ network

const modelName = token();
const version = int();
if (version !== 8) throw new Error(`this converter reads model version 8, not ${version}`);
const spatialChannels = int();
const globalChannels = int();

token(); // trunk
const blocks = int();
const trunkChannels = int();
int(); // mid
int(); // regular
int(); // dilated
int(); // gpool
let x = applyConv("spatial", conv());
x = node("Add", [x, asBias(applyMatmul("global", matmul()), trunkChannels)]);
for (let b = 0; b < blocks; b += 1) {
  const kind = token();
  token();
  let y = relu((() => { const n = norm(); activation(); return applyNorm(x, n); })());
  const regular = conv();
  let mid;
  if (kind === "ordinary_block") {
    mid = applyConv(y, regular);
  } else if (kind === "gpool_block") {
    const gconv = conv();
    const gnorm = norm();
    activation();
    const toBias = matmul();
    const pooled = pool(relu(applyNorm(applyConv(y, gconv), gnorm)));
    mid = node("Add", [applyConv(y, regular), asBias(applyMatmul(pooled, toBias), toBias.cout)]);
  } else throw new Error(`unknown block kind ${kind}`);
  const mnorm = norm();
  activation();
  x = node("Add", [x, applyConv(relu(applyNorm(mid, mnorm)), conv())]);
}
const tip = norm();
activation();
x = relu(applyNorm(x, tip));

token(); // policy head
{
  const p1 = conv();
  const g1 = conv();
  const g1n = norm();
  activation();
  const toBias = matmul();
  const p1n = norm();
  activation();
  const p2 = conv();
  const toPass = matmul();
  const pooled = pool(relu(applyNorm(applyConv(x, g1), g1n)));
  const p = node("Add", [applyConv(x, p1), asBias(applyMatmul(pooled, toBias), toBias.cout)]);
  const all = applyConv(relu(applyNorm(p, p1n)), p2);
  // Channel 0 is the policy; channel 1 is a training-only auxiliary.
  const first = node("Gather", [all, tensor("i", [1], BigInt64Array.of(0n))], { axis: 1 });
  node("Reshape", [first, ints([1, -1])], {}, "policy");
  node("Gather", [applyMatmul(pooled, toPass), tensor("i", [1], BigInt64Array.of(0n))], { axis: 1 }, "pass");
}

token(); // value head
{
  const v1 = conv();
  const v1n = norm();
  activation();
  const v2 = matmul();
  const v2b = matbias();
  activation();
  const v3 = matmul();
  const v3b = matbias();
  const s3 = matmul();
  const s3b = matbias();
  const own = conv();
  const v = relu(applyNorm(applyConv(x, v1), v1n));
  const h = relu(node("Add", [applyMatmul(valuePool(v), v2), tensor("b", [1, v2b.c], v2b.weights)]));
  node("Add", [applyMatmul(h, v3), tensor("b", [1, v3b.c], v3b.weights)], {}, "value");
  node("Add", [applyMatmul(h, s3), tensor("b", [1, s3b.c], s3b.weights)], {}, "score");
  node("Reshape", [applyConv(v, own), ints([1, -1])], {}, "ownership");
}
while (at < bytes.length && bytes[at] <= 32) at += 1;
if (at !== bytes.length) throw new Error(`${bytes.length - at} bytes left over: the network was not read correctly`);

const dim = (value) => vBytes(1, typeof value === "number" ? vInt(1, value) : vBytes(2, value));
const io = (name, dims) => chunks([vBytes(1, name), vBytes(2, vBytes(1, chunks([vInt(1, 1), vBytes(2, chunks(dims.map(dim)))])))]);
const graph = chunks([
  ...nodes.map((n) => vBytes(1, n)),
  vBytes(2, modelName),
  ...initializers.map((t) => vBytes(5, t)),
  vBytes(11, io("spatial", [1, spatialChannels, "H", "W"])),
  vBytes(11, io("global", [1, globalChannels])),
  vBytes(12, io("policy", [1, "P"])),
  vBytes(12, io("pass", [1, 1])),
  vBytes(12, io("value", [1, 3])),
  vBytes(12, io("score", [1, 4])),
  vBytes(12, io("ownership", [1, "P"])),
]);
const model = chunks([vInt(1, 7), vBytes(2, "covua go-net converter"), vBytes(7, graph), vBytes(8, vInt(2, 12))]);
writeFileSync(target, model);
console.log(`${modelName}: ${nodes.length} nodes, ${(model.length / 1e6).toFixed(2)} MB -> ${target}`);
