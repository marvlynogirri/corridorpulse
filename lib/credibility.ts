// Credibility logic for reports.
// Pure functions only: no database, no network. That makes them easy to test.
// Credibility = how far to TRUST a report. It never looks at traffic severity.

export const CRED = {
  HALF_LIFE_MIN: 15,        // score halves every 15 min (same value the MVP already uses)
  MAX_AGE_MIN: 60,          // hard expiry: nothing counts as current after this (the MVP's cut-off)
  MIN_SCORE: 0.1,           // below this a report is treated as outdated (the MVP's cut-off)
  VOTE_SCALE: 3,            // how fast votes saturate in the tanh curve (same as the MVP)
  CONFIRM_NET_VOTES: 2,     // confirms minus outdated needed for COMMUNITY_CONFIRMED
  OUTDATED_NET_VOTES: 2,    // outdated minus confirms needed to mark a report OUTDATED by vote
  PROXIMITY_M: 300,         // "near the stop" radius (same as the MVP)
  MAX_GPS_ACCURACY_M: 100,  // a GPS fix worse than this earns no location bonus
  LOCATION_BONUS: 1.2,      // max boost for a verified nearby report (deliberately small)
} as const;

export type LocationStatus = "verified_nearby" | "too_far" | "unavailable";
export type CredibilityLabel = "NEW" | "COMMUNITY_CONFIRMED" | "CONFLICTING" | "OUTDATED";

export interface ReportSignals {
  ageMin: number;
  confirms: number;
  outdated: number;
  locationStatus: LocationStatus;
  gpsAccuracyM?: number | null;
}

// Bad numbers (NaN, negatives) become 0 instead of crashing or skewing scores.
const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

// Used when a report is submitted: turns a distance into a stored location status.
export function classifyLocation(distanceM: number | null | undefined): LocationStatus {
  if (distanceM == null || !Number.isFinite(distanceM) || distanceM < 0) return "unavailable";
  return distanceM <= CRED.PROXIMITY_M ? "verified_nearby" : "too_far";
}

// Location is a small bonus only. Being far away or having no GPS is NOT a penalty.
export function locationFactor(status: LocationStatus, accuracyM?: number | null): number {
  if (status !== "verified_nearby") return 1;
  if (accuracyM != null && accuracyM > CRED.MAX_GPS_ACCURACY_M) return 1; // fix too vague to trust
  return CRED.LOCATION_BONUS;
}

// Same formula as the MVP's SQL, now in one testable place.
export function score(s: ReportSignals): number {
  const decay = Math.pow(2, -clean(s.ageMin) / CRED.HALF_LIFE_MIN);
  const votes = 1 + Math.tanh((clean(s.confirms) - clean(s.outdated)) / CRED.VOTE_SCALE);
  return decay * votes * locationFactor(s.locationStatus, s.gpsAccuracyM);
}

// Rules are checked in this order; the first match wins.
export function credibilityLabel(s: ReportSignals): CredibilityLabel {
  const c = clean(s.confirms);
  const o = clean(s.outdated);
  if (clean(s.ageMin) >= CRED.MAX_AGE_MIN || score(s) < CRED.MIN_SCORE) return "OUTDATED"; // too old / faded
  if (o - c >= CRED.OUTDATED_NET_VOTES) return "OUTDATED";                                 // community says stale
  if (c - o >= CRED.CONFIRM_NET_VOTES) return "COMMUNITY_CONFIRMED";                       // clear agreement
  if (c >= 1 && o >= 1) return "CONFLICTING";                                              // both sides voted
  return "NEW";                                                                            // not enough feedback
}

// A stop summary should only use reports that are still current.
export const isCurrent = (s: ReportSignals) => credibilityLabel(s) !== "OUTDATED";
