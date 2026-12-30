import { DEFAULT_FIGHT_STYLE } from "../core/fightStyle";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { game } from "@game/definition";
import { SIDES, pieceGlyph } from "@game/pieces";
import { SETTINGS_PREFIX } from "@game/messages";
import type { Lesson } from "@game/lessons";
import { audio } from "../audio/audioManager";
import { toSide } from "../kit/core/seat";
import type { SceneLike } from "../kit/contract";
import type { Faction, LedgerMove } from "../core/types";
import { Clapperboard, Swords } from "lucide-react";
import { ARENA_LOOKS, DEFAULT_ARENA, type ArenaTheme } from "../scene/arena";
import { DEFAULT_ERA, ERAS, type EraId } from "../scene/eras";
import { detectQualityPreset, type QualityPreset } from "../scene/quality";
import { readReviewState } from "../scene/reviewState";
import type { CameraPreset, DuelBanner } from "../scene/sceneEngine";
import { pieceOfSide, t as translate, useT } from "../i18n";
import { GameOverModal } from "./GameOverModal";
import { ExitDemoButton, Hud } from "./Hud";
import { MainMenu, type MatchConfig } from "./MainMenu";
import { OnlineBridge } from "../net/onlineBridge";
import type { ConnectionStatus } from "../net/onlineClient";
import { normaliseRoomCode } from "../net/protocol";
import { OnlineLobby, type OnlineSession } from "./OnlineLobby";
import { qualityName, SettingsPanel, type GameSettings } from "./SettingsPanel";
import { useGameSnapshot } from "./useGameSnapshot";
import { Achievements } from "./Achievements";
import { LessonRunner, SchoolPicker } from "./School";
import { useRanked } from "./useRanked";
import { getActiveProfile } from "../core/profileStore";
import { GRADES, playerPairing, tierOf, type Tournament, type Violation } from "../core/tournament";
import { TournamentHall, type TournamentView } from "./Tournament";
import { TournamentGameOver, TournamentLeaveDialog } from "./TournamentGame";
import { closeGame, findTournament, requestAnalysis, saveBoard, type GameClosed } from "./tournamentActions";
import "./medieval.css";

type Phase = "loading" | "menu" | "lobby" | "playing" | "school" | "lesson" | "achievements" | "tournament";

/** The tournament game on the board right now. */
interface TourneySeat {
  profileId: string;
  id: string;
  round: number;
  rounds: number;
  opponent: string;
}

const ATTRACT_DELAY_MS = 30_000;

/** The touch-move rule is the player's standing choice, so it outlives the session. Off unless stored as on. */
const TOUCH_MOVE_KEY = `${SETTINGS_PREFIX}.rules.touchMove`;
const FACE_KEY = `${SETTINGS_PREFIX}.pieceFace`;

/** The camera position behind a side's own pieces. */
const cameraOf = (side: Faction): CameraPreset => (side === "b" ? "black" : "white");

function readFace(): string {
  const faces = game.settings.faces;
  if (!faces) return "";
  try {
    const stored = globalThis.localStorage?.getItem(FACE_KEY);
    if (faces.choices.some((choice) => choice.id === stored)) return stored as string;
  } catch {
    // Storage blocked: the default will do.
  }
  return faces.initial;
}

function readTouchMove(): boolean {
  try {
    return globalThis.localStorage?.getItem(TOUCH_MOVE_KEY) === "on";
  } catch {
    return false;
  }
}

function storeTouchMove(enabled: boolean): void {
  try {
    globalThis.localStorage?.setItem(TOUCH_MOVE_KEY, enabled ? "on" : "off");
  } catch {
    // Private mode or a full disk: the switch still works for this session.
  }
}

