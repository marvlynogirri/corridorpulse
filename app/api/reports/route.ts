import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { deviceId, ipHash } from "@/lib/server";

const Body = z.object({
  stop_id: z.string().uuid(),
  direction: z.union([z.literal(1), z.literal(-1)]),
  status: z.enum(["no_queue", "long_queue", "heavy_gridlock", "moving_fast", "fare_hike"]),
  fare_ngn: z.number().int().min(0).max(100000).optional(),
  note: z.string().trim().max(100).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export async function POST(req: Request) {
  const device = deviceId(req);
  if (!device) return NextResponse.json({ error: "Missing device id" }, { status: 400 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const b = parsed.data;
  const ip = ipHash(req);

  // Rate limit: 1 report / device / stop / 5 min. IP cap is looser (5) because mobile carriers share IPs (CGNAT).
  const rl = await pool.query(
    `SELECT count(*) FILTER (WHERE device_id = $2) dev, count(*) FILTER (WHERE ip_hash = $3) ip
     FROM reports WHERE stop_id = $1 AND created_at > now() - interval '5 minutes'`,
    [b.stop_id, device, ip]
  );
  if (+rl.rows[0].dev >= 1 || +rl.rows[0].ip >= 5)
    return NextResponse.json({ error: "You already reported this stop recently. Try again in a few minutes." }, { status: 429 });

  const ins = await pool.query(
    `WITH p AS (SELECT CASE WHEN $6::float8 IS NULL OR $7::float8 IS NULL THEN NULL
                       ELSE ST_SetSRID(ST_MakePoint($7::float8, $6::float8), 4326)::geography END g)
     INSERT INTO reports (stop_id, direction, status, fare_ngn, note, reporter_geom, distance_m, device_id, ip_hash)
     SELECT s.id, $2::smallint, $3::report_status, $4::int, $5::text, p.g,
            CASE WHEN p.g IS NULL THEN NULL ELSE ST_Distance(s.geom, p.g) END, $8::uuid, $9
     FROM stops s, p WHERE s.id = $1::uuid RETURNING id`,
    [b.stop_id, b.direction, b.status, b.fare_ngn ?? null, b.note || null, b.lat ?? null, b.lng ?? null, device, ip]
  );
  if (!ins.rowCount) return NextResponse.json({ error: "Stop not found" }, { status: 404 });
  return NextResponse.json({ id: ins.rows[0].id }, { status: 201 });
}
