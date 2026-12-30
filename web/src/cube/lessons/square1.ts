/**
 * The Square-1: three layers, and a slash that turns half the puzzle over, so that it loses its cube shape. Every
 * sequence here was measured on the model (exotic/sq1.ts, SQ1_ALGS and SQ1_SHAPES).
 *
 * Its moves are written T (the top layer, clockwise seen from above), B (the bottom layer, clockwise seen from below)
 * with a number of twelfths of a turn, and "/" for the slash; the screen shows T3 as (3,0).
 */
import { SQUARE1 } from "../exotic/kit";
import { SQ1_ALGS } from "../exotic/sq1";
import { follow, reach, type Lesson } from "../lessonKit";
import { tokens } from "../model";

const N = SQUARE1;
/** The parity algorithm in three parts, each ending on a slash (the last on its closing turns). */
const PARITY = (() => {
  const moves = tokens(SQ1_ALGS.parity);
  const cuts = moves.map((move, index) => (move === "/" ? index : -1)).filter((index) => index >= 0);
  return [moves.slice(0, cuts[4] + 1), moves.slice(cuts[4] + 1, cuts[9] + 1), moves.slice(cuts[9] + 1)].map((list) => list.join(" "));
})();

export const SQUARE1_LESSONS: readonly Lesson[] = [
  {
    id: "sq1-meet",
    chapter: "expert-square1",
    size: N,
    title: { vi: "Khối Square-1", en: "The Square-1" },
    about: { vi: "Ba tầng và một nhát lật", en: "Three layers and one flip" },
    intro: {
      vi: "Square-1 trông như một khối lập phương, nhưng chỉ có ba kiểu xoay: xoay tầng trên, xoay tầng dưới, và lật nửa bên phải. Mỗi tầng có bốn mảnh góc to và bốn mảnh cạnh nhỏ. Mỗi nấc xoay là một phần mười hai vòng. Trên màn hình, số thứ nhất trong ngoặc là tầng trên, số thứ hai là tầng dưới, và dấu gạch chéo là nhát lật.",
      en: "The Square-1 looks like a cube, but it has only three kinds of turn: the top layer, the bottom layer, and a flip of the right half. Each layer has four big corner pieces and four small edge pieces. One step is a twelfth of a turn. On the screen, the first number in the brackets is the top layer, the second is the bottom layer, and the slash is the flip.",
    },
    steps: [
      follow("Xoay tầng trên một nấc theo chiều kim đồng hồ.", "Turn the top layer one step clockwise.", "T1"),
      follow("Xoay tầng trên một nấc ngược lại.", "Turn the top layer one step back.", "T-1"),
      follow("Xoay tầng dưới một nấc.", "Turn the bottom layer one step.", "B1"),
      follow("Xoay tầng dưới một nấc ngược lại.", "Turn the bottom layer one step back.", "B-1"),
      follow("Số 3 nghĩa là ba nấc, tức một phần tư vòng. Bấm nút tầng trên ba lần.", "A 3 means three steps, a quarter of a turn. Press the top button three times.", "T3"),
      follow("Trừ 3: ba nấc ngược lại.", "Minus 3: three steps back.", "T-3"),
      follow("Bây giờ tới nhát lật. Trước hết xoay tầng trên một nấc.", "Now for the flip. First turn the top layer one step.", "T1"),
      follow("Bấm dấu gạch chéo: nửa bên phải lật úp xuống, trên thành dưới.", "Press the slash: the right half turns over, top to bottom.", "/"),
      reach("Hãy gỡ lại: lật thêm một lần nữa, rồi xoay tầng trên về chỗ cũ.", "Undo it: flip once more, then turn the top layer back.", "solved", "/ T-1"),
    ],
  },
  {
    id: "sq1-shape",
    chapter: "expert-square1",
    size: N,
    title: { vi: "Khối biến dạng", en: "It Changes Shape" },
    about: { vi: "Đưa khối trở lại hình lập phương", en: "Bringing it back to a cube" },
    intro: {
      vi: "Nhát lật cắt khối theo một đường chéo. Nếu đường cắt đi qua giữa một mảnh góc thì không lật được: vạch trên mặt khối chuyển màu đỏ. Khi vạch màu xanh thì lật được. Vì mảnh góc to gấp đôi mảnh cạnh, sau khi lật các tầng không còn vuông nữa. Việc đầu tiên khi giải Square-1 luôn là đưa nó trở lại hình lập phương.",
      en: "The flip cuts the puzzle along a slanting line. When the cut would pass through the middle of a corner piece, the flip cannot be made: the line on top turns red. When the line is green, it can. Because a corner piece is twice as wide as an edge piece, the layers stop being square after a flip. The first job in solving a Square-1 is always to bring it back to a cube.",
    },
    steps: [
      reach("Chỉ một nhát lật mà khối đã méo. Lật lại là xong.", "A single flip, and the shape is gone. Flip it back.", "solved", "/", "/"),
      reach("Lần này: lật, xoay tầng trên ba nấc, rồi lật. Hãy đi ngược lại: lật, xoay tầng trên ba nấc ngược chiều, rồi lật.", "This time: a flip, the top three steps, and a flip. Go backwards: flip, the top three steps the other way, then flip.", "solved", "/ T-3 /", "/ T3 /"),
      reach("Bây giờ tầng trên đã bị xoay nửa vòng ở giữa hai nhát lật.", "Now the top was turned half way round between two flips.", "solved", "/ T6 /", "/ T6 /"),
      reach("Khó hơn một chút: gỡ từng bước theo thứ tự ngược lại.", "A little harder: undo it a step at a time, in the opposite order.", "solved", "/ T-2 / T-1", "T1 / T2 /"),
    ],
  },
  {
    id: "sq1-swaps",
    chapter: "expert-square1",
    size: N,
    title: { vi: "Đổi chỗ mà vẫn vuông", en: "Swapping While Staying Square" },
    about: { vi: "Tầng giữa, cạnh và góc", en: "The middle layer, edges and corners" },
    intro: {
      vi: "Khi khối đã vuông, ta sửa từng thứ bằng các công thức giữ nguyên hình lập phương. Một: tầng giữa bị lệch thì lật, xoay nửa vòng, làm ba lần. Hai: đổi chỗ cạnh giữa tầng trên và tầng dưới. Ba: đổi chỗ góc. Công thức nào ở đây làm hai lần cũng trở về như cũ.",
      en: "Once the puzzle is a cube, we mend one thing at a time with algorithms that keep it a cube. One: when the middle layer is out, flip and turn half way round, three times. Two: swap edges between the top and the bottom layer. Three: swap corners. Every algorithm here, done twice, brings everything back.",
    },
    steps: [
      follow("Tầng giữa đang lệch. Lật, xoay tầng trên nửa vòng; làm như vậy ba lần.", "The middle layer is out. Flip, turn the top half way round; do that three times.", SQ1_ALGS.middle, SQ1_ALGS.middle),
      follow("Hai cặp cạnh đang đổi chỗ giữa tầng trên và tầng dưới. Làm theo từng lượt đang sáng.", "Two pairs of edges have changed places between top and bottom. Follow each turn as it lights up.", SQ1_ALGS.edgesAcross, SQ1_ALGS.edgesAcross),
      reach("Bây giờ là các góc: hai góc ở tầng trên và hai góc ở tầng dưới đang đổi chỗ. Lật, trên ba nấc, lật, cả hai tầng ba nấc ngược lại, lật, dưới ba nấc, lật.", "Now the corners: two on top and two underneath have changed places. Flip, top three steps, flip, both layers three steps back, flip, bottom three steps, flip.", "solved", SQ1_ALGS.cornersBoth, SQ1_ALGS.cornersBoth),
    ],
  },
  {
    id: "sq1-parity",
    chapter: "expert-square1",
    size: N,
    title: { vi: "Lỗi parity của Square-1", en: "The Parity Case of the Square-1" },
    about: { vi: "Chỉ còn hai cạnh đổi chỗ cho nhau", en: "Just two edges swapped" },
    intro: {
      vi: "Đôi khi mọi thứ đã đúng, chỉ còn hai cạnh của tầng trên đổi chỗ cho nhau. Không công thức thường nào sửa được, vì chúng luôn đổi chỗ từng đôi một. Đây là lỗi parity của Square-1. Muốn sửa, ta phải phá hình lập phương, xoay, rồi dựng lại. Công thức rất dài: hãy đi thật chậm, từng đoạn một, và nhìn dấu ngoặc trên màn hình.",
      en: "Sometimes everything is right except that two edges of the top have changed places. No ordinary algorithm can mend that, because they always swap two pairs at a time. This is the parity case of the Square-1. To mend it we must break the cube shape, turn, and build it again. The algorithm is very long: go very slowly, a part at a time, and watch the brackets on the screen.",
    },
    steps: [
      follow("Đoạn một. Cạnh trước và cạnh sau của tầng trên đang đổi chỗ. Làm theo từng lượt đang sáng.", "Part one. The front and back edges of the top have changed places. Follow each turn as it lights up.", PARITY[0], SQ1_ALGS.parity),
      follow("Đoạn hai. Khối đang méo, đừng lo. Tiếp tục từng lượt một.", "Part two. The shape is gone, and that is all right. Go on, one turn at a time.", PARITY[1]),
      follow("Đoạn cuối. Xong đoạn này khối vuông trở lại và hai cạnh về đúng chỗ.", "The last part. After it the cube is back and both edges are home.", PARITY[2]),
    ],
  },
];
