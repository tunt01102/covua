/** The xiangqi school: from how the pieces move to theoretical endgames. The learner plays Red. */
import { Xiangqi } from "../../../server/rules/xiangqi.js";
import type { Words } from "../core/progress";
import type { Faction } from "../core/types";
import { openSchool, type Chapter, type Level } from "../kit/core/lessonKit";
import type { RulesClass } from "../kit/core/types";
import { BASIC } from "./lessonsBasic";
import { ADVANCED, INTERMEDIATE } from "./lessonsMore";

export type { Lesson } from "../kit/core/lessonKit";

export const LEARNER: Faction = "w";

export const LEVELS: readonly { id: Level; title: Words; about: Words }[] = [
  { id: "basic", title: { vi: "Cơ bản", en: "Beginner" }, about: { vi: "Bàn cờ, cách đi quân, chiếu và những đòn đầu tiên", en: "The board, how the pieces move, check and the first tricks" } },
  { id: "intermediate", title: { vi: "Trung cấp", en: "Intermediate" }, about: { vi: "Khai cuộc, chiến thuật, phòng thủ và tàn cuộc cơ bản", en: "Openings, tactics, defence and the basic endgames" } },
  { id: "advanced", title: { vi: "Nâng cao", en: "Advanced" }, about: { vi: "Các thế sát, chiến lược và tàn cuộc lý thuyết", en: "Mating patterns, strategy and the theoretical endgames" } },
];

export const CHAPTERS: readonly Chapter[] = [
  { id: "pieces", level: "basic", title: { vi: "Làm quen quân cờ", en: "Meet the Pieces" } },
  { id: "check", level: "basic", title: { vi: "Chiếu và chiếu hết", en: "Check and Checkmate" } },
  { id: "tactics", level: "basic", title: { vi: "Đòn chiến thuật", en: "Tactics" } },
  { id: "openings", level: "intermediate", title: { vi: "Khai cuộc", en: "Openings" } },
  { id: "tactics2", level: "intermediate", title: { vi: "Chiến thuật trung cuộc", en: "Middlegame Tactics" } },
  { id: "defence", level: "intermediate", title: { vi: "Phòng thủ", en: "Defence" } },
  { id: "endgame", level: "intermediate", title: { vi: "Tàn cuộc cơ bản", en: "Basic Endgames" } },
  { id: "attack", level: "advanced", title: { vi: "Các thế sát", en: "Mating Patterns" } },
  { id: "strategy", level: "advanced", title: { vi: "Chiến lược", en: "Strategy" } },
  { id: "endgame2", level: "advanced", title: { vi: "Tàn cuộc nâng cao", en: "Advanced Endgames" } },
];

export const { LESSONS, LESSON_IDS, lessonsIn, stepPositions, judge, playReply, playedFrom } = openSchool(
  Xiangqi as unknown as RulesClass<Xiangqi>,
  CHAPTERS,
  [...BASIC, ...INTERMEDIATE, ...ADVANCED],
  LEARNER,
);
