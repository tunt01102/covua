/** Tactics, life and death, openings, the endgame and ko. Checked by lessons.test.ts. */
import { play, type Lesson } from "../kit/core/lessonKit";
import { after, column, stones } from "./lessonKit";

export const INTERMEDIATE: readonly Lesson[] = [
  // --------------------------------------------------------------- tactics
  {
    id: "double-atari",
    chapter: "tactics",
    title: { vi: "Đánh ăn đôi", en: "Double Atari" },
    about: { vi: "Một nước dọa ăn hai chỗ", en: "One move, two threats" },
    intro: {
      vi: "Nếu một nước đi làm hai nhóm địch cùng còn một khí, đối thủ chỉ cứu được một nhóm. Bạn sẽ ăn nhóm còn lại.",
      en: "If one move leaves two enemy groups with a single liberty each, the opponent can save only one. You capture the other.",
    },
    steps: [
      play("Hãy tìm điểm đánh ăn cùng lúc cả hai quân trắng.", "Find the point that puts both white stones in atari at once.", "E5", { fen: stones("C5 D4 F4 G5", "D5 F5"), reply: "D6" }),
      play("Trắng đã cứu quân bên trái. Hãy ăn quân bên phải.", "White has saved the stone on the left. Capture the one on the right.", "F6"),
    ],
  },
  {
    id: "ladder",
    chapter: "tactics",
    title: { vi: "Chinh quân", en: "The Ladder" },
    about: { vi: "Đuổi theo hình bậc thang tới biên", en: "Chase a stone down the stairs to the edge" },
    intro: {
      vi: "Chinh quân là đánh ăn liên tiếp, lúc bên này lúc bên kia, làm quân địch chạy theo hình bậc thang. Chạy tới biên thì hết đường và bị ăn cả nhóm.",
      en: "A ladder is one atari after another, first from one side and then from the other, so that the enemy runs along a staircase. At the edge of the board there is nowhere left to go.",
    },
    steps: [
      play("Hãy đánh ăn từ phía trên, để quân trắng chỉ chạy được sang phải.", "Give atari from above, so that the white stone can only run to the right.", "E6", { fen: stones("D5 E4 F4", "E5"), reply: "F5" }),
      play("Bây giờ chặn ở bên phải, để trắng phải rẽ lên trên.", "Now block on the right, so that White has to turn upwards.", "G5", { reply: "F6" }),
      play("Lại chặn ở phía trên. Cứ thế bậc thang kéo tới tận biên.", "Block from above again. The staircase goes on like this all the way to the edge.", "F7"),
    ],
  },
  {
    id: "net",
    chapter: "tactics",
    title: { vi: "Giăng lưới", en: "The Net" },
    about: { vi: "Không đuổi sát, chỉ chặn hết đường", en: "Do not chase, just close every road" },
    intro: {
      vi: "Không phải lúc nào cũng nên đánh ăn ngay. Đôi khi đặt quân lùi ra một chút, giống như giăng lưới, thì quân địch chạy lối nào cũng không thoát.",
      en: "It is not always best to give atari at once. Sometimes a stone placed one step away works like a net: whichever way the enemy runs, it cannot get out.",
    },
    steps: [
      play("Hãy giăng lưới bằng cách đặt quân chéo với quân trắng.", "Cast the net by placing a stone diagonally from the white one.", "F6", { fen: stones("D5 D6 E4 F4", "E5"), reply: "F5" }),
      play("Trắng cố chạy sang phải. Hãy chặn lại.", "White tries to run to the right. Block the way.", "G5"),
    ],
  },
  {
    id: "snapback",
    chapter: "tactics",
    title: { vi: "Đảo phác", en: "The Snapback" },
    about: { vi: "Cho ăn một quân, ăn lại cả nhóm", en: "Give one stone, take the whole group" },
    intro: {
      vi: "Đảo phác là cố ý đưa một quân vào miệng địch. Khi địch ăn quân đó, chính nhóm của họ lại hết khí, và bạn ăn lại tất cả.",
      en: "In a snapback you put a stone into the enemy's mouth on purpose. When they capture it, their own group runs out of liberties, and you take everything back.",
    },
    steps: [
      play("Hãy thả một quân vào giữa các quân trắng.", "Drop a stone in among the white ones.", "E2", { fen: stones("B1 B2 B4 C2 C3 C4 D3 F1 G1", "C1 D1 D2 E3 F2 F3 G2 G3"), reply: "E1" }),
      play("Trắng đã ăn quân đó, nhưng nhóm trắng chỉ còn một khí. Hãy đi lại đúng chỗ vừa bị ăn.", "White has captured the stone, but the white group is left with one liberty. Play on the very same point again.", "E2"),
    ],
  },
  {
    id: "drive-to-edge",
    chapter: "tactics",
    title: { vi: "Dồn về phía biên", en: "Drive It to the Edge" },
    about: { vi: "Chọn đúng phía để đánh ăn", en: "Give atari from the right side" },
    intro: {
      vi: "Ở biên, quân cờ có ít khí hơn. Vì vậy khi có hai cách đánh ăn, hãy chọn cách buộc quân địch chạy về phía biên, đừng để nó chạy ra giữa.",
      en: "At the edge stones have fewer liberties. So when you can give atari in two ways, choose the one that makes the enemy run to the edge, not out into the centre.",
    },
    steps: [
      play("Hãy đánh ăn sao cho quân trắng phải chạy về phía biên trái.", "Give atari so that the white stone has to run towards the left edge.", "C4", { fen: stones("C6 D5", "C5") }),
      play("Lần này biên ở phía dưới. Hãy chọn đúng phía để đánh ăn.", "This time the edge is below. Choose the right side for the atari.", "D3", { fen: stones("E4 F3", "E3") }),
    ],
  },
  {
    id: "cut",
    chapter: "tactics",
    title: { vi: "Cắt quân", en: "The Cut" },
    about: { vi: "Chia đôi quân địch thành hai nhóm yếu", en: "Split the enemy into two weak groups" },
    intro: {
      vi: "Hai quân đứng chéo nhau có hai điểm nối. Nếu bạn chiếm được cả hai điểm đó thì chúng bị cắt rời, và mỗi nhóm phải tự lo lấy thân.",
      en: "Two stones that stand diagonally have two connecting points. If you hold both of them, the stones are cut apart, and each group has to look after itself.",
    },
    steps: [
      play("Bạn đã giữ một điểm nối. Hãy chiếm điểm còn lại để cắt hai quân trắng.", "You already hold one connecting point. Take the other and cut the two white stones apart.", "F4", { fen: stones("E5 D5 F3", "E4 F5 E6") }),
    ],
  },
  // --------------------------------------------------------------- life and death
  {
    id: "four-points",
    chapter: "life",
    title: { vi: "Bốn điểm hình chữ đinh", en: "The Pyramid Four" },
    about: { vi: "Bốn điểm trống, một điểm quyết định", en: "Four points and one that decides" },
    intro: {
      vi: "Bốn điểm trống xếp thành hình chữ đinh có đúng một điểm quyết định: điểm nằm sát cả ba điểm kia. Ai đi trước vào đó thì được quyền định đoạt sống chết.",
      en: "Four empty points in the shape of a pyramid have exactly one vital point: the one that touches the other three. Whoever plays there first decides life or death.",
    },
    steps: [
      play("Hãy ăn nhóm trắng bằng cách chiếm điểm quyết định.", "Kill the white group by taking the vital point.", "E1", { fen: stones("B1 B2 B3 C3 C4 D4 E4 F4 G4 G3 H3 H2 H1", "C1 C2 D2 D3 E3 F3 F2 G2 G1") }),
      play("Bây giờ nhóm đen bị vây. Cũng điểm đó sẽ cứu bạn.", "Now the black group is surrounded. The same point will save you.", "E1", { fen: stones("C1 C2 D2 D3 E3 F3 F2 G2 G1", "B1 B2 B3 C3 C4 D4 E4 F4 G4 G3 H3 H2 H1") }),
    ],
  },
  {
    id: "five-points",
    chapter: "life",
    title: { vi: "Năm điểm hình dao", en: "The Bulky Five" },
    about: { vi: "Năm điểm trống vẫn có thể chết", en: "Even five points can die" },
    intro: {
      vi: "Năm điểm trống nghe có vẻ rộng, nhưng nếu chúng dồn cục thì vẫn có một điểm quyết định. Hãy tìm điểm có nhiều hàng xóm trống nhất.",
      en: "Five empty points sound like plenty, but when they are bunched together there is still one vital point. Look for the one with the most empty neighbours.",
    },
    steps: [
      play("Nhóm trắng trong góc có năm điểm trống. Hãy tìm điểm quyết định.", "The white group in the corner has five empty points. Find the vital one.", "B2", { fen: "9 9/9/9/9/9/XXXXX4/OOOOX4/3OX4/2OOX4 b 7.5" }),
      play("Vẫn hình đó, nhưng nằm ở biên và quay ngược lại. Hãy tìm lần nữa.", "The same shape, but at the edge and turned around. Find it once more.", "F1", { fen: "9 9/9/9/9/9/3XXXXXX/2XXOOOOX/2XOO2OX/2XO3OX b 7.5" }),
    ],
  },
  {
    id: "stone-inside",
    chapter: "life",
    title: { vi: "Khi đã có quân bên trong", en: "With a Stone Inside" },
    about: { vi: "Quân lọt vào giúp phá mắt thứ hai", en: "A stone inside helps to stop the second eye" },
    intro: {
      vi: "Quân của bạn lọt vào trong nhóm địch chưa hẳn đã mất. Dù cuối cùng nó bị ăn, nó vẫn chiếm chỗ mà địch cần để làm mắt. Hãy đi thêm đúng một nước để hoàn thành việc đó.",
      en: "Your stone inside an enemy group is not simply lost. Even if it is captured in the end, it takes up room the enemy needs for eyes. One more move in the right place finishes the job.",
    },
    steps: [
      play("Quân đen bên trong cần bạn giúp ngay. Hãy đi sát cạnh nó để trắng chỉ còn một mắt.", "The black stone inside needs help at once. Play right beside it, so that White is left with one eye.", "E2", { fen: "9 9/9/9/9/9/1XXXXX3/1XOOOXX2/1XOX2X2/1XO2OX2 b 7.5" }),
      play("Lần này quân bên trong ở hàng cuối. Hãy tìm nước ngăn trắng làm mắt thứ hai.", "This time the stone inside is on the bottom line. Find the move that stops the second eye.", "E1", { fen: "9 9/9/9/9/9/XXXXXX3/XOOOOXX2/XO4X2/XOX2OX2 b 7.5" }),
    ],
  },
  {
    id: "race",
    chapter: "life",
    title: { vi: "Chạy đua khí", en: "The Liberty Race" },
    about: { vi: "Hai nhóm vây nhau: ai hết khí trước?", en: "Two groups surround each other: who runs out first?" },
    intro: {
      vi: "Khi hai nhóm vây lẫn nhau và không nhóm nào có hai mắt, bên nào hết khí trước sẽ bị ăn. Hãy đếm khí hai bên. Nếu bằng nhau thì ai đi trước người đó thắng.",
      en: "When two groups surround each other and neither has two eyes, the one that runs out of liberties first is captured. Count both sides. If they are equal, whoever moves first wins.",
    },
    steps: [
      play("Mỗi nhóm còn ba khí và tới lượt bạn. Đừng chạy, hãy lấp ngay một khí của nhóm trắng.", "Each group has three liberties and it is your move. Do not run: fill one of the white group's liberties at once.", "C2", { fen: stones("B1 B2 B3 B4 C4 D4 D5 E1 E2 E3", "D1 D2 D3 E4 E5 F4 F5 G1 G2 G3 G4"), also: ["C1", "C3"] }),
      play("Mỗi bên chỉ còn một khí. Hãy kết thúc cuộc đua.", "Each side has a single liberty left. Finish the race.", "C1", { fen: stones("B1 B2 B3 B4 C4 D4 D5 E1 E2 E3 C2 C3", "D1 D2 D3 E4 E5 F4 F5 G1 G2 G3 G4 F2 F3") }),
    ],
  },
  // --------------------------------------------------------------- opening and endgame
  {
    id: "corner-enclosure",
    chapter: "opening",
    title: { vi: "Giữ góc", en: "The Corner Enclosure" },
    about: { vi: "Hai quân là giữ chắc một góc", en: "Two stones hold a corner" },
    intro: {
      vi: "Quân ở điểm sao thì nhanh nhưng góc còn hở. Quân đặt lệch một đường thì cần thêm một quân nữa, và khi đó cả góc gần như là đất của bạn. Người ta gọi đó là giữ góc.",
      en: "A stone on the star point is quick but leaves the corner open. A stone one line to the side needs one more move, and then the corner is almost yours. This is called an enclosure.",
    },
    steps: [
      play("Quân đen ở góc dưới bên phải đang lệch một đường. Hãy đi thêm một quân cách nó một điểm về bên trái để giữ góc.", "Your stone at the lower right stands one line to the side. Add a stone one space to its left and enclose the corner.", "P4", { fen: after("R4 D16 Q16 D4", 19), also: ["P3"] }),
    ],
  },
  {
    id: "small-board",
    chapter: "opening",
    title: { vi: "Mở ván trên bàn nhỏ", en: "Opening on the Small Board" },
    about: { vi: "Giữ giữa bàn, rồi chia đôi", en: "Hold the centre, then divide the board" },
    intro: {
      vi: "Trên bàn chín đường, mọi góc đều ở gần nhau nên cách chơi khác bàn lớn. Quân ở giữa bàn nhìn thấy cả bốn phía, vì thế thường là nước đầu tiên rất tốt.",
      en: "On the board of nine lines every corner is close to every other, so it plays differently from the big one. A stone in the centre looks in all four directions and makes a very good first move.",
    },
    steps: [
      play("Hãy mở ván ở chính giữa.", "Open in the very centre.", "E5", { fen: stones("", ""), reply: "G6" }),
      play("Trắng đã đi ở bên phải. Hãy ép nó từ phía trên, để giữ phần lớn bàn cờ ở phía bạn.", "White has played on the right. Press it from above and keep the larger part of the board on your side.", "F7", { also: ["F4", "F6", "G4"] }),
    ],
  },
  {
    id: "slide",
    chapter: "opening",
    title: { vi: "Quan tử ở biên", en: "Endgame at the Edge" },
    about: { vi: "Lấn vào đất địch ở hàng thấp", en: "Creep into the enemy's territory along the edge" },
    intro: {
      vi: "Cuối ván, hai bên tranh nhau từng điểm ở chỗ giáp ranh. Phần này gọi là quan tử. Những chỗ hở ở sát biên thường đáng giá nhất.",
      en: "At the end of the game the players fight for single points along the borders. This is the endgame. Open places at the edge of the board are often worth the most.",
    },
    steps: [
      play("Đất trắng ở phía dưới còn hở. Hãy tiến một bước vào chỗ hở đó.", "White's territory at the bottom is still open. Step into the gap.", "E2", { fen: stones(`${column("D", 2, 9)} C2 C1`, `${column("E", 3, 9)} F3 G3 G2 G1 H3`), also: ["E1"] }),
    ],
  },
];

