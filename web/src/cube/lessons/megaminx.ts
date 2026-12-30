/**
 * The Megaminx: twelve sides of five, turned a fifth at a time. Its lower part is built as the first two layers of a
 * 3x3 are; these lessons teach its letters and the four algorithms of its last side. Each was measured on the model
 * (exotic/minx.ts, MINX_ALGS) and is trusted only for what was measured.
 */
import { MEGAMINX } from "../exotic/kit";
import { MINX_ALGS } from "../exotic/minx";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, times, tokens } from "../model";

const N = MEGAMINX;
const undo = (alg: string): string => invert(alg, N);
const MAGIC = "R U R' U'";
/** Takes the corner at the front right of the top down and up again: six times over, nothing has changed. */
const CORNER = "R' DR' R DR";
const part = (alg: string, from: number, to?: number): string => tokens(alg).slice(from, to).join(" ");

export const MEGAMINX_LESSONS: readonly Lesson[] = [
  {
    id: "minx-meet",
    chapter: "minx-start",
    size: N,
    title: { vi: "Khối Megaminx", en: "The Megaminx" },
    about: { vi: "Mười hai mặt, mỗi mặt năm cạnh", en: "Twelve sides, each with five edges" },
    intro: {
      vi: "Megaminx có mười hai mặt, mỗi mặt là một hình năm cạnh. Mỗi lượt xoay là một phần năm vòng, nên năm lượt mới hết một vòng. Trên mỗi mặt có ghi chữ cái của mặt đó: U ở trên, F ở trước, R bên phải, L bên trái. Chữ cái đi theo vị trí, không đi theo màu.",
      en: "The Megaminx has twelve sides, each a shape with five edges. One turn is a fifth of the way round, so it takes five turns to come back. Each side has its letter written on it: U on top, F in front, R on the right, L on the left. A letter belongs to a place, not to a colour.",
    },
    steps: [
      follow("U: mặt trên xoay một phần năm vòng sang trái.", "U: the top turns a fifth of the way round, to the left.", "U"),
      follow("U có dấu phẩy: mặt trên quay lại.", "U with the mark: the top turns back.", "U'"),
      follow("F: mặt trước xoay theo chiều kim đồng hồ.", "F: the front turns clockwise.", "F"),
      follow("F có dấu phẩy: mặt trước xoay ngược lại.", "F with the mark: the front turns the other way.", "F'"),
      follow("R: mặt phải xoay, phía trước đi lên.", "R: the right side turns, its front going up.", "R"),
      follow("R có dấu phẩy: mặt phải quay lại.", "R with the mark: the right side turns back.", "R'"),
      follow("L: mặt trái xoay, phía trước đi xuống.", "L: the left side turns, its front going down.", "L"),
      follow("L có dấu phẩy: mặt trái quay lại.", "L with the mark: the left side turns back.", "L'"),
    ],
  },
  {
    id: "minx-around",
    chapter: "minx-start",
    size: N,
    title: { vi: "Các mặt còn lại", en: "The Other Sides" },
    about: { vi: "Hai mặt phía sau, nửa dưới, và xoay cả khối", en: "The two at the back, the lower half, and turning the whole puzzle" },
    intro: {
      vi: "Quanh mặt trên có năm mặt: trước, phải, trái, và hai mặt phía sau tên là B R và B L. Nửa dưới cũng có năm mặt quanh mặt đáy, có nút riêng ở phần Nửa dưới. Chữ y xoay cả khối để một mặt khác ra phía trước. Số 2 sau chữ cái nghĩa là xoay hai phần năm vòng.",
      en: "Round the top there are five sides: front, right, left, and two at the back called B R and B L. The lower half has five sides round the bottom as well, with buttons of their own under Lower half. The letter y turns the whole puzzle so that another side comes to the front. A 2 after a letter means two fifths of the way round.",
    },
    steps: [
      follow("B R: mặt phía sau bên phải.", "B R: the side at the back on the right.", "BR"),
      follow("B R có dấu phẩy: quay lại.", "B R with the mark: back again.", "BR'"),
      follow("D R: mặt phía dưới bên phải, ở nửa dưới.", "D R: the lower side on the right, in the lower half.", "DR"),
      follow("D R có dấu phẩy: quay lại.", "D R with the mark: back again.", "DR'"),
      follow("y: xoay cả khối. Mặt phải ra phía trước.", "y: the whole puzzle turns. The right side comes to the front.", "y"),
      follow("y có dấu phẩy: xoay cả khối trở lại.", "y with the mark: the whole puzzle turns back.", "y'"),
      follow("R 2: mặt phải xoay hai phần năm vòng, tức là bấm R hai lần.", "R 2: the right side turns two fifths of the way round, which is R twice.", "R2"),
      reach("Bây giờ hãy gỡ lại: mặt phải cần quay về chỗ cũ.", "Now undo it: the right side has to go back where it was.", "solved", "R2'"),
    ],
  },
  {
    id: "minx-magic",
    chapter: "minx-start",
    size: N,
    title: { vi: "Bộ tứ thần kỳ trên Megaminx", en: "The Magic Four on a Megaminx" },
    about: { vi: "Nửa dưới giải như hai tầng đầu của khối 3x3", en: "The lower part is solved like the first two layers of a 3x3" },
    intro: {
      vi: "Tin vui: các công thức của khối 3x3 vẫn dùng được trên Megaminx. Ta bắt đầu từ mặt trắng, ghép ngôi sao trắng rồi các góc, sau đó đi dần xuống từng mặt, y như hai tầng đầu của khối 3x3, chỉ nhiều mặt hơn. Bộ tứ thần kỳ vẫn đưa góc vào chỗ, và làm sáu lần thì mọi thứ trở về như cũ.",
      en: "Good news: the algorithms of the 3x3 still work on a Megaminx. We begin with the white side, making a white star and then its corners, and go on down side by side, just like the first two layers of a 3x3, only with more sides. The magic four still puts corners in, and six times over it brings everything back.",
    },
    steps: [
      follow("Bộ tứ thần kỳ: phải lên, trên sang trái, phải xuống, trên sang phải.", "The magic four: right up, top left, right down, top right.", MAGIC),
      reach("Làm thêm năm lần nữa để khối trở về như cũ.", "Do it five more times to bring the puzzle back.", "solved", times(MAGIC, 5)),
      reach("Ba lượt đã xoay: mặt trước, mặt phải, rồi mặt trên. Hãy gỡ lại theo thứ tự ngược.", "Three turns have been made: the front, the right, then the top. Undo them in the opposite order.", "solved", "U' R' F'", "F R U"),
      follow("Một công thức mới cho góc: phải xuống, D R ngược chiều, phải lên, D R thuận chiều.", "A new one for corners: right down, D R anticlockwise, right up, D R clockwise.", CORNER, ""),
      reach("Công thức ấy cũng trở về như cũ sau sáu lần. Hãy làm thêm năm lần.", "That one comes back after six times too. Do it five more times.", "solved", times(CORNER, 5)),
    ],
  },
  {
    id: "minx-star",
    chapter: "minx-last",
    size: N,
    title: { vi: "Ngôi sao ở mặt cuối", en: "The Star on the Last Side" },
    about: { vi: "Công thức chữ thập của khối 3x3, giờ là ngôi sao", en: "The cross algorithm of the 3x3, now a star" },
    intro: {
      vi: "Khi mười một mặt dưới đã xong, ta lật khối để mặt cuối cùng lên trên. Việc đầu tiên là dựng ngôi sao: năm cạnh của mặt trên cùng ngửa đúng màu. Công thức chính là công thức chữ thập vàng của khối 3x3: mặt trước, bộ tứ thần kỳ, rồi mặt trước quay lại.",
      en: "When the eleven lower sides are done, we turn the puzzle so that the last side is on top. The first job is the star: the five edges of the top all showing its colour. The algorithm is the yellow cross of the 3x3: the front, the magic four, then the front back again.",
    },
    steps: [
      follow("Hai cạnh của ngôi sao đang lật. Làm theo cô: mặt trước, phải lên, trên sang trái, phải xuống, trên sang phải, mặt trước quay lại.", "Two edges of the star are flipped. Follow me: the front, right up, top left, right down, top right, the front back again.", MINX_ALGS.star, undo(MINX_ALGS.star)),
      reach("Bây giờ bạn tự làm, từ một hướng cầm khác.", "Now do it yourself, holding the puzzle another way.", "solved", MINX_ALGS.star, `y ${undo(MINX_ALGS.star)}`),
    ],
  },
  {
    id: "minx-edges",
    chapter: "minx-last",
    size: N,
    title: { vi: "Đổi chỗ ba cạnh của ngôi sao", en: "Moving Three Edges of the Star" },
    about: { vi: "Ba cạnh đi vòng, mọi thứ khác đứng yên", en: "Three edges go round and everything else stays" },
    intro: {
      vi: "Ngôi sao đã ngửa đúng màu, nhưng các cạnh có thể chưa khớp với mặt bên. Công thức này cho ba cạnh của mặt trên đổi chỗ vòng tròn, và không đụng tới gì khác. Nó dài, nên ta chia làm hai đoạn. Làm ba lần thì ba cạnh về chỗ cũ.",
      en: "The star shows the right colour, but its edges may not match the sides yet. This algorithm sends three edges of the top round in a ring and touches nothing else. It is long, so we take it in two parts. Three times over, the edges are back where they were.",
    },
    steps: [
      follow("Đoạn một. Làm theo từng lượt đang sáng.", "Part one. Follow each turn as it lights up.", part(MINX_ALGS.edges3, 0, 7), undo(MINX_ALGS.edges3)),
      follow("Đoạn hai. Xong đoạn này ba cạnh đã về đúng chỗ.", "Part two. After it the three edges are home.", part(MINX_ALGS.edges3, 7)),
      reach("Lần này ba cạnh lệch theo chiều ngược lại: cần làm công thức hai lần.", "This time the three edges are out the other way round: the algorithm is needed twice.", "solved", `${MINX_ALGS.edges3} ${MINX_ALGS.edges3}`, MINX_ALGS.edges3),
    ],
  },
  {
    id: "minx-corners",
    chapter: "minx-last",
    size: N,
    title: { vi: "Đặt góc và xoay góc", en: "Placing and Turning the Corners" },
    about: { vi: "Hai công thức cuối cùng của Megaminx", en: "The last two algorithms of the Megaminx" },
    intro: {
      vi: "Còn lại các góc của mặt trên. Trước hết đưa góc về đúng chỗ bằng một công thức đổi chỗ ba góc. Sau đó xoay các góc tại chỗ bằng công thức góc đã học: làm ngược hai lần, xoay mặt trên, làm xuôi hai lần, rồi xoay mặt trên trả lại. Giữa chừng phần dưới trông như bị phá, đừng lo: cuối công thức mọi thứ sẽ về chỗ.",
      en: "The corners of the top are left. First bring them to their places with an algorithm that moves three corners round. Then turn corners where they stand with the corner algorithm you know: twice backwards, turn the top, twice forwards, then turn the top back. Half way through, the lower part looks broken. Do not worry: at the end everything is home.",
    },
    steps: [
      follow("Ba góc đang lệch chỗ. Làm theo từng lượt đang sáng.", "Three corners are out of place. Follow each turn as it lights up.", MINX_ALGS.corners3, undo(MINX_ALGS.corners3)),
      follow("Hai góc bị xoay sai. Đoạn một: công thức góc làm ngược, hai lần.", "Two corners are twisted. Part one: the corner algorithm backwards, twice.", part(MINX_ALGS.twist, 0, 8), undo(MINX_ALGS.twist)),
      follow("Đoạn hai: xoay mặt trên, rồi công thức góc làm xuôi, hai lần.", "Part two: turn the top, then the corner algorithm forwards, twice.", part(MINX_ALGS.twist, 8, 17)),
      follow("Cuối cùng xoay mặt trên trả lại. Megaminx đã hoàn thành!", "Last of all, turn the top back. The Megaminx is solved!", part(MINX_ALGS.twist, 17)),
    ],
  },
];
