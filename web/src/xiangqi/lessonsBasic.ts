/** The beginner's lessons: the board, the pieces, check and the first tricks. Checked by lessons.test.ts. */
import { anyMove, play, win, type Lesson } from "../kit/core/lessonKit";

export const BASIC: readonly Lesson[] = [
  // --------------------------------------------------------------- the pieces
  {
    id: "chariot",
    chapter: "pieces",
    title: { vi: "Quân Xe", en: "The Chariot" },
    about: { vi: "Đi thẳng, xa bao nhiêu cũng được", en: "Moves in straight lines, as far as it likes" },
    intro: {
      vi: "Quân cờ tướng đứng trên giao điểm của các đường kẻ, không đứng trong ô. Mình bắt đầu với quân Xe, quân mạnh nhất trên bàn cờ.",
      en: "In xiangqi the pieces stand where the lines cross, not inside the squares. We begin with the chariot, the strongest piece on the board.",
    },
    steps: [
      play("Xe đi thẳng theo hàng ngang hoặc cột dọc, xa bao nhiêu cũng được. Hãy đưa Xe lên tận hàng trên cùng.", "The chariot moves in straight lines, along a row or a column, as far as it likes. Take it all the way up to the top row.", "a1a10", { fen: "3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1" }),
      play("Xe ăn quân địch nằm trên đường đi của nó. Hãy ăn quân Tốt đen.", "A chariot captures an enemy piece that stands in its path. Capture the black soldier.", "a5e5", { fen: "3k5/9/9/9/9/R3p4/9/9/9/4K4 w - - 0 1" }),
      play("Xe không nhảy qua đầu quân khác. Quân Binh đỏ đang chắn phía trước, vậy hãy ăn quân Mã đen ở bên phải.", "A chariot cannot jump over other pieces. Your own soldier blocks the way ahead, so capture the black horse on the right.", "c3h3", { fen: "3k5/9/9/2p6/9/2P6/9/2R4n1/9/4K4 w - - 0 1" }),
    ],
  },
  {
    id: "horse",
    chapter: "pieces",
    title: { vi: "Quân Mã", en: "The Horse" },
    about: { vi: "Một bước thẳng, một bước chéo, và bị cản chân", en: "One step straight, one step diagonal, and it can be blocked" },
    intro: {
      vi: "Quân Mã đi một bước thẳng rồi một bước chéo ra ngoài, giống hình chữ nhật. Khác với cờ vua, Mã ở đây có thể bị cản chân.",
      en: "The horse takes one step straight and then one step diagonally outwards. Unlike the knight in chess, this horse can be blocked.",
    },
    steps: [
      anyMove("Hãy bấm vào quân Mã, các chỗ nó đi được sẽ sáng lên. Đưa Mã tới một chỗ bất kỳ trong đó.", "Click the horse and the places it can reach will light up. Move it to any one of them.", "n", "d4e6", "3k5/9/9/9/9/9/3N5/9/9/4K4 w - - 0 1"),
      play("Quân Tốt đen đang đứng đúng tầm của Mã. Hãy ăn nó.", "The black soldier is just within the horse's reach. Capture it.", "d4f5", { fen: "3k5/9/9/9/9/5p3/3N5/9/9/4K4 w - - 0 1" }),
      play("Quân Binh đỏ đứng sát phía trước đang cản chân, nên Mã không ăn được quân Pháo ở phía trên. Hãy ăn quân Xe đen ở bên trái.", "Your own soldier stands right in front and blocks the horse, so it cannot take the cannon above. Capture the black chariot on the left.", "d4b5", { fen: "3k5/9/9/9/4c4/1r1P5/3N5/9/9/4K4 w - - 0 1" }),
    ],
  },
  {
    id: "cannon",
    chapter: "pieces",
    title: { vi: "Quân Pháo", en: "The Cannon" },
    about: { vi: "Đi như Xe, nhưng phải nhảy qua ngòi mới ăn được", en: "Moves like a chariot, but captures by jumping" },
    intro: {
      vi: "Quân Pháo chỉ có trong cờ tướng. Khi đi thì nó giống Xe, nhưng khi ăn quân thì phải bắn qua đầu đúng một quân khác. Quân ở giữa đó gọi là ngòi.",
      en: "The cannon exists only in xiangqi. It moves like a chariot, but to capture it must fire over exactly one other piece. The piece in between is called the screen.",
    },
    steps: [
      play("Khi không ăn quân, Pháo đi thẳng như Xe. Hãy đưa Pháo vào cột chính giữa.", "When it is not capturing, the cannon moves like a chariot. Move it to the middle column.", "b3e3", { fen: "3k5/9/9/9/9/9/9/1C7/9/4K4 w - - 0 1" }),
      play("Giữa Pháo và quân Mã đen có đúng một quân Tốt làm ngòi. Hãy bắn qua đầu quân Tốt để ăn Mã.", "Exactly one soldier stands between the cannon and the black horse. Fire over the soldier and capture the horse.", "b3b10", { fen: "1n1k5/9/9/1p7/9/9/9/1C7/9/4K4 w - - 0 1" }),
      play("Phía trước không có ngòi nên Pháo không ăn được quân Tốt. Nhưng bên phải có quân Tượng đỏ làm ngòi: hãy ăn quân Xe đen.", "There is no screen ahead, so the cannon cannot take the soldier. But on the right your own elephant is a screen: capture the black chariot.", "c3g3", { fen: "3k5/9/9/2p6/9/9/9/2C1B1r2/9/4K4 w - - 0 1" }),
    ],
  },
  {
    id: "elephant",
    chapter: "pieces",
    title: { vi: "Quân Tượng", en: "The Elephant" },
    about: { vi: "Đi chéo hai bước, không qua sông", en: "Two steps diagonally, never across the river" },
    intro: {
      vi: "Quân Tượng đi chéo đúng hai bước và không bao giờ qua sông. Nó ở nhà để bảo vệ Tướng.",
      en: "The elephant moves exactly two steps diagonally and never crosses the river. It stays at home to protect the general.",
    },
    steps: [
      play("Hãy đưa Tượng lên giữa, ngay phía trước cung của Tướng.", "Move the elephant to the middle, right in front of the palace.", "c1e3", { fen: "3k5/9/9/p7p/9/9/P7P/9/9/2B1K4 w - - 0 1" }),
      play("Quân Tốt đen đã qua sông và đứng đúng tầm của Tượng. Hãy ăn nó.", "The black soldier has crossed the river and stands within the elephant's reach. Capture it.", "e3g5", { fen: "5k3/9/9/9/9/6p2/9/4B4/9/3K5 w - - 0 1" }),
      play("Tượng cũng bị cản nếu có quân đứng ở điểm chính giữa đường chéo. Bên phải đã bị cản, vậy hãy ăn quân Pháo đen ở bên trái.", "An elephant is blocked too when a piece stands in the middle of its path. The right side is blocked, so capture the black cannon on the left.", "e3c5", { fen: "5k3/9/9/9/9/2c3r2/5p3/4B4/9/3K5 w - - 0 1" }),
    ],
  },
  {
    id: "guard",
    chapter: "pieces",
    title: { vi: "Quân Sĩ", en: "The Guard" },
    about: { vi: "Đi chéo một bước, chỉ ở trong cung", en: "One step diagonally, only inside the palace" },
    intro: {
      vi: "Quân Sĩ đi chéo một bước và không bao giờ ra khỏi cung. Cung là ô vuông có hai đường chéo ở giữa hàng cuối.",
      en: "The guard moves one step diagonally and never leaves the palace. The palace is the square with the two crossing diagonals.",
    },
    steps: [
      play("Hãy đưa Sĩ vào chính giữa cung.", "Move the guard to the centre of the palace.", "d1e2", { fen: "3k5/9/9/p7p/9/9/P7P/9/9/3AK4 w - - 0 1" }),
      play("Quân Mã đen đã lọt vào cung và đang chiếu Tướng. Hãy dùng Sĩ ăn nó.", "A black horse has got into the palace and is giving check. Capture it with the guard.", "e2d3", { fen: "3k5/9/9/9/9/9/9/3n5/4A4/4K4 w - - 0 1" }),
    ],
  },
  {
    id: "general",
    chapter: "pieces",
    title: { vi: "Quân Tướng", en: "The General" },
    about: { vi: "Đi từng bước một, không rời cung", en: "One step at a time, never out of the palace" },
    intro: {
      vi: "Tướng là quân quan trọng nhất: mất Tướng là thua. Mỗi lần Tướng đi một bước thẳng, và không được ra khỏi cung.",
      en: "The general is the most important piece: lose it and you lose the game. It moves one step straight at a time and may not leave the palace.",
    },
    steps: [
      play("Hãy đưa Tướng tiến lên một bước.", "Move the general one step forward.", "e1e2", { fen: "3k5/9/9/p7p/9/9/P7P/9/9/4K4 w - - 0 1" }),
      play("Quân Tốt đen đã tới sát Tướng mà không có ai bảo vệ. Hãy để Tướng tự ăn nó.", "The black soldier has come right up to your general and nobody protects it. Let the general capture it.", "e1e2", { fen: "3k5/9/9/9/9/9/9/9/4p4/4K4 w - - 0 1" }),
      play("Hai Tướng không được nhìn thẳng mặt nhau trên cùng một cột mà không có quân nào ở giữa. Xe đen đang chiếu: hãy tránh sang bên mà Tướng đen không nhìn thấy.", "The two generals may never face each other on an open column. The black chariot is giving check: step aside to the column the black general cannot see.", "e1d1", { fen: "5k3/9/9/9/4r4/9/9/9/9/4K4 w - - 0 1" }),
    ],
  },
  {
    id: "soldier",
    chapter: "pieces",
    title: { vi: "Quân Binh và quân Tốt", en: "The Soldier" },
    about: { vi: "Chỉ tiến; qua sông thì được đi ngang", en: "Only forward; sideways too once across the river" },
    intro: {
      vi: "Quân nhỏ của bên đỏ gọi là Binh, của bên đen gọi là Tốt. Chúng chỉ tiến, không bao giờ lùi. Qua được sông rồi thì chúng được đi ngang nữa.",
      en: "Soldiers only go forward, never back. Once a soldier has crossed the river it may step sideways as well.",
    },
    steps: [
      play("Hãy tiến Binh một bước, tới sát bờ sông.", "Move the soldier one step forward, to the bank of the river.", "c4c5", { fen: "3k5/9/9/9/9/9/2P6/9/9/4K4 w - - 0 1" }),
      play("Quân Binh này đã qua sông nên được đi ngang. Hãy ăn quân Mã đen ngay bên cạnh.", "This soldier has crossed the river, so it may move sideways. Capture the black horse right beside it.", "c6d6", { fen: "3k5/9/9/9/2Pn5/9/9/9/9/4K4 w - - 0 1" }),
    ],
  },
  // --------------------------------------------------------------- check
  {
    id: "check",
    chapter: "check",
    title: { vi: "Chiếu Tướng", en: "Giving Check" },
    about: { vi: "Doạ ăn Tướng ở nước sau", en: "Threatening to take the general next move" },
    intro: {
      vi: "Chiếu Tướng nghĩa là doạ ăn Tướng ở nước kế tiếp. Bên bị chiếu phải lo cứu Tướng ngay, không được làm việc khác.",
      en: "Check means you threaten to take the general on your next move. The side in check must save the general at once and may do nothing else.",
    },
    steps: [
      play("Hãy dùng Xe chiếu Tướng đen.", "Use the chariot to give check to the black general.", "a5e5", { fen: "4k4/9/9/9/9/R8/9/9/9/3K5 w - - 0 1", also: ["a5a10"] }),
      play("Pháo chiếu qua ngòi. Quân Tốt đen ở cột giữa đang làm ngòi sẵn: hãy đưa Pháo vào cột giữa để chiếu.", "A cannon gives check over a screen. The black soldier on the middle column is ready to be one: bring the cannon to that column.", "b3e3", { fen: "4k4/9/9/4p4/9/9/9/1C7/9/3K5 w - - 0 1" }),
    ],
  },
  {
    id: "answer-check",
    chapter: "check",
    title: { vi: "Chống chiếu", en: "Answering a Check" },
    about: { vi: "Ăn, chắn, hoặc tránh", en: "Capture, block or step away" },
    intro: {
      vi: "Khi bị chiếu, có ba cách cứu Tướng: ăn quân đang chiếu, đưa một quân ra chắn, hoặc đưa Tướng tránh đi. Riêng với Pháo còn cách thứ tư là rút ngòi.",
      en: "There are three ways to save a general in check: capture the attacker, block its path, or step away. Against a cannon there is a fourth: take away its screen.",
    },
    steps: [
      play("Xe đen đang chiếu. Mã của bạn với tới nó: hãy ăn Xe.", "The black chariot is giving check. Your horse can reach it: capture the chariot.", "d4e6", { fen: "3k5/9/9/9/4r4/9/3N5/9/9/4K4 w - - 0 1" }),
      play("Lần này không ăn được Xe. Hãy đưa Sĩ lên che cho Tướng.", "This time the chariot cannot be captured. Move the guard up to shield the general.", "d1e2", { fen: "3k5/9/9/9/4r4/9/9/9/9/3AK4 w - - 0 1" }),
      play("Pháo đen đang chiếu, và quân Sĩ của chính bạn là ngòi. Hãy đưa Sĩ đi chỗ khác, Pháo sẽ hết chiếu.", "The black cannon is giving check, and your own guard is its screen. Move the guard away and the check is gone.", "e2d3", { fen: "3k5/9/4c4/9/9/9/9/9/4A4/4K4 w - - 0 1", also: ["e2f3", "e2d1", "e2f1"] }),
    ],
  },
  {
    id: "mate",
    chapter: "check",
    title: { vi: "Chiếu hết", en: "Checkmate" },
    about: { vi: "Tướng bị chiếu mà không còn đường cứu", en: "A check with no way out" },
    intro: {
      vi: "Chiếu hết là khi Tướng bị chiếu mà không ăn, không chắn, cũng không tránh được. Ai chiếu hết trước thì thắng.",
      en: "Checkmate is a check that cannot be captured, blocked or escaped. Whoever gives it first wins the game.",
    },
    steps: [
      win("Một Xe đã giữ hàng ngay trước mặt Tướng đen. Hãy đưa Xe kia lên hàng cuối để chiếu hết.", "One chariot already holds the row in front of the black general. Bring the other one up to the last row and give checkmate.", "a1a10", "4k4/1R7/9/9/9/9/9/9/9/R2K5 w - - 0 1"),
      win("Quân Binh đứng giữa cung đang khoá mọi lối của Tướng đen. Hãy dùng Xe chiếu hết.", "Your soldier in the heart of the palace locks every exit of the black general. Give checkmate with the chariot.", "a1a10", "3k5/4P4/9/9/9/9/9/9/9/R4K3 w - - 0 1"),
    ],
  },
  {
    id: "facing-generals",
    chapter: "check",
    title: { vi: "Tướng đối mặt", en: "The Generals' Stare" },
    about: { vi: "Tướng của bạn cũng biết tấn công", en: "Your general can attack too" },
    intro: {
      vi: "Vì hai Tướng không được đối mặt nhau, nên Tướng của bạn giữ trọn cả cột mà nó đang đứng. Rất nhiều thế chiếu hết dựa vào điều này.",
      en: "Because the generals may never face each other, your general controls the whole column it stands on. Many checkmates are built on this.",
    },
    steps: [
      win("Tướng đỏ đang giữ cột giữa, nên Tướng đen không dám bước vào đó. Hãy dùng Xe chiếu hết.", "Your general holds the middle column, so the black general dares not step into it. Give checkmate with the chariot.", "a5d5", "3k5/9/9/9/9/R8/9/9/9/4K4 w - - 0 1"),
      win("Quân Sĩ đen đứng giữa hai Tướng nên không được rời cột, vì rời ra là hai Tướng đối mặt. Hãy đưa Xe lên hàng cuối để chiếu hết.", "The black guard stands between the two generals and may not leave the column, or they would face each other. Bring the chariot to the last row for checkmate.", "a1a10", "4k4/4a4/9/9/9/9/9/9/9/R3K4 w - - 0 1"),
    ],
  },
  {
    id: "no-moves",
    chapter: "check",
    title: { vi: "Hết nước đi là thua", en: "No Move Left Loses" },
    about: { vi: "Vây kín đối thủ cũng là thắng", en: "Shutting the opponent in also wins" },
    intro: {
      vi: "Trong cờ vua, hết nước đi thì hoà. Trong cờ tướng thì khác: tới lượt mà không còn nước nào hợp lệ là thua, dù không bị chiếu.",
      en: "In chess, having no move is a draw. Xiangqi is different: a side with no legal move loses, even when it is not in check.",
    },
    steps: [
      win("Tướng đen chỉ còn một mình. Hãy tiến Binh vào giữa cung để khoá hết đường đi của nó.", "The black general is all alone. Step the soldier into the heart of the palace and lock every way out.", "e8e9", "3k5/9/4P4/9/9/9/9/9/9/5K3 w - - 0 1"),
      win("Tướng đỏ đã giữ cột giữa. Hãy tìm một nước Xe làm cho bên đen thua ngay.", "Your general already holds the middle column. Find a chariot move that beats Black at once.", "a5a9", "3k5/9/9/9/9/R8/9/9/9/4K4 w - - 0 1"),
    ],
  },
  // --------------------------------------------------------------- first tricks
  {
    id: "values",
    chapter: "tactics",
    title: { vi: "Giá trị quân cờ", en: "What the Pieces Are Worth" },
    about: { vi: "Xe 9, Pháo 4 rưỡi, Mã 4, Sĩ và Tượng 2, Binh 1", en: "Chariot 9, cannon 4½, horse 4, guard and elephant 2, soldier 1" },
    intro: {
      vi: "Mỗi quân có một giá trị. Xe đáng giá nhất, chừng chín điểm. Pháo bốn điểm rưỡi, Mã bốn điểm, Sĩ và Tượng hai điểm. Binh một điểm, qua sông thì thành hai.",
      en: "Every piece has a value. The chariot is worth the most, about nine points. A cannon is worth four and a half, a horse four, a guard or an elephant two. A soldier is worth one point, and two once it has crossed the river.",
    },
    steps: [
      play("Xe của bạn ăn được quân Mã hoặc quân Xe. Hãy ăn quân đáng giá hơn.", "Your chariot can capture the horse or the chariot. Take the more valuable piece.", "e5h5", { fen: "3k5/9/9/9/9/1n2R2r1/9/9/9/4K4 w - - 0 1" }),
      play("Quân Pháo đen được Xe bảo vệ: ăn nó là mất Xe. Hãy ăn quân không có ai bảo vệ.", "The black cannon is protected by a chariot: take it and you lose yours. Capture the piece that nobody protects.", "e5b5", { fen: "3k3r1/9/9/9/9/1n2R2c1/9/9/9/5K3 w - - 0 1" }),
    ],
  },
  {
    id: "fork",
    chapter: "tactics",
    title: { vi: "Mã bắt đôi", en: "The Horse Fork" },
    about: { vi: "Một nước đánh hai quân", en: "One move, two targets" },
    intro: {
      vi: "Khi một quân cùng lúc doạ hai mục tiêu, đối thủ chỉ cứu được một. Mã rất giỏi việc này, nhất là khi một trong hai mục tiêu là Tướng.",
      en: "When one piece threatens two targets at once, the opponent can save only one. Horses are very good at this, above all when one target is the general.",
    },
    steps: [
      play("Hãy tìm nước Mã vừa chiếu Tướng vừa bắt Xe.", "Find the horse move that gives check and attacks the chariot at the same time.", "d7c9", { fen: "r3k4/9/9/3N5/9/9/9/9/9/3K5 w - - 0 1", reply: "e10e9" }),
      play("Tướng đen phải chạy. Bây giờ hãy ăn quân Xe.", "The black general had to run. Now capture the chariot.", "c9a10"),
    ],
  },
  {
    id: "pin",
    chapter: "tactics",
    title: { vi: "Ghim quân", en: "The Pin" },
    about: { vi: "Quân bị ghim không dám rời chỗ", en: "A pinned piece dares not move" },
    intro: {
      vi: "Một quân đứng che cho Tướng thì không được rời đường đó. Ta nói nó bị ghim. Quân bị ghim rất dễ bị ăn.",
      en: "A piece that shields its general may not leave the line. We say it is pinned. A pinned piece is easy to win.",
    },
    steps: [
      play("Quân Pháo đen đứng trước mặt Tướng của nó. Hãy đưa Xe vào cột giữa để ghim nó lại.", "The black cannon stands in front of its own general. Bring the chariot to the middle column to pin it.", "a5e5", { fen: "4k4/9/9/4c3p/9/R8/9/9/9/3K5 w - - 0 1", reply: "i7i6" }),
      play("Pháo đen không bỏ đi được. Hãy ăn nó.", "The black cannon cannot get away. Capture it.", "e5e7"),
    ],
  },
  {
    id: "skewer",
    chapter: "tactics",
    title: { vi: "Chiếu xiên", en: "The Skewer" },
    about: { vi: "Tướng tránh ra, quân phía sau bị ăn", en: "The general steps aside and what stood behind falls" },
    intro: {
      vi: "Chiếu xiên là chiếu Tướng khi phía sau Tướng còn một quân nữa. Tướng phải tránh, và bạn ăn quân phía sau.",
      en: "A skewer is a check with another piece standing behind the general. The general must step aside, and you take what was behind it.",
    },
    steps: [
      play("Tướng và Xe đen đứng trên cùng một hàng. Hãy chiếu dọc theo hàng đó.", "The black general and chariot stand on the same row. Give check along that row.", "a5a9", { fen: "9/4k2r1/9/9/9/R8/9/9/9/3K5 w - - 0 1", reply: "e9e10" }),
      play("Tướng đã tránh ra. Hãy ăn quân Xe phía sau.", "The general has stepped aside. Capture the chariot behind it.", "a9h9"),
    ],
  },
];
