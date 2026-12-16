import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/components/ui/fetchJson";
import type { TravelAdvisoryData } from "@/types";

/** Travel advisories of all countries; they change a few times a day at most. */
export function useTravelAdvisories() {
  return useQuery<TravelAdvisoryData, Error>({
    queryKey: ["travel"],
    // Revalidate instead of trusting the browser cache: the route sends max-age=3600, which
    // otherwise keeps serving an outdated payload (e.g. without a newly added source).
    queryFn: () => fetchJson<TravelAdvisoryData>("/api/travel", { cache: "no-cache" }),
    staleTime: 60 * 60 * 1000,
    refetchInterval: false,
  });
}
