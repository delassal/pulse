import { NextResponse } from "next/server";
import {
  isGameId,
  isScoreStoreConfigured,
  isValidScore,
  readBestScores,
  submitBestScore,
} from "@/lib/game-scores";
import type { ApiError, BestScores } from "@/types";

// No cache: a score saved in one browser must show up in the next one right away.
const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(error: unknown, status = 500) {
  const message = error instanceof Error ? error.message : String(error);
  return NextResponse.json<ApiError>({ error: message }, { status, headers: NO_STORE });
}

export async function GET() {
  try {
    if (!isScoreStoreConfigured()) return errorResponse("Score storage is not configured");
    return NextResponse.json<BestScores>(await readBestScores(), { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!isScoreStoreConfigured()) return errorResponse("Score storage is not configured");
    const body = (await request.json().catch(() => null)) as { game?: unknown; score?: unknown } | null;
    if (!isGameId(body?.game) || !isValidScore(body?.score)) {
      return errorResponse("Expected { game, score } with a known game and a whole score", 400);
    }
    return NextResponse.json<BestScores>(await submitBestScore(body.game, body.score), {
      headers: NO_STORE,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
