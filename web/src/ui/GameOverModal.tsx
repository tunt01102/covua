import { useState } from "react";
import { Check, Copy, Home, Swords } from "lucide-react";

import type { Reward } from "../core/progress";
import type { Faction, GameResult } from "../core/types";
import { sideName, tOr, useT } from "../i18n";
import { SIDES, resultToken } from "@game/pieces";
import { Crest } from "./Heraldry";
import { RewardCard } from "./RewardCard";

interface GameOverModalProps {
  result: GameResult;
  pgn: string;
  playerColor: Faction;
  versusComputer: boolean;
  /** Points and badges this game earned (ranked games against the computer). */
  reward?: Reward | null;
  onRematch: () => void;
  onMenu: () => void;
}

export function GameOverModal({ result, pgn, playerColor, versusComputer, reward, onRematch, onMenu }: GameOverModalProps) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const draw = result.winner === null;
  const playerWon = versusComputer && result.winner === playerColor;
  const headline = draw
    ? t("over.draw")
    : playerWon
      ? t("over.victory")
      : versusComputer
        ? t("over.defeat")
        : t("over.sideWins", { side: sideName(result.winner as Faction) });

  const copyPgn = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.warn("[ui] clipboard unavailable", error);
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/65 px-5 py-4 backdrop-blur-[3px]">
      <div className="mc-parchment mc-goldleaf mc-rise flex max-h-full w-full max-w-md flex-col overflow-hidden" data-testid="game-over">
        <div className="mc-scroll overflow-y-auto px-6 pb-6 pt-7 text-center">
          <div className="flex justify-center gap-3">
            {result.winner ? (
              <Crest faction={result.winner} size={44} active />
            ) : (
              <>
                <Crest faction={SIDES[0]} size={34} />
                <Crest faction={SIDES[1]} size={34} />
              </>
            )}
          </div>

          <h2 className="mc-display mc-title mt-4 text-3xl font-bold uppercase tracking-[0.12em] text-[#43301a]">
            {headline}
          </h2>
          <div className="mc-rule mx-auto mt-2 w-40 opacity-70" />
          <p className="mt-2 text-sm italic text-[#6a5334]">{tOr(`reason.${result.reason}`, result.reason)}</p>
          {result.score ? (
            <p className="mc-display mt-1 text-base text-[#43301a]" data-testid="final-score">
              {SIDES.map((side) => `${sideName(side)} ${result.score?.[side]}`).join(" · ")} ({resultToken(result)})
            </p>
          ) : null}

          {reward ? (
            <div className="mt-4">
              <RewardCard reward={reward} />
            </div>
          ) : null}

          <div className="mt-5 max-h-24 overflow-y-auto rounded-sm border border-[#8a652255] bg-[#00000010] p-3 text-left font-mono text-[0.7rem] leading-relaxed text-[#4a3a24]">
            {pgn.length > 0 ? pgn : t("over.noMoves")}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" className="mc-btn mc-btn-primary flex items-center justify-center gap-2" onClick={onRematch}>
              <Swords size={15} /> {t("over.rematch")}
            </button>
            <button type="button" className="mc-btn flex items-center justify-center gap-2" onClick={onMenu}>
              <Home size={15} /> {t("over.menu")}
            </button>
          </div>
          <button
            type="button"
            className="mc-btn mt-2 flex w-full items-center justify-center gap-2"
            onClick={() => void copyPgn()}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t("over.copied") : t("over.copy")}
          </button>
        </div>
      </div>
    </div>
  );
}
