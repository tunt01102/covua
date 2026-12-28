import { useCallback, useEffect, useRef, useState } from "react";
import { summariseMatch } from "../core/matchSummary";
import { getActiveProfile, saveProfile } from "../core/profileStore";
import { recordMatch, type Reward } from "../core/progress";
import type { GameSnapshot } from "../core/types";

interface Tracking {
  id: string;
  undoCount: number;
  thinkSeconds: number;
  /** When the player's current thinking spell began, or null while not thinking. */
  thinkingSince: number | null;
  rewarded: boolean;
}

/**
 * Ranked play: follows a game against the computer from start to finish and,
 * when it ends, turns it into points and badges for the active player.
 *
 * Only games begun through `begin()` are followed, so staged review positions,
 * lessons, two-player and LAN games can never be rewarded. Thinking time runs
 * only while it is the player's turn and the board is at rest - capture
 * cutscenes and the computer's thinking are not the player's time.
 */
export function useRanked(snapshot: GameSnapshot): {
  begin: () => void;
  cancel: () => void;
  noteUndo: () => void;
  reward: Reward | null;
} {
  const tracking = useRef<Tracking | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);

  const begin = useCallback(() => {
    tracking.current = {
      id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      undoCount: 0,
      thinkSeconds: 0,
      thinkingSince: null,
      rewarded: false,
    };
    setReward(null);
  }, []);

  const cancel = useCallback(() => {
    tracking.current = null;
    setReward(null);
  }, []);

  const noteUndo = useCallback(() => {
    if (tracking.current) tracking.current.undoCount += 1;
  }, []);

  useEffect(() => {
    const current = tracking.current;
    if (!current || snapshot.mode !== "ai") return;
    const now = performance.now();
    const thinking = snapshot.status === "playing" && snapshot.turn === snapshot.playerColor && !snapshot.busy && !snapshot.thinking;
    if (thinking && current.thinkingSince === null) current.thinkingSince = now;
    if (!thinking && current.thinkingSince !== null) {
      current.thinkSeconds += (now - current.thinkingSince) / 1000;
      current.thinkingSince = null;
    }
    // Wait for the last move to finish playing before handing out the reward.
    if (snapshot.status !== "over" || snapshot.busy || current.rewarded) return;
    const summary = summariseMatch(snapshot, current);
    if (!summary) return;
    current.rewarded = true;
    const result = recordMatch(getActiveProfile(), summary);
    if (result.counted) saveProfile(result.profile);
    setReward(result);
  }, [snapshot]);

  return { begin, cancel, noteUndo, reward };
}
