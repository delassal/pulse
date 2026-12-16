// Pure series math shared across the macro data sources: no fetching here.

import type { MacroIndicator } from "@/types";
import { DISPLAY_START_DATE, MACRO_HISTORY_POINTS } from "@/lib/macro/constants";

export interface SeriesPoint {
  date: string;
  value: number;
}

export function latestWithChange(points: SeriesPoint[]) {
  if (points.length < 2) {
    throw new Error("Insufficient series points");
  }

  const latest = points[points.length - 1];
  const previous = points[points.length - 2];

  return {
    latest: latest.value,
    change: latest.value - previous.value,
  };
}

export function toHistory(points: SeriesPoint[], maxPoints: number) {
  const seriesEndDate = new Date().toISOString().slice(0, 10);

  return points
    .filter(
      (point) => point.date >= DISPLAY_START_DATE && point.date <= seriesEndDate,
    )
    .slice(-maxPoints)
    .map((point) => ({
      date: point.date,
      value: point.value,
    }));
}

export function buildIndicator(
  id: string,
  label: string,
  unit: string,
  points: SeriesPoint[],
  maxHistoryPoints: number,
): MacroIndicator {
  const { latest, change } = latestWithChange(points);

  return {
    id,
    label,
    value: latest,
    change,
    unit,
    history: toHistory(points, maxHistoryPoints),
  };
}

const DAY_MS = 86_400_000;
/** History older than this (plus a few days of slack for the 1Y range) is thinned to weekly. */
const DAILY_WINDOW_DAYS = 370;

/**
 * Shrinks a daily market history for transport: daily points for the last year, the last
 * point of each week before that, values rounded to 4 decimals. The multi-year chart is a
 * few hundred pixels wide, so it loses nothing; the payload loses about two thirds.
 */
export function compactMarketHistory(indicator: MacroIndicator): MacroIndicator {
  const history = indicator.history;
  if (!history?.length) return indicator;

  const cutoff = Date.parse(history[history.length - 1].date) - DAILY_WINDOW_DAYS * DAY_MS;
  const compact: SeriesPoint[] = [];
  let lastWeek = -1;

  for (const point of history) {
    const time = Date.parse(point.date);
    const rounded = { date: point.date, value: Math.round(point.value * 1e4) / 1e4 };

    if (time >= cutoff) {
      compact.push(rounded);
      continue;
    }

    const week = Math.floor(time / (7 * DAY_MS));
    if (week === lastWeek) {
      compact[compact.length - 1] = rounded;
    } else {
      compact.push(rounded);
      lastWeek = week;
    }
  }

  return { ...indicator, history: compact };
}

/** Year-on-year change of a monthly series. Matched by date, since months can be missing. */
export function toYoySeries(points: SeriesPoint[]) {
  const valueByMonth = new Map(points.map((point) => [point.date.slice(0, 7), point.value]));

  return points.flatMap((point) => {
    const priorYear = valueByMonth.get(
      `${Number(point.date.slice(0, 4)) - 1}${point.date.slice(4, 7)}`,
    );
    if (!priorYear) return [];
    return [{ date: point.date, value: ((point.value - priorYear) / priorYear) * 100 }];
  });
}

export function mergeRegionHistory(
  inflationHistory: NonNullable<MacroIndicator["history"]>,
  policyHistory: NonNullable<MacroIndicator["history"]>,
) {
  const inflationByMonth = new Map(
    inflationHistory.map((point) => [point.date.slice(0, 7), point.value]),
  );
  const policyByMonth = new Map(
    policyHistory.map((point) => [point.date.slice(0, 7), point.value]),
  );

  const seriesEndDate = new Date().toISOString().slice(0, 10);
  const start = new Date(`${DISPLAY_START_DATE}T00:00:00Z`);
  const end = new Date(`${seriesEndDate}T00:00:00Z`);

  let lastInflation: number | undefined;
  let lastPolicyRate: number | undefined;
  const merged: Array<{ date: string; inflation: number; policyRate: number }> = [];

  const cursor = new Date(start);

  while (cursor <= end) {
    const monthKey = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
    const inflation = inflationByMonth.get(monthKey);
    const policyRate = policyByMonth.get(monthKey);

    if (inflation !== undefined) {
      lastInflation = inflation;
    }

    if (policyRate !== undefined) {
      lastPolicyRate = policyRate;
    }

    if (lastInflation !== undefined && lastPolicyRate !== undefined) {
      merged.push({
        date: `${monthKey}-01`,
        inflation: lastInflation,
        policyRate: lastPolicyRate,
      });
    }

    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return merged.slice(-MACRO_HISTORY_POINTS);
}
