"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Line, LineChart, Tooltip, YAxis } from "recharts";
import type { FlightMapPlace } from "@/components/flights/FlightMap";
import { useTravelAdvisories } from "@/components/travel/useTravelAdvisories";
import { useChartSize } from "@/components/ui/useChartSize";
import {
  FLIGHT_STAYS,
  cheapestAccepted,
  hasDeparted,
  isWeekendTrip,
  stayFor,
  stayNights,
  travelTimeLimit,
  usualPrice,
  withinTravelTime,
  type FareMatch,
  type FlightTrip,
} from "@/lib/flight-utils";
import type {
  ApiError,
  FlightData,
  FlightDestination,
  FlightFare,
  FlightHistory,
  FlightRegion,
  FlightStay,
  TravelAdvisory,
} from "@/types";

// The world geometry is only needed once someone opens the map.
const FlightMap = dynamic(
  () => import("@/components/flights/FlightMap").then((module) => module.FlightMap),
  {
    ssr: false,
    loading: () => <p className="theme-muted p-4 text-sm">Loading map…</p>,
  },
);

type View = "list" | "map";
type SortKey = "price" | "deal" | "name";
type PresetId = "deals" | "weekend" | "week" | "far" | "all";
type RegionFilter = FlightRegion | "All" | "Outside Europe";

const REGIONS: RegionFilter[] = [
  "All",
  "Europe",
  "Outside Europe",
  "Asia",
  "Middle East",
  "Africa",
  "Americas",
  "Oceania",
];
const PAGE_SIZE = 40;
const MAX_PRICES = [100, 150, 200, 300, 500, 750, 1000];

/** Share below the usual price from which a fare counts as a good deal. */
const DEAL_DISCOUNT = 0.15;

interface Filters {
  /** "deals" and "weekend" narrow the fares themselves; the others only set the filters below. */
  preset: PresetId;
  trip: FlightTrip;
  /** Departure month (YYYY-MM), or null for the whole window. */
  month: string | null;
  /** Length of stay, round trips only. */
  stay: FlightStay | null;
  region: RegionFilter;
  /** Include connections that take far longer than necessary. */
  slow: boolean;
}

const DEFAULT_FILTERS: Filters = {
  preset: "all",
  trip: "roundTrip",
  month: null,
  stay: null,
  region: "All",
  slow: false,
};

const PRESETS: Array<{ id: PresetId; label: string; hint: string; filters: Partial<Filters> }> = [
  { id: "deals", label: "Good deals", hint: "15% or more below usual", filters: {} },
  { id: "weekend", label: "Weekend", hint: "Thu/Fri to Sun/Mon, nonstop", filters: {} },
  {
    id: "week",
    label: "One week",
    hint: "5 to 9 nights in Europe",
    filters: { stay: "week", region: "Europe" },
  },
  {
    id: "far",
    label: "Far away",
    hint: "10 to 16 nights, outside Europe",
    filters: { stay: "twoWeeks", region: "Outside Europe" },
  },
  { id: "all", label: "Everything", hint: "Any length, any region", filters: {} },
];

function presetFilters(id: PresetId): Filters {
  return { ...DEFAULT_FILTERS, ...PRESETS.find((preset) => preset.id === id)!.filters, preset: id };
}

async function fetchFlights(): Promise<FlightData> {
  const response = await fetch("/api/flights");
  const json = (await response.json()) as FlightData | ApiError;
  if (!response.ok || "error" in json) {
    throw new Error("error" in json ? json.error : `HTTP ${response.status}`);
  }
  return json;
}

const euro = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

function monthName(month: string, format: "short" | "long" | "narrow" = "short") {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-GB", {
    month: format,
    timeZone: "UTC",
  });
}

function monthLabel(month: string, format: "short" | "long" = "short") {
  const year = month.slice(0, 4);
  return format === "long"
    ? `${monthName(month, "long")} ${year}`
    : `${monthName(month)} ’${year.slice(2)}`;
}

function formatPrice(price: number) {
  return euro.format(price);
}

