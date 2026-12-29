import type { Lesson } from "../kit/core/lessonKit";

export const BASIC: readonly Lesson[] = [
  {
    id: "first-capture",
    chapter: "liberties",
    title: { vi: "Ăn một quân", en: "Taking a Stone" },
    about: { vi: "Lấp hết khí của quân địch", en: "Fill the last liberty" },
    intro: { vi: "Bài này mình học cách ăn quân.", en: "In this lesson we capture a stone." },
    steps: [
      { fen: "9 9/9/9/4X4/3XO4/4X4/9/9/9 b 7.5", say: { vi: "Quân trắng còn một khí. Hãy ăn nó.", en: "The white stone has one liberty left. Capture it." }, goal: { kind: "move", accept: ["F5"] }, hint: ["F5"] },
    ],
  },
];
