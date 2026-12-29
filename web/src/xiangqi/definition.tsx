/** Xiangqi, as the shared interface uses it (kit/contract.ts). */
import { useMemo } from "react";

import { Xiangqi } from "../../../server/rules/xiangqi.js";
import { ILLEGAL_MOVES_TO_LOSE } from "../core/fairPlay";
import { getLang } from "../i18n";
import type { GameDefinition, MiniBoardProps, ReplayStep } from "../kit/contract";
import type { KitController } from "../kit/core/controller";
import { XiangqiEngine } from "./ai/engine";
import { createAnalyst, createController } from "./game";
import { pieceGlyph } from "./pieces";
import { INK } from "./scene/faces";
import { XiangqiScene } from "./scene/scene";

/** The position as a small flat board, for the review screen. */
function MiniBoard({ fen, flip, last }: MiniBoardProps) {
  const pieces = useMemo(() => new Xiangqi(fen).pieces(), [fen]);
  const at = (square: string): [number, number] => {
    const col = "abcdefghi".indexOf(square[0]);
    const row = Number(square.slice(1)) - 1;
    return flip ? [8 - col, row] : [col, 9 - row];
  };
  return (
    <svg viewBox="-0.75 -0.75 9.5 10.5" className="w-full max-w-[19rem] rounded border border-[#8a6522]" style={{ background: "#dcb06c" }} data-testid="review-board" data-fen={fen} role="img">
      <g stroke="#5a3214" strokeWidth={0.035} fill="none">
        {Array.from({ length: 10 }, (_, row) => <path key={`r${row}`} d={`M0 ${row}H8`} />)}
        {Array.from({ length: 9 }, (_, col) => <path key={`c${col}`} d={col === 0 || col === 8 ? `M${col} 0V9` : `M${col} 0V4M${col} 5V9`} />)}
        <path d="M3 0L5 2M5 0L3 2M3 7L5 9M5 7L3 9" />
      </g>
      {last ? [last.from, last.to].map((square) => <circle key={square} cx={at(square)[0]} cy={at(square)[1]} r={0.5} fill="#f2c94c" opacity={0.75} />) : null}
      {pieces.map(({ square, kind, color }) => {
        const [x, y] = at(square);
        return (
          <g key={square}>
            <circle cx={x} cy={y} r={0.42} fill="#f2ddb0" stroke={INK[color]} strokeWidth={0.05} />
            <text x={x} y={y + 0.2} fontSize={0.56} textAnchor="middle" fill={INK[color]} fontWeight={700}>
              {pieceGlyph(kind, color)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function replay(record: readonly string[]): ReplayStep[] {
  const game = new Xiangqi();
  const list: ReplayStep[] = [{ fen: game.fen(), last: null, text: "", by: null }];
  for (const action of record) {
    const move = game.play(action);
    if (!move) break;
    list.push({ fen: game.fen(), last: { from: move.from, to: move.to }, text: move.text[getLang()], by: move.color });
  }
  return list;
}

const newEngine = (): XiangqiEngine => new XiangqiEngine();

export const game: GameDefinition = {
  createController: () => createController(newEngine),
  createScene: (canvas, controller, callbacks, options) => new XiangqiScene(canvas, controller as unknown as KitController<Xiangqi>, callbacks, options),
  createAnalyst: () => createAnalyst(newEngine, (engine) => !(engine as XiangqiEngine).strongEngineReady),
  MiniBoard,
  replay,
  tournamentRules: (touchMove) =>
    (
      [
        ["Swiss system: each round you meet a player on the same score whom you have not played. Win 1, draw ½, loss 0. Ties are split by Buchholz (your opponents' scores).", "Hệ Thuỵ Sĩ: mỗi vòng gặp một đối thủ cùng điểm chưa từng gặp. Thắng 1, hoà ½, thua 0. Bằng điểm thì xét hệ số Buchholz (tổng điểm các đối thủ)."],
        ["The clock runs on your move. If your time runs out you lose, unless your opponent has no piece left that can cross the river, which is a draw.", "Đồng hồ chạy khi tới lượt bạn. Hết giờ là thua, trừ khi đối thủ không còn quân nào qua được sông thì hoà."],
        touchMove
          ? ["Touch-move is on: a piece you have picked up must be moved if it can move.", "Chạm quân phải đi đang bật: đã chọn quân nào đi được thì phải đi quân đó."]
          : ["Touch-move is off: you may put a piece back down and pick another one.", "Chạm quân phải đi đang tắt: được đặt quân xuống và chọn quân khác."],
        [`Illegal move: the first one gives your opponent two extra minutes; the second (${ILLEGAL_MOVES_TO_LOSE}) loses the game.`, `Nước đi sai luật: lần đầu đối thủ được cộng 2 phút; lần thứ ${ILLEGAL_MOVES_TO_LOSE} bị xử thua.`],
        ["No take-backs and no hints.", "Không đi lại, không gợi ý."],
        ["You may adjourn a game and finish it later. Withdrawing forfeits every game not yet played.", "Có thể hoãn ván để đấu tiếp lần sau. Rút khỏi giải thì mọi trận chưa đấu bị xử thua bỏ cuộc."],
        ["A side with no legal move loses. Checking for ever loses the game for the side that checks.", "Bên hết nước đi bị xử thua. Chiếu dai lặp lại mãi thì bên chiếu bị xử thua."],
        ["Draws: the same position three times without perpetual check, sixty moves each without a capture, and no piece left that can win are declared automatically.", "Hoà: lặp thế cờ ba lần mà không phải chiếu dai, mỗi bên đi 60 nước không ăn quân, và không còn quân nào đủ sức thắng được tự động xử hoà."],
      ] as [string, string][]
    ).map(([en, vi]) => ({ en, vi })),
  setups: null,
  tournamentSetup: () => undefined,
  settings: {
    era: false,
    fightStyle: false,
    touchMove: true,
    badges: false,
    rotate: true,
    faces: {
      title: { vi: "Mặt quân cờ", en: "Piece faces" },
      choices: [
        { id: "hanzi", label: { vi: "Chữ Hán", en: "Characters" }, sample: "帥" },
        { id: "letters", label: { vi: "Chữ cái", en: "Letters" }, sample: "Tg" },
        { id: "icons", label: { vi: "Hình vẽ", en: "Pictures" }, sample: "♞" },
      ],
      initial: "hanzi",
    },
  },
  HudExtras: null,
};