export function GameShell() {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SceneLike | null>(null);
  const attractTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const controller = useMemo(() => game.createController(), []);
  const snapshot = useGameSnapshot(controller);
  /** Ranked play: points and badges for games against the computer. */
  const ranked = useRanked(snapshot);
  /** The lesson on the board right now (chess school), or null. */
  const [lesson, setLesson] = useState<Lesson | null>(null);

  const review = useMemo(() => readReviewState(), []);
  const detected = useMemo<QualityPreset>(
    () => review.quality ?? detectQualityPreset(),
    [review.quality],
  );
  const [settings, setSettings] = useState<GameSettings>(() => ({
    quality: detected,
    era: review.era ?? DEFAULT_ERA,
    // The era names its battleground; an explicit ?arena= still wins.
    arena: review.arena ?? ERAS[review.era ?? DEFAULT_ERA].arena,
    fightStyle: review.fight ?? DEFAULT_FIGHT_STYLE,
    captureCinematics: true,
    rotateBoard: game.settings.rotate,
    pieceFace: readFace(),
    rankBadges: true,
    touchMove: readTouchMove(),
    muted: false,
    musicVolume: audio.musicVolume,
  }));

  /**
   * The era the mounted engine was built with. Era changes the piece roster,
   * which the factory resolves once at load time, so this drives a full engine
   * remount rather than a live repaint (unlike arena).
   */
  const eraAtBoot: EraId = settings.era;

  /** Shared invite link: ?room=ABCDE opens the lobby straight onto Join. */
  const invitedRoom = useMemo(() => {
    if (typeof window === "undefined") return null;
    try {
      const code = new URLSearchParams(window.location.search).get("room");
      if (!code) return null;
      const clean = normaliseRoomCode(code);
      return clean.length === 5 ? clean : null;
    } catch {
      return null;
    }
  }, []);

  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [introPlaying, setIntroPlaying] = useState(false);
  const [attract, setAttract] = useState(false);
  const [promotionOpen, setPromotionOpen] = useState(false);
  const [fps, setFps] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [cameraFlipped, setCameraFlipped] = useState(false);
  /** Flat overhead map: no 3D figure can hide a square. */
  const [tactical, setTactical] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Set when the player hand-picks a graphics preset. See handlePickQuality. */
  const [qualityPinned, setQualityPinned] = useState(false);
  /** Showcase recording: strips every panel so the capture is board-only. */
  const [cinema, setCinema] = useState(false);
  /** Pending staged review move - cleared on unmount so it cannot leak. */
  const stagedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The capture duel on stage right now, or null. Drives the letterbox. */
  const [duel, setDuel] = useState<DuelBanner | null>(null);
  /** Last duel shown, so the banner keeps its text while it animates out. */
  const lastDuel = useRef<DuelBanner | null>(null);
  if (duel) lastDuel.current = duel;

  // -------------------------------------------------------------- tournament
  /** Set while a tournament game is on the board. */
  const [seat, setSeat] = useState<TourneySeat | null>(null);
  const seatRef = useRef<TourneySeat | null>(null);
  seatRef.current = seat;
  /** Where the tournament screens open: the hall, an event or a game's analysis. */
  const [tourneyView, setTourneyView] = useState<TournamentView>({ kind: "hall" });
  /** The result of the tournament game that has just ended. */
  const [tourneyOver, setTourneyOver] = useState<GameClosed | null>(null);
  const [leaveAsk, setLeaveAsk] = useState(false);
  /** Rule breaches of the game on the board, in order. */
  const violationLog = useRef<Violation[]>([]);
  const closedGame = useRef(false);

  // ------------------------------------------------------------------ online
  /** Live online session. Null in every offline mode. */
  const onlineRef = useRef<OnlineSession | null>(null);
  const bridgeRef = useRef<OnlineBridge | null>(null);
  const [online, setOnline] = useState<{ code: string; color: "w" | "b" } | null>(null);
  const [netStatus, setNetStatus] = useState<ConnectionStatus>("idle");

  // ------------------------------------------------------------ boot the scene
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Headless/blocked environments cannot create a WebGL context — fail loudly
    // with a readable message instead of a black screen.
    const probe = document.createElement("canvas");
    const supported = Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
    if (!supported) {
      setUnsupported(true);
      return;
    }

    let engine: SceneLike;
    try {
      engine = game.createScene(
        canvas,
        controller,
        {
          onLoadProgress: (ratio) => setProgress(ratio),
          onReady: () => setPhase("menu"),
          onPromotionOpen: (open) => setPromotionOpen(open),
          onQualityAdjusted: (preset) => {
            setSettings((current) => ({ ...current, quality: preset }));
            setNotice(translate("notice.qualityLowered", { preset: qualityName(preset) }));
            setTimeout(() => setNotice(null), 5000);
          },
          onFps: (value) => setFps(value),
          onContextLost: () => setContextLost(true),
          onContextRestored: () => setContextLost(false),
          onCameraFlipped: (flipped) => setCameraFlipped(flipped),
          onTacticalView: (active) => setTactical(active),
          onDuel: (next) => setDuel(next),
        },
        { quality: detected, arena: eraAtBoot === DEFAULT_ERA ? DEFAULT_ARENA : ERAS[eraAtBoot].arena, era: eraAtBoot },
      );
    } catch (error) {
      console.error("[ui] could not start the renderer", error);
      setUnsupported(true);
      return;
    }

    engineRef.current = engine;
    engine.setInteractive(false);
    engine.start();

    void engine.load().then(async () => {
      // Review capture: no intro, no attract, straight to a staged board so
      // every screenshot of a build lands on the identical frame.
      if (review.review || review.fen) {
        engine.setInteractive(true);
        engine.setCameraPreset(cameraOf(SIDES[0]));
        controller.start({
          mode: "hotseat",
          difficulty: "medium",
          playerColor: SIDES[0],
          clockMinutes: null,
          // Deterministic combat review state. The sculpts are in the scene's
          // piece map by this point, so a staged move actually animates -
          // playing it any earlier made animateMove early-return.
          fen: review.fen,
        });
        setPhase("playing");
        // Play the single move this scenario exists to exercise.
        if (review.play) {
          const [from, to] = review.play;
          stagedTimer.current = setTimeout(() => {
            void controller.tryMove(from, to);
          }, 700);
        }
        return;
      }
      if (invitedRoom) {
        // Shared invite link - skip the intro and go straight to the lobby.
        setPhase("lobby");
        return;
      }
      setIntroPlaying(true);
      await engine.playIntro();
      setIntroPlaying(false);
    });

    return () => {
      if (stagedTimer.current) clearTimeout(stagedTimer.current);
      stagedTimer.current = null;
      // A disposed engine never reports the end of its duel.
      setDuel(null);
      engineRef.current = null;
      engine.dispose();
    };
  }, [controller, detected, eraAtBoot, review.review, review.fen, review.play, invitedRoom]);

  useEffect(() => () => controller.dispose(), [controller]);


  // ----------------------------------------------------- audio unlock on input
  useEffect(() => {
    const unlock = (): void => {
      void audio.unlock();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // ----------------------------------------------------------- apply settings
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setQuality(settings.quality);
    engine.setUserQualityPin(qualityPinned);
    engine.setArena(settings.arena);
    engine.setFightStyle(settings.fightStyle);
    engine.setCaptureCinematics(settings.captureCinematics);
    engine.setRotateBoard(settings.rotateBoard);
    engine.setRankBadges(settings.rankBadges);
    engine.setTouchMove(settings.touchMove);
    if (settings.pieceFace) {
      engine.setPieceFace?.(settings.pieceFace);
      try {
        globalThis.localStorage?.setItem(FACE_KEY, settings.pieceFace);
      } catch {
        // Not kept: the choice still holds for this session.
      }
    }
    storeTouchMove(settings.touchMove);
    audio.setMuted(settings.muted);
    audio.setMusicVolume(settings.musicVolume);
  }, [settings, qualityPinned]);

  // ------------------------------------------------ manual graphics choice
  /**
   * Any click on a Graphics chip is an explicit choice, so it pins the preset
   * and disarms the adaptive step-down. The step-down path itself updates
   * settings via setSettings directly and therefore never pins - first-load
   * auto-detection keeps its guard, a hand-picked preset does not.
   */
  const handlePickQuality = useCallback((preset: QualityPreset) => {
    setQualityPinned(true);
    setSettings((current) =>
      current.quality === preset ? current : { ...current, quality: preset },
    );
    setNotice(translate("notice.qualityLocked", { preset: qualityName(preset) }));
    setTimeout(() => setNotice(null), 5000);
  }, []);

  /** Back to the boot-time guess with the adaptive guard re-armed. */
  const resetQualityAuto = useCallback(() => {
    setQualityPinned(false);
    setSettings((current) =>
      current.quality === detected ? current : { ...current, quality: detected },
    );
    setNotice(translate("notice.qualityAuto"));
    setTimeout(() => setNotice(null), 5000);
  }, [detected]);

  // ------------------------------------------------------------- attract mode
  const stopAttract = useCallback(() => {
    if (attractTimer.current) {
      clearTimeout(attractTimer.current);
      attractTimer.current = null;
    }
    if (!attract) return;
    setAttract(false);
    controller.stop();
    engineRef.current?.setAttract(false);
    engineRef.current?.resync();
  }, [attract, controller]);

  const scheduleAttract = useCallback(() => {
    if (attractTimer.current) clearTimeout(attractTimer.current);
    attractTimer.current = setTimeout(() => {
      if (phase !== "menu" || showSettings) return;
      setAttract(true);
      engineRef.current?.setAttract(true);
      controller.start({ mode: "attract", difficulty: "medium", playerColor: SIDES[0], clockMinutes: null });
    }, ATTRACT_DELAY_MS);
  }, [controller, phase, showSettings]);

  useEffect(() => {
    // A staged review session must never be taken over by attract mode - it
    // called controller.start() and reset the position mid-scenario.
    if (review.review || review.fen || phase !== "menu" || attract || introPlaying) return;
    if (onlineRef.current) return;
    scheduleAttract();
    return () => {
      if (attractTimer.current) clearTimeout(attractTimer.current);
    };
  }, [phase, attract, introPlaying, scheduleAttract, review.review]);

  // ------------------------------------------------------------------ actions
  const startMatch = useCallback(
    (config: MatchConfig) => {
      stopAttract();
      // A cutscene left over from the attract game or the previous match must
      // not leave the fresh HUD inert.
      setDuel(null);
      void audio.unlock();
      audio.blip("press");
      const engine = engineRef.current;
      const showcase = config.mode === "demo";
      engine?.setAttract(false);
      engine?.setInteractive(true);
      engine?.setShowcase(showcase);
      engine?.setCameraPreset(
        showcase ? "cinematic" : cameraOf(config.mode === "ai" ? config.playerColor : SIDES[0]),
      );
      // Only a game against the computer started from here is ranked.
      if (config.mode === "ai") ranked.begin();
      else ranked.cancel();
      controller.start({
        mode: config.mode,
        difficulty: config.difficulty,
        playerColor: config.playerColor,
        clockMinutes: config.clockMinutes,
        demo: config.demo,
        setup: config.setup,
      });
      setPhase("playing");
    },
    [controller, stopAttract, ranked.begin, ranked.cancel],
  );

  // ----------------------------------------------------------- chess school
  const openSchool = useCallback(() => {
    stopAttract();
    audio.blip("press");
    setPhase("school");
  }, [stopAttract]);

  const startLesson = useCallback(
    (next: Lesson) => {
      stopAttract();
      setDuel(null);
      void audio.unlock();
      audio.blip("press");
      ranked.cancel();
      const engine = engineRef.current;
      engine?.setAttract(false);
      engine?.setShowcase(false);
      engine?.setTacticalView(false);
      setLesson(next);
      setPhase("lesson");
    },
    [stopAttract, ranked.cancel],
  );

  const leaveLesson = useCallback(() => {
    controller.stop();
    const engine = engineRef.current;
    engine?.showHint([]);
    engine?.setInteractive(false);
    engine?.setRotateBoard(settings.rotateBoard);
    engine?.setCameraPreset("cinematic");
    setDuel(null);
    setLesson(null);
    setPhase("school");
  }, [controller, settings.rotateBoard]);

  // -------------------------------------------------------------- tournament
  const openTournaments = useCallback(
    (view: TournamentView = { kind: "hall" }) => {
      stopAttract();
      audio.blip("press");
      setTourneyView(view);
      setPhase("tournament");
    },
    [stopAttract],
  );

  /** Sits the player down to their game of the current round (or the adjourned one). */
  const startTournamentGame = useCallback(
    (tournament: Tournament) => {
      const current = playerPairing(tournament);
      if (!current || !current.opponent.grade) return;
      stopAttract();
      setDuel(null);
      void audio.unlock();
      audio.blip("press");
      ranked.cancel();
      const tier = tierOf(tournament.tier);
      const grade = GRADES[current.opponent.grade];
      const saved = tournament.saved && tournament.saved.round === tournament.rounds.length ? tournament.saved : null;
      violationLog.current = saved ? saved.log.map((entry) => ({ ...entry })) : [];
      closedGame.current = false;
      setTourneyOver(null);
      setLeaveAsk(false);
      const side = toSide(current.colour);
      const engine = engineRef.current;
      engine?.setAttract(false);
      engine?.setInteractive(true);
      engine?.setShowcase(false);
      engine?.setCameraPreset(cameraOf(side));
      setSeat({
        profileId: getActiveProfile().id,
        id: tournament.id,
        round: tournament.rounds.length,
        rounds: tier.rounds,
        opponent: current.opponent.name,
      });
      controller.start({
        mode: "ai",
        difficulty: grade.base,
        level: grade.level,
        playerColor: side,
        setup: game.tournamentSetup(tier.id),
        clockMinutes: tier.minutes,
        incrementSeconds: tier.increment,
        rules: "tournament",
        resume: saved ? { sans: saved.sans, whiteMs: saved.whiteMs, blackMs: saved.blackMs, violations: saved.violations } : undefined,
      });
      setPhase("playing");
    },
    [controller, stopAttract, ranked.cancel],
  );

  /** Leaves the board for the tournament screens. */
  const backToTournament = useCallback(
    (view: TournamentView) => {
      controller.stop();
      const engine = engineRef.current;
      engine?.setTacticalView(false);
      engine?.setInteractive(false);
      engine?.setCameraPreset("cinematic");
      setCinema(false);
      setDuel(null);
      setSeat(null);
      setTourneyOver(null);
      setLeaveAsk(false);
      setTourneyView(view);
      setPhase("tournament");
    },
    [controller],
  );

  /** Adjourns the game: it is stored with its clocks and can be finished later. */
  const adjournGame = useCallback(() => {
    const current = seatRef.current;
    if (!current) return;
    if (engineRef.current?.isHoldingPiece()) {
      setNotice(translate("tournament.adjourn.holding"));
      setTimeout(() => setNotice(null), 5000);
      setLeaveAsk(false);
      return;
    }
    const stored = saveBoard(current.profileId, current.id, controller.getSnapshot(), violationLog.current);
    if (!stored) {
      setNotice(translate("tournament.saveFailed"));
      setTimeout(() => setNotice(null), 6000);
      setLeaveAsk(false);
      return;
    }
    backToTournament({ kind: "event", id: current.id });
  }, [backToTournament, controller]);

  // Rule breaches: written down as they happen and shown to the player.
  useEffect(
    () =>
      controller.on("violation", (event) => {
        violationLog.current.push({ kind: event.kind, ply: event.ply, penalty: event.penalty });
        const current = seatRef.current;
        if (current) saveBoard(current.profileId, current.id, controller.getSnapshot(), violationLog.current);
        setNotice(
          translate(event.kind === "touch" ? "tournament.violation.touch" : event.penalty === "loss" ? "tournament.violation.loss" : "tournament.violation.illegal"),
        );
        setTimeout(() => setNotice(null), 6000);
      }),
    [controller],
  );

  // The game is stored after every move, so closing the app never costs a game.
  const plies = snapshot.sanList.length;
  useEffect(() => {
    const current = seatRef.current;
    if (!current || snapshot.status !== "playing" || snapshot.rules !== "tournament") return;
    saveBoard(current.profileId, current.id, controller.getSnapshot(), violationLog.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plies, snapshot.status, snapshot.rules, controller]);

  // Closing the window mid-game stores the clocks as they stand.
  useEffect(() => {
    const store = (): void => {
      const current = seatRef.current;
      const now = controller.getSnapshot();
      if (current && now.status === "playing" && now.rules === "tournament") saveBoard(current.profileId, current.id, now, violationLog.current);
    };
    window.addEventListener("pagehide", store);
    return () => window.removeEventListener("pagehide", store);
  }, [controller]);

  // When the game ends its result goes into the event and the next round is drawn.
  useEffect(() => {
    const current = seatRef.current;
    if (!current || snapshot.rules !== "tournament" || snapshot.status !== "over" || snapshot.busy || closedGame.current) return;
    closedGame.current = true;
    let closed: GameClosed | null = null;
    try {
      closed = closeGame(current.profileId, current.id, snapshot, violationLog.current);
    } catch (error) {
      console.error("[tournament] could not enter the result", error);
    }
    if (!closed) {
      // Never leave the player on a finished board with no way off it.
      backToTournament({ kind: "hall" });
      setNotice(translate("tournament.resultFailed"));
      setTimeout(() => setNotice(null), 7000);
      return;
    }
    setLeaveAsk(false);
    setTourneyOver(closed);
    if (closed.record.sans.length > 0) requestAnalysis(current.profileId, current.id, closed.record.id);
  }, [snapshot, backToTournament]);

  /** Tears down the online session. Safe to call when there is none. */
  const endOnline = useCallback(() => {
    bridgeRef.current?.dispose();
    bridgeRef.current = null;
    engineRef.current?.setMoveSink(null);
    const session = onlineRef.current;
    onlineRef.current = null;
    if (session) {
      session.client.leave();
      session.client.dispose();
    }
    setOnline(null);
    setNetStatus("idle");
  }, []);

  // A live socket must never outlive the shell. Declared after endOnline so
  // the cleanup closure cannot capture it in its temporal dead zone.
  useEffect(() => () => endOnline(), [endOnline]);

  /** The lobby confirmed a seat - take ownership and start the match. */
  const handleSeated = useCallback(
    (session: OnlineSession) => {
      stopAttract();
      setDuel(null);
      void audio.unlock();
      onlineRef.current = session;
      setOnline({ code: session.code, color: session.color });

      const engine = engineRef.current;
      engine?.setAttract(false);
      engine?.setInteractive(true);
      engine?.setShowcase(false);
      engine?.setCameraPreset(cameraOf(session.color));

      const bridge = new OnlineBridge(session.client, controller, {
        onResync: () => engineRef.current?.resync(),
        onNotice: (text) => {
          setNotice(text);
          setTimeout(() => setNotice(null), 4000);
        },
      });
      bridgeRef.current = bridge;

      // Moves now leave the board and go to the relay; the figure only walks
      // when the server echoes the move back.
      engine?.setMoveSink((from, to, promotion) => bridge.submitMove(from, to, promotion));

      // The client is already connected by the time the shell takes it over,
      // so the initial "status" event has been emitted and missed. Seed from
      // the live value first, then subscribe for subsequent transitions.
      setNetStatus(session.client.getStatus());
      const offStatus = session.client.on("status", ({ status }) => setNetStatus(status));
      session.client.on("failed", ({ fatal, message }) => {
        if (!fatal) return;
        setNotice(message);
        setTimeout(() => setNotice(null), 5000);
      });
      void offStatus;

      setPhase("playing");
    },
    [controller, stopAttract],
  );

  const returnToMenu = useCallback(() => {
    endOnline();
    controller.stop();
    const engine = engineRef.current;
    engine?.setTacticalView(false);
    engine?.setInteractive(false);
    engine?.setShowcase(false);
    engine?.setCameraPreset("cinematic");
    setCinema(false);
    setDuel(null);
    setSeat(null);
    setTourneyOver(null);
    setLeaveAsk(false);
    ranked.cancel();
    setPhase("menu");
  }, [controller, endOnline, ranked.cancel]);

  // -------------------------------------------------------- showcase controls
  const handleTogglePause = useCallback(() => {
    audio.blip("press");
    controller.togglePaused();
  }, [controller]);

  const handleDemoSpeed = useCallback(
    (speed: number) => {
      audio.blip("press");
      controller.setDemoSpeed(speed);
    },
    [controller],
  );

  const handleDemoLoop = useCallback(
    (loop: boolean) => {
      audio.blip("press");
      controller.setDemoAutoRematch(loop);
    },
    [controller],
  );

  const handleDemoRestart = useCallback(() => {
    audio.blip("press");
    engineRef.current?.setCameraPreset("cinematic");
    controller.restartDemo();
  }, [controller]);

  const handleUndo = useCallback(() => {
    if (controller.undo()) {
      ranked.noteUndo();
      audio.blip("press");
      engineRef.current?.resync();
    } else {
      audio.blip("deny");
    }
  }, [controller, ranked.noteUndo]);

  const handleResign = useCallback(() => {
    audio.blip("deny");
    // Online: only the relay may end the game, so the local controller is not
    // touched - the authoritative result comes back over the socket.
    if (bridgeRef.current) {
      bridgeRef.current.resign();
      return;
    }
    controller.resign();
  }, [controller]);

  /** Something a game's own controls do that is not moving a piece (passing in Go). */
  const handleAction = useCallback(
    (action: string) => {
      if (bridgeRef.current) bridgeRef.current.submitMove(action, action);
      else void controller.tryMove(action, action);
    },
    [controller],
  );

  const handleRematch = useCallback(() => {
    if (bridgeRef.current) {
      bridgeRef.current.requestRematch();
      setNotice(translate("notice.rematchOffered"));
      setTimeout(() => setNotice(null), 4000);
      return;
    }
    const current = controller.getSnapshot();
    startMatch({
      mode: current.mode === "hotseat" ? "hotseat" : "ai",
      difficulty: current.difficulty,
      playerColor: current.playerColor,
      clockMinutes: current.clock.enabled ? current.clock.initialMs / 60_000 : null,
      setup: current.setup,
    });
  }, [controller, startMatch]);

  const handleFullscreen = useCallback(() => {
    const element = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void element.requestFullscreen().catch((error) => console.warn("[ui] fullscreen refused", error));
  }, []);

  const handleCamera = useCallback((preset: CameraPreset) => {
    audio.blip("press");
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleFlipCamera = useCallback(() => {
    audio.blip("press");
    engineRef.current?.flipCamera();
  }, []);

  const handleToggleTactical = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    audio.blip("press");
    engine.setTacticalView(!engine.isTacticalView());
  }, []);

  const handleArena = useCallback((theme: ArenaTheme) => {
    audio.blip("press");
    setSettings((current) => (current.arena === theme ? current : { ...current, arena: theme }));
  }, []);

  const handlePreviewMove = useCallback((move: LedgerMove | null) => {
    engineRef.current?.previewMove(move ? { from: move.from, to: move.to } : null);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setShowSettings(false);
      const target = event.target as HTMLElement | null;
      const typing = target ? /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable : false;
      if (typing || event.metaKey || event.ctrlKey || event.altKey || phase !== "playing") return;
      if (event.key === "f" || event.key === "F") handleFlipCamera();
      if (event.key === "t" || event.key === "T") handleToggleTactical();
      if (event.key === "c" || event.key === "C") setCinema((hidden) => !hidden);
      if (event.key === " " && snapshot.mode === "demo") {
        event.preventDefault();
        controller.togglePaused();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [controller, handleFlipCamera, handleToggleTactical, phase, snapshot.mode]);

  const skipIntro = useCallback(() => {
    engineRef.current?.skipIntro();
  }, []);

  return (
    <div
      className="mc-root fixed inset-0 select-none overflow-hidden bg-[#05060a]"
      data-arena={settings.arena}
      style={{ "--mc-vignette": ARENA_LOOKS[settings.arena].screenVignette } as CSSProperties}
    >
      <div className="mc-canvas-wrap">
        {/* Keyed on the era: dispose() force-loses the old canvas's GL context,
            so a rebooted engine must get a fresh canvas element or renderer
            construction fails and falsely trips the unsupported gate. */}
        <canvas key={eraAtBoot} ref={canvasRef} />
      </div>
      <div className="mc-vignette" />

      {/* Overlay layer */}
      <div className="pointer-events-none absolute inset-0">
        {phase === "loading" && !unsupported ? <LoadingScreen progress={progress} /> : null}

        {unsupported ? (
          <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center px-6 text-center">
            <div className="mc-slate mc-goldleaf max-w-sm p-6">
              <h2 className="mc-display text-lg text-[#f2e2bd]">{t("webgl.title")}</h2>
              <p className="mt-2 text-sm text-[#b7a88a]">{t("webgl.body")}</p>
              <ul className="mt-3 space-y-1 text-left text-xs text-[#b7a88a]">
                <li>{t("webgl.tip.firefoxAccel")}</li>
                <li>{t("webgl.tip.firefoxConfig")}</li>
                <li>{t("webgl.tip.chrome")}</li>
                <li>{t("webgl.tip.remote")}</li>
                <li>{t("webgl.tip.driver")}</li>
              </ul>
            </div>
          </div>
        ) : null}

        {phase === "menu" && !introPlaying ? (
          <MainMenu
            onStart={startMatch}
            onPlayOnline={() => setPhase("lobby")}
            onOpenSettings={() => setShowSettings(true)}
            onOpenSchool={openSchool}
            onOpenTournament={() => openTournaments({ kind: "hall" })}
            onOpenAchievements={() => {
              stopAttract();
              setPhase("achievements");
            }}
            attract={attract}
            onInteract={stopAttract}
          />
        ) : null}

        {phase === "school" ? <SchoolPicker onPick={startLesson} onClose={() => setPhase("menu")} /> : null}

        {phase === "achievements" ? <Achievements onClose={() => setPhase("menu")} /> : null}

        {phase === "tournament" ? (
          <TournamentHall
            key={`${tourneyView.kind}-${"id" in tourneyView ? tourneyView.id : ""}-${"gameId" in tourneyView ? tourneyView.gameId : ""}`}
            initial={tourneyView}
            onClose={() => setPhase("menu")}
            onPlay={startTournamentGame}
            touchMove={settings.touchMove}
            onTouchMove={(value) => setSettings((current) => ({ ...current, touchMove: value }))}
          />
        ) : null}

        {phase === "playing" && seat ? (
          <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2" data-testid="tournament-banner">
            <span className="mc-net" data-state="connected">
              {t("tournament.banner", { round: seat.round, rounds: seat.rounds, opponent: seat.opponent })}
              {snapshot.violations.illegal + snapshot.violations.touch > 0 ? (
                <b className="ml-2 text-[#ff9a8a]" data-testid="tournament-breaches" data-illegal={snapshot.violations.illegal} data-touch={snapshot.violations.touch}>
                  {t("tournament.breaches", { illegal: snapshot.violations.illegal, touch: snapshot.violations.touch })}
                </b>
              ) : null}
            </span>
          </div>
        ) : null}

        {phase === "lesson" && lesson ? (
          <>
            <LessonRunner
              lesson={lesson}
              controller={controller}
              engine={engineRef.current}
              snapshot={snapshot}
              duelOn={duel !== null}
              onExit={leaveLesson}
              onPick={startLesson}
            />
            <DuelLetterbox duel={duel} last={lastDuel.current} />
          </>
        ) : null}

        {phase === "lobby" ? (
          <OnlineLobby onSeated={handleSeated} onClose={() => setPhase("menu")} />
        ) : null}

        {phase === "playing" && online ? (
          // Under the top bar: the clocks sit in the middle of it once the game runs.
          <div className="pointer-events-none absolute left-1/2 top-[5.25rem] z-20 -translate-x-1/2">
            <span className="mc-net" data-state={netStatus}>
              <span className="mc-net-dot" />
              {netStatus === "connected"
                ? t("net.room", { code: online.code })
                : netStatus === "reconnecting"
                  ? t("net.reconnecting")
                  : netStatus === "connecting"
                    ? t("net.connecting")
                    : t("net.offline")}
            </span>
          </div>
        ) : null}

        {phase === "playing" && online && !snapshot.networkReady && snapshot.status === "playing" ? (
          <div className="mc-fade mc-slate pointer-events-none absolute bottom-32 left-1/2 -translate-x-1/2 px-4 py-2 text-xs italic text-[#e4d3ac]">
            {t("net.waiting")}
          </div>
        ) : null}

        {phase === "playing" && !cinema ? (
          // One layer for the whole HUD so a capture duel can fade it and make
          // it inert in a single place. `isolate` keeps the HUD's own z-indexes
          // inside this layer, below the letterbox and the modal panels.
          <div className="mc-hud-layer" data-locked={duel ? "true" : undefined} inert={duel !== null}>
          <Hud
            snapshot={snapshot}
            muted={settings.muted}
            fps={fps}
            onNewGame={seat ? () => setLeaveAsk(true) : returnToMenu}
            onUndo={handleUndo}
            onResign={handleResign}
            onToggleSound={() => setSettings((current) => ({ ...current, muted: !current.muted }))}
            onFullscreen={handleFullscreen}
            onSettings={() => setShowSettings(true)}
            onCamera={handleCamera}
            onFlipCamera={handleFlipCamera}
            cameraFlipped={cameraFlipped}
            tactical={tactical}
            onToggleTactical={handleToggleTactical}
            arena={settings.arena}
            onArena={handleArena}
            onPreviewMove={handlePreviewMove}
            onTogglePause={handleTogglePause}
            onDemoSpeed={handleDemoSpeed}
            onDemoLoop={handleDemoLoop}
            onDemoRestart={handleDemoRestart}
            onToggleCinema={() => setCinema(true)}
            onExitDemo={returnToMenu}
          />
          {game.HudExtras ? <game.HudExtras snapshot={snapshot} online={online !== null} onAction={handleAction} /> : null}
          </div>
        ) : null}

        {phase === "playing" && !cinema ? <DuelLetterbox duel={duel} last={lastDuel.current} /> : null}

        {phase === "playing" && cinema ? (
          <button
            type="button"
            className="mc-cinema-restore pointer-events-auto"
            onClick={() => setCinema(false)}
            title={t("cinema.restore.title")}
            aria-label={t("cinema.restore")}
          >
            <Clapperboard size={15} />
          </button>
        ) : null}

        {/* With the interface hidden for filming the way out is still there. */}
        {phase === "playing" && cinema && snapshot.mode === "demo" ? <ExitDemoButton onClick={returnToMenu} floating /> : null}

        {promotionOpen ? (
          <div className="mc-fade pointer-events-none absolute inset-x-0 top-1/2 flex justify-center">
            <p className="mc-display mc-slate px-4 py-2 text-xs tracking-[0.28em] text-[#f0dfb6]">
              {t("promotion.choose")}
            </p>
          </div>
        ) : null}

        {introPlaying ? (
          <button
            type="button"
            onClick={skipIntro}
            data-testid="skip-intro"
            className="pointer-events-auto absolute inset-0 flex cursor-pointer items-end justify-center bg-transparent pb-10"
          >
            <span className="mc-display mc-pulse text-[0.68rem] tracking-[0.4em] text-[#c8ab74]">{t("intro.skip")}</span>
          </button>
        ) : null}

        {showSettings ? (
          <SettingsPanel
            settings={settings}
            autoDetected={detected}
            fps={fps}
            qualityPinned={qualityPinned}
            onChange={setSettings}
            onPickQuality={handlePickQuality}
            onResetQualityAuto={resetQualityAuto}
            onClose={() => setShowSettings(false)}
          />
        ) : null}

        {phase === "playing" && seat && leaveAsk && snapshot.status === "playing" ? (
          <TournamentLeaveDialog
            onAdjourn={adjournGame}
            onResign={() => {
              setLeaveAsk(false);
              controller.resign();
            }}
            onStay={() => setLeaveAsk(false)}
          />
        ) : null}

        {phase === "playing" && seat && tourneyOver && snapshot.result ? (
          <TournamentGameOver
            closed={tourneyOver}
            result={snapshot.result}
            playerColor={snapshot.playerColor}
            violations={violationLog.current}
            onStandings={() => backToTournament({ kind: "event", id: tourneyOver.tournament.id })}
            onReview={() => backToTournament({ kind: "review", id: tourneyOver.tournament.id, gameId: tourneyOver.record.id })}
            onNext={
              tourneyOver.tournament.status === "active"
                ? () => {
                    const latest = findTournament(seat.profileId, seat.id);
                    if (latest) startTournamentGame(latest);
                  }
                : null
            }
          />
        ) : null}

        {phase === "playing" && !seat && !cinema && snapshot.status === "over" && snapshot.result && !snapshot.demo?.autoRematch ? (
          <GameOverModal
            result={snapshot.result}
            pgn={snapshot.pgn}
            playerColor={snapshot.playerColor}
            versusComputer={snapshot.mode === "ai"}
            reward={snapshot.mode === "ai" ? ranked.reward : null}
            onRematch={handleRematch}
            onMenu={returnToMenu}
          />
        ) : null}

        {notice ? (
          // On the menu it goes to the top: at the foot it lay across the row of the other games.
          <div
            className={`mc-fade mc-slate pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 px-4 py-2 text-sm text-[#e4d3ac] ${phase === "menu" ? "top-3" : "bottom-20"}`}
            data-testid="notice"
          >
            {notice}
          </div>
        ) : null}

        {contextLost ? (
          <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/80 px-6 text-center">
            <div className="mc-slate mc-goldleaf max-w-sm p-6">
              <h2 className="mc-display text-lg text-[#f2e2bd]">{t("contextLost.title")}</h2>
              <p className="mt-2 text-sm text-[#b7a88a]">{t("contextLost.body")}</p>
              <button type="button" className="mc-btn mc-btn-primary mt-4 w-full" onClick={() => window.location.reload()}>
                {t("contextLost.reload")}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Cinematic frame for a capture duel: two black bars slide in from the top and
 * bottom edges and the lower one carries the versus banner (attacker on the
 * left). Always mounted while a match is on so the bars can animate out; it
 * never takes pointer events and only animates transform/opacity, so it costs
 * the canvas nothing.
 */
function DuelLetterbox({ duel, last }: { duel: DuelBanner | null; last: DuelBanner | null }) {
  const t = useT();
  const shown = duel ?? last;
  return (
    <div className="mc-letterbox" data-on={duel ? "true" : undefined} data-testid="duel-letterbox" aria-hidden={!duel}>
      <div className="mc-letterbox-bar mc-letterbox-top" />
      <div className="mc-letterbox-bar mc-letterbox-bottom">
        {shown ? (
          <p
            className="mc-duel-banner"
            role="status"
            aria-label={t("duel.aria", {
              attacker: pieceOfSide(shown.attacker.kind, shown.attacker.color),
              defender: pieceOfSide(shown.defender.kind, shown.defender.color),
            })}
          >
            <span className="mc-duel-side" data-side={shown.attacker.color} data-role="attacker">
              <span className="mc-duel-glyph" aria-hidden="true">
                {pieceGlyph(shown.attacker.kind, shown.attacker.color)}
              </span>
              {pieceOfSide(shown.attacker.kind, shown.attacker.color)}
            </span>
            <Swords className="mc-duel-vs" size={22} aria-hidden="true" />
            <span className="mc-duel-side" data-side={shown.defender.color} data-role="defender">
              {pieceOfSide(shown.defender.kind, shown.defender.color)}
              <span className="mc-duel-glyph" aria-hidden="true">
                {pieceGlyph(shown.defender.kind, shown.defender.color)}
              </span>
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function LoadingScreen({ progress }: { progress: number }) {
  const t = useT();
  return (
    <div className="mc-fade absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[#05060a]/85 px-6">
      <p className="mc-display text-[0.62rem] tracking-[0.5em] text-[#a89268]">{t("loading.kicker")}</p>
      <h1 className="mc-display mc-title mc-title-glow text-center text-4xl font-bold uppercase text-[#f4e3bd]">
        {t("app.title")}
      </h1>
      <div className="h-[3px] w-64 overflow-hidden rounded-full bg-[#2a251c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#8a6522] via-[#f6dfa5] to-[#8a6522] transition-[width] duration-300"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      <p className="text-xs italic text-[#7d6f57]">{t("loading.progress", { n: Math.round(progress * 6) })}</p>
    </div>
  );
}
