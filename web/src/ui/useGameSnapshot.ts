import { useSyncExternalStore } from "react";

import type { ControllerLike } from "../kit/contract";
import type { GameSnapshot } from "../core/types";

/** Subscribes React to the chess core without duplicating any state. */
export function useGameSnapshot(controller: ControllerLike): GameSnapshot {
  return useSyncExternalStore(
    (listener) => controller.on("state", listener),
    () => controller.getSnapshot(),
    () => controller.getSnapshot(),
  );
}
