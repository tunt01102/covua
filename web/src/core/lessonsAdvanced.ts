/**
 * The advanced course: attacking patterns, middlegame strategy and the
 * theoretical endgames. Every step is checked by lessons.test.ts.
 */

import { mate, play, type Lesson } from "./lessonKit";

export const ADVANCED: readonly Lesson[] = [
  // ------------------------------------------------------------------ attack
  {
    id: "battery",
    chapter: "attack",
    title: { vi: "Hậu và Tịnh nhắm vào h7", en: "Queen and Bishop Against h7" },
    about: { vi: "Hai quân trên một đường chéo, chĩa vào Vua", en: "Two pieces on one diagonal, pointed at the king" },
    intro: {
      vi: "Khi Hậu và Tịnh đứng trên cùng một đường chéo, chúng cộng sức mạnh lại. Nếu đường chéo đó chĩa vào ô h7 cạnh Vua đen đã nhập thành, đòn chiếu hết có thể tới rất nhanh.",
      en: "When a queen and a bishop stand on the same diagonal, they add their power together. If that diagonal points at h7, beside a castled black king, checkmate can come very fast.",
    },
    steps: [
      mate(
        "Hậu đứng trước, Tịnh đứng sau, cùng nhắm vào ô h7. Chỉ có Vua đen bảo vệ ô đó. Hãy chiếu hết.",
        "The queen stands in front and the bishop behind, both aimed at h7. Only the black king guards that square. Give checkmate.",
        "d3h7",
        "r4rk1/ppp1qppp/8/8/8/3Q4/PPB2PPP/R4RK1 w - - 0 1",
      ),
      play(
        "Lần này quân Mã đen đang canh ô h7. Hãy loại bỏ nó trước: dùng Tịnh ăn quân Mã.",
        "This time a black knight guards h7. Remove it first: capture the knight with your bishop.",
        "g5f6",
        { fen: "r4rk1/ppp1qppp/5n2/6B1/8/3Q4/PPB2PPP/R4RK1 w - - 0 1", reply: "e7f6" },
      ),
      mate("Quân canh giữ đã mất. Hãy chiếu hết ở ô h7.", "The guard is gone. Give checkmate on h7.", "d3h7"),
    ],
  },
  {
    id: "mate-nets",
    chapter: "attack",
    title: { vi: "Bốn thế chiếu hết nên thuộc", en: "Four Mating Patterns to Know" },
    about: { vi: "Ả Rập, Anastasia, Boden và cầu vai", en: "Arabian, Anastasia, Boden and the epaulette" },
    intro: {
      vi: "Các kỳ thủ giỏi không tính lại từ đầu mỗi lần chiếu hết. Họ thuộc sẵn những thế cờ mẫu. Bài này giới thiệu bốn thế chiếu hết nổi tiếng. Mỗi thế chỉ cần một nước.",
      en: "Strong players do not work out every checkmate from scratch. They know the patterns by heart. This lesson shows four famous ones. Each takes a single move.",
    },
    steps: [
      mate(
        "Thế chiếu hết Ả Rập: Mã và Xe phối hợp ở góc bàn. Quân Mã canh ô thoát của Vua, và bảo vệ luôn quân Xe. Hãy chiếu hết bằng Xe.",
        "The Arabian mate: a knight and a rook work together in the corner. The knight covers the king's escape square and guards the rook too. Give checkmate with the rook.",
        "a7h7",
        "7k/R7/5N2/8/8/8/8/6K1 w - - 0 1",
      ),
      mate(
        "Thế chiếu hết Anastasia: quân Mã canh hai ô bên cạnh Vua, còn quân Tốt đen chắn mất lối thoát. Hãy đưa Xe sang cột h để chiếu hết.",
        "Anastasia's mate: the knight covers two squares beside the king, and a black pawn blocks the way out. Bring the rook over to the h-file to give checkmate.",
        "d1h1",
        "8/4N1pk/8/8/8/8/8/K2R4 w - - 0 1",
      ),
      mate(
        "Thế chiếu hết Boden: hai quân Tịnh bắn chéo nhau. Một Tịnh đã canh các ô thoát. Hãy dùng Tịnh còn lại chiếu hết.",
        "Boden's mate: two bishops fire across each other. One bishop already covers the escape squares. Give checkmate with the other one.",
        "e2a6",
        "2kr4/p2n4/2p5/8/5B2/8/4B3/6K1 w - - 0 1",
      ),
      mate(
        "Thế chiếu hết cầu vai: hai quân Xe đen đứng hai bên Vua như hai cái cầu vai, chắn hết lối thoát. Hãy dùng Hậu chiếu hết.",
        "The epaulette mate: two black rooks stand beside their king like shoulder pieces and block its way out. Give checkmate with the queen.",
        "b3e6",
        "3rkr2/8/8/8/8/1Q6/8/6K1 w - - 0 1",
      ),
    ],
  },
  {
    id: "smothered",
    chapter: "attack",
    title: { vi: "Chiếu hết ngạt", en: "The Smothered Mate" },
    about: { vi: "Thí Hậu, rồi một quân Mã chiếu hết", en: "Give up the queen, then one knight mates" },
    intro: {
      vi: "Chiếu hết ngạt là một trong những đòn đẹp nhất của cờ vua. Vua đen bị chính các quân của mình vây kín, không còn chỗ thở, và một quân Mã nhảy vào chiếu hết.",
      en: "The smothered mate is one of the most beautiful ideas in chess. The black king is hemmed in by its own pieces, with no room to breathe, and a single knight jumps in to give checkmate.",
    },
    steps: [
      play(
        "Hãy thí Hậu: đưa Hậu lên ô g8 để chiếu! Vua đen không ăn được vì quân Mã bảo vệ Hậu, nên Xe đen buộc phải ăn.",
        "Sacrifice the queen: move her up to g8 with check! The black king cannot take, because your knight guards the queen, so the black rook has to.",
        "c4g8",
        { fen: "5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1", reply: "f8g8" },
      ),
      mate(
        "Vua đen đã bị các quân của mình vây kín. Hãy nhảy Mã để chiếu hết.",
        "The black king is now walled in by its own pieces. Jump with the knight to give checkmate.",
        "h6f7",
      ),
    ],
  },
  {
    id: "swine-mate",
    chapter: "attack",
    title: { vi: "Hai Xe trên hàng bảy", en: "Two Rooks on the Seventh" },
    about: { vi: "Hai Xe càn quét hàng Tốt rồi chiếu hết", en: "Two rooks sweep the pawns away, then mate" },
    intro: {
      vi: "Một quân Xe lên tới hàng thứ bảy đã rất mạnh. Hai quân Xe cùng ở hàng bảy thì thật đáng sợ: chúng ăn hết Tốt và có thể chiếu hết Vua đang nấp ở hàng cuối.",
      en: "One rook on the seventh row is strong. Two rooks there together are fearsome: they eat the pawns and can checkmate a king hiding on the last row.",
    },
    steps: [
      play(
        "Hãy dùng Xe ở ô e7 ăn quân Tốt ở ô g7 để chiếu.",
        "Use the rook on e7 to capture the pawn on g7, giving check.",
        "e7g7",
        { fen: "5rk1/1R2R1pp/8/8/8/8/8/6K1 w - - 0 1", reply: "g8h8" },
      ),
      play(
        "Vua đen chạy vào góc. Hãy dùng chính quân Xe đó ăn tiếp quân Tốt ở ô h7 để chiếu.",
        "The black king runs into the corner. Use the same rook to capture the pawn on h7 as well, with check.",
        "g7h7",
        { reply: "h8g8" },
      ),
      mate(
        "Bây giờ đưa quân Xe còn lại sang ô g7. Hai Xe bảo vệ lẫn nhau và chiếu hết.",
        "Now bring the other rook across to g7. The two rooks guard each other and give checkmate.",
        "b7g7",
      ),
    ],
  },
  {
    id: "greek-gift",
    chapter: "attack",
    title: { vi: "Món quà Hy Lạp", en: "The Greek Gift" },
    about: { vi: "Thí Tịnh ở h7 để mở toang cánh Vua", en: "A bishop sacrifice on h7 tears the king's side open" },
    intro: {
      vi: "Món quà Hy Lạp là đòn thí Tịnh nổi tiếng nhất. Trắng thí Tịnh ở ô h7 để kéo Vua đen ra, rồi Mã và Hậu ập vào tấn công. Đòn này cần ba điều: Tịnh nhắm vào h7, Mã sẵn sàng nhảy tới g5, và Hậu tới được h5.",
      en: "The Greek Gift is the most famous bishop sacrifice of all. White gives up a bishop on h7 to pull the black king out, then the knight and queen rush in. It needs three things: a bishop aimed at h7, a knight ready to jump to g5, and a queen that can reach h5.",
    },
    steps: [
      play(
        "Hãy thí Tịnh: ăn quân Tốt ở ô h7 để chiếu!",
        "Sacrifice the bishop: capture the pawn on h7 with check!",
        "d3h7",
        { fen: "rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1", reply: "g8h7" },
      ),
      play("Vua đen ăn Tịnh. Bây giờ nhảy Mã lên ô g5 để chiếu.", "The black king takes the bishop. Now jump the knight to g5 with check.", "f3g5", { reply: "h7g8" }),
      play(
        "Vua đen lùi về. Hãy đưa Hậu tới ô h5: Hậu doạ chiếu hết ngay ở ô h7.",
        "The black king steps back. Bring the queen to h5: she threatens checkmate on h7 at once.",
        "d1h5",
        { reply: "f8e8" },
      ),
      play(
        "Đen dời Xe để Vua có lối chạy. Hãy dùng Hậu ăn Tốt ở ô f7 để chiếu.",
        "Black moves the rook to give the king a way out. Capture the pawn on f7 with your queen, giving check.",
        "h5f7",
        { reply: "g8h8" },
      ),
      play("Hãy đưa Hậu về ô h5 để chiếu tiếp.", "Bring the queen back to h5 with another check.", "f7h5", { reply: "h8g8" }),
      play("Bây giờ chiếu ở ô h7. Vua đen bị đuổi ra khỏi góc.", "Now give check on h7. The black king is driven out of its corner.", "h5h7", { reply: "g8f8" }),
      play("Chiếu tiếp ở ô h8.", "Check again on h8.", "h7h8", { reply: "f8e7" }),
      mate("Vua đen đã hết đường. Hãy dùng Hậu ăn Tốt để chiếu hết.", "The black king has nowhere left to go. Capture the pawn with your queen to give checkmate.", "h8g7"),
    ],
  },
  // ---------------------------------------------------------------- strategy
  {
    id: "open-file",
    chapter: "strategy",
    title: { vi: "Xe chiếm cột mở", en: "Rooks Belong on Open Files" },
    about: { vi: "Cột không có Tốt là đường của Xe", en: "A file with no pawns is a road for a rook" },
    intro: {
      vi: "Quân Xe cần đường thoáng. Một cột không còn quân Tốt nào gọi là cột mở. Hãy đưa Xe vào cột mở trước đối thủ: từ đó Xe có thể tiến sâu vào trận địa của họ.",
      en: "A rook needs open lines. A file with no pawns left on it is called an open file. Put a rook on it before your opponent does: from there the rook can go deep into their position.",
    },
    steps: [
      play(
        "Trên bàn chỉ có một cột không còn quân Tốt nào: cột d. Hãy đưa Xe ở ô f1 sang ô d1.",
        "There is only one file on the board with no pawns on it: the d-file. Move the rook on f1 across to d1.",
        "f1d1",
        { fen: "r4rk1/ppp2ppp/2n2n2/4p3/4P3/2N2N2/PPP2PPP/R4RK1 w - - 0 1", also: ["a1d1"] },
      ),
    ],
  },
  {
    id: "seventh-rank",
    chapter: "strategy",
    title: { vi: "Xe lên hàng bảy", en: "The Rook on the Seventh" },
    about: { vi: "Tấn công hàng Tốt từ bên sườn", en: "Attack the pawns from the side" },
    intro: {
      vi: "Hàng thứ bảy là nơi các quân Tốt đen xuất phát. Một quân Xe lên tới đó sẽ tấn công nhiều Tốt cùng lúc, và giam Vua đen ở hàng cuối.",
      en: "The seventh row is where the black pawns start. A rook that gets there attacks several pawns at once, and keeps the black king shut in on the last row.",
    },
    steps: [
      play(
        "Cột d đang mở, và Xe của bạn đã chiếm nó. Hãy đưa Xe lên tận ô d7.",
        "The d-file is open, and your rook already holds it. Move the rook all the way up to d7.",
        "d1d7",
        { fen: "r5k1/ppp2ppp/8/8/8/8/PPP2PPP/3R2K1 w - - 0 1", reply: "a8c8" },
      ),
      play(
        "Xe đen phải lùi về giữ Tốt. Xe của bạn đang trói chân nó. Bây giờ hãy đưa Vua ra giữa bàn: bước tới ô f1.",
        "The black rook has to drop back and guard a pawn. Your rook has tied it down. Now bring your king towards the middle: step to f1.",
        "g1f1",
      ),
    ],
  },
  {
    id: "outpost",
    chapter: "strategy",
    title: { vi: "Tiền đồn cho quân Mã", en: "An Outpost for the Knight" },
    about: { vi: "Ô mà Tốt đối thủ không bao giờ đuổi được", en: "A square no enemy pawn can ever attack" },
    intro: {
      vi: "Tiền đồn là một ô sâu trong trận địa đối thủ mà không quân Tốt nào của họ đuổi được. Quân Mã đứng ở tiền đồn, lại có Tốt của mình bảo vệ, sẽ rất khó bị đánh bật.",
      en: "An outpost is a square deep in the enemy position that none of their pawns can attack. A knight standing on an outpost, guarded by one of its own pawns, is very hard to drive away.",
    },
    steps: [
      play(
        "Đen không còn quân Tốt nào đuổi được một quân đứng ở ô d5, và Tốt e4 của bạn đang bảo vệ ô đó. Hãy nhảy Mã tới ô d5.",
        "Black has no pawn left that can attack a piece on d5, and your pawn on e4 guards that square. Jump the knight to d5.",
        "c3d5",
        { fen: "r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1" },
      ),
    ],
  },
  // ------------------------------------------------------- advanced endgames
  {
    id: "breakthrough",
    chapter: "endgame2",
    title: { vi: "Phá vỡ hàng Tốt", en: "The Pawn Breakthrough" },
    about: { vi: "Thí hai Tốt để một Tốt phong Hậu", en: "Give up two pawns so one becomes a queen" },
    intro: {
      vi: "Ba Tốt đối mặt ba Tốt, và hai Vua đều ở rất xa. Trông như không ai tiến lên được. Nhưng Trắng có một đòn phá vỡ nổi tiếng: thí hai quân Tốt để quân thứ ba chạy thẳng về đích.",
      en: "Three pawns face three pawns, and both kings are far away. It looks as if nobody can get through. But White has a famous breakthrough: give up two pawns so the third runs straight home.",
    },
    steps: [
      play(
        "Hãy đẩy quân Tốt ở giữa lên ô b6.",
        "Push the middle pawn up to b6.",
        "b5b6",
        { fen: "8/ppp5/8/PPP5/8/8/7k/K7 w - - 0 1", reply: "c7b6" },
      ),
      play("Đen ăn bằng Tốt c. Bây giờ đẩy Tốt lên ô a6.", "Black captured with the c-pawn. Now push the pawn to a6.", "a5a6", { reply: "b7a6" }),
      play("Đen lại phải ăn. Đường của Tốt c đã thông: hãy đẩy nó lên ô c6.", "Black had to capture again. The road is clear for the c-pawn: push it to c6.", "c5c6", { reply: "a6a5" }),
      play("Không ai cản được quân Tốt này nữa. Đẩy tiếp lên ô c7.", "Nobody can stop this pawn any more. Push it on to c7.", "c6c7", { reply: "a5a4" }),
      play("Đẩy Tốt lên hàng cuối và phong Hậu.", "Push the pawn to the last row and make a queen.", "c7c8q"),
    ],
  },
  {
    id: "lucena",
    chapter: "endgame2",
    title: { vi: "Thế cờ Lucena: bắc cầu", en: "The Lucena Position: Building a Bridge" },
    about: { vi: "Cách thắng tàn cuộc Xe quan trọng nhất", en: "The most important winning method in rook endings" },
    intro: {
      vi: "Thế cờ Lucena là thế thắng nổi tiếng nhất trong tàn cuộc Xe. Tốt của bạn chỉ còn một bước là phong Hậu, nhưng Vua của bạn đang đứng chắn trước nó. Cách thắng gọi là bắc cầu: dùng Xe làm lá chắn cho Vua.",
      en: "The Lucena position is the most famous win in rook endings. Your pawn is one step from becoming a queen, but your own king stands in its way. The winning method is called building a bridge: the rook becomes a shield for the king.",
    },
    steps: [
      play(
        "Trước hết hãy đuổi Vua đen ra xa: đưa Xe sang ô d1 để chiếu.",
        "First drive the black king further away: move the rook to d1 with check.",
        "c1d1",
        { fen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1", reply: "d7e7" },
      ),
      play(
        "Đây là nước then chốt: đưa Xe lên hàng thứ tư, tới ô d4. Lát nữa nó sẽ làm cây cầu.",
        "This is the key move: lift the rook to the fourth row, to d4. In a moment it will be the bridge.",
        "d1d4",
        { reply: "a2a1" },
      ),
      play("Bây giờ đưa Vua ra khỏi chỗ nấp: bước tới ô c7.", "Now bring the king out of hiding: step to c7.", "b8c7", { reply: "a1c1" }),
      play("Xe đen chiếu. Hãy đưa Vua xuống ô b6.", "The black rook gives check. Move the king down to b6.", "c7b6", { reply: "c1b1" }),
      play("Lại chiếu. Đưa Vua tới ô c6.", "Check again. Move the king to c6.", "b6c6", { reply: "b1c1" }),
      play("Lại chiếu. Đưa Vua xuống ô b5.", "Check again. Move the king down to b5.", "c6b5", { reply: "c1b1" }),
      play(
        "Và đây là cây cầu: đưa Xe tới ô b4 để chắn nước chiếu. Vua của bạn không còn bị quấy rầy nữa, và Tốt sẽ phong Hậu.",
        "And here is the bridge: move the rook to b4 to block the check. Your king cannot be bothered any more, and the pawn will become a queen.",
        "d4b4",
      ),
    ],
  },
  {
    id: "philidor",
    chapter: "endgame2",
    title: { vi: "Thế cờ Philidor: thủ hoà", en: "The Philidor Position: Holding the Draw" },
    about: { vi: "Kém một Tốt vẫn hoà được trong tàn cuộc Xe", en: "A pawn down and still a draw in a rook ending" },
    intro: {
      vi: "Thế cờ Philidor là cách thủ hoà quan trọng nhất trong tàn cuộc Xe. Bạn kém một Tốt, nhưng Vua của bạn đứng chắn trước quân Tốt đó. Bí quyết: giữ Xe ở hàng thứ ba, chờ Tốt đen tiến lên, rồi vòng ra sau lưng mà chiếu.",
      en: "The Philidor position is the most important drawing method in rook endings. You are a pawn down, but your king stands in front of that pawn. The secret: keep your rook on the third row, wait for the black pawn to advance, then go round behind and give checks.",
    },
    steps: [
      play(
        "Xe của bạn đang giữ hàng thứ ba, không cho Vua đen tiến lên. Hãy cứ chờ ở hàng này: đưa Xe sang ô b3.",
        "Your rook holds the third row and keeps the black king from coming forward. Just wait along this row: move the rook to b3.",
        "a3b3",
        { fen: "8/8/8/8/3pk3/R7/7r/3K4 w - - 0 1", reply: "d4d3" },
      ),
      play(
        "Tốt đen vừa tiến lên, nên Vua đen không còn chỗ nấp phía sau nó. Bây giờ hãy đưa Xe lên tận hàng cuối, tới ô b8.",
        "The black pawn has advanced, so the black king can no longer hide behind it. Now send the rook all the way to the far row, to b8.",
        "b3b8",
        { reply: "e4e3" },
      ),
      play(
        "Vua đen tiến lên doạ chiếu hết. Hãy chiếu nó từ phía sau: đưa Xe tới ô e8. Xe cứ chiếu mãi, Vua đen không có chỗ trốn, và ván cờ hoà.",
        "The black king comes forward and threatens checkmate. Check it from behind: move the rook to e8. The rook keeps on checking, the black king has nowhere to hide, and the game is a draw.",
        "b8e8",
      ),
    ],
  },
];
