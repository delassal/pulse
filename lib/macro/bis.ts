// Consumer prices and central bank policy rates from the BIS (Bank for International
// Settlements) statistics API. One request per dataset covers every region.

import { csvToObjects, toNumber } from "@/lib/utils";
import {
  BIS_CPI_URL,
  BIS_POLICY_RATE_URL,
  FETCH_START_DATE,
  REGION_SERIES_CONFIGS,
} from "@/lib/macro/constants";
import { fetchSource } from "@/lib/macro/http";
import type { SeriesPoint } from "@/lib/macro/series";

/** Points per BIS area code, oldest first. */
export type BisSeries = Map<string, SeriesPoint[]>;

const AREAS = REGION_SERIES_CONFIGS.map((config) => config.bisArea).join("+");

async function fetchBisSeries(url: string): Promise<BisSeries> {
  const response = await fetchSource(url);

  if (!response.ok) {
    throw new Error(`Failed to fetch BIS series (HTTP ${response.status})`);
  }

  const series: BisSeries = new Map();

  for (const row of csvToObjects(await response.text())) {
    const value = toNumber(row.OBS_VALUE);
    if (!row.REF_AREA || !row.TIME_PERIOD || value === null) continue;

    // Monthly series come as YYYY-MM.
    const date = row.TIME_PERIOD.length === 7 ? `${row.TIME_PERIOD}-01` : row.TIME_PERIOD;
    const points = series.get(row.REF_AREA);
    if (points) points.push({ date, value });
    else series.set(row.REF_AREA, [{ date, value }]);
  }

  for (const points of series.values()) {
    points.sort((a, b) => a.date.localeCompare(b.date));
  }

  return series;
}

/** Year-on-year consumer price inflation in percent, monthly. */
export function fetchBisInflation(): Promise<BisSeries> {
  const start = FETCH_START_DATE.slice(0, 7);
  return fetchBisSeries(
    `${BIS_CPI_URL}/M.${AREAS}.771?format=csv&detail=dataonly&startPeriod=${start}`,
  );
}

/** Central bank policy rates in percent, daily. */
export function fetchBisPolicyRates(): Promise<BisSeries> {
  return fetchBisSeries(
    `${BIS_POLICY_RATE_URL}/D.${AREAS}?format=csv&detail=dataonly&startPeriod=${FETCH_START_DATE}`,
  );
}

export function pointsFor(series: BisSeries, area: string): SeriesPoint[] {
  const points = series.get(area);
  if (!points) throw new Error(`BIS returned no data for ${area}`);
  return points;
}
