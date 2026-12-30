/** The 4x4 by reduction: centres, then edges, then a big 3x3 with two cases of its own. */
import { ALGS } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert } from "../model";

export const FOUR: readonly Lesson[] = [
  {
    id: "four-meet",
    chapter: "four-build",
    size: 4,
    title: { vi: "Khối 4x4", en: "The 4x4 Cube" },
    about: { vi: "Lớp trong và cách viết lượt xoay hai lớp", en: "Inner layers, and how turns of two layers are written" },
    intro: {
      vi: "Khối 4x4 có thêm các lớp bên trong. Mỗi mặt có bốn mảnh tâm, mỗi cạnh gồm hai mảnh. Cách giải: ghép sáu tâm, ghép mười hai cạnh đôi, rồi giải như khối 3x3. Chữ w sau chữ cái nghĩa là xoay hai lớp cùng lúc.",
      en: "The 4x4 has inner layers as well. Each side has four centre pieces, and each edge is made of two pieces. The way to solve it: build the six centres, pair up the twelve edges, then solve it like a 3x3. A w after a letter means two layers turn together.",
    },
    steps: [
      follow("R w: hai lớp bên phải cùng đi lên.", "R w: the two layers on the right go up together.", "Rw"),
      follow("R w có dấu phẩy: hai lớp bên phải cùng đi xuống.", "R w with the mark: the two layers on the right go down together.", "Rw'"),
      follow("U w: hai lớp trên cùng sang trái.", "U w: the two top layers go to the left.", "Uw"),
      follow("U w có dấu phẩy: hai lớp trên cùng sang phải.", "U w with the mark: the two top layers go to the right.", "Uw'"),
      follow("Số 2 đứng trước chữ cái nghĩa là chỉ xoay lớp thứ hai, lớp ngoài đứng yên. 2 R: lớp thứ hai bên phải đi lên.", "A 2 in front of a letter means the second layer alone turns, and the outer one stays. 2 R: the second layer on the right goes up.", "2R"),
      follow("2 R có dấu phẩy: lớp thứ hai bên phải đi xuống.", "2 R with the mark: the second layer on the right goes down.", "2R'"),
    ],
  },
  {
    id: "centres",
    chapter: "four-build",
    size: 4,
    title: { vi: "Ghép tâm", en: "Building the Centres" },
    about: { vi: "Hai mảnh thành thanh, hai thanh thành tâm", en: "Two pieces make a bar, two bars make a centre" },
    intro: {
      vi: "Mỗi tâm gồm bốn mảnh cùng màu. Ta ghép hai mảnh thành một thanh, rồi ghép hai thanh thành một tâm. Để di chuyển mảnh tâm, ta dùng các lượt xoay hai lớp.",
      en: "Each centre is four pieces of one colour. We join two pieces into a bar, then two bars into a centre. To move centre pieces we use turns of two layers.",
    },
    steps: [
      reach("Một lượt xoay hai lớp đã tách các tâm thành những thanh hai mảnh. Hãy ghép chúng lại.", "One turn of two layers has split the centres into bars of two pieces. Join them up again.", "centres", "Rw'", "Rw"),
      reach("Một mảnh trắng và một mảnh xanh lá đã đổi chỗ cho nhau. Đưa hai lớp bên phải lên, xoay mặt trên sang trái, rồi hạ hai lớp xuống.", "One white piece and one green piece have changed places. Lift the two right layers, turn the top to the left, then lower the two layers.", "centres", "Rw U Rw'", invert("Rw U Rw'")),
      reach("Một thanh trắng và một thanh xanh lá đã đổi chỗ. Đưa hai lớp phải lên, xoay mặt trên nửa vòng, rồi hạ xuống: hai thanh về đúng tâm của mình.", "A white bar and a green bar have changed places. Lift the two right layers, turn the top half way round, then lower them: both bars are back in their own centres.", "centres", "Rw U2 Rw'", "Rw U2 Rw'"),
    ],
  },
  {
    id: "centres-order",
    chapter: "four-build",
    size: 4,
    title: { vi: "Thứ tự màu của tâm", en: "The Order of the Centres" },
    about: { vi: "Trắng đối vàng, xanh lá đối xanh dương, đỏ đối cam", en: "White faces yellow, green faces blue, red faces orange" },
    intro: {
      vi: "Thứ tự màu rất quan trọng: trắng đối diện vàng, xanh lá đối diện xanh dương, đỏ đối diện cam. Khi mặt trắng ở trên và xanh lá ở trước thì đỏ ở bên phải. Ghép sai thứ tự thì về sau không giải được. Với các tâm cuối cùng, hãy luôn dùng cách đưa lên, xoay mặt trên nửa vòng, hạ xuống, để không phá các tâm đã xong.",
      en: "The order of the colours matters: white is opposite yellow, green opposite blue, red opposite orange. With white on top and green in front, red is on the right. Centres built in the wrong order cannot be solved later. For the last centres always lift, turn the top half way round and lower, so that the finished centres stay whole.",
    },
    steps: [
      reach("Lần này cần hai bước: trước hết ghép các mảnh lẻ thành thanh, rồi đổi chỗ hai thanh.", "This takes two steps: first join the single pieces into bars, then make the two bars change places.", "centres", "Rw U Rw' U Rw U2 Rw'", invert("Rw U Rw' U Rw U2 Rw'")),
      reach("Cũng cách đó với hai màu khác: thanh xanh lá ở mặt trên và thanh vàng ở mặt trước.", "The same idea with two other colours: a green bar on top and a yellow bar in front.", "centres", "Rw U2 Rw'", "x Rw U2 Rw'"),
    ],
  },
  {
    id: "pair",
    chapter: "four-build",
    size: 4,
    title: { vi: "Ghép cạnh đôi", en: "Pairing the Edges" },
    about: { vi: "Hai mảnh giống nhau gặp nhau ở phía trước", en: "Two matching pieces meet at the front" },
    intro: {
      vi: "Sáu tâm đã xong. Từ giờ, mỗi khi xoay lớp trong, ta phải xoay trả lại để giữ tâm. Mỗi cạnh có hai mảnh giống hệt nhau. Đưa một mảnh về bên trái mặt trước, mảnh kia về bên phải mặt trước, nằm lệch tầng nhau. Xoay hai lớp trên sang phải để chúng gặp nhau, cất cặp vừa ghép lên tầng trên, rồi xoay hai lớp trên trả lại.",
      en: "The six centres are done. From now on, every turn of an inner layer must be turned back, to keep the centres. Each edge has two pieces that look the same. Bring one to the left of the front and the other to the right of the front, on different levels. Turn the two top layers to the right so that they meet, store the new pair in the top layer, then turn the two top layers back.",
    },
    steps: [
      follow("Làm theo cô: hai lớp trên sang phải, phải lên, trên sang trái, phải xuống, rồi hai lớp trên sang trái.", "Follow me: two top layers to the right, right up, top left, right down, then two top layers to the left.", ALGS.pair, invert(ALGS.pair)),
      reach("Còn hai cặp nữa. Ghép cặp ở phía trước, xoay cả khối sang trái, rồi ghép cặp tiếp theo.", "Two more pairs to go. Pair the one at the front, turn the whole cube to the left, then pair the next.", "paired", `${ALGS.pair} y ${ALGS.pair}`, invert(`${ALGS.pair} y ${ALGS.pair}`)),
    ],
  },
  {
    id: "pair-last",
    chapter: "four-build",
    size: 4,
    title: { vi: "Hai cạnh cuối cùng", en: "The Last Two Edges" },
    about: { vi: "Ghép cả hai cùng lúc", en: "Pairing both at once" },
    intro: {
      vi: "Khi chỉ còn hai cạnh chưa ghép, không còn chỗ để cất cặp lên trên nữa. Lúc đó đưa cả hai về phía trước, bên trái và bên phải, rồi dùng công thức dài hơn một chút: nó ghép cả hai cùng lúc.",
      en: "When only two edges are left unpaired there is nowhere to store a pair any more. Bring both to the front, left and right, and use an algorithm that is a little longer: it pairs both at once.",
    },
    steps: [
      follow(
        "Làm theo cô: hai lớp trên sang phải, phải lên, trên sang trái, phải xuống. Rồi: mặt trước theo chiều kim đồng hồ, phải xuống, mặt trước ngược chiều, phải lên. Cuối cùng hai lớp trên sang trái.",
        "Follow me: two top layers to the right, right up, top left, right down. Then: front clockwise, right down, front anticlockwise, right up. Last of all, two top layers to the left.",
        ALGS.pairLast,
        invert(ALGS.pairLast),
      ),
    ],
  },
  {
    id: "as-three",
    chapter: "four-finish",
    size: 4,
    title: { vi: "Giải như khối 3x3", en: "Solving It like a 3x3" },
    about: { vi: "Chỉ xoay các mặt ngoài", en: "Outer sides only" },
    intro: {
      vi: "Tâm và cạnh đã ghép xong: khối 4x4 giờ giống hệt một khối 3x3 to. Từ đây chỉ xoay các mặt ngoài, đừng đụng tới lớp trong, và giải bằng đúng các bước của khối 3x3.",
      en: "Centres and edges are built: the 4x4 is now just a big 3x3. From here on turn the outer sides only, leave the inner layers alone, and solve it with the very steps of the 3x3.",
    },
    steps: [
      reach("Một góc trắng cần về chỗ. Xoay tầng trên rồi làm bộ tứ thần kỳ, như ở khối 3x3.", "A white corner has to go home. Turn the top, then do the magic four, just as on the 3x3.", "layer1", "U R U R' U'", `x2 ${invert(`U ${ALGS.sexy} y ${ALGS.edgeRight}`)}`),
      reach("Còn một cạnh của tầng giữa. Xoay cả khối sang trái, rồi dùng công thức đưa cạnh sang phải.", "One edge of the middle layer is left. Turn the whole cube to the left, then use the algorithm that sends an edge to the right.", "solved", `y ${ALGS.edgeRight}`),
    ],
  },
  {
    id: "parity-flip",
    chapter: "four-finish",
    size: 4,
    title: { vi: "Lỗi lật cạnh", en: "The Flipped Edge" },
    about: { vi: "Một trường hợp khối 3x3 không bao giờ có", en: "A case the 3x3 never shows" },
    intro: {
      vi: "Đôi khi ở bước chữ thập vàng, bạn thấy một hoặc ba cạnh vàng ngửa lên, thay vì không, hai hoặc bốn. Khối 3x3 không bao giờ như vậy! Đó là lỗi lật cạnh của khối 4x4. Có một công thức dài để lật riêng cạnh ở phía trước của mặt trên. Hãy làm chậm, từng đoạn một.",
      en: "Sometimes at the yellow cross you see one or three yellow edges facing up, instead of none, two or four. A 3x3 never does that! It is the flipped edge of the 4x4. There is a long algorithm that flips just the edge at the front of the top. Do it slowly, a part at a time.",
    },
    steps: [
      follow("Đoạn một. Làm theo từng lượt đang sáng trên màn hình, đừng vội.", "Part one. Follow each turn as it lights up on the screen, and take your time.", "2R2 B2 U2 2L U2", `x2 ${ALGS.flipParity}`),
      follow("Đoạn hai. Vẫn chậm rãi, từng lượt một.", "Part two. Still slowly, one turn at a time.", "2R' U2 2R U2 F2"),
      follow("Đoạn cuối. Xong đoạn này, cạnh sẽ được lật lại và mọi thứ khác về chỗ cũ.", "The last part. After it the edge is flipped back and everything else is where it was.", "2R F2 2L' B2 2R2"),
    ],
  },
  {
    id: "parity-swap",
    chapter: "four-finish",
    size: 4,
    title: { vi: "Lỗi đổi chỗ hai cạnh", en: "The Two Swapped Edges" },
    about: { vi: "Trường hợp riêng thứ hai của khối 4x4", en: "The second case of the 4x4's own" },
    intro: {
      vi: "Lỗi thứ hai xuất hiện ở gần cuối: mặt vàng đã kín, nhưng dù làm thế nào vẫn còn hai mảnh bị đổi chỗ cho nhau. Công thức này đổi chỗ cạnh trước và cạnh sau của mặt trên, và không đụng tới gì khác.",
      en: "The second case shows up near the end: the yellow side is complete, but whatever you do, two pieces stay swapped. This algorithm swaps the front and back edges of the top and touches nothing else.",
    },
    steps: [
      follow("Cạnh trước và cạnh sau của mặt trên đang đổi chỗ cho nhau. Làm theo từng lượt đang sáng trên màn hình.", "The front and back edges of the top have changed places. Follow each turn as it lights up on the screen.", "2R2 U2 2R2 Uw2 2R2 Uw2", `x2 ${invert(ALGS.swapParity)}`),
      follow("Cuối cùng xoay mặt trên nửa vòng. Khối 4x4 đã hoàn thành!", "Last of all, turn the top half way round. The 4x4 is solved!", "U2"),
    ],
  },
];
