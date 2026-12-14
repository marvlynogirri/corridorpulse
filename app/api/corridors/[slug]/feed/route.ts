import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { HALF_LIFE_MIN } from "@/lib/server";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = new URL(req.url).pathname.split("/")[3]; // /api/corridors/<slug>/feed (works on any Next version)
  const dir = new URL(req.url).searchParams.get("dir") === "-1" ? -1 : 1;
  const { rows } = await pool.query(
    `SELECT s.id stop_id, s.name, s.seq_order, ST_Y(s.geom::geometry) lat, ST_X(s.geom::geometry) lng,
            r.id report_id, r.status, r.fare_ngn, r.note, r.confirms, r.outdated,
            (extract(epoch FROM now()-r.created_at)/60)::float8 age_min,
            (power(2, -extract(epoch FROM now()-r.created_at)/60/$3::float8)
              * (1 + tanh((r.confirms-r.outdated)/3.0::float8))
              * CASE WHEN r.distance_m <= 300 THEN 1.2 ELSE 1 END)::float8 score
     FROM corridors c JOIN stops s ON s.corridor_id = c.id
     LEFT JOIN reports r ON r.stop_id = s.id AND r.direction = $2 AND r.archived_at IS NULL
          AND r.created_at > now() - interval '60 minutes'
     WHERE c.slug = $1 ORDER BY s.seq_order`,
    [slug, dir, HALF_LIFE_MIN]
  );
  if (!rows.length) return NextResponse.json({ error: "Corridor not found" }, { status: 404 });

  const byStop = new Map<string, any>();
  for (const r of rows) {
    let s = byStop.get(r.stop_id);
    if (!s) { s = { id: r.stop_id, name: r.name, lat: r.lat, lng: r.lng, top: null, reports: [], tot: {} as Record<string, number> }; byStop.set(r.stop_id, s); }
    if (r.report_id && r.score >= 0.1) {
      s.reports.push({ id: r.report_id, status: r.status, fare_ngn: r.fare_ngn, note: r.note, confirms: r.confirms, outdated: r.outdated, age_min: Math.round(r.age_min), score: r.score });
      s.tot[r.status] = (s.tot[r.status] ?? 0) + r.score;
    }
  }
  let stops = [...byStop.values()].map((s) => {
    const top = (Object.entries(s.tot) as [string, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    s.reports.sort((a: any, b: any) => b.score - a.score);
    return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, top, reports: s.reports };
  });
  if (dir === -1) stops = stops.reverse();
  return NextResponse.json({ dir, stops, fetched_at: new Date().toISOString() });
}
