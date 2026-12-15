// ---- Types: these mirror what /api/corridors/[slug]/feed returns (Stage 3c) ----
export type Credibility = "NEW" | "COMMUNITY_CONFIRMED" | "CONFLICTING" | "OUTDATED";

export type Rep = {
  id: string;
  status: string; // legacy status; the feed fills it in for every report
  traffic_level: string | null; // null for old "Fare Hike" rows
  incident_category: string | null; // null = no incident
  incident_description: string | null;
  fare_ngn: number | null;
  note: string | null;
  created_at: string;
  age_min: number;
  confirms: number;
  outdated: number;
  location_status: string;
  credibility: Credibility;
  score: number;
};

export type StopSummary = {
  level: string | null;
  credibility: Credibility | null;
  report_count: number;
  last_updated_at: string;
  last_updated_age_min: number;
  incident: { category: string; description: string | null; age_min: number; credibility: Credibility } | null;
};

export type Stop = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  top: string | null; // legacy headline; the map still uses it until a later stage
  summary: StopSummary | null; // null = no current reports
  reports: Rep[];
};

// ---- Legacy labels and colours (still used by the old report drawer and the map) ----
export const LABEL: Record<string, string> = { no_queue: "No Queue", long_queue: "Long Queue", heavy_gridlock: "Heavy Gridlock", moving_fast: "Moving Fast", fare_hike: "Fare Hike" };
export const COLOR: Record<string, string> = { no_queue: "#16a34a", moving_fast: "#16a34a", long_queue: "#eab308", heavy_gridlock: "#dc2626", fare_hike: "#dc2626" };

// ---- New labels (Stage 4a): colour is never used without the text label ----
export const LEVEL_LABEL: Record<string, string> = { free_flowing: "Free Flowing", light: "Light", moderate: "Moderate", heavy: "Heavy", standstill: "Standstill" };
export const LEVEL_COLOR: Record<string, string> = { free_flowing: "#16a34a", light: "#84cc16", moderate: "#eab308", heavy: "#f97316", standstill: "#ef4444" };

export const CRED_LABEL: Record<Credibility, string> = {
  NEW: "New report",
  COMMUNITY_CONFIRMED: "Community confirmed",
  CONFLICTING: "Conflicting reports",
  OUTDATED: "Outdated",
};

export const INCIDENT_LABEL: Record<string, string> = { accident: "Accident", roadworks: "Roadworks", flooding: "Flooding", other: "Other incident" };

export function ageText(min: number): string {
  return min < 1 ? "just now" : `${min} min ago`;
}

export function getDeviceId(): string {
  try {
    let d = localStorage.getItem("cp_device");
    if (!d) { d = crypto.randomUUID(); localStorage.setItem("cp_device", d); }
    return d;
  } catch { return crypto.randomUUID(); }
}
