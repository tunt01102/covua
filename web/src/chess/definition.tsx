/** Chess, as the shared interface uses it (kit/contract.ts). */
import { useMemo } from "react";
import { Chess } from "chess.js";

import { Analyst } from "../ai/analyst";
import { ILLEGAL_MOVES_TO_LOSE } from "../core/fairPlay";
import { GameController } from "../core/gameController";
import type { GameDefinition, MiniBoardProps, ReplayStep } from "../kit/contract";
import { SceneEngine } from "../scene/sceneEngine";

const GLYPH: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };

function MiniBoard({ fen, flip, last }: MiniBoardProps) {
  const rows = useMemo(() => new Chess(fen).board(), [fen]);
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const rank = flip ? r : 7 - r;
      const file = flip ? 7 - f : f;
      const square = `${"abcdefgh"[file]}${rank + 1}`;
      const piece = rows[7 - rank][file];
      const dark = (rank + file) % 2 === 0;
      const lit = last && (last.from === square || last.to === square);
      cells.push(
        <span
          key={square}
          className="flex aspect-square items-center justify-center text-[1.35rem] leading-none sm:text-[1.6rem]"
          style={{
            background: lit ? (dark ? "#b59a3a" : "#e3cf68") : dark ? "#7a5c3c" : "#e7d3aa",
            color: piece?.color === "w" ? "#fffdf5" : "#15110c",
            textShadow: piece?.color === "w" ? "0 0 2px #000, 0 1px 1px #000" : "0 0 1px rgba(255,255,255,0.35)",
          }}
        >
          {piece ? GLYPH[piece.type] : ""}
        </span>,
      );
    }
  }
  return (
    <div className="grid w-full max-w-[19rem] grid-cols-8 overflow-hidden rounded border border-[#8a6522]" data-testid="review-board" data-fen={fen}>
      {cells}
    </div>
  );
}

function replay(record: readonly string[]): ReplayStep[] {
  const chess = new Chess();
  const list: ReplayStep[] = [{ fen: chess.fen(), last: null, text: "", by: null }];
  try {
    for (const san of record) {
      const move = chess.move(san);
      list.push({ fen: chess.fen(), last: { from: move.from, to: move.to }, text: san, by: move.color });
    }
  } catch {
    // A record that does not replay shows as far as it goes.
  }
  return list;
}

export const game: GameDefinition = {
  createController: () => new GameController(),
  createScene: (canvas, controller, callbacks, { quality, arena, era }) =>
    new SceneEngine(canvas, controller as GameController, callbacks, quality, arena, era),
  createAnalyst: () => new Analyst(),
  MiniBoard,
  replay,
  tournamentRules: (touchMove) =>
    (
      [
        ["Swiss system: each round you meet a player on the same score whom you have not played. Win 1, draw ½, loss 0. Ties are split by Buchholz (your opponents' scores).", "Hệ Thuỵ Sĩ: mỗi vòng gặp một đối thủ cùng điểm chưa từng gặp. Thắng 1, hoà ½, thua 0. Bằng điểm thì xét hệ số Buchholz (tổng điểm các đối thủ)."],
        ["The clock runs on your move. If your time runs out you lose, unless your opponent could never checkmate, which is a draw.", "Đồng hồ chạy khi tới lượt bạn. Hết giờ là thua, trừ khi đối thủ không còn đủ quân để chiếu hết thì hoà."],
        touchMove
          ? ["Touch-move is on: a piece you have picked up must be moved if it can move.", "Chạm quân phải đi đang bật: đã chọn quân nào đi được thì phải đi quân đó."]
          : ["Touch-move is off: you may put a piece back down and pick another one.", "Chạm quân phải đi đang tắt: được đặt quân xuống và chọn quân khác."],
        [`Illegal move: the first one gives your opponent two extra minutes; the second (${ILLEGAL_MOVES_TO_LOSE}) loses the game.`, `Nước đi sai luật: lần đầu đối thủ được cộng 2 phút; lần thứ ${ILLEGAL_MOVES_TO_LOSE} bị xử thua.`],
        ["No take-backs and no hints.", "Không đi lại, không gợi ý."],
        ["You may adjourn a game and finish it later. Withdrawing forfeits every game not yet played.", "Có thể hoãn ván để đấu tiếp lần sau. Rút khỏi giải thì mọi trận chưa đấu bị xử thua bỏ cuộc."],
        ["Draws: stalemate, threefold repetition, the fifty-move rule and not enough pieces to mate are declared automatically.", "Hoà: hết nước đi, lặp thế cờ ba lần, luật 50 nước và không đủ quân chiếu hết được tự động xử hoà."],
      ] as [string, string][]
    ).map(([en, vi]) => ({ en, vi })),
  setups: null,
  tournamentSetup: () => undefined,
  settings: { era: true, fightStyle: true, touchMove: true, badges: true, rotate: true, faces: null },
  HudExtras: null,
};
