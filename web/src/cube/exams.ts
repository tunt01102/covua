/**
 * The examinations: one for each level of the school, each ending in a
 * certificate in bronze, silver or gold.
 *
 * Nothing is asked that the lessons did not teach, and nothing is marked by an
 * answer sheet: every task is judged on the cube itself, as in the lessons.
 * There are no hints in an examination.
 */
import type { Words } from "../core/progress";
import { ADVANCED_ALGS, ALGS, namedAlg, parityAlgs, wingParity } from "./algs";
import { MEGAMINX } from "./exotic/kit";
import { MINX_ALGS } from "./exotic/minx";
import type { Goal, Level, Size } from "./lessonKit";
import { invert, scramble, times, tokens } from "./model";
import type { Grade } from "./store";

export type Task =
  /** Make these turns from their written form alone: nothing lights up. */
  | { kind: "perform"; say: Words; alg: string; setup: string }
  /** Bring the cube to a goal in at most `within` turns of a side (turning the whole cube is free). */
  | { kind: "case"; say: Words; setup: string; goal: Goal; within: number; /** One way of doing it, for the tests. */ alg: string }
  /** Solve a cube mixed afresh for this sitting. The clock of the examination runs here. */
  | { kind: "solve"; say: Words; goal: Goal };

export interface Exam {
  id: string;
  level: Level;
  size: Size;
  title: Words;
  about: Words;
  /** Tasks before the solve, in order. Some examinations draw `draw` of them at random. */
  tasks: Task[];
  draw?: number;
  solve: Task & { kind: "solve" };
  /** The solve must take no longer than this many seconds for each grade; bronze is the pass mark. */
  seconds: Record<Grade, number>;
  /** Wrong attempts at the tasks allowed in all before the examination is failed. */
  slips: number;
  /** Mixes the cube of the solve in its own way, where a full scramble would ask for more than the lessons taught. */
  mix?: (random: () => number) => string;
}

const T = ALGS.twist;
const caseOf = (say: Words, alg: string, goal: Goal, spare = 2): Task => ({ kind: "case", say, setup: `x2 ${invert(alg)}`, goal, within: tokens(alg).filter((move) => !"xyz".includes(move[0])).length + spare, alg });

const SIX = parityAlgs(6);
const PAIR_DEEP = "3Uw' R U R' 3Uw";

const minxUndo = (alg: string): string => invert(alg, MEGAMINX);
/** The last side of a Megaminx, upset by the four algorithms of the lessons said backwards, with the puzzle turned between them. */
function minxLastSide(random: () => number): string {
  const pool = [MINX_ALGS.star, MINX_ALGS.edges3, MINX_ALGS.corners3, MINX_ALGS.twist];
  const parts: string[] = [];
  for (let i = 0; i < 4; i += 1) parts.push(minxUndo(pool[(i + Math.floor(random() * 2)) % 4]), ["y", "y'", "y2", "U"][Math.floor(random() * 4)]);
  return parts.join(" ");
}

const OLL = ADVANCED_ALGS.filter((entry) => entry.group === "oll" && entry.id !== "oll-dot");
const PLL = ADVANCED_ALGS.filter((entry) => entry.group === "pll");

