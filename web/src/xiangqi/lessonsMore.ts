/** Openings, tactics, defence, mating patterns and endgames. Checked by lessons.test.ts. */
import { Xiangqi } from "../../../server/rules/xiangqi.js";
import { play, win, type Lesson } from "../kit/core/lessonKit";

const START = new Xiangqi().fen();

export const INTERMEDIATE: readonly Lesson[] = [
  // --------------------------------------------------------------- openings
  {
    id: "notation",
    chapter: "openings",
    title: { vi: "Đọc biên bản cờ", en: "Reading the Notation" },
    about: { vi: "Tên quân, số cột, tiến, thoái, bình", en: "Piece, column, forward, back or sideways" },
    intro: {
      vi: "Người chơi cờ tướng ghi nước đi bằng lời. Tên quân, số cột đang đứng, rồi tiến, thoái hoặc bình, tức là đi ngang. Cột đếm từ phải sang trái, từ một tới chín.",
      en: "Xiangqi moves are written in words: the piece, the column it stands on, then forward, back or sideways. Your columns are counted from right to left, one to nine.",
    },
    steps: [
      play("Pháo hai bình năm: Pháo ở cột hai đi ngang sang cột năm. Hãy đi nước đó.", "Cannon two sideways to five: the cannon on column two moves across to column five. Play it.", "h3e3", { fen: START, reply: "h10g8" }),
      play("Mã tám tiến bảy: Mã ở cột tám tiến lên và sang cột bảy. Hãy đi nước đó.", "Horse eight forward to seven: the horse on column eight goes forward and lands on column seven. Play it.", "b1c3", { reply: "i10h10" }),
      play("Xe chín tiến một: Xe ở cột chín tiến lên một bước. Hãy đi nước đó.", "Chariot nine forward one: the chariot on column nine goes one step forward. Play it.", "a1a2"),
    ],
  },
  {
    id: "central-cannon",
    chapter: "openings",
    title: { vi: "Pháo đầu", en: "The Central Cannon" },
    about: { vi: "Khai cuộc tấn công phổ biến nhất", en: "The most popular attacking opening" },
    intro: {
      vi: "Pháo đầu là cách mở ván phổ biến nhất. Pháo vào cột giữa, nhắm thẳng vào quân Tốt giữa và Tướng đen. Sau đó Mã và Xe nhanh chóng ra quân.",
      en: "The central cannon is the most popular opening. The cannon aims straight down the middle at the black soldier and general, and the horse and chariot follow quickly.",
    },
    steps: [
      play("Hãy đưa Pháo bên phải vào cột giữa.", "Bring the right-hand cannon to the middle column.", "h3e3", { fen: START, reply: "h10g8" }),
      play("Bên đen lên Mã bảo vệ Tốt giữa. Hãy lên Mã phải, để Xe có đường ra.", "Black brings out a horse to protect the middle soldier. Bring out your right-hand horse and clear the way for the chariot.", "h1g3", { reply: "i10h10" }),
      play("Bây giờ hãy đưa Xe phải sang cột vừa trống.", "Now move the right-hand chariot to the column that has just opened.", "i1h1"),
    ],
  },
  {
    id: "elephant-opening",
    chapter: "openings",
    title: { vi: "Khai cuộc phi Tượng", en: "The Elephant Opening" },
    about: { vi: "Mở ván chắc chắn, giữ nhà trước", en: "A solid start: the house first" },
    intro: {
      vi: "Không phải ván nào cũng cần tấn công ngay. Phi Tượng là đưa Tượng lên giữa trước, thế trận vững, rồi tuỳ đối thủ mà ra quân.",
      en: "Not every game has to begin with an attack. In the elephant opening the elephant goes to the middle first, the position is firm, and you choose your plan later.",
    },
    steps: [
      play("Hãy đưa Tượng bên phải lên giữa.", "Move the right-hand elephant to the middle.", "g1e3", { fen: START, reply: "h8e8" }),
      play("Pháo đen vào giữa, nhắm quân Binh giữa của bạn. Hãy lên Mã phải để bảo vệ quân Binh ấy.", "The black cannon has come to the middle and aims at your middle soldier. Bring out the right-hand horse to protect it.", "h1g3", { reply: "h10g8" }),
      play("Mã đã ra, cột bên cạnh đã trống. Hãy đưa Xe sang cột đó.", "The horse is out and the column beside it is open. Move the chariot there.", "i1h1"),
    ],
  },
  {
    id: "pawn-opening",
    chapter: "openings",
    title: { vi: "Tiên nhân chỉ lộ", en: "The Pointing Immortal" },
    about: { vi: "Tiến Binh mở đường cho Mã", en: "A soldier opens the road for the horse" },
    intro: {
      vi: "Nước tiến Binh cột bảy có tên rất hay: tiên nhân chỉ lộ, nghĩa là ông tiên chỉ đường. Nó mở lối cho Mã và chờ xem đối thủ định làm gì.",
      en: "Pushing the soldier on the seventh column has a lovely name: the immortal points the way. It opens the road for the horse and waits to see what the opponent will do.",
    },
    steps: [
      play("Hãy tiến quân Binh ở cột bảy một bước.", "Push the soldier on column seven one step.", "c4c5", { fen: START, reply: "h8e8" }),
      play("Pháo đen vào giữa và nhắm Binh giữa. Hãy lên Mã trái: vừa bảo vệ Binh, vừa đi đúng con đường đã mở.", "The black cannon aims at your middle soldier. Bring out the left-hand horse: it protects the soldier and uses the road you opened.", "b1c3", { reply: "h10g8" }),
    ],
  },
  {
    id: "early-capture",
    chapter: "openings",
    title: { vi: "Đừng vội ăn Mã", en: "Do Not Grab the Horse" },
    about: { vi: "Đổi Pháo lấy Mã ngay nước đầu là lỗ", en: "Cannon for horse on move one is a bad trade" },
    intro: {
      vi: "Ngay từ nước đầu, Pháo của bạn đã ăn được Mã đen. Nhưng Xe đen sẽ ăn lại Pháo. Đầu ván, Pháo đáng giá hơn Mã, và bạn còn mất thời gian ra quân.",
      en: "From the very first move your cannon can take a black horse. But the black chariot will take the cannon back. Early in the game a cannon is worth more than a horse, and you lose time as well.",
    },
    steps: [
      play("Hãy bỏ qua quân Mã đen và ra quân: vào Pháo giữa, lên Mã, phi Tượng hoặc tiến Binh cột ba hay cột bảy đều tốt.", "Leave the black horse alone and develop: a central cannon, a horse, an elephant, or the soldier on column three or seven are all good.", "h3e3", {
        fen: START,
        also: ["b3e3", "b1c3", "h1g3", "c1e3", "g1e3", "c4c5", "g4g5"],
      }),
      play("Lần này thì khác. Quân Mã đen không có ai bảo vệ: hãy ăn nó.", "This time it is different. Nobody protects the black horse: capture it.", "b3b10", { fen: "1nbakab2/9/1c7/p1p1p1p1p/9/9/P1P1P1P1P/1C7/9/2BAKAB2 w - - 0 1" }),
    ],
  },
  // --------------------------------------------------------------- tactics
  {
    id: "discovered-check",
    chapter: "tactics2",
    title: { vi: "Chiếu rút", en: "Discovered Check" },
    about: { vi: "Quân trước rời ra, quân sau chiếu", en: "One piece steps away, the one behind gives check" },
    intro: {
      vi: "Khi Mã đứng che đường của Xe, chỉ cần Mã nhảy đi là Xe chiếu Tướng. Đối thủ phải lo cứu Tướng, còn Mã thì được tự do làm việc khác.",
      en: "When your horse stands in front of your own chariot, any horse move uncovers a check. The opponent must save the general, and the horse is free to do something else.",
    },
    steps: [
      play("Hãy rút Mã tới chỗ vừa để Xe chiếu, vừa bắt quân Xe đen.", "Jump the horse to a place where the chariot gives check and the horse attacks the black chariot.", "e5d7", { fen: "3aka3/9/1r7/9/9/4N4/9/4R4/9/3K5 w - - 0 1", reply: "f10e9" }),
      play("Bên đen phải lên Sĩ che Tướng. Hãy ăn quân Xe.", "Black had to shield the general with a guard. Capture the chariot.", "d7b8"),
    ],
  },
  {
    id: "double-check",
    chapter: "tactics2",
    title: { vi: "Chiếu đôi", en: "Double Check" },
    about: { vi: "Hai quân cùng chiếu một lúc", en: "Two pieces give check together" },
    intro: {
      vi: "Nếu quân vừa rút ra cũng chiếu luôn, thì Tướng bị hai quân chiếu cùng lúc. Không thể ăn hay chắn cả hai, nên Tướng chỉ còn cách chạy.",
      en: "If the piece that steps away gives check as well, the general is attacked by two pieces at once. Nobody can capture or block both, so the general must run.",
    },
    steps: [
      play("Hãy nhảy Mã để cả Mã và Xe cùng chiếu, đồng thời Mã bắt luôn quân Xe đen ở góc.", "Jump the horse so that horse and chariot both give check, and the horse attacks the black chariot in the corner too.", "e8c9", { fen: "r3k4/9/4N4/9/9/9/9/4R4/9/3K5 w - - 0 1", reply: "e10f10" }),
      play("Bây giờ hãy ăn quân Xe trong góc.", "Now capture the chariot in the corner.", "c9a10"),
    ],
  },
  {
    id: "trades",
    chapter: "tactics2",
    title: { vi: "Đổi quân có lợi", en: "Good Trades" },
    about: { vi: "So giá trị trước khi đổi", en: "Compare the values before you trade" },
    intro: {
      vi: "Ăn một quân có bảo vệ tức là đổi quân. Trước khi đổi, hãy so giá trị: đổi quân nhỏ lấy quân lớn thì lời, đổi quân lớn lấy quân nhỏ thì lỗ.",
      en: "Capturing a protected piece means a trade. Compare the values first: a small piece for a big one is a profit, a big piece for a small one is a loss.",
    },
    steps: [
      play("Quân Xe đen có Mã bảo vệ, nhưng đổi một Pháo lấy một Xe vẫn rất lời. Hãy bắn qua ngòi để ăn Xe.", "The black chariot is protected by a horse, but a cannon for a chariot is still a great trade. Fire over the screen and take it.", "c3c8", { fen: "3k5/n8/2r6/9/2p6/9/9/2C6/9/4K4 w - - 0 1" }),
      play("Tốt đen có Pháo bảo vệ, đổi Xe lấy Tốt thì lỗ nặng. Bên kia có quân Mã không ai giữ: hãy ăn Mã.", "The black soldier is protected, and a chariot for a soldier is a terrible trade. On the other side a horse stands unprotected: capture it.", "e6h6", { fen: "1c1k5/1p7/9/9/1p2R2n1/9/9/9/9/4K4 w - - 0 1" }),
    ],
  },
  // --------------------------------------------------------------- defence
  {
    id: "shield",
    chapter: "defence",
    title: { vi: "Dựng lá chắn", en: "Building the Shield" },
    about: { vi: "Sĩ và Tượng nối nhau bảo vệ Tướng", en: "Guards and elephants protect each other" },
    intro: {
      vi: "Thế phòng thủ đẹp nhất là hai Sĩ và hai Tượng nối vào nhau: một Sĩ đứng giữa cung, một Tượng đứng ngay phía trước cung. Quân nào cũng có quân khác bảo vệ.",
      en: "The best defence joins two guards and two elephants together: one guard in the heart of the palace and one elephant right in front of it. Every piece is protected by another.",
    },
    steps: [
      play("Hãy đưa quân Tượng bên trái lên giữa, để hai Tượng bảo vệ lẫn nhau.", "Bring the left-hand elephant to the middle, so that the two elephants protect each other.", "c1e3", { fen: "3k5/9/9/p7p/9/9/P7P/9/9/2BAKAB2 w - - 0 1", reply: "d10d9" }),
      play("Bây giờ hãy đưa Sĩ bên phải vào giữa cung để hoàn thành lá chắn.", "Now bring the right-hand guard to the centre of the palace to complete the shield.", "f1e2", { also: ["d1e2"] }),
    ],
  },
  {
    id: "stop-cannon",
    chapter: "defence",
    title: { vi: "Chống Pháo chiếu", en: "Stopping a Cannon" },
    about: { vi: "Thêm một quân vào giữa, Pháo hết chiếu", en: "One more piece in between and the check is gone" },
    intro: {
      vi: "Pháo chỉ chiếu được khi ở giữa có đúng một ngòi. Rút ngòi đi thì hết chiếu, mà thêm một quân nữa vào giữa cũng hết chiếu.",
      en: "A cannon gives check only when exactly one screen stands in between. Take the screen away and the check is gone; put a second piece in between and it is gone too.",
    },
    steps: [
      play("Tốt đen đang làm ngòi nên bạn không rút được. Hãy đưa một quân Tượng hoặc một quân Sĩ vào giữa để có hai quân chắn.", "The screen is a black soldier, so you cannot take it away. Move an elephant or a guard into the middle to make two pieces in between.", "c1e3", { fen: "5k3/9/4c4/p7p/4p4/9/P7P/9/9/2B1KAB2 w - - 0 1", also: ["g1e3", "f1e2"] }),
      play("Lần này Mã của bạn là ngòi. Hãy rút Mã tới chỗ bắt được cả Pháo đen.", "This time your own horse is the screen. Move it away, to a place where it can capture the black cannon next.", "e6c7", { fen: "3k5/9/4c4/9/4N4/9/9/9/9/4K4 w - - 0 1", also: ["e6g7"] }),
    ],
  },
  // --------------------------------------------------------------- basic endgames
  {
    id: "chariot-endgame",
    chapter: "endgame",
    title: { vi: "Một Xe thắng Tướng trơ", en: "Chariot Against a Bare General" },
    about: { vi: "Xe và Tướng phối hợp khoá đường", en: "Chariot and general shut the door together" },
    intro: {
      vi: "Khi đối thủ chỉ còn một Tướng, một quân Xe là đủ thắng rất nhanh. Bí quyết là để Tướng của bạn giữ một cột, còn Xe giữ các lối còn lại.",
      en: "When the opponent has only a general left, a single chariot wins very quickly. The secret: your general holds one column and the chariot takes care of the rest.",
    },
    steps: [
      play("Tướng đỏ đã giữ cột bên trái của cung. Hãy đưa Xe lên giữ hàng ngay trước mặt Tướng đen.", "Your general already holds the left column of the palace. Bring the chariot up to hold the row right in front of the black general.", "a1a9", { fen: "5k3/9/9/9/9/9/9/9/9/R2K5 w - - 0 1", reply: "f10e10" }),
      win("Tướng đen chỉ còn lối bên phải. Hãy đưa Xe chặn nốt lối đó.", "The black general has only the way to the right. Close it with the chariot.", "a9f9"),
    ],
  },
  {
    id: "soldier-endgame",
    chapter: "endgame",
    title: { vi: "Một Binh cũng thắng", en: "One Soldier Can Win" },
    about: { vi: "Binh cao và Tướng dồn đối thủ vào góc", en: "A soldier and a general corner the enemy" },
    intro: {
      vi: "Một quân Binh nhỏ bé cũng có thể thắng một Tướng trơ. Đừng tiến Binh vội xuống đáy, vì xuống tới đáy thì nó chỉ còn đi ngang được.",
      en: "Even one little soldier can beat a bare general. Do not rush it to the last row: down there it can only move sideways.",
    },
    steps: [
      play("Hãy đi ngang Binh lại gần cung, ép Tướng đen lùi lại.", "Step the soldier sideways towards the palace and drive the black general back.", "h8g8", { fen: "9/9/4k2P1/9/9/9/9/3K5/9/9 w - - 0 1", reply: "e8e9" }),
      play("Tiếp tục đi ngang vào trong cung.", "Keep going sideways, into the palace.", "g8f8", { reply: "e9e10" }),
      win("Tướng đen đã hết chỗ lùi. Hãy tìm nước cuối cùng.", "The black general has nowhere left to go. Find the final move.", "f8f9"),
    ],
  },
  {
    id: "horse-endgame",
    chapter: "endgame",
    title: { vi: "Một Mã thắng Tướng trơ", en: "Horse Against a Bare General" },
    about: { vi: "Tướng giữ cột, Mã khoá phần còn lại", en: "The general holds a column, the horse does the rest" },
    intro: {
      vi: "Một Mã cũng thắng được Tướng trơ, nhưng phải khéo. Trước hết đưa Tướng ra giữ cột giữa, sau đó Mã mới tới khoá những điểm còn lại.",
      en: "A horse can beat a bare general too, but it takes care. First the general takes the middle column, then the horse comes to guard what is left.",
    },
    steps: [
      play("Hãy đưa Tướng sang cột giữa để chặn Tướng đen ở một bên.", "Move your general to the middle column to keep the black general on one side.", "f3e3", { fen: "3k5/9/9/9/9/9/9/N4K3/9/9 w - - 0 1", reply: "d10d9" }),
      play("Bây giờ đưa Mã lại gần.", "Now bring the horse closer.", "a3b5", { reply: "d9d10" }),
      win("Thêm một nước Mã nữa là Tướng đen hết đường đi.", "One more horse move and the black general has nowhere to go.", "b5c7"),
    ],
  },
];

