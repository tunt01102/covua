import { shownName } from "../core/profileStore";
import { useState } from "react";
import { game } from "@game/definition";
import { SIDES } from "@game/pieces";
import { GraduationCap, Medal, Trophy } from "lucide-react";
import { useActiveProfile } from "../core/profileStore";
import { highestTrophy, rankFor } from "../core/progress";
import { tierOf } from "../core/tournament";
import { pick } from "../i18n";
import { Clapperboard, Crown, Network, Swords, Settings as SettingsIcon, Users } from "lucide-react";

import { DIFFICULTIES } from "../ai/levels";
import type { DemoOptions, Difficulty, Faction } from "../core/types";
import { difficultyName, difficultyNote, sideName, useT } from "../i18n";
import { Crest } from "./Heraldry";
import { OtherGames } from "./OtherGames";

export interface MatchConfig {
  mode: "ai" | "hotseat" | "demo";
  difficulty: Difficulty;
  playerColor: Faction;
  clockMinutes: number | null;
  demo?: DemoOptions;
  /** Starting setup, for games that offer several. */
  setup?: string;
}

interface MainMenuProps {
  onStart: (config: MatchConfig) => void;
  /** Opens the LAN lobby (host a room / join one). */
  onPlayOnline: () => void;
  onOpenSettings: () => void;
  /** Opens the chess school (lessons). */
  onOpenSchool: () => void;
  /** Opens the tournaments (class event up to the world championship). */
  onOpenTournament: () => void;
  /** Opens the trophy room (title, badges, players). */
  onOpenAchievements: () => void;
  attract: boolean;
  onInteract: () => void;
}

type Tab = "ai" | "hotseat" | "online" | "demo";

const DEMO_SPEEDS: { label: string; value: number }[] = [
  { label: "0.5×", value: 0.5 },
  { label: "1×", value: 1 },
  { label: "2×", value: 2 },
  { label: "4×", value: 4 },
];

const CLOCKS: (number | null)[] = [null, 5, 10, 15];

const LABEL = "mc-display mb-2 text-[0.66rem] tracking-[0.26em] text-[#a89268]";