export const ADVANCED: readonly Lesson[] = [
  // --------------------------------------------------------------- tesuji
  {
    id: "connect-and-die",
    chapter: "tesuji",
    title: { vi: "Nối vào vẫn chết", en: "Connect and Die" },
    about: { vi: "Càng nối càng mất nhiều quân", en: "The more they connect, the more they lose" },
    intro: {
      vi: "Có khi quân địch bị đánh ăn, nối lại rồi mà vẫn chỉ còn một khí. Khi đó họ càng nối thì càng mất nhiều quân.",
      en: "Sometimes a group in atari connects and still has only one liberty. Then every stone it adds is one more to lose.",
    },
    steps: [
      play("Hãy đánh ăn nhóm trắng từ phía trên.", "Give atari to the white group from above.", "D5", { fen: "9 9/9/9/9/9/2XOXX3/1XXOOOX2/1O1OXX3/1XXXX4 b 7.5", reply: "C2" }),
      play("Trắng đã nối, nhưng cả nhóm vẫn chỉ còn một khí. Hãy ăn hết.", "White has connected, but the whole group still has a single liberty. Capture everything.", "A2"),
    ],
  },
  {
    id: "broken-ladder",
    chapter: "tesuji",
    title: { vi: "Khi chinh quân hỏng", en: "When the Ladder Fails" },
    about: { vi: "Một quân đứng xa cũng phá được bậc thang", en: "A distant stone can break the staircase" },
    intro: {
      vi: "Trước khi chinh quân, hãy nhìn theo đường chéo tới tận biên. Nếu trên đường đó có quân địch thì nó sẽ chạy thoát, và bạn còn lại toàn chỗ hở.",
      en: "Before you start a ladder, look along the diagonal all the way to the edge. If an enemy stone stands on that road, the ladder fails and you are left full of holes.",
    },
    steps: [
      play("Quân trắng ở góc trên bên phải đang đứng đón trên đường bậc thang. Đừng đuổi: hãy giăng lưới.", "The white stone at the upper right is waiting on the road of the ladder. Do not chase: cast a net.", "F6", { fen: stones("D5 D6 E4 F4", "E5 H8") }),
    ],
  },
  {
    id: "link-under",
    chapter: "tesuji",
    title: { vi: "Nối ngầm ở biên", en: "Linking Under" },
    about: { vi: "Nối quân đã lọt vào với bên ngoài", en: "Join the stone inside to your friends outside" },
    intro: {
      vi: "Hàng sát biên trông có vẻ vô dụng, nhưng đó là con đường bí mật. Quân đã lọt vào trong có thể nối ra ngoài qua hàng này và phá luôn mắt của địch.",
      en: "The line along the edge looks useless, but it is a secret road. A stone inside the enemy's group can link up to the outside along it and destroy an eye on the way.",
    },
    steps: [
      play("Quân đen bên trong đang đứng một mình ở hàng cuối. Hãy nối nó với quân bên ngoài.", "Your stone inside stands alone on the bottom line. Link it to your stones outside.", "D1", { fen: "9 9/9/9/9/9/2XXXXXXX/2XOOOOOX/2XO3OX/2X1X1OOX b 7.5" }),
      play("Lần này quân bên trong đứng ở hàng hai. Hãy tìm điểm nối ngầm.", "This time the stone inside is on the second line. Find the point that links it up.", "C1", { fen: "9 9/9/9/9/9/1XXXXXX2/1XOOOOX2/1XOX1OX2/1X3OX2 b 7.5" }),
    ],
  },
  // --------------------------------------------------------------- hard life and death
  {
    id: "six-points",
    chapter: "life2",
    title: { vi: "Sáu điểm hình hoa", en: "The Flower Six" },
    about: { vi: "Sáu điểm trống mà vẫn chết", en: "Six points, and still dead" },
    intro: {
      vi: "Sáu điểm trống hầu như luôn đủ để sống. Có một ngoại lệ nổi tiếng: hình bông hoa, nơi một điểm nằm sát bốn điểm khác.",
      en: "Six empty points are nearly always enough to live. There is one famous exception: the flower shape, where one point touches four others.",
    },
    steps: [
      play("Hãy tìm nhị hoa.", "Find the heart of the flower.", "D1", { fen: "9 9/9/9/9/9/1XXXXXX2/XXOOOOX2/XOO2OXX1/XO4OX1 b 7.5" }),
    ],
  },
  {
    id: "second-line",
    chapter: "life2",
    title: { vi: "Bảy quân ở hàng hai", en: "Seven on the Second Line" },
    about: { vi: "Bảy quân: ai đi trước người đó quyết định", en: "With seven, whoever moves first decides" },
    intro: {
      vi: "Ở hàng hai, sáu quân thì chết, tám quân thì sống. Riêng bảy quân thì tuỳ ai đi trước. Bí quyết để ăn là thu hẹp từ phía ngoài.",
      en: "On the second line six stones die and eight live. With seven it depends on who moves first. The secret of killing is to squeeze from the outside.",
    },
    steps: [
      play("Trắng có bảy quân ở hàng hai. Hãy ăn nhóm này bằng cách bò vào từ một đầu.", "White has seven stones on the second line. Kill the group by creeping in from one end.", "B1", { fen: stones("A2 A3 B3 C3 D3 E3 F3 G3 H3 J3 J2", "B2 C2 D2 E2 F2 G2 H2"), also: ["H1"] }),
      play("Đổi vai: bảy quân đen và tới lượt bạn. Hãy mở rộng ở một đầu, hoặc chia đôi ở giữa.", "Switch roles: seven black stones and it is your move. Widen the space at one end, or divide it in the middle.", "B1", { fen: stones("B2 C2 D2 E2 F2 G2 H2", "A2 A3 B3 C3 D3 E3 F3 G3 H3 J3 J2"), also: ["E1", "H1"] }),
    ],
  },
  {
    id: "corner-life",
    chapter: "life2",
    title: { vi: "Góc bàn cờ đặc biệt", en: "The Corner Is Special" },
    about: { vi: "Ít khí hơn nên có nhiều nước lạ hơn", en: "Fewer liberties, stranger moves" },
    intro: {
      vi: "Ở góc, quân cờ có ít khí nên nhiều nước đi quen thuộc không còn đúng. Hãy đọc thật kỹ từng nước trả lời của đối thủ trước khi đặt quân.",
      en: "In the corner stones have few liberties, so familiar moves often fail there. Read every answer of your opponent carefully before you play.",
    },
    steps: [
      play("Nhóm trắng còn khá rộng, nhưng có một điểm ở hàng cuối làm nó chết. Hãy tìm điểm đó.", "The white group still looks roomy, but one point on the bottom line kills it. Find that point.", "B1", { fen: "9 9/9/9/9/9/XXXXX4/OOOOX4/O2OXX3/4OX3 b 7.5" }),
      play("Lần này điểm quyết định nằm ở hàng hai, giữa hai quân trắng.", "This time the vital point is on the second line, between two white stones.", "B2", { fen: "9 9/9/9/9/9/1XXXXX3/XXOOOX3/O1O1OX3/4OX3 b 7.5" }),
    ],
  },
  {
    id: "squeeze-eyes",
    chapter: "life2",
    title: { vi: "Thu hẹp chỗ làm mắt", en: "Shrink the Eye Space" },
    about: { vi: "Bò vào trước, chiếm điểm giữa sau", en: "Creep in first, take the vital point later" },
    intro: {
      vi: "Muốn ăn một nhóm có hai cách: đánh thẳng vào điểm quyết định, hoặc bò từ ngoài vào cho chỗ trống hẹp lại. Phải nhìn kỹ xem thế nào cần cách nào.",
      en: "There are two ways to kill a group: strike at the vital point, or creep in from outside to make the space smaller. Look carefully at which one the position needs.",
    },
    steps: [
      play("Hãy bò vào theo biên trái để nhóm trắng không còn đủ chỗ.", "Creep in along the left edge, so that the white group runs out of room.", "A2", { fen: "9 9/9/9/9/9/XXXXX4/XOOOX4/3OX4/XO1OX4 b 7.5" }),
      play("Một quân đen đã ở bên trong. Hãy tìm nước ở hàng cuối làm trắng không thể có hai mắt.", "One black stone is already inside. Find the move on the bottom line that denies White two eyes.", "C1", { fen: "9 9/9/9/9/9/1XXXXXX2/XXOOOOX2/X4OX2/XO2XOX2 b 7.5" }),
    ],
  },
  // --------------------------------------------------------------- strategy
  {
    id: "ko-threat",
    chapter: "strategy",
    title: { vi: "Đe dọa trong cướp", en: "Ko Threats" },
    about: { vi: "Dọa chỗ khác, rồi quay lại ăn cướp", en: "Threaten elsewhere, then come back" },
    intro: {
      vi: "Khi không được ăn lại cướp ngay, hãy đi một nước dọa ở chỗ khác. Đối thủ phải trả lời, thế là bạn được quay lại ăn cướp.",
      en: "When you may not take back in a ko at once, make a threat somewhere else. The opponent has to answer it, and then you may return and take the ko.",
    },
    steps: [
      play("Trắng vừa ăn cướp ở giữa, nên bạn chưa được ăn lại. Hãy đánh ăn hai quân trắng ở phía dưới, từ sát biên.", "White has just taken the ko in the middle, so you may not take back yet. Give atari to the two white stones below, from the edge.", "C1", { fen: stones("D5 E6 E4 B2 C3 D3 D1", "E5 F6 F4 G5 C2 D2"), reply: "E2" }),
      play("Trắng đã phải chạy. Bây giờ hãy quay lại ăn cướp.", "White had to run. Now go back and take the ko.", "F5", { reply: "G7" }),
      play("Trắng không còn chỗ nào để dọa lớn. Hãy nối lại và thắng cướp.", "White has no big threat left. Connect and win the ko.", "E5"),
    ],
  },
  {
    id: "corner-invasion",
    chapter: "strategy",
    title: { vi: "Xâm nhập góc", en: "Invading the Corner" },
    about: { vi: "Điểm sao để hở góc: hãy vào", en: "A star point leaves the corner open: go in" },
    intro: {
      vi: "Một quân đứng ở điểm sao không giữ được góc. Bạn có thể đi thẳng vào điểm ba ba, tức là đường thứ ba tính từ cả hai biên, và sống ở đó.",
      en: "A single stone on the star point does not hold the corner. You can walk straight in at the point on the third line from both edges, and live there.",
    },
    steps: [
      play("Hãy vào điểm ba ba ở góc dưới bên trái.", "Enter the corner at the lower left, on the third line from both edges.", "C3", { fen: after("Q16 D4 Q4 D16", 19), reply: "C4" }),
      play("Trắng chặn từ phía trên. Hãy bò sang phải, dọc theo biên dưới.", "White blocks from above. Crawl to the right, along the bottom.", "D3", { reply: "E3" }),
      play("Trắng chặn đầu. Hãy đi vòng xuống dưới quân vừa chặn.", "White blocks your path. Bend around underneath the blocking stone.", "E2"),
    ],
  },
  {
    id: "monkey-jump",
    chapter: "strategy",
    title: { vi: "Khỉ nhảy", en: "The Monkey Jump" },
    about: { vi: "Nhảy xa trên hàng cuối", en: "A long leap along the bottom line" },
    intro: {
      vi: "Nếu bạn có quân ở hàng hai và đất địch còn hở, bạn có thể nhảy một bước dài xuống hàng cuối. Nước này tên là khỉ nhảy, và thường lấy đi rất nhiều điểm.",
      en: "When you have a stone on the second line and the enemy's territory is open, you can take a long leap down to the bottom line. It is called the monkey jump, and it often takes away many points.",
    },
    steps: [
      play("Hãy nhảy từ quân ở hàng hai xuống hàng cuối, cách một cột.", "Leap from your stone on the second line down to the bottom line, skipping one column.", "F1", { fen: stones(`${column("D", 2, 9)} C2 C1`, `${column("E", 3, 9)} F3 G3 H3 H2 H1 J3`), also: ["E2"] }),
    ],
  },
];
