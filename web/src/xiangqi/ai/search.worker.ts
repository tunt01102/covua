import { Xiangqi } from "../../../../server/rules/xiangqi.js";
import type { Answer, Ask } from "../../kit/ai/workerClient";
import { chanceOf } from "./fairy";
import { Searcher, type SearchLevel } from "./search";

const searcher = new Searcher();

self.onmessage = (event: MessageEvent<Ask<SearchLevel> | { cancel: number }>) => {
  if ("cancel" in event.data) return;
  const { id, position, level } = event.data;
  const answer: Answer = { id, suggestion: null };
  try {
    const game = new Xiangqi(position.start);
    for (const action of position.actions) game.play(action);
    const found = searcher.search(game, level);
    if (found) answer.suggestion = { action: found.action, chance: chanceOf(found.score), lead: found.score, depth: found.depth };
  } catch (error) {
    answer.error = String(error);
  }
  self.postMessage(answer);
};
