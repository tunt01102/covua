import { useRef, type CSSProperties } from "react";
import { X } from "lucide-react";

import { game } from "@game/definition";
import { narrator, useNarrator } from "../audio/narrator";
import { FIGHT_STYLES, type FightStyle } from "../core/fightStyle";
import { LANGS, pick, tOr, useLang, useT, type MessageKey } from "../i18n";
import { ARENA_LOOKS, ARENA_ORDER, type ArenaTheme } from "../scene/arena";
import { ERAS, ERA_ORDER, type EraId } from "../scene/eras";
import type { QualityPreset } from "../scene/quality";

export interface GameSettings {
  quality: QualityPreset;
  /** Historical era - decides the armies and their default battleground. */
  era: EraId;
  /** Which map the board is staged in. */
  arena: ArenaTheme;
  /** How the pieces look and strike in a duel. */
  fightStyle: FightStyle;
  captureCinematics: boolean;
  rotateBoard: boolean;
  /** Floating rank crests over every figure. */
  rankBadges: boolean;
  /** Tournament games: a piece that has been picked up must be moved. Off by default. */
  touchMove: boolean;
  /** Drawing on the pieces, for games that offer a choice ("" otherwise). */
  pieceFace: string;
  muted: boolean;
  /** Background music level, 0 (off) to 1. Sound effects are separate. */
  musicVolume: number;
}

interface SettingsPanelProps {
  settings: GameSettings;
  autoDetected: QualityPreset;
  fps: number;
  /** True when the player pinned a preset by hand (auto step-down disarmed). */
  qualityPinned: boolean;
  onChange: (settings: GameSettings) => void;
  /** Explicit Graphics chip click - pins the preset. */
  onPickQuality: (preset: QualityPreset) => void;
  /** Re-arm the adaptive guard and return to the detected preset. */
  onResetQualityAuto: () => void;
  onClose: () => void;
}

const PRESETS: QualityPreset[] = ["low", "medium", "high", "ultra"];

/** Localised name of a graphics preset (also used by the shell's toasts). */
export function qualityName(preset: QualityPreset): string {
  return tOr(`settings.quality.${preset}`, preset);
}

const SECTION = "mc-display mb-2 text-[0.66rem] tracking-[0.26em] text-[#a89268]";

