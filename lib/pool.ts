import type { OccupancyLevel, PoolArea, PoolData } from "@/types";

// Area ids as used by https://www.swm.de/baeder/auslastung
const DANTEBAD_SUMMER = 36;
const DANTEBAD_WINTER = 30;
const DANTEBAD_SAUNA = 33;
const OLYMPIA = 66;

interface SWMResponse {
  return_code: string;
  data: Array<{
    customer_amount: number;
    customer_amount_max: number;
  }>;
}

interface Counts {
  current: number;
  max: number;
}

function toLevel(pct: number): OccupancyLevel {
  if (pct >= 70) return "HIGH";
  if (pct >= 40) return "MEDIUM";
  return "LOW";
}

async function fetchSWM(areaId: number): Promise<Counts> {
  const res = await fetch(
    `https://www.swm.de/.rest/bath/visitorCount?area_id=${areaId}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) throw new Error(`SWM area ${areaId}: HTTP ${res.status}`);
  const json = (await res.json()) as SWMResponse;
  const d = json.data[0];
  return { current: d.customer_amount, max: d.customer_amount_max };
}

function buildArea(id: string, name: string, counts: Counts): PoolArea {
  const percentage = counts.max > 0 ? (counts.current / counts.max) * 100 : 0;
  return { id, name, current: counts.current, max: counts.max, percentage, level: toLevel(percentage) };
}

/**
 * The Dantebad has separate counters for the summer lido and the heated winter pool, and the
 * one out of season reports 0 rather than an error. Show the one with people in it; when both
 * are empty (closed at night) go by the calendar.
 */
async function fetchDantebad(): Promise<PoolArea> {
  const [summer, winter] = await Promise.all([fetchSWM(DANTEBAD_SUMMER), fetchSWM(DANTEBAD_WINTER)]);
  const month = new Date().getMonth() + 1;
  const isSummer =
    summer.current === winter.current ? month >= 5 && month <= 9 : summer.current > winter.current;

  return isSummer
    ? buildArea("dantebad-freibad", "Dantebad Freibad", summer)
    : buildArea("dantebad-winter", "Dante-Winter-Warmfreibad", winter);
}

export async function getPoolData(): Promise<PoolData> {
  const [dantebad, danteSauna, olympia] = await Promise.allSettled([
    fetchDantebad(),
    fetchSWM(DANTEBAD_SAUNA),
    fetchSWM(OLYMPIA),
  ]);

  const pools: PoolArea[] = [];

  if (dantebad.status === "fulfilled") {
    pools.push(dantebad.value);
  }
  if (danteSauna.status === "fulfilled") {
    pools.push(buildArea("dantebad-sauna", "Dantebad Sauna", danteSauna.value));
  }
  if (olympia.status === "fulfilled") {
    pools.push(buildArea("olympia", "Olympia-Schwimmhalle", olympia.value));
  }

  return { pools, updatedAt: new Date().toISOString() };
}
