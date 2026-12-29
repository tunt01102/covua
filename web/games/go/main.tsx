import "../../src/index.css";
import { GoEngine } from "../../src/go/ai/engine";
import { Go } from "../../../server/rules/go.js";
(window as any).spike = async () => { const e = new GoEngine(); const g = new Go(); const p = { start: g.fen(), actions: [] }; const t = performance.now();
  const strong = await e.analyse(p, 1500).catch(String); const t2 = performance.now(); return { iso: crossOriginIsolated, start: p.start, strong, ms: t2 - t }; };
document.body.className = "bg-red-500 p-4";
