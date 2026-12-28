/**
 * The chess school: a self-study course in three stages, from a complete
 * beginner's first moves (this file and lessonsBasicMore.ts) through openings,
 * tactics, defence and endgames (lessonsIntermediate.ts) to attacking
 * patterns, strategy and theoretical endgames (lessonsAdvanced.ts).
 *
 * A lesson is a list of steps. Each step puts a position on the board, says
 * what to do in one or two sentences, and names a goal. The learner plays
 * White throughout. A wrong but legal move is not punished - the step simply
 * resets - and a hint lights up the squares involved.
 *
 * Pure data plus a pure move checker (chess.js only), so every position and
 * every accepted move is verified by lessons.test.ts rather than trusted.
 */

import { Chess } from "chess.js";
import { START, type Chapter, type Lesson, type LessonGoal, type Level } from "./lessonKit";
import { BASIC_MORE } from "./lessonsBasicMore";
import { INTERMEDIATE } from "./lessonsIntermediate";
import { ADVANCED } from "./lessonsAdvanced";
import type { Words } from "./progress";

export type { Chapter, Lesson, LessonGoal, LessonStep, Level } from "./lessonKit";

/** The three stages of the course, in the order they are studied. */
export const LEVELS: readonly { id: Level; title: Words; about: Words }[] = [
  {
    id: "basic",
    title: { vi: "Cơ bản", en: "Beginner" },
    about: { vi: "Luật chơi, cách đi quân và những đòn đầu tiên", en: "The rules, how the pieces move and the first tricks" },
  },
  {
    id: "intermediate",
    title: { vi: "Trung cấp", en: "Intermediate" },
    about: { vi: "Các thế khai cuộc, chiến thuật, phòng thủ và tàn cuộc cơ bản", en: "Openings, tactics, defence and the basic endgames" },
  },
  {
    id: "advanced",
    title: { vi: "Nâng cao", en: "Advanced" },
    about: { vi: "Các thế tấn công, chiến lược và tàn cuộc lý thuyết", en: "Attacking patterns, strategy and the theoretical endgames" },
  },
];

export const CHAPTERS: readonly Chapter[] = [
  { id: "pieces", level: "basic", title: { vi: "Làm quen quân cờ", en: "Meet the Pieces" } },
  { id: "special", level: "basic", title: { vi: "Nước đi đặc biệt", en: "Special Moves" } },
  { id: "check", level: "basic", title: { vi: "Chiếu và chiếu hết", en: "Check and Checkmate" } },
  { id: "tactics", level: "basic", title: { vi: "Đòn chiến thuật", en: "Tactics" } },
  { id: "opening", level: "basic", title: { vi: "Mở đầu ván cờ", en: "Starting a Game" } },
  { id: "openings", level: "intermediate", title: { vi: "Các thế khai cuộc", en: "The Openings" } },
  { id: "traps", level: "intermediate", title: { vi: "Bẫy khai cuộc", en: "Opening Traps" } },
  { id: "tactics2", level: "intermediate", title: { vi: "Chiến thuật trung cuộc", en: "Middlegame Tactics" } },
  { id: "defence", level: "intermediate", title: { vi: "Các thế phòng thủ", en: "Defence" } },
  { id: "endgame", level: "intermediate", title: { vi: "Tàn cuộc cơ bản", en: "Basic Endgames" } },
  { id: "attack", level: "advanced", title: { vi: "Các thế tấn công", en: "Attacking Patterns" } },
  { id: "strategy", level: "advanced", title: { vi: "Chiến lược trung cuộc", en: "Middlegame Strategy" } },
  { id: "endgame2", level: "advanced", title: { vi: "Tàn cuộc nâng cao", en: "Advanced Endgames" } },
];


