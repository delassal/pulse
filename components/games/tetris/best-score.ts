import { useSyncExternalStore } from "react";

const STORAGE_KEY = "pulse-tetris-best";

export function readBestScore() {
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Keeps the score if it beats the stored one. */
export function saveBestScore(score: number) {
  if (score <= readBestScore()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(score));
  } catch {
    // Without storage access the best score only lasts until the page is left.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function useBestScore() {
  return useSyncExternalStore(subscribe, readBestScore, () => 0);
}
