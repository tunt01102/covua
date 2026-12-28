import { Flag, Hourglass, Play, Search, Swords, Users } from "lucide-react";

import { playerStanding, tierOf, type Violation } from "../core/tournament";
import type { Faction, GameResult } from "../core/types";
import { getLang, pick, tOr, useT } from "../i18n";
import { RewardCard } from "./RewardCard";
import { TrophyMedal } from "./TrophyArt";
import type { GameClosed } from "./tournamentActions";

const L = (en: string, vi: string): string => (getLang() === "vi" ? vi : en);

/** Asked when the player wants to leave a tournament game that is still going. */
export function TournamentLeaveDialog({ onAdjourn, onResign, onStay }: { onAdjourn: () => void; onResign: () => void; onStay: () => void }) {
  useT();
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/65 px-5 backdrop-blur-[3px]" data-testid="tournament-leave">
      <div className="mc-slate mc-goldleaf mc-rise w-full max-w-sm p-6 text-center">
        <h2 className="mc-display text-lg tracking-[0.12em] text-[#f2e2bd]">{L("LEAVE THE GAME?", "RỜI VÁN ĐẤU?")}</h2>
        <p className="mt-2 text-sm text-[#b7a88a]">
          {L(
            "You can adjourn: the position and both clocks are stored and you finish the game later. Or you can resign, which counts as a loss.",
            "Bạn có thể hoãn ván: thế cờ và đồng hồ hai bên được lưu lại để đấu tiếp lần sau. Hoặc xin thua, ván này tính là thua.",
          )}
        </p>
        <div className="mt-4 space-y-2">
          <button type="button" className="mc-btn mc-btn-primary flex w-full items-center justify-center gap-2" onClick={onAdjourn} data-testid="tournament-adjourn">
            <Hourglass size={15} /> {L("Adjourn and save", "Hoãn ván và lưu lại")}
          </button>
          <button type="button" className="mc-btn mc-btn-danger flex w-full items-center justify-center gap-2" onClick={onResign} data-testid="tournament-resign">
            <Flag size={15} /> {L("Resign this game", "Xin thua ván này")}
          </button>
          <button type="button" className="mc-btn flex w-full items-center justify-center gap-2" onClick={onStay} data-testid="tournament-stay">
            <Swords size={15} /> {L("Keep playing", "Đấu tiếp")}
          </button>
        </div>
      </div>
    </div>
  );
}

interface OverProps {
  closed: GameClosed;
  result: GameResult;
  playerColor: Faction;
  violations: Violation[];
  onStandings: () => void;
  onReview: () => void;
  /** Sit straight down to the next round; null when the event is over. */
  onNext: (() => void) | null;
}

/** The end of a tournament game: the result, what it earned and, after the last round, the final place. */
export function TournamentGameOver({ closed, result, playerColor, violations, onStandings, onReview, onNext }: OverProps) {
  const t = useT();
  const { tournament, record } = closed;
  const tier = tierOf(tournament.tier);
  const me = playerStanding(tournament);
  const finished = tournament.status !== "active";
  const champion = finished && me.place === 1;
  const headline = result.winner === null ? t("over.draw") : result.winner === playerColor ? t("over.victory") : t("over.defeat");

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/65 px-5 py-4 backdrop-blur-[3px]">
      <div className="mc-parchment mc-goldleaf mc-rise flex max-h-full w-full max-w-md flex-col overflow-hidden" data-testid="tournament-over" data-outcome={record.outcome} data-reason={record.reason} data-finished={finished}>
        <div className="mc-scroll overflow-y-auto px-6 pb-6 pt-6 text-center">
          <p className="mc-display text-[0.62rem] tracking-[0.3em] text-[#6a5334]">
            {pick(tier.name).toUpperCase()} · {L(`ROUND ${record.round}`, `VÒNG ${record.round}`)}
          </p>
          <h2 className="mc-display mc-title mt-2 text-3xl font-bold uppercase tracking-[0.12em] text-[#43301a]">{headline}</h2>
          <div className="mc-rule mx-auto mt-2 w-40 opacity-70" />
          <p className="mt-2 text-sm italic text-[#6a5334]">{tOr(`reason.${result.reason}`, result.reason)}</p>

          {violations.length > 0 ? (
            <p className="mt-2 text-xs text-[#a8342a]" data-testid="over-violations">
              {L(`Rule breaches in this game: ${violations.length}`, `Lỗi vi phạm trong ván: ${violations.length}`)}
            </p>
          ) : null}

          {finished ? (
            <div className="mt-4 flex flex-col items-center gap-2" data-testid="over-final" data-place={me.place}>
              <TrophyMedal icon={champion ? (tier.rank === 5 ? "Crown" : "Trophy") : "Medal"} tier={tier.rank} kind={champion ? "cup" : "medal"} earned={me.place <= 3} size={champion ? 132 : 96} />
              <p className="mc-display text-xl font-bold text-[#43301a]">
                {champion ? pick(tier.title) : L(`Place ${me.place} of ${tournament.entrants.length}`, `Hạng ${me.place}/${tournament.entrants.length}`)}
              </p>
              <p className="text-xs text-[#6a5334]">
                {me.points}/{tournament.rounds.length} {L("points", "điểm")}
                {champion && tier.rank < 5 ? ` · ${L("the next tournament is now open", "giải kế tiếp đã mở")}` : ""}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-[#43301a]" data-testid="over-standing">
              {L(`You have ${me.points} points and stand ${me.place} of ${tournament.entrants.length}.`, `Bạn có ${me.points} điểm, đang xếp hạng ${me.place}/${tournament.entrants.length}.`)}
            </p>
          )}

          {closed.eventReward && (closed.eventReward.points > 0 || closed.eventReward.badges.length > 0) ? (
            <div className="mt-4">
              <RewardCard reward={closed.eventReward} />
            </div>
          ) : closed.gameReward && closed.gameReward.counted ? (
            <div className="mt-4">
              <RewardCard reward={closed.gameReward} />
            </div>
          ) : null}

          {!closed.saved ? (
            <p className="mt-3 text-xs text-[#a8342a]">{L("This computer could not store the result.", "Máy không lưu được kết quả.")}</p>
          ) : null}

          <div className="mt-5 space-y-2">
            {onNext ? (
              <button type="button" className="mc-btn mc-btn-primary flex w-full items-center justify-center gap-2" onClick={onNext} data-testid="over-next">
                <Play size={15} /> {L(`Play round ${tournament.rounds.length}`, `Đấu tiếp vòng ${tournament.rounds.length}`)}
              </button>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="mc-btn flex items-center justify-center gap-2" onClick={onReview} disabled={record.sans.length === 0} data-testid="over-review">
                <Search size={15} /> {L("Analyse the game", "Phân tích ván đấu")}
              </button>
              <button type="button" className="mc-btn flex items-center justify-center gap-2" onClick={onStandings} data-testid="over-standings">
                <Users size={15} /> {L("Standings", "Bảng xếp hạng")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