export const ADVANCED: readonly Lesson[] = [
  // --------------------------------------------------------------- mating patterns
  {
    id: "double-cannons",
    chapter: "attack",
    title: { vi: "Pháo trùng", en: "The Doubled Cannons" },
    about: { vi: "Pháo trước làm ngòi cho Pháo sau", en: "The front cannon is the screen for the rear one" },
    intro: {
      vi: "Pháo trùng là hai Pháo đứng trên cùng một cột: Pháo trước làm ngòi cho Pháo sau. Đối thủ đưa quân ra chắn thì lại thành ngòi cho Pháo trước.",
      en: "Doubled cannons stand on one column: the front one is the screen for the rear one. If the enemy blocks, the blocker becomes a screen for the front cannon.",
    },
    steps: [
      win("Một Pháo đã ở cột giữa. Hãy đưa Pháo thứ hai vào trước mặt nó để chiếu hết.", "One cannon is already on the middle column. Bring the other one in front of it for checkmate.", "h5e5", "3aka3/9/9/9/9/7C1/9/4C4/9/3K5 w - - 0 1"),
      win("Lần này Pháo thứ hai phải vào phía sau. Hãy tìm nước chiếu hết.", "This time the second cannon has to come in behind. Find the checkmate.", "b3e3", "3aka3/9/9/9/4C4/9/9/1C7/9/3K5 w - - 0 1"),
    ],
  },
  {
    id: "horse-cannon",
    chapter: "attack",
    title: { vi: "Mã hậu pháo", en: "Cannon Behind the Horse" },
    about: { vi: "Mã khoá hai bên, Pháo chiếu qua đầu Mã", en: "The horse locks the sides, the cannon fires over it" },
    intro: {
      vi: "Mã hậu pháo nghĩa là sau Mã có Pháo. Mã đứng cách Tướng một điểm trên cùng một cột, khoá cả hai bên. Pháo tới phía sau, lấy Mã làm ngòi, là chiếu hết.",
      en: "In this famous pattern the horse stands two points from the general on the same line and locks both sides. The cannon arrives behind it, uses the horse as a screen, and it is mate.",
    },
    steps: [
      win("Mã đã đứng đúng chỗ. Hãy đưa Pháo ra phía sau Mã.", "The horse is in place. Bring the cannon in behind it.", "b5e5", "4k4/9/4N4/9/9/1C7/9/9/9/3K5 w - - 0 1"),
      win("Vẫn thế cờ ấy nhưng xoay ngang: Mã và Tướng ở trên cùng một hàng. Hãy đưa Pháo vào hàng đó.", "The same pattern turned on its side: horse and general stand on one row. Bring the cannon to that row.", "a4a10", "2N1k4/9/4b4/9/9/9/C8/9/9/3K5 w - - 0 1"),
    ],
  },
  {
    id: "corner-horse",
    chapter: "attack",
    title: { vi: "Ngoạ tào mã", en: "The Horse in the Stable" },
    about: { vi: "Mã nép góc cung, Xe giữ lối ra", en: "A horse at the palace corner, a chariot at the exit" },
    intro: {
      vi: "Ngoạ tào mã là Mã đứng nép cạnh góc cung và chiếu Tướng ở hàng cuối. Muốn chiếu hết thì phải có quân khác giữ sẵn lối Tướng chạy ra.",
      en: "The horse settles beside the corner of the palace and gives check to the general on the back row. For mate, another piece must already guard the way out.",
    },
    steps: [
      win("Xe đã giữ cột bên phải của cung, Tướng đỏ giữ cột bên trái. Hãy nhảy Mã để chiếu hết.", "The chariot guards the right column of the palace and your general the left one. Jump the horse and give checkmate.", "d7c9", "4k4/4a4/9/3N5/9/9/9/5R3/9/3K5 w - - 0 1"),
      win("Lần này Mã tới từ phía bên kia. Hãy chiếu hết.", "This time the horse comes from the other side. Give checkmate.", "f7g9", "4k4/4a4/9/5N3/9/9/9/3R5/9/5K3 w - - 0 1"),
    ],
  },
  {
    id: "angler-horse",
    chapter: "attack",
    title: { vi: "Điếu ngư mã", en: "The Angler's Horse" },
    about: { vi: "Mã giữ hai điểm, Xe chiếu hết", en: "The horse holds two points and the chariot mates" },
    intro: {
      vi: "Điếu ngư mã là Mã ngồi câu cá: nó đứng ngoài cung, lặng lẽ giữ hai điểm mà Tướng muốn chạy tới. Xe chỉ việc xuống chiếu hết.",
      en: "The horse sits outside the palace like an angler and quietly guards the two points the general would run to. The chariot only has to come down and give mate.",
    },
    steps: [
      win("Mã đã giữ giữa cung và góc phải. Hãy đưa Xe xuống hàng cuối.", "The horse already guards the centre of the palace and its right corner. Bring the chariot to the last row.", "a5a10", "4k4/9/6N2/9/9/R8/9/9/9/3K5 w - - 0 1"),
      win("Lần này Mã câu cá ở phía bên kia. Hãy chiếu hết.", "This time the angler sits on the other side. Give checkmate.", "i5i10", "4k4/9/2N6/9/9/8R/9/9/9/5K3 w - - 0 1"),
    ],
  },
  {
    id: "iron-bolt",
    chapter: "attack",
    title: { vi: "Thiết môn thuyên", en: "The Iron Bolt" },
    about: { vi: "Pháo giữa ghim chặt hai quân phòng thủ", en: "A central cannon freezes two defenders" },
    intro: {
      vi: "Thiết môn thuyên nghĩa là then cài cửa sắt. Pháo ở cột giữa ghim cả Sĩ lẫn Tượng trước mặt Tướng: quân nào rời cột thì Pháo chiếu ngay. Xe chỉ việc xuống sát Tướng.",
      en: "A cannon on the middle column freezes the guard and the elephant in front of the general: if either leaves, the cannon gives check. The chariot simply walks up to the general.",
    },
    steps: [
      win("Sĩ và Tượng đen không dám rời cột giữa, còn Tướng đỏ bảo vệ Xe từ xa. Hãy đưa Xe xuống sát Tướng đen.", "The black guard and elephant dare not leave the middle column, and your general protects the chariot from afar. Bring the chariot right up to the black general.", "d3d10", "4ka3/4a4/4b4/9/9/4C4/9/3R5/9/3K5 w - - 0 1"),
      win("Cũng thế cờ ấy, nhưng ở phía bên phải. Hãy cài then.", "The same position, on the right-hand side. Slide the bolt.", "f3f10", "3ak4/4a4/4b4/9/9/4C4/9/5R3/9/5K3 w - - 0 1"),
    ],
  },
  {
    id: "chariot-sacrifice",
    chapter: "attack",
    title: { vi: "Thí Xe đâm Sĩ giữa", en: "The Chariot Sacrifice" },
    about: { vi: "Bỏ một Xe để mở cung", en: "Give up a chariot to break the palace open" },
    intro: {
      vi: "Có khi phải bỏ quân mạnh nhất để thắng. Một Xe lao vào giữa cung ăn Sĩ, bên đen bắt buộc phải ăn lại, và cửa cung mở ra cho Xe thứ hai.",
      en: "Sometimes you must give up your strongest piece to win. One chariot crashes into the heart of the palace, Black is forced to take it, and the door stands open for the other.",
    },
    steps: [
      play("Hãy thí Xe: ăn quân Sĩ đang đứng giữa cung.", "Sacrifice a chariot: capture the guard in the heart of the palace.", "e4e9", { fen: "3ak1b2/4a4/9/9/9/9/4R4/2R6/4K4/9 w - - 0 1", reply: "d10e9" }),
      win("Sĩ đen đã phải rời hàng cuối. Hãy đưa Xe còn lại xuống chiếu hết.", "The black guard had to leave the last row. Bring the other chariot down for checkmate.", "c3c10"),
    ],
  },
  // --------------------------------------------------------------- strategy
  {
    id: "fast-chariot",
    chapter: "strategy",
    title: { vi: "Xe phải ra sớm", en: "Chariots Out Early" },
    about: { vi: "Ba nước không ra Xe là cờ kém", en: "Three moves without a chariot is bad play" },
    intro: {
      vi: "Người xưa có câu: ba nước không ra Xe là cờ kém. Xe nằm ở góc thì chưa làm được gì. Hãy tìm cột trống cho Xe càng sớm càng tốt.",
      en: "There is an old saying: three moves without a chariot is bad play. A chariot in the corner does nothing. Find it an open column as soon as you can.",
    },
    steps: [
      play("Hai bên đã vào Pháo và lên Mã. Cột cạnh Xe phải đang trống: hãy ra Xe.", "Both sides have moved a cannon and a horse. The column beside your right-hand chariot is open: bring it out.", "i1h1", { fen: after("h3e3 h10g8 h1g3 i10h10"), reply: "b10c8" }),
      play("Bây giờ hãy đưa Xe qua sông, lên tới hàng có các quân Tốt đen, để ép quân đối thủ.", "Now send the chariot across the river, up to the row of black soldiers, to press the enemy pieces.", "h1h7", { also: ["h1h5"] }),
    ],
  },
  {
    id: "seize-column",
    chapter: "strategy",
    title: { vi: "Chiếm cột bên cung", en: "Seize the Palace Column" },
    about: { vi: "Tướng và Xe cùng nhắm một cột", en: "General and chariot aim down one column" },
    intro: {
      vi: "Hai cột ở hai mép cung là đường tấn công nguy hiểm nhất. Khi Tướng của bạn đã trông vào một cột, một quân Xe trên cột đó sẽ thành mũi nhọn.",
      en: "The two columns at the edges of the palace are the most dangerous roads of attack. When your general looks down one of them, a chariot on that column becomes a spear.",
    },
    steps: [
      play("Tướng đỏ đang nhìn thẳng vào cột bên trái của cung. Hãy đưa Xe ra chiếm cột đó.", "Your general looks straight down the left column of the palace. Bring the chariot to that column.", "a4d4", { fen: "4kab2/4a4/4b4/9/9/4C4/R8/9/9/3K5 w - - 0 1", reply: "g10i8" }),
      win("Tướng đen không dám ăn quân nào ở cột ấy. Hãy đưa Xe xuống đáy để thắng.", "The black general dares not capture anything on that column. Send the chariot to the bottom and win.", "d4d10"),
    ],
  },
  // --------------------------------------------------------------- endgames
  {
    id: "horse-soldier",
    chapter: "endgame2",
    title: { vi: "Mã và Binh phối hợp", en: "Horse and Soldier" },
    about: { vi: "Binh vào cung, Mã khoá lối", en: "The soldier enters, the horse locks the door" },
    intro: {
      vi: "Trong tàn cuộc, một quân Binh vào được cung mạnh gần như một quân Xe. Nó ép Tướng vào chỗ chật, còn Mã đứng xa khoá lối.",
      en: "In the endgame a soldier inside the palace is almost as strong as a chariot. It squeezes the general while the horse guards from afar.",
    },
    steps: [
      play("Hãy đi ngang Binh vào cung, sát cạnh quân Sĩ.", "Step the soldier sideways into the palace, right beside the guard.", "g9f9", { fen: "4k4/4a1P2/9/9/9/9/9/4K3N/9/9 w - - 0 1", reply: "e10d10" }),
      win("Tướng đen đã né sang bên. Hãy ăn Sĩ để thắng ngay.", "The black general has stepped aside. Capture the guard and win at once.", "f9e9"),
    ],
  },
  {
    id: "cannon-guard",
    chapter: "endgame2",
    title: { vi: "Pháo và Sĩ thắng Tướng trơ", en: "Cannon and Guard" },
    about: { vi: "Pháo cần ngòi, Sĩ là ngòi", en: "The cannon needs a screen and the guard is one" },
    intro: {
      vi: "Một mình Pháo không chiếu được Tướng trơ, vì không có ngòi. Nhưng chỉ cần thêm một quân Sĩ nhà làm ngòi là đủ thắng. Vì vậy đừng để mất Sĩ sớm.",
      en: "A cannon alone cannot check a bare general, for it has no screen. Add one guard of your own as the screen and it is enough to win. So do not lose your guards too early.",
    },
    steps: [
      play("Hãy đưa Sĩ lên góc cung, vào đúng cột của Tướng đen.", "Move the guard up to the corner of the palace, onto the black general's column.", "e2d3", { fen: "3k5/9/9/9/9/9/9/7C1/4A4/4K4 w - - 0 1", reply: "d10d9" }),
      play("Bây giờ lùi Pháo xuống hàng thấp hơn quân Sĩ.", "Now drop the cannon to a row below the guard.", "h3h2", { reply: "d9d10" }),
      win("Hãy đưa Pháo vào sau quân Sĩ để kết thúc.", "Bring the cannon in behind the guard and finish the game.", "h2d2"),
    ],
  },
];

function after(line: string): string {
  const game = new Xiangqi();
  for (const action of line.split(" ")) game.play(action);
  return game.fen();
}