const FIRST_LESSONS: readonly Lesson[] = [
  // ------------------------------------------------------------- the pieces
  {
    id: "rook",
    chapter: "pieces",
    title: { vi: "Quân Xe", en: "The Rook" },
    about: { vi: "Đi thẳng theo hàng và cột", en: "Moves in straight lines" },
    intro: {
      vi: "Bài này mình làm quen với quân Xe, quân cờ trông như một toà tháp. Xe rất mạnh trên những đường thẳng thoáng.",
      en: "In this lesson we meet the rook, the piece that looks like a castle tower. A rook is very strong on open straight lines.",
    },
    steps: [
      {
        fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1",
        say: {
          vi: "Xe đi thẳng theo hàng ngang hoặc cột dọc, xa bao nhiêu cũng được. Hãy đưa Xe lên tận ô a8.",
          en: "The rook moves in straight lines, along a row or a column, as far as it likes. Move the rook all the way up to a8.",
        },
        goal: { kind: "move", accept: ["a1a8"] },
        hint: ["a1", "a8"],
      },
      {
        fen: "4k3/8/8/8/R2p4/8/8/4K3 w - - 0 1",
        say: {
          vi: "Xe ăn quân địch nằm trên đường đi của nó. Hãy ăn quân Tốt đen.",
          en: "A rook captures an enemy piece that stands in its path. Capture the black pawn.",
        },
        goal: { kind: "move", accept: ["a4d4"] },
        hint: ["a4", "d4"],
      },
    ],
  },
  {
    id: "bishop",
    chapter: "pieces",
    title: { vi: "Quân Tịnh", en: "The Bishop" },
    about: { vi: "Đi chéo", en: "Moves diagonally" },
    intro: {
      vi: "Tiếp theo là quân Tịnh, còn gọi là quân Tượng. Mỗi bên có hai Tịnh: một quân đi ô sáng, một quân đi ô tối.",
      en: "Next comes the bishop. Each side has two of them: one lives on the light squares, the other on the dark squares.",
    },
    steps: [
      {
        fen: "4k3/p7/8/8/8/8/P7/2B1K3 w - - 0 1",
        say: {
          vi: "Tịnh chỉ đi theo đường chéo và luôn ở trên ô cùng màu. Hãy đưa Tịnh tới ô h6.",
          en: "The bishop moves only on diagonals and always stays on squares of one colour. Move the bishop to h6.",
        },
        goal: { kind: "move", accept: ["c1h6"] },
        hint: ["c1", "h6"],
      },
      {
        fen: "4k3/8/8/8/5n2/8/8/2B1K3 w - - 0 1",
        say: {
          vi: "Quân Mã đen đang đứng trên đường chéo của Tịnh. Hãy ăn nó.",
          en: "The black knight is standing on the bishop's diagonal. Capture it.",
        },
        goal: { kind: "move", accept: ["c1f4"] },
        hint: ["c1", "f4"],
      },
    ],
  },
  {
    id: "queen",
    chapter: "pieces",
    title: { vi: "Quân Hậu", en: "The Queen" },
    about: { vi: "Quân mạnh nhất: đi thẳng và đi chéo", en: "The strongest piece: straight and diagonal" },
    intro: {
      vi: "Đây là quân Hậu, quân mạnh nhất trên bàn cờ. Hãy giữ gìn Hậu thật cẩn thận nhé.",
      en: "This is the queen, the most powerful piece on the board. Look after her carefully.",
    },
    steps: [
      {
        fen: "4k3/8/8/8/8/8/8/3QK3 w - - 0 1",
        say: {
          vi: "Hậu đi được như Xe và như Tịnh cộng lại. Hãy đưa Hậu theo đường chéo tới ô h5.",
          en: "The queen moves like a rook and a bishop put together. Move the queen along the diagonal to h5.",
        },
        goal: { kind: "move", accept: ["d1h5"] },
        hint: ["d1", "h5"],
      },
      {
        fen: "4k3/8/3r4/8/8/8/8/3QK3 w - - 0 1",
        say: {
          vi: "Lần này Hậu đi thẳng như Xe. Hãy ăn quân Xe đen.",
          en: "This time the queen moves straight, like a rook. Capture the black rook.",
        },
        goal: { kind: "move", accept: ["d1d6"] },
        hint: ["d1", "d6"],
      },
    ],
  },
  {
    id: "king",
    chapter: "pieces",
    title: { vi: "Quân Vua", en: "The King" },
    about: { vi: "Đi từng ô một, phải giữ thật kỹ", en: "One square at a time, and must be kept safe" },
    intro: {
      vi: "Bây giờ là quân Vua. Cả ván cờ xoay quanh việc bảo vệ Vua của mình và tấn công Vua của đối phương.",
      en: "Now for the king. The whole game is about protecting your own king and attacking the other one.",
    },
    steps: [
      {
        fen: "4k3/p7/8/8/8/8/P7/4K3 w - - 0 1",
        say: {
          vi: "Vua là quân quan trọng nhất nhưng chỉ đi từng ô một, theo mọi hướng. Hãy đi Vua một bước bất kỳ.",
          en: "The king is the most important piece, but it moves only one square at a time, in any direction. Move the king one step, anywhere.",
        },
        goal: { kind: "piece", piece: "k" },
        hint: ["e1", "e2"],
      },
      {
        fen: "4k3/p7/8/8/8/8/P3p3/4K3 w - - 0 1",
        say: {
          vi: "Vua cũng ăn được quân đứng sát bên nó, nếu quân đó không được bảo vệ. Hãy dùng Vua ăn quân Tốt đen.",
          en: "The king can also capture a piece right next to it, as long as that piece is not protected. Capture the black pawn with the king.",
        },
        goal: { kind: "move", accept: ["e1e2"] },
        hint: ["e1", "e2"],
      },
    ],
  },
  {
    id: "knight",
    chapter: "pieces",
    title: { vi: "Quân Mã", en: "The Knight" },
    about: { vi: "Đi hình chữ L và nhảy qua quân khác", en: "Moves in an L and jumps over pieces" },
    intro: {
      vi: "Quân Mã có hình đầu ngựa và có cách đi lạ nhất trong các quân cờ.",
      en: "The knight is shaped like a horse's head, and it moves in the strangest way of all the pieces.",
    },
    steps: [
      {
        fen: "4k3/p7/8/8/8/8/PPP5/1N2K3 w - - 0 1",
        say: {
          vi: "Mã đi hình chữ L: hai ô thẳng rồi một ô ngang. Nó là quân duy nhất nhảy qua được quân khác. Hãy cho Mã nhảy qua hàng Tốt tới ô c3.",
          en: "The knight moves in an L: two squares straight, then one to the side. It is the only piece that can jump over others. Jump the knight over the pawns to c3.",
        },
        goal: { kind: "move", accept: ["b1c3"] },
        hint: ["b1", "c3"],
      },
      {
        fen: "4k3/p7/8/3p4/8/2N5/P7/4K3 w - - 0 1",
        say: {
          vi: "Mã ăn quân ở ô mà nó nhảy tới. Hãy ăn quân Tốt đen.",
          en: "A knight captures on the square it lands on. Capture the black pawn.",
        },
        goal: { kind: "move", accept: ["c3d5"] },
        hint: ["c3", "d5"],
      },
    ],
  },
  {
    id: "pawn",
    chapter: "pieces",
    title: { vi: "Quân Tốt", en: "The Pawn" },
    about: { vi: "Đi thẳng, ăn chéo", en: "Moves forward, captures diagonally" },
    intro: {
      vi: "Quân Tốt nhỏ bé nhất nhưng đông nhất: mỗi bên có tám quân. Đừng coi thường Tốt nhé!",
      en: "Pawns are the smallest pieces, but there are eight of them on each side. Never underestimate a pawn!",
    },
    steps: [
      {
        fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
        say: {
          vi: "Tốt chỉ đi thẳng về phía trước, mỗi lần một ô. Riêng nước đầu tiên, nó được đi hai ô. Hãy đẩy Tốt lên ô e4.",
          en: "A pawn only moves straight ahead, one square at a time. On its very first move it may go two squares. Push the pawn to e4.",
        },
        goal: { kind: "move", accept: ["e2e4"] },
        hint: ["e2", "e4"],
      },
      {
        fen: "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1",
        say: {
          vi: "Tốt đi thẳng nhưng lại ăn chéo một ô về phía trước. Hãy ăn quân Tốt đen.",
          en: "A pawn moves straight but captures one square diagonally forward. Capture the black pawn.",
        },
        goal: { kind: "move", accept: ["e4d5"] },
        hint: ["e4", "d5"],
      },
    ],
  },

  // ---------------------------------------------------------- special moves
  {
    id: "castling",
    chapter: "special",
    title: { vi: "Nhập thành", en: "Castling" },
    about: { vi: "Đưa Vua vào nơi an toàn", en: "Tuck the king away safely" },
    intro: {
      vi: "Nhập thành là một nước đi đặc biệt, giúp Vua trú vào góc bàn cờ, sau hàng Tốt.",
      en: "Castling is a special move that tucks your king into the corner, behind a wall of pawns.",
    },
    steps: [
      {
        fen: "4k3/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1",
        say: {
          vi: "Nhập thành là nước duy nhất đi hai quân cùng lúc: Vua đi hai ô về phía Xe, Xe nhảy qua đứng cạnh Vua. Hãy nhập thành bên phải: đi Vua tới ô g1.",
          en: "Castling is the only move that moves two pieces at once: the king goes two squares towards a rook, and the rook hops over to stand beside it. Castle on the right: move the king to g1.",
        },
        goal: { kind: "move", accept: ["e1g1"] },
        hint: ["e1", "g1"],
      },
      {
        fen: "4k3/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1",
        say: {
          vi: "Cũng có thể nhập thành bên trái. Hãy đi Vua tới ô c1. Nhớ nhé: chỉ nhập thành được khi Vua và Xe chưa từng di chuyển và giữa chúng không có quân nào.",
          en: "You can castle on the left as well. Move the king to c1. Remember: you may only castle if the king and that rook have never moved and nothing stands between them.",
        },
        goal: { kind: "move", accept: ["e1c1"] },
        hint: ["e1", "c1"],
      },
    ],
  },
  {
    id: "promotion",
    chapter: "special",
    title: { vi: "Phong cấp", en: "Promotion" },
    about: { vi: "Tốt tới đích hoá thành quân lớn", en: "A pawn that reaches the end becomes a big piece" },
    intro: {
      vi: "Một quân Tốt bé nhỏ có thể trở thành Hậu. Đó gọi là phong cấp.",
      en: "A little pawn can become a queen. That is called promotion.",
    },
    steps: [
      {
        fen: "6k1/P7/8/8/8/8/8/4K3 w - - 0 1",
        say: {
          vi: "Khi Tốt đi tới hàng cuối cùng, nó được đổi thành một quân mạnh hơn. Hãy đẩy Tốt lên ô a8 và chọn quân Hậu.",
          en: "When a pawn reaches the far end of the board it turns into a stronger piece. Push the pawn to a8 and choose a queen.",
        },
        goal: { kind: "move", accept: ["a7a8q", "a7a8r", "a7a8b", "a7a8n"] },
        hint: ["a7", "a8"],
      },
    ],
  },
  {
    id: "en-passant",
    chapter: "special",
    title: { vi: "Bắt Tốt qua đường", en: "En Passant" },
    about: { vi: "Nước ăn Tốt đặc biệt", en: "A special pawn capture" },
    intro: {
      vi: "Bắt Tốt qua đường là luật ít người biết nhất của cờ vua. Học xong bài này là bạn đã biết hết mọi nước đi rồi đấy.",
      en: "En passant is the least known rule in chess. After this lesson you will know every move there is.",
    },
    steps: [
      {
        fen: "4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 1",
        say: {
          vi: "Tốt đen vừa đi hai ô và đứng ngay cạnh Tốt của bạn. Ngay nước này, bạn được ăn nó như thể nó chỉ đi một ô: đi chéo Tốt tới ô f6.",
          en: "The black pawn has just moved two squares and landed right beside your pawn. On this move only, you may capture it as if it had moved one square: move your pawn diagonally to f6.",
        },
        goal: { kind: "move", accept: ["e5f6"] },
        hint: ["e5", "f6"],
      },
    ],
  },

  // ----------------------------------------------------- check and checkmate
  {
    id: "escape-check",
    chapter: "check",
    title: { vi: "Thoát khỏi nước chiếu", en: "Getting Out of Check" },
    about: { vi: "Ba cách cứu Vua", en: "Three ways to save the king" },
    intro: {
      vi: "Khi Vua bị tấn công, ta nói là Vua bị chiếu. Có đúng ba cách để thoát khỏi nước chiếu.",
      en: "When a king is attacked, we say it is in check. There are exactly three ways to get out of check.",
    },
    steps: [
      {
        fen: "4k3/8/8/8/4r3/8/8/4K3 w - - 0 1",
        say: {
          vi: "Xe đen đang chiếu Vua của bạn! Khi bị chiếu, bạn phải cứu Vua ngay. Cách thứ nhất: chạy Vua ra khỏi đường chiếu.",
          en: "The black rook is giving check to your king! When you are in check you must save the king at once. The first way: move the king out of the line of fire.",
        },
        goal: { kind: "piece", piece: "k" },
        hint: ["e1", "d1"],
      },
      {
        fen: "4k3/8/8/8/4r3/8/8/4KB2 w - - 0 1",
        say: {
          vi: "Cách thứ hai: lấy một quân che chắn cho Vua. Hãy đưa Tịnh vào giữa Vua và Xe.",
          en: "The second way: put a piece in between. Move the bishop between the king and the rook.",
        },
        goal: { kind: "move", accept: ["f1e2"] },
        hint: ["f1", "e2"],
      },
      {
        fen: "4k3/8/8/8/R3r3/8/8/4K3 w - - 0 1",
        say: {
          vi: "Cách thứ ba, và thường là tốt nhất: ăn luôn quân đang chiếu. Hãy dùng Xe ăn Xe đen.",
          en: "The third way, and often the best: capture the piece giving check. Take the black rook with your rook.",
        },
        goal: { kind: "move", accept: ["a4e4"] },
        hint: ["a4", "e4"],
      },
    ],
  },
  {
    id: "mate-in-one",
    chapter: "check",
    title: { vi: "Chiếu hết trong một nước", en: "Checkmate in One" },
    about: { vi: "Chiếu mà Vua không còn đường thoát", en: "A check the king cannot escape" },
    intro: {
      vi: "Mục tiêu của cờ vua là chiếu hết Vua đối phương. Trong bài này, mỗi thế cờ đều có một nước chiếu hết ngay lập tức.",
      en: "The goal of chess is to checkmate the enemy king. In this lesson every position has a checkmate in just one move.",
    },
    steps: [
      {
        fen: "6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1",
        say: {
          vi: "Chiếu hết là khi Vua bị chiếu mà không chạy, không che, không ăn được. Ai chiếu hết thì thắng! Vua đen đang bị chính Tốt của mình chắn lối. Hãy chiếu hết bằng Xe.",
          en: "Checkmate is a check the king cannot run from, block or capture. Whoever gives checkmate wins! The black king is hemmed in by its own pawns. Give checkmate with the rook.",
        },
        goal: { kind: "mate" },
        hint: ["a1", "a8"],
      },
      {
        fen: "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1",
        say: {
          vi: "Hậu cần có bạn bảo vệ thì mới áp sát được Vua địch. Vua trắng đã đứng sẵn hỗ trợ. Hãy tìm nước chiếu hết.",
          en: "A queen needs a friend to guard her before she can stand next to the enemy king. The white king is already in place. Find the checkmate.",
        },
        goal: { kind: "mate" },
        hint: ["g1", "g7"],
      },
      {
        fen: "7k/R7/8/8/8/8/8/1R2K3 w - - 0 1",
        say: {
          vi: "Hai Xe phối hợp như một chiếc thang: một Xe chặn hàng, Xe kia chiếu. Hãy chiếu hết.",
          en: "Two rooks work like a ladder: one cuts off a row, the other gives check. Give checkmate.",
        },
        goal: { kind: "mate" },
        hint: ["b1", "b8"],
      },
    ],
  },

  // ---------------------------------------------------------------- tactics
  {
    id: "hanging",
    chapter: "tactics",
    title: { vi: "Quân không được bảo vệ", en: "Unprotected Pieces" },
    about: { vi: "Ăn quân nào để không bị ăn lại?", en: "Which capture cannot be taken back?" },
    intro: {
      vi: "Trước khi ăn một quân, hãy luôn tự hỏi: quân đó có được bảo vệ không?",
      en: "Before you capture a piece, always ask yourself: is that piece protected?",
    },
    steps: [
      {
        fen: "4k3/8/4p3/3n4/8/8/3R3b/4K3 w - - 0 1",
        say: {
          vi: "Xe của bạn ăn được Mã hoặc Tịnh. Nhưng Mã đang được Tốt bảo vệ: ăn Mã thì Xe sẽ bị ăn lại. Hãy ăn quân không ai bảo vệ.",
          en: "Your rook can take the knight or the bishop. But the knight is protected by a pawn: take it and your rook is taken back. Capture the piece nobody is guarding.",
        },
        goal: { kind: "move", accept: ["d2h2"] },
        hint: ["d2", "h2"],
      },
    ],
  },
  {
    id: "fork",
    chapter: "tactics",
    title: { vi: "Đòn đôi", en: "The Fork" },
    about: { vi: "Một quân tấn công hai quân", en: "One piece attacks two" },
    intro: {
      vi: "Giờ mình học các đòn chiến thuật, những mẹo nhỏ để thắng quân. Đầu tiên là đòn đôi.",
      en: "Now we learn tactics, the little tricks that win pieces. The first one is the fork.",
    },
    steps: [
      {
        fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
        say: {
          vi: "Đòn đôi là khi một quân tấn công hai quân cùng lúc. Mã rất giỏi việc này. Hãy tìm ô mà Mã vừa chiếu Vua, vừa tấn công Xe.",
          en: "A fork is one piece attacking two at the same time. Knights are very good at it. Find the square where the knight checks the king and attacks the rook.",
        },
        goal: { kind: "move", accept: ["d5c7"] },
        hint: ["d5", "c7"],
        reply: "e8d7",
      },
      {
        say: {
          vi: "Vua đen buộc phải chạy, còn Xe thì đứng yên. Hãy ăn Xe!",
          en: "The black king had to run, and the rook is still there. Take the rook!",
        },
        goal: { kind: "move", accept: ["c7a8"] },
        hint: ["c7", "a8"],
      },
    ],
  },
  {
    id: "pin",
    chapter: "tactics",
    title: { vi: "Đòn ghim", en: "The Pin" },
    about: { vi: "Quân bị ghim không dám rời chỗ", en: "A pinned piece dare not move" },
    intro: {
      vi: "Đòn tiếp theo là đòn ghim. Nó khiến một quân của đối phương phải đứng im tại chỗ.",
      en: "The next trick is the pin. It freezes an enemy piece to the spot.",
    },
    steps: [
      {
        fen: "4k3/8/8/4n3/8/8/8/3R2K1 w - - 0 1",
        say: {
          vi: "Ghim là tấn công một quân đang che cho quân quý hơn phía sau. Hãy đưa Xe vào cùng cột với Mã và Vua đen: Mã sẽ không được phép rời đi, vì như thế là để Vua bị chiếu.",
          en: "A pin attacks a piece that is shielding something more valuable behind it. Put the rook on the same column as the knight and the black king: the knight may not move away, because that would leave the king in check.",
        },
        goal: { kind: "move", accept: ["d1e1"] },
        hint: ["d1", "e1"],
      },
    ],
  },
  {
    id: "skewer",
    chapter: "tactics",
    title: { vi: "Đòn xiên", en: "The Skewer" },
    about: { vi: "Chiếu Vua để ăn quân phía sau", en: "Check the king to win what is behind it" },
    intro: {
      vi: "Đòn xiên là anh em của đòn ghim, nhưng lần này quân quý hơn lại đứng phía trước.",
      en: "The skewer is the pin's cousin, but this time the more valuable piece stands in front.",
    },
    steps: [
      {
        fen: "8/8/8/8/q2k4/8/8/4K2R w - - 0 1",
        say: {
          vi: "Xiên ngược với ghim: quân quý đứng trước, bị tấn công và phải tránh đi, để lộ quân phía sau. Hãy dùng Xe chiếu Vua đen dọc theo hàng ngang.",
          en: "A skewer is a pin turned around: the valuable piece is in front, is attacked and must step aside, exposing the piece behind. Check the black king along the row with your rook.",
        },
        goal: { kind: "move", accept: ["h1h4"] },
        hint: ["h1", "h4"],
        reply: "d4d5",
      },
      {
        say: {
          vi: "Vua đen đã phải tránh. Phía sau nó là quân Hậu! Hãy ăn Hậu.",
          en: "The black king had to step aside. Behind it stood the queen! Capture her.",
        },
        goal: { kind: "move", accept: ["h4a4"] },
        hint: ["h4", "a4"],
      },
    ],
  },

  // ---------------------------------------------------------------- opening
  {
    id: "opening",
    chapter: "opening",
    title: { vi: "Bốn nước mở đầu tốt", en: "Four Good First Moves" },
    about: { vi: "Chiếm trung tâm, ra quân, nhập thành", en: "Take the centre, bring out pieces, castle" },
    intro: {
      vi: "Bài cuối cùng: cách bắt đầu một ván cờ thật. Hãy nhớ ba việc: chiếm trung tâm, đưa quân ra, và nhập thành.",
      en: "The last lesson: how to start a real game. Remember three jobs: take the centre, bring out your pieces, and castle.",
    },
    steps: [
      {
        fen: START,
        say: {
          vi: "Đầu ván cờ, hãy chiếm khu trung tâm bàn cờ. Đẩy Tốt trước mặt Vua lên hai ô, tới e4.",
          en: "At the start of a game, take control of the middle of the board. Push the pawn in front of your king two squares, to e4.",
        },
        goal: { kind: "move", accept: ["e2e4"] },
        hint: ["e2", "e4"],
        reply: "e7e5",
      },
      {
        say: {
          vi: "Tiếp theo, đưa quân ra trận. Mã nên ra trước: nhảy Mã bên phải tới f3, nó tấn công luôn Tốt đen.",
          en: "Next, bring your pieces into the game. Knights first: jump the right-hand knight to f3, where it also attacks the black pawn.",
        },
        goal: { kind: "move", accept: ["g1f3"] },
        hint: ["g1", "f3"],
        reply: "b8c6",
      },
      {
        say: {
          vi: "Rồi tới Tịnh. Đưa Tịnh ra ô c4, nhắm vào điểm yếu cạnh Vua đen.",
          en: "Then the bishop. Bring it out to c4, aiming at the weak spot beside the black king.",
        },
        goal: { kind: "move", accept: ["f1c4"] },
        hint: ["f1", "c4"],
        reply: "f8c5",
      },
      {
        say: {
          vi: "Đường giữa Vua và Xe đã trống. Hãy nhập thành để Vua được an toàn: đi Vua tới g1. Bạn vừa mở đầu ván cờ rất chuẩn!",
          en: "The squares between your king and rook are clear. Castle to make the king safe: move the king to g1. That is a textbook start to a game!",
        },
        goal: { kind: "move", accept: ["e1g1"] },
        hint: ["e1", "g1"],
      },
    ],
  },
];

