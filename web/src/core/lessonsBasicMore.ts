/**
 * More lessons for the beginner chapters: the first mating patterns, what the
 * pieces are worth and the double attack. Checked by lessons.test.ts.
 */

import { mate, play, type Lesson } from "./lessonKit";

export const BASIC_MORE: readonly Lesson[] = [
  // --------------------------------------------------- check and checkmate
  {
    id: "stalemate",
    chapter: "check",
    title: { vi: "Hết nước đi là hoà", en: "Stalemate" },
    about: { vi: "Đừng để ván thắng thành ván hoà", en: "Do not turn a win into a draw" },
    intro: {
      vi: "Nếu tới lượt đối thủ mà Vua của họ không bị chiếu, nhưng không còn nước nào để đi, thì ván cờ hoà. Thế cờ đó gọi là hết nước đi. Khi đang thắng, bạn phải tránh điều này.",
      en: "If it is your opponent's turn, their king is not in check, and they have no move at all, the game is a draw. That is called stalemate. When you are winning, you must avoid it.",
    },
    steps: [
      mate(
        "Coi chừng: nếu Hậu tới ô g6 thì Vua đen không bị chiếu mà cũng hết đường đi, ván cờ sẽ hoà. Hãy tìm nước chiếu hết.",
        "Careful: if the queen goes to g6, the black king is not in check but has no move, and the game is drawn. Find the checkmate instead.",
        "g5g7",
        "7k/8/5K2/6Q1/8/8/8/8 w - - 0 1",
      ),
      mate(
        "Vua đen đang bị dồn vào góc. Đừng đi vội: hãy chọn nước vừa chiếu vừa không cho Vua đen ô nào để chạy.",
        "The black king is stuck in the corner. Do not rush: choose a move that gives check and leaves the king nowhere to run.",
        "h1b7",
        "k7/8/1K6/8/8/8/8/7Q w - - 0 1",
      ),
    ],
  },
  {
    id: "ladder-mate",
    chapter: "check",
    title: { vi: "Chiếu hết bằng hai Xe", en: "The Ladder Mate" },
    about: { vi: "Hai Xe thay nhau dồn Vua ra mép bàn", en: "Two rooks walk the king to the edge" },
    intro: {
      vi: "Hai quân Xe có thể tự chiếu hết mà không cần Vua giúp. Một Xe chắn ngang, Xe kia chiếu, cứ thế như leo cầu thang cho tới khi Vua đen hết đường.",
      en: "Two rooks can give checkmate without any help from their king. One rook builds a wall, the other gives check, like climbing a ladder until the black king runs out of board.",
    },
    steps: [
      play(
        "Trước hết hãy dựng một bức tường. Đưa Xe ở ô b4 lên ô b6, Vua đen sẽ không thể đi xuống được nữa.",
        "First build a wall. Move the rook on b4 up to b6, and the black king can never come down the board again.",
        "b4b6",
        { fen: "8/4k3/8/R7/1R6/8/8/4K3 w - - 0 1", reply: "e7d7" },
      ),
      play(
        "Bây giờ tới lượt Xe kia. Đưa Xe ở ô a5 lên ô a7 để chiếu, Vua đen phải lùi về hàng cuối.",
        "Now it is the other rook's turn. Move the rook on a5 up to a7 with check, and the black king must step back to the last row.",
        "a5a7",
        { reply: "d7e8" },
      ),
      mate(
        "Bậc thang cuối cùng. Hãy đưa Xe còn lại lên hàng cuối để chiếu hết.",
        "The last step of the ladder. Bring the other rook up to the last row to give checkmate.",
        "b6b8",
      ),
    ],
  },
  {
    id: "back-rank",
    chapter: "check",
    title: { vi: "Chiếu hết hàng cuối", en: "The Back-Rank Mate" },
    about: { vi: "Vua bị chính Tốt của mình nhốt lại", en: "A king shut in by its own pawns" },
    intro: {
      vi: "Sau khi nhập thành, Vua thường đứng sau ba quân Tốt. Ba quân Tốt ấy che cho Vua, nhưng cũng có thể nhốt Vua lại. Khi đó một quân Xe hoặc Hậu lên tới hàng cuối là chiếu hết.",
      en: "After castling, a king usually stands behind three pawns. Those pawns shelter the king, but they can also shut it in. Then a rook or a queen that reaches the last row gives checkmate.",
    },
    steps: [
      mate(
        "Vua đen bị ba quân Tốt của mình chắn hết lối. Hãy đưa Xe lên hàng cuối để chiếu hết.",
        "The black king is walled in by its own three pawns. Bring the rook to the last row to give checkmate.",
        "a1a8",
        "6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1",
      ),
      mate(
        "Lần này có một quân Xe đen canh hàng cuối. Bạn có hai Xe trên cùng một cột: hãy ăn quân Xe đen để chiếu hết.",
        "This time a black rook guards the last row. You have two rooks on the same column: capture the black rook to give checkmate.",
        "d2d8",
        "3r2k1/5ppp/8/8/8/8/3R4/3R2K1 w - - 0 1",
      ),
    ],
  },
  // ------------------------------------------------------------------ tactics
  {
    id: "values",
    chapter: "tactics",
    title: { vi: "Giá trị quân cờ", en: "What the Pieces Are Worth" },
    about: { vi: "Tốt 1, Mã 3, Tịnh 3, Xe 5, Hậu 9", en: "Pawn 1, knight 3, bishop 3, rook 5, queen 9" },
    intro: {
      vi: "Mỗi quân cờ có một giá trị. Tốt một điểm, Mã và Tịnh ba điểm, Xe năm điểm, Hậu chín điểm. Nhớ các con số này, bạn sẽ biết nên ăn quân nào và đổi quân nào thì có lợi.",
      en: "Every piece has a value. A pawn is worth one point, a knight or a bishop three, a rook five and the queen nine. Remember these numbers and you will know which piece to take and which trade is good for you.",
    },
    steps: [
      play(
        "Xe của bạn ăn được quân Mã hoặc quân Hậu. Hậu đáng giá chín điểm, Mã chỉ ba điểm. Hãy ăn quân đáng giá hơn.",
        "Your rook can capture the knight or the queen. The queen is worth nine points, the knight only three. Capture the more valuable piece.",
        "e4h4",
        { fen: "6k1/8/8/8/1n2R2q/8/8/2K5 w - - 0 1" },
      ),
      play(
        "Hậu của bạn ăn được quân Xe hoặc quân Mã. Nhưng quân Xe có Tốt bảo vệ: ăn nó là mất Hậu. Hãy ăn quân không ai bảo vệ.",
        "Your queen can capture the rook or the knight. But the rook is guarded by a pawn: take it and you lose your queen. Capture the piece that nobody guards.",
        "b1b2",
        { fen: "6k1/7p/6r1/8/8/8/1n6/1Q5K w - - 0 1" },
      ),
    ],
  },
  {
    id: "double-attack",
    chapter: "tactics",
    title: { vi: "Đòn đánh đôi", en: "The Double Attack" },
    about: { vi: "Một nước đi, hai mối đe doạ", en: "One move, two threats" },
    intro: {
      vi: "Không chỉ quân Mã mới bắt đôi được. Quân nào cũng có thể tấn công hai mục tiêu cùng một lúc. Đối thủ chỉ cứu được một, và bạn ăn quân còn lại.",
      en: "The knight is not the only piece that can fork. Any piece can attack two targets at the same time. Your opponent can save only one of them, and you take the other.",
    },
    steps: [
      play(
        "Hãy đẩy quân Tốt ở ô d3 lên một ô. Nó sẽ tấn công cả quân Mã lẫn quân Tịnh đen cùng một lúc.",
        "Push the pawn on d3 up one square. It will attack the black knight and the black bishop at the same time.",
        "d3d4",
        { fen: "4k3/8/8/2n1b3/8/2PP4/6K1/8 w - - 0 1" },
      ),
      play(
        "Bây giờ tới Hậu. Hãy đưa Hậu tới ô d5: vừa chiếu Vua đen, vừa nhắm vào quân Xe ở góc.",
        "Now the queen. Move her to d5: she gives check to the black king and aims at the rook in the corner.",
        "d1d5",
        { fen: "r5k1/8/8/8/8/8/8/3QK3 w - - 0 1", reply: "g8g7" },
      ),
      play(
        "Vua đen phải chạy, bỏ lại quân Xe. Hãy ăn quân Xe.",
        "The black king had to run and left the rook behind. Capture the rook.",
        "d5a8",
      ),
    ],
  },
];
