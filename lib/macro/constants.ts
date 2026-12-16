// Source URLs and shared constants for the macro data layer.
// FRED is deliberately not used: it never answers requests from Vercel.

import type { MacroRegionContext } from "@/types";

export const BLS_US_CPI_URL = "https://api.bls.gov/publicAPI/v2/timeseries/data/";
export const BIS_CPI_URL = "https://stats.bis.org/api/v1/data/WS_LONG_CPI";
export const BIS_POLICY_RATE_URL = "https://stats.bis.org/api/v1/data/WS_CBPOL";
export const CBR_KEY_RATE_URL =
  "https://www.cbr.ru/hd_base/KeyRate/?UniDbQuery.Posted=True";
export const CBR_INFLATION_URL =
  "https://www.cbr.ru/hd_base/infl/?UniDbQuery.Posted=True";

export const YAHOO_VIX_SYMBOL = "^VIX";
export const YAHOO_EURUSD_SYMBOL = "EURUSD=X";
// Front-month futures.
export const YAHOO_OIL_SYMBOL = "CL=F";
export const YAHOO_GOLD_SYMBOL = "GC=F";

export const FETCH_START_DATE = "2019-01-01";
export const DISPLAY_START_DATE = "2020-01-01";
// Daily market series: ~5 years of trading days, enough for the widget's longest (5Y) range.
export const MARKET_HISTORY_POINTS = 1320;
export const MACRO_HISTORY_POINTS = 3000;

export interface RegionSeriesConfig {
  id: MacroRegionContext["id"];
  label: string;
  /** Area code in the BIS datasets (XM = euro area). */
  bisArea: string;
}

export const REGION_SERIES_CONFIGS: RegionSeriesConfig[] = [
  { id: "eu", label: "EU", bisArea: "XM" },
  { id: "uk", label: "UK", bisArea: "GB" },
  { id: "us", label: "US", bisArea: "US" },
  { id: "russia", label: "Russia", bisArea: "RU" },
  { id: "china", label: "China", bisArea: "CN" },
];
