/** First steps: the pieces, the letters, turning the whole cube, and the four moves everything is built on. */
import { ALGS } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { times } from "../model";

export const MEET: readonly Lesson[] = [
  {
    id: "pieces",
    chapter: "first",
    size: 3,
    title: { vi: "Tâm, cạnh và góc", en: "Centres, Edges and Corners" },
    about: { vi: "Làm quen với khối và lượt xoay đầu tiên", en: "Meet the cube and make your first turns" },
    intro: {
      vi: "Chào mừng bạn đến với khối Rubik! Khối có sáu mặt, mỗi mặt một màu. Mảnh ở giữa mỗi mặt gọi là tâm, mảnh có hai màu gọi là cạnh, mảnh có ba màu gọi là góc. Tâm không bao giờ đổi chỗ, nên tâm màu gì thì cả mặt đó phải về màu ấy.",
      en: "Welcome to the cube! It has six sides, each with its own colour. The piece in the middle of a side is a centre, a piece with two colours is an edge, and a piece with three colours is a corner. Centres never change places, so the colour of a centre is the colour its whole side must become.",
    },
    steps: [
      follow("Hãy xoay mặt trên một lần: đẩy hàng trên cùng sang trái. Bạn có thể bấm nút, hoặc kéo ngay trên khối.", "Turn the top side once: push the top row to the left. You can press the button, or drag on the cube itself.", "U"),
      follow("Tâm trắng vẫn nằm giữa mặt trên. Bây giờ đẩy mặt bên phải đi lên.", "The white centre is still in the middle of the top. Now push the right side upwards.", "R"),
      follow("Muốn gỡ thì đi ngược lại, bắt đầu từ lượt cuối. Kéo mặt phải đi xuống.", "To undo, go backwards, starting with the last turn. Pull the right side down.", "R'"),
      follow("Rồi đưa mặt trên sang phải. Khối lại lành lặn như cũ!", "Then push the top to the right. The cube is whole again!", "U'"),
    ],
  },
  {
    id: "letters",
    chapter: "first",
    size: 3,
    title: { vi: "Chữ R, U, F và dấu phẩy", en: "The Letters R, U, F and the Mark" },
    about: { vi: "Cách viết một lượt xoay", en: "How a turn is written down" },
    intro: {
      vi: "Người chơi Rubik viết mỗi lượt xoay bằng một chữ cái. Chữ R là mặt phải, chữ U là mặt trên, chữ F là mặt trước. Một chữ cái đứng riêng nghĩa là xoay mặt đó một phần tư vòng theo chiều kim đồng hồ, khi nhìn thẳng vào mặt ấy. Thêm dấu phẩy là xoay ngược lại.",
      en: "Cubers write each turn with a letter. R is the right side, U is the up side, F is the front. A letter on its own means a quarter turn clockwise, as you look straight at that side. A small mark after the letter means the other way.",
    },
    steps: [
      follow("Chữ R: mặt phải đi lên.", "R: the right side goes up.", "R"),
      follow("Chữ U: mặt trên sang trái.", "U: the top goes to the left.", "U"),
      follow("Chữ F: mặt trước xoay theo chiều kim đồng hồ.", "F: the front turns clockwise.", "F"),
      follow("Bây giờ gỡ ngược lại. F có dấu phẩy: mặt trước xoay ngược chiều kim đồng hồ.", "Now undo it all. F with the mark: the front turns anticlockwise.", "F'"),
      follow("U có dấu phẩy: mặt trên sang phải.", "U with the mark: the top goes to the right.", "U'"),
      follow("R có dấu phẩy: mặt phải đi xuống.", "R with the mark: the right side goes down.", "R'"),
    ],
  },
  {
    id: "more-letters",
    chapter: "first",
    size: 3,
    title: { vi: "Chữ L, D, B và số 2", en: "The Letters L, D, B and the 2" },
    about: { vi: "Ba mặt còn lại và lượt xoay nửa vòng", en: "The other three sides, and half turns" },
    intro: {
      vi: "Ba mặt còn lại cũng có chữ: L là mặt trái, D là mặt dưới, B là mặt sau. Số 2 đứng sau chữ cái nghĩa là xoay nửa vòng, tức là hai lần liền.",
      en: "The other three sides have letters too: L is the left, D is the down side, B is the back. A 2 after a letter means a half turn: twice in a row.",
    },
    steps: [
      follow("Chữ L: mặt trái đi xuống.", "L: the left side goes down.", "L"),
      follow("L có dấu phẩy: mặt trái đi lên.", "L with the mark: the left side goes up.", "L'"),
      follow("Chữ D: mặt dưới sang phải.", "D: the bottom goes to the right.", "D"),
      follow("D có dấu phẩy: mặt dưới sang trái.", "D with the mark: the bottom goes to the left.", "D'"),
      follow("U có số 2: xoay mặt trên nửa vòng.", "U with a 2: turn the top half way round.", "U2"),
      follow("Làm lại lần nữa, mặt trên trở về chỗ cũ.", "Do it once more and the top is back where it was.", "U2"),
      follow("Chữ B là mặt sau. Bạn không nhìn thấy nó, nhưng hàng trên cùng sẽ cho bạn biết nó vừa xoay.", "B is the back. You cannot see it, but the top row shows you that it turned.", "B"),
      follow("B có dấu phẩy: mặt sau xoay về chỗ cũ.", "B with the mark: the back turns home again.", "B'"),
    ],
  },
  {
    id: "spin",
    chapter: "first",
    size: 3,
    title: { vi: "Xoay cả khối", en: "Turning the Whole Cube" },
    about: { vi: "Nhìn mặt khác mà không xáo trộn gì", en: "Look at another side without mixing anything" },
    intro: {
      vi: "Đôi khi ta không xoay một mặt mà xoay cả khối để nhìn mặt khác. Các tâm cũng đi theo, nhưng khối không bị xáo trộn chút nào.",
      en: "Sometimes we do not turn one side but the whole cube, to look at another side. The centres go along too, but nothing gets mixed up.",
    },
    steps: [
      follow("Xoay cả khối sang trái, giống như xoay mặt trên nhưng cả khối cùng đi. Lượt này viết là chữ y.", "Turn the whole cube to the left, like a turn of the top that takes everything with it. This is written y.", "y"),
      follow("Xoay cả khối trở lại: y có dấu phẩy.", "Turn it back: y with the mark.", "y'"),
      follow("Lật úp cả khối: mặt trắng xuống dưới, mặt vàng lên trên. Lượt này viết là x 2.", "Turn the whole cube upside down: white goes to the bottom, yellow comes to the top. This is written x 2.", "x2"),
      follow("Lật thêm lần nữa để mặt trắng trở lên trên.", "Turn it over once more and white is on top again.", "x2"),
    ],
  },
  {
    id: "magic",
    chapter: "magic",
    size: 3,
    title: { vi: "Bộ tứ thần kỳ", en: "The Magic Four" },
    about: { vi: "Bốn lượt xoay làm nên gần hết cách giải", en: "Four turns that do most of the solving" },
    intro: {
      vi: "Đây là bốn lượt xoay nổi tiếng nhất, gọi là bộ tứ thần kỳ: phải lên, trên sang trái, phải xuống, trên sang phải. Gần như cả cách giải cho người mới đều dùng nó.",
      en: "These are the four most famous turns of all, the magic four: right up, top left, right down, top right. Nearly the whole beginner's method is made of them.",
    },
    steps: [
      follow("Hãy làm bộ tứ một lần: phải lên, trên sang trái, phải xuống, trên sang phải.", "Do the magic four once: right up, top left, right down, top right.", ALGS.sexy),
      follow("Khối trông rối rồi phải không? Điều kỳ diệu là làm bộ tứ đủ sáu lần thì khối lành lại. Bạn đã làm một lần, hãy làm thêm năm lần nữa.", "The cube looks mixed up now, doesn't it? Here is the magic: do the four six times and the cube is whole again. You have done it once. Do it five more times.", times(ALGS.sexy, 5)),
    ],
  },
  {
    id: "undo",
    chapter: "magic",
    size: 3,
    title: { vi: "Gỡ lại lượt đã xoay", en: "Undoing Turns" },
    about: { vi: "Đi ngược từ lượt cuối cùng", en: "Go backwards from the last turn" },
    intro: {
      vi: "Xoay nhầm thì đừng lo. Muốn gỡ, hãy đi ngược lại từng lượt, bắt đầu từ lượt cuối cùng.",
      en: "A wrong turn is nothing to worry about. To undo, go backwards one turn at a time, starting with the last one.",
    },
    steps: [
      reach("Khối này vừa bị xoay hai lượt: phải lên, rồi trên sang trái. Hãy gỡ, lượt cuối trước.", "This cube has just had two turns: right up, then top left. Undo them, last turn first.", "solved", "U' R'", "R U"),
      reach("Lần này là ba lượt: mặt trước theo chiều kim đồng hồ, phải lên, trên sang trái.", "This time there were three: front clockwise, right up, top left.", "solved", "U' R' F'", "F R U"),
      reach("Bây giờ là cả bộ tứ thần kỳ. Hãy gỡ ngược bốn lượt.", "Now it is the whole magic four. Undo all four turns.", "solved", "U R U' R'", ALGS.sexy),
    ],
  },
];