export const EXAMS: readonly Exam[] = [
  {
    id: "novice",
    level: "meet",
    size: 3,
    title: { vi: "Chứng chỉ Tập sự", en: "Novice Certificate" },
    about: { vi: "Đọc được ký hiệu và gỡ được lượt đã xoay", en: "Reading the letters and undoing turns" },
    tasks: [
      { kind: "perform", say: { vi: "Hãy xoay đúng theo dòng ký hiệu. Lần này không có lượt nào sáng lên.", en: "Make the turns as they are written. Nothing lights up this time." }, alg: "R U F'", setup: "" },
      { kind: "perform", say: { vi: "Tiếp theo, một dòng có cả số 2 và mặt trái.", en: "Next, a line with a 2 and the left side in it." }, alg: "L U2 R' D", setup: "" },
      { kind: "perform", say: { vi: "Bộ tứ thần kỳ, hai lần liền.", en: "The magic four, twice in a row." }, alg: times(ALGS.sexy, 2), setup: "" },
      { kind: "case", say: { vi: "Khối này vừa bị xoay ba lượt: phải lên, mặt trước theo chiều kim đồng hồ, trên sang trái. Hãy gỡ lại.", en: "This cube has just had three turns: right up, front clockwise, top left. Undo them." }, setup: "R F U", goal: "solved", within: 3, alg: "U' F' R'" },
    ],
    solve: { kind: "solve", say: { vi: "Bài cuối: khối này đã bị xoay bộ tứ thần kỳ vài lần. Hãy đưa nó về như cũ.", en: "The last task: this cube has had the magic four done to it a few times. Bring it back." }, goal: "solved" },
    seconds: { bronze: 300, silver: 90, gold: 40 },
    slips: 3,
  },
  {
    id: "two",
    level: "two",
    size: 2,
    title: { vi: "Chứng chỉ Khối 2x2", en: "2x2 Certificate" },
    about: { vi: "Tự giải khối 2x2 không cần gợi ý", en: "Solving the 2x2 with no hints" },
    tasks: [
      caseOf({ vi: "Hoàn thành tầng trắng: còn một góc đúng chỗ nhưng sai chiều.", en: "Finish the white layer: one corner is in its place but twisted." }, times(ALGS.sexy, 4), "layer1"),
      caseOf({ vi: "Đặt bốn góc vàng vào đúng chỗ.", en: "Put the four yellow corners in their places." }, `U ${ALGS.niklas}`, "placed"),
      caseOf({ vi: "Xoay các góc vàng để hoàn thành khối.", en: "Turn the yellow corners to finish the cube." }, `${T} U ${T} ${T} U'`, "solved"),
    ],
    solve: { kind: "solve", say: { vi: "Bây giờ hãy giải một khối 2x2 đã xáo trộn. Đồng hồ bắt đầu chạy khi bạn xoay lượt đầu tiên.", en: "Now solve a mixed 2x2. The clock starts with your first turn." }, goal: "solved" },
    seconds: { bronze: 600, silver: 240, gold: 120 },
    slips: 3,
  },
  {
    id: "three",
    level: "three",
    size: 3,
    title: { vi: "Chứng chỉ Khối 3x3", en: "3x3 Certificate" },
    about: { vi: "Tự giải khối 3x3 theo từng tầng", en: "Solving the 3x3 layer by layer" },
    tasks: [
      caseOf({ vi: "Đưa cạnh ở mặt trước xuống tầng giữa, sang bên phải.", en: "Send the edge at the front down into the middle layer, to the right." }, ALGS.edgeRight, "layer2"),
      caseOf({ vi: "Dựng chữ thập vàng từ chữ L.", en: "Make the yellow cross from the L." }, "F R U R' U' R U R' U' F'", "topCross"),
      caseOf({ vi: "Đặt bốn góc vàng vào đúng chỗ.", en: "Put the four yellow corners in their places." }, `y ${ALGS.niklas}`, "placed"),
      caseOf({ vi: "Xoay các góc vàng để hoàn thành khối.", en: "Turn the yellow corners to finish the cube." }, `${T} U ${T} ${T} U'`, "solved"),
    ],
    solve: { kind: "solve", say: { vi: "Bây giờ hãy giải một khối 3x3 đã xáo trộn. Đồng hồ bắt đầu chạy khi bạn xoay lượt đầu tiên.", en: "Now solve a mixed 3x3. The clock starts with your first turn." }, goal: "solved" },
    seconds: { bronze: 1200, silver: 600, gold: 300 },
    slips: 3,
  },
  {
    id: "four",
    level: "four",
    size: 4,
    title: { vi: "Chứng chỉ Khối 4x4", en: "4x4 Certificate" },
    about: { vi: "Ghép tâm, ghép cạnh, sửa hai lỗi riêng và giải trọn khối", en: "Centres, edges, the two cases of its own, and a whole solve" },
    tasks: [
      { kind: "case", say: { vi: "Ghép lại hai tâm: một thanh trắng và một thanh xanh lá đã đổi chỗ.", en: "Mend two centres: a white bar and a green bar have changed places." }, setup: "Rw U2 Rw'", goal: "centres", within: 4, alg: "Rw U2 Rw'" },
      { kind: "case", say: { vi: "Ghép cặp cạnh đang chờ ở phía trước.", en: "Pair the edge that is waiting at the front." }, setup: invert(ALGS.pair), goal: "paired", within: 7, alg: ALGS.pair },
      { kind: "perform", say: { vi: "Lỗi lật cạnh: hãy làm công thức theo dòng ký hiệu.", en: "The flipped edge: do the algorithm as it is written." }, alg: ALGS.flipParity, setup: `x2 ${ALGS.flipParity}` },
      { kind: "perform", say: { vi: "Lỗi đổi chỗ hai cạnh: hãy làm công thức theo dòng ký hiệu.", en: "The two swapped edges: do the algorithm as it is written." }, alg: ALGS.swapParity, setup: `x2 ${invert(ALGS.swapParity)}` },
    ],
    solve: { kind: "solve", say: { vi: "Bây giờ hãy giải một khối 4x4 đã xáo trộn. Hãy bình tĩnh: bài này dài, và đồng hồ chỉ chạy từ lượt xoay đầu tiên.", en: "Now solve a mixed 4x4. Stay calm: this is a long one, and the clock only starts with your first turn." }, goal: "solved" },
    seconds: { bronze: 3600, silver: 1800, gold: 900 },
    slips: 4,
  },
  {
    id: "master",
    level: "advanced",
    size: 3,
    title: { vi: "Chứng chỉ Cao thủ", en: "Master Certificate" },
    about: { vi: "Nhận ra trường hợp và giải bằng đúng công thức", en: "Knowing each case and its algorithm" },
    tasks: [
      ...OLL.map((entry) => caseOf({ vi: `Làm kín mặt vàng. Trường hợp: ${entry.name.vi}.`, en: `Complete the yellow side. The case: ${entry.name.en}.` }, entry.alg, entry.id === "oll-l" || entry.id === "oll-line" ? "topCross" : "topFace", 1)),
      ...PLL.map((entry) => caseOf({ vi: `Hoàn thành khối. Trường hợp: ${entry.name.vi}.`, en: `Finish the cube. The case: ${entry.name.en}.` }, entry.alg, "solved", 1)),
      caseOf({ vi: "Đưa cặp góc và cạnh vào khe bên phải.", en: "Insert the corner and edge pair on the right." }, namedAlg("f2l-right").alg, "layer2", 1),
    ],
    draw: 6,
    solve: { kind: "solve", say: { vi: "Bài cuối: giải một khối 3x3 đã xáo trộn, càng nhanh càng tốt.", en: "The last task: solve a mixed 3x3, as fast as you can." }, goal: "solved" },
    seconds: { bronze: 480, silver: 240, gold: 120 },
    slips: 3,
  },
  {
    id: "five",
    level: "five",
    size: 5,
    title: { vi: "Chứng chỉ Khối 5x5", en: "5x5 Certificate" },
    about: { vi: "Tâm chín mảnh, cạnh ba mảnh, lỗi parity và giải trọn khối", en: "Centres of nine, edges of three, parity, and a whole solve" },
    tasks: [
      { kind: "case", say: { vi: "Ghép lại hai tâm: thanh giữa của chúng đã đổi chỗ.", en: "Mend two centres: their middle bars have changed places." }, setup: invert("3R U 3R'"), goal: "centres", within: 5, alg: "3R U 3R'" },
      { kind: "case", say: { vi: "Ghép cạnh ba mảnh đang chờ ở phía trước.", en: "Join the edge of three that is waiting at the front." }, setup: invert(ALGS.pair), goal: "paired", within: 7, alg: ALGS.pair },
      { kind: "case", say: { vi: "Hai cạnh cuối cùng: ghép cả hai cùng lúc.", en: "The last two edges: join both at once." }, setup: invert(ALGS.pairLast), goal: "paired", within: 11, alg: ALGS.pairLast },
      { kind: "perform", say: { vi: "Lỗi parity của khối 5x5: hãy làm công thức theo dòng ký hiệu.", en: "The parity case of the 5x5: do the algorithm as it is written." }, alg: wingParity(2), setup: `x2 ${wingParity(2)}` },
    ],
    solve: { kind: "solve", say: { vi: "Bây giờ hãy giải một khối 5x5 đã xáo trộn. Bài này rất dài: cứ bình tĩnh, đồng hồ chỉ chạy từ lượt xoay đầu tiên.", en: "Now solve a mixed 5x5. This is a very long task: stay calm, the clock starts only with your first turn." }, goal: "solved" },
    seconds: { bronze: 7200, silver: 3600, gold: 1500 },
    slips: 4,
  },
  {
    id: "megaminx",
    level: "megaminx",
    size: 12,
    title: { vi: "Chứng chỉ Megaminx", en: "Megaminx Certificate" },
    about: { vi: "Đọc được mười hai mặt và làm được mặt cuối cùng", en: "Reading the twelve sides and finishing the last one" },
    tasks: [
      { kind: "perform", say: { vi: "Hãy xoay đúng theo dòng ký hiệu. Không có lượt nào sáng lên.", en: "Make the turns as they are written. Nothing lights up." }, alg: "R U BR' L2 DR", setup: "" },
      { kind: "case", say: { vi: "Dựng lại ngôi sao: hai cạnh của mặt trên đang lật.", en: "Make the star again: two edges of the top are flipped." }, setup: minxUndo(MINX_ALGS.star), goal: "solved", within: 8, alg: MINX_ALGS.star },
      { kind: "case", say: { vi: "Ba cạnh của ngôi sao đang lệch chỗ. Đưa chúng về.", en: "Three edges of the star are out of place. Bring them home." }, setup: minxUndo(MINX_ALGS.edges3), goal: "solved", within: 16, alg: MINX_ALGS.edges3 },
      { kind: "case", say: { vi: "Ba góc của mặt trên đang lệch chỗ. Đưa chúng về.", en: "Three corners of the top are out of place. Bring them home." }, setup: minxUndo(MINX_ALGS.corners3), goal: "solved", within: 10, alg: MINX_ALGS.corners3 },
      { kind: "perform", say: { vi: "Xoay hai góc tại chỗ: hãy làm công thức theo dòng ký hiệu.", en: "Turn two corners where they stand: do the algorithm as it is written." }, alg: MINX_ALGS.twist, setup: minxUndo(MINX_ALGS.twist) },
    ],
    solve: { kind: "solve", say: { vi: "Bài cuối: mười một mặt dưới đã xong, mặt cuối cùng bị xáo. Hãy hoàn thành khối Megaminx.", en: "The last task: the eleven lower sides are done and the last side is mixed. Finish the Megaminx." }, goal: "solved" },
    seconds: { bronze: 3600, silver: 1200, gold: 480 },
    slips: 4,
    mix: minxLastSide,
  },
  {
    id: "expert",
    level: "expert",
    size: 6,
    title: { vi: "Chứng chỉ Chuyên gia", en: "Expert Certificate" },
    about: { vi: "Mọi lỗi parity của khối 6x6, và giải trọn khối", en: "Every parity case of the 6x6, and a whole solve" },
    tasks: [
      { kind: "case", say: { vi: "Ghép lại tâm: hai thanh sát nhau đã lạc sang mặt khác.", en: "Mend the centres: two bars side by side have strayed to another side." }, setup: invert("2-3R U2 2-3R'"), goal: "centres", within: 5, alg: "2-3R U2 2-3R'" },
      { kind: "case", say: { vi: "Ghép hai nửa của cạnh ở phía trước, bằng ba lớp trên.", en: "Join the two halves of the edge at the front, with three top layers." }, setup: invert(PAIR_DEEP), goal: "paired", within: 7, alg: PAIR_DEEP },
      { kind: "case", say: { vi: "Lỗi parity khi ghép cạnh: hai mảnh trong của cạnh trước mặt trên nằm ngược.", en: "Parity while pairing: the two inner pieces of the front edge of the top are the wrong way round." }, setup: wingParity(3), goal: "paired", within: 17, alg: wingParity(3) },
      { kind: "perform", say: { vi: "Lỗi lật cạnh của khối 6x6: hãy làm công thức theo dòng ký hiệu.", en: "The flipped edge of the 6x6: do the algorithm as it is written." }, alg: SIX.flip, setup: `x2 ${SIX.flip}` },
      { kind: "perform", say: { vi: "Lỗi đổi chỗ hai cạnh của khối 6x6: hãy làm công thức theo dòng ký hiệu.", en: "The two swapped edges of the 6x6: do the algorithm as it is written." }, alg: SIX.swap, setup: `x2 ${invert(SIX.swap)}` },
    ],
    solve: { kind: "solve", say: { vi: "Bài cuối của Trường Rubik: giải một khối 6x6 đã xáo trộn. Không cần vội, chỉ cần không bỏ cuộc.", en: "The last task of the Cube School: solve a mixed 6x6. There is no hurry; just do not give up." }, goal: "solved" },
    seconds: { bronze: 14400, silver: 7200, gold: 3000 },
    slips: 5,
  },
];

export const examOf = (id: string): Exam => {
  const found = EXAMS.find((exam) => exam.id === id);
  if (!found) throw new Error(`no examination "${id}"`);
  return found;
};

/** The grade a solve of this many milliseconds earns, or null when it took too long to pass. */
export function gradeFor(exam: Exam, ms: number): Grade | null {
  const seconds = ms / 1000;
  if (seconds <= exam.seconds.gold) return "gold";
  if (seconds <= exam.seconds.silver) return "silver";
  return seconds <= exam.seconds.bronze ? "bronze" : null;
}

/** The tasks of one sitting, and the turns that mix its cube. The novice's cube is a few magic fours away. */
export function sitting(exam: Exam, random: () => number = Math.random): { tasks: Task[]; mix: string } {
  let tasks = exam.tasks;
  if (exam.draw && exam.draw < tasks.length) {
    const pool = [...tasks];
    tasks = [];
    while (tasks.length < exam.draw) tasks.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  const mix = exam.mix ? exam.mix(random) : exam.id === "novice" ? times(ALGS.sexy, 2 + Math.floor(random() * 3)) : scramble(exam.size, random);
  return { tasks, mix };
}
