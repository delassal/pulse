// Daily market series (VIX, EUR/USD, oil, gold) from the Yahoo Finance chart API.

import type { MacroIndicator } from "@/types";
import { toNumber } from "@/lib/utils";
import {
  FETCH_START_DATE,
  MARKET_HISTORY_POINTS,
  YAHOO_EURUSD_SYMBOL,
  YAHOO_GOLD_SYMBOL,
  YAHOO_OIL_SYMBOL,
  YAHOO_VIX_SYMBOL,
} from "@/lib/macro/constants";
import { fetchSource } from "@/lib/macro/http";
import { buildIndicator, type SeriesPoint } from "@/lib/macro/series";

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: { exchangeTimezoneName?: string };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchYahooDailyCloses(symbol: string): Promise<SeriesPoint[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=10y`;
  const response = await fetchSource(url, {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Yahoo series ${symbol} (HTTP ${response.status})`);
  }

  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];

  // Bars start at midnight at the exchange, which for EUR/USD (London) is the day before in UTC
  // during summer time.
  const dateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: result?.meta?.exchangeTimezoneName ?? "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return timestamps
    .map((timestamp, index) => {
      const value = toNumber(closes[index]);

      if (value === null) {
        return null;
      }

      return {
        date: dateFormat.format(new Date(timestamp * 1000)),
        value,
      };
    })
    .filter((point): point is SeriesPoint => point !== null && point.date >= FETCH_START_DATE);
}

async function fetchMarket(id: string, label: string, unit: string, symbol: string) {
  const points = await fetchYahooDailyCloses(symbol);
  return buildIndicator(id, label, unit, points, MARKET_HISTORY_POINTS);
}

export function fetchVix(): Promise<MacroIndicator> {
  return fetchMarket("vix", "Volatility (VIX)", "idx", YAHOO_VIX_SYMBOL);
}

export function fetchEurUsd(): Promise<MacroIndicator> {
  return fetchMarket("eur_usd", "EUR/USD", "rate", YAHOO_EURUSD_SYMBOL);
}

export function fetchOil(): Promise<MacroIndicator> {
  return fetchMarket("oil_wti", "Oil (WTI)", "$", YAHOO_OIL_SYMBOL);
}

export function fetchGold(): Promise<MacroIndicator> {
  return fetchMarket("gold", "Gold", "$", YAHOO_GOLD_SYMBOL);
}
