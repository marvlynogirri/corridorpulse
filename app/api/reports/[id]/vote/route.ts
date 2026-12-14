import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { deviceId } from "@/lib/server";

const Body = z.object({ value: z.union([z.literal(1), z.literal(-1)]) });

export async function POST(req: Request) {
  const id = new URL(req.url).pathname.split("/")[3]; // /api/reports/<id>/vote (works on any Next version)
  const device = deviceId(req);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!device || !parsed.success || !z.string().uuid().safeParse(id).success)
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(
      `INSERT INTO report_votes (report_id, device_id, value) VALUES ($1,$2,$3)
       ON CONFLICT (report_id, device_id) DO UPDATE SET value = EXCLUDED.value`,
      [id, device, parsed.data.value]
    );
    const r = await c.query(
      `UPDATE reports SET
         confirms = (SELECT count(*) FROM report_votes WHERE report_id = $1 AND value = 1),
         outdated = (SELECT count(*) FROM report_votes WHERE report_id = $1 AND value = -1)
       WHERE id = $1 RETURNING confirms, outdated`,
      [id]
    );
    await c.query("COMMIT");
    return NextResponse.json(r.rows[0]);
  } catch (e: any) {
    await c.query("ROLLBACK");
    if (e.code === "23503") return NextResponse.json({ error: "Report not found" }, { status: 404 });
    throw e;
  } finally { c.release(); }
}
