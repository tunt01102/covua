/**
 * The intermediate course: named openings, opening traps, middlegame tactics,
 * defence and the basic endgames. The learner plays White throughout, so the
 * defences Black chooses (Sicilian, French, King's Indian) are taught from the
 * other side of the board: how to meet them.
 *
 * Opening positions are built by playing the line (`after`), and every step is
 * checked by lessons.test.ts.
 */

import { START, after, mate, play, type Lesson } from "./lessonKit";

const OPEN_GAME = after("e4 e5 Nf3 Nc6");

export const INTERMEDIATE: readonly Lesson[] = [
  // ---------------------------------------------------------------- openings
  {
    id: "italian",
    chapter: "openings",
    title: { vi: "Khai cuộc Ý", en: "The Italian Game" },
    about: { vi: "Tốt e4, Mã f3, Tịnh c4: nhanh và tự nhiên", en: "e4, Nf3, Bc4: quick and natural" },
    intro: {
      vi: "Khai cuộc Ý là một trong những cách mở đầu lâu đời nhất. Trắng chiếm trung tâm, đưa Mã và Tịnh ra thật nhanh rồi nhập thành. Rất hợp với người mới học.",
      en: "The Italian Game is one of the oldest ways to start a game. White takes the centre, brings the knight and bishop out quickly, and castles. It suits a new player very well.",
    },
    steps: [
      play("Hãy bắt đầu bằng cách đẩy Tốt trước mặt Vua lên hai ô, tới ô e4.", "Begin by pushing the pawn in front of your king two squares, to e4.", "e2e4", { fen: START, reply: "e7e5" }),
      play("Đưa Mã ra ô f3, tấn công quân Tốt đen ở giữa bàn.", "Bring the knight out to f3, attacking the black pawn in the middle.", "g1f3", { reply: "b8c6" }),
      play("Đây là nước đặc trưng của Khai cuộc Ý: đưa Tịnh ra ô c4, nhắm vào ô f7 cạnh Vua đen.", "This is the move that names the Italian Game: bring the bishop to c4, aiming at f7 beside the black king.", "f1c4", { reply: "f8c5" }),
      play("Đẩy Tốt lên ô c3. Nước này chuẩn bị đẩy Tốt d lên chiếm trung tâm.", "Push the pawn to c3. This prepares to push the d-pawn and take the centre.", "c2c3", { reply: "g8f6" }),
      play("Quân Tốt e4 đang bị Mã đen tấn công. Hãy đẩy Tốt lên ô d3 để bảo vệ nó.", "Your pawn on e4 is attacked by the black knight. Push the pawn to d3 to protect it.", "d2d3", { reply: "d7d6" }),
      play("Cuối cùng, nhập thành để Vua an toàn: đi Vua tới ô g1. Bạn đã có một thế trận vững vàng.", "Finally, castle to make your king safe: move the king to g1. You have a solid position.", "e1g1"),
    ],
  },
  {
    id: "ruy-lopez",
    chapter: "openings",
    title: { vi: "Khai cuộc Tây Ban Nha", en: "The Ruy Lopez" },
    about: { vi: "Tịnh ra b5, gây sức ép lên quân Mã", en: "The bishop goes to b5 and presses on the knight" },
    intro: {
      vi: "Khai cuộc Tây Ban Nha còn gọi là Ruy Lopez. Các nhà vô địch thế giới rất hay dùng khai cuộc này. Trắng đưa Tịnh ra ô b5 để gây sức ép lên quân Mã đang bảo vệ Tốt đen.",
      en: "The Spanish Game is also called the Ruy Lopez. World champions play it very often. White brings the bishop to b5 to press on the knight that guards the black pawn.",
    },
    steps: [
      play("Hai bên đã đẩy Tốt và ra Mã. Hãy đưa Tịnh tới ô b5, tấn công quân Mã đen.", "Both sides have pushed a pawn and brought out a knight. Move the bishop to b5, attacking the black knight.", "f1b5", { fen: OPEN_GAME, reply: "a7a6" }),
      play("Tốt đen đuổi Tịnh. Đừng đổi quân vội: hãy lùi Tịnh về ô a4, vẫn nhìn vào quân Mã.", "The black pawn chases your bishop. Do not trade yet: step the bishop back to a4, still eyeing the knight.", "b5a4", { reply: "g8f6" }),
      play("Mã đen tấn công Tốt e4. Cứ bình tĩnh nhập thành: đi Vua tới ô g1.", "The black knight attacks your pawn on e4. Stay calm and castle: move the king to g1.", "e1g1", { reply: "f8e7" }),
      play("Bây giờ đưa Xe sang ô e1 để bảo vệ quân Tốt e4.", "Now bring the rook to e1 to protect the pawn on e4.", "f1e1", { reply: "b7b5" }),
      play("Tốt đen lại đuổi Tịnh. Hãy lùi Tịnh về ô b3. Từ đây nó nhắm thẳng vào ô f7.", "A black pawn chases the bishop again. Step it back to b3. From here it aims straight at f7.", "a4b3"),
    ],
  },
  {
    id: "scotch",
    chapter: "openings",
    title: { vi: "Khai cuộc Scotland", en: "The Scotch Game" },
    about: { vi: "Mở trung tâm ngay bằng Tốt d4", en: "Open the centre at once with d4" },
    intro: {
      vi: "Trong Khai cuộc Scotland, Trắng đẩy Tốt lên ô d4 thật sớm để mở trung tâm. Các quân của Trắng sẽ có nhiều đường thoáng để hoạt động.",
      en: "In the Scotch Game, White pushes the pawn to d4 very early to open the centre. White's pieces get plenty of open lines to work on.",
    },
    steps: [
      play("Hãy đẩy Tốt lên ô d4, thách thức quân Tốt đen ở trung tâm.", "Push the pawn to d4, challenging the black pawn in the centre.", "d2d4", { fen: OPEN_GAME, reply: "e5d4" }),
      play("Đen đã ăn Tốt. Hãy dùng Mã ăn lại ở ô d4.", "Black has captured the pawn. Take back on d4 with your knight.", "f3d4", { reply: "g8f6" }),
      play("Mã đen tấn công Tốt e4. Hãy đưa Mã còn lại ra ô c3 để bảo vệ.", "The black knight attacks your pawn on e4. Bring your other knight to c3 to protect it.", "b1c3", { reply: "f8b4" }),
      play("Tịnh đen đang ghim quân Mã ở c3. Hãy dùng Mã ở d4 ăn quân Mã đen ở ô c6.", "The black bishop pins your knight on c3. Use the knight on d4 to capture the black knight on c6.", "d4c6", { reply: "b7c6" }),
      play("Bây giờ đưa Tịnh ra ô d3, bảo vệ Tốt e4 và sẵn sàng nhập thành.", "Now bring the bishop to d3, protecting the pawn on e4 and getting ready to castle.", "f1d3"),
    ],
  },
  {
    id: "queens-gambit",
    chapter: "openings",
    title: { vi: "Gambit Hậu", en: "The Queen's Gambit" },
    about: { vi: "Tốt d4 rồi c4: tranh giành trung tâm", en: "d4 then c4: fighting for the centre" },
    intro: {
      vi: "Gambit Hậu bắt đầu bằng quân Tốt trước mặt Hậu. Trắng mời Đen ăn một quân Tốt ở cánh để kéo Tốt đen ra khỏi trung tâm. Đây là khai cuộc rất chắc chắn.",
      en: "The Queen's Gambit starts with the pawn in front of the queen. White offers a pawn on the wing to pull a black pawn away from the centre. It is a very solid opening.",
    },
    steps: [
      play("Đẩy Tốt trước mặt Hậu lên hai ô, tới ô d4.", "Push the pawn in front of your queen two squares, to d4.", "d2d4", { fen: START, reply: "d7d5" }),
      play("Bây giờ là nước gambit: đẩy Tốt lên ô c4, tấn công quân Tốt đen ở trung tâm.", "Now the gambit move: push the pawn to c4, attacking the black pawn in the centre.", "c2c4", { reply: "e7e6" }),
      play("Đen không ăn Tốt mà giữ vững trung tâm. Hãy đưa Mã ra ô c3, tăng sức ép lên ô d5.", "Black declines the pawn and holds the centre. Bring the knight to c3, adding pressure on d5.", "b1c3", { reply: "g8f6" }),
      play("Đưa Tịnh ra ô g5 để ghim quân Mã đen vào Hậu.", "Bring the bishop to g5, pinning the black knight to the queen.", "c1g5", { reply: "f8e7" }),
      play("Đẩy Tốt lên ô e3, mở đường cho quân Tịnh còn lại.", "Push the pawn to e3, opening the way for your other bishop.", "e2e3", { reply: "e8g8" }),
      play("Cuối cùng đưa Mã ra ô f3. Mọi quân của bạn đều đang hướng vào trung tâm.", "Finally bring the knight to f3. All your pieces now point at the centre.", "g1f3"),
    ],
  },
  {
    id: "london",
    chapter: "openings",
    title: { vi: "Hệ thống London", en: "The London System" },
    about: { vi: "Một cách dàn quân dùng được với mọi đối thủ", en: "One set-up that works against anything" },
    intro: {
      vi: "Hệ thống London rất dễ nhớ, vì Trắng gần như luôn dàn quân theo cùng một cách. Tốt d4, Tịnh ra f4, rồi Tốt e3 và Mã f3 tạo thành một khối vững chắc.",
      en: "The London System is easy to remember, because White sets up in nearly the same way every time. Pawn to d4, bishop to f4, then pawn to e3 and knight to f3 make a sturdy block.",
    },
    steps: [
      play("Đẩy Tốt lên ô d4.", "Push the pawn to d4.", "d2d4", { fen: START, reply: "d7d5" }),
      play("Đưa Tịnh ra ô f4 ngay, trước khi đẩy Tốt e. Đây là nước đặc trưng của Hệ thống London.", "Bring the bishop out to f4 at once, before you push the e-pawn. This is the move that marks the London System.", "c1f4", { reply: "g8f6" }),
      play("Đẩy Tốt lên ô e3 để giữ vững Tốt d4.", "Push the pawn to e3 to hold the pawn on d4 firmly.", "e2e3", { reply: "e7e6" }),
      play("Đưa Mã ra ô f3.", "Bring the knight to f3.", "g1f3", { reply: "f8d6" }),
      play("Tịnh đen muốn đổi quân Tịnh tốt của bạn. Hãy lùi Tịnh về ô g3.", "The black bishop wants to trade off your good bishop. Step your bishop back to g3.", "f4g3", { reply: "e8g8" }),
      play("Đưa quân Tịnh còn lại ra ô d3. Tiếp theo bạn sẽ nhập thành với một thế trận rất chắc.", "Bring your other bishop to d3. Next you will castle, with a very sound position.", "f1d3"),
    ],
  },
  {
    id: "sicilian",
    chapter: "openings",
    title: { vi: "Gặp Phòng thủ Sicilia", en: "Meeting the Sicilian Defence" },
    about: { vi: "Đen đáp Tốt c5: hãy mở trung tâm", en: "Black answers with c5: open the centre" },
    intro: {
      vi: "Phòng thủ Sicilia là cách chống lại Tốt e4 phổ biến nhất. Đen đẩy Tốt c5 để đánh vào trung tâm từ bên cánh. Bài này dạy bạn cách đối phó: mở trung tâm và ra quân thật nhanh.",
      en: "The Sicilian Defence is the most popular answer to the pawn on e4. Black pushes a pawn to c5 to hit the centre from the side. This lesson shows how to meet it: open the centre and bring your pieces out fast.",
    },
    steps: [
      play("Đẩy Tốt lên ô e4.", "Push the pawn to e4.", "e2e4", { fen: START, reply: "c7c5" }),
      play("Đen chọn Phòng thủ Sicilia. Hãy đưa Mã ra ô f3.", "Black chooses the Sicilian Defence. Bring the knight to f3.", "g1f3", { reply: "d7d6" }),
      play("Bây giờ mở trung tâm: đẩy Tốt lên ô d4.", "Now open the centre: push the pawn to d4.", "d2d4", { reply: "c5d4" }),
      play("Dùng Mã ăn lại ở ô d4. Quân Mã đứng giữa bàn rất mạnh.", "Take back on d4 with the knight. A knight in the middle of the board is very strong.", "f3d4", { reply: "g8f6" }),
      play("Tốt e4 đang bị tấn công. Hãy đưa Mã ra ô c3 để bảo vệ.", "Your pawn on e4 is under attack. Bring the knight to c3 to protect it.", "b1c3", { reply: "a7a6" }),
      play("Đưa Tịnh ra ô e2 và chuẩn bị nhập thành. Bạn ra quân nhanh hơn và có nhiều đất hơn.", "Bring the bishop to e2 and get ready to castle. You are ahead in development and have more space.", "f1e2"),
    ],
  },
  {
    id: "french",
    chapter: "openings",
    title: { vi: "Gặp Phòng thủ Pháp", en: "Meeting the French Defence" },
    about: { vi: "Đen đáp Tốt e6: đẩy Tốt chiếm đất", en: "Black answers with e6: push on and take space" },
    intro: {
      vi: "Trong Phòng thủ Pháp, Đen đẩy Tốt e6 rồi Tốt d5 để chống lại trung tâm của Trắng. Một cách đối phó đơn giản là đẩy Tốt e lên tiếp, chiếm thật nhiều đất.",
      en: "In the French Defence, Black plays a pawn to e6 and then d5 to fight White's centre. A simple way to meet it is to push the e-pawn on and take a lot of space.",
    },
    steps: [
      play("Đẩy Tốt lên ô e4.", "Push the pawn to e4.", "e2e4", { fen: START, reply: "e7e6" }),
      play("Đen chọn Phòng thủ Pháp. Hãy đẩy thêm Tốt lên ô d4 để có hai Tốt ở trung tâm.", "Black chooses the French Defence. Push another pawn to d4, so you have two pawns in the centre.", "d2d4", { reply: "d7d5" }),
      play("Tốt e4 bị tấn công. Hãy đẩy nó lên ô e5: quân Tốt này sẽ làm các quân đen rất chật chội.", "Your pawn on e4 is attacked. Push it on to e5: this pawn will leave the black pieces very cramped.", "e4e5", { reply: "c7c5" }),
      play("Đen đánh vào Tốt d4. Hãy đẩy Tốt lên ô c3 để chống đỡ cho nó.", "Black strikes at your pawn on d4. Push the pawn to c3 to prop it up.", "c2c3", { reply: "b8c6" }),
      play("Đưa Mã ra ô f3, thêm một quân bảo vệ Tốt d4.", "Bring the knight to f3, one more defender for the pawn on d4.", "g1f3", { reply: "d8b6" }),
      play("Đưa Tịnh ra ô e2 rồi nhập thành. Chuỗi Tốt của bạn chiếm rất nhiều đất.", "Bring the bishop to e2 and then castle. Your pawn chain holds a great deal of space.", "f1e2"),
    ],
  },
  {
    id: "kings-indian",
    chapter: "openings",
    title: { vi: "Gặp Phòng thủ Ấn Độ cổ", en: "Meeting the King's Indian Defence" },
    about: { vi: "Đen nhường trung tâm: hãy chiếm lấy", en: "Black gives up the centre: take it" },
    intro: {
      vi: "Trong Phòng thủ Ấn Độ cổ, Đen để Trắng chiếm trung tâm, rồi dùng Tịnh ở ô g7 đánh trả sau. Trắng nên nhận lấy trung tâm và ra quân thật gọn gàng.",
      en: "In the King's Indian Defence, Black lets White take the centre and plans to hit back later with a bishop on g7. White should accept the centre and bring the pieces out neatly.",
    },
    steps: [
      play("Đẩy Tốt lên ô d4.", "Push the pawn to d4.", "d2d4", { fen: START, reply: "g8f6" }),
      play("Đẩy Tốt lên ô c4 để chiếm thêm đất.", "Push the pawn to c4 to take more space.", "c2c4", { reply: "g7g6" }),
      play("Đưa Mã ra ô c3.", "Bring the knight to c3.", "b1c3", { reply: "f8g7" }),
      play("Đen chưa đụng tới trung tâm. Hãy đẩy Tốt lên ô e4: bạn có ba Tốt đứng giữa bàn.", "Black has not touched the centre. Push the pawn to e4: you have three pawns in the middle.", "e2e4", { reply: "d7d6" }),
      play("Đưa Mã ra ô f3.", "Bring the knight to f3.", "g1f3", { reply: "e8g8" }),
      play("Đưa Tịnh ra ô e2 và chuẩn bị nhập thành. Trung tâm lớn này là lợi thế của bạn.", "Bring the bishop to e2 and get ready to castle. This big centre is your advantage.", "f1e2"),
    ],
  },
  // ------------------------------------------------------------------- traps
  {
    id: "fools-mate",
    chapter: "traps",
    title: { vi: "Chiếu hết kẻ khờ", en: "The Fool's Mate" },
    about: { vi: "Vì sao không nên đẩy Tốt trước mặt Vua", en: "Why the pawns by the king should stay home" },
    intro: {
      vi: "Ván cờ ngắn nhất kết thúc chỉ sau vài nước, khi một bên đẩy các quân Tốt che cho Vua. Bài này cho bạn thấy điều gì xảy ra, để bạn không bao giờ mắc phải.",
      en: "The shortest game of chess ends after only a few moves, when one side pushes the pawns that shelter the king. This lesson shows what happens, so that it never happens to you.",
    },
    steps: [
      play("Đẩy Tốt lên ô e4, mở đường cho Hậu và Tịnh.", "Push the pawn to e4, opening lines for your queen and bishop.", "e2e4", { fen: START, reply: "f7f6" }),
      play("Đen vừa đẩy Tốt f, làm yếu Vua của mình. Cứ ra quân bình thường: đẩy Tốt lên ô d4.", "Black has pushed the f-pawn and weakened the king. Keep developing: push the pawn to d4.", "d2d4", { reply: "g7g5" }),
      mate(
        "Đen lại đẩy thêm Tốt g. Đường chéo tới Vua đen đã mở toang. Hãy dùng Hậu chiếu hết.",
        "Black has pushed the g-pawn as well. The diagonal to the black king is wide open. Give checkmate with your queen.",
        "d1h5",
      ),
    ],
  },
  {
    id: "scholars-mate",
    chapter: "traps",
    title: { vi: "Chiếu hết học trò", en: "The Scholar's Mate" },
    about: { vi: "Hậu và Tịnh cùng đánh vào ô f7", en: "Queen and bishop strike at f7" },
    intro: {
      vi: "Ô f7 là điểm yếu nhất của Đen lúc đầu ván, vì chỉ có Vua bảo vệ nó. Hậu và Tịnh cùng nhắm vào ô này có thể chiếu hết chỉ trong bốn nước. Đòn này chỉ thành công khi đối thủ sơ ý.",
      en: "The square f7 is Black's weakest point at the start, because only the king guards it. A queen and a bishop aimed at it can give checkmate in just four moves. The trick works only against a careless opponent.",
    },
    steps: [
      play("Đẩy Tốt lên ô e4.", "Push the pawn to e4.", "e2e4", { fen: START, reply: "e7e5" }),
      play("Đưa Hậu ra ô h5. Hậu nhắm vào ô f7 và cả quân Tốt e5.", "Bring the queen out to h5. She aims at f7 and at the pawn on e5 too.", "d1h5", { reply: "b8c6" }),
      play("Đưa Tịnh ra ô c4. Bây giờ cả Hậu lẫn Tịnh đều nhắm vào ô f7.", "Bring the bishop to c4. Now the queen and the bishop both aim at f7.", "f1c4", { reply: "g8f6" }),
      mate(
        "Đen tấn công Hậu mà quên bảo vệ ô f7. Hãy dùng Hậu ăn Tốt ở ô f7 để chiếu hết.",
        "Black attacks your queen but forgets to guard f7. Capture the pawn on f7 with your queen to give checkmate.",
        "h5f7",
      ),
    ],
  },
  {
    id: "defend-scholars",
    chapter: "traps",
    title: { vi: "Chống chiếu hết học trò", en: "Stopping the Scholar's Mate" },
    about: { vi: "Bảo vệ ô f2 rồi đuổi Hậu đi", en: "Guard f2, then chase the queen away" },
    intro: {
      vi: "Bây giờ đối thủ dùng đòn chiếu hết học trò với bạn. Đừng lo: chỉ cần bảo vệ điểm yếu cạnh Vua, rồi ra quân và đuổi Hậu của họ đi. Hậu ra trận quá sớm sẽ mất rất nhiều thời gian.",
      en: "Now your opponent tries the Scholar's Mate on you. Do not worry: guard the weak spot beside your king, then bring your pieces out and chase their queen away. A queen that comes out too early loses a lot of time.",
    },
    steps: [
      play(
        "Hậu và Tịnh đen cùng nhắm vào ô f2, doạ chiếu hết ngay. Hãy đưa Hậu tới ô e2 để bảo vệ ô f2.",
        "The black queen and bishop both aim at f2 and threaten checkmate at once. Move your queen to e2 to guard f2.",
        "d1e2",
        { fen: after("e4 e5 Nc3 Bc5 Bc4 Qh4"), reply: "g8f6" },
      ),
      play(
        "Mối nguy đã qua. Bây giờ hãy đưa Mã ra ô f3: vừa ra quân, vừa tấn công Hậu đen.",
        "The danger is over. Now bring the knight to f3: it develops a piece and attacks the black queen.",
        "g1f3",
      ),
    ],
  },
  {
    id: "legals-mate",
    chapter: "traps",
    title: { vi: "Bẫy Légal", en: "Légal's Mate" },
    about: { vi: "Thí Hậu để chiếu hết bằng ba quân nhẹ", en: "Give up the queen, mate with three small pieces" },
    intro: {
      vi: "Bẫy Légal đã hơn hai trăm năm tuổi. Trắng để mất Hậu, nhưng hai quân Mã và một quân Tịnh cùng nhau chiếu hết Vua đen. Bài học ở đây: chiếu hết quan trọng hơn mọi quân cờ.",
      en: "Légal's trap is more than two hundred years old. White lets the queen go, but two knights and a bishop together give checkmate. The lesson: checkmate matters more than any piece.",
    },
    steps: [
      play(
        "Tịnh đen đang ghim quân Mã vào Hậu. Cứ đi quân Mã đó: hãy ăn Tốt ở ô e5!",
        "The black bishop pins your knight to the queen. Move that knight anyway: capture the pawn on e5!",
        "f3e5",
        { fen: after("e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6"), reply: "g4d1" },
      ),
      play(
        "Đen đã ăn Hậu. Đừng tiếc: hãy dùng Tịnh ăn Tốt ở ô f7 để chiếu.",
        "Black has taken your queen. Do not mind: capture the pawn on f7 with your bishop, giving check.",
        "c4f7",
        { reply: "e8e7" },
      ),
      mate("Vua đen chỉ còn một ô để đứng. Hãy nhảy Mã để chiếu hết.", "The black king has only one square to stand on. Jump with a knight to give checkmate.", "c3d5"),
    ],
  },
  {
    id: "fried-liver",
    chapter: "traps",
    title: { vi: "Đòn tấn công Gan Rán", en: "The Fried Liver Attack" },
    about: { vi: "Thí Mã ở f7 để lôi Vua đen ra giữa bàn", en: "A knight sacrifice on f7 drags the king out" },
    intro: {
      vi: "Đòn tấn công này có cái tên rất lạ: Gan Rán. Trắng thí một quân Mã ở ô f7 để kéo Vua đen ra giữa bàn cờ, nơi nó bị tấn công từ mọi phía.",
      en: "This attack has a strange name: the Fried Liver. White gives up a knight on f7 to drag the black king into the middle of the board, where it is attacked from every side.",
    },
    steps: [
      play(
        "Hãy nhảy Mã lên ô g5. Mã và Tịnh cùng nhắm vào ô f7.",
        "Jump the knight to g5. The knight and the bishop both aim at f7.",
        "f3g5",
        { fen: after("e4 e5 Nf3 Nc6 Bc4 Nf6"), reply: "d7d5" },
      ),
      play("Đen đẩy Tốt để chắn đường Tịnh. Hãy dùng Tốt ăn quân Tốt đó.", "Black pushes a pawn to block your bishop. Capture that pawn with your pawn.", "e4d5", { reply: "f6d5" }),
      play(
        "Đen ăn lại bằng Mã, và đó là sai lầm. Hãy thí Mã: ăn Tốt ở ô f7!",
        "Black takes back with the knight, and that is a mistake. Sacrifice the knight: capture the pawn on f7!",
        "g5f7",
        { reply: "e8f7" },
      ),
      play(
        "Vua đen buộc phải ăn Mã. Bây giờ đưa Hậu tới ô f3 để chiếu, đồng thời tấn công quân Mã đen ở giữa bàn.",
        "The black king had to take the knight. Now bring the queen to f3 with check, attacking the black knight in the middle as well.",
        "d1f3",
        { reply: "f7e6" },
      ),
      play(
        "Vua đen phải bước ra giữa bàn để giữ quân Mã. Hãy đưa Mã ra ô c3, thêm một quân tấn công nữa.",
        "The black king must walk into the middle to hold on to the knight. Bring your knight to c3, one more attacker.",
        "b1c3",
      ),
    ],
  },
  // --------------------------------------------------------- middlegame tactics
  {
    id: "discovered",
    chapter: "tactics2",
    title: { vi: "Đòn tấn công mở", en: "The Discovered Attack" },
    about: { vi: "Một quân tránh ra, quân đứng sau tấn công", en: "One piece steps aside, the one behind attacks" },
    intro: {
      vi: "Khi một quân tránh ra khỏi đường đi của quân đứng sau nó, quân đứng sau bỗng tấn công được. Đó là đòn tấn công mở. Quân vừa tránh ra có thể tự do đi bắt một quân khác.",
      en: "When a piece steps out of the way of a piece behind it, the piece behind suddenly attacks. That is a discovered attack. The piece that stepped aside is free to go after something else.",
    },
    steps: [
      play(
        "Quân Mã đang che đường của Xe. Hãy nhảy Mã tới ô c5: Xe sẽ chiếu Vua đen, còn Mã tấn công Hậu đen.",
        "The knight is standing in the rook's way. Jump the knight to c5: the rook gives check to the black king, and the knight attacks the black queen.",
        "e4c5",
        { fen: "4k3/8/q7/8/4N3/8/8/4R1K1 w - - 0 1", reply: "e8d8" },
      ),
      play("Vua đen phải tránh nước chiếu trước. Hãy ăn Hậu đen.", "The black king had to deal with the check first. Capture the black queen.", "c5a6"),
    ],
  },
  {
    id: "double-check",
    chapter: "tactics2",
    title: { vi: "Chiếu đôi", en: "The Double Check" },
    about: { vi: "Hai quân cùng chiếu: Vua buộc phải chạy", en: "Two pieces give check: the king must run" },
    intro: {
      vi: "Chiếu đôi là khi hai quân cùng chiếu Vua một lúc. Đối thủ không thể vừa chắn vừa ăn cả hai quân, nên Vua buộc phải chạy. Đây là nước chiếu mạnh nhất trong cờ vua.",
      en: "A double check is when two pieces give check at the same time. The opponent cannot block or capture both, so the king has to run. It is the strongest check in chess.",
    },
    steps: [
      mate(
        "Hãy di chuyển quân Tịnh sao cho cả Tịnh lẫn Xe đứng sau nó cùng chiếu Vua đen. Vua đen sẽ không còn ô nào để chạy.",
        "Move the bishop so that both the bishop and the rook behind it give check to the black king. The king will have no square left to run to.",
        "e4g6",
        "3qkb2/8/8/8/4B3/8/8/3RR1K1 w - - 0 1",
      ),
      play(
        "Đây là một ván cờ nổi tiếng. Hãy thí Hậu: đưa Hậu tới ô d8 để chiếu!",
        "This comes from a famous game. Sacrifice the queen: move her to d8 with check!",
        "d3d8",
        { fen: after("e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4"), reply: "e8d8" },
      ),
      play(
        "Vua đen phải ăn Hậu. Bây giờ đưa Tịnh tới ô g5: Tịnh chiếu, và Xe đứng sau cũng chiếu. Đó là chiếu đôi.",
        "The black king had to take the queen. Now move the bishop to g5: the bishop gives check, and so does the rook behind it. That is a double check.",
        "d2g5",
        { reply: "d8c7" },
      ),
      mate("Vua đen chạy sang bên cạnh. Hãy dùng Tịnh chiếu hết.", "The black king steps to the side. Give checkmate with the bishop.", "g5d8"),
    ],
  },
  {
    id: "remove-defender",
    chapter: "tactics2",
    title: { vi: "Loại bỏ quân bảo vệ", en: "Removing the Defender" },
    about: { vi: "Ăn quân canh giữ trước, rồi ăn quân được canh", en: "Take the guard first, then what it guarded" },
    intro: {
      vi: "Một quân cờ được bảo vệ thì chưa ăn được. Nhưng nếu bạn ăn mất quân đang bảo vệ nó, nó sẽ trơ trọi. Đòn này gọi là loại bỏ quân bảo vệ.",
      en: "A piece that is guarded cannot be taken yet. But if you capture the piece that guards it, it is left all alone. This is called removing the defender.",
    },
    steps: [
      play(
        "Quân Tịnh đen ở giữa bàn chỉ được một quân Mã bảo vệ. Hãy dùng Tịnh của bạn ăn quân Mã đó.",
        "The black bishop in the middle is guarded only by a knight. Capture that knight with your bishop.",
        "g5f6",
        { fen: "6k1/5ppp/5n2/3b2B1/8/8/5PPP/3R2K1 w - - 0 1", reply: "g7f6" },
      ),
      play("Quân Tịnh đen không còn ai bảo vệ. Hãy dùng Xe ăn nó.", "The black bishop has no guard left. Capture it with your rook.", "d1d5"),
    ],
  },
  {
    id: "deflection",
    chapter: "tactics2",
    title: { vi: "Đánh lạc hướng", en: "Deflection" },
    about: { vi: "Kéo quân phòng thủ rời khỏi vị trí", en: "Pull a defender away from its post" },
    intro: {
      vi: "Đôi khi chỉ một quân cờ đang chặn đứng đòn tấn công của bạn. Hãy buộc nó phải rời vị trí, kể cả khi phải thí quân. Đó là đòn đánh lạc hướng.",
      en: "Sometimes a single piece is all that holds back your attack. Force it to leave its post, even at the cost of a piece. That is deflection.",
    },
    steps: [
      play(
        "Hậu của bạn muốn chiếu hết ở ô g7, nhưng Hậu đen đang canh ô đó. Hãy đưa Xe lên tận ô e8 để kéo Hậu đen đi.",
        "Your queen wants to give checkmate on g7, but the black queen guards that square. Move the rook all the way to e8 to pull the black queen away.",
        "e1e8",
        { fen: "5qk1/5p1p/5PpQ/8/8/8/5PPP/4R1K1 w - - 0 1", reply: "f8e8" },
      ),
      mate("Hậu đen đã bị kéo khỏi vị trí. Hãy chiếu hết.", "The black queen has been pulled away. Give checkmate.", "h6g7"),
    ],
  },
  {
    id: "decoy",
    chapter: "tactics2",
    title: { vi: "Dụ quân vào bẫy", en: "The Decoy" },
    about: { vi: "Thí quân để kéo Vua vào ô xấu", en: "A sacrifice lures the king onto a bad square" },
    intro: {
      vi: "Trong đòn dụ quân, bạn thí một quân để kéo quân của đối thủ, thường là Vua, vào đúng ô mà bạn muốn. Ở ô đó, một đòn chiến thuật đang chờ sẵn.",
      en: "In a decoy, you give up a piece to drag an enemy piece, usually the king, onto exactly the square you want. On that square a tactic is waiting.",
    },
    steps: [
      play(
        "Hãy thí Xe: đưa Xe lên ô h8 để chiếu. Vua đen chỉ còn cách ăn nó.",
        "Sacrifice the rook: move it up to h8 with check. The black king can only capture it.",
        "h1h8",
        { fen: "3q2k1/6p1/8/4N3/8/8/5PP1/6KR w - - 0 1", reply: "g8h8" },
      ),
      play(
        "Vua đen đã bị kéo vào góc. Bây giờ nhảy Mã tới ô f7: vừa chiếu Vua, vừa tấn công Hậu.",
        "The black king has been dragged into the corner. Now jump the knight to f7: it checks the king and attacks the queen.",
        "e5f7",
        { reply: "h8g8" },
      ),
      play("Hãy ăn Hậu đen. Bạn đã đổi một Xe lấy một Hậu.", "Capture the black queen. You have traded a rook for a queen.", "f7d8"),
    ],
  },
  {
    id: "pin-attack",
    chapter: "tactics2",
    title: { vi: "Tấn công quân bị ghim", en: "Attacking the Pinned Piece" },
    about: { vi: "Quân bị ghim không chạy được: hãy đánh thêm", en: "A pinned piece cannot run: hit it again" },
    intro: {
      vi: "Một quân bị ghim thì không thể di chuyển. Vậy hãy tấn công nó thêm lần nữa, tốt nhất là bằng một quân Tốt. Quân bị ghim sẽ không thoát được.",
      en: "A pinned piece cannot move. So attack it once more, best of all with a pawn. The pinned piece will not get away.",
    },
    steps: [
      play(
        "Quân Mã đen đang bị Xe của bạn ghim vào Vua. Hãy đẩy Tốt lên để tấn công quân Mã.",
        "The black knight is pinned to its king by your rook. Push your pawn up to attack the knight.",
        "d4d5",
        { fen: "4k3/5p2/4n3/8/3P4/8/8/4R1K1 w - - 0 1", reply: "f7f6" },
      ),
      play("Quân Mã vẫn không chạy được. Hãy dùng Tốt ăn nó.", "The knight still cannot run. Capture it with the pawn.", "d5e6"),
    ],
  },
  // ----------------------------------------------------------------- defence
  {
    id: "save-piece",
    chapter: "defence",
    title: { vi: "Cứu quân bị tấn công", en: "Saving an Attacked Piece" },
    about: { vi: "Ba cách: chạy đi, bảo vệ, hoặc ăn quân tấn công", en: "Three ways: move it, guard it, or take the attacker" },
    intro: {
      vi: "Khi một quân của bạn bị tấn công, đừng hoảng. Bạn có ba cách cứu nó: cho nó chạy đi, dùng quân khác bảo vệ nó, hoặc ăn luôn quân đang tấn công.",
      en: "When one of your pieces is attacked, do not panic. There are three ways to save it: move it away, guard it with another piece, or capture the attacker.",
    },
    steps: [
      {
        fen: "4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1",
        say: {
          vi: "Cách thứ nhất: chạy đi. Quân Tốt đen đang tấn công Mã của bạn. Hãy đưa Mã tới một ô khác.",
          en: "The first way: move away. The black pawn attacks your knight. Move the knight to another square.",
        },
        goal: { kind: "piece", piece: "n" },
        hint: ["e4", "c3"],
      },
      play(
        "Cách thứ hai: bảo vệ. Xe đen đang tấn công Mã của bạn. Hãy đẩy Tốt lên ô d3 để bảo vệ quân Mã.",
        "The second way: guard it. The black rook attacks your knight. Push the pawn to d3 to protect the knight.",
        "d2d3",
        { fen: "4k3/8/8/8/1r2N3/8/3P4/4K3 w - - 0 1" },
      ),
      play(
        "Cách thứ ba: ăn quân tấn công. Mã đen đang tấn công Xe của bạn. Hãy dùng Tịnh ăn quân Mã đó.",
        "The third way: take the attacker. The black knight attacks your rook. Capture that knight with your bishop.",
        "e2c4",
        { fen: "4k3/8/8/8/2n5/8/1R2B3/4K3 w - - 0 1" },
      ),
    ],
  },
  {
    id: "escape-square",
    chapter: "defence",
    title: { vi: "Mở lối thoát cho Vua", en: "An Escape Square for the King" },
    about: { vi: "Đẩy một Tốt để tránh bị chiếu hết hàng cuối", en: "Push one pawn to avoid the back-rank mate" },
    intro: {
      vi: "Bạn đã học đòn chiếu hết hàng cuối. Cách phòng thủ rất đơn giản: đẩy một quân Tốt trước mặt Vua lên một ô, để Vua có lối thoát. Nhiều kỳ thủ gọi đó là mở cửa sổ cho Vua.",
      en: "You have learned the back-rank mate. The defence is very simple: push one of the pawns in front of your king up a square, so the king has a way out. Many players call it giving the king some air.",
    },
    steps: [
      play(
        "Xe đen doạ xuống hàng cuối chiếu hết. Hãy đẩy Tốt lên ô h3 để mở lối thoát cho Vua.",
        "The black rook threatens to come down to your last row with checkmate. Push the pawn to h3 to give your king a way out.",
        "h2h3",
        { fen: "4r1k1/5ppp/8/8/8/8/1Q3PPP/6K1 w - - 0 1", also: ["g2g3", "h2h4", "g2g4"] },
      ),
    ],
  },
  {
    id: "trade-ahead",
    chapter: "defence",
    title: { vi: "Hơn quân thì đổi quân", en: "Trade When You Are Ahead" },
    about: { vi: "Đổi bớt quân để ván thắng dễ dàng hơn", en: "Fewer pieces make a won game easier" },
    intro: {
      vi: "Khi bạn đang hơn quân, hãy đổi bớt quân, nhất là đổi Hậu. Bàn cờ càng ít quân thì đối thủ càng ít cơ hội phản công, và quân hơn của bạn càng mạnh.",
      en: "When you are ahead in pieces, trade pieces off, and queens most of all. The fewer pieces on the board, the fewer chances your opponent has to hit back, and the more your extra piece counts.",
    },
    steps: [
      play(
        "Bạn đang hơn một quân Tịnh. Hãy đổi Hậu: dùng Hậu của bạn ăn Hậu đen.",
        "You are a bishop ahead. Trade queens: capture the black queen with yours.",
        "d1d5",
        { fen: "3r2k1/5pp1/7p/3q4/8/8/5PPP/R2Q1BK1 w - - 0 1", reply: "d8d5" },
      ),
      play(
        "Một ván khác. Bạn vẫn hơn một quân Tịnh. Hãy đổi nốt quân Xe: dùng Xe của bạn ăn Xe đen.",
        "Another game. Again you are a bishop ahead. Trade off the rooks too: capture the black rook with yours.",
        "d1d4",
        { fen: "6k1/5ppp/8/4p3/3r4/8/5PPP/3R1BK1 w - - 0 1" },
      ),
    ],
  },
  {
    id: "perpetual",
    chapter: "defence",
    title: { vi: "Chiếu mãi để hoà", en: "Perpetual Check" },
    about: { vi: "Đang thua vẫn cứu được nửa điểm", en: "Save half a point from a lost game" },
    intro: {
      vi: "Khi bạn kém quân và sắp thua, vẫn còn một cách cứu ván cờ: chiếu Vua đối thủ liên tục, không cho họ kịp làm gì. Nếu thế cờ lặp lại ba lần, ván cờ hoà.",
      en: "When you are behind and about to lose, there is still a way to save the game: keep checking the enemy king so they never get time for anything else. If the position comes up three times, the game is a draw.",
    },
    steps: [
      play(
        "Hai quân Xe đen sắp chiếu hết bạn. Đừng phòng thủ: hãy đưa Hậu tới ô g5 để chiếu Vua đen.",
        "The two black rooks are about to checkmate you. Do not defend: move your queen to g5 and give check.",
        "d5g5",
        { fen: "6k1/5p1p/8/3Q4/8/7P/rr4PK/8 w - - 0 1", reply: "g8h8" },
      ),
      play("Vua đen chạy vào góc. Hãy chiếu tiếp: đưa Hậu tới ô f6.", "The black king runs into the corner. Check again: move the queen to f6.", "g5f6", { reply: "h8g8" }),
      play(
        "Vua đen quay lại chỗ cũ. Hãy lại chiếu ở ô g5. Cứ chiếu qua lại như vậy, Đen không thoát được và ván cờ hoà.",
        "The black king comes back to where it was. Check on g5 again. Keep checking back and forth like this: Black cannot escape and the game is a draw.",
        "f6g5",
      ),
    ],
  },
  {
    id: "stalemate-trick",
    chapter: "defence",
    title: { vi: "Thí quân để hoà", en: "The Stalemate Trick" },
    about: { vi: "Vua hết đường đi: thí nốt quân cuối cùng", en: "No king moves left: give away the last piece" },
    intro: {
      vi: "Bạn còn nhớ thế hết nước đi là hoà chứ? Khi đang thua, bạn có thể tự tạo ra thế đó. Nếu Vua của bạn không còn ô nào để đi, hãy thí nốt quân cuối cùng.",
      en: "Do you remember that stalemate is a draw? When you are losing, you can make one yourself. If your king has no square left to go to, give away your last piece.",
    },
    steps: [
      play(
        "Vua của bạn không còn nước đi nào, và bạn kém rất nhiều quân. Hãy đưa Hậu xuống ô g3 để chiếu: Vua đen buộc phải ăn, và ván cờ hoà vì bạn hết nước đi.",
        "Your king has no move at all, and you are far behind. Move the queen down to g3 with check: the black king has to take her, and the game is drawn because you have no move.",
        "g6g3",
        { fen: "r4r2/8/6Q1/2b5/8/7k/8/7K w - - 0 1" },
      ),
    ],
  },
  // ------------------------------------------------------------ basic endgames
  {
    id: "queen-mate",
    chapter: "endgame",
    title: { vi: "Chiếu hết bằng Vua và Hậu", en: "Mate with King and Queen" },
    about: { vi: "Dồn Vua đen ra mép bàn rồi chiếu hết", en: "Drive the king to the edge, then mate" },
    intro: {
      vi: "Còn Vua và Hậu đấu với một mình Vua là bạn phải thắng. Cách làm: dùng Hậu dồn Vua đen ra mép bàn, đưa Vua của bạn tới gần, rồi chiếu hết. Nhớ đừng để đối thủ hết nước đi.",
      en: "With a king and a queen against a lone king, you must win. The method: use the queen to drive the black king to the edge, bring your own king close, then give checkmate. Remember not to leave your opponent without a move.",
    },
    steps: [
      mate(
        "Vua đen đã ở mép bàn, và Vua của bạn đứng ngay đối diện. Hãy đưa Hậu lên hàng cuối để chiếu hết.",
        "The black king is on the edge, and your king stands right opposite it. Bring the queen to the last row to give checkmate.",
        "a1a8",
        "5k2/8/5K2/8/8/8/8/Q7 w - - 0 1",
      ),
      play(
        "Lần này chưa chiếu hết ngay được. Hãy đưa Hậu tới ô a7 để nhốt Vua đen ở hàng cuối.",
        "This time there is no checkmate yet. Move the queen to a7 to shut the black king in on the last row.",
        "a1a7",
        { fen: "6k1/8/5K2/8/8/8/8/Q7 w - - 0 1", reply: "g8h8" },
      ),
      mate(
        "Vua đen chỉ còn đi qua đi lại ở hàng cuối. Hãy đặt Hậu ngay trước mặt Vua đen, có Vua của bạn bảo vệ, để chiếu hết.",
        "The black king can only shuffle along the last row. Put your queen right in front of it, guarded by your king, to give checkmate.",
        "a7g7",
      ),
    ],
  },
  {
    id: "rook-mate",
    chapter: "endgame",
    title: { vi: "Chiếu hết bằng Vua và Xe", en: "Mate with King and Rook" },
    about: { vi: "Vua đối Vua, Xe chiếu ở mép bàn", en: "Kings face to face, the rook mates on the edge" },
    intro: {
      vi: "Vua và Xe cũng đủ để chiếu hết. Bí quyết là thế đối Vua: khi hai Vua đứng đối diện nhau và Vua đen ở mép bàn, quân Xe chiếu dọc theo mép bàn là chiếu hết.",
      en: "A king and a rook are also enough to give checkmate. The secret is to bring the kings face to face: when they stand opposite each other and the black king is on the edge, a rook check along the edge is checkmate.",
    },
    steps: [
      mate(
        "Hai Vua đang đứng đối diện nhau, và Vua đen ở mép bàn. Hãy đưa Xe lên hàng cuối để chiếu hết.",
        "The kings stand face to face, and the black king is on the edge. Bring the rook to the last row to give checkmate.",
        "a1a8",
        "4k3/8/4K3/8/8/8/8/R7 w - - 0 1",
      ),
      play(
        "Hai Vua chưa đối diện nhau. Hãy đưa Xe sang ô h1: Vua đen chỉ còn một nước, và phải bước tới đối diện Vua của bạn.",
        "The kings are not face to face yet. Move the rook across to h1: the black king has only one move, and must step in front of your king.",
        "a1h1",
        { fen: "6k1/8/5K2/8/8/8/8/R7 w - - 0 1", reply: "g8f8" },
      ),
      mate("Bây giờ hai Vua đã đối diện nhau. Hãy chiếu hết bằng Xe.", "Now the kings are face to face. Give checkmate with the rook.", "h1h8"),
    ],
  },
  {
    id: "pawn-square",
    chapter: "endgame",
    title: { vi: "Quy tắc hình vuông", en: "The Rule of the Square" },
    about: { vi: "Vua đen có đuổi kịp quân Tốt không?", en: "Can the king catch the pawn?" },
    intro: {
      vi: "Trong tàn cuộc, một quân Tốt chạy về đích có thể quyết định cả ván cờ. Hãy tưởng tượng một hình vuông từ quân Tốt tới hàng cuối. Nếu Vua đối thủ không bước vào được hình vuông đó, quân Tốt sẽ phong Hậu.",
      en: "In the endgame, one pawn running home can decide the whole game. Picture a square from the pawn up to the last row. If the enemy king cannot step inside that square, the pawn will become a queen.",
    },
    steps: [
      play(
        "Vua đen ở quá xa, nằm ngoài hình vuông của quân Tốt. Vua của bạn không cần giúp: cứ đẩy Tốt lên.",
        "The black king is too far away, outside the pawn's square. Your king need not help: just push the pawn.",
        "a4a5",
        { fen: "8/8/8/8/P4k2/8/8/K7 w - - 0 1", reply: "f4e5" },
      ),
      play("Vua đen đuổi theo nhưng vẫn chậm một bước. Đẩy Tốt tiếp.", "The black king gives chase but is still one step too slow. Push the pawn again.", "a5a6", { reply: "e5d6" }),
      play("Đẩy Tốt tiếp. Chỉ còn một ô nữa.", "Push the pawn again. Only one square to go.", "a6a7", { reply: "d6c7" }),
      play("Vua đen không kịp. Hãy đẩy Tốt lên hàng cuối và phong Hậu.", "The black king is too late. Push the pawn to the last row and make a queen.", "a7a8q"),
    ],
  },
  {
    id: "opposition",
    chapter: "endgame",
    title: { vi: "Thế đối Vua", en: "The Opposition" },
    about: { vi: "Vua dẫn đường cho Tốt phong Hậu", en: "The king leads its pawn home" },
    intro: {
      vi: "Khi chỉ còn Vua và một Tốt, Vua của bạn phải đi trước dẫn đường cho Tốt. Hai Vua đứng đối diện nhau, cách một ô, gọi là thế đối Vua. Bên nào phải đi thì bên đó phải nhường đường.",
      en: "With only a king and a pawn left, your king must walk ahead and lead the pawn. Two kings facing each other with one square between them are in opposition. Whoever has to move must give way.",
    },
    steps: [
      play(
        "Hai Vua đang đối diện nhau và tới lượt bạn đi, tức là bạn phải nhường. Nhưng bạn còn một nước Tốt để dành: hãy đẩy Tốt lên ô e4, và bây giờ Đen mới là bên phải nhường.",
        "The kings face each other and it is your move, so you would have to give way. But you have a pawn move in hand: push the pawn to e4, and now it is Black who must give way.",
        "e3e4",
        { fen: "8/4k3/8/4K3/8/4P3/8/8 w - - 0 1", reply: "e7d7" },
      ),
      play("Vua đen tránh sang một bên. Hãy đưa Vua của bạn tiến lên phía bên kia, tới ô f6.", "The black king steps to one side. Advance your king on the other side, to f6.", "e5f6", { reply: "d7e8" }),
      play("Hãy đưa Vua tới ô e6, đối diện Vua đen một lần nữa.", "Move your king to e6, facing the black king once more.", "f6e6", { reply: "e8d8" }),
      play(
        "Vua đen lại phải nhường. Hãy đưa Vua tới ô f7. Từ đây Vua của bạn canh mọi ô trên đường quân Tốt tiến lên phong Hậu.",
        "The black king has to give way again. Move your king to f7. From here your king guards every square on the pawn's road to becoming a queen.",
        "e6f7",
      ),
    ],
  },
];
