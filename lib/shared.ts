// ---- Types: these mirror what /api/corridors/[slug]/feed returns (Stage 3c) ----
export type Credibility = "NEW" | "COMMUNITY_CONFIRMED" | "CONFLICTING" | "OUTDATED";

export type Rep = {
  id: string;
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
  summary: StopSummary | null; // null = no current reports
  reports: Rep[];
};


// ---- New labels (Stage 4a): colour is never used without the text label ----
export const LEVEL_LABEL: Record<string, string> = { free_flowing: "Free Flowing", light: "Light", moderate: "Moderate", heavy: "Heavy", standstill: "Standstill" };
export const LEVEL_COLOR: Record<string, string> = { free_flowing: "#23865B", light: "#168C91", moderate: "#D99A22", heavy: "#D96B35", standstill: "#CF4545" };
export const LEVEL_ORDER = ["free_flowing", "light", "moderate", "heavy", "standstill"] as const; // mildest to worst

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
