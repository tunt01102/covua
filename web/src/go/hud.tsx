/** Go's own controls over the board: passing, and agreeing on the count. */
import { Flag, Hand, Play } from "lucide-react";

import { sideName, useT, type Vars } from "../i18n";
import type { GameDefinition } from "../kit/contract";
import type { KitSnapshot } from "../kit/core/controller";

export const HudExtras: NonNullable<GameDefinition["HudExtras"]> = ({ snapshot, online, onAction }) => {
  // The lines of this panel are Go's own (messages.ts), unknown to the shared key list.
  const t = useT() as (key: string, vars?: Vars) => string;
  const { status, mode, phase, turn, playerColor, busy, thinking, moves, scoring, paused, networkReady } = snapshot as unknown as KitSnapshot;
  if (status !== "playing" || mode === "demo") return null;
  const mine = mode === "hotseat" || turn === playerColor;

  if (phase === "scoring" && scoring) {
    const lead = scoring.b - scoring.w;
    const waiting = online && scoring.accepted[playerColor];
    const foeAgreed = online && scoring.accepted[playerColor === "w" ? "b" : "w"];
    // Beside the board, not over it: the groups along its near edge must stay in reach.
    return (
      <div className="pointer-events-none absolute right-4 top-48 z-20 w-60 max-w-[45vw]">
        <div className="mc-slate pointer-events-auto p-4 text-center" data-testid="go-scoring" role="status">
          <p className="mc-display text-[0.7rem] uppercase tracking-[0.25em] text-amber-100/70">{t("go.scoring")}</p>
          <p className="mt-1 text-xl" data-testid="go-count" data-black={scoring.b} data-white={scoring.w}>
            ● {scoring.b} — ○ {scoring.w}
          </p>
          <p className="text-amber-50/70 mt-0.5 text-sm">{lead === 0 ? t("go.even") : t("go.lead", { side: sideName(lead > 0 ? "b" : "w"), n: Math.abs(lead) })}</p>
          <p className="text-amber-50/70 mt-2 text-sm italic">{waiting ? t("go.waiting") : foeAgreed ? t("go.agreed") : t(mode === "ai" ? "go.scoring.fixed" : "go.scoring.mark")}</p>
          <div className="mt-3 flex flex-col gap-2">
            <button type="button" className="mc-btn mc-btn-primary inline-flex items-center justify-center gap-2" disabled={busy || waiting} onClick={() => onAction("accept")} data-testid="go-accept">
              <Flag size={14} aria-hidden="true" /> {t("go.accept")}
            </button>
            <button type="button" className="mc-btn inline-flex items-center justify-center gap-2" disabled={busy} onClick={() => onAction("resume")} data-testid="go-resume">
              <Play size={14} aria-hidden="true" /> {t("go.resume")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const last = moves[moves.length - 1];
  const passed = last !== undefined && !last.to;
  const ready = mine && !busy && !thinking && !paused && (!online || networkReady);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center gap-2 px-3">
      {passed ? (
        <p className="mc-slate px-3 py-1.5 text-sm" role="status" data-testid="go-passed">
          {t("go.passed", { side: sideName(last.color) })}
        </p>
      ) : null}
      <button type="button" className="mc-btn pointer-events-auto inline-flex items-center gap-2" disabled={!ready} onClick={() => onAction("pass")} title={t("go.pass.title")} data-testid="go-pass">
        <Hand size={14} aria-hidden="true" /> {t("go.pass")}
      </button>
    </div>
  );
};
