/** Go, as the shared interface uses it (kit/contract.ts). */
import { useMemo } from "react";

import { Go, KOMI, emptyBoard } from "../../../server/rules/go.js";
import type { TierId } from "../core/types";
import { ILLEGAL_MOVES_TO_LOSE } from "../core/fairPlay";
import { getLang } from "../i18n";
import type { GameDefinition, MiniBoardProps, ReplayStep } from "../kit/contract";
import { playEntry, type KitController } from "../kit/core/controller";
import { GoEngine } from "./ai/engine";
import { DEFAULT_SIZE, SIZE_IDS, TIER_SIZE, createAnalyst, createController } from "./game";
import { HudExtras } from "./hud";
import { LETTERS, starPoints } from "./scene/board";
import { GoScene } from "./scene/scene";

/** The position as a small flat board, for the review screen. */
function MiniBoard({ fen, flip, last }: MiniBoardProps) {
  const { size, stones } = useMemo(() => {
    const game = new Go(fen);
    return { size: game.size, stones: game.pieces() };
  }, [fen]);
  const end = size - 1;
  const at = (col: number, row: number): [number, number] => (flip ? [end - col, row] : [col, end - row]);
  const place = (square: string): [number, number] => at(LETTERS.indexOf(square[0]), Number(square.slice(1)) - 1);
  return (
    <svg viewBox={`-0.8 -0.8 ${size + 0.6} ${size + 0.6}`} className="w-full max-w-[19rem] rounded border border-[#8a6522]" style={{ background: "#dcab62" }} data-testid="review-board" data-fen={fen} role="img">
      <path d={Array.from({ length: size }, (_, i) => `M${i} 0V${end}M0 ${i}H${end}`).join("")} stroke="#3a220e" strokeWidth={0.035} strokeLinecap="square" fill="none" />
      {starPoints(size).map(([col, row]) => <circle key={`${col}-${row}`} cx={at(col, row)[0]} cy={at(col, row)[1]} r={0.09} fill="#3a220e" />)}
      {stones.map(({ square, color }) => {
        const [x, y] = place(square);
        return <circle key={square} cx={x} cy={y} r={0.46} fill={color === "b" ? "#17181d" : "#f5f0e4"} stroke={color === "b" ? "#000" : "#8d8474"} strokeWidth={0.04} />;
      })}
      {last?.to ? <circle cx={place(last.to)[0]} cy={place(last.to)[1]} r={0.2} fill="none" stroke="#e0641c" strokeWidth={0.1} /> : null}
    </svg>
  );
}

/** Black sits in the first seat. */
const seatOf = (side: "w" | "b"): "w" | "b" => (side === "b" ? "w" : "b");

function replay(record: readonly string[], tier: TierId): ReplayStep[] {
  const game = new Go(emptyBoard(Number(TIER_SIZE[tier])));
  const list: ReplayStep[] = [{ fen: game.fen(), last: null, text: "", by: null }];
  for (const entry of record) {
    const move = playEntry(game, entry);
    if (!move) break;
    // Marking stones and agreeing are not moves: the count is on the result.
    if (move.type !== "place" && move.type !== "pass") continue;
    list.push({ fen: game.fen(), last: move.to ? { from: move.from, to: move.to } : null, text: move.text[getLang()], by: seatOf(move.color) });
  }
  return list;
}

const newEngine = (): GoEngine => new GoEngine();

export const game: GameDefinition = {
  createController: () => createController(newEngine),
  createScene: (canvas, controller, callbacks, options) => new GoScene(canvas, controller as unknown as KitController<Go>, callbacks, options),
  createAnalyst: () => createAnalyst(newEngine),
  MiniBoard,
  replay,
  tournamentRules: () =>
    (
      [
        ["Swiss system: each round you meet a player on the same score whom you have not played. Win 1, draw ½, loss 0. Ties are split by Buchholz (your opponents' scores).", "Hệ Thuỵ Sĩ: mỗi vòng gặp một đối thủ cùng điểm chưa từng gặp. Thắng 1, hoà ½, thua 0. Bằng điểm thì xét hệ số Buchholz (tổng điểm các đối thủ)."],
        ["Class and school events are played on 9×9, city and national on 13×13, continental and world on 19×19.", "Giải lớp và giải trường đấu trên bàn 9×9, giải thành phố và quốc gia trên bàn 13×13, giải châu lục và thế giới trên bàn 19×19."],
        [`Chinese counting: stones on the board plus surrounded points. White is given ${KOMI} points for moving second, so there are no draws.`, `Tính điểm kiểu Trung Quốc: quân trên bàn cộng đất vây được. Trắng đi sau nên được cộng ${String(KOMI).replace(".", ",")} điểm, vì vậy không có hoà.`],
        ["When both sides pass, play stops and the count begins. If you do not agree with it, play on.", "Hai bên cùng bỏ lượt thì dừng đánh và tính điểm. Không đồng ý với kết quả đếm thì đánh tiếp."],
        ["The clock runs on your move and stops during the count. If your time runs out you lose.", "Đồng hồ chạy khi tới lượt bạn và dừng lúc tính điểm. Hết giờ là thua."],
        [`Illegal move (retaking a ko at once, or a stone with no liberty): the first one gives your opponent two extra minutes; the second (${ILLEGAL_MOVES_TO_LOSE}) loses the game.`, `Nước đi sai luật (ăn lại cướp ngay, hoặc đặt quân hết khí): lần đầu đối thủ được cộng 2 phút; lần thứ ${ILLEGAL_MOVES_TO_LOSE} bị xử thua.`],
        ["No take-backs and no hints.", "Không đi lại, không gợi ý."],
        ["You may adjourn a game and finish it later. Withdrawing forfeits every game not yet played.", "Có thể hoãn ván để đấu tiếp lần sau. Rút khỏi giải thì mọi trận chưa đấu bị xử thua bỏ cuộc."],
      ] as [string, string][]
    ).map(([en, vi]) => ({ en, vi })),
  setups: {
    title: { vi: "Cỡ bàn", en: "Board size" },
    choices: SIZE_IDS.map((id) => ({ id, label: `${id} × ${id}` })),
    initial: String(DEFAULT_SIZE),
  },
  tournamentSetup: (tier) => TIER_SIZE[tier],
  settings: {
    era: false,
    fightStyle: false,
    touchMove: false,
    badges: false,
    rotate: false,
    faces: {
      title: { vi: "Đánh dấu nước đi", en: "Move marks" },
      choices: [
        { id: "last", label: { vi: "Nước cuối", en: "Last move" }, sample: "◉" },
        { id: "numbers", label: { vi: "Số thứ tự", en: "Numbers" }, sample: "12" },
        { id: "none", label: { vi: "Không", en: "None" }, sample: "●" },
      ],
      initial: "last",
    },
  },
  HudExtras,
};
