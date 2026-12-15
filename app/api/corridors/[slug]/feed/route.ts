import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { CRED } from "@/lib/credibility";
import { summarizeStop, type FeedReport } from "@/lib/summary";
export const dynamic = "force-dynamic";

// TEMPORARY (removed when the UI is upgraded): reports made with the new traffic_level have no legacy status,
// but the current UI only understands legacy statuses. This translates so those reports still display.
const LEVEL_TO_LEGACY: Record<string, string> = {
  free_flowing: "no_queue", light: "no_queue", moderate: "long_queue", heavy: "heavy_gridlock", standstill: "heavy_gridlock",
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.pathname.split("/")[3]; // /api/corridors/<slug>/feed (works on any Next version)
  const dir = url.searchParams.get("dir") === "-1" ? -1 : 1;

  // The database only fetches reports young enough to matter. All scoring and labelling happens in lib/credibility.ts.
  const { rows } = await pool.query(
    `SELECT s.id stop_id, s.name, s.seq_order, ST_Y(s.geom::geometry) lat, ST_X(s.geom::geometry) lng,
            r.id report_id, r.status, r.traffic_level, r.incident_category, r.incident_description, r.fare_ngn, r.note,
            r.confirms, r.outdated, r.location_status, r.gps_accuracy_m, r.created_at,
            (extract(epoch FROM now() - r.created_at) / 60)::float8 age_min
     FROM corridors c JOIN stops s ON s.corridor_id = c.id
     LEFT JOIN reports r ON r.stop_id = s.id AND r.direction = $2 AND r.archived_at IS NULL
          AND r.created_at > now() - make_interval(mins => $3::int)
     WHERE c.slug = $1 ORDER BY s.seq_order`,
    [slug, dir, CRED.MAX_AGE_MIN]
  );
  if (!rows.length) return NextResponse.json({ error: "Corridor not found" }, { status: 404 });

  type StopAcc = { id: string; name: string; lat: number; lng: number; reports: FeedReport[]; legacy: Map<string, string> };
  const byStop = new Map<string, StopAcc>();
  for (const r of rows) {
    let s = byStop.get(r.stop_id);
    if (!s) { s = { id: r.stop_id, name: r.name, lat: r.lat, lng: r.lng, reports: [], legacy: new Map() }; byStop.set(r.stop_id, s); }
    if (!r.report_id) continue;
    s.reports.push({
      id: r.report_id, traffic_level: r.traffic_level, incident_category: r.incident_category,
      incident_description: r.incident_description, fare_ngn: r.fare_ngn, note: r.note,
      created_at: new Date(r.created_at).toISOString(), age_min: r.age_min, confirms: r.confirms, outdated: r.outdated,
      location_status: r.location_status, gps_accuracy_m: r.gps_accuracy_m,
    });
    s.legacy.set(r.report_id, r.status ?? LEVEL_TO_LEGACY[r.traffic_level] ?? "no_queue");
  }

  let stops = [...byStop.values()].map((s) => {
    const { summary, reports } = summarizeStop(s.reports);
    const totals: Record<string, number> = {}; // legacy headline for the current UI
    const shaped = reports.map((r) => {
      const status = s.legacy.get(r.id)!;
      totals[status] = (totals[status] ?? 0) + r.score;
      // Only safe fields leave the server: no device id, IP hash, coordinates or GPS accuracy.
      return {
        id: r.id, status, traffic_level: r.traffic_level, incident_category: r.incident_category,
        incident_description: r.incident_description, fare_ngn: r.fare_ngn, note: r.note, created_at: r.created_at,
        age_min: Math.round(r.age_min), confirms: r.confirms, outdated: r.outdated, location_status: r.location_status,
        credibility: r.credibility, score: r.score,
      };
    });
    const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, top, summary, reports: shaped };
  });
  if (dir === -1) stops = stops.reverse();
  return NextResponse.json({ dir, stops, fetched_at: new Date().toISOString() });
}
