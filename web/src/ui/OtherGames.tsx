/**
 * A quiet row under the main menu: the other games this app carries.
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

const CARDS: Record<string, { mark: string; name: Words; note: Words }> = {
  chess: { mark: "♞", name: { vi: "Cờ Vua", en: "Chess" }, note: { vi: "Về trò chính: cờ vua", en: "Back to the main game: chess" } },
  xiangqi: { mark: "帥", name: { vi: "Cờ Tướng", en: "Xiangqi" }, note: { vi: "Xe, Pháo, Mã bên dòng sông", en: "Chariots, cannons and horses across the river" } },
  go: { mark: "●", name: { vi: "Cờ Vây", en: "Go" }, note: { vi: "Đặt quân, vây đất", en: "Place stones, surround land" } },
  cube: { mark: "▦", name: { vi: "Rubik", en: "Cube" }, note: { vi: "Học xoay khối lập phương", en: "Learn to solve the cube" } },
};

function desktopGames(): DesktopGames | null {
  return (globalThis as unknown as { desktop?: { games?: DesktopGames } }).desktop?.games ?? null;
}

export function OtherGames() {
  const games = desktopGames();
  const others = games?.list.filter((entry) => entry.id !== games.current && CARDS[entry.id]) ?? [];
  if (!games || others.length === 0) return null;
  return (
    <div className="mc-fade mt-4 flex shrink-0 flex-wrap items-center justify-center gap-2" data-testid="other-games">
      <span className="mc-display text-[0.62rem] uppercase tracking-[0.26em] text-[#7d6f57]">
        {pick(games.current === "chess" ? { vi: "Khám phá thêm", en: "More to explore" } : { vi: "Trò khác", en: "Other games" })}
      </span>
      {others.map((entry) => {
        const card = CARDS[entry.id];
        return (
          <button
            key={entry.id}
            type="button"
            className="mc-chip px-3 py-1 text-[0.78rem]"
            data-game={entry.id}
            title={pick(card.note)}
            onClick={() => void games.open(entry.id, getActiveProfile().name)}
          >
            <span aria-hidden="true" className="mr-1.5 opacity-80">{card.mark}</span>
            {pick(card.name)}
          </button>
        );
      })}
    </div>
  );
}
