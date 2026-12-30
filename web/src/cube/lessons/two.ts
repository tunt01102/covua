/** The 2x2: the white layer, then the yellow corners put in place and turned. White is held underneath. */
import { ALGS } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, times } from "../model";

const T = ALGS.twist;
const MIXED = "R U F2 U R' U R2 U F2 U R";

export const TWO: readonly Lesson[] = [
  {
    id: "two-meet",
    chapter: "two-layer",
    size: 2,
    title: { vi: "Khối 2x2", en: "The 2x2 Cube" },
    about: { vi: "Tám mảnh góc, không có tâm", en: "Eight corners and no centres" },
    intro: {
      vi: "Khối 2x2 chỉ có tám mảnh góc, không có tâm và không có cạnh. Các lượt xoay thì giống hệt khối lớn.",
      en: "The 2x2 cube has only eight corner pieces: no centres and no edges. Its turns are just those of the big cube.",
    },
    steps: [
      reach("Khối này chỉ lệch một lượt. Hãy đưa mặt phải về.", "This cube is one turn away. Bring the right side home.", "solved", "R", "R'"),
      reach("Khối này bị xoay hai lượt: phải lên, rồi trên sang trái. Hãy gỡ, lượt cuối trước.", "This one had two turns: right up, then top left. Undo them, last turn first.", "solved", "U' R'", "R U"),
      reach("Khối này đã bị xoay bộ tứ thần kỳ năm lần. Làm thêm một lần nữa là đủ sáu!", "This cube has had the magic four done to it five times. One more makes six!", "solved", ALGS.sexy, times(ALGS.sexy, 5)),
    ],
  },
  {
    id: "two-corner",
    chapter: "two-layer",
    size: 2,
    title: { vi: "Đưa góc trắng về chỗ", en: "Bringing a White Corner Home" },
    about: { vi: "Lặp lại bộ tứ cho đến khi góc về đúng", en: "Repeat the magic four until the corner is right" },
    intro: {
      vi: "Ta bắt đầu bằng tầng trắng, đặt ở dưới đáy. Đưa góc trắng lên tầng trên, ngay phía trên chỗ của nó ở góc phải phía trước, rồi làm bộ tứ thần kỳ cho đến khi nó về đúng chỗ, đúng chiều.",
      en: "We begin with the white layer, held at the bottom. Bring a white corner to the top layer, right above its place at the front right, then do the magic four until it is in its place the right way round.",
    },
    steps: [
      reach("Góc trắng đang ở tầng trên, ngay phía trên chỗ trống. Làm bộ tứ một lần.", "The white corner is in the top layer, right above the gap. Do the magic four once.", "layer1", ALGS.sexy, `x2 ${invert(ALGS.sexy)}`),
      reach("Lần này góc trắng quay hướng khác. Cứ làm bộ tứ, lặp lại cho đến khi góc về đúng chỗ.", "This time the white corner faces another way. Just do the magic four, again and again, until the corner is home.", "layer1", times(ALGS.sexy, 3), `x2 ${invert(times(ALGS.sexy, 3))}`),
      reach("Góc này cần nhiều lượt nhất: năm lần bộ tứ. Kiên trì nhé!", "This corner needs the most: the magic four, five times. Keep going!", "layer1", times(ALGS.sexy, 5), `x2 ${ALGS.sexy}`),
    ],
  },
  {
    id: "two-layer",
    chapter: "two-layer",
    size: 2,
    title: { vi: "Hoàn thành tầng trắng", en: "Finishing the White Layer" },
    about: { vi: "Đặt góc phía trên đúng chỗ trước khi làm bộ tứ", en: "Put the corner above its place before the magic four" },
    intro: {
      vi: "Mỗi góc trắng có hai màu bên cạnh. Trước khi làm bộ tứ, hãy xoay tầng trên để góc nằm phía trên đúng chỗ của nó. Nếu chỗ đó ở mặt khác, hãy xoay cả khối.",
      en: "Every white corner has two side colours. Before the magic four, turn the top layer until the corner is above its own place. If that place is on another side, turn the whole cube.",
    },
    steps: [
      reach("Góc trắng ở tầng trên nhưng chưa nằm trên chỗ trống. Xoay tầng trên để đưa nó về góc phải phía trước, rồi làm bộ tứ.", "The white corner is in the top layer, but not above the gap. Turn the top to bring it to the front right, then do the magic four.", "layer1", "U R U R' U'", `x2 ${invert("U R U R' U'")}`),
      reach("Góc này nằm đúng chỗ nhưng xoay sai chiều. Cứ làm bộ tứ: góc sẽ đi lên rồi trở về đúng chiều.", "This corner is in its place but twisted. Just do the magic four: the corner goes up and comes back the right way round.", "layer1", times(ALGS.sexy, 4), `x2 ${times(ALGS.sexy, 2)}`),
      reach("Còn hai góc trắng. Hãy làm từng góc một, và nhớ xoay cả khối để chỗ trống về góc phải phía trước.", "Two white corners to go. Do them one at a time, and remember to turn the whole cube so that the gap is at the front right.", "layer1", "R U R' U' R U R' U' R U R' U' R U R' U y' R U R' U'", "x2 U R U' R' y U2 R U R' U' R U R' U'"),
    ],
  },
  {
    id: "two-place",
    chapter: "two-top",
    size: 2,
    title: { vi: "Đặt góc vàng đúng chỗ", en: "Placing the Yellow Corners" },
    about: { vi: "Ba góc đổi chỗ, một góc đứng yên", en: "Three corners change places, one stays" },
    intro: {
      vi: "Tầng trắng đã xong. Bây giờ ta đặt bốn góc vàng vào đúng chỗ, chưa cần đúng chiều. Công thức mới giữ yên góc phải phía trước và đổi chỗ ba góc còn lại.",
      en: "The white layer is done. Now we put the four yellow corners in their places, not yet the right way round. The new algorithm keeps the front right corner where it is and moves the other three around.",
    },
    steps: [
      follow(
        "Hãy làm theo cô: trên sang trái, phải lên, trên sang phải, trái lên. Rồi: trên sang trái, phải xuống, trên sang phải, trái xuống.",
        "Follow me: top left, right up, top right, left up. Then: top left, right down, top right, left down.",
        ALGS.niklas,
        `x2 ${invert(ALGS.niklas)}`,
      ),
      reach(
        "Xoay tầng trên cho đến khi có một góc nằm đúng chỗ, tức là ba màu của nó trùng với ba mặt quanh nó. Đưa góc đó về phía trước bên phải, rồi làm công thức.",
        "Turn the top until one corner is in its place: its three colours are those of the three sides around it. Bring that corner to the front right, then do the algorithm.",
        "placed",
        "U2 R U' L' U R' U' L",
        `x2 ${invert(`U ${ALGS.niklas} ${T} U ${T} ${T} U'`)}`,
      ),
    ],
  },
  {
    id: "two-twist",
    chapter: "two-top",
    size: 2,
    title: { vi: "Xoay góc vàng", en: "Turning the Yellow Corners" },
    about: { vi: "Bước cuối: tầng dưới rối rồi tự lành", en: "The last step: the bottom breaks, then mends itself" },
    intro: {
      vi: "Bước cuối: xoay các góc vàng cho mặt vàng hướng lên. Công thức là phải xuống, dưới sang trái, phải lên, dưới sang phải, làm hai lần liền. Trong lúc làm, tầng dưới trông như bị phá hỏng. Đừng lo và đừng xoay cả khối: xong góc cuối cùng, mọi thứ tự trở về.",
      en: "The last step: turn the yellow corners so that yellow faces up. The algorithm is right down, bottom left, right up, bottom right, done twice in a row. While you do it the bottom layer looks ruined. Do not worry and do not turn the whole cube: after the last corner everything comes back by itself.",
    },
    steps: [
      follow("Góc phải phía trước của tầng trên đang xoay sai. Làm công thức hai lần liền: phải xuống, dưới sang trái, phải lên, dưới sang phải, rồi lặp lại.", "The front right corner of the top is twisted. Do the algorithm twice in a row: right down, bottom left, right up, bottom right, and again.", T, `x2 ${invert(`${T} U ${T} ${T} U'`)}`),
      follow("Góc đó đã ngửa mặt vàng lên, nhưng tầng dưới đang rối. Đừng sửa! Chỉ xoay tầng trên để đưa góc sai tiếp theo về phía trước bên phải.", "That corner now shows yellow on top, but the bottom is a mess. Do not mend it! Only turn the top, to bring the next twisted corner to the front right.", "U"),
      follow("Góc này xoay ngược hướng nên cần gấp đôi: làm công thức bốn lần.", "This corner is twisted the other way, so it needs double: do the algorithm four times.", `${T} ${T}`),
      follow("Tầng dưới đã tự lành lại. Xoay tầng trên về cho khớp là xong.", "The bottom has mended itself. Turn the top back into line and you are done.", "U'"),
      reach("Ba góc cùng sai. Làm công thức cho góc phía trước bên phải, xoay tầng trên đưa góc sai kế tiếp về đó, rồi làm tiếp, cho đến khi cả khối hoàn thành.", "Three corners are twisted. Do the algorithm for the front right corner, turn the top to bring the next twisted corner there, and carry on until the whole cube is done.", "solved", `${T} U ${T} U ${T} U2`, `x2 ${invert(`${T} U ${T} U ${T} U2`)}`),
    ],
  },
  {
    id: "two-solve",
    chapter: "two-top",
    size: 2,
    title: { vi: "Tự giải khối 2x2", en: "Solving the 2x2 Yourself" },
    about: { vi: "Ba bước, từ đầu đến cuối", en: "All three steps, start to finish" },
    intro: {
      vi: "Bạn đã biết đủ ba bước của khối 2x2: tầng trắng, đặt góc vàng, xoay góc vàng. Bây giờ hãy tự giải một khối đã bị xáo trộn. Nếu bí, cứ bấm gợi ý.",
      en: "You know all three steps of the 2x2: the white layer, placing the yellow corners, turning the yellow corners. Now solve a mixed cube yourself. If you are stuck, press the hint.",
    },
    steps: [
      reach("Bước một: làm xong tầng trắng. Đặt mặt trắng xuống dưới rồi đưa từng góc trắng về chỗ.", "Step one: finish the white layer. Hold white underneath and bring the white corners home one by one.", "layer1", "x' U' R U2 R' U' y2 R U R' y' R U R' y R U2 R' U'", MIXED),
      reach("Bước hai: đặt bốn góc vàng vào đúng chỗ.", "Step two: put the four yellow corners in their places.", "placed", "U y2 U R U' L' U R' U' L"),
      reach("Bước ba: xoay các góc vàng. Nhớ là tầng dưới sẽ rối một lúc rồi tự lành.", "Step three: turn the yellow corners. Remember that the bottom is a mess for a while and then mends itself.", "solved", `U ${T} ${T} U ${T} U ${T} ${T} U ${T}`),
    ],
  },
];
