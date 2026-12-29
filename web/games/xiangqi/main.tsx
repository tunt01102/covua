import "../../src/index.css";
import { XiangqiEngine } from "../../src/xiangqi/ai/engine";
import { Xiangqi } from "../../../server/rules/xiangqi.js";
(window as any).spike = async () => { const e = new XiangqiEngine(); const p = { start: new Xiangqi().fen(), actions: [] }; const t = performance.now();
  const strong = await e.bestMove(p, "expert" as any).catch(String); const t2 = performance.now(); const weak = await e.bestMove(p, "easy" as any).catch(String);
  return { iso: crossOriginIsolated, strong, ready: e.strongEngineReady, ms: t2 - t, weak }; };
document.body.className = "bg-red-500 p-4";
