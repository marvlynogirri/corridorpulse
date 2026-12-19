// Compares what the route feed returns before and after a change.
//   node scripts/feed-snapshot.mjs save before      saves a snapshot of both directions
//   node scripts/feed-snapshot.mjs compare before   fetches again and says SAME, or lists what differs
// BASE_URL defaults to http://localhost:3000 (use your live address to snapshot the live site).
// Ages and timestamps that naturally change are ignored; everything else must match exactly.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [cmd, name = "snapshot"] = process.argv.slice(2);
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ROUTE = process.env.ROUTE ?? "festac-yaba";
const file = path.join(os.tmpdir(), `corridorpulse-feed-${name}.json`);

function clean(feed) {
  return feed.stops.map((s) => ({
    ...s,
    summary: s.summary && { ...s.summary, last_updated_age_min: undefined, incident: s.summary.incident && { ...s.summary.incident, age_min: undefined } },
    reports: s.reports.map((r) => ({ ...r, age_min: undefined, score: undefined })),
  }));
}
async function take() {
  const out = {};
  for (const dir of [1, -1]) {
    const r = await fetch(`${BASE}/api/corridors/${ROUTE}/feed?dir=${dir}`);
    if (!r.ok) { console.log(`Feed request failed (${r.status}) for dir=${dir}. Is the app running at ${BASE}?`); process.exit(1); }
    out[dir] = clean(await r.json());
  }
  return out;
}
const stable = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

if (cmd === "save") {
  const snap = await take();
  fs.writeFileSync(file, JSON.stringify(snap));
  const n = (d) => snap[d].length, rep = (d) => snap[d].reduce((a, s) => a + s.reports.length, 0);
  console.log(`Saved "${name}": ${n(1)} stops / ${rep(1)} current reports (forward), ${n(-1)} stops / ${rep(-1)} current reports (backward).\nFile: ${file}`);
} else if (cmd === "compare") {
  if (!fs.existsSync(file)) { console.log(`No snapshot named "${name}". Run: node scripts/feed-snapshot.mjs save ${name}`); process.exit(1); }
  const before = JSON.parse(fs.readFileSync(file, "utf8")), after = await take();
  let diffs = 0;
  for (const dir of ["1", "-1"]) {
    const a = before[dir], b = after[dir];
    if (a.length !== b.length) { diffs++; console.log(`DIFFERENT: direction ${dir} had ${a.length} stops, now ${b.length}`); }
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (stable(a[i]) !== stable(b[i])) { diffs++; console.log(`DIFFERENT: direction ${dir}, position ${i + 1} (${a[i]?.name ?? "missing"} vs ${b[i]?.name ?? "missing"})`); }
    }
  }
  console.log(diffs ? `\n${diffs} difference(s).` : "SAME: the feed returns exactly what it did before (ignoring ages and timestamps).");
  process.exit(diffs ? 1 : 0);
} else {
  console.log("Usage: node scripts/feed-snapshot.mjs save <name> | compare <name>");
}
