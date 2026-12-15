// Turns a stop's raw reports into what the app shows: which reports are still current, and a stop summary.
// Pure functions: no database. Honest by design: no current reports means no summary, never a guess.
import { credibilityLabel, isCurrent, score, type CredibilityLabel, type LocationStatus, type ReportSignals } from "./credibility.ts";
import type { IncidentCategory, TrafficLevel } from "./validation.ts";

export interface FeedReport {
  id: string;
  traffic_level: TrafficLevel | null; // null for old "fare hike" rows, which have no traffic level
  incident_category: IncidentCategory | null; // null = no incident
  incident_description: string | null;
  fare_ngn: number | null;
  note: string | null;
  created_at: string;
  age_min: number;
  confirms: number;
  outdated: number;
  location_status: LocationStatus;
  gps_accuracy_m: number | null;
}

export interface ScoredReport extends FeedReport {
  score: number;
  credibility: CredibilityLabel;
}

export interface StopSummary {
  level: TrafficLevel | null; // headline traffic level
  credibility: CredibilityLabel | null; // how far to trust that headline (a separate question from severity)
  report_count: number; // current reports only
  last_updated_at: string;
  last_updated_age_min: number;
  incident: { category: IncidentCategory; description: string | null; age_min: number; credibility: CredibilityLabel } | null;
}

const signals = (r: FeedReport): ReportSignals => ({
  ageMin: r.age_min,
  confirms: r.confirms,
  outdated: r.outdated,
  locationStatus: r.location_status,
  gpsAccuracyM: r.gps_accuracy_m,
});

export function summarizeStop(reports: FeedReport[]): { summary: StopSummary | null; reports: ScoredReport[] } {
  // 1. Keep only reports that still count as current, score them, best first
  const current: ScoredReport[] = reports
    .filter((r) => isCurrent(signals(r)))
    .map((r) => ({ ...r, score: score(signals(r)), credibility: credibilityLabel(signals(r)) }))
    .sort((a, b) => b.score - a.score);
  if (current.length === 0) return { summary: null, reports: [] }; // honest empty state

  const newestFirst = [...current].sort((a, b) => a.age_min - b.age_min);

  // 2. Headline level = the level with the highest total score (fresher, better-confirmed reports weigh more).
  //    Going newest first with ">" means an exact tie goes to the most recent report.
  const totals = new Map<TrafficLevel, number>();
  for (const r of current) if (r.traffic_level) totals.set(r.traffic_level, (totals.get(r.traffic_level) ?? 0) + r.score);
  let level: TrafficLevel | null = null;
  let best = -1;
  for (const r of newestFirst) {
    if (!r.traffic_level) continue;
    const t = totals.get(r.traffic_level)!;
    if (t > best) { best = t; level = r.traffic_level; }
  }

  // 3. Credibility of the headline = the label of the best-scoring report behind it
  const credibility = level ? current.find((r) => r.traffic_level === level)!.credibility : null;

  // 4. Most recent current report that mentions an incident
  const inc = newestFirst.find((r) => r.incident_category);

  return {
    summary: {
      level,
      credibility,
      report_count: current.length,
      last_updated_at: newestFirst[0].created_at,
      last_updated_age_min: Math.round(newestFirst[0].age_min),
      incident: inc
        ? { category: inc.incident_category!, description: inc.incident_description, age_min: Math.round(inc.age_min), credibility: inc.credibility }
        : null,
    },
    reports: current,
  };
}
