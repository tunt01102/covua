/** Towards speed: pairs for the first two layers, then the last layer in two looks, twice. White is held underneath. */
import { ALGS, namedAlg } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, times } from "../model";

const alg = (id: string): string => namedAlg(id).alg;
/** The position an algorithm is the answer to. */
const before = (text: string): string => `x2 ${invert(text)}`;
const ANTISUNE = alg("oll-antisune");

export const ADVANCED: readonly Lesson[] = [
  {
    id: "f2l-pairs",
    chapter: "adv-f2l",
    size: 3,
    title: { vi: "Đưa cả cặp vào khe", en: "Inserting a Pair" },
    about: { vi: "Góc và cạnh đi cùng nhau", en: "Corner and edge travel together" },
    intro: {
      vi: "Người chơi nhanh không đưa góc rồi mới đưa cạnh. Họ ghép góc trắng với cạnh tầng giữa của nó thành một cặp ở tầng trên, rồi đưa cả cặp vào chỗ cùng lúc. Cách này gọi là F 2 L, nghĩa là hai tầng đầu tiên.",
      en: "Fast cubers do not place a corner and then its edge. They join a white corner and its middle-layer edge into a pair in the top layer, and put the pair in place in one go. This is called F 2 L, the first two layers.",
    },
    steps: [
      follow("Góc và cạnh đã dính thành một cặp ở tầng trên. Đưa cặp ra xa, mở khe bên phải, đưa cặp về, rồi đóng khe: trên sang trái, phải lên, trên sang phải, phải xuống.", "Corner and edge are already a pair in the top layer. Move the pair away, open the slot on the right, bring the pair back and close the slot: top left, right up, top right, right down.", alg("f2l-right"), before(alg("f2l-right"))),
      follow("Cặp này vào khe bên trái, soi gương lại: trên sang phải, trái lên, trên sang trái, trái xuống.", "This pair goes into the slot on the left, in mirror image: top right, left up, top left, left down.", alg("f2l-left"), before(alg("f2l-left"))),
      follow("Góc và cạnh đứng cách nhau. Mở khe, xoay tầng trên cho cạnh trượt vào bên góc, rồi đóng lại: phải lên, trên sang trái, phải xuống.", "Corner and edge stand apart. Open the slot, turn the top so that the edge slides in beside the corner, and close it: right up, top left, right down.", alg("f2l-split"), before(alg("f2l-split"))),
    ],
  },
  {
    id: "f2l-join",
    chapter: "adv-f2l",
    size: 3,
    title: { vi: "Ghép cặp rồi đưa vào", en: "Making the Pair First" },
    about: { vi: "Giấu một mảnh, đưa mảnh kia tới", en: "Hide one piece, bring the other to it" },
    intro: {
      vi: "Thường thì góc và cạnh chưa thành cặp. Hãy giấu một mảnh bằng cách mở khe, xoay tầng trên cho hai mảnh gặp nhau, rồi đưa cả cặp vào.",
      en: "Most of the time corner and edge are not a pair yet. Hide one piece by opening the slot, turn the top until the two meet, then insert the pair.",
    },
    steps: [
      follow("Làm theo cô. Ghép cặp: trên sang phải, phải lên, trên sang phải, phải xuống. Đưa vào: trên sang trái, phải lên, trên sang trái, phải xuống.", "Follow me. Make the pair: top right, right up, top right, right down. Insert it: top left, right up, top left, right down.", alg("f2l-join"), before(alg("f2l-join"))),
      reach("Cặp đã ghép sẵn nhưng nằm xa khe. Xoay tầng trên, rồi đưa nó vào bên phải.", "The pair is made but far from its slot. Turn the top, then insert it on the right.", "layer2", "U' R U' R'", before(`U2 ${alg("f2l-right")}`)),
      reach("Cặp này thuộc về khe ở mặt khác. Xoay cả khối sang trái, rồi đưa cặp vào bên trái.", "This pair belongs to a slot on another side. Turn the whole cube to the left, then insert the pair on the left.", "layer2", `y ${alg("f2l-left")}`, before(`y ${alg("f2l-left")}`)),
    ],
  },
  {
    id: "oll-edges",
    chapter: "adv-oll",
    size: 3,
    title: { vi: "Mặt vàng, lần nhìn thứ nhất", en: "The Yellow Side, First Look" },
    about: { vi: "Chữ thập vàng chỉ bằng một công thức", en: "The yellow cross with a single algorithm" },
    intro: {
      vi: "Người chơi nhanh làm mặt vàng trong hai lần nhìn. Lần một là chữ thập vàng. Bạn đã biết công thức cho đường thẳng. Với chữ L, thay vì làm hai lần, hãy xoay cả hai lớp phía trước cùng lúc: chỉ một lần là xong.",
      en: "Fast cubers do the yellow side in two looks. The first is the yellow cross. You know the algorithm for the line. For the L, instead of doing it twice, turn both front layers together: once is enough.",
    },
    steps: [
      follow("Đường thẳng nằm ngang: mặt trước theo chiều kim đồng hồ, bộ tứ thần kỳ, mặt trước ngược chiều.", "The line lying across: front clockwise, the magic four, front anticlockwise.", alg("oll-line"), before(alg("oll-line"))),
      follow("Chữ L ở phía sau bên trái: hai lớp trước theo chiều kim đồng hồ, bộ tứ thần kỳ, hai lớp trước ngược chiều.", "The L at the back left: both front layers clockwise, the magic four, both front layers anticlockwise.", alg("oll-l"), before(alg("oll-l"))),
      reach("Chấm vàng: làm công thức đường thẳng, rồi công thức chữ L ngay sau đó.", "The dot: do the algorithm for the line, and the one for the L straight after it.", "topCross", alg("oll-dot"), before(alg("oll-dot"))),
    ],
  },
  {
    id: "oll-sune",
    chapter: "adv-oll",
    size: 3,
    title: { vi: "Con cá và con cá ngược", en: "The Fish and the Other Fish" },
    about: { vi: "Hai trường hợp hay gặp nhất của mặt vàng", en: "The two commonest cases of the yellow side" },
    intro: {
      vi: "Lần nhìn thứ hai: đưa bốn góc vàng ngửa lên. Có bảy trường hợp. Hai trường hợp hay gặp nhất chỉ có một góc vàng ngửa lên, trông như con cá.",
      en: "The second look: make the four yellow corners face up. There are seven cases. In the two commonest only one yellow corner faces up, and the top looks like a fish.",
    },
    steps: [
      follow("Con cá: phải lên, trên sang trái, phải xuống, trên sang trái, phải lên, trên nửa vòng, phải xuống.", "The fish: right up, top left, right down, top left, right up, top half way round, right down.", ALGS.sune, before(ALGS.sune)),
      follow("Con cá ngược: phải lên, trên nửa vòng, phải xuống, trên sang phải, phải lên, trên sang phải, phải xuống.", "The other fish: right up, top half way round, right down, top right, right up, top right, right down.", ANTISUNE, before(ANTISUNE)),
      reach("Con cá đang quay sai hướng. Xoay tầng trên cho giống hình đầu tiên, rồi làm công thức.", "The fish is turned the wrong way. Turn the top until it looks like the first picture, then do the algorithm.", "topFace", `U ${ALGS.sune}`, before(`U ${ALGS.sune}`)),
    ],
  },
  {
    id: "oll-corners",
    chapter: "adv-oll",
    size: 3,
    title: { vi: "Năm trường hợp còn lại", en: "The Other Five Cases" },
    about: { vi: "Chữ H, chữ Pi, đèn pha, chữ T và cái nơ", en: "The H, the Pi, headlights, the T and the bowtie" },
    intro: {
      vi: "Năm trường hợp còn lại là chữ H, chữ Pi, đèn pha, chữ T và cái nơ. Mỗi trường hợp một công thức. Hãy học từng cái một, mỗi ngày một cái cũng được.",
      en: "The other five cases are the H, the Pi, headlights, the T and the bowtie. Each has its own algorithm. Learn them one at a time: one a day is fine.",
    },
    steps: [
      follow("Chữ H: không góc nào ngửa lên, màu vàng nhìn ra phía trước và phía sau. Làm theo từng lượt đang sáng.", "The H: no corner faces up, and the yellow looks to the front and to the back. Follow each turn as it lights up.", alg("oll-h"), before(alg("oll-h"))),
      follow("Chữ Pi: không góc nào ngửa lên, hai mảnh vàng cùng nhìn sang một bên.", "The Pi: no corner faces up, and two yellow pieces look out to the same side.", alg("oll-pi"), before(alg("oll-pi"))),
      follow("Đèn pha: hai góc đã ngửa lên, hai góc còn lại nhìn cùng một hướng như hai ngọn đèn.", "Headlights: two corners face up, and the other two look the same way, like a pair of lamps.", alg("oll-headlights"), before(alg("oll-headlights"))),
      follow("Chữ T: hai góc đã ngửa lên, hai góc còn lại nhìn về hai phía ngược nhau.", "The T: two corners face up, and the other two look opposite ways.", alg("oll-t"), before(alg("oll-t"))),
      follow("Cái nơ: hai góc ngửa lên nằm chéo nhau.", "The bowtie: the two corners that face up are diagonal to each other.", alg("oll-bowtie"), before(alg("oll-bowtie"))),
    ],
  },
  {
    id: "pll-corners",
    chapter: "adv-pll",
    size: 3,
    title: { vi: "Đổi chỗ các góc", en: "Moving the Corners" },
    about: { vi: "Hoán vị chữ T và chữ Y", en: "The T and Y permutations" },
    intro: {
      vi: "Mặt vàng đã kín. Giờ chỉ còn đổi chỗ các mảnh của tầng trên, cũng trong hai lần nhìn. Lần một là các góc. Nếu thấy một mặt bên có hai góc cùng màu, gọi là đèn pha, hãy đặt đèn pha bên trái và làm hoán vị chữ T. Nếu không mặt nào có đèn pha, làm hoán vị chữ Y.",
      en: "The yellow side is complete. All that is left is to move the pieces of the top layer around, again in two looks. The first is the corners. If one side shows two corners of the same colour, called headlights, put the headlights on the left and do the T permutation. If no side has headlights, do the Y permutation.",
    },
    steps: [
      follow("Hoán vị chữ T, với đèn pha ở bên trái. Công thức dài: hãy làm theo từng lượt đang sáng.", "The T permutation, with the headlights on the left. It is long: follow each turn as it lights up.", alg("pll-t"), before(alg("pll-t"))),
      follow("Hoán vị chữ Y: đổi chỗ hai góc chéo nhau.", "The Y permutation: it swaps two corners that are diagonal to each other.", alg("pll-y"), before(alg("pll-y"))),
    ],
  },
  {
    id: "pll-edges",
    chapter: "adv-pll",
    size: 3,
    title: { vi: "Đổi chỗ các cạnh", en: "Moving the Edges" },
    about: { vi: "Bốn công thức cuối cùng", en: "The last four algorithms" },
    intro: {
      vi: "Lần nhìn cuối: các cạnh. Nếu một mặt bên đã hoàn chỉnh, đặt nó ra phía sau và xoay vòng ba cạnh còn lại. Nếu không mặt nào hoàn chỉnh thì là chữ H hoặc chữ Z.",
      en: "The last look: the edges. If one side is already complete, hold it at the back and send the other three edges round. If no side is complete it is the H or the Z.",
    },
    steps: [
      follow("Ba cạnh xoay vòng ngược chiều kim đồng hồ. Mặt hoàn chỉnh ở phía sau.", "Three edges go round anticlockwise. The complete side is at the back.", alg("pll-ua"), before(alg("pll-ua"))),
      follow("Ba cạnh xoay vòng theo chiều kim đồng hồ.", "Three edges go round clockwise.", alg("pll-ub"), before(alg("pll-ub"))),
      follow("Chữ H: mỗi cạnh đổi chỗ với cạnh đối diện. Chữ M là lớp ở giữa, giữa mặt trái và mặt phải.", "The H: each edge swaps with the one opposite. M is the middle layer, between the left and right sides.", alg("pll-h"), before(alg("pll-h"))),
      follow("Chữ Z: mỗi cạnh đổi chỗ với cạnh bên cạnh nó.", "The Z: each edge swaps with a neighbour.", alg("pll-z"), before(alg("pll-z"))),
    ],
  },
  {
    id: "finger",
    chapter: "adv-pll",
    size: 3,
    title: { vi: "Luyện ngón tay", en: "Finger Tricks" },
    about: { vi: "Mượt trước, nhanh sau", en: "Smooth first, fast later" },
    intro: {
      vi: "Muốn nhanh, đừng xoay bằng cả bàn tay. Giữ khối bằng ngón cái và ngón giữa, dùng ngón trỏ phải gảy mặt trên sang trái, ngón trỏ trái gảy sang phải, và xoay cổ tay cho mặt phải. Luyện mỗi công thức thật chậm cho mượt, rồi mới tăng tốc.",
      en: "To be fast, do not turn with your whole hand. Hold the cube with thumb and middle finger, flick the top to the left with your right index finger and to the right with your left one, and turn your wrist for the right side. Practise every algorithm slowly until it is smooth, and only then speed up.",
    },
    steps: [
      follow("Bài tập một: bộ tứ thần kỳ sáu lần liền, không dừng. Trên khối thật, hãy thử làm trong năm giây.", "Drill one: the magic four six times without stopping. On a real cube, try to do it in five seconds.", times(ALGS.sexy, 6)),
      follow("Bài tập hai, cái búa tạ: phải xuống, mặt trước theo chiều kim đồng hồ, phải lên, mặt trước ngược chiều. Cũng sáu lần.", "Drill two, the sledgehammer: right down, front clockwise, right up, front anticlockwise. Six times as well.", times("R' F R F'", 6)),
      follow("Bài tập ba: con cá rồi con cá ngược. Khối sẽ trở về như cũ.", "Drill three: the fish, then the other fish. The cube comes back as it was.", `${ALGS.sune} ${ANTISUNE}`),
    ],
  },
];
