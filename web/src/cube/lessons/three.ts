/** The 3x3 by layers: white cross (built on top), white corners, the middle edges, then the yellow side in four steps. */
import { ALGS } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, times } from "../model";

const T = ALGS.twist;
const MIXED = "L2 D2 U R2 F' B2 L' U2 D2 F R B' F' R' F2 L2 B' U B2 D R' D2";
/** How the teacher solves MIXED, stage by stage (worked out by the coach; lessons.test.ts checks each part). */
const PARTS = {
  cross: "D L2 B2 U L' F U' R",
  corners: "x2 U y2 R U R' U' y2 R U2 R' U' y' R U R' U' R U R' U' R U R' U y2 R U R' U' R U R' U' R U R' U'",
  edges: "U y U' L' U L U F U' F' R U' R' U' F' U F U y U R U' R' U' F' U F U y U R U' R' U' F' U F",
  topCross: "F R U R' U' F'",
  topEdges: "R U R' U R U2 R' y' R U R' U R U2 R'",
  place: "y2 U R U' L' U R' U' L U R U' L' U R' U' L",
  twist: `U ${T} U ${T} U2 ${T}`,
};

export const THREE: readonly Lesson[] = [
  {
    id: "cross",
    chapter: "three-white",
    size: 3,
    title: { vi: "Chữ thập trắng", en: "The White Cross" },
    about: { vi: "Bốn cạnh trắng, khớp màu với tâm bên", en: "Four white edges that match the side centres" },
    intro: {
      vi: "Bước đầu tiên của khối 3x3 là chữ thập trắng ở mặt trên: bốn cạnh trắng quanh tâm trắng. Mỗi cạnh trắng còn một màu nữa, và màu đó phải khớp với tâm của mặt bên.",
      en: "The first step of the 3x3 is the white cross on top: four white edges around the white centre. Each white edge has one more colour, and that colour must match the centre of the side it touches.",
    },
    steps: [
      reach("Cạnh trắng và xanh lá đang nằm ở tầng giữa, cạnh mặt trước. Xoay mặt trước để đưa nó lên trên.", "The white and green edge is in the middle layer, beside the front. Turn the front to bring it up.", "cross", "F", "F'"),
      reach("Cạnh này nằm ở dưới đáy, ngay dưới chỗ của nó. Xoay mặt trước nửa vòng.", "This edge is at the bottom, right under its place. Turn the front half way round.", "cross", "F2", "F2"),
      reach("Đủ bốn cánh trắng rồi, nhưng màu bên cạnh chưa khớp với tâm. Xoay mặt trên cho đến khi tất cả cùng khớp.", "All four white arms are there, but their side colours do not match the centres. Turn the top until they all match.", "cross", "U'", "U"),
      reach("Cạnh trắng và xanh lá ở đúng chỗ nhưng bị lật: màu xanh lá ngửa lên trên. Hãy đưa nó ra khỏi mặt trên, rồi đưa trở lại cho đúng chiều.", "The white and green edge is in its place but flipped: green faces up. Take it out of the top, then bring it back the right way round.", "cross", "U L U' F", "F U' R U"),
    ],
  },
  {
    id: "cross-full",
    chapter: "three-white",
    size: 3,
    title: { vi: "Tự dựng chữ thập", en: "Building the Cross Yourself" },
    about: { vi: "Từng cạnh một, không phá cạnh đã xong", en: "One edge at a time, without breaking the others" },
    intro: {
      vi: "Bây giờ hãy tự dựng cả chữ thập. Mẹo: làm từng cạnh một, và đừng phá cạnh đã xong. Nếu một cạnh đã xong nằm trên đường đi, hãy tạm xoay mặt trên cho nó tránh ra, rồi xoay trả lại.",
      en: "Now build the whole cross yourself. A tip: do one edge at a time, and do not break the ones that are done. If a finished edge is in the way, turn the top to move it aside for a moment, then turn it back.",
    },
    steps: [
      reach("Còn thiếu hai cạnh trắng. Một cạnh nằm ở mặt phải, một cạnh ở dưới đáy.", "Two white edges are missing. One is on the right side, the other at the bottom.", "cross", "R2 D' F2", "F2 D R2"),
      reach("Khối này rối hơn. Hãy tìm bốn cạnh trắng và đưa từng cạnh về.", "This cube is more mixed. Find the four white edges and bring them home one by one.", "cross", "R L2 D L' F L", "F R' D L2"),
    ],
  },
  {
    id: "corners",
    chapter: "three-white",
    size: 3,
    title: { vi: "Góc trắng", en: "The White Corners" },
    about: { vi: "Bộ tứ thần kỳ đưa góc về chỗ", en: "The magic four brings a corner home" },
    intro: {
      vi: "Chữ thập đã xong. Hãy lật úp khối để mặt trắng xuống dưới. Bây giờ ta đưa bốn góc trắng về, bằng chính bộ tứ thần kỳ: phải lên, trên sang trái, phải xuống, trên sang phải.",
      en: "The cross is done. Turn the cube over so that white is underneath. Now we bring the four white corners home with the magic four itself: right up, top left, right down, top right.",
    },
    steps: [
      reach("Góc trắng ở tầng trên, ngay phía trên chỗ của nó. Làm bộ tứ một lần.", "The white corner is in the top layer, right above its place. Do the magic four once.", "layer1", ALGS.sexy, `x2 ${invert(ALGS.sexy)}`),
      reach("Góc trắng ở tầng trên nhưng lệch chỗ. Nhìn hai màu bên cạnh của nó, xoay tầng trên để đưa nó về giữa hai tâm cùng màu, rồi làm bộ tứ.", "The white corner is in the top layer but in the wrong spot. Look at its two side colours, turn the top to bring it between the two centres of those colours, then do the magic four.", "layer1", "U R U R' U'", `x2 ${invert("U R U R' U'")}`),
      reach("Góc này đúng chỗ nhưng sai chiều. Cứ làm bộ tứ cho đến khi mặt trắng quay xuống dưới.", "This corner is in its place but twisted. Keep doing the magic four until its white faces down.", "layer1", times(ALGS.sexy, 4), `x2 ${times(ALGS.sexy, 2)}`),
    ],
  },
  {
    id: "corners-all",
    chapter: "three-white",
    size: 3,
    title: { vi: "Hoàn thành tầng một", en: "Finishing the First Layer" },
    about: { vi: "Lấy góc bị kẹt ra rồi đưa về", en: "Take out a stuck corner, then bring it home" },
    intro: {
      vi: "Nếu một góc trắng bị kẹt ở tầng dưới, sai chỗ, hãy xoay cả khối để nó về phía trước bên phải, làm bộ tứ một lần để đưa nó lên tầng trên, rồi giải như thường.",
      en: "If a white corner is stuck in the bottom layer, in the wrong place, turn the whole cube to bring it to the front right, do the magic four once to lift it into the top layer, then solve it as usual.",
    },
    steps: [
      reach("Hai góc trắng đang nằm sai. Hãy đưa từng góc về đúng chỗ để hoàn thành tầng một.", "Two white corners are wrong. Bring each of them home to finish the first layer.", "layer1", "U2 R U2 R' y' R U2 R' U'", "x2 R U R' U' y R U R' U'"),
    ],
  },
  {
    id: "edge-right",
    chapter: "three-middle",
    size: 3,
    title: { vi: "Cạnh tầng giữa: sang phải", en: "Middle Edges: to the Right" },
    about: { vi: "Chữ T ngược, rồi đưa cạnh xuống bên phải", en: "An upside-down T, then the edge goes down to the right" },
    intro: {
      vi: "Tầng giữa có bốn cạnh, không cạnh nào có màu vàng. Tìm một cạnh không có màu vàng ở tầng trên, xoay tầng trên cho màu mặt trước của nó khớp với tâm, thành hình chữ T ngược. Nếu màu còn lại của cạnh trùng với tâm bên phải, ta đưa nó sang phải.",
      en: "The middle layer has four edges, and none of them has yellow. Find an edge without yellow in the top layer and turn the top until its front colour matches the centre, making an upside-down T. If the other colour of the edge is that of the right centre, the edge goes to the right.",
    },
    steps: [
      follow(
        "Cạnh ở mặt trước đã khớp với tâm và cần sang phải. Làm theo cô: trên sang trái, phải lên, trên sang phải, phải xuống. Rồi: trên sang phải, mặt trước ngược chiều kim đồng hồ, trên sang trái, mặt trước theo chiều kim đồng hồ.",
        "The edge at the front matches its centre and has to go right. Follow me: top left, right up, top right, right down. Then: top right, front anticlockwise, top left, front clockwise.",
        ALGS.edgeRight,
        `x2 ${invert(ALGS.edgeRight)}`,
      ),
      reach("Cạnh cần đưa xuống đang ở tầng trên nhưng chưa khớp tâm. Xoay tầng trên cho thành chữ T ngược, rồi làm công thức sang phải.", "The edge that has to go down is in the top layer but does not match a centre yet. Turn the top to make the upside-down T, then do the algorithm to the right.", "layer2", "U' R U' R' U' F' U F", `x2 ${invert(`U2 ${ALGS.edgeRight}`)}`),
    ],
  },
  {
    id: "edge-left",
    chapter: "three-middle",
    size: 3,
    title: { vi: "Cạnh tầng giữa: sang trái", en: "Middle Edges: to the Left" },
    about: { vi: "Công thức soi gương cho tay trái", en: "The mirror image, for the left hand" },
    intro: {
      vi: "Nếu màu còn lại của cạnh trùng với tâm bên trái, ta dùng công thức soi gương: mọi thứ đổi sang tay trái.",
      en: "If the other colour of the edge is that of the left centre, we use the mirror image: everything changes to the left hand.",
    },
    steps: [
      follow(
        "Cạnh ở mặt trước cần sang trái. Làm theo cô: trên sang phải, trái lên, trên sang trái, trái xuống. Rồi: trên sang trái, mặt trước theo chiều kim đồng hồ, trên sang phải, mặt trước ngược chiều kim đồng hồ.",
        "The edge at the front has to go left. Follow me: top right, left up, top left, left down. Then: top left, front clockwise, top right, front anticlockwise.",
        ALGS.edgeLeft,
        `x2 ${invert(ALGS.edgeLeft)}`,
      ),
      reach("Hãy tự làm: xoay tầng trên cho thành chữ T ngược, rồi đưa cạnh sang trái.", "Now on your own: turn the top to make the upside-down T, then send the edge to the left.", "layer2", "U L' U L U F U' F'", `x2 ${invert(`U2 ${ALGS.edgeLeft}`)}`),
    ],
  },
  {
    id: "edge-stuck",
    chapter: "three-middle",
    size: 3,
    title: { vi: "Cạnh bị kẹt và cả tầng hai", en: "Stuck Edges and the Whole Second Layer" },
    about: { vi: "Đẩy cạnh kẹt lên trên rồi giải lại", en: "Push a stuck edge up, then solve it again" },
    intro: {
      vi: "Đôi khi một cạnh nằm ở tầng giữa nhưng sai chỗ hoặc bị lật. Hãy đưa một cạnh bất kỳ ở tầng trên vào chỗ đó: cạnh bị kẹt sẽ bật lên tầng trên, rồi giải nó như thường.",
      en: "Sometimes an edge is in the middle layer but in the wrong place, or flipped. Put any edge from the top layer into that place: the stuck edge pops up into the top layer, and then you solve it as usual.",
    },
    steps: [
      reach("Cạnh ở bên phải mặt trước nằm đúng chỗ nhưng bị lật. Làm công thức sang phải để đẩy nó lên, rồi đưa nó xuống lại cho đúng.", "The edge to the right of the front is in its place but flipped. Do the algorithm to the right to push it up, then bring it down again the right way round.", "layer2", "U R U' R' U' F' U F U' R U' R' U' F' U F", `x2 ${invert(`${ALGS.edgeRight} U2 ${ALGS.edgeRight}`)}`),
      reach("Bây giờ là cả bốn cạnh của tầng giữa. Hãy đưa từng cạnh về, xoay cả khối khi cần.", "Now all four edges of the middle layer. Bring them home one by one, turning the whole cube when you need to.", "layer2", PARTS.edges, `${MIXED} ${PARTS.cross} ${PARTS.corners}`),
    ],
  },
  {
    id: "yellow-cross",
    chapter: "three-yellow",
    size: 3,
    title: { vi: "Chữ thập vàng", en: "The Yellow Cross" },
    about: { vi: "Chấm, chữ L, đường thẳng, chữ thập", en: "Dot, L, line, cross" },
    intro: {
      vi: "Hai tầng đã xong, giờ đến mặt vàng. Trước hết là chữ thập vàng. Nhìn các cạnh vàng ở mặt trên: bạn sẽ thấy một chấm, một chữ L, một đường thẳng, hoặc đã có chữ thập. Công thức: mặt trước theo chiều kim đồng hồ, bộ tứ thần kỳ, rồi mặt trước ngược chiều.",
      en: "Two layers are done; now the yellow side. First the yellow cross. Look at the yellow edges on top: you will see a dot, an L, a line, or the cross itself. The algorithm: front clockwise, the magic four, then front anticlockwise.",
    },
    steps: [
      follow("Mặt trên đang có đường thẳng vàng nằm ngang. Làm theo cô: mặt trước theo chiều kim đồng hồ, phải lên, trên sang trái, phải xuống, trên sang phải, mặt trước ngược chiều.", "The top shows a yellow line lying across. Follow me: front clockwise, right up, top left, right down, top right, front anticlockwise.", ALGS.topCross, `x2 ${invert(ALGS.topCross)}`),
      reach("Đây là chữ L: hai cạnh vàng ở phía sau và bên trái. Giữ như vậy và làm công thức hai lần.", "This is the L: two yellow edges, at the back and on the left. Hold it like that and do the algorithm twice.", "topCross", "F R U R' U' R U R' U' F'", `x2 ${invert(times(ALGS.topCross, 2))}`),
      reach("Chữ L đang quay sai hướng. Xoay tầng trên để nó về phía sau bên trái trước đã.", "The L is turned the wrong way. First turn the top to bring it to the back left.", "topCross", "U2 F R U R' U' R U R' U' F'", `x2 ${invert(`${ALGS.topCross} U ${ALGS.topCross}`)}`),
      reach("Chỉ có một chấm vàng. Làm công thức một lần sẽ ra chữ L. Xoay tầng trên cho chữ L về phía sau bên trái, rồi làm tiếp hai lần.", "There is only a yellow dot. One algorithm makes an L. Turn the top to bring the L to the back left, then do the algorithm twice more.", "topCross", "F R U R' U' F' U2 F R U R' U' R U R' U' F'", `x2 ${invert(`${ALGS.topCross} U2 ${ALGS.topCross} ${ALGS.topCross}`)}`),
    ],
  },
  {
    id: "yellow-edges",
    chapter: "three-yellow",
    size: 3,
    title: { vi: "Khớp màu cạnh vàng", en: "Matching the Yellow Edges" },
    about: { vi: "Đổi chỗ các cạnh của chữ thập vàng", en: "Moving the edges of the yellow cross around" },
    intro: {
      vi: "Chữ thập vàng đã có, nhưng các cạnh vàng có thể chưa khớp màu với tâm bên. Xoay tầng trên để xem: luôn làm được ít nhất hai cạnh khớp. Công thức đổi chỗ các cạnh là: phải lên, trên sang trái, phải xuống, trên sang trái, phải lên, trên nửa vòng, phải xuống.",
      en: "The yellow cross is there, but its edges may not match the side centres yet. Turn the top and look: at least two can always be made to match. The algorithm that moves the edges around is: right up, top left, right down, top left, right up, top half way round, right down.",
    },
    steps: [
      follow("Làm theo cô: phải lên, trên sang trái, phải xuống, trên sang trái, phải lên, trên nửa vòng, phải xuống.", "Follow me: right up, top left, right down, top left, right up, top half way round, right down.", ALGS.sune, `x2 ${invert(ALGS.sune)}`),
      reach("Làm công thức, rồi xoay tầng trên cho bốn cạnh cùng khớp với tâm.", "Do the algorithm, then turn the top until all four edges match their centres.", "topEdges", `${ALGS.sune} U`, `x2 ${invert(`${ALGS.sune} U`)}`),
      reach("Hãy tự làm: xoay tầng trên xem cạnh nào khớp, xoay cả khối nếu cần, rồi làm công thức. Có khi phải làm hai lần.", "On your own: turn the top to see which edges match, turn the whole cube if you need to, then do the algorithm. Sometimes it takes two goes.", "topEdges", `${ALGS.sune} U'`, `x2 ${invert(`${ALGS.sune} y ${ALGS.sune} U ${ALGS.sune}`)}`),
    ],
  },
  {
    id: "corners-place",
    chapter: "three-yellow",
    size: 3,
    title: { vi: "Đặt góc vàng đúng chỗ", en: "Placing the Yellow Corners" },
    about: { vi: "Một góc đứng yên, ba góc đổi chỗ", en: "One corner stays, three change places" },
    intro: {
      vi: "Bốn cạnh vàng đã khớp. Giờ đưa bốn góc vàng về đúng chỗ, chưa cần đúng chiều. Tìm một góc đã nằm đúng chỗ, tức là ba màu của nó trùng với ba tâm quanh nó, rồi xoay cả khối để góc đó về phía trước bên phải. Công thức sẽ đổi chỗ ba góc còn lại.",
      en: "The four yellow edges match. Now bring the four yellow corners to their places, not yet the right way round. Find a corner that is already in its place, which means its three colours are those of the three centres around it, and turn the whole cube to bring that corner to the front right. The algorithm moves the other three around.",
    },
    steps: [
      follow("Làm theo cô: trên sang trái, phải lên, trên sang phải, trái lên. Rồi: trên sang trái, phải xuống, trên sang phải, trái xuống.", "Follow me: top left, right up, top right, left up. Then: top left, right down, top right, left down.", ALGS.niklas, `x2 ${invert(ALGS.niklas)}`),
      reach("Lần này ba góc phải đổi chỗ theo chiều ngược lại: làm công thức hai lần.", "This time the three corners have to go round the other way: do the algorithm twice.", "placed", times(ALGS.niklas, 2), `x2 ${invert(times(ALGS.niklas, 2))}`),
      reach("Góc đúng chỗ không nằm ở phía trước bên phải. Xoay cả khối để đưa nó về đó, rồi làm công thức.", "The corner that is in its place is not at the front right. Turn the whole cube to bring it there, then do the algorithm.", "placed", `y ${ALGS.niklas}`, `x2 ${invert(`y ${ALGS.niklas}`)}`),
    ],
  },
  {
    id: "corners-twist",
    chapter: "three-yellow",
    size: 3,
    title: { vi: "Xoay góc vàng", en: "Turning the Yellow Corners" },
    about: { vi: "Bước cuối cùng của khối 3x3", en: "The last step of the 3x3" },
    intro: {
      vi: "Bước cuối: xoay các góc vàng cho mặt vàng hướng lên. Công thức là phải xuống, dưới sang trái, phải lên, dưới sang phải, làm hai lần liền. Trong lúc làm, hai tầng dưới trông như bị phá hỏng. Đừng lo và đừng xoay cả khối: xong góc cuối cùng, mọi thứ tự trở về.",
      en: "The last step: turn the yellow corners so that yellow faces up. The algorithm is right down, bottom left, right up, bottom right, done twice in a row. While you do it the two lower layers look ruined. Do not worry and do not turn the whole cube: after the last corner everything comes back by itself.",
    },
    steps: [
      follow("Góc phải phía trước của tầng trên đang xoay sai. Làm công thức hai lần liền: phải xuống, dưới sang trái, phải lên, dưới sang phải, rồi lặp lại.", "The front right corner of the top is twisted. Do the algorithm twice in a row: right down, bottom left, right up, bottom right, and again.", T, `x2 ${invert(`${T} U ${T} ${T} U'`)}`),
      follow("Góc đó đã ngửa mặt vàng lên, nhưng bên dưới đang rối. Đừng sửa! Chỉ xoay tầng trên để đưa góc sai tiếp theo về phía trước bên phải.", "That corner now shows yellow on top, but underneath is a mess. Do not mend it! Only turn the top, to bring the next twisted corner to the front right.", "U"),
      follow("Góc này xoay ngược hướng nên cần gấp đôi: làm công thức bốn lần.", "This corner is twisted the other way, so it needs double: do the algorithm four times.", `${T} ${T}`),
      follow("Hai tầng dưới đã tự lành lại. Xoay tầng trên về cho khớp là xong cả khối!", "The two lower layers have mended themselves. Turn the top back into line and the whole cube is done!", "U'"),
      reach("Ba góc cùng sai. Làm công thức cho góc phía trước bên phải, xoay tầng trên đưa góc sai kế tiếp về đó, rồi làm tiếp, cho đến khi cả khối hoàn thành.", "Three corners are twisted. Do the algorithm for the front right corner, turn the top to bring the next twisted corner there, and carry on until the whole cube is done.", "solved", `${T} U ${T} U ${T} U2`, `x2 ${invert(`${T} U ${T} U ${T} U2`)}`),
    ],
  },
  {
    id: "three-solve",
    chapter: "three-yellow",
    size: 3,
    title: { vi: "Tự giải khối 3x3", en: "Solving the 3x3 Yourself" },
    about: { vi: "Bảy chặng, từ đầu đến cuối", en: "Seven stages, start to finish" },
    intro: {
      vi: "Bạn đã học đủ bảy chặng của khối 3x3. Bây giờ hãy tự giải một khối đã bị xáo trộn, từng chặng một. Nếu bí, cứ bấm gợi ý: cô sẽ chỉ vài lượt tiếp theo.",
      en: "You have learnt all seven stages of the 3x3. Now solve a mixed cube yourself, one stage at a time. If you are stuck, press the hint: I will show you the next few turns.",
    },
    steps: [
      reach("Chặng một: chữ thập trắng ở mặt trên, khớp màu với các tâm bên.", "Stage one: the white cross on top, matching the side centres.", "cross", PARTS.cross, MIXED),
      reach("Chặng hai: lật úp khối, rồi đưa bốn góc trắng về bằng bộ tứ thần kỳ.", "Stage two: turn the cube over, then bring the four white corners home with the magic four.", "layer1", PARTS.corners),
      reach("Chặng ba: bốn cạnh của tầng giữa.", "Stage three: the four edges of the middle layer.", "layer2", PARTS.edges),
      reach("Chặng bốn: chữ thập vàng.", "Stage four: the yellow cross.", "topCross", PARTS.topCross),
      reach("Chặng năm: khớp màu bốn cạnh vàng với tâm bên.", "Stage five: match the four yellow edges with the side centres.", "topEdges", PARTS.topEdges),
      reach("Chặng sáu: đặt bốn góc vàng vào đúng chỗ.", "Stage six: put the four yellow corners in their places.", "placed", PARTS.place),
      reach("Chặng cuối: xoay các góc vàng. Sắp xong rồi!", "The last stage: turn the yellow corners. Nearly there!", "solved", PARTS.twist),
    ],
  },
];
