// A summary of a whole direction, worked out ONLY from the stop summaries the feed returned. Nothing is invented.
import type { Credibility, Stop } from "./shared.ts";

const RANK: Record<string, number> = { free_flowing: 0, light: 1, moderate: 2, heavy: 3, standstill: 4 };

export type Overview = {
  totalStops: number;
  stopsWithReports: number;
  totalReports: number;
  worst: { level: string; stopName: string; credibility: Credibility | null } | null;
  latestAgeMin: number | null;
  incidents: number;
};

export function corridorOverview(stops: Stop[]): Overview {
  const withData = stops.filter((s) => s.summary);
  let worst: Overview["worst"] = null;
  let worstAge = Infinity;
  for (const s of withData) {
    const sum = s.summary!;
    if (!sum.level) continue;
    const better = !worst || (RANK[sum.level] ?? -1) > (RANK[worst.level] ?? -1) ||
      ((RANK[sum.level] ?? -1) === (RANK[worst.level] ?? -1) && sum.last_updated_age_min < worstAge); // tie: the fresher stop
    if (better) { worst = { level: sum.level, stopName: s.name, credibility: sum.credibility }; worstAge = sum.last_updated_age_min; }
  }
  return {
    totalStops: stops.length,
    stopsWithReports: withData.length,
    totalReports: withData.reduce((n, s) => n + s.summary!.report_count, 0),
    worst,
    latestAgeMin: withData.length ? Math.min(...withData.map((s) => s.summary!.last_updated_age_min)) : null,
    incidents: withData.filter((s) => s.summary!.incident).length,
  };
}
