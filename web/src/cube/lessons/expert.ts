/** The expert's cubes: the 6x6 (an even cube, with every case of the 4x4 and more) and the 7x7 (the 5x5 again, one layer deeper). */
import { ALGS, parityAlgs, wingParity } from "../algs";
import { follow, reach, type Lesson } from "../lessonKit";
import { invert, times, tokens } from "../model";

/** Joining the halves of an edge that lie across the middle of a big cube: the three top layers carry them together. */
export const PAIR_DEEP = "3Uw' R U R' 3Uw";

const SIX = parityAlgs(6);
const FLIP = tokens(SIX.flip);
const SWAP = tokens(SIX.swap);
const flip = (from: number, to: number): string => FLIP.slice(from, to).join(" ");

const T = ALGS.twist;

/**
 * The Mirror cube: a 3x3 whose blocks differ in thickness, not colour. In these lessons "the thin layer" is the one a
 * 3x3 would call white, and "the thick layer" the yellow one; the lessons hold the puzzle thin layer down, as the 3x3
 * lessons hold white down.
 */
const MIRROR: readonly Lesson[] = [
  {
    id: "mirror-meet",
    chapter: "expert-mirror",
    size: 3,
    skin: "mirror",
    title: { vi: "Khối Gương", en: "The Mirror Cube" },
    about: { vi: "Không có màu: chỉ có dày và mỏng", en: "No colours: only thick and thin" },
    intro: {
      vi: "Khối Gương chỉ có một màu. Thay vào đó, mỗi mảnh có độ dày riêng: lớp trên mỏng, lớp dưới dày, lớp phải dày, lớp trái mỏng. Bên trong nó chính là một khối 3x3. Nhưng chỉ cần xoay một lượt là khối không còn vuông nữa: nó biến dạng. Giải xong nghĩa là đưa nó trở lại hình lập phương.",
      en: "The Mirror cube has only one colour. Instead, each piece has a thickness of its own: the top layer is thin, the bottom thick, the right thick, the left thin. Inside it is just a 3x3. But a single turn is enough for it to stop being a cube: it changes shape. To solve it is to bring it back to a cube.",
    },
    steps: [
      follow("Xoay mặt phải lên. Nhìn xem: khối đã méo đi.", "Turn the right side up. Look: the cube has lost its shape.", "R"),
      follow("Xoay mặt trên sang trái.", "Turn the top to the left.", "U"),
      follow("Mặt phải đi xuống.", "The right side goes down.", "R'"),
      follow("Mặt trên sang phải. Đó chính là bộ tứ thần kỳ.", "The top goes to the right. That was the magic four.", "U'"),
      reach("Bộ tứ thần kỳ làm sáu lần thì mọi thứ trở về như cũ. Bạn vừa làm một lần: hãy làm thêm năm lần nữa để khối vuông trở lại.", "Six magic fours bring everything back. You have just done one: do five more to make it a cube again.", "solved", times(ALGS.sexy, 5)),
    ],
  },
  {
    id: "mirror-layers",
    chapter: "expert-mirror",
    size: 3,
    skin: "mirror",
    title: { vi: "Đọc khối bằng độ dày", en: "Reading by Thickness" },
    about: { vi: "Lớp mỏng nhất thay cho màu trắng", en: "The thinnest layer stands in for white" },
    intro: {
      vi: "Ở khối 3x3 ta bắt đầu bằng mặt trắng. Ở khối Gương ta bắt đầu bằng lớp mỏng nhất. Một mảnh ở đúng chỗ khi nó nằm phẳng với các mảnh bên cạnh: không nhô ra, không thụt vào. Trong các bài này ta cầm khối sao cho lớp mỏng nhất nằm dưới. Mọi công thức của khối 3x3 vẫn dùng được y nguyên.",
      en: "On a 3x3 we begin with the white side. On a Mirror cube we begin with the thinnest layer. A piece is home when it lies level with its neighbours: it neither sticks out nor sinks in. In these lessons we hold the puzzle with the thinnest layer underneath. Every algorithm of the 3x3 still works just as it is.",
    },
    steps: [
      reach("Một góc của lớp mỏng đang nằm ở trên. Xoay tầng trên rồi làm bộ tứ thần kỳ để đưa nó xuống cho phẳng.", "A corner of the thin layer is up on top. Turn the top, then do the magic four to bring it down level.", "layer1", "U R U R' U'", `x2 ${invert(`U ${ALGS.sexy} y ${ALGS.edgeRight}`)}`),
      reach("Còn một cạnh của tầng giữa nhô ra. Xoay cả khối sang trái, rồi dùng công thức đưa cạnh sang phải.", "One edge of the middle layer still sticks out. Turn the whole cube to the left, then use the algorithm that sends an edge to the right.", "solved", `y ${ALGS.edgeRight}`),
    ],
  },
  {
    id: "mirror-top",
    chapter: "expert-mirror",
    size: 3,
    skin: "mirror",
    title: { vi: "Lớp dày cuối cùng", en: "The Thick Layer Last" },
    about: { vi: "Mặt trên phẳng lại, rồi cả khối vuông lại", en: "The top goes flat, then the whole cube is square" },
    intro: {
      vi: "Hai tầng dưới đã phẳng. Còn lớp dày nhất ở trên, thay cho mặt vàng. Một cạnh của nó lật sai thì mặt trên gồ lên. Ta làm đúng các bước của mặt vàng: dựng chữ thập, khớp cạnh, đặt góc, rồi xoay góc. Mỗi lần mặt trên phẳng hơn một chút.",
      en: "The two lower layers are level. The thickest layer is left on top, where yellow would be. When one of its edges is flipped, the top is bumpy. We take the very steps of the yellow side: make the cross, match the edges, place the corners, then turn the corners. The top gets a little flatter each time.",
    },
    steps: [
      reach("Hai cạnh của mặt trên đang lật. Dùng công thức chữ thập: mặt trước, bộ tứ thần kỳ, rồi mặt trước quay lại.", "Two edges of the top are flipped. Use the cross algorithm: the front, the magic four, then the front back again.", "topCross", ALGS.topCross, `x2 ${invert(ALGS.topCross)}`),
      reach("Ba cạnh của mặt trên cần đổi chỗ. Dùng công thức con cá.", "Three edges of the top have to change places. Use the fish algorithm.", "solved", ALGS.sune, `x2 ${invert(ALGS.sune)}`),
      reach("Chỉ còn các góc bị xoay sai. Xoay góc bên phải, xoay mặt trên sang trái, xoay góc hai lần, rồi xoay mặt trên trả lại.", "Only twisted corners are left. Turn the corner on the right, turn the top to the left, turn the corner twice, then turn the top back.", "solved", `${T} U ${T} ${T} U'`, `x2 ${invert(`${T} U ${T} ${T} U'`)}`),
    ],
  },
];

export const EXPERT_CUBES: readonly Lesson[] = [
  {
    id: "six-meet",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Khối 6x6", en: "The 6x6 Cube" },
    about: { vi: "Ba lớp mỗi bên, không có lớp giữa", en: "Three layers a side, and no middle layer" },
    intro: {
      vi: "Khối 6x6 có sáu lớp ở mỗi chiều, ba lớp mỗi bên, và không có lớp chính giữa. Mỗi tâm có mười sáu mảnh, mỗi cạnh có bốn mảnh. Vì không có mảnh nào đứng yên, ta phải tự nhớ thứ tự màu như ở khối 4x4. Ta cần thêm vài cách viết: số đứng trước chữ w là số lớp xoay cùng lúc, và hai số nối nhau là các lớp trong không kèm lớp ngoài.",
      en: "The 6x6 has six layers each way, three a side, and no layer in the very middle. Each centre has sixteen pieces and each edge has four. Since no piece stays still, we must remember the order of the colours ourselves, as on the 4x4. We need a few more ways of writing: a number before the w is how many layers turn together, and two numbers joined are inner layers without the outer one.",
    },
    steps: [
      follow("3 R w: ba lớp bên phải cùng đi lên.", "3 R w: the three layers on the right go up together.", "3Rw"),
      follow("3 R w có dấu phẩy: ba lớp bên phải cùng đi xuống.", "3 R w with the mark: the three layers on the right go down together.", "3Rw'"),
      follow("3 R: chỉ lớp thứ ba bên phải đi lên.", "3 R: only the third layer on the right goes up.", "3R"),
      follow("3 R có dấu phẩy: lớp thứ ba bên phải đi xuống.", "3 R with the mark: the third layer on the right goes down.", "3R'"),
      follow("2 đến 3 R: lớp thứ hai và thứ ba bên phải cùng đi lên, lớp ngoài đứng yên.", "2 to 3 R: the second and third layers on the right go up together, and the outer one stays.", "2-3R"),
      follow("2 đến 3 R có dấu phẩy: hai lớp trong ấy cùng đi xuống.", "2 to 3 R with the mark: those two inner layers go down together.", "2-3R'"),
      follow("3 U w: ba lớp trên cùng sang trái.", "3 U w: the three top layers go to the left.", "3Uw"),
      follow("3 U w có dấu phẩy: ba lớp trên cùng sang phải.", "3 U w with the mark: the three top layers go to the right.", "3Uw'"),
    ],
  },
  {
    id: "six-centres",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Tâm mười sáu mảnh", en: "Centres of Sixteen" },
    about: { vi: "Bốn thanh bốn mảnh, đúng thứ tự màu", en: "Four bars of four, in the right order of colours" },
    intro: {
      vi: "Mỗi tâm của khối 6x6 là bốn thanh, mỗi thanh bốn mảnh. Ta ghép từng thanh rồi đưa bốn thanh về một mặt. Nhớ thứ tự màu: trắng đối vàng, xanh lá đối xanh dương, đỏ đối cam; trắng ở trên, xanh lá ở trước thì đỏ ở bên phải. Lớp nào đưa lên thì hạ đúng lớp đó xuống.",
      en: "Each centre of the 6x6 is four bars of four pieces. We build one bar at a time and bring four bars to one side. Remember the order of the colours: white opposite yellow, green opposite blue, red opposite orange; with white on top and green in front, red is on the right. Whatever layers you lift, lower the same ones.",
    },
    steps: [
      reach("Một lượt xoay ba lớp đã đẩy nửa mỗi tâm sang mặt khác. Hãy đưa chúng về.", "One turn of three layers has pushed half of each centre on to another side. Bring them back.", "centres", "3Rw'", "3Rw"),
      reach("Một thanh ở lớp thứ ba đang lạc. Đưa lớp thứ ba bên phải lên, xoay mặt trên nửa vòng, rồi hạ xuống.", "A bar in the third layer has strayed. Lift the third layer on the right, turn the top half way round, then lower it.", "centres", "3R U2 3R'", invert("3R U2 3R'")),
      reach("Hai thanh sát nhau cùng lạc. Đưa lớp thứ hai và thứ ba lên cùng lúc, xoay mặt trên nửa vòng, rồi hạ cả hai xuống.", "Two bars side by side have strayed together. Lift the second and third layers at once, turn the top half way round, then lower them both.", "centres", "2-3R U2 2-3R'", invert("2-3R U2 2-3R'")),
      reach("Cần hai bước: ghép các mảnh lẻ thành thanh, rồi đưa thanh về đúng tâm.", "This takes two steps: join the single pieces into a bar, then bring the bar to its own centre.", "centres", "Rw U Rw' U Rw U2 Rw'", invert("Rw U Rw' U Rw U2 Rw'")),
    ],
  },
  {
    id: "six-edges",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Cạnh bốn mảnh", en: "Edges of Four" },
    about: { vi: "Ghép hai mảnh trong trước, rồi tới hai mảnh ngoài", en: "The two inner pieces first, then the two outer" },
    intro: {
      vi: "Mỗi cạnh của khối 6x6 có bốn mảnh: hai mảnh trong và hai mảnh ngoài. Ta ghép hai mảnh trong thành một đôi bằng cách xoay ba lớp trên, rồi ghép từng mảnh ngoài vào bằng cách xoay hai lớp trên. Lần nào cũng vậy: xoay các lớp trên sang phải cho các mảnh gặp nhau, cất lên tầng trên, rồi xoay trả lại.",
      en: "Each edge of the 6x6 has four pieces: two inner and two outer. We join the two inner pieces into a pair by turning the three top layers, then add each outer piece by turning the two top layers. It is the same each time: turn the top layers to the right so that the pieces meet, store them in the top layer, then turn back.",
    },
    steps: [
      follow("Làm theo cô, với ba lớp trên: ba lớp trên sang phải, phải lên, trên sang trái, phải xuống, rồi ba lớp trên sang trái.", "Follow me, with three top layers: three top layers to the right, right up, top left, right down, then three top layers to the left.", PAIR_DEEP, invert(PAIR_DEEP)),
      follow("Bây giờ với hai lớp trên, để ghép mảnh ngoài: hai lớp trên sang phải, phải lên, trên sang trái, phải xuống, hai lớp trên sang trái.", "Now with two top layers, to add an outer piece: two top layers to the right, right up, top left, right down, two top layers to the left.", ALGS.pair, invert(ALGS.pair)),
      reach("Còn hai cạnh. Cạnh ở phía trước cần ba lớp; xoay cả khối sang trái, cạnh tiếp theo cần hai lớp.", "Two edges to go. The one at the front needs three layers; turn the whole cube to the left, and the next needs two.", "paired", `${PAIR_DEEP} y ${ALGS.pair}`, invert(`${PAIR_DEEP} y ${ALGS.pair}`)),
    ],
  },
  {
    id: "six-wings",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Lỗi parity khi ghép cạnh", en: "Parity while Pairing" },
    about: { vi: "Cạnh cuối có một đôi mảnh nằm ngược", en: "The last edge has one pair of pieces the wrong way round" },
    intro: {
      vi: "Ở cạnh cuối cùng, có khi hai mảnh ngoài nằm ngược màu so với hai mảnh trong, hoặc hai mảnh trong nằm ngược so với hai mảnh ngoài. Đó là lỗi parity của từng đôi mảnh. Công thức vẫn là một, chỉ đổi lớp: dùng lớp thứ hai cho hai mảnh ngoài, lớp thứ ba cho hai mảnh trong.",
      en: "On the last edge, the two outer pieces may show their colours the wrong way round beside the inner two, or the inner two beside the outer. That is parity, one pair of pieces at a time. The algorithm is the same and only the layer changes: the second layer for the outer pieces, the third for the inner ones.",
    },
    steps: [
      reach("Hai mảnh ngoài của cạnh trước mặt trên nằm ngược. Dùng công thức parity với lớp thứ hai.", "The two outer pieces of the front edge of the top are the wrong way round. Use the parity algorithm with the second layer.", "paired", wingParity(2), wingParity(2)),
      reach("Lần này là hai mảnh trong. Cùng công thức ấy, nhưng với lớp thứ ba.", "This time it is the two inner pieces. The same algorithm, with the third layer.", "paired", wingParity(3), wingParity(3)),
    ],
  },
  {
    id: "six-parity-flip",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Lỗi lật cạnh của khối 6x6", en: "The Flipped Edge of the 6x6" },
    about: { vi: "Cả bốn mảnh của một cạnh cùng lật", en: "All four pieces of one edge flipped together" },
    intro: {
      vi: "Khối 6x6 là khối chẵn, nên khi đã thành khối 3x3 nó vẫn có hai lỗi như khối 4x4. Lỗi thứ nhất: ở bước chữ thập vàng có một hoặc ba cạnh ngửa lên. Ta lật cả cạnh bằng công thức của khối 4x4, nhưng thay lớp thứ hai bằng cả hai lớp trong: lớp thứ hai và thứ ba cùng lúc.",
      en: "The 6x6 is an even cube, so once it has become a 3x3 it still has the two cases of the 4x4. The first: at the yellow cross, one or three edges face up. We flip the whole edge with the 4x4's algorithm, but in place of the second layer we turn both inner layers: the second and third together.",
    },
    steps: [
      follow("Đoạn một. Cạnh trước của mặt trên đang lật. Làm theo từng lượt đang sáng, với hai lớp trong.", "Part one. The front edge of the top is flipped. Follow each turn as it lights up, with the two inner layers.", flip(0, 5), `x2 ${SIX.flip}`),
      follow("Đoạn hai. Vẫn hai lớp trong, từng lượt một.", "Part two. The two inner layers still, one turn at a time.", flip(5, 10)),
      follow("Đoạn cuối. Xong đoạn này cả bốn mảnh của cạnh được lật lại.", "The last part. After it all four pieces of the edge are flipped back.", flip(10, 15)),
    ],
  },
  {
    id: "six-parity-swap",
    chapter: "expert-six",
    size: 6,
    title: { vi: "Lỗi đổi chỗ hai cạnh của khối 6x6", en: "The Two Swapped Edges of the 6x6" },
    about: { vi: "Lỗi thứ hai của mọi khối chẵn", en: "The second case of every even cube" },
    intro: {
      vi: "Lỗi thứ hai xuất hiện ở gần cuối: mặt vàng đã kín mà vẫn còn hai cạnh đổi chỗ cho nhau. Công thức giống khối 4x4, với hai lớp trong thay cho lớp thứ hai, và ba lớp trên thay cho hai lớp trên.",
      en: "The second case shows up near the end: the yellow side is complete and two edges are still swapped. The algorithm is the 4x4's, with the two inner layers in place of the second layer and the three top layers in place of the two.",
    },
    steps: [
      follow("Cạnh trước và cạnh sau của mặt trên đang đổi chỗ. Làm theo từng lượt đang sáng.", "The front and back edges of the top have changed places. Follow each turn as it lights up.", SWAP.slice(0, 6).join(" "), `x2 ${invert(SIX.swap)}`),
      follow("Cuối cùng xoay mặt trên nửa vòng. Khối 6x6 đã hoàn thành!", "Last of all, turn the top half way round. The 6x6 is solved!", SWAP.slice(6).join(" ")),
    ],
  },
  {
    id: "seven-meet",
    chapter: "expert-seven",
    size: 7,
    title: { vi: "Khối 7x7", en: "The 7x7 Cube" },
    about: { vi: "Bảy lớp, lớp thứ tư ở chính giữa", en: "Seven layers, the fourth in the very middle" },
    intro: {
      vi: "Khối 7x7 có bảy lớp. Lớp thứ tư nằm chính giữa, nên mảnh giữa của mỗi tâm lại đứng yên như ở khối 5x5. Mỗi tâm có hai mươi lăm mảnh, mỗi cạnh có năm mảnh. Không có gì mới về cách làm, chỉ nhiều mảnh hơn: hãy kiên nhẫn.",
      en: "The 7x7 has seven layers. The fourth is in the very middle, so the middle piece of each centre stays still again, as on the 5x5. Each centre has twenty-five pieces and each edge has five. Nothing in the way of doing it is new, there are only more pieces: be patient.",
    },
    steps: [
      follow("4 R: lớp thứ tư, lớp chính giữa, đi lên.", "4 R: the fourth layer, the one in the very middle, goes up.", "4R"),
      follow("4 R có dấu phẩy: lớp chính giữa đi xuống.", "4 R with the mark: the middle layer goes down.", "4R'"),
      follow("3 R w: ba lớp bên phải cùng đi lên.", "3 R w: the three layers on the right go up together.", "3Rw"),
      follow("3 R w có dấu phẩy: ba lớp bên phải cùng đi xuống.", "3 R w with the mark: the three layers on the right go down together.", "3Rw'"),
      follow("3 R: chỉ lớp thứ ba bên phải đi lên.", "3 R: only the third layer on the right goes up.", "3R"),
      follow("3 R có dấu phẩy: lớp thứ ba bên phải đi xuống.", "3 R with the mark: the third layer on the right goes down.", "3R'"),
    ],
  },
  {
    id: "seven-centres",
    chapter: "expert-seven",
    size: 7,
    title: { vi: "Tâm hai mươi lăm mảnh", en: "Centres of Twenty-Five" },
    about: { vi: "Năm thanh năm mảnh quanh mảnh chính giữa", en: "Five bars of five round the middle piece" },
    intro: {
      vi: "Mỗi tâm của khối 7x7 là năm thanh, mỗi thanh năm mảnh. Mảnh chính giữa cho biết màu của mặt. Ghép từng thanh ở một mặt khác rồi đưa về, lớp nào đưa lên thì hạ đúng lớp đó xuống. Làm hai tâm đối nhau trước, bốn tâm còn lại sau.",
      en: "Each centre of the 7x7 is five bars of five pieces. The middle piece tells the colour of the side. Build each bar on another side and bring it home, lowering the very layers you lifted. Do two opposite centres first and the other four after.",
    },
    steps: [
      reach("Thanh giữa của hai tâm đã đổi chỗ. Đưa lớp chính giữa lên, xoay mặt trên sang trái, rồi hạ xuống.", "The middle bars of two centres have changed places. Lift the middle layer, turn the top to the left, then lower it.", "centres", "4R U 4R'", invert("4R U 4R'")),
      reach("Một thanh ở lớp thứ ba đang lạc. Đưa lớp thứ ba lên, xoay mặt trên nửa vòng, rồi hạ xuống.", "A bar in the third layer has strayed. Lift the third layer, turn the top half way round, then lower it.", "centres", "3R U2 3R'", invert("3R U2 3R'")),
      reach("Ba thanh cùng lạc một lúc. Đưa ba lớp bên phải lên, xoay mặt trên nửa vòng, rồi hạ cả ba xuống.", "Three bars have strayed at once. Lift the three right layers, turn the top half way round, then lower all three.", "centres", "3Rw U2 3Rw'", invert("3Rw U2 3Rw'")),
    ],
  },
  {
    id: "seven-edges",
    chapter: "expert-seven",
    size: 7,
    title: { vi: "Cạnh năm mảnh", en: "Edges of Five" },
    about: { vi: "Từ mảnh giữa ra ngoài, từng đôi mảnh cánh", en: "From the middle piece outwards, one pair of wings at a time" },
    intro: {
      vi: "Mỗi cạnh của khối 7x7 có năm mảnh: mảnh giữa, hai mảnh cánh trong và hai mảnh cánh ngoài. Ghép mảnh cánh trong vào mảnh giữa bằng ba lớp trên, rồi ghép mảnh cánh ngoài bằng hai lớp trên. Hai cạnh cuối cùng dùng công thức dài, như ở khối 5x5.",
      en: "Each edge of the 7x7 has five pieces: a middle one, two inner wings and two outer wings. Join an inner wing to the middle piece with three top layers, then an outer wing with two top layers. The last two edges take the long algorithm, as on the 5x5.",
    },
    steps: [
      follow("Mảnh cánh trong: ba lớp trên sang phải, phải lên, trên sang trái, phải xuống, ba lớp trên sang trái.", "An inner wing: three top layers to the right, right up, top left, right down, three top layers to the left.", PAIR_DEEP, invert(PAIR_DEEP)),
      reach("Bây giờ là mảnh cánh ngoài. Cũng các lượt ấy, nhưng với hai lớp trên.", "Now an outer wing. The same turns, with two top layers.", "paired", ALGS.pair, invert(ALGS.pair)),
      reach("Hai cạnh cuối đang chờ ở phía trước: dùng công thức dài với hai lớp trên.", "The last two edges are waiting at the front: use the long algorithm with two top layers.", "paired", ALGS.pairLast, invert(ALGS.pairLast)),
    ],
  },
  {
    id: "seven-parity",
    chapter: "expert-seven",
    size: 7,
    title: { vi: "Hai lỗi parity của khối 7x7", en: "The Two Parity Cases of the 7x7" },
    about: { vi: "Một lỗi cho mỗi đôi mảnh cánh", en: "One for each pair of wings" },
    intro: {
      vi: "Khối 7x7 là khối lẻ như khối 5x5, nên chỉ có lỗi parity ở cạnh cuối cùng. Nhưng nó có hai đôi mảnh cánh, nên có hai lỗi: đôi ngoài nằm ngược thì sửa bằng lớp thứ hai, đôi trong nằm ngược thì sửa bằng lớp thứ ba. Có khi cả hai cùng bị, lúc đó làm lần lượt từng công thức.",
      en: "The 7x7 is an odd cube like the 5x5, so its only parity is on the last edge. But it has two pairs of wings, and so two cases: the outer pair the wrong way round is mended with the second layer, the inner pair with the third. Sometimes both are wrong, and then you do one algorithm after the other.",
    },
    steps: [
      reach("Đôi mảnh cánh ngoài của cạnh trước mặt trên nằm ngược. Dùng công thức parity với lớp thứ hai.", "The outer pair of wings of the front edge of the top is the wrong way round. Use the parity algorithm with the second layer.", "paired", wingParity(2), wingParity(2)),
      reach("Lần này là đôi mảnh cánh trong: dùng lớp thứ ba.", "This time it is the inner pair: use the third layer.", "paired", wingParity(3), wingParity(3)),
      reach("Cả hai đôi cùng nằm ngược. Sửa đôi ngoài trước, rồi tới đôi trong.", "Both pairs are the wrong way round. Mend the outer pair first, then the inner.", "paired", `${wingParity(2)} ${wingParity(3)}`, `${wingParity(3)} ${wingParity(2)}`),
    ],
  },
  {
    id: "seven-as-three",
    chapter: "expert-seven",
    size: 7,
    title: { vi: "Khối 7x7 như một khối 3x3", en: "The 7x7 as a 3x3" },
    about: { vi: "Chặng cuối, chỉ xoay các mặt ngoài", en: "The last stage, outer sides only" },
    intro: {
      vi: "Sáu tâm và mười hai cạnh đã ghép xong. Khối 7x7 giờ là một khối 3x3 rất to. Chỉ xoay các mặt ngoài và giải bằng đúng các bước của khối 3x3. Bạn đã tới đỉnh của Trường Rubik rồi đấy!",
      en: "Six centres and twelve edges are built. The 7x7 is now a very big 3x3. Turn the outer sides only and solve it with the very steps of the 3x3. You have reached the top of the Cube School!",
    },
    steps: [
      reach("Một góc trắng cần về chỗ. Xoay tầng trên rồi làm bộ tứ thần kỳ.", "A white corner has to go home. Turn the top, then do the magic four.", "layer1", "U R U R' U'", `x2 ${invert(`U ${ALGS.sexy} y ${ALGS.edgeRight}`)}`),
      reach("Còn một cạnh của tầng giữa. Xoay cả khối sang trái, rồi đưa cạnh sang phải.", "One edge of the middle layer is left. Turn the whole cube to the left, then send the edge to the right.", "solved", `y ${ALGS.edgeRight}`),
    ],
  },
];

export const EXPERT: readonly Lesson[] = [...EXPERT_CUBES, ...MIRROR];
