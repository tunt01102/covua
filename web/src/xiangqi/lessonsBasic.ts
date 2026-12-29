import type { Lesson } from "../kit/core/lessonKit";

export const BASIC: readonly Lesson[] = [
  {
    id: "chariot",
    chapter: "pieces",
    title: { vi: "Quân Xe", en: "The Chariot" },
    about: { vi: "Đi thẳng, xa bao nhiêu cũng được", en: "Moves in straight lines, as far as it likes" },
    intro: { vi: "Bài này mình làm quen với quân Xe.", en: "In this lesson we meet the chariot." },
    steps: [
      { fen: "4k4/9/9/9/9/9/9/9/9/R3K4 w - - 0 1", say: { vi: "Hãy đưa Xe đi lên.", en: "Move the chariot forward." }, goal: { kind: "piece", piece: "r" }, hint: ["a1", "a9"] },
    ],
  },
];
