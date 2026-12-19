import { useEffect, useSyncExternalStore } from "react";
import { fetchJson } from "@/components/ui/fetchJson";
import { GAME_IDS, type BestScores, type GameId } from "@/types";

/**
 * Best scores live on the server (/api/games/scores), so every browser sees the same ones.
 * localStorage (`pulse-<game>-best`) keeps a copy: it shows the score at once, and a score
 * that could not be sent, for example offline, goes up with the next sync.
 */

const API = "/api/games/scores";
const storageKey = (game: GameId) => `pulse-${game}-best`;
const listeners = new Set<() => void>();

export function readBestScore(game: GameId) {
  try {
    return Number(window.localStorage.getItem(storageKey(game))) || 0;
  } catch {
    return 0;
  }
}

function writeLocal(game: GameId, score: number) {
  try {
    window.localStorage.setItem(storageKey(game), String(score));
  } catch {
    // Without storage access the server still keeps the score.
  }
}

/** Takes over every server score higher than the local one. */
function mergeServerScores(scores: BestScores) {
  let changed = false;
  for (const game of GAME_IDS) {
    const score = scores[game] ?? 0;
    if (score > readBestScore(game)) {
      writeLocal(game, score);
      changed = true;
    }
  }
  if (changed) listeners.forEach((listener) => listener());
}

function upload(game: GameId, score: number) {
  return fetchJson<BestScores>(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game, score }),
    keepalive: true, // still arrives when the page is being closed
  })
    .then(mergeServerScores)
    .catch(() => {
      // Kept locally; the next sync sends it again.
    });
}

let syncing: Promise<void> | null = null;

/** Fetches the server's scores and sends up local ones the server doesn't have yet. */
export function syncBestScores() {
  syncing ??= (async () => {
    try {
      const server = await fetchJson<BestScores>(API, { cache: "no-store" });
      mergeServerScores(server);
      await Promise.all(
        GAME_IDS.filter((game) => readBestScore(game) > (server[game] ?? 0)).map((game) =>
          upload(game, readBestScore(game)),
        ),
      );
    } catch {
      // Offline or no store: the local scores stay and are sent with the next sync.
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

/** Keeps the score if it beats the stored one, here and on the server. */
export function saveBestScore(game: GameId, score: number) {
  if (score <= readBestScore(game)) return;
  writeLocal(game, score);
  listeners.forEach((listener) => listener());
  void upload(game, score);
}

/** Called when a best score changes, in this tab, another tab or on the server. */
export function subscribeBestScores(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useBestScore(game: GameId) {
  useEffect(() => {
    void syncBestScores();
  }, []);
  return useSyncExternalStore(
    subscribeBestScores,
    () => readBestScore(game),
    () => 0,
  );
}
