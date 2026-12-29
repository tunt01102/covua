/** The Go school: from liberties to the endgame. The learner plays Black. */
import { Go } from "../../../server/rules/go.js";
import type { Words } from "../core/progress";
import type { Faction } from "../core/types";
import { openSchool, type Chapter, type Level } from "../kit/core/lessonKit";
import type { RulesClass } from "../kit/core/types";
import { BASIC } from "./lessonsBasic";
import { ADVANCED, INTERMEDIATE } from "./lessonsMore";

export type { Lesson } from "../kit/core/lessonKit";

export const LEARNER: Faction = "b";

export const LEVELS: readonly { id: Level; title: Words; about: Words }[] = [
  { id: "basic", title: { vi: "Cơ bản", en: "Beginner" }, about: { vi: "Khí, ăn quân, hai mắt và cách đếm đất", en: "Liberties, capturing, two eyes and counting territory" } },
  { id: "intermediate", title: { vi: "Trung cấp", en: "Intermediate" }, about: { vi: "Đòn chiến thuật, sống chết, khai cuộc và quan tử", en: "Tactics, life and death, openings and the endgame" } },
  { id: "advanced", title: { vi: "Nâng cao", en: "Advanced" }, about: { vi: "Tesuji, chạy đua khí, cướp và chiến lược", en: "Tesuji, liberty races, ko and strategy" } },
];

export const CHAPTERS: readonly Chapter[] = [
  { id: "liberties", level: "basic", title: { vi: "Khí và ăn quân", en: "Liberties and Capturing" } },
  { id: "eyes", level: "basic", title: { vi: "Mắt và cướp", en: "Eyes and Ko" } },
  { id: "counting", level: "basic", title: { vi: "Đất và cách đếm", en: "Territory and Counting" } },
  { id: "tactics", level: "intermediate", title: { vi: "Đòn chiến thuật", en: "Tactics" } },
  { id: "life", level: "intermediate", title: { vi: "Sống và chết", en: "Life and Death" } },
  { id: "opening", level: "intermediate", title: { vi: "Mở ván và quan tử", en: "Opening and Endgame" } },
  { id: "tesuji", level: "advanced", title: { vi: "Diệu thủ", en: "Tesuji" } },
  { id: "life2", level: "advanced", title: { vi: "Sống chết nâng cao", en: "Harder Life and Death" } },
  { id: "strategy", level: "advanced", title: { vi: "Chiến lược", en: "Strategy" } },
];

export const { LESSONS, LESSON_IDS, lessonsIn, stepPositions, judge, playReply, playedFrom } = openSchool(Go as unknown as RulesClass<Go>, CHAPTERS, [...BASIC, ...INTERMEDIATE, ...ADVANCED], LEARNER);
