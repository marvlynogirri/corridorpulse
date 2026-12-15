import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { deviceId, ipHash } from "@/lib/server";
import { classifyLocation } from "@/lib/credibility";
import { ReportBody, resolveLevel } from "@/lib/validation";

export async function POST(req: Request) {
  const device = deviceId(req);
  if (!device) return NextResponse.json({ error: "Missing device id" }, { status: 400 });

  const parsed = ReportBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`) },
      { status: 400 }
    );
  const b = parsed.data;
  const ip = ipHash(req);

  // 1. Find the stop and, if a location was sent, how far the reporter is from it.
  //    The coordinates are used for this one calculation and are NOT stored.
  const hasLocation = b.lat !== undefined && b.lng !== undefined;
  const stop = await pool.query(
    `SELECT CASE WHEN $2::boolean
              THEN ST_Distance(geom, ST_SetSRID(ST_MakePoint($4::float8, $3::float8), 4326)::geography) END AS distance_m
     FROM stops WHERE id = $1::uuid`,
    [b.stop_id, hasLocation, b.lat ?? null, b.lng ?? null]
  );
  if (!stop.rowCount) return NextResponse.json({ error: "Stop not found" }, { status: 404 });
  const distanceM: number | null = stop.rows[0].distance_m;
  const locationStatus = classifyLocation(distanceM);

  // 2. Rate limit (unchanged): 1 report per device per stop per 5 min; looser cap per hashed IP (shared mobile IPs).
  const rl = await pool.query(
    `SELECT count(*) FILTER (WHERE device_id = $2) dev, count(*) FILTER (WHERE ip_hash = $3) ip
     FROM reports WHERE stop_id = $1 AND created_at > now() - interval '5 minutes'`,
    [b.stop_id, device, ip]
  );
  if (+rl.rows[0].dev >= 1 || +rl.rows[0].ip >= 5)
    return NextResponse.json({ error: "You already reported this stop recently. Try again in a few minutes." }, { status: 429 });

  // 3. Save. The response only echoes safe fields: never coordinates, device id or IP hash.
  const ins = await pool.query(
    `INSERT INTO reports (stop_id, direction, status, traffic_level, incident_category, incident_description,
                          fare_ngn, note, distance_m, location_status, gps_accuracy_m, device_id, ip_hash)
     VALUES ($1::uuid, $2::smallint, $3::report_status, $4::traffic_level, $5::incident_category, $6,
             $7::int, $8, $9::real, $10::location_status, $11::real, $12::uuid, $13)
     RETURNING id, traffic_level, location_status`,
    [
      b.stop_id, b.direction, b.status ?? null, resolveLevel(b), b.incident_category ?? null,
      b.incident_description || null, b.fare_ngn ?? null, b.note || null,
      distanceM, locationStatus, b.accuracy_m ?? null, device, ip,
    ]
  );
  return NextResponse.json(ins.rows[0], { status: 201 });
}
