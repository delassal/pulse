import { useSyncExternalStore } from "react";
import type { GameId } from "@/components/games/types";

const storageKey = (game: GameId) => `pulse-${game}-best`;

export function readBestScore(game: GameId) {
  try {
    return Number(window.localStorage.getItem(storageKey(game))) || 0;
  } catch {
    return 0;
  }
}

/** Keeps the score if it beats the stored one. */
export function saveBestScore(game: GameId, score: number) {
  if (score <= readBestScore(game)) return;
  try {
    window.localStorage.setItem(storageKey(game), String(score));
  } catch {
    // Without storage access the best score only lasts until the page is left.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function useBestScore(game: GameId) {
  return useSyncExternalStore(
    subscribe,
    () => readBestScore(game),
    () => 0,
  );
}
