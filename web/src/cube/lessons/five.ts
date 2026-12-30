/** The 5x5: centres of nine round a middle that never moves, edges of three, and the one case of its own. */
import { ALGS, wingParity } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, tokens } from "../model";

const WING = tokens(wingParity(2));
const part = (from: number, to: number): string => WING.slice(from, to).join(" ");
const WHOLE = `Rw U2 Rw' ${ALGS.pair} ${ALGS.edgeRight}`;

export const FIVE: readonly Lesson[] = [
  {
    id: "five-meet",
    chapter: "five-build",
    size: 5,
    title: { vi: "Khối 5x5", en: "The 5x5 Cube" },
    about: { vi: "Năm lớp, và lớp chính giữa", en: "Five layers, and the one in the very middle" },
    intro: {
      vi: "Khối 5x5 có năm lớp ở mỗi chiều. Mỗi mặt có chín mảnh tâm, và mảnh ở chính giữa không bao giờ đổi chỗ: nó cho ta biết mặt đó màu gì. Mỗi cạnh gồm ba mảnh: một mảnh giữa và hai mảnh cánh. Cách giải giống khối 4x4: ghép tâm, ghép cạnh, rồi giải như khối 3x3.",
      en: "The 5x5 has five layers each way. Each side has nine centre pieces, and the one in the very middle never changes place: it tells us the colour of that side. Each edge is three pieces: a middle one and two wings. It is solved like the 4x4: build the centres, build the edges, then solve it like a 3x3.",
    },
    steps: [
      follow("R w: hai lớp bên phải cùng đi lên.", "R w: the two layers on the right go up together.", "Rw"),
      follow("R w có dấu phẩy: hai lớp bên phải cùng đi xuống.", "R w with the mark: the two layers on the right go down together.", "Rw'"),
      follow("2 R: chỉ lớp thứ hai bên phải đi lên, lớp ngoài đứng yên.", "2 R: only the second layer on the right goes up, and the outer one stays.", "2R"),
      follow("2 R có dấu phẩy: lớp thứ hai bên phải đi xuống.", "2 R with the mark: the second layer on the right goes down.", "2R'"),
      follow("3 R: lớp thứ ba, tức lớp chính giữa, đi lên. Bốn lớp còn lại đứng yên.", "3 R: the third layer, the one in the very middle, goes up. The other four stay.", "3R"),
      follow("3 R có dấu phẩy: lớp chính giữa đi xuống.", "3 R with the mark: the middle layer goes down.", "3R'"),
      follow("U w: hai lớp trên cùng sang trái.", "U w: the two top layers go to the left.", "Uw"),
      follow("U w có dấu phẩy: hai lớp trên cùng sang phải.", "U w with the mark: the two top layers go to the right.", "Uw'"),
    ],
  },
  {
    id: "five-centres",
    chapter: "five-build",
    size: 5,
    title: { vi: "Ghép tâm chín mảnh", en: "Centres of Nine" },
    about: { vi: "Ba thanh ba mảnh quanh mảnh chính giữa", en: "Three bars of three round the middle piece" },
    intro: {
      vi: "Mỗi tâm có chín mảnh. Mảnh chính giữa đứng yên, nên ta biết ngay tâm nào thuộc mặt nào. Ta ghép các mảnh thành thanh ba mảnh, rồi đưa ba thanh về cùng một mặt. Vẫn là cách cũ: đưa lớp lên, xoay mặt trên, hạ lớp xuống.",
      en: "Each centre has nine pieces. The middle one stays where it is, so we know at once which centre belongs to which side. We join pieces into bars of three, then bring three bars to one side. It is the old way still: lift layers, turn the top, lower them.",
    },
    steps: [
      reach("Một lượt xoay hai lớp đã đẩy các thanh sang mặt khác. Hãy đưa chúng về.", "One turn of two layers has pushed bars on to other sides. Bring them back.", "centres", "Rw'", "Rw"),
      reach("Một thanh trắng đang nằm lạc ở mặt trước. Đưa hai lớp phải lên, xoay mặt trên sang trái, rồi hạ hai lớp xuống.", "A white bar has strayed to the front. Lift the two right layers, turn the top to the left, then lower the two layers.", "centres", "Rw U Rw'", invert("Rw U Rw'")),
      reach("Lần này chỉ lớp thứ hai bị lệch. Đưa lớp thứ hai bên phải lên, xoay mặt trên nửa vòng, rồi hạ xuống.", "This time only the second layer is out. Lift the second layer on the right, turn the top half way round, then lower it.", "centres", "2R U2 2R'", invert("2R U2 2R'")),
    ],
  },
  {
    id: "five-centres-middle",
    chapter: "five-build",
    size: 5,
    title: { vi: "Thanh ở giữa tâm", en: "The Bar through the Middle" },
    about: { vi: "Dùng lớp chính giữa, và giữ đúng thứ tự màu", en: "Using the middle layer, and keeping the colours in order" },
    intro: {
      vi: "Thanh đi qua mảnh chính giữa được xoay bằng lớp thứ ba. Nhớ rằng mảnh chính giữa không rời mặt của nó, nên ở khối 5x5 ta không thể ghép sai thứ tự màu như ở khối 4x4. Với các tâm cuối cùng, hãy luôn đưa lên, xoay mặt trên, rồi hạ xuống ngay, để không phá các tâm đã xong.",
      en: "The bar that runs through the middle piece is turned with the third layer. Remember that the middle piece never leaves its side, so on a 5x5 the colours cannot be built in the wrong order as they can on a 4x4. For the last centres always lift, turn the top and lower at once, so that the finished centres are not broken.",
    },
    steps: [
      reach("Thanh giữa của hai tâm đã đổi chỗ. Đưa lớp chính giữa lên, xoay mặt trên sang trái, rồi hạ lớp giữa xuống.", "The middle bars of two centres have changed places. Lift the middle layer, turn the top to the left, then lower the middle layer.", "centres", "3R U 3R'", invert("3R U 3R'")),
      reach("Cần hai bước: trước hết ghép các mảnh lẻ thành thanh, rồi đổi chỗ hai thanh.", "This takes two steps: first join the single pieces into bars, then make the two bars change places.", "centres", "Rw U Rw' U Rw U2 Rw'", invert("Rw U Rw' U Rw U2 Rw'")),
    ],
  },
  {
    id: "five-pair",
    chapter: "five-build",
    size: 5,
    title: { vi: "Ghép cạnh ba mảnh", en: "Edges of Three" },
    about: { vi: "Hai mảnh cánh tìm về mảnh giữa", en: "Two wings find their middle piece" },
    intro: {
      vi: "Chín tâm đã xong. Mỗi cạnh có ba mảnh: mảnh giữa và hai mảnh cánh cùng màu. Đưa mảnh cánh về bên trái mặt trước, đưa mảnh giữa cùng màu về bên phải mặt trước. Xoay hai lớp trên sang phải cho chúng gặp nhau, cất phần vừa ghép lên tầng trên, rồi xoay hai lớp trên trả lại để giữ tâm.",
      en: "The centres are done. Each edge has three pieces: a middle one and two wings of the same colours. Bring a wing to the left of the front and its middle piece to the right of the front. Turn the two top layers to the right so that they meet, store what you have joined in the top layer, then turn the two top layers back to keep the centres.",
    },
    steps: [
      follow("Làm theo cô: hai lớp trên sang phải, phải lên, trên sang trái, phải xuống, rồi hai lớp trên sang trái.", "Follow me: two top layers to the right, right up, top left, right down, then two top layers to the left.", ALGS.pair, invert(ALGS.pair)),
      reach("Còn hai cạnh nữa. Ghép cạnh ở phía trước, xoay cả khối sang trái, rồi ghép cạnh tiếp theo.", "Two more edges to go. Join the one at the front, turn the whole cube to the left, then join the next.", "paired", `${ALGS.pair} y ${ALGS.pair}`, invert(`${ALGS.pair} y ${ALGS.pair}`)),
    ],
  },
  {
    id: "five-pair-last",
    chapter: "five-build",
    size: 5,
    title: { vi: "Hai cạnh cuối của khối 5x5", en: "The Last Two Edges of the 5x5" },
    about: { vi: "Không còn chỗ cất, ghép cả hai cùng lúc", en: "Nowhere left to store one: join both at once" },
    intro: {
      vi: "Khi chỉ còn hai cạnh chưa xong, không còn cạnh nào để hy sinh nữa. Đưa cả hai về phía trước, bên trái và bên phải, rồi dùng công thức dài hơn một chút, giống hệt ở khối 4x4.",
      en: "When only two edges are unfinished there is no edge left to give up. Bring both to the front, left and right, and use the slightly longer algorithm, the very one of the 4x4.",
    },
    steps: [
      follow(
        "Làm theo cô: hai lớp trên sang phải, phải lên, trên sang trái, phải xuống. Rồi mặt trước theo chiều kim đồng hồ, phải xuống, mặt trước ngược chiều, phải lên. Cuối cùng hai lớp trên sang trái.",
        "Follow me: two top layers to the right, right up, top left, right down. Then front clockwise, right down, front anticlockwise, right up. Last of all, two top layers to the left.",
        ALGS.pairLast,
        invert(ALGS.pairLast),
      ),
      reach("Bây giờ bạn tự làm: hai cạnh cuối đang chờ ở phía trước.", "Now do it yourself: the last two edges are waiting at the front.", "paired", ALGS.pairLast, `y ${invert(ALGS.pairLast)}`),
    ],
  },
  {
    id: "five-parity",
    chapter: "five-finish",
    size: 5,
    title: { vi: "Lỗi parity của khối 5x5", en: "The Parity Case of the 5x5" },
    about: { vi: "Cạnh cuối cùng có hai mảnh cánh nằm ngược", en: "The last edge has both wings the wrong way round" },
    intro: {
      vi: "Đôi khi mười một cạnh đã xong, nhưng ở cạnh cuối cùng, mảnh giữa thì đúng mà hai mảnh cánh lại nằm ngược màu. Không có cạnh nào khác để đổi nữa. Đây gọi là lỗi parity. Khối 5x5 chỉ có một lỗi parity này thôi, vì mảnh giữa của cạnh và mảnh chính giữa của tâm giữ cho phần còn lại luôn đúng như khối 3x3. Công thức dài, nhưng chỉ dùng lớp thứ hai và các mặt ngoài. Hãy làm chậm, từng đoạn một.",
      en: "Sometimes eleven edges are done, but on the last one the middle piece is right while both wings show their colours the wrong way round. There is no other edge left to trade with. This is called parity. The 5x5 has only this one parity case, because the middle piece of each edge and the middle piece of each centre keep the rest as true as a 3x3. The algorithm is long, but it uses only the second layer and the outer sides. Do it slowly, a part at a time.",
    },
    steps: [
      follow("Đoạn một. Hai mảnh cánh của cạnh trước mặt trên đang nằm ngược. Làm theo từng lượt đang sáng.", "Part one. The two wings of the front edge of the top are the wrong way round. Follow each turn as it lights up.", part(0, 5), `x2 ${wingParity(2)}`),
      follow("Đoạn hai. Vẫn chậm rãi, từng lượt một.", "Part two. Still slowly, one turn at a time.", part(5, 10)),
      follow("Đoạn cuối. Xong đoạn này, hai mảnh cánh trở về đúng màu và mọi thứ khác ở nguyên chỗ cũ.", "The last part. After it both wings show the right colours and everything else is where it was.", part(10, 15)),
      reach("Lỗi parity lại xuất hiện, lần này mặt trắng ở trên. Hãy tự sửa bằng công thức vừa học.", "The parity case is back, this time with white on top. Mend it yourself with the algorithm you have just learnt.", "paired", wingParity(2), wingParity(2)),
    ],
  },
  {
    id: "five-as-three",
    chapter: "five-finish",
    size: 5,
    title: { vi: "Khối 5x5 như một khối 3x3", en: "The 5x5 as a 3x3" },
    about: { vi: "Từ đây chỉ xoay các mặt ngoài", en: "From here, outer sides only" },
    intro: {
      vi: "Tâm và cạnh đã ghép xong: mỗi tâm chín mảnh là một mảnh tâm to, mỗi cạnh ba mảnh là một mảnh cạnh to. Khối 5x5 giờ là một khối 3x3. Chỉ xoay các mặt ngoài, đừng đụng tới lớp trong. Tin vui: ở chặng này khối 5x5 không còn lỗi nào khác, không như khối 4x4.",
      en: "Centres and edges are built: each centre of nine is one big centre piece, each edge of three is one big edge piece. The 5x5 is now a 3x3. Turn the outer sides only and leave the inner layers alone. Good news: at this stage the 5x5 has no other case of its own, unlike the 4x4.",
    },
    steps: [
      reach("Một góc trắng cần về chỗ. Xoay tầng trên rồi làm bộ tứ thần kỳ, như ở khối 3x3.", "A white corner has to go home. Turn the top, then do the magic four, just as on the 3x3.", "layer1", "U R U R' U'", `x2 ${invert(`U ${ALGS.sexy} y ${ALGS.edgeRight}`)}`),
      reach("Còn một cạnh của tầng giữa. Xoay cả khối sang trái, rồi dùng công thức đưa cạnh sang phải.", "One edge of the middle layer is left. Turn the whole cube to the left, then use the algorithm that sends an edge to the right.", "solved", `y ${ALGS.edgeRight}`),
    ],
  },
  {
    id: "five-solve",
    chapter: "five-finish",
    size: 5,
    title: { vi: "Giải trọn một khối 5x5", en: "A Whole 5x5" },
    about: { vi: "Tâm, cạnh, rồi như khối 3x3", en: "Centres, edges, then as a 3x3" },
    intro: {
      vi: "Bây giờ ta đi trọn ba chặng trên cùng một khối: ghép nốt tâm, ghép nốt cạnh, rồi hoàn thành như khối 3x3. Khối thật sẽ dài hơn nhiều, nhưng thứ tự luôn là như vậy.",
      en: "Now we go through all three stages on one cube: finish the centres, finish the edges, then complete it like a 3x3. A real solve is much longer, but the order is always this.",
    },
    steps: [
      reach("Chặng một: hai thanh tâm đang đổi chỗ. Đưa hai lớp phải lên, xoay mặt trên nửa vòng, rồi hạ xuống.", "Stage one: two centre bars have changed places. Lift the two right layers, turn the top half way round, then lower them.", "centres", "Rw U2 Rw'", invert(WHOLE)),
      reach("Chặng hai: tâm đã xong. Ghép cạnh đang chờ ở phía trước.", "Stage two: the centres are done. Join the edge that is waiting at the front.", "paired", ALGS.pair),
      reach("Chặng ba: giờ nó là một khối 3x3. Đưa cạnh cuối cùng xuống tầng giữa, sang bên phải.", "Stage three: it is a 3x3 now. Send the last edge down into the middle layer, to the right.", "solved", ALGS.edgeRight),
    ],
  },
];
