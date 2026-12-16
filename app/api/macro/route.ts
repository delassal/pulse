import { NextResponse } from "next/server";
import { getMacroData } from "@/lib/macro";
import type { ApiError, MacroData } from "@/types";

// Cache store: Map<key, { data, timestamp }>
const cacheStore = new Map<string, { data: MacroData; timestamp: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
// With a source missing, retry soon instead of showing the gap for the full TTL.
const PARTIAL_CACHE_TTL_MS = 60 * 1000; // 1 minute

function ttlFor(data: MacroData): number {
  return data.sources.includes("partial") ? PARTIAL_CACHE_TTL_MS : CACHE_TTL_MS;
}

function respond(data: MacroData) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": `public, max-age=${ttlFor(data) / 1000}` },
  });
}

function getCachedData(key: string): MacroData | null {
  const cached = cacheStore.get(key);
  if (!cached) return null;

  const age = Date.now() - cached.timestamp;
  if (age > ttlFor(cached.data)) {
    cacheStore.delete(key);
    return null;
  }

  return cached.data;
}

function setCachedData(key: string, data: MacroData): void {
  cacheStore.set(key, { data, timestamp: Date.now() });
}

export async function GET() {
  try {
    const cacheKey = "macro";
    
    const cached = getCachedData(cacheKey);
    if (cached) {
      return respond(cached);
    }

    const data = await getMacroData();
    setCachedData(cacheKey, data);
    return respond(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected macro fetch error";

    return NextResponse.json<ApiError>({ error: message }, { status: 500 });
  }
}
