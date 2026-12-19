import {
  isBlobStoreConfigured,
  readJsonVersioned,
  writeJsonIfUnchanged,
} from "@/lib/blob-store";
import { GAME_IDS, type BestScores, type GameId } from "@/types";

/**
 * Best score per game, shared by all browsers and devices (see lib/blob-store.ts).
 *
 * games/best-scores.json       production
 * games/best-scores-dev.json   local development and preview deployments, so that tests
 *                              never touch the real scores
 */

const SCORES_PATH =
  process.env.VERCEL_ENV === "production" ? "games/best-scores.json" : "games/best-scores-dev.json";
const MAX_ATTEMPTS = 4;

export const isScoreStoreConfigured = isBlobStoreConfigured;

export function isGameId(value: unknown): value is GameId {
  return GAME_IDS.includes(value as GameId);
}

export function isValidScore(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/** Only known games with valid scores, whatever the stored file contains. */
function clean(data: unknown): BestScores {
  const scores: BestScores = {};
  if (!data || typeof data !== "object") return scores;
  for (const game of GAME_IDS) {
    const score = (data as Record<string, unknown>)[game];
    if (isValidScore(score)) scores[game] = score;
  }
  return scores;
}

export async function readBestScores(): Promise<BestScores> {
  const stored = await readJsonVersioned<unknown>(SCORES_PATH);
  return clean(stored?.data);
}

/**
 * Keeps the score if it beats the stored one and returns all best scores. A write that
 * collides with another one is retried on the newer file, so no score gets lost.
 */
export async function submitBestScore(game: GameId, score: number): Promise<BestScores> {
  for (let attempt = 1; ; attempt++) {
    const stored = await readJsonVersioned<unknown>(SCORES_PATH);
    const scores = clean(stored?.data);
    if (score <= (scores[game] ?? 0)) return scores;

    const updated = { ...scores, [game]: score };
    try {
      await writeJsonIfUnchanged(SCORES_PATH, updated, stored?.etag ?? null);
      return updated;
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}
