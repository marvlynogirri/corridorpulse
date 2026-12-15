// Smoke test for the feed (GET /api/corridors/festac-yaba/feed). Needs the dev server running (npm run dev).
// It creates 3 test reports on the 4th stop, adds votes from fake devices, then checks what the feed returns.
// If it says a report was blocked (429), wait 5 minutes and run it again.
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const results = [];
const check = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`); };
const H = (d) => ({ "content-type": "application/json", "x-device-id": d });
const feed = async (dir) => (await fetch(`${BASE}/api/corridors/festac-yaba/feed?dir=${dir}`)).json();

const f1 = await feed(1);
const stop = f1.stops?.[3];
if (!stop) { console.log("Could not load stops. Is the app running?"); process.exit(1); }

async function report(body) {
  const r = await fetch(`${BASE}/api/reports`, { method: "POST", headers: H(crypto.randomUUID()), body: JSON.stringify({ stop_id: stop.id, direction: 1, ...body }) });
  const j = await r.json();
  if (r.status !== 201) { console.log(`A test report was refused (${r.status}). If 429, wait 5 minutes and rerun.`, j); process.exit(1); }
  return j.id;
}
const vote = (id, value) => fetch(`${BASE}/api/reports/${id}/vote`, { method: "POST", headers: H(crypto.randomUUID()), body: JSON.stringify({ value }) });

const R1 = await report({ traffic_level: "heavy", incident_category: "accident", incident_description: "Lorry across two lanes" });
await vote(R1, 1); await vote(R1, 1);                       // 2 confirms  -> COMMUNITY_CONFIRMED
const R2 = await report({ traffic_level: "light" });
await vote(R2, 1); await vote(R2, -1);                      // 1 confirm + 1 outdated -> CONFLICTING
const R3 = await report({ traffic_level: "standstill" });
await vote(R3, -1); await vote(R3, -1);                     // 2 outdated -> OUTDATED, should disappear

const s = (await feed(1)).stops[3];
const byId = Object.fromEntries(s.reports.map((r) => [r.id, r]));
check("2 confirms gives COMMUNITY_CONFIRMED", byId[R1]?.credibility === "COMMUNITY_CONFIRMED", byId[R1]?.credibility);
check("1 confirm + 1 outdated gives CONFLICTING", byId[R2]?.credibility === "CONFLICTING", byId[R2]?.credibility);
check("report voted outdated by 2 people is no longer shown", byId[R3] === undefined);
check("incident details are returned", byId[R1]?.incident_category === "accident" && byId[R1]?.incident_description === "Lorry across two lanes", JSON.stringify(byId[R1]));
check("report carries age, time, votes and location status", byId[R1] && typeof byId[R1].age_min === "number" && !!byId[R1].created_at && byId[R1].confirms === 2 && !!byId[R1].location_status, JSON.stringify(byId[R1]));
check("stop summary exists with a valid level", ["free_flowing", "light", "moderate", "heavy", "standstill"].includes(s.summary?.level), JSON.stringify(s.summary));
check("summary report_count matches the reports listed", s.summary?.report_count === s.reports.length, `${s.summary?.report_count} vs ${s.reports.length}`);
check("summary names the accident incident", s.summary?.incident?.category === "accident", JSON.stringify(s.summary?.incident));
check("summary says when it was last updated", !!s.summary?.last_updated_at && typeof s.summary?.last_updated_age_min === "number", JSON.stringify(s.summary));
check("current screen's fields are still present (status, top)", !!byId[R1]?.status && "top" in s, JSON.stringify(byId[R1]));
const allowed = new Set(["id","status","traffic_level","incident_category","incident_description","fare_ngn","note","created_at","age_min","confirms","outdated","location_status","credibility","score"]);
const leaked = Object.keys(byId[R1] ?? {}).filter((k) => !allowed.has(k));
check("no device id, IP hash or coordinates in the feed", leaked.length === 0, leaked.join(","));

const back = (await feed(-1)).stops.find((x) => x.id === stop.id);
check("other direction does not contain these reports", ![R1, R2, R3].some((id) => back.reports.some((r) => r.id === id)));
const empty = (await feed(-1)).stops.find((x) => x.reports.length === 0);
check("a stop with no recent reports shows an empty state (summary is null)", !empty || empty.summary === null, JSON.stringify(empty?.summary));

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
