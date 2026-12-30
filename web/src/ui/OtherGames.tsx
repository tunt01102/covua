/**
 * The row under the main menu: the other games this app carries, one picture
 * tile each, in that game's own colour so a child can tell them apart at a glance
 * (the colours and the tile are in medieval.css, under "other games").
 *
 * Only the desktop app has them (window.desktop.games, desktop/src/preload.cjs);
 * a game opened in a browser, or packaged alone, shows nothing here.
 */
import { getActiveProfile } from "../core/profileStore";
import { pick } from "../i18n";
import type { Words } from "../core/progress";

interface DesktopGames {
  current: string | null;
  list: { id: string; name: string }[];
  open(id: string, player?: string): Promise<boolean>;
}

const CARDS: Record<string, { art: React.ReactNode; name: Words; note: Words }> = {
  chess: { art: <ChessArt />, name: { vi: "Cờ Vua", en: "Chess" }, note: { vi: "Về trò chính", en: "Back to the main game" } },
  xiangqi: { art: <XiangqiArt />, name: { vi: "Cờ Tướng", en: "Xiangqi" }, note: { vi: "Xe, Pháo, Mã qua sông", en: "Chariots across the river" } },
  go: { art: <GoArt />, name: { vi: "Cờ Vây", en: "Go" }, note: { vi: "Đặt quân, vây đất", en: "Place stones, win land" } },
  cube: { art: <CubeArt />, name: { vi: "Rubik", en: "Cube" }, note: { vi: "Học xoay khối", en: "Learn to solve it" } },
};

function desktopGames(): DesktopGames | null {
  return (globalThis as unknown as { desktop?: { games?: DesktopGames } }).desktop?.games ?? null;
}

export function OtherGames() {
  const games = desktopGames();
  const others = games?.list.filter((entry) => entry.id !== games.current && CARDS[entry.id]) ?? [];
  if (!games || others.length === 0) return null;
  const label = pick(games.current === "chess" ? { vi: "Khám phá thêm", en: "More to explore" } : { vi: "Trò khác", en: "Other games" });
  return (
    <nav className="mc-games mc-fade" data-testid="other-games" aria-label={label}>
      <span className="mc-games-label mc-display">{label}</span>
      {others.map((entry) => {
        const card = CARDS[entry.id];
        return (
          <button
            key={entry.id}
            type="button"
            className="mc-game-tile"
            data-game={entry.id}
            title={pick(card.note)}
            onClick={() => void games.open(entry.id, getActiveProfile().name)}
          >
            <span className="mc-game-art" aria-hidden="true">{card.art}</span>
            <span className="mc-game-text">
              <span className="mc-game-name mc-display">{pick(card.name)}</span>
              <span className="mc-game-note">{pick(card.note)}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

// The pictures: drawn here, so they look the same on every computer whatever fonts it has.

function ChessArt() {
  return (
    <svg viewBox="0 0 40 40">
      <rect width="40" height="40" rx="7" fill="#1f4fae" />
      <path d="M0 20h20V0h13a7 7 0 0 1 7 7v13H20v20H7a7 7 0 0 1-7-7z" fill="#3f7fe6" />
      <g fill="#fdf6e3" stroke="#10254f" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M11.5 33.5h17v-3.2h-2.6c-1.2-4.2-3.4-6.8-3.6-11.300h2.200v-2.600h-9v2.600h2.200c-.2 4.5-2.4 7.1-3.6 11.300h-2.600z" />
        <circle cx="20" cy="11.5" r="5.3" />
      </g>
    </svg>
  );
}

function XiangqiArt() {
  return (
    <svg viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="19" fill="#b5201a" />
      <circle cx="20" cy="20" r="16" fill="#fbeccb" />
      <circle cx="20" cy="20" r="12.5" fill="none" stroke="#c8281f" strokeWidth="1.6" />
      {/* 帥, the red general, in strokes */}
      <g fill="none" stroke="#c8281f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13.5 13v9.500M16.8 12.500v11.500M13.5 17.500h3.3" />
        <path d="M20.5 15.500h8M24.5 12.500v15.500M21 19.500h7v5.500M21 19.500v5" />
      </g>
    </svg>
  );
}

function GoArt() {
  return (
    <svg viewBox="0 0 40 40">
      <rect width="40" height="40" rx="7" fill="#e3b565" />
      <path d="M9 4v32M20 4v32M31 4v32M4 9h32M4 20h32M4 31h32" stroke="#6b4a1c" strokeWidth="1.3" />
      <circle cx="9" cy="9" r="6.2" fill="#16181c" />
      <circle cx="20" cy="20" r="6.2" fill="#16181c" />
      <circle cx="31" cy="20" r="6.2" fill="#fbfaf5" stroke="#8d8674" strokeWidth="0.9" />
      <circle cx="20" cy="31" r="6.2" fill="#fbfaf5" stroke="#8d8674" strokeWidth="0.9" />
    </svg>
  );
}

const STICKERS = ["#f4f4f0", "#ffd52e", "#e23b2e", "#2f6fe0", "#ff8a1f", "#2faa55", "#e23b2e", "#f4f4f0", "#ffd52e"];

function CubeArt() {
  return (
    <svg viewBox="0 0 40 40">
      <rect width="40" height="40" rx="7" fill="#14151a" />
      {STICKERS.map((fill, index) => (
        <rect key={index} x={3.5 + (index % 3) * 11.5} y={3.5 + Math.floor(index / 3) * 11.5} width="10" height="10" rx="2.2" fill={fill} />
      ))}
    </svg>
  );
}
