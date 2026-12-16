import type {
  FlightDestination,
  FlightFare,
  FlightMonthFares,
  FlightRegion,
  FlightSnapshot,
  FlightStay,
  FlightSummaryFare,
} from "@/types";

/** Client-safe helpers shared by the crawler and the /flights page. */

export type FlightTrip = "oneWay" | "roundTrip";

export const FLIGHT_STAYS: Array<{ id: FlightStay; label: string; maxNights: number }> = [
  { id: "short", label: "Up to 4 nights", maxNights: 4 },
  { id: "week", label: "5 to 9 nights", maxNights: 9 },
  { id: "twoWeeks", label: "10 to 16 nights", maxNights: 16 },
  { id: "long", label: "17 nights or more", maxNights: Infinity },
];

function utcDay(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Nights between the departure and the return date as printed on the ticket (local dates). */
export function stayNights(departureAt: string, returnAt: string | null | undefined): number | null {
  if (!returnAt) return null;
  const nights = Math.round((utcDay(returnAt) - utcDay(departureAt)) / 86_400_000);
  return Number.isFinite(nights) && nights >= 0 ? nights : null;
}

export function stayFor(nights: number): FlightStay {
  return FLIGHT_STAYS.find((stay) => nights <= stay.maxNights)!.id;
}

/** Every cached fare of one destination-month for a trip type. */
export function fareCandidates(fares: FlightMonthFares | undefined, trip: FlightTrip): FlightFare[] {
  if (!fares) return [];
  const all =
    trip === "oneWay"
      ? [fares.oneWay]
      : [fares.roundTrip, fares.weekend, ...Object.values(fares.stays ?? {})];
  return all.filter((fare): fare is FlightFare => fare !== undefined);
}

/** Cheapest fare of a destination-month that passes `accept`. */
export function cheapestAccepted(
  fares: FlightMonthFares | undefined,
  trip: FlightTrip,
  accept: (fare: FlightFare) => boolean,
): FlightFare | undefined {
  let best: FlightFare | undefined;
  for (const fare of fareCandidates(fares, trip)) {
    if ((!best || fare.price < best.price) && accept(fare)) best = fare;
  }
  return best;
}

/** Fares carried over from an earlier crawl can lie in the past by now. */
export function hasDeparted(fare: FlightFare, now = new Date()): boolean {
  return fare.departureAt.slice(0, 10) < now.toISOString().slice(0, 10);
}

/** Nonstop both ways, out on a Thursday or Friday and back on the Sunday or Monday after. */
export function isWeekendTrip(fare: FlightFare): boolean {
  const nights = stayNights(fare.departureAt, fare.returnAt);
  if (nights === null || nights < 2 || nights > 4) return false;
  if (fare.transfers > 0 || (fare.returnTransfers ?? 0) > 0) return false;
  const out = new Date(utcDay(fare.departureAt)).getUTCDay();
  const back = new Date(utcDay(fare.returnAt!)).getUTCDay();
  return (out === 4 || out === 5) && (back === 0 || back === 1);
}

/** Longest round trip worth showing per region, in minutes of travel for both ways together. */
const REGION_TRAVEL_LIMIT: Record<FlightRegion, number> = {
  Europe: 16 * 60,
  "Middle East": 30 * 60,
  Africa: 36 * 60,
  Asia: 50 * 60,
  Americas: 50 * 60,
  Oceania: 72 * 60,
};

/**
 * Travel time (both ways, minutes) above which a fare to this destination is not worth it:
 * well over the fastest connection on record, or over the region's limit. The cheapest fare
 * is often a night at an airport away from a nonstop flight that costs a little more.
 * Without `regionLimit`, remote places that always take this long stay in.
 */
export function travelTimeLimit(destination: FlightDestination, regionLimit = true): number {
  let fastest = Infinity;
  for (const fares of Object.values(destination.months)) {
    for (const fare of fareCandidates(fares, "roundTrip")) {
      if (fare.duration) fastest = Math.min(fastest, fare.duration);
    }
    if (fares.oneWay?.duration) fastest = Math.min(fastest, fares.oneWay.duration * 2);
  }
  const limit = Math.max(fastest * 1.75, fastest + 6 * 60);
  return regionLimit ? Math.min(REGION_TRAVEL_LIMIT[destination.region], limit) : limit;
}

export function withinTravelTime(fare: FlightFare, limit: number): boolean {
  if (!fare.duration) return true;
  return (fare.returnAt ? fare.duration : fare.duration * 2) <= limit;
}

/** Days of price history needed before calling a price usual. */
const USUAL_MIN_DAYS = 21;

/** Median of the tracked daily prices, or null while there are too few of them. */
export function usualPrice(history: number[]): number | null {
  if (history.length < USUAL_MIN_DAYS) return null;
  const sorted = [...history].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export interface FareMatch {
  fare: FlightFare;
  month: string;
}

/** Cheapest fare of a destination over all months, whatever its length of stay or travel time. */
function cheapestFare(destination: FlightDestination, trip: FlightTrip): FareMatch | null {
  let best: FareMatch | null = null;
  for (const [month, fares] of Object.entries(destination.months)) {
    const fare = fares[trip];
    if (fare && (!best || fare.price < best.fare.price)) best = { fare, month };
  }
  return best;
}

export interface CheapestFares {
  oneWay: FareMatch | null;
  roundTrip: FareMatch | null;
}

/** Cheapest one-way and round-trip fare of a destination across all months. */
export function cheapestFares(destination: FlightDestination): CheapestFares {
  return {
    oneWay: cheapestFare(destination, "oneWay"),
    roundTrip: cheapestFare(destination, "roundTrip"),
  };
}

/** Lengths of stay short enough for an ordinary holiday: everything up to 16 nights. */
const HOLIDAY_STAYS: FlightStay[] = ["short", "week", "twoWeeks"];

/** Cheapest long-haul round trips of up to 16 nights with a bearable travel time, one per destination. */
export function topLongHaulFares(snapshot: FlightSnapshot, count: number): FlightSummaryFare[] {
  const fares: FlightSummaryFare[] = [];

  for (const destination of Object.values(snapshot.destinations)) {
    if (destination.region === "Europe") continue;

    const limit = travelTimeLimit(destination);
    let best: FareMatch | null = null;
    for (const [month, fares] of Object.entries(destination.months)) {
      const fare = cheapestAccepted(fares, "roundTrip", (candidate) => {
        const nights = stayNights(candidate.departureAt, candidate.returnAt);
        return (
          nights !== null &&
          !hasDeparted(candidate) &&
          HOLIDAY_STAYS.includes(stayFor(nights)) &&
          withinTravelTime(candidate, limit)
        );
      });
      if (fare && (!best || fare.price < best.fare.price)) best = { fare, month };
    }
    if (!best) continue;

    fares.push({
      code: destination.code,
      name: destination.name,
      price: best.fare.price,
      month: best.month,
      nights: stayNights(best.fare.departureAt, best.fare.returnAt),
    });
  }

  return fares.sort((a, b) => a.price - b.price).slice(0, count);
}
