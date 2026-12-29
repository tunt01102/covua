/** What a chess player can earn that other games cannot. */
import { atLeast, clean, matchBadges, SCHOOL_BADGES, won } from "../kit/core/badges";
import type { MatchBadge, MatchSummary, Words } from "../core/progress";
import type { GameSnapshot, PieceKind } from "../core/types";

export { SCHOOL_BADGES };

/** The highest title. */
export const TOP_RANK: Words = { vi: "Vua cờ", en: "Chess King" };

const mateWith = (kind: PieceKind, icon: string, vi: string, en: string, pieceVi: string, pieceEn: string): MatchBadge => ({
  id: `mate-${kind}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Chiếu hết bằng quân ${pieceVi}`, en: `Deliver checkmate with a ${pieceEn}` },
  earned: (_, game) => won(game) && game.reason === "checkmate" && game.matePiece === kind,
});

const SPEED: readonly MatchBadge[] = [
  // How fast: counted in the player's own moves and thinking time.
  {
    id: "swift-30",
    group: "speed",
    icon: "Wind",
    title: { vi: "Nhanh như gió", en: "Swift as the Wind" },
    how: { vi: "Thắng trong vòng 30 nước đi của bạn", en: "Win within 30 of your own moves" },
    earned: (_, game) => won(game) && game.playerMoves <= 30,
  },
  {
    id: "swift-20",
    group: "speed",
    icon: "Zap",
    title: { vi: "Tia chớp", en: "Lightning" },
    how: { vi: "Thắng trong vòng 20 nước đi của bạn", en: "Win within 20 of your own moves" },
    earned: (_, game) => won(game) && game.playerMoves <= 20,
  },
  {
    id: "swift-10",
    group: "speed",
    icon: "Rocket",
    title: { vi: "Chiếu hết thần tốc", en: "Blitz Mate" },
    how: { vi: "Chiếu hết trong vòng 10 nước đi của bạn", en: "Checkmate within 10 of your own moves" },
    earned: (_, game) => won(game) && game.reason === "checkmate" && game.playerMoves <= 10,
  },
  {
    id: "quick-thinker",
    group: "speed",
    icon: "Timer",
    title: { vi: "Suy nghĩ nhanh", en: "Quick Thinker" },
    how: {
      vi: "Thắng cấp Dễ trở lên với tổng thời gian nghĩ dưới 3 phút",
      en: "Win at Easy or above using under 3 minutes of thinking time",
    },
    earned: (_, game) => won(game) && atLeast(game, "easy") && game.thinkSeconds <= 180,
  },
];

const STYLE: readonly MatchBadge[] = [
  // How it was won.
  mateWith("q", "Crown", "Hậu ra tay", "The Queen Strikes", "Hậu", "queen"),
  mateWith("r", "Castle", "Xe phá thành", "Rook Roller", "Xe", "rook"),
  mateWith("b", "Wand", "Tịnh xuất chiêu", "Bishop's Spell", "Tịnh", "bishop"),
  mateWith("n", "Feather", "Mã đáo thành công", "Knight's Triumph", "Mã", "knight"),
  mateWith("p", "Star", "Tốt nhỏ lập công lớn", "The Mighty Pawn", "Tốt", "pawn"),
  {
    id: "promotion-win",
    group: "style",
    icon: "ArrowUpCircle",
    title: { vi: "Tốt hoá Hậu", en: "Promotion" },
    how: { vi: "Phong cấp một quân Tốt rồi thắng ván đó", en: "Promote a pawn and win that game" },
    earned: (_, game) => won(game) && game.promotions > 0,
  },
  {
    id: "castle-win",
    group: "style",
    icon: "Home",
    title: { vi: "Vua về thành", en: "Safe at Home" },
    how: { vi: "Nhập thành rồi thắng ván đó", en: "Castle and win that game" },
    earned: (_, game) => won(game) && game.castled,
  },
  {
    id: "keep-queen",
    group: "style",
    icon: "Heart",
    title: { vi: "Bảo vệ Hậu", en: "Queen's Guard" },
    how: { vi: "Thắng mà không để mất quân Hậu", en: "Win without losing your queen" },
    earned: (_, game) => won(game) && !game.piecesLost.includes("q"),
  },
  {
    id: "iron-army",
    group: "style",
    icon: "ShieldCheck",
    title: { vi: "Đội quân thép", en: "Iron Army" },
    how: { vi: "Thắng cấp Dễ trở lên mà mất không quá 3 quân", en: "Win at Easy or above losing at most 3 pieces" },
    earned: (_, game) => won(game) && atLeast(game, "easy") && game.piecesLost.length <= 3,
  },
  {
    id: "no-takeback",
    group: "style",
    icon: "BadgeCheck",
    title: { vi: "Hạ cờ không hối", en: "No Take-backs" },
    how: {
      vi: "Thắng cấp Trung bình trở lên, không đi lại nước nào",
      en: "Win at Medium or above without taking a move back",
    },
    earned: (_, game) => clean(game) && atLeast(game, "medium"),
  },
  {
    id: "black-win",
    group: "style",
    icon: "Moon",
    title: { vi: "Hậu phát chế nhân", en: "Second to Move, First to Win" },
    how: { vi: "Thắng khi cầm quân Đen", en: "Win playing Black" },
    earned: (_, game) => won(game) && game.playerColor === "b",
  },
];

export const MATCH_BADGES = matchBadges({ speed: SPEED, style: STYLE });

/** Chess badges read everything they need from the shared summary. */
export function matchFacts(_game: Pick<GameSnapshot, "moves" | "playerColor" | "result" | "setup">): MatchSummary["facts"] {
  return undefined;
}
