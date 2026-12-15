// Input rules for submitting a report. Self-contained so it can be tested without a server.
import { z } from "zod";

export const TRAFFIC_LEVELS = ["free_flowing", "light", "moderate", "heavy", "standstill"] as const;
export const INCIDENT_CATEGORIES = ["accident", "roadworks", "flooding", "other"] as const; // "no incident" = leave it out
export const LEGACY_STATUSES = ["no_queue", "long_queue", "heavy_gridlock", "moving_fast", "fare_hike"] as const;

export type TrafficLevel = (typeof TRAFFIC_LEVELS)[number];
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];
export type LegacyStatus = (typeof LEGACY_STATUSES)[number];

// Same mapping the Stage 1 migration used for old rows. fare_hike is not a traffic level.
export const LEGACY_TO_LEVEL: Record<LegacyStatus, TrafficLevel | null> = {
  no_queue: "free_flowing",
  moving_fast: "free_flowing",
  long_queue: "moderate",
  heavy_gridlock: "heavy",
  fare_hike: null,
};

export const ReportBody = z
  .object({
    stop_id: z.string().uuid(),
    direction: z.union([z.literal(1), z.literal(-1)]),
    traffic_level: z.enum(TRAFFIC_LEVELS).optional(),
    status: z.enum(LEGACY_STATUSES).optional(), // legacy: only so the current UI keeps working until Stage 4
    incident_category: z.enum(INCIDENT_CATEGORIES).optional(),
    incident_description: z.string().trim().max(140).optional(),
    note: z.string().trim().max(100).optional(),
    fare_ngn: z.number().int().min(0).max(100000).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    accuracy_m: z.number().min(0).max(100000).optional(),
  })
  .strict() // unknown fields are rejected, not ignored
  .superRefine((b, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    if ((b.traffic_level === undefined) === (b.status === undefined)) issue("traffic_level", "send exactly one of traffic_level or status");
    if (b.incident_description && b.incident_category === undefined) issue("incident_description", "needs an incident_category");
    if ((b.lat === undefined) !== (b.lng === undefined)) issue("lat", "send lat and lng together");
  });

export type ReportInput = z.infer<typeof ReportBody>;

export function resolveLevel(b: ReportInput): TrafficLevel | null {
  return b.traffic_level ?? (b.status ? LEGACY_TO_LEVEL[b.status] : null);
}

// Voting
export const ReportId = z.string().uuid();
export const VoteBody = z.object({ value: z.union([z.literal(1), z.literal(-1)]) }).strict();
