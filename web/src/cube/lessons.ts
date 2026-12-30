/** The cube school: from the first turn to the two-look last layer, and on to the big cubes. */
import type { Words } from "../core/progress";
import type { Chapter, Lesson, Level } from "./lessonKit";
import { ADVANCED } from "./lessons/advanced";
import { EXPERT_CUBES, EXPERT_MIRROR } from "./lessons/expert";
import { FIVE } from "./lessons/five";
import { FOUR } from "./lessons/four";
import { MEGAMINX_LESSONS } from "./lessons/megaminx";
import { SQUARE1_LESSONS } from "./lessons/square1";
import { MEET } from "./lessons/meet";
import { THREE } from "./lessons/three";
import { TWO } from "./lessons/two";

export type { Lesson } from "./lessonKit";

export const LEVELS: readonly { id: Level; title: Words; about: Words }[] = [
  { id: "meet", title: { vi: "Làm quen", en: "First Steps" }, about: { vi: "Các mảnh, các chữ cái và bộ tứ thần kỳ", en: "The pieces, the letters and the magic four" } },
  { id: "two", title: { vi: "Khối 2x2", en: "The 2x2" }, about: { vi: "Tầng trắng, rồi các góc vàng", en: "The white layer, then the yellow corners" } },
  { id: "three", title: { vi: "Khối 3x3", en: "The 3x3" }, about: { vi: "Bảy chặng của cách giải theo tầng", en: "The seven stages of solving by layers" } },
  { id: "four", title: { vi: "Khối 4x4", en: "The 4x4" }, about: { vi: "Ghép tâm, ghép cạnh và hai lỗi riêng", en: "Centres, edges and its two own cases" } },
  { id: "advanced", title: { vi: "Nâng cao", en: "Advanced" }, about: { vi: "Ghép cặp và mặt cuối trong hai lần nhìn", en: "Pairs, and the last layer in two looks" } },
  { id: "five", title: { vi: "Khối 5x5", en: "The 5x5" }, about: { vi: "Tâm chín mảnh, cạnh ba mảnh và lỗi parity", en: "Centres of nine, edges of three, and parity" } },
  { id: "megaminx", title: { vi: "Megaminx", en: "Megaminx" }, about: { vi: "Mười hai mặt năm cạnh, và bốn công thức cho mặt cuối", en: "Twelve sides of five, and four algorithms for the last side" } },
  { id: "expert", title: { vi: "Chuyên gia", en: "Expert" }, about: { vi: "Khối 6x6, 7x7, Square-1 và khối Gương biến dạng khi xoay", en: "The 6x6, the 7x7, the Square-1 and the Mirror cube that changes shape" } },
];

export const CHAPTERS: readonly Chapter[] = [
  { id: "first", level: "meet", title: { vi: "Lượt xoay đầu tiên", en: "First Turns" } },
  { id: "magic", level: "meet", title: { vi: "Bộ tứ thần kỳ", en: "The Magic Four" } },
  { id: "two-layer", level: "two", title: { vi: "Tầng trắng", en: "The White Layer" } },
  { id: "two-top", level: "two", title: { vi: "Tầng vàng", en: "The Yellow Layer" } },
  { id: "three-white", level: "three", title: { vi: "Tầng một", en: "The First Layer" } },
  { id: "three-middle", level: "three", title: { vi: "Tầng hai", en: "The Second Layer" } },
  { id: "three-yellow", level: "three", title: { vi: "Mặt vàng", en: "The Yellow Side" } },
  { id: "four-build", level: "four", title: { vi: "Ghép tâm và cạnh", en: "Centres and Edges" } },
  { id: "four-finish", level: "four", title: { vi: "Hoàn thành", en: "The Finish" } },
  { id: "adv-f2l", level: "advanced", title: { vi: "Hai tầng đầu theo cặp", en: "The First Two Layers in Pairs" } },
  { id: "adv-oll", level: "advanced", title: { vi: "Mặt vàng trong hai lần nhìn", en: "The Yellow Side in Two Looks" } },
  { id: "adv-pll", level: "advanced", title: { vi: "Đổi chỗ tầng cuối", en: "Moving the Last Layer" } },
  { id: "five-build", level: "five", title: { vi: "Ghép tâm và cạnh", en: "Centres and Edges" } },
  { id: "five-finish", level: "five", title: { vi: "Parity và hoàn thành", en: "Parity and the Finish" } },
  { id: "minx-start", level: "megaminx", title: { vi: "Làm quen với Megaminx", en: "Meeting the Megaminx" } },
  { id: "minx-last", level: "megaminx", title: { vi: "Mặt cuối cùng", en: "The Last Side" } },
  { id: "expert-six", level: "expert", title: { vi: "Khối 6x6", en: "The 6x6" } },
  { id: "expert-seven", level: "expert", title: { vi: "Khối 7x7", en: "The 7x7" } },
  { id: "expert-square1", level: "expert", title: { vi: "Square-1: khối đổi hình", en: "The Square-1: A Shape-Shifter" } },
  { id: "expert-mirror", level: "expert", title: { vi: "Khối Gương: biến dạng khi xoay", en: "The Mirror Cube: It Changes Shape" } },
];

export const LESSONS: readonly Lesson[] = [...MEET, ...TWO, ...THREE, ...FOUR, ...ADVANCED, ...FIVE, ...MEGAMINX_LESSONS, ...EXPERT_CUBES, ...SQUARE1_LESSONS, ...EXPERT_MIRROR];
export const LESSON_IDS: readonly string[] = LESSONS.map((lesson) => lesson.id);
export const lessonsIn = (chapter: string): Lesson[] => LESSONS.filter((lesson) => lesson.chapter === chapter);
export const levelOf = (lesson: Lesson): Level => CHAPTERS.find((chapter) => chapter.id === lesson.chapter)!.level;
export const lessonsOf = (level: Level): Lesson[] => LESSONS.filter((lesson) => levelOf(lesson) === level);
