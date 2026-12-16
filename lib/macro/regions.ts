// Per-region inflation + policy-rate orchestration. BIS covers every region; the US (BLS) and
// Russia (CBR) use their fresher national source first and fall back to BIS.

import type { MacroIndicator, MacroRegionContext } from "@/types";
import {
  MACRO_HISTORY_POINTS,
  type RegionSeriesConfig,
} from "@/lib/macro/constants";
import { type BisSeries, pointsFor } from "@/lib/macro/bis";
import { fetchUsInflation } from "@/lib/macro/bls";
import { fetchRussiaInflation, fetchRussiaPolicyRate } from "@/lib/macro/cbr";
import { buildIndicator, mergeRegionHistory } from "@/lib/macro/series";

/** The BIS requests, shared by all regions. */
export interface BisSources {
  inflation: Promise<BisSeries>;
  policyRates: Promise<BisSeries>;
}

async function withFallback<T>(primary: () => Promise<T>, fallback: () => Promise<T>) {
  try {
    return await primary();
  } catch {
    return fallback();
  }
}

function fetchRegionalInflation(
  config: RegionSeriesConfig,
  bis: BisSources,
): Promise<MacroIndicator> {
  const fromBis = async () =>
    buildIndicator(
      `inflation_${config.id}`,
      "Inflation (BIS)",
      "%",
      pointsFor(await bis.inflation, config.bisArea),
      MACRO_HISTORY_POINTS,
    );

  if (config.id === "us") return withFallback(fetchUsInflation, fromBis);
  if (config.id === "russia") return withFallback(fetchRussiaInflation, fromBis);
  return fromBis();
}

function fetchRegionalPolicyRate(
  config: RegionSeriesConfig,
  bis: BisSources,
): Promise<MacroIndicator> {
  const fromBis = async () =>
    buildIndicator(
      `policy_rate_${config.id}`,
      "Policy rate (BIS)",
      "%",
      pointsFor(await bis.policyRates, config.bisArea),
      MACRO_HISTORY_POINTS,
    );

  return config.id === "russia" ? withFallback(fetchRussiaPolicyRate, fromBis) : fromBis();
}

export async function fetchRegionContext(
  config: RegionSeriesConfig,
  bis: BisSources,
): Promise<MacroRegionContext> {
  const [inflation, policyRate] = await Promise.all([
    fetchRegionalInflation(config, bis),
    fetchRegionalPolicyRate(config, bis),
  ]);

  if (!inflation.history || !policyRate.history) {
    throw new Error(`Missing regional history for ${config.label}`);
  }

  // The chart uses the merged monthly history. Of the raw series (thousands of daily
  // points for the policy rates) the client only reads the latest date, for the
  // freshness note, so only that point is sent.
  return {
    id: config.id,
    label: config.label,
    inflation: { ...inflation, history: inflation.history.slice(-1) },
    policyRate: { ...policyRate, history: policyRate.history.slice(-1) },
    history: mergeRegionHistory(inflation.history, policyRate.history),
  };
}
