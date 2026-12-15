// Smoke test for POST /api/reports/<id>/vote. Needs the dev server running (npm run dev).
// It creates ONE test report on the last stop, then votes on it from several fake devices.
//
// Optional expiry check: back-date a test report in Supabase, then run:
//   $env:EXPIRED_REPORT_ID="<report id>"; npm run smoke:votes
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const results = [];
const check = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`); };

async function vote(id, value, device, extra = {}) {
  const headers = { "content-type": "application/json" };
  if (device) headers["x-device-id"] = device;
  const r = await fetch(`${BASE}/api/reports/${id}/vote`, { method: "POST", headers, body: JSON.stringify({ value, ...extra }) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}
const counts = (r, c, o) => r.status === 200 && r.json.confirms === c && r.json.outdated === o;
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`;

if (process.env.EXPIRED_REPORT_ID) {
  const r = await vote(process.env.EXPIRED_REPORT_ID, 1, crypto.randomUUID());
  check("voting on an expired report is refused (409)", r.status === 409, show(r));
  process.exit(r.status === 409 ? 0 : 1);
}

const feed = await (await fetch(`${BASE}/api/corridors/festac-yaba/feed?dir=1`)).json();
const stop = feed.stops?.at(-1);
if (!stop) { console.log("Could not load stops. Is the app running?"); process.exit(1); }

const A = crypto.randomUUID(), B = crypto.randomUUID(), C = crypto.randomUUID(), D = crypto.randomUUID();
const created = await fetch(`${BASE}/api/reports`, { method: "POST", headers: { "content-type": "application/json", "x-device-id": A }, body: JSON.stringify({ stop_id: stop.id, direction: 1, traffic_level: "moderate" }) });
const report = await created.json();
if (created.status !== 201) { console.log("Could not create a test report:", created.status, report); process.exit(1); }
const id = report.id;

let r = await vote(id, 1, A);                         check("voting on your own report is refused (403)", r.status === 403, show(r));
r = await vote(id, 1, A.toUpperCase());               check("own report is still detected with a capitalised device id (403)", r.status === 403, show(r));
r = await vote(id, 1, B);                             check("another device can confirm", counts(r, 1, 0), show(r));
r = await vote(id, 1, B);                             check("same device confirming again does not double count", counts(r, 1, 0), show(r));
r = await vote(id, -1, B);                            check("changing a vote replaces it", counts(r, 0, 1), show(r));
r = await vote(id, 1, C);                             check("second device confirms", counts(r, 1, 1), show(r));
r = await vote(id, 1, D);                             check("third device confirms", counts(r, 2, 1), show(r));
for (const bad of [0, 2, "up"]) { r = await vote(id, bad, crypto.randomUUID()); check(`invalid vote value ${JSON.stringify(bad)} rejected`, r.status === 400, show(r)); }
r = await vote(id, 1, crypto.randomUUID(), { extra: true }); check("unknown field rejected", r.status === 400, show(r));
r = await vote(crypto.randomUUID(), 1, crypto.randomUUID()); check("unknown report gives 404", r.status === 404, show(r));
r = await vote("not-a-uuid", 1, crypto.randomUUID());        check("malformed report id gives 400", r.status === 400, show(r));
r = await vote(id, 1, null);                                 check("missing device id gives 400", r.status === 400, show(r));

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
console.log(`Test report id (for the optional expiry check): ${id}`);
process.exit(failed ? 1 : 0);
