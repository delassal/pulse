// Public entry point for the macro data layer: assembles market indicators
// and regional inflation/policy-rate context into a single payload.
// Partial upstream failures are tolerated and signalled via `sources: [..., "partial"]`.

import type { MacroData } from "@/types";
import { REGION_SERIES_CONFIGS } from "@/lib/macro/constants";
import { fetchBisInflation, fetchBisPolicyRates } from "@/lib/macro/bis";
import { describeError } from "@/lib/macro/http";
import { fetchRegionContext } from "@/lib/macro/regions";
import { compactMarketHistory } from "@/lib/macro/series";
import { fetchEurUsd, fetchGold, fetchOil, fetchVix } from "@/lib/macro/yahoo";

function fulfilledValues<T>(results: PromiseSettledResult<T>[]): T[] {
  return results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
}

function hasAnyFailure<T>(results: PromiseSettledResult<T>[]) {
  return results.some((result) => result.status === "rejected");
}

/** Failed sources are only missing from the payload, so leave the reason in the logs. */
function logFailures<T>(ids: string[], results: PromiseSettledResult<T>[]) {
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.warn(`macro: ${ids[index]} failed: ${describeError(result.reason)}`);
    }
  });
}

function withFirstFailureReason<T>(message: string, results: PromiseSettledResult<T>[]) {
  const rejected = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  const reason = rejected?.reason instanceof Error ? rejected.reason.message : undefined;
  return reason ? `${message}: ${reason}` : message;
}

export async function getMacroData(): Promise<MacroData> {
  const bis = { inflation: fetchBisInflation(), policyRates: fetchBisPolicyRates() };
  const [marketsTodayResults, regionResults] = await Promise.all([
    Promise.allSettled([fetchVix(), fetchEurUsd(), fetchOil(), fetchGold()]),
    Promise.allSettled(REGION_SERIES_CONFIGS.map((config) => fetchRegionContext(config, bis))),
  ]);

  logFailures(["vix", "eur_usd", "oil_wti", "gold"], marketsTodayResults);
  logFailures(REGION_SERIES_CONFIGS.map((config) => config.id), regionResults);

  const marketsToday = fulfilledValues(marketsTodayResults).map(compactMarketHistory);
  if (marketsToday.length === 0) {
    throw new Error(
      withFirstFailureReason("Failed to fetch market indicators", marketsTodayResults),
    );
  }

  const regions = fulfilledValues(regionResults);
  if (regions.length === 0) {
    throw new Error(
      withFirstFailureReason("Failed to fetch regional macro context", regionResults),
    );
  }

  const hadFailures = hasAnyFailure(marketsTodayResults) || hasAnyFailure(regionResults);

  const sources = new Set<string>(["Yahoo"]);
  const regionLabels = regions.flatMap((region) => [region.inflation.label, region.policyRate.label]);
  for (const source of ["BIS", "BLS", "CBR"]) {
    if (regionLabels.some((label) => label.includes(source))) sources.add(source);
  }

  if (hadFailures) {
    sources.add("partial");
  }

  return {
    marketsToday,
    regions,
    updatedAt: new Date().toISOString(),
    sources: Array.from(sources),
  };
}
