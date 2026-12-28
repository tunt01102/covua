import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, DoorOpen, Lock, Play, ScrollText, Search, Users, X } from "lucide-react";

import { LABELS, sideReport } from "../core/analysis";
import { ILLEGAL_MOVES_TO_LOSE } from "../core/fairPlay";
import { useActiveProfile } from "../core/profileStore";
import {
  GRADES,
  GRADE_ORDER,
  PLAYER_ID,
  TIERS,
  canEnter,
  opponentCount,
  playerPairing,
  playerStanding,
  standings,
  tierOf,
  type Entrant,
  type GameRecord,
  type MoveLabel,
  type Tier,
  type Tournament,
} from "../core/tournament";
import { tournamentWriteFailed, useTournamentBook } from "../core/tournamentStore";
import type { Faction } from "../core/types";
import { getLang, pick, tOr, useT } from "../i18n";
import { TrophyMedal } from "./TrophyArt";
import { analysisEngine, enterTournament, requestAnalysis, useAnalysisProgress, withdraw } from "./tournamentActions";

const L = (en: string, vi: string): string => (getLang() === "vi" ? vi : en);
const KICKER = "mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]";

export type TournamentView =
  | { kind: "hall" }
  | { kind: "event"; id: string }
  | { kind: "review"; id: string; gameId: string };

interface Props {
  /** Where to open: the hall, an event's table or a game's analysis. */
  initial?: TournamentView;
  onClose: () => void;
  /** Sit down to the player's game of the current round. */
  onPlay: (tournament: Tournament) => void;
  /** The touch-move rule is switched on (off by default). */
  touchMove: boolean;
  onTouchMove: (enabled: boolean) => void;
}

const LABEL_INFO: Record<MoveLabel, { vi: string; en: string; mark: string; tint: string }> = {
  brilliant: { vi: "Thiên tài", en: "Brilliant", mark: "!!", tint: "#35d6cf" },
  best: { vi: "Tốt nhất", en: "Best", mark: "★", tint: "#6cc98a" },
  good: { vi: "Tốt", en: "Good", mark: "✓", tint: "#a9cf7a" },
  inaccuracy: { vi: "Chưa chính xác", en: "Inaccuracy", mark: "?!", tint: "#e8c64a" },
  mistake: { vi: "Sai lầm", en: "Mistake", mark: "?", tint: "#f08a3c" },
  blunder: { vi: "Sai lầm nghiêm trọng", en: "Blunder", mark: "??", tint: "#e0524a" },
};

const score = (points: number): string => (Number.isInteger(points) ? String(points) : `${Math.floor(points) || ""}½`);
const timeControl = (tier: Tier): string => L(`${tier.minutes} min + ${tier.increment} s a move`, `${tier.minutes} phút + ${tier.increment} giây mỗi nước`);
const dateOf = (iso: string): string => new Date(iso).toLocaleDateString(getLang() === "vi" ? "vi-VN" : "en-AU");
const gradeName = (entrant: Entrant): string => (entrant.grade ? pick(GRADES[entrant.grade].label) : "");
const outcomeWord = (outcome: GameRecord["outcome"]): string => (outcome === "win" ? L("Won", "Thắng") : outcome === "draw" ? L("Drew", "Hoà") : L("Lost", "Thua"));

function fieldLine(tier: Tier): string {
  return GRADE_ORDER.filter((grade) => tier.field[grade])
    .map((grade) => `${tier.field[grade]} ${pick(GRADES[grade].label)}`)
    .join(" · ");
}

