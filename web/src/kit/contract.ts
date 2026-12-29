/**
 * What a game hands to the shared interface.
 *
 * Shared code imports from `@game/...`, which each build points at one folder:
 * src/chess, src/xiangqi or src/go. This file holds the types those folders
 * honour, so the interface never needs to know which game it is showing.
 */
import type { FC } from "react";

import type { GameController } from "../core/gameController";
import type { MoveNote } from "../core/tournament";
import type { Words } from "../core/progress";
import type { Faction, GameResult, GameSnapshot, LedgerMove, TierId } from "../core/types";
import type { SceneEngine } from "../scene/sceneEngine";
import type { ArenaTheme } from "../scene/arena";
import type { EraId } from "../scene/eras";
import type { QualityPreset } from "../scene/quality";

/** A game in progress, as the interface sees it. Only a scene sets the animator, and it knows its own controller. */
export type ControllerLike = Omit<Pick<GameController, keyof GameController>, "setAnimator"> & {
  /** Rebuilds the game from the relay's record, where the relay keeps one. True when ours differed. */
  syncToRecord?(start: string, actions: readonly string[], by: readonly Faction[]): boolean;
};

/** The 3D board, as the interface sees it. */
export type SceneLike = Pick<
  SceneEngine,
  | "load"
  | "start"
  | "dispose"
  | "setInteractive"
  | "setCameraPreset"
  | "playIntro"
  | "skipIntro"
  | "setQuality"
  | "setUserQualityPin"
  | "setArena"
  | "setFightStyle"
  | "setCaptureCinematics"
  | "setRotateBoard"
  | "setRankBadges"
  | "setTouchMove"
  | "setAttract"
  | "resync"
  | "setShowcase"
  | "setTacticalView"
  | "isTacticalView"
  | "showHint"
  | "isHoldingPiece"
  | "setMoveSink"
  | "flipCamera"
  | "previewMove"
> & {
  /** Which drawing the pieces carry, where a game offers a choice. */
  setPieceFace?(face: string): void;
  /** A panel covers this many pixels on the left: show the board in what is left of the window. */
  keepClear?(left: number): void;
};

export type SceneCallbacks = ConstructorParameters<typeof SceneEngine>[2];

export interface SceneOptions {
  quality: QualityPreset;
  arena: ArenaTheme;
  era: EraId;
}

/** Grades a finished game for the review screen. */
export interface AnalystLike {
  /** "stockfish" = the strong engine; "builtin" = the stand-in, whose verdicts are rough. */
  readonly engine: "stockfish" | "builtin";
  analyse(record: readonly string[], onProgress?: (done: number) => void, tier?: TierId): Promise<MoveNote[] | null>;
}

/** One position of a recorded game. */
export interface ReplayStep {
  fen: string;
  last: { from: string; to: string } | null;
  /** The move that led here, in notation. */
  text: string;
  /** Whose move it was, by seat ("w" opens the game); null at the start and for agreements that are not moves. */
  by: Faction | null;
}

export interface MiniBoardProps {
  fen: string;
  flip: boolean;
  last: { from: string; to: string } | null;
}

/** A choice made before a game starts (the size of a Go board). */
export interface SetupChoice {
  id: string;
  label: string;
}

export interface GameDefinition {
  createController(): ControllerLike;
  createScene(canvas: HTMLCanvasElement, controller: ControllerLike, callbacks: SceneCallbacks, options: SceneOptions): SceneLike;
  createAnalyst(): AnalystLike;
  /** Small flat board for the review screen. */
  MiniBoard: FC<MiniBoardProps>;
  /** Replays a stored game, starting position first. Stops where the record stops making sense. */
  replay(record: readonly string[], tier: TierId): ReplayStep[];
  /** Rules of play shown in the tournament hall. */
  tournamentRules(touchMove: boolean): Words[];
  /** Starting setups to choose from, or null when the game has only one. */
  setups: { title: Words; choices: SetupChoice[]; initial: string } | null;
  /** The setup a competition is played with. */
  tournamentSetup(tier: TierId): string | undefined;
  /** Which of the optional settings make sense here. */
  settings: {
    era: boolean;
    fightStyle: boolean;
    touchMove: boolean;
    /** Rank badges over the pieces. */
    badges: boolean;
    /** Whether two players at one screen start with the board turning to the side on move. */
    rotate: boolean;
    faces: { title: Words; choices: { id: string; label: Words; sample: string }[]; initial: string } | null;
  };
  /** Controls of this game's own, laid over the board while it is being played. */
  HudExtras: FC<{ snapshot: GameSnapshot; online: boolean; onAction: (action: string) => void }> | null;
}

/** How a side's pieces and moves are written (`@game/pieces`). */
export interface NotationParts {
  /** Figurine drawn before the move, if it has one. */
  glyph: string | null;
  /** What takes the figurine's place when moves are shown as letters. */
  letter: string;
  body: string;
  suffix: string;
  suffixKind: "check" | "mate" | null;
  /** Figurine after the move (a promotion). */
  tail: string | null;
}

export type SplitMove = (move: LedgerMove) => NotationParts;
export type ResultToken = (result: GameResult) => string;
export type CrestColours = Record<Faction, { field: string; charge: string }>;
