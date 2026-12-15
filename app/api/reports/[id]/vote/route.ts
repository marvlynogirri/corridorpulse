import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { deviceId } from "@/lib/server";
import { ReportId, VoteBody } from "@/lib/validation";
import { VOTE_LIMIT, voteDenial } from "@/lib/voting";

export async function POST(req: Request) {
  const id = new URL(req.url).pathname.split("/")[3]; // /api/reports/<id>/vote (works on any Next version)
  const device = deviceId(req);
  const body = VoteBody.safeParse(await req.json().catch(() => null));
  if (!device || !body.success || !ReportId.safeParse(id).success)
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  // 1. Does the report exist, who wrote it, and is it still current?
  const rep = await pool.query(
    `SELECT device_id, archived_at IS NOT NULL AS archived, (extract(epoch FROM now() - created_at) / 60)::float8 AS age_min
     FROM reports WHERE id = $1`,
    [id]
  );
  if (!rep.rowCount) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  const denial = voteDenial({
    reportDeviceId: rep.rows[0].device_id,
    voterDeviceId: device,
    ageMin: rep.rows[0].age_min,
    archived: rep.rows[0].archived,
  });
  if (denial === "own_report") return NextResponse.json({ error: "You can't vote on your own report." }, { status: 403 });
  if (denial === "expired") return NextResponse.json({ error: "This report is too old to vote on." }, { status: 409 });

  // 2. Cap how many different reports one device can vote on in a short window
  const recent = await pool.query(
    `SELECT count(*)::int AS n FROM report_votes WHERE device_id = $1 AND created_at > now() - make_interval(mins => $2::int)`,
    [device, VOTE_LIMIT.WINDOW_MIN]
  );
  if (recent.rows[0].n >= VOTE_LIMIT.MAX_VOTES)
    return NextResponse.json({ error: "You're voting too fast. Try again in a few minutes." }, { status: 429 });

  // 3. Save the vote (one per device per report; changing your mind replaces it) and recount, in one transaction
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(
      `INSERT INTO report_votes (report_id, device_id, value) VALUES ($1,$2,$3)
       ON CONFLICT (report_id, device_id) DO UPDATE SET value = EXCLUDED.value`,
      [id, device, body.data.value]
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
  } finally {
    c.release();
  }
}