export function SettingsPanel({
  settings,
  autoDetected,
  fps,
  qualityPinned,
  onChange,
  onPickQuality,
  onResetQualityAuto,
  onClose,
}: SettingsPanelProps) {
  const t = useT();
  const [lang, setLang] = useLang();
  /** Level to return to when the music switch is flipped back on. */
  const lastMusic = useRef(settings.musicVolume > 0 ? settings.musicVolume : 0.7);
  const setMusic = (level: number): void => {
    const clamped = Math.max(0, Math.min(1, level));
    if (clamped > 0) lastMusic.current = clamped;
    onChange({ ...settings, musicVolume: clamped });
  };
  const voice = useNarrator();
  const faces = game.settings.faces;
  const musicPercent = Math.round(settings.musicVolume * 100);

  return (
    <div data-testid="settings-panel" className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-black/60 px-5 py-6 backdrop-blur-sm">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full min-h-0 max-w-lg flex-col p-5 sm:p-6">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="mc-display text-xl text-[#f2e2bd]">{t("settings.title")}</h2>
          <button type="button" className="mc-btn mc-icon-btn" onClick={onClose} aria-label={t("settings.close")} title={t("settings.close")}>
            <X size={16} />
          </button>
        </div>

        <div className="mc-scroll mc-scroll-shade -mr-2 min-h-0 flex-auto overflow-y-auto pb-1 pr-2">
        <p className={SECTION}>{t("lang.label")}</p>
        <div className="grid grid-cols-2 gap-2">
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              className="mc-chip py-2.5"
              data-active={lang === code}
              data-lang={code}
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
            >
              {t(`lang.${code}` as MessageKey)}
            </button>
          ))}
        </div>

        <div className="mc-rule my-5" />

        {faces ? (
          <>
            <p className={SECTION}>{pick(faces.title)}</p>
            <div className="grid grid-cols-3 gap-2" data-testid="piece-face">
              {faces.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className="mc-arena-card"
                  data-active={settings.pieceFace === choice.id}
                  data-testid={`face-${choice.id}`}
                  onClick={() => onChange({ ...settings, pieceFace: choice.id })}
                >
                  <span className="text-lg leading-tight text-[#f0e0be]">{choice.sample}</span>
                  <span className="text-[0.7rem] leading-tight text-[#9c8b6c]">{pick(choice.label)}</span>
                </button>
              ))}
            </div>

            <div className="mc-rule my-5" />
          </>
        ) : null}

        {game.settings.fightStyle ? (
          <>
            <p className={SECTION}>{t("settings.fight")}</p>
            <div className="grid grid-cols-2 gap-2" data-testid="fight-style">
              {FIGHT_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  className="mc-arena-card"
                  data-active={settings.fightStyle === style}
                  data-testid={`fight-${style}`}
                  onClick={() => onChange({ ...settings, fightStyle: style })}
                >
                  <span className="mc-display text-[0.8rem] leading-tight text-[#f0e0be]">{t(`settings.fight.${style}` as MessageKey)}</span>
                  <span className="text-[0.7rem] leading-tight text-[#9c8b6c]">{t(`settings.fight.${style}.note` as MessageKey)}</span>
                </button>
              ))}
            </div>

            <div className="mc-rule my-5" />
          </>
        ) : null}

        {game.settings.era ? (
          <>
            <p className={SECTION}>{t("settings.era")}</p>
            <div className="grid grid-cols-2 gap-2">
              {ERA_ORDER.map((era) => (
                <button
                  key={era}
                  type="button"
                  className="mc-arena-card"
                  data-active={settings.era === era}
                  title={tOr(`era.${era}.note`, ERAS[era].note)}
                  onClick={() =>
                    onChange({
                      ...settings,
                      era,
                      // Each era carries its own battleground, so switching period
                      // restages the map too instead of stranding legionaries in
                      // the rainforest.
                      arena: ERAS[era].arena,
                    })
                  }
                >
                  <span className="mc-arena-swatch" data-arena={ERAS[era].arena} />
                  <span className="mc-display text-[0.8rem] leading-tight text-[#f0e0be]">
                    {tOr(`era.${era}.label`, ERAS[era].label)}
                  </span>
                  <span className="text-[0.7rem] leading-tight text-[#9c8b6c]">
                    {tOr(`era.${era}.period`, ERAS[era].period)}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs italic text-[#9c8b6c]">
              {t("settings.era.versus", {
                w: tOr(`era.${settings.era}.army.w`, ERAS[settings.era].armies.w),
                b: tOr(`era.${settings.era}.army.b`, ERAS[settings.era].armies.b),
              })}
            </p>

            <div className="mc-rule my-5" />
          </>
        ) : null}

        <p className={SECTION}>{t("settings.battleground")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ARENA_ORDER.map((theme) => (
            <button
              key={theme}
              type="button"
              className="mc-arena-card"
              data-active={settings.arena === theme}
              onClick={() => onChange({ ...settings, arena: theme })}
            >
              <span className="mc-arena-swatch" data-arena={theme} />
              <span className="mc-display text-[0.78rem] leading-tight text-[#f0e0be]">
                {tOr(`arena.${theme}.label`, ARENA_LOOKS[theme].label)}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs italic text-[#9c8b6c]">{tOr(`arena.${settings.arena}.note`, ARENA_LOOKS[settings.arena].note)}</p>

        <div className="mc-rule my-5" />

        <p className={SECTION}>{t("settings.graphics")}</p>
        <div className="grid grid-cols-4 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="mc-chip px-1 py-2.5"
              data-active={settings.quality === preset}
              onClick={() => onPickQuality(preset)}
            >
              {qualityName(preset)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs italic text-[#9c8b6c]">
          {tOr(`settings.quality.${settings.quality}.note`, "")}
        </p>
        <p className="mt-1 text-[0.68rem] text-[#7d6f57]">
          {t("settings.quality.detected")} <span className="text-[#c8ab74]">{qualityName(autoDetected)}</span>
          {fps > 0 ? ` · ${t("settings.quality.fps", { fps })}` : ""}
        </p>
        {qualityPinned ? (
          <p className="mt-1 text-[0.68rem] text-[#c8ab74]">
            {t("settings.quality.locked")}{" "}
            <button
              type="button"
              className="underline decoration-dotted underline-offset-2"
              onClick={onResetQualityAuto}
            >
              {t("settings.quality.reset")}
            </button>
          </p>
        ) : (
          <p className="mt-1 text-[0.68rem] text-[#7d6f57]">
            {t("settings.quality.autoNote")}
          </p>
        )}

        <div className="mc-rule my-5" />

        <Toggle
          label={t("settings.cinematics")}
          note={t("settings.cinematics.note")}
          value={settings.captureCinematics}
          onChange={(value) => onChange({ ...settings, captureCinematics: value })}
        />
        <Toggle
          label={t("settings.rotate")}
          note={t("settings.rotate.note")}
          value={settings.rotateBoard}
          onChange={(value) => onChange({ ...settings, rotateBoard: value })}
        />
        {game.settings.badges ? (
          <Toggle
            label={t("settings.badges")}
            note={t("settings.badges.note")}
            value={settings.rankBadges}
            onChange={(value) => onChange({ ...settings, rankBadges: value })}
          />
        ) : null}
        {game.settings.touchMove ? (
          <Toggle
            label={t("settings.touchMove")}
            note={t("settings.touchMove.note")}
            value={settings.touchMove}
            testId="setting-touch-move"
            onChange={(value) => onChange({ ...settings, touchMove: value })}
          />
        ) : null}
        <Toggle
          label={t("settings.sound")}
          note={t("settings.sound.note")}
          value={!settings.muted}
          onChange={(value) => onChange({ ...settings, muted: !value })}
        />
        <div className="mc-music py-3" data-testid="music-control" data-dimmed={settings.muted || undefined}>
          <div className="flex items-center justify-between gap-4">
            <span>
              <span className="mc-display block text-[0.9rem] text-[#efe0c0]">{t("settings.music")}</span>
              <span className="text-xs italic text-[#9c8b6c]">{t("settings.music.note")}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.musicVolume > 0}
              aria-label={t("settings.music.toggle")}
              title={t("settings.music.toggle")}
              className="shrink-0"
              onClick={() => setMusic(settings.musicVolume > 0 ? 0 : lastMusic.current)}
            >
              <Switch on={settings.musicVolume > 0} />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="range"
              className="mc-range min-w-0 flex-1"
              min={0}
              max={100}
              step={5}
              value={musicPercent}
              aria-label={t("settings.music.volume")}
              style={{ "--mc-range": `${musicPercent}%` } as CSSProperties}
              onChange={(event) => setMusic(Number(event.target.value) / 100)}
            />
            <span className="mc-display w-12 shrink-0 text-right text-[0.8rem] text-[#e2c98f]">
              {musicPercent === 0 ? t("settings.music.off") : `${musicPercent}%`}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 py-3" data-testid="voice-control" data-dimmed={settings.muted || undefined}>
          <span>
            <span className="mc-display block text-[0.9rem] text-[#efe0c0]">{t("settings.voice")}</span>
            <span className="text-xs italic text-[#9c8b6c]">{t("settings.voice.note")}</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={voice.enabled}
            aria-label={t("settings.voice.toggle")}
            title={t("settings.voice.toggle")}
            className="shrink-0"
            onClick={() => narrator.setEnabled(!voice.enabled)}
          >
            <Switch on={voice.enabled} />
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

function Toggle({
  label,
  note,
  value,
  testId,
  onChange,
}: {
  label: string;
  note: string;
  value: boolean;
  testId?: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      data-testid={testId}
      className="flex w-full items-center justify-between gap-4 border-b border-[#8a652222] py-3 text-left"
      onClick={() => onChange(!value)}
    >
      <span>
        <span className="mc-display block text-[0.9rem] text-[#efe0c0]">{label}</span>
        <span className="text-xs italic text-[#9c8b6c]">{note}</span>
      </span>
      <Switch on={value} />
    </button>
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      className="relative block h-6 w-11 shrink-0 rounded-full border transition-colors duration-200"
      style={{
        background: on ? "linear-gradient(180deg,#d8b163,#8a6522)" : "rgba(20,18,15,0.8)",
        borderColor: on ? "rgba(246,223,165,0.8)" : "rgba(216,177,99,0.3)",
      }}
    >
      <span
        className="absolute top-0.5 rounded-full bg-[#1a1710] transition-all duration-200"
        style={{ left: on ? "1.55rem" : "0.15rem", width: "1.1rem", height: "1.1rem" }}
      />
    </span>
  );
}
