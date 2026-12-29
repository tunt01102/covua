/** The beginner's lessons: liberties, capturing, eyes, ko and counting. Checked by lessons.test.ts. */
import { play, type Lesson } from "../kit/core/lessonKit";
import { after, column, stones } from "./lessonKit";

export const BASIC: readonly Lesson[] = [
  // --------------------------------------------------------------- liberties
  {
    id: "liberties",
    chapter: "liberties",
    title: { vi: "Khí của quân cờ", en: "Liberties" },
    about: { vi: "Mỗi quân cần chỗ trống để thở", en: "Every stone needs room to breathe" },
    intro: {
      vi: "Trong cờ vây, hai bên lần lượt đặt quân lên giao điểm của các đường kẻ. Những điểm trống nằm sát cạnh một quân gọi là khí của nó. Hết khí thì quân bị ăn.",
      en: "In Go the players take turns placing stones where the lines cross. The empty points right next to a stone are its liberties. A stone with no liberties left is captured.",
    },
    steps: [
      play("Quân đã đặt xuống thì không di chuyển nữa. Hãy đặt một quân đen vào chính giữa bàn: ở đó nó có đủ bốn khí.", "Once placed, a stone never moves. Put a black stone in the very centre of the board, where it has all four liberties.", "E5", { fen: stones("", "") }),
      play("Quân trắng này đã mất ba khí, chỉ còn một. Hãy đặt quân vào khí cuối cùng để ăn nó.", "This white stone has lost three liberties and has only one left. Play on the last one and capture it.", "E6", { fen: stones("D5 F5 E4", "E5") }),
      play("Ở góc, một quân chỉ có hai khí nên dễ bị ăn hơn. Hãy ăn quân trắng trong góc.", "In the corner a stone has only two liberties, so it is easier to capture. Capture the white stone in the corner.", "A2", { fen: stones("B1 B2", "A1") }),
    ],
  },
  {
    id: "capture-group",
    chapter: "liberties",
    title: { vi: "Ăn cả nhóm", en: "Capturing a Group" },
    about: { vi: "Quân nối liền thì chung khí", en: "Connected stones share their liberties" },
    intro: {
      vi: "Các quân cùng màu đứng sát nhau theo đường kẻ thì nối thành một nhóm và dùng chung khí. Muốn ăn thì phải lấp hết khí của cả nhóm.",
      en: "Stones of one colour that stand side by side along the lines form a group and share their liberties. To capture them you must fill the liberties of the whole group.",
    },
    steps: [
      play("Hai quân trắng nối nhau chỉ còn một khí. Hãy ăn cả hai.", "The two connected white stones have one liberty left. Capture them both.", "E7", { fen: stones("D5 D6 F5 F6 E4", "E5 E6") }),
      play("Nhóm trắng ở sát biên cũng chỉ còn một khí. Hãy tìm khí đó.", "The white group at the edge has only one liberty left as well. Find it.", "A3", { fen: stones("A6 B6 C5 B4", "A4 A5 B5") }),
      play("Có hai quân trắng, nhưng chỉ một quân đang còn đúng một khí. Hãy ăn quân đó.", "There are two white stones, but only one of them is down to its last liberty. Capture that one.", "C6", { fen: stones("C8 B7 D7 F4 G3", "C7 F3") }),
    ],
  },
  {
    id: "atari",
    chapter: "liberties",
    title: { vi: "Đánh ăn", en: "Atari" },
    about: { vi: "Dọa ăn ở nước sau", en: "Threatening to capture next move" },
    intro: {
      vi: "Khi bạn đi một nước làm quân địch chỉ còn đúng một khí, đó là đánh ăn, tiếng Nhật gọi là a ta ri. Nước sau bạn sẽ ăn được nếu đối thủ không chạy.",
      en: "When your move leaves an enemy group with just one liberty, that is called atari. If the opponent does nothing, you capture it on your next move.",
    },
    steps: [
      play("Quân trắng còn hai khí. Hãy lấp một khí để đánh ăn. Phía nào cũng được.", "The white stone has two liberties. Fill one of them to put it in atari. Either side will do.", "F5", { fen: stones("D5 E4", "E5"), also: ["E6"] }),
      play("Lần này phải chọn phía. Hãy đánh ăn từ bên phải, để quân trắng chỉ còn đường chạy xuống biên.", "This time the side matters. Give atari from the right, so that the white stone can only run down to the edge.", "F2", { fen: stones("D2 E3", "E2") }),
    ],
  },
  {
    id: "escape",
    chapter: "liberties",
    title: { vi: "Cứu quân", en: "Saving a Stone" },
    about: { vi: "Kéo dài, hoặc ăn quân đang vây", en: "Extend, or capture the attacker" },
    intro: {
      vi: "Khi quân của bạn bị đánh ăn, có hai cách cứu. Một là đi thêm một quân để nhóm có thêm khí. Hai là ăn luôn một quân đang vây.",
      en: "When your stone is in atari there are two ways to save it. Add another stone so that the group gains liberties, or capture one of the stones around it.",
    },
    steps: [
      play("Quân đen ở giữa còn một khí. Hãy kéo dài ra chỗ trống đó.", "The black stone in the middle has one liberty left. Extend into that open point.", "E4", { fen: stones("E5", "D5 E6 F5") }),
      play("Kéo dài xuống biên thì vẫn chết. Nhưng quân trắng bên trái cũng chỉ còn một khí: hãy ăn nó.", "Extending down to the edge does not help. But the white stone on the left has only one liberty too: capture it.", "C2", { fen: stones("E2 D3 D1", "D2 F2 E3") }),
    ],
  },
  {
    id: "connect",
    chapter: "liberties",
    title: { vi: "Nối quân", en: "Connecting" },
    about: { vi: "Nối lại thì mạnh, bị cắt thì yếu", en: "Together strong, cut apart weak" },
    intro: {
      vi: "Quân nối với nhau thì có nhiều khí và khó bị ăn. Đứng chéo nhau thì chưa phải là nối: đối thủ vẫn có thể cắt.",
      en: "Connected stones have many liberties and are hard to capture. Stones that only touch at a corner are not connected yet: the opponent may still cut them.",
    },
    steps: [
      play("Quân trắng đang muốn chen vào giữa để cắt. Hãy nối hai quân đen lại.", "White wants to push through the middle and cut. Connect the two black stones.", "E5", { fen: stones("D5 F5", "E6 E4") }),
      play("Hai quân đen đứng chéo nhau và một điểm nối đã bị trắng chiếm. Hãy nối ở điểm còn lại.", "The two black stones stand diagonally, and White has taken one of the connecting points. Connect at the other.", "E4", { fen: stones("D4 E5", "D5 F4 C4") }),
    ],
  },
  {
    id: "no-suicide",
    chapter: "liberties",
    title: { vi: "Chỗ không được đi", en: "Forbidden Points" },
    about: { vi: "Không được tự lấp hết khí của mình", en: "You may not take your own last liberty" },
    intro: {
      vi: "Bạn không được đặt quân vào chỗ mà quân đó không còn khí nào. Chỉ có một ngoại lệ: nếu nước đó ăn được quân địch thì được phép.",
      en: "You may not place a stone where it would have no liberty at all. There is one exception: the move is allowed if it captures enemy stones.",
    },
    steps: [
      play("Điểm trong góc trông như không có khí. Nhưng nhóm trắng đã bị vây kín bên ngoài, nên đi vào đó là ăn được cả nhóm.", "The corner point seems to have no liberty. But the white group is sealed off from outside, so playing there captures all of it.", "A1", { fen: stones("A3 B3 C2 C1", "A2 B2 B1") }),
      play("Nhóm trắng bên trái còn một khí ở ngoài, nên chưa đi vào trong được. Nhóm bên phải thì đã hết khí ngoài: hãy ăn nhóm bên phải.", "The white group on the left still has a liberty outside, so you may not play inside it yet. The one on the right has none: capture that one.", "J9", { fen: stones("A7 B7 C8 G9 G8 H7 J7", "A8 B8 B9 H9 H8 J8") }),
    ],
  },
  // --------------------------------------------------------------- eyes
  {
    id: "two-eyes",
    chapter: "eyes",
    title: { vi: "Hai mắt là sống", en: "Two Eyes Live" },
    about: { vi: "Nhóm có hai mắt thì không ai ăn được", en: "A group with two eyes can never be captured" },
    intro: {
      vi: "Khoảng trống nằm gọn trong một nhóm gọi là mắt. Đối thủ không thể lấp hai mắt cùng một lúc, nên nhóm có hai mắt sẽ sống mãi mãi.",
      en: "An empty space completely inside a group is called an eye. The opponent cannot fill two eyes at once, so a group with two eyes lives forever.",
    },
    steps: [
      play("Nhóm đen bị vây trong góc và có ba điểm trống. Hãy đi vào giữa để chia thành hai mắt.", "The black group is surrounded in the corner with three empty points inside. Play in the middle to split them into two eyes.", "B1", { fen: stones("A2 B2 C2 D2 D1", "A3 B3 C3 D3 E2 E1") }),
      play("Lần này ba điểm trống nằm gấp khúc. Hãy tìm điểm tạo ra hai mắt.", "This time the three empty points go round a bend. Find the point that makes two eyes.", "G2", { fen: stones("E1 E2 E3 F3 G3 H3 H2 H1 F1", "D1 D2 D3 D4 E4 F4 G4 H4 J4 J3 J2 J1") }),
    ],
  },
  {
    id: "one-eye",
    chapter: "eyes",
    title: { vi: "Phá mắt", en: "Taking Away an Eye" },
    about: { vi: "Đi trước vào điểm quan trọng nhất", en: "Take the vital point first" },
    intro: {
      vi: "Nhóm chỉ có một mắt thì sớm muộn cũng bị ăn. Vì vậy điểm mà đối thủ muốn đi để có hai mắt cũng chính là điểm bạn nên chiếm trước.",
      en: "A group with only one eye will be captured sooner or later. So the point your opponent needs for a second eye is exactly the point you should take first.",
    },
    steps: [
      play("Hãy chiếm điểm giữa để nhóm trắng không làm được hai mắt.", "Take the middle point, so that the white group cannot make two eyes.", "B1", { fen: stones("A3 B3 C3 D3 E2 E1", "A2 B2 C2 D2 D1") }),
      play("Ba điểm trống gấp khúc cũng có một điểm quan trọng nhất. Hãy chiếm nó.", "Three points round a bend have one vital point too. Take it.", "G2", { fen: stones("D1 D2 D3 D4 E4 F4 G4 H4 J4 J3 J2 J1", "E1 E2 E3 F3 G3 H3 H2 H1 F1") }),
    ],
  },
  {
    id: "false-eye",
    chapter: "eyes",
    title: { vi: "Mắt giả", en: "False Eyes" },
    about: { vi: "Trông như mắt, nhưng sẽ phải lấp", en: "It looks like an eye, but it will not last" },
    intro: {
      vi: "Có những khoảng trống trông như mắt nhưng không phải, vì các quân xung quanh chưa thật sự nối với nhau. Đó là mắt giả: khi bị đánh ăn, bạn phải tự lấp nó.",
      en: "Some spaces look like eyes but are not, because the stones around them are not really connected. That is a false eye: under atari you have to fill it yourself.",
    },
    steps: [
      play("Hãy nối quân ở góc dưới bên trái vào nhóm, để cả hai khoảng trống đều là mắt thật.", "Connect the stone at the lower left to the group, so that both spaces are real eyes.", "D2", { fen: stones("D1 E2 F1 F2 G2 H2 H1", "C1 C2 D3 E3 F3 G3 H3 J1 J2 J3") }),
      play("Bây giờ đổi vai. Hãy chiếm điểm đó để một mắt của trắng thành mắt giả.", "Now switch roles. Take that point and turn one of White's eyes into a false one.", "D2", { fen: stones("C1 C2 D3 E3 F3 G3 H3 J1 J2 J3", "D1 E2 F1 F2 G2 H2 H1") }),
    ],
  },
  {
    id: "ko",
    chapter: "eyes",
    title: { vi: "Cướp cờ", en: "The Ko" },
    about: { vi: "Không được ăn qua ăn lại mãi", en: "No taking back and forth forever" },
    intro: {
      vi: "Có thế cờ mà hai bên ăn qua ăn lại một quân mãi không dứt. Luật cướp cấm điều đó: bị ăn rồi thì phải đi chỗ khác một nước, sau đó mới được ăn lại.",
      en: "In some shapes the two sides could capture one stone back and forth without end. The ko rule forbids that: you must play somewhere else once before you may take back.",
    },
    steps: [
      play("Hãy ăn quân trắng ở giữa để bắt đầu cướp.", "Capture the white stone in the middle and start the ko.", "F5", { fen: stones("D5 E6 E4", "E5 F6 F4 G5"), reply: "C7" }),
      play("Trắng không được ăn lại ngay nên đã đi chỗ khác. Hãy nối quân lại để kết thúc cướp.", "White may not take back at once and has played elsewhere. Connect your stones and end the ko.", "E5"),
    ],
  },
  // --------------------------------------------------------------- counting
  {
    id: "territory",
    chapter: "counting",
    title: { vi: "Khép kín đất", en: "Closing Your Territory" },
    about: { vi: "Rào kín thì mới là đất của mình", en: "Only a closed fence makes territory" },
    intro: {
      vi: "Mục tiêu của cờ vây là vây được nhiều đất hơn. Đất là những điểm trống nằm trọn trong vòng quân của bạn. Hàng rào còn hở thì đối thủ sẽ lọt vào.",
      en: "The aim of Go is to surround more territory than your opponent. Territory is the empty points inside your fence. If the fence has a gap, the opponent will come in.",
    },
    steps: [
      play("Hàng rào đen còn một chỗ hở. Hãy đóng lại.", "The black fence has one gap. Close it.", "D5", { fen: stones(`${column("D", 1, 4)} ${column("D", 6, 9)}`, column("E", 1, 9)) }),
      play("Có một quân trắng lọt vào đất bạn, nhưng nó không thể sống, nên không cần đi thêm quân để ăn. Hãy đóng chỗ hở ở phía trên.", "One white stone sits inside your territory, but it cannot live there, so you need not spend a move on it. Close the gap at the top.", "D9", { fen: stones(column("D", 1, 8), `${column("E", 1, 9)} B4`) }),
    ],
  },
  {
    id: "last-points",
    chapter: "counting",
    title: { vi: "Những điểm cuối cùng", en: "The Last Points" },
    about: { vi: "Đếm cả đất lẫn quân còn sống", en: "Living stones count, and so does territory" },
    intro: {
      vi: "Trò chơi này đếm theo luật Trung Quốc: điểm của bạn là số đất cộng số quân còn sống trên bàn. Vì vậy một điểm không thuộc về ai cũng đáng để đi.",
      en: "This game counts by Chinese rules: your score is your territory plus your living stones on the board. So even a point that belongs to nobody is worth a move.",
    },
    steps: [
      play("Đất hai bên đã khép kín, chỉ còn một điểm trống ở giữa hai hàng quân. Hãy đi vào đó để thêm một điểm. Sau đó cả hai bên bỏ lượt là ván cờ kết thúc.", "Both territories are closed and one neutral point is left between the two walls. Play there and gain a point. After that both sides pass and the game is over.", "E5", { fen: stones(column("D", 1, 9), `${column("E", 1, 4)} ${column("E", 6, 9)} F4 F5 F6`) }),
    ],
  },
  {
    id: "first-moves",
    chapter: "counting",
    title: { vi: "Nước đi đầu tiên", en: "The First Moves" },
    about: { vi: "Góc trước, biên sau, giữa cuối cùng", en: "Corners first, then sides, then the centre" },
    intro: {
      vi: "Ở góc, hai cạnh bàn đã giúp bạn làm hàng rào, nên vây đất ở góc tốn ít quân nhất. Vì thế trên bàn lớn, người ta đi góc trước, rồi tới biên, cuối cùng mới vào giữa.",
      en: "In a corner two edges of the board already serve as your fence, so territory there costs the fewest stones. On a big board players take the corners first, then the sides, and the centre last.",
    },
    steps: [
      play("Đây là bàn lớn mười chín đường. Hãy đặt quân đầu tiên vào điểm sao ở một góc.", "This is the full board of nineteen lines. Place your first stone on the star point of a corner.", "Q16", { fen: stones("", "", 19), also: ["D4", "D16", "Q4"] }),
      play("Hai góc đã có quân. Hãy chiếm điểm sao ở góc dưới bên phải, để hai quân đen cùng trông về cạnh phải.", "Two corners are taken. Take the star point at the lower right, so that your two stones look down the same side.", "Q4", { fen: after("Q16 D4", 19) }),
    ],
  },
];