export function MainMenu({ onStart, onPlayOnline, onOpenSettings, attract, onInteract, onOpenSchool, onOpenTournament, onOpenAchievements }: MainMenuProps) {
  const profile = useActiveProfile();
  const champion = highestTrophy(profile);
  const t = useT();
  const [tab, setTab] = useState<Tab>("ai");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [playerColor, setPlayerColor] = useState<Faction>(SIDES[0]);
  const [clock, setClock] = useState<number | null>(null);
  const [setup, setSetup] = useState(game.setups?.initial);
  const [demoWhite, setDemoWhite] = useState<Difficulty>("medium");
  const [demoBlack, setDemoBlack] = useState<Difficulty>("hard");
  const [demoSpeed, setDemoSpeed] = useState(1);
  const [demoLoop, setDemoLoop] = useState(true);

  const start = (): void => {
    if (tab === "online") {
      onPlayOnline();
      return;
    }
    onStart({
      mode: tab,
      difficulty,
      playerColor,
      clockMinutes: tab === "demo" ? null : clock,
      demo: tab === "demo" ? { white: demoWhite, black: demoBlack, speed: demoSpeed, autoRematch: demoLoop } : undefined,
      setup,
    });
  };

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "ai", label: t("menu.tab.ai"), icon: <Swords size={15} /> },
    { key: "hotseat", label: t("menu.tab.hotseat"), icon: <Users size={15} /> },
    { key: "online", label: t("menu.tab.lan"), icon: <Network size={15} /> },
    { key: "demo", label: t("menu.tab.demo"), icon: <Clapperboard size={15} /> },
  ];

  const [hintBefore, hintAfter = ""] = t("menu.demo.hint").split("{key}");

  return (
    <div
      className="mc-menu pointer-events-auto absolute inset-0 flex flex-col items-center justify-center overflow-hidden px-5 py-6"
      data-testid="main-menu"
      onPointerDown={onInteract}
      onPointerMove={onInteract}
    >
      <div className="mc-unfurl mc-menu-hero mb-6 min-h-0 shrink text-center">
        <p className="mc-display text-[0.72rem] uppercase tracking-[0.5em] text-[#c8ab74]">{t("menu.kicker")}</p>
        <h1 className="mc-display mc-title mc-title-glow mt-2 text-5xl font-bold uppercase text-[#f4e3bd] sm:text-6xl">
          {t("app.title")}
        </h1>
        <div className="mc-rule mx-auto mt-3 w-64" />
        <p className="mt-3 text-sm italic text-[#c5b28d]">{attract ? t("menu.attract") : t("menu.tagline")}</p>
      </div>

      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full min-h-0 max-w-[35rem] flex-col p-5 sm:p-6">
        <div className="mb-4 grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4" role="tablist">
          {tabs.map((entry) => (
            <button
              key={entry.key}
              type="button"
              role="tab"
              aria-selected={tab === entry.key}
              className="mc-chip mc-tab"
              data-active={tab === entry.key}
              data-tab={entry.key}
              onClick={() => setTab(entry.key)}
            >
              {entry.icon}
              <span>{entry.label}</span>
            </button>
          ))}
        </div>

        <div className="mc-scroll -mr-2 min-h-0 flex-auto overflow-y-auto pb-3 pr-2" data-testid="menu-body">
          {tab === "ai" ? (
            <div className="mc-fade space-y-4">
              <div>
                <p className={LABEL}>{t("menu.level")}</p>
                <LevelPicker value={difficulty} onChange={setDifficulty} />
                <p className="mt-2 text-[0.82rem] italic leading-snug text-[#9c8b6c]">{difficultyNote(difficulty)}</p>
              </div>

              <div>
                <p className={LABEL}>{t("menu.side")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {SIDES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className="mc-chip flex items-center justify-center gap-2 py-2.5"
                      data-active={playerColor === color}
                      onClick={() => setPlayerColor(color)}
                    >
                      <Crest faction={color} size={18} active={playerColor === color} />
                      {sideName(color)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === "hotseat" ? (
            <p className="mc-fade text-sm italic leading-relaxed text-[#b7a88a]">{t("menu.hotseat.blurb")}</p>
          ) : tab === "online" ? (
            <div className="mc-fade space-y-3">
              <p className="text-sm italic leading-relaxed text-[#b7a88a]">{t("menu.lan.blurb")}</p>
              <p className="text-[0.82rem] italic leading-relaxed text-[#9c8b6c]">{t("menu.lan.note")}</p>
            </div>
          ) : (
            <div className="mc-fade space-y-3">
              <p className="mc-menu-blurb text-sm italic leading-relaxed text-[#b7a88a]">
                {t("menu.demo.blurb")} {hintBefore}
                <span className="mc-display text-[#e2c98f]">C</span>
                {hintAfter}
              </p>

              {SIDES.map((side) => (
                <div key={side}>
                  <p className={LABEL}>{t(side === "w" ? "menu.demo.white" : "menu.demo.black")}</p>
                  <LevelPicker value={side === "w" ? demoWhite : demoBlack} onChange={side === "w" ? setDemoWhite : setDemoBlack} />
                </div>
              ))}

              <div>
                <p className={LABEL}>{t("menu.demo.speed")}</p>
                <div className="grid grid-cols-4 gap-2">
                  {DEMO_SPEEDS.map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      className="mc-chip py-2.5"
                      data-active={demoSpeed === option.value}
                      onClick={() => setDemoSpeed(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="mc-chip flex w-full items-center justify-between px-3 py-2"
                data-active={demoLoop}
                onClick={() => setDemoLoop((loop) => !loop)}
                aria-pressed={demoLoop}
              >
                <span>{t("menu.demo.loop")}</span>
                <span className="mc-display text-[0.66rem] tracking-[0.2em]">
                  {demoLoop ? t("common.on") : t("common.off")}
                </span>
              </button>
            </div>
          )}

          {game.setups && tab !== "online" ? (
            <div className="mt-4">
              <p className={LABEL}>{pick(game.setups.title)}</p>
              <div className="grid grid-cols-3 gap-2" data-testid="menu-setup">
                {game.setups.choices.map((choice) => (
                  <button key={choice.id} type="button" className="mc-chip px-1 py-2.5" data-active={setup === choice.id} data-setup={choice.id} onClick={() => setSetup(choice.id)}>
                    {choice.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "demo" || tab === "online" ? null : (
            <div className="mt-4">
              <p className={LABEL}>{t("menu.clock")}</p>
              <div className="grid grid-cols-4 gap-2">
                {CLOCKS.map((minutes) => (
                  <button
                    key={minutes ?? "none"}
                    type="button"
                    className="mc-chip px-1 py-2.5"
                    data-active={clock === minutes}
                    onClick={() => setClock(minutes)}
                  >
                    {minutes === null ? t("menu.clock.none") : t("menu.clock.minutes", { n: minutes })}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mc-panel-foot shrink-0">
          <button
            type="button"
            className="mc-btn mc-btn-primary mt-2 flex w-full items-center justify-center gap-2 py-3.5 text-sm"
            data-testid="menu-start"
            onClick={start}
          >
            {tab === "demo" ? (
              <>
                <Clapperboard size={16} /> {t("menu.start.demo")}
              </>
            ) : tab === "online" ? (
              <>
                <Network size={16} /> {t("menu.start.lan")}
              </>
            ) : (
              <>
                <Crown size={16} /> {t("menu.start")}
              </>
            )}
          </button>

          {/* Two to a row: the foot stays short enough that the choices above it need no scrolling. */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className="mc-btn flex items-center justify-center gap-2" data-testid="menu-settings" onClick={onOpenSettings}>
              <SettingsIcon size={15} /> {t("menu.settings")}
            </button>
            <button type="button" className="mc-btn flex items-center justify-center gap-2" data-testid="menu-tournament" onClick={onOpenTournament}>
              <Medal size={15} /> {pick({ vi: "Thi đấu giải", en: "Tournaments" })}
            </button>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className="mc-btn flex items-center justify-center gap-2" data-testid="menu-school" onClick={onOpenSchool}>
              <GraduationCap size={15} /> {t("menu.school")}
            </button>
            <button
              type="button"
              className="mc-btn flex items-center justify-center gap-2"
              data-testid="menu-achievements"
              onClick={onOpenAchievements}
            >
              <Trophy size={15} /> {pick({ vi: "Thành tích", en: "Achievements" })}
            </button>
          </div>
          <p className="mt-2 text-center text-[0.72rem] italic text-[#9c8b6c]" data-testid="menu-player">
            {shownName(profile.name)} · {pick(rankFor(profile.points).title)}
            {champion ? ` · ${pick(tierOf(champion).title)}` : ""} · {profile.points} {pick({ vi: "điểm", en: "points" })}
          </p>
        </div>
      </div>

      <OtherGames />

      <p className="mc-menu-hint mt-5 shrink-0 text-[0.72rem] tracking-[0.18em] text-[#7d6f57]">{t("menu.hint")}</p>
    </div>
  );
}

/** The five engine strengths, weakest to strongest, with a pip gauge each. */
function LevelPicker({ value, onChange }: { value: Difficulty; onChange: (level: Difficulty) => void }) {
  useT();
  return (
    <div className="grid grid-cols-5 gap-1.5" role="radiogroup">
      {DIFFICULTIES.map((level, index) => (
        <button
          key={level}
          type="button"
          role="radio"
          aria-checked={value === level}
          className="mc-chip mc-level"
          data-active={value === level}
          data-level={level}
          title={difficultyNote(level)}
          onClick={() => onChange(level)}
        >
          <span className="mc-level-name">{difficultyName(level)}</span>
          <span className="mc-level-pips" aria-hidden="true">
            {DIFFICULTIES.map((pip, pipIndex) => (
              <i key={pip} data-on={pipIndex <= index || undefined} />
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