/** "2026-11-18T10:25:00+01:00" → "18 Nov", without converting time zones. */
function dayLabel(iso: string) {
  const [year, mon, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, day)).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function durationLabel(minutes: number | null) {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function flagEmoji(countryCode: string) {
  return countryCode
    .toUpperCase()
    .replace(/[A-Z]/g, (letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65));
}

function stopsLabel(stops: number) {
  if (stops === 0) return "nonstop";
  return stops === 1 ? "1 stop" : `${stops} stops`;
}

/** Stops of the whole trip: one label when both directions are alike, else "out / back". */
function tripStopsLabel(fare: FlightFare) {
  const out = stopsLabel(fare.transfers);
  if (!fare.returnAt || fare.returnTransfers === null) return out;
  if (fare.transfers === fare.returnTransfers) return out;
  if (fare.transfers > 0 && fare.returnTransfers > 0) {
    return `${fare.transfers} / ${fare.returnTransfers} stops`;
  }
  return `${out} / ${stopsLabel(fare.returnTransfers)}`;
}

function travelTimeLabel(fare: FlightFare) {
  const duration = durationLabel(fare.duration);
  if (!duration) return null;
  return fare.returnAt ? `${duration} total` : duration;
}

function datesLabel(fare: FlightFare) {
  return `${dayLabel(fare.departureAt)}${fare.returnAt ? ` → ${dayLabel(fare.returnAt)}` : ""}`;
}

function nightsLabel(fare: FlightFare) {
  const nights = stayNights(fare.departureAt, fare.returnAt);
  if (nights === null) return null;
  if (nights === 0) return "same day";
  return nights === 1 ? "1 night" : `${nights} nights`;
}

/** The same dates on other search sites, to cross-check the cached price before booking. */
function compareLinks(destination: FlightDestination, fare: FlightFare) {
  const depart = fare.departureAt.slice(0, 10);
  const back = fare.returnAt?.slice(0, 10);

  const trip = new URLSearchParams({
    dcity: "muc",
    acity: destination.code.toLowerCase(),
    ddate: depart,
    ...(back ? { rdate: back } : {}),
    triptype: back ? "rt" : "ow",
    class: "y",
    quantity: "1",
    locale: "en-XX",
    curr: "EUR",
  });

  const google = new URLSearchParams({
    q: `Flights from Munich to ${destination.name} on ${depart}${back ? ` through ${back}` : " one way"}`,
    curr: "EUR",
  });

  return [
    { label: "Trip.com", href: `https://www.trip.com/flights/showfarefirst?${trip}` },
    { label: "Google Flights", href: `https://www.google.com/travel/flights?${google}` },
  ];
}

interface Row {
  destination: FlightDestination;
  best: FareMatch;
  /** Cheapest fare per departure month that fits the filters. */
  byMonth: Map<string, FlightFare>;
  /** Median of the daily cheapest price; null while the history is too short. */
  usual: number | null;
  /** Share below the usual price, e.g. 0.33; 0 or less when not cheaper. */
  discount: number;
  history: number[];
}

function historyFor(history: FlightHistory | null, code: string, trip: FlightTrip) {
  const row = history?.series[code];
  if (!row) return [];
  const index = trip === "oneWay" ? 0 : 1;
  return row.map((point) => point[index]).filter((value): value is number => value !== null);
}

function inRegion(destination: FlightDestination, region: RegionFilter) {
  if (region === "All") return true;
  if (region === "Outside Europe") return destination.region !== "Europe";
  return destination.region === region;
}

function buildRows(data: FlightData, filters: Filters): Row[] {
  const { preset, trip, month, stay, region, slow } = filters;
  const rows: Row[] = [];

  for (const destination of Object.values(data.snapshot?.destinations ?? {})) {
    if (!inRegion(destination, region)) continue;

    const limit = slow ? Infinity : travelTimeLimit(destination, preset !== "all");
    const accept = (fare: FlightFare) => {
      if (hasDeparted(fare)) return false;
      if (!withinTravelTime(fare, limit)) return false;
      if (trip === "oneWay") return true;
      const nights = stayNights(fare.departureAt, fare.returnAt);
      if (!nights) return false; // Same-day returns are no trip.
      if (stay && stayFor(nights) !== stay) return false;
      return preset !== "weekend" || isWeekendTrip(fare);
    };

    const byMonth = new Map<string, FlightFare>();
    let best: FareMatch | null = null;
    for (const [key, fares] of Object.entries(destination.months)) {
      const fare = cheapestAccepted(fares, trip, accept);
      if (!fare) continue;
      byMonth.set(key, fare);
      if (month && key !== month) continue;
      if (!best || fare.price < best.fare.price) best = { fare, month: key };
    }
    if (!best) continue;

    const history = historyFor(data.history, destination.code, trip);
    const usual = usualPrice(history);
    const discount = usual ? 1 - best.fare.price / usual : 0;
    if (preset === "deals" && discount < DEAL_DISCOUNT) continue;

    rows.push({ destination, best, byMonth, usual, discount, history });
  }

  return rows;
}

function MonthStrip({
  byMonth,
  months,
  month: selectedMonth,
  bestMonth,
}: {
  byMonth: Row["byMonth"];
  months: string[];
  month: string | null;
  bestMonth: string;
}) {
  const prices = months.map((month) => byMonth.get(month)?.price ?? null);
  const known = prices.filter((price): price is number => price !== null);
  const min = Math.min(...known);
  const max = Math.max(...known);

  return (
    <div
      className="grid gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}
      aria-hidden
    >
      {months.map((month, index) => {
        const price = prices[index];
        const share = price === null || max === min ? 0 : (price - min) / (max - min);
        const isBest = month === bestMonth;
        const dimmed = selectedMonth !== null && selectedMonth !== month;
        return (
          <div
            key={month}
            title={`${monthLabel(month, "long")}: ${price === null ? "no fare" : euro.format(price)}`}
            className={`min-w-0 ${dimmed ? "opacity-35" : ""} ${
              // A hairline where the year turns.
              month.endsWith("-01") && index > 0 ? "border-l border-[color:var(--muted)] pl-[3px]" : ""
            }`}
          >
            <span
              className="block h-2.5 rounded-[3px]"
              style={{
                background:
                  price === null
                    ? "var(--sev-none)"
                    : `color-mix(in srgb, var(--sev-3) ${Math.round(share * 100)}%, var(--sev-1))`,
                boxShadow: isBest ? "0 0 0 1.5px var(--foreground)" : undefined,
              }}
            />
            <span
              className={`mt-1 block text-center text-[9px] leading-none ${
                isBest ? "theme-text font-bold" : "theme-subtle"
              }`}
            >
              <span className="sm:hidden">{monthName(month, "narrow")}</span>
              <span className="hidden sm:inline">{monthName(month)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FareCard({
  destination,
  month,
  fare,
  highlighted,
}: {
  destination: FlightDestination;
  month: string;
  fare: FlightFare;
  highlighted: boolean;
}) {
  return (
    <div
      // Outline, not ring: .theme-panel sets its own box-shadow, which a ring could not override.
      className={`theme-panel overflow-hidden rounded-xl ${
        highlighted ? "outline-2 -outline-offset-1 outline-[color:var(--accent)]" : ""
      }`}
    >
      <a
        href={fare.link}
        target="_blank"
        rel="noreferrer"
        className="block p-3 pb-2 transition-colors hover:bg-[color:var(--accent-soft)]"
      >
        <div className="flex items-baseline justify-between gap-2">
          <p className="theme-muted text-xs font-semibold uppercase tracking-wide">{monthLabel(month)}</p>
          <p className="text-base font-semibold">{euro.format(fare.price)}</p>
        </div>
        <p className="mt-1 text-sm">
          {datesLabel(fare)}
          {fare.returnAt ? <span className="theme-muted"> · {nightsLabel(fare)}</span> : null}
        </p>
        <p className="theme-subtle mt-0.5 text-xs">
          {[fare.airline, tripStopsLabel(fare), travelTimeLabel(fare)].filter(Boolean).join(" · ")}
        </p>
      </a>
      <p className="theme-subtle flex flex-wrap gap-x-2.5 gap-y-1 px-3 pb-2.5 text-[11px]">
        <span>Same dates on</span>
        {compareLinks(destination, fare).map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[color:var(--accent)] underline-offset-2 hover:underline"
          >
            {link.label}
          </a>
        ))}
      </p>
    </div>
  );
}

function PriceHistory({ values }: { values: number[] }) {
  const [chartRef, size] = useChartSize();

  if (values.length < 2) {
    return (
      <p className="theme-subtle text-xs">
        Price history builds up with every daily crawl.
      </p>
    );
  }
  const data = values.map((price, index) => ({ index, price }));
  return (
    <div ref={chartRef} className="h-16 w-full min-w-0">
      {size.width > 0 && size.height > 0 ? (
        <LineChart
          width={size.width}
          height={size.height}
          data={data}
          margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
        >
          <YAxis hide domain={["dataMin - 20", "dataMax + 20"]} />
          <Tooltip
            cursor={false}
            contentStyle={{
              background: "var(--tooltip-bg)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              fontSize: 12,
            }}
            labelFormatter={() => ""}
            formatter={(value) => [euro.format(Number(value)), "Cheapest"]}
          />
          <Line
            type="monotone"
            dataKey="price"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      ) : null}
    </div>
  );
}

function DestinationRow({
  row,
  advisory,
  months,
  filters,
  open,
  onToggle,
}: {
  row: Row;
  advisory: TravelAdvisory | undefined;
  months: string[];
  filters: Filters;
  open: boolean;
  onToggle: () => void;
}) {
  const { destination, best, byMonth, usual, discount } = row;
  const isDeal = usual !== null && discount >= DEAL_DISCOUNT;

  return (
    <li id={`flight-${destination.code}`} className="scroll-mt-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[color:var(--accent-soft)] sm:px-4"
      >
        <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_13rem_12rem] lg:items-center lg:gap-4">
          <div className="flex min-w-0 items-center gap-2">
            {destination.countryCode ? (
              <span className="flex-none text-sm leading-none" aria-hidden>
                {flagEmoji(destination.countryCode)}
              </span>
            ) : null}
            <p className="max-w-[85%] flex-none truncate font-semibold">{destination.name}</p>
            <span className="theme-subtle min-w-0 truncate text-xs">{destination.country}</span>
            {advisory ? <WarningBadge advisory={advisory} /> : null}
          </div>
          <p className="truncate text-sm">
            {datesLabel(best.fare)}
            {best.fare.returnAt ? <span className="theme-muted"> · {nightsLabel(best.fare)}</span> : null}
          </p>
          <p className="theme-subtle truncate text-xs">
            {[tripStopsLabel(best.fare), travelTimeLabel(best.fare)].filter(Boolean).join(" · ")}
          </p>
        </div>

        <div className="flex flex-none flex-col items-end tabular-nums lg:w-60 lg:flex-row-reverse lg:items-center lg:gap-2.5">
          <p className="font-semibold lg:min-w-16 lg:text-right">{euro.format(best.fare.price)}</p>
          {isDeal ? (
            <>
              <span className="rounded-full bg-[color:var(--accent-soft)] px-2 py-px text-[11px] font-semibold text-[color:var(--accent)]">
                −{Math.round(discount * 100)}%
              </span>
              <span className="theme-subtle text-xs">usually {euro.format(usual)}</span>
            </>
          ) : null}
        </div>

        <svg
          aria-hidden
          viewBox="0 0 12 12"
          className={`theme-subtle h-3 w-3 flex-none transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div className="px-3.5 pb-4 pt-1.5 sm:px-4">
          {advisory ? (
            <div className="mb-3">
              <AdvisoryNote advisory={advisory} />
            </div>
          ) : null}
          <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
            <div className="min-w-0">
              <p className="theme-muted mb-2 text-xs font-semibold uppercase tracking-wide">By departure month</p>
              <MonthStrip
                byMonth={byMonth}
                months={months}
                month={filters.month}
                bestMonth={best.month}
              />
            </div>
            <div className="min-w-0">
              <p className="theme-muted mb-1 text-xs font-semibold uppercase tracking-wide">
                Cheapest fare, daily
                <span className="theme-subtle font-medium normal-case tracking-normal">
                  {" "}
                  · any dates{usual ? `, usually ${euro.format(usual)}` : ""}
                </span>
              </p>
              <PriceHistory values={row.history} />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3">
            {months.map((month) => {
              const fare = byMonth.get(month);
              return fare ? (
                <FareCard
                  key={month}
                  destination={destination}
                  month={month}
                  fare={fare}
                  highlighted={month === best.month}
                />
              ) : null;
            })}
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Full warnings in red, warnings for parts of the country in the quieter amber. */
function WarningBadge({ advisory }: { advisory: TravelAdvisory }) {
  const full = advisory.severity === 4;
  const color = full ? "var(--danger)" : "var(--warning)";
  return (
    <span
      className="flex-none whitespace-nowrap rounded-full px-2 py-px text-[11px] font-semibold"
      style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      {full ? "Travel warning" : "Partial warning"}
    </span>
  );
}

function AdvisoryNote({ advisory }: { advisory: TravelAdvisory }) {
  const full = advisory.severity === 4;
  return (
    <p className="text-xs">
      <span className="font-semibold" style={{ color: full ? "var(--danger)" : "var(--warning)" }}>
        {full ? "Travel warning" : "Travel warning for parts of the country"}
      </span>{" "}
      <span className="theme-subtle">by the Auswärtiges Amt.</span>{" "}
      <Link
        href="/travel"
        className="font-semibold text-[color:var(--accent)] underline-offset-2 hover:underline"
      >
        Compare advisories
      </Link>
    </p>
  );
}

function PlacePopup({
  row,
  advisory,
  onClose,
  onShowMonths,
}: {
  row: Row;
  advisory: TravelAdvisory | undefined;
  onClose: () => void;
  onShowMonths: () => void;
}) {
  const { destination, best, usual, discount } = row;

  return (
    <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface-strong)] p-3 shadow-xl">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{destination.name}</p>
          <p className="theme-subtle truncate text-xs">{destination.country}</p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="theme-muted -mr-1 -mt-1 flex h-8 w-8 flex-none items-center justify-center rounded-lg text-lg leading-none hover:bg-[color:var(--accent-soft)]"
        >
          ×
        </button>
      </div>
      {advisory ? (
        <div className="mb-2">
          <AdvisoryNote advisory={advisory} />
        </div>
      ) : null}
      <FareCard destination={destination} month={best.month} fare={best.fare} highlighted={false} />
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="theme-subtle">
          {usual && discount >= DEAL_DISCOUNT
            ? `usually ${euro.format(usual)}, ${Math.round(discount * 100)}% less`
            : ""}
        </span>
        <button
          type="button"
          onClick={onShowMonths}
          className="flex-none py-1 font-semibold text-[color:var(--accent)] underline-offset-2 hover:underline"
        >
          All months →
        </button>
      </div>
    </div>
  );
}

export function FlightExplorer() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["flights"],
    queryFn: fetchFlights,
    refetchInterval: false,
    staleTime: 15 * 60_000,
  });

  const [filters, setFilters] = useState<Filters>(() => presetFilters("deals"));
  const [query, setQuery] = useState("");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey>("deal");
  const [hideWarnings, setHideWarnings] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [view, setView] = useState<View>("list");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const travel = useTravelAdvisories();
  // Germany's advisories by country, warnings only; null while unknown.
  const warnings = useMemo(() => {
    if (!travel.data?.sources.some((source) => source.id === "de" && source.ok)) return null;
    const map = new Map<string, TravelAdvisory>();
    for (const { iso2, advisories } of travel.data.countries) {
      if (advisories.de && advisories.de.severity >= 3) map.set(iso2, advisories.de);
    }
    return map;
  }, [travel.data]);
  const warningsFailed = !warnings && !travel.isLoading;

  const presetCounts = useMemo(
    () =>
      data
        ? new Map(PRESETS.map(({ id }) => [id, buildRows(data, presetFilters(id)).length]))
        : new Map<PresetId, number>(),
    [data],
  );

  const allRows = useMemo(() => (data ? buildRows(data, filters) : []), [data, filters]);

  // Everything but the price limit, so each limit can show how many destinations it leaves.
  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return allRows.filter(({ destination }) => {
      if (hideWarnings && warnings?.get(destination.countryCode)?.severity === 4) return false;
      if (!needle) return true;
      return [destination.name, destination.country, destination.code].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [allRows, query, hideWarnings, warnings]);

  const rows = useMemo(() => {
    const filtered = matching.filter((row) => maxPrice === null || row.best.fare.price <= maxPrice);

    return filtered.sort((a, b) => {
      if (sort === "name") return a.destination.name.localeCompare(b.destination.name);
      if (sort === "deal" && a.discount !== b.discount) return b.discount - a.discount;
      return a.best.fare.price - b.best.fare.price;
    });
  }, [matching, maxPrice, sort]);

  const places = useMemo<FlightMapPlace[]>(
    () =>
      rows.flatMap(({ destination, best }) =>
        destination.coordinates
          ? [
              {
                code: destination.code,
                name: destination.name,
                price: best.fare.price,
                coordinates: destination.coordinates,
                warning: warnings?.get(destination.countryCode)?.severity === 4,
              },
            ]
          : [],
      ),
    [rows, warnings],
  );
  const selectPlace = useCallback((code: string | null) => setSelectedCode(code), []);

  if (isLoading) {
    return (
      <div className="theme-surface flex h-48 items-center justify-center rounded-2xl">
        <p className="theme-muted text-sm">Loading fares from Munich…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="theme-surface rounded-2xl p-5">
        <p className="text-sm font-medium text-[color:var(--danger)]">Flight prices unavailable</p>
        <p className="theme-subtle mt-1 text-sm">{error instanceof Error ? error.message : "Unknown error"}</p>
      </div>
    );
  }

  if (!data.snapshot) {
    return (
      <div className="theme-surface rounded-2xl p-5">
        <p className="text-sm font-medium">No fares yet</p>
        <p className="theme-subtle mt-1 text-sm">{data.notice}</p>
      </div>
    );
  }

  const { snapshot } = data;
  const months = snapshot.months;
  const crawled = new Date(snapshot.crawledAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const { preset, trip, month, stay, region, slow } = filters;
  const selectedRow = rows.find((row) => row.destination.code === selectedCode);
  const stayRoutes = snapshot.stayRoutes;
  const trackedSince = data.history?.days[0] ? `${dayLabel(data.history.days[0])} ${data.history.days[0].slice(0, 4)}` : "the first crawl";
  const moreCount = [trip !== "roundTrip", region !== "All", stay !== null, slow, hideWarnings].filter(Boolean).length;
  const fieldClass =
    "theme-panel theme-text min-w-0 rounded-full px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] disabled:opacity-50";

  function update(change: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...change }));
    setVisible(PAGE_SIZE);
  }

  function choosePreset(id: PresetId) {
    // The month carries over: it answers "when", the preset answers "what kind of trip".
    setFilters((current) => ({ ...presetFilters(id), month: current.month }));
    setSort(id === "deals" ? "deal" : "price");
    setVisible(PAGE_SIZE);
  }

  /** A filter that contradicts the chosen kind of trip turns it into a free search. */
  function changeTrip(value: FlightTrip) {
    const keepsPreset = value === "roundTrip" || preset === "deals";
    update({ trip: value, ...(value === "oneWay" ? { stay: null } : {}), ...(keepsPreset ? {} : { preset: "all" }) });
  }

  function changeStay(value: FlightStay | null) {
    update({ stay: value, ...(preset === "deals" ? {} : { preset: "all" }) });
  }

  function changeRegion(value: RegionFilter) {
    const setsRegion = preset === "week" || preset === "far";
    update({ region: value, ...(setsRegion ? { preset: "all" } : {}) });
  }

  /** From the map to the same destination in the list, opened. */
  function showInList(code: string) {
    const index = rows.findIndex((row) => row.destination.code === code);
    setVisible((count) => Math.max(count, index + 1));
    setOpenCode(code);
    setSelectedCode(null);
    setView("list");
    requestAnimationFrame(() =>
      document.getElementById(`flight-${code}`)?.scrollIntoView({ block: "start" }),
    );
  }

  function searchEverything() {
    setFilters(DEFAULT_FILTERS);
    setHideWarnings(false);
    setMaxPrice(null);
    setSort("price");
    setVisible(PAGE_SIZE);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {PRESETS.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            aria-pressed={preset === id}
            onClick={() => choosePreset(id)}
            className={`theme-panel rounded-2xl px-3.5 py-3 text-left transition-colors hover:bg-[color:var(--accent-soft)] ${
              id === "all" ? "col-span-2 lg:col-span-1" : ""
            } ${preset === id ? "outline-2 -outline-offset-1 outline-[color:var(--accent)]" : ""}`}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{label}</span>
              <span className="theme-subtle text-xs tabular-nums">{presetCounts.get(id)}</span>
            </span>
            <span className="theme-subtle mt-0.5 block text-xs">{hint}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <label className="col-span-2 block sm:w-56">
          <span className="sr-only">Find a destination</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Find a city or country"
            className={`${fieldClass} w-full px-4`}
          />
        </label>
        <select
          value={month ?? ""}
          onChange={(event) => update({ month: event.target.value || null })}
          className={fieldClass}
          aria-label="Departure month"
        >
          <option value="">Any month</option>
          {months.map((value) => (
            <option key={value} value={value}>
              {monthLabel(value, "long")}
            </option>
          ))}
        </select>
        <select
          value={maxPrice ?? ""}
          onChange={(event) => {
            setMaxPrice(event.target.value ? Number(event.target.value) : null);
            setVisible(PAGE_SIZE);
          }}
          className={fieldClass}
          aria-label="Maximum price"
        >
          <option value="">Any price</option>
          {MAX_PRICES.map((price) => (
            <option key={price} value={price}>
              Up to {euro.format(price)} ({matching.filter((row) => row.best.fare.price <= price).length})
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-expanded={showMore}
          aria-controls="more-filters"
          onClick={() => setShowMore((current) => !current)}
          className={`${fieldClass} col-span-2 px-4 font-semibold hover:bg-[color:var(--accent-soft)] sm:ml-auto`}
        >
          {showMore ? "Fewer filters" : "More filters"}
          {moreCount > 0 ? ` (${moreCount})` : ""}
        </button>
      </div>

      {showMore ? (
        <div id="more-filters" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <select
            value={trip}
            onChange={(event) => changeTrip(event.target.value as FlightTrip)}
            className={fieldClass}
            aria-label="Trip type"
          >
            <option value="roundTrip">Round trip</option>
            <option value="oneWay">One way</option>
          </select>
          <select
            value={region}
            onChange={(event) => changeRegion(event.target.value as RegionFilter)}
            className={fieldClass}
            aria-label="Region"
          >
            {REGIONS.map((option) => (
              <option key={option} value={option}>
                {option === "All" ? "Any region" : option}
              </option>
            ))}
          </select>
          <select
            value={stay ?? ""}
            onChange={(event) => changeStay((event.target.value || null) as FlightStay | null)}
            disabled={trip !== "roundTrip"}
            className={fieldClass}
            aria-label="Trip length"
          >
            <option value="">Any trip length</option>
            {FLIGHT_STAYS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className={fieldClass}
            aria-label="Sort"
          >
            <option value="price">Cheapest first</option>
            <option value="deal">Furthest below usual</option>
            <option value="name">A to Z</option>
          </select>
          <label className="col-span-2 flex items-center gap-2 px-1 py-1.5 text-sm">
            <input
              type="checkbox"
              checked={slow}
              onChange={(event) => update({ slow: event.target.checked })}
              className="h-4 w-4 accent-[color:var(--accent)]"
            />
            Show very slow connections
          </label>
          <label
            className={`col-span-2 flex items-center gap-2 px-1 py-1.5 text-sm ${warnings ? "" : "theme-subtle"}`}
          >
            <input
              type="checkbox"
              checked={hideWarnings}
              disabled={!warnings}
              onChange={(event) => {
                setHideWarnings(event.target.checked);
                setVisible(PAGE_SIZE);
              }}
              className="h-4 w-4 accent-[color:var(--accent)]"
            />
            Hide countries with a travel warning
          </label>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <p className="theme-subtle text-xs">
          {rows.length} {rows.length === 1 ? "destination" : "destinations"} ·{" "}
          {month ? monthLabel(month, "long") : `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`} ·
          updated {crawled}
        </p>
        <div className="theme-toggle inline-flex flex-none items-center rounded-full p-1" role="group" aria-label="View">
          {(
            [
              ["list", "List"],
              ["map", "Map"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={`theme-toggle-option rounded-full px-3.5 py-1 text-xs font-semibold tracking-wide ${
                view === value ? "theme-toggle-option-active" : ""
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {warningsFailed ? (
        <p className="text-xs text-[color:var(--danger)]">
          Travel warnings could not be loaded, so destinations are not marked right now.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="theme-surface rounded-2xl p-5">
          <p className="theme-muted text-sm">No destinations match these filters.</p>
          <button
            type="button"
            onClick={searchEverything}
            className="mt-2 text-sm font-semibold text-[color:var(--accent)] underline-offset-2 hover:underline"
          >
            {query.trim() ? `Search every destination for “${query.trim()}”` : "Show every destination"}
          </button>
        </div>
      ) : view === "map" ? (
        <section className="theme-surface rounded-2xl p-3 sm:p-4">
          <FlightMap
            places={places}
            formatPrice={formatPrice}
            selected={selectedCode}
            onSelect={selectPlace}
            popup={
              selectedRow ? (
                <PlacePopup
                  row={selectedRow}
                  advisory={warnings?.get(selectedRow.destination.countryCode)}
                  onClose={() => setSelectedCode(null)}
                  onShowMonths={() => showInList(selectedRow.destination.code)}
                />
              ) : null
            }
          />
        </section>
      ) : (
        <ul className="theme-surface divide-y divide-[color:var(--border)] overflow-hidden rounded-2xl">
          {rows.slice(0, visible).map((row) => (
            <DestinationRow
              key={row.destination.code}
              row={row}
              advisory={warnings?.get(row.destination.countryCode)}
              months={months}
              filters={filters}
              open={openCode === row.destination.code}
              onToggle={() =>
                setOpenCode((current) => (current === row.destination.code ? null : row.destination.code))
              }
            />
          ))}
        </ul>
      )}

      {view === "list" && rows.length > visible ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
            className="theme-toggle-option theme-panel rounded-full px-4 py-2 text-sm font-semibold"
          >
            Show {Math.min(PAGE_SIZE, rows.length - visible)} more
          </button>
        </div>
      ) : null}

      <p className="theme-subtle text-xs">
        Prices are the cheapest fares travellers found on Aviasales in the last days (Travelpayouts Data API),
        not live quotes: check the final price on the booking page, or compare the same dates on Trip.com and
        Google Flights from a fare card. The usual price is the median of a destination&apos;s cheapest fare
        per day since tracking began on {trackedSince}. Connections that take far longer than the fastest one
        are hidden; travel times count both directions.
        {stay && stayRoutes && stayRoutes.refreshed < stayRoutes.total
          ? ` Trip lengths were refreshed for ${stayRoutes.refreshed} of ${stayRoutes.total} route-months in the latest crawl, the rest follow over the next days.`
          : ""}
        {view === "list"
          ? " The bars of an opened destination are the departure months, coloured from its cheapest month (teal) to its most expensive (orange); grey means no fitting fare, the outlined bar is the cheapest month."
          : ""}
      </p>
    </div>
  );
}
