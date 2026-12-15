// Smoke test for POST /api/reports. Needs the dev server running (npm run dev).
// It creates real test reports in your database (they disappear from the app after about an hour).
// Wait 5 minutes between runs, or the rate limit will (correctly) block some of them.
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const results = [];
const check = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  -> " + detail}`); };

async function post(body, device = crypto.randomUUID()) {
  const r = await fetch(`${BASE}/api/reports`, { method: "POST", headers: { "content-type": "application/json", "x-device-id": device }, body: JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

const feed = await (await fetch(`${BASE}/api/corridors/festac-yaba/feed?dir=1`)).json();
const stops = feed.stops;
if (!stops || stops.length < 5) { console.log("Could not load 5 stops from the feed. Is the app running?"); process.exit(1); }
const S = (i) => stops[i].id;
const base = (i, extra = {}) => ({ stop_id: S(i), direction: 1, ...extra });

// 1. All five levels can be submitted (one per stop)
const levels = ["free_flowing", "light", "moderate", "heavy", "standstill"];
for (let i = 0; i < 5; i++) {
  const r = await post(base(i, { traffic_level: levels[i] }));
  check(`level ${levels[i]} accepted`, r.status === 201 && r.json.traffic_level === levels[i], `${r.status} ${JSON.stringify(r.json)}`);
}
// 2. Invalid input is rejected
let r = await post(base(0, { traffic_level: "gridlock" }));           check("unsupported level rejected", r.status === 400, r.status);
r = await post(base(0, { traffic_level: "heavy", incident_category: "meteor" })); check("invalid incident category rejected", r.status === 400, r.status);
r = await post(base(0, { traffic_level: "heavy", incident_description: "no category" })); check("description without incident rejected", r.status === 400, r.status);
r = await post(base(0, { traffic_level: "heavy", incident_category: "accident", incident_description: "x".repeat(141) })); check("141-char description rejected", r.status === 400, r.status);
r = await post(base(0, { traffic_level: "heavy", lat: 6.46 }));       check("lat without lng rejected", r.status === 400, r.status);
r = await post(base(0, {}));                                          check("missing level rejected", r.status === 400, r.status);
r = await post(base(0, { traffic_level: "heavy", status: "no_queue" })); check("level and legacy status together rejected", r.status === 400, r.status);
// 3. Incidents
r = await post(base(0, { traffic_level: "heavy", incident_category: "accident", incident_description: "Lorry across two lanes" })); check("incident with description accepted", r.status === 201, r.status);
r = await post(base(1, { traffic_level: "moderate", incident_category: "roadworks" })); check("incident without description accepted", r.status === 201, r.status);
r = await post(base(2, { traffic_level: "light" }));                  check("report with no incident accepted", r.status === 201, r.status);
// 4. Location
r = await post(base(3, { traffic_level: "light" }));                  check("location denied: report still accepted, status unavailable", r.status === 201 && r.json.location_status === "unavailable", JSON.stringify(r.json));
r = await post(base(0, { traffic_level: "light", lat: stops[0].lat, lng: stops[0].lng, accuracy_m: 15 })); check("location at the stop: verified_nearby", r.status === 201 && r.json.location_status === "verified_nearby", JSON.stringify(r.json));
r = await post(base(0, { traffic_level: "light", lat: stops[0].lat + 0.05, lng: stops[0].lng, accuracy_m: 15 })); check("location about 5 km away: too_far", r.status === 201 && r.json.location_status === "too_far", JSON.stringify(r.json));
const keys = Object.keys(r.json).sort().join(",");
check("response exposes no coordinates, device id or IP hash", keys === "id,location_status,traffic_level", keys);
// 5. Legacy compatibility (the current UI still sends these)
r = await post(base(1, { status: "long_queue" }));                    check("legacy long_queue still works and maps to moderate", r.status === 201 && r.json.traffic_level === "moderate", JSON.stringify(r.json));
r = await post(base(2, { status: "fare_hike", fare_ngn: 1500 }));     check("legacy fare_hike still works (no traffic level)", r.status === 201 && r.json.traffic_level === null, JSON.stringify(r.json));
// 6. Rate limit still works
const dev = crypto.randomUUID();
r = await post(base(4, { traffic_level: "heavy" }), dev);             check("first report from a device accepted", r.status === 201, r.status);
r = await post(base(4, { traffic_level: "heavy" }), dev);             check("second report from same device and stop blocked (429)", r.status === 429, r.status);

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