export function TournamentHall({ initial, onClose, onPlay, touchMove, onTouchMove }: Props) {
  useT();
  const profile = useActiveProfile();
  const book = useTournamentBook(profile.id);
  const [view, setView] = useState<TournamentView>(initial ?? { kind: "hall" });
  const [failed, setFailed] = useState(false);

  const lookup = (id: string): Tournament | null => (book.active?.id === id ? book.active : (book.history.find((entry) => entry.id === id) ?? null));
  const shown = view.kind === "hall" ? null : lookup(view.id);

  const enter = (tier: Tier): void => {
    if (book.active) {
      const ok = window.confirm(
        L(
          `You are still playing ${pick(tierOf(book.active.tier).name)}. Entering a new tournament withdraws you from it: the games you have not played are lost by forfeit, and it is kept in your history. Continue?`,
          `Bạn đang thi đấu ${pick(tierOf(book.active.tier).name)}. Tham gia giải mới nghĩa là rút khỏi giải này: các trận chưa đấu bị xử thua bỏ cuộc, kết quả vẫn được lưu trong lịch sử. Tiếp tục?`,
        ),
      );
      if (!ok) return;
    }
    const { tournament, saved } = enterTournament(profile, tier.id);
    setFailed(!saved);
    setView({ kind: "event", id: tournament.id });
  };

  const leave = (): void => {
    if (!book.active) return;
    const ok = window.confirm(
      L(
        "Withdraw from this tournament? Every game you have not played is lost by forfeit. The result stays in your history.",
        "Rút khỏi giải này? Mọi trận chưa đấu sẽ bị xử thua bỏ cuộc. Kết quả vẫn được lưu trong lịch sử thi đấu.",
      ),
    );
    if (!ok) return;
    const closed = withdraw(profile.id);
    if (closed) setView({ kind: "event", id: closed.id });
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-[2px]" data-testid="tournament">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full max-w-4xl flex-col p-5 sm:p-6">
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {view.kind !== "hall" ? (
              <button
                type="button"
                className="mc-chip px-2 py-1.5"
                onClick={() => setView(view.kind === "review" ? { kind: "event", id: view.id } : { kind: "hall" })}
                aria-label={L("Back", "Quay lại")}
                data-testid="tournament-back"
              >
                <ArrowLeft size={14} />
              </button>
            ) : null}
            <h2 className="mc-display truncate text-lg tracking-[0.14em] text-[#f2e2bd]">
              {shown ? pick(tierOf(shown.tier).name).toUpperCase() : L("TOURNAMENTS", "THI ĐẤU")}
            </h2>
          </div>
          <button type="button" className="mc-chip px-2 py-1.5" onClick={onClose} aria-label={L("Close", "Đóng")} data-testid="tournament-close">
            <X size={14} />
          </button>
        </div>

        {failed || tournamentWriteFailed() ? (
          <p className="mb-3 rounded border border-[#a8342a] bg-[#a8342a22] px-3 py-2 text-xs text-[#ffb3a6]" data-testid="tournament-save-failed">
            {L(
              "This computer would not store the tournament. It will be lost when the app closes.",
              "Máy không lưu được giải đấu. Giải sẽ mất khi đóng ứng dụng.",
            )}
          </p>
        ) : null}

        <div className="mc-scroll -mr-2 min-h-0 flex-auto overflow-y-auto pr-2">
          {view.kind === "hall" || !shown ? (
            <Hall
              active={book.active}
              history={book.history}
              trophies={profile.trophies}
              onEnter={enter}
              onOpen={(id) => setView({ kind: "event", id })}
              onPlay={onPlay}
              onLeave={leave}
              touchMove={touchMove}
              onTouchMove={onTouchMove}
            />
          ) : view.kind === "event" ? (
            <EventView tournament={shown} onPlay={onPlay} onLeave={leave} onReview={(gameId) => setView({ kind: "review", id: shown.id, gameId })} />
          ) : (
            <ReviewView tournament={shown} profileId={profile.id} gameId={view.gameId} />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------- hall

function ActiveCard({ tournament, onPlay, onOpen, onLeave }: { tournament: Tournament; onPlay: (t: Tournament) => void; onOpen?: () => void; onLeave: () => void }) {
  const tier = tierOf(tournament.tier);
  const next = playerPairing(tournament);
  const me = playerStanding(tournament);
  const adjourned = tournament.saved !== null && tournament.saved.round === tournament.rounds.length;
  return (
    <section className="rounded-md border border-[#e2c98f]/45 bg-[#e2c98f]/10 p-4" data-testid="tournament-active">
      <p className={KICKER}>{L("YOUR TOURNAMENT", "GIẢI ĐANG THI ĐẤU")}</p>
      <div className="flex flex-wrap items-center gap-4">
        <TrophyMedal icon={tier.rank === 5 ? "Crown" : "Trophy"} tier={tier.rank} kind="cup" earned size={72} />
        <div className="min-w-0 flex-1 text-sm text-[#d8c8a4]">
          <p className="mc-display text-base text-[#f4e3bd]">{pick(tier.name)}</p>
          <p data-testid="tournament-round">
            {L(`Round ${tournament.rounds.length} of ${tier.rounds}`, `Vòng ${tournament.rounds.length}/${tier.rounds}`)} · {score(me.points)} {L("points", "điểm")} ·{" "}
            {L(`place ${me.place} of ${tournament.entrants.length}`, `hạng ${me.place}/${tournament.entrants.length}`)}
          </p>
          {next ? (
            <p className="mt-1 text-[#f0dfb6]" data-testid="tournament-next">
              {L("Next:", "Trận tới:")} <b>{next.opponent.name}</b> ({gradeName(next.opponent)}) ·{" "}
              {next.colour === "w" ? L("you have White", "bạn cầm Trắng") : L("you have Black", "bạn cầm Đen")}
            </p>
          ) : null}
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9c8b6c]">
            <Clock size={12} /> {timeControl(tier)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="mc-btn mc-btn-primary flex items-center gap-2" onClick={() => onPlay(tournament)} data-testid="tournament-play">
          <Play size={15} /> {adjourned ? L("Resume the adjourned game", "Tiếp tục ván đang hoãn") : L(`Play round ${tournament.rounds.length}`, `Đấu vòng ${tournament.rounds.length}`)}
        </button>
        {onOpen ? (
          <button type="button" className="mc-btn flex items-center gap-2" onClick={onOpen} data-testid="tournament-open">
            <Users size={15} /> {L("Standings", "Bảng xếp hạng")}
          </button>
        ) : null}
        <button type="button" className="mc-btn mc-btn-danger flex items-center gap-2" onClick={onLeave} data-testid="tournament-withdraw">
          <DoorOpen size={15} /> {L("Withdraw", "Rút khỏi giải")}
        </button>
      </div>
    </section>
  );
}

function Hall({
  active,
  history,
  trophies,
  onEnter,
  onOpen,
  onPlay,
  onLeave,
  touchMove,
  onTouchMove,
}: {
  touchMove: boolean;
  onTouchMove: (enabled: boolean) => void;
  active: Tournament | null;
  history: Tournament[];
  trophies: Record<string, number>;
  onEnter: (tier: Tier) => void;
  onOpen: (id: string) => void;
  onPlay: (tournament: Tournament) => void;
  onLeave: () => void;
}) {
  return (
    <div className="space-y-5">
      {active ? <ActiveCard tournament={active} onPlay={onPlay} onOpen={() => onOpen(active.id)} onLeave={onLeave} /> : null}

      <section>
        <p className={KICKER}>{L("THE SIX COMPETITIONS", "SÁU GIẢI ĐẤU")}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TIERS.map((tier) => {
            const open = canEnter(tier.id, trophies);
            const won = trophies[tier.id] ?? 0;
            const needs = tier.requires ? tierOf(tier.requires) : null;
            return (
              <li
                key={tier.id}
                className="flex gap-3 rounded-md border p-3"
                style={{ borderColor: open ? "rgba(226,201,143,0.35)" : "rgba(255,255,255,0.08)", background: open ? "rgba(226,201,143,0.06)" : "transparent" }}
                data-testid="tier-card"
                data-tier={tier.id}
                data-open={open}
                data-won={won}
              >
                {/* The prize is always shown in full: it is what the player is playing for. A locked tier only dims it. */}
                <span style={{ opacity: open ? 1 : 0.62 }}>
                  <TrophyMedal icon={tier.rank === 5 ? "Crown" : "Trophy"} tier={tier.rank} kind="cup" earned size={84} />
                </span>
                <div className="min-w-0 flex-1 text-xs text-[#b7a88a]">
                  <p className="mc-display text-sm" style={{ color: open ? "#f4e3bd" : "#a39579" }}>
                    {pick(tier.name)}
                    {won > 0 ? <span className="ml-2 text-[#f0d36a]">★ {won > 1 ? `×${won}` : ""}</span> : null}
                  </p>
                  <p className="mt-0.5">
                    {L(`${opponentCount(tier)} opponents`, `${opponentCount(tier)} đối thủ`)} · {L(`${tier.rounds} rounds`, `${tier.rounds} vòng`)} · {timeControl(tier)}
                  </p>
                  <p className="mt-0.5 italic text-[#9c8b6c]">{fieldLine(tier)}</p>
                  <p className="mt-0.5 text-[#9c8b6c]">
                    {L("Title:", "Danh hiệu:")} <span className="text-[#e2c98f]">{pick(tier.title)}</span> · +{tier.prize} {L("points", "điểm")}
                  </p>
                  {open ? (
                    <button type="button" className="mc-btn mt-2 px-3 py-1.5 text-xs" onClick={() => onEnter(tier)} data-testid="tier-enter">
                      {L("Enter", "Tham gia")}
                    </button>
                  ) : (
                    <p className="mt-2 flex items-center gap-1.5 text-[#c98a6a]" data-testid="tier-locked">
                      <Lock size={12} /> {needs ? L(`Win ${pick(needs.name)} first`, `Cần vô địch ${pick(needs.name)} trước`) : null}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <Rules touchMove={touchMove} onTouchMove={onTouchMove} />

      <section>
        <p className={KICKER}>{L("TOURNAMENT HISTORY", "LỊCH SỬ THI ĐẤU")}</p>
        {history.length === 0 ? (
          <p className="text-sm italic text-[#9c8b6c]" data-testid="history-empty">
            {L("No tournaments finished yet.", "Chưa có giải nào kết thúc.")}
          </p>
        ) : (
          <ul className="space-y-2">
            {history.map((entry) => {
              const tier = tierOf(entry.tier);
              const me = playerStanding(entry);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-md border border-white/10 px-3 py-2 text-left text-sm text-[#d8c8a4] hover:border-[#e2c98f]/40"
                    onClick={() => onOpen(entry.id)}
                    data-testid="history-row"
                    data-status={entry.status}
                  >
                    <TrophyMedal icon={me.place <= 3 && me.place > 1 ? "Medal" : tier.rank === 5 ? "Crown" : "Trophy"} tier={tier.rank} kind={me.place === 1 ? "cup" : "medal"} earned={entry.status === "finished" && me.place <= 3} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[#f2e2bd]">
                        {pick(tier.name)} · {dateOf(entry.startedAt)}
                      </span>
                      <span className="block text-xs text-[#9c8b6c]">
                        {entry.status === "abandoned" ? L("Withdrew", "Đã rút khỏi giải") : me.place === 1 ? pick(tier.title) : L(`Place ${me.place}`, `Hạng ${me.place}`)} ·{" "}
                        {score(me.points)}/{entry.rounds.length} · +{me.wins} ={me.draws} −{me.losses}
                      </span>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Rules({ touchMove, onTouchMove }: { touchMove: boolean; onTouchMove: (enabled: boolean) => void }) {
  const rules: [string, string][] = [
    ["Swiss system: each round you meet a player on the same score whom you have not played. Win 1, draw ½, loss 0. Ties are split by Buchholz (your opponents' scores).", "Hệ Thuỵ Sĩ: mỗi vòng gặp một đối thủ cùng điểm chưa từng gặp. Thắng 1, hoà ½, thua 0. Bằng điểm thì xét hệ số Buchholz (tổng điểm các đối thủ)."],
    ["The clock runs on your move. If your time runs out you lose, unless your opponent could never checkmate, which is a draw.", "Đồng hồ chạy khi tới lượt bạn. Hết giờ là thua, trừ khi đối thủ không còn đủ quân để chiếu hết thì hoà."],
    touchMove
      ? ["Touch-move is on: a piece you have picked up must be moved if it can move.", "Chạm quân phải đi đang bật: đã chọn quân nào đi được thì phải đi quân đó."]
      : ["Touch-move is off: you may put a piece back down and pick another one.", "Chạm quân phải đi đang tắt: được đặt quân xuống và chọn quân khác."],
    [`Illegal move: the first one gives your opponent two extra minutes; the second (${ILLEGAL_MOVES_TO_LOSE}) loses the game.`, `Nước đi sai luật: lần đầu đối thủ được cộng 2 phút; lần thứ ${ILLEGAL_MOVES_TO_LOSE} bị xử thua.`],
    ["No take-backs and no hints.", "Không đi lại, không gợi ý."],
    ["You may adjourn a game and finish it later. Withdrawing forfeits every game not yet played.", "Có thể hoãn ván để đấu tiếp lần sau. Rút khỏi giải thì mọi trận chưa đấu bị xử thua bỏ cuộc."],
    ["Draws: stalemate, threefold repetition, the fifty-move rule and not enough pieces to mate are declared automatically.", "Hoà: hết nước đi, lặp thế cờ ba lần, luật 50 nước và không đủ quân chiếu hết được tự động xử hoà."],
  ];
  return (
    <details className="rounded-md border border-white/10 px-3 py-2 text-sm text-[#d8c8a4]" data-testid="tournament-rules">
      <summary className="mc-display flex cursor-pointer items-center gap-2 text-[0.7rem] tracking-[0.22em] text-[#e2c98f]">
        <ScrollText size={14} /> {L("RULES OF PLAY", "THỂ LỆ THI ĐẤU")}
      </summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-[#b7a88a]">
        {rules.map(([en, vi]) => (
          <li key={en}>{L(en, vi)}</li>
        ))}
      </ol>
      <button
        type="button"
        role="switch"
        aria-checked={touchMove}
        data-testid="tournament-touch-move"
        className="mt-3 flex w-full items-center justify-between gap-4 border-t border-white/10 pt-3 text-left"
        onClick={() => onTouchMove(!touchMove)}
      >
        <span>
          <span className="mc-display block text-[0.8rem] text-[#efe0c0]">{L("Touch-move rule", "Luật chạm quân phải đi")}</span>
          <span className="text-xs italic text-[#9c8b6c]">
            {L("A strict rule, off to begin with: young players like to pick pieces up.", "Luật khá khắt khe nên mặc định tắt: trẻ em hay thích chạm vào quân cờ.")}
          </span>
        </span>
        <span className="mc-display shrink-0 rounded border border-[#d8b16366] px-2 py-1 text-[0.7rem] tracking-[0.18em] text-[#e2c98f]">
          {touchMove ? L("ON", "BẬT") : L("OFF", "TẮT")}
        </span>
      </button>
    </details>
  );
}

// --------------------------------------------------------------------- event

function EventView({ tournament, onPlay, onLeave, onReview }: { tournament: Tournament; onPlay: (t: Tournament) => void; onLeave: () => void; onReview: (gameId: string) => void }) {
  useT();
  const [tab, setTab] = useState<"table" | "rounds" | "games">("table");
  const tier = tierOf(tournament.tier);
  const table = useMemo(() => standings(tournament), [tournament]);
  const me = table.find((row) => row.entrant.id === PLAYER_ID)!;
  const name = (id: string): string => tournament.entrants.find((entrant) => entrant.id === id)?.name ?? id;
  const tabs: [typeof tab, string][] = [
    ["table", L("Standings", "Bảng xếp hạng")],
    ["rounds", L("Rounds", "Các vòng đấu")],
    ["games", L("My games", "Các ván của tôi")],
  ];

  return (
    <div className="space-y-4" data-testid="tournament-event" data-status={tournament.status}>
      {tournament.status === "active" ? (
        <ActiveCard tournament={tournament} onPlay={onPlay} onLeave={onLeave} />
      ) : (
        <section className="flex flex-wrap items-center gap-4 rounded-md border border-[#e2c98f]/35 bg-white/5 p-4" data-testid="tournament-final">
          <TrophyMedal icon={me.place === 1 ? (tier.rank === 5 ? "Crown" : "Trophy") : "Medal"} tier={tier.rank} kind={me.place === 1 ? "cup" : "medal"} earned={tournament.status === "finished" && me.place <= 3} size={84} />
          <div className="text-sm text-[#d8c8a4]">
            <p className="mc-display text-lg text-[#f4e3bd]" data-testid="tournament-verdict">
              {tournament.status === "abandoned"
                ? L("Withdrew from the tournament", "Đã rút khỏi giải")
                : me.place === 1
                  ? pick(tier.title)
                  : L(`Finished in place ${me.place}`, `Xếp hạng ${me.place}`)}
            </p>
            <p>
              {score(me.points)}/{tournament.rounds.length} {L("points", "điểm")} · +{me.wins} ={me.draws} −{me.losses} · {dateOf(tournament.startedAt)}
            </p>
            {tournament.status === "abandoned" ? (
              <p className="text-xs italic text-[#c98a6a]">{L("Games not played were lost by forfeit.", "Các trận chưa đấu bị xử thua bỏ cuộc.")}</p>
            ) : null}
          </div>
        </section>
      )}

      <div className="grid grid-cols-3 gap-2" role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className="mc-chip py-2 text-xs" data-active={tab === key} data-tab={key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "table" ? (
        <table className="w-full text-left text-xs text-[#d8c8a4]" data-testid="standings">
          <thead className="text-[0.62rem] uppercase tracking-[0.14em] text-[#9c8b6c]">
            <tr>
              <th className="py-1 pr-2">#</th>
              <th className="py-1 pr-2">{L("Player", "Kỳ thủ")}</th>
              <th className="py-1 pr-2">{L("Level", "Trình độ")}</th>
              <th className="py-1 pr-2 text-right">{L("Pts", "Điểm")}</th>
              <th className="py-1 pr-2 text-right">+ = −</th>
              <th className="py-1 text-right" title={L("Sum of the opponents' scores", "Tổng điểm của các đối thủ")}>
                Buchholz
              </th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => {
              const mine = row.entrant.id === PLAYER_ID;
              return (
                <tr key={row.entrant.id} className="border-t border-white/5" style={mine ? { background: "rgba(226,201,143,0.14)", color: "#f6e7c0" } : undefined} data-testid="standing-row" data-me={mine} data-place={row.place}>
                  <td className="py-1 pr-2">{row.place}</td>
                  <td className="py-1 pr-2">
                    {row.entrant.name}
                    {tier.rank >= 4 ? <span className="ml-1.5 text-[0.62rem] text-[#9c8b6c]">{row.entrant.country}</span> : null}
                  </td>
                  <td className="py-1 pr-2 text-[#9c8b6c]">{mine ? L("you", "bạn") : gradeName(row.entrant)}</td>
                  <td className="py-1 pr-2 text-right font-semibold">{score(row.points)}</td>
                  <td className="py-1 pr-2 text-right">
                    {row.wins} {row.draws} {row.losses}
                  </td>
                  <td className="py-1 text-right">{score(row.buchholz)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}

      {tab === "rounds" ? (
        <div className="space-y-3" data-testid="rounds">
          {tournament.rounds.map((round, index) => (
            <section key={index}>
              <p className={KICKER}>{L(`ROUND ${index + 1}`, `VÒNG ${index + 1}`)}</p>
              <ul className="grid gap-x-6 gap-y-0.5 text-xs text-[#d8c8a4] sm:grid-cols-2">
                {round.pairings.map((pairing) => {
                  const mine = pairing.white === PLAYER_ID || pairing.black === PLAYER_ID;
                  const result = pairing.result === null ? "–" : pairing.result === "d" ? "½–½" : pairing.result === "w" ? "1–0" : "0–1";
                  return (
                    <li key={`${pairing.white}-${pairing.black}`} className="flex justify-between gap-2" style={mine ? { color: "#f6e7c0", fontWeight: 600 } : undefined}>
                      <span className="truncate">
                        {name(pairing.white)} – {name(pairing.black)}
                      </span>
                      <span className="shrink-0">
                        {result}
                        {pairing.forfeit ? ` (${L("forfeit", "bỏ cuộc")})` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      {tab === "games" ? (
        tournament.games.length === 0 ? (
          <p className="text-sm italic text-[#9c8b6c]">{L("No games played yet.", "Chưa đấu ván nào.")}</p>
        ) : (
          <ul className="space-y-2" data-testid="my-games">
            {tournament.games.map((game) => {
              const report = game.analysis ? sideReport(game.analysis, game.playerColor) : null;
              return (
                <li key={game.id} className="rounded-md border border-white/10 px-3 py-2 text-sm text-[#d8c8a4]" data-testid="game-row" data-outcome={game.outcome} data-reason={game.reason}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <b className="text-[#f2e2bd]">
                        {L(`Round ${game.round}`, `Vòng ${game.round}`)} · {name(game.opponent)}
                      </b>{" "}
                      · {game.playerColor === "w" ? L("White", "Trắng") : L("Black", "Đen")} ·{" "}
                      <span style={{ color: game.outcome === "win" ? "#8fd6a0" : game.outcome === "loss" ? "#f0a090" : "#e8d58a" }}>{outcomeWord(game.outcome)}</span>
                      <span className="text-xs text-[#9c8b6c]"> — {tOr(`reason.${game.reason}`, game.reason)}</span>
                    </span>
                    {game.sans.length > 0 ? (
                      <button type="button" className="mc-chip flex items-center gap-1.5 px-2.5 py-1.5 text-xs" onClick={() => onReview(game.id)} data-testid="game-review">
                        <Search size={12} /> {L("Analysis", "Phân tích")}
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[#9c8b6c]">
                    {L(`${Math.ceil(game.sans.length / 2)} moves`, `${Math.ceil(game.sans.length / 2)} nước`)}
                    {game.violations.length > 0 ? (
                      <span className="text-[#f0a090]" data-testid="game-violations">
                        {" "}
                        · {L(`${game.violations.length} rule breach(es)`, `${game.violations.length} lỗi vi phạm`)}
                      </span>
                    ) : null}
                    {report ? ` · ${L("accuracy", "độ chính xác")} ${report.accuracy}%` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </div>
  );
}

// -------------------------------------------------------------------- review

const GLYPH: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };

function MiniBoard({ fen, flip, last }: { fen: string; flip: boolean; last: { from: string; to: string } | null }) {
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

function ReviewView({ tournament, profileId, gameId }: { tournament: Tournament; profileId: string; gameId: string }) {
  useT();
  const game = tournament.games.find((entry) => entry.id === gameId) ?? null;
  const progress = useAnalysisProgress(gameId);
  const [ply, setPly] = useState(0);

  useEffect(() => {
    if (game && !game.analysis && game.sans.length > 0 && progress === null) requestAnalysis(profileId, tournament.id, gameId);
  }, [game, gameId, profileId, progress, tournament.id]);

  const positions = useMemo(() => {
    const chess = new Chess();
    const list: { fen: string; last: { from: string; to: string } | null }[] = [{ fen: chess.fen(), last: null }];
    if (!game) return list;
    try {
      for (const san of game.sans) {
        const move = chess.move(san);
        list.push({ fen: chess.fen(), last: { from: move.from, to: move.to } });
      }
    } catch {
      // A record that does not replay shows as far as it goes.
    }
    return list;
  }, [game]);

  if (!game) return <p className="text-sm italic text-[#9c8b6c]">{L("That game is no longer stored.", "Ván này không còn được lưu.")}</p>;
  const opponent = tournament.entrants.find((entrant) => entrant.id === game.opponent);
  const notes = game.analysis;
  const mine = notes ? sideReport(notes, game.playerColor) : null;
  const theirs = notes ? sideReport(notes, game.playerColor === "w" ? "b" : "w") : null;
  const at = Math.min(ply, positions.length - 1);
  const note = notes && at > 0 ? notes[at - 1] : null;
  const mover: Faction = at % 2 === 1 ? "w" : "b";

  return (
    <div className="space-y-4" data-testid="review" data-analysed={notes ? "true" : "false"}>
      <p className="text-sm text-[#d8c8a4]">
        <b className="text-[#f2e2bd]">
          {L(`Round ${game.round}`, `Vòng ${game.round}`)} · {opponent?.name}
        </b>{" "}
        · {outcomeWord(game.outcome)} — {tOr(`reason.${game.reason}`, game.reason)}
      </p>

      {game.violations.length > 0 ? (
        <ul className="rounded border border-[#a8342a]/60 bg-[#a8342a1a] px-3 py-2 text-xs text-[#ffb3a6]" data-testid="review-violations">
          {game.violations.map((entry, index) => (
            <li key={index}>
              {L(`Move ${Math.floor(entry.ply / 2) + 1}:`, `Nước ${Math.floor(entry.ply / 2) + 1}:`)}{" "}
              {entry.kind === "touch"
                ? L("touch-move — tried to let go of a touched piece", "chạm quân phải đi — định bỏ quân đã chạm")
                : entry.penalty === "loss"
                  ? L("second illegal move — game lost", "nước đi sai luật lần thứ hai — xử thua")
                  : L("illegal move — warning, opponent +2 minutes", "nước đi sai luật — cảnh cáo, đối thủ được cộng 2 phút")}
            </li>
          ))}
        </ul>
      ) : null}

      {!notes ? (
        <div className="rounded-md border border-white/10 px-3 py-3 text-sm text-[#d8c8a4]" data-testid="review-progress">
          {progress === "failed" ? (
            <>
              <p className="text-[#f0a090]">{L("The engine could not analyse this game.", "Máy không phân tích được ván này.")}</p>
              <button type="button" className="mc-btn mt-2 text-xs" onClick={() => requestAnalysis(profileId, tournament.id, gameId)}>
                {L("Try again", "Thử lại")}
              </button>
            </>
          ) : (
            <>
              <p>{L("Analysing every move…", "Đang phân tích từng nước đi…")}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#e2c98f] transition-[width]" style={{ width: `${Math.round((typeof progress === "number" ? progress : 0) * 100)}%` }} />
              </div>
            </>
          )}
        </div>
      ) : null}

      {mine && theirs ? (
        <section className="grid gap-3 sm:grid-cols-2" data-testid="review-summary">
          {(
            [
              [L("You", "Bạn"), mine],
              [opponent?.name ?? "", theirs],
            ] as const
          ).map(([who, report], index) => (
            <div key={index} className="rounded-md border border-white/10 bg-white/5 p-3 text-xs text-[#d8c8a4]">
              <p className="flex items-baseline justify-between">
                <span className="mc-display text-sm text-[#f2e2bd]">{who}</span>
                <span data-testid={index === 0 ? "review-accuracy" : undefined}>
                  {L("Accuracy", "Độ chính xác")} <b className="text-base text-[#f4e3bd]">{report.accuracy}%</b>
                </span>
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                {LABELS.map((label) => (
                  <li key={label} className="flex items-center justify-between gap-2" data-label={label} data-count={report.counts[label]}>
                    <span className="flex items-center gap-1.5">
                      <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: LABEL_INFO[label].tint }} />
                      {pick(LABEL_INFO[label])}
                    </span>
                    <b>{report.counts[label]}</b>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div>
          <MiniBoard fen={positions[at].fen} flip={game.playerColor === "b"} last={positions[at].last} />
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" className="mc-chip px-2 py-1.5" onClick={() => setPly(Math.max(0, at - 1))} disabled={at === 0} aria-label={L("Previous move", "Nước trước")} data-testid="review-prev">
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs text-[#b7a88a]" data-testid="review-ply">
              {at === 0 ? L("Start", "Thế xuất phát") : `${Math.ceil(at / 2)}${at % 2 === 1 ? "." : "…"} ${game.sans[at - 1]}`}
            </span>
            <button type="button" className="mc-chip px-2 py-1.5" onClick={() => setPly(Math.min(positions.length - 1, at + 1))} disabled={at >= positions.length - 1} aria-label={L("Next move", "Nước sau")} data-testid="review-next">
              <ChevronRight size={14} />
            </button>
          </div>
          {note ? (
            <p className="mt-2 max-w-[19rem] rounded border px-2.5 py-2 text-xs text-[#f2e2bd]" style={{ borderColor: LABEL_INFO[note.label].tint, background: `${LABEL_INFO[note.label].tint}1f` }} data-testid="review-note" data-label={note.label}>
              <b style={{ color: LABEL_INFO[note.label].tint }}>
                {LABEL_INFO[note.label].mark} {pick(LABEL_INFO[note.label])}
              </b>{" "}
              — {mover === game.playerColor ? L("your move", "nước của bạn") : L("opponent's move", "nước của đối thủ")}
              {note.better ? (
                <span className="block text-[#d8c8a4]">
                  {L("Better was", "Nên đi")} <b>{note.better}</b>
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        <ol className="grid max-h-[24rem] grid-cols-[auto_1fr_1fr] content-start gap-x-2 gap-y-0.5 overflow-y-auto pr-1 text-xs" data-testid="review-moves">
          {Array.from({ length: Math.ceil(game.sans.length / 2) }, (_, row) => (
            <li key={row} className="contents">
              <span className="py-0.5 text-right text-[#9c8b6c]">{row + 1}.</span>
              {[0, 1].map((side) => {
                const index = row * 2 + side;
                const san = game.sans[index];
                if (!san) return <span key={side} />;
                const label = notes?.[index]?.label;
                const info = label ? LABEL_INFO[label] : null;
                return (
                  <button
                    key={side}
                    type="button"
                    className="flex items-center justify-between gap-1 rounded px-1.5 py-0.5 text-left"
                    style={{ background: at === index + 1 ? "rgba(226,201,143,0.22)" : "transparent", color: "#e9dcbb" }}
                    onClick={() => setPly(index + 1)}
                    data-testid="review-move"
                    data-label={label ?? ""}
                    data-mine={(side === 0 ? "w" : "b") === game.playerColor}
                  >
                    <span>{san}</span>
                    {info ? (
                      <span className="shrink-0 rounded px-1 text-[0.62rem] font-bold" style={{ color: info.tint }} title={pick(info)}>
                        {info.mark}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </li>
          ))}
        </ol>
      </section>

      {notes ? (
        <p className="text-[0.68rem] italic text-[#7d6f57]" data-testid="review-engine">
          {analysisEngine() === "builtin"
            ? L("Analysed by the game's own small engine (Stockfish was not available), so the verdicts are rough.", "Phân tích bằng bộ máy nhỏ của trò chơi (không khởi động được Stockfish) nên nhận định chỉ ở mức sơ bộ.")
            : L("Analysed by Stockfish with a short think per move: a guide, not a final verdict.", "Phân tích bằng Stockfish với thời gian nghĩ ngắn cho mỗi nước: để tham khảo, chưa phải kết luận cuối cùng.")}
        </p>
      ) : null}
    </div>
  );
}
