import { useQuery } from "@tanstack/react-query";
import type { ApiError, TravelAdvisoryData } from "@/types";

async function fetchTravel(): Promise<TravelAdvisoryData> {
  // Revalidate instead of trusting the browser cache: the route sends max-age=3600, which
  // otherwise keeps serving an outdated payload (e.g. without a newly added source).
  const response = await fetch("/api/travel", { cache: "no-cache" });
  const body = (await response.json()) as TravelAdvisoryData | ApiError;
  if (!response.ok || "error" in body) {
    throw new Error("error" in body ? body.error : "Unable to load travel advisories");
  }
  return body;
}

/** Travel advisories of all countries; they change a few times a day at most. */
export function useTravelAdvisories() {
  return useQuery<TravelAdvisoryData, Error>({
    queryKey: ["travel"],
    queryFn: fetchTravel,
    staleTime: 60 * 60 * 1000,
    refetchInterval: false,
  });
}