/**
 * Every lesson, in the order it is studied: chapter by chapter, and inside a
 * chapter in the order written. Ids never change - stars and recorded clips
 * are keyed by them.
 */
export const LESSONS: readonly Lesson[] = CHAPTERS.flatMap((chapter) =>
  [...FIRST_LESSONS, ...BASIC_MORE, ...INTERMEDIATE, ...ADVANCED].filter((lesson) => lesson.chapter === chapter.id),
);

export const LESSON_IDS: readonly string[] = LESSONS.map((lesson) => lesson.id);

export function lessonsIn(chapter: string): Lesson[] {
  return LESSONS.filter((lesson) => lesson.chapter === chapter);
}

/** UCI form of a move: from + to + promotion letter. */
export function toUci(from: string, to: string, promotion?: string | null): string {
  return `${from}${to}${promotion ?? ""}`;
}

/**
 * Did this move, played in this position, meet the step's goal?
 * An illegal move never does.
 */
export function meetsGoal(fen: string, goal: LessonGoal, from: string, to: string, promotion?: string | null): boolean {
  const chess = new Chess(fen);
  let move;
  try {
    move = chess.move({ from, to, promotion: promotion ?? "q" });
  } catch {
    return false;
  }
  if (!move) return false;
  if (goal.kind === "mate") return chess.isCheckmate();
  if (goal.kind === "piece") return move.piece === goal.piece;
  return goal.accept.includes(toUci(move.from, move.to, move.promotion)) || goal.accept.includes(toUci(move.from, move.to));
}

/**
 * The position each step of a lesson starts from, following scripted replies
 * through steps that carry on from the previous one.
 */
export function stepPositions(lesson: Lesson): string[] {
  const positions: string[] = [];
  let carried: string | null = null;
  for (const step of lesson.steps) {
    const fen = step.fen ?? carried;
    if (!fen) throw new Error(`lesson "${lesson.id}" has a step with no position to start from`);
    positions.push(fen);
    // Follow the first accepted move and the scripted reply to find where a
    // following step picks up.
    const chess = new Chess(fen);
    const sample = step.goal.kind === "move" ? step.goal.accept[0] : step.hint.length >= 2 ? step.hint[0] + step.hint[1] : null;
    carried = null;
    if (!sample) continue;
    try {
      chess.move({ from: sample.slice(0, 2), to: sample.slice(2, 4), promotion: sample[4] ?? "q" });
      if (step.reply) chess.move({ from: step.reply.slice(0, 2), to: step.reply.slice(2, 4), promotion: step.reply[4] ?? "q" });
      carried = chess.fen();
    } catch {
      carried = null;
    }
  }
  return positions;
}
