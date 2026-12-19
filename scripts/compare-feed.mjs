// Stage 1: proves the feed returns the same answer before and after the change.
//   node scripts/compare-feed.mjs save before     (with the app running, BEFORE the change)
//   node scripts/compare-feed.mjs check before    (with the app running, AFTER the change)
// Time-based fields (ages, scores, fetched_at) are ignored, because they change every minute.
// Optional: BASE_URL=https://example.com node scripts/compare-feed.mjs ...
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [mode, name = "before"] = process.argv.slice(2);
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SLUG = process.env.CORRIDOR_SLUG ?? "festac-yaba";
const IGNORE = new Set(["age_min", "score", "last_updated_age_min", "fetched_at", "credibility"]);
if (!["save", "check"].includes(mode)) { console.error("Usage: node scripts/compare-feed.mjs save|check <name>"); process.exit(2); }

const strip = (v) => Array.isArray(v) ? v.map(strip)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !IGNORE.has(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, strip(x)]))
  : v;
// the exact set of field names at every level, so a changed response SHAPE is caught even when there is no data
const shape = (v) => Array.isArray(v) ? [...new Set(v.map((x) => JSON.stringify(shape(x))))].sort()
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !IGNORE.has(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, shape(x)]))
  : typeof v;

async function grab() {
  const out = {};
  for (const dir of [1, -1]) {
    const r = await fetch(`${BASE}/api/corridors/${SLUG}/feed?dir=${dir}`);
    if (!r.ok) { console.error(`dir=${dir}: the feed answered ${r.status}`); process.exit(1); }
    const j = await r.json(); out[`dir${dir}`] = { data: strip(j), shape: shape(j) };
  }
  return out;
}
const file = `compare-feed.${name}.json`;
const now = await grab();
if (mode === "save") { writeFileSync(file, JSON.stringify(now, null, 2)); console.log(`Saved ${file}. Stops: dir=1 ${now["dir1"].data.stops.length}, dir=-1 ${now["dir-1"].data.stops.length}`); process.exit(0); }
if (!existsSync(file)) { console.error(`${file} not found. Run: node scripts/compare-feed.mjs save ${name}`); process.exit(2); }
const before = JSON.parse(readFileSync(file, "utf8"));
let bad = 0;
for (const k of ["dir1", "dir-1"]) {
  const same = JSON.stringify(before[k].data) === JSON.stringify(now[k].data);
  const sameShape = JSON.stringify(before[k].shape) === JSON.stringify(now[k].shape);
  console.log(`${same ? "PASS" : "FAIL"}  ${k}: stops, names, order, coordinates and reports ${same ? "are identical" : "DIFFER"}`);
  console.log(`${sameShape ? "PASS" : "FAIL"}  ${k}: response fields are ${sameShape ? "the same" : "DIFFERENT"}`);
  if (!same || !sameShape) bad++;
  if (!same) {
    const a = before[k].data.stops, b = now[k].data.stops;
    console.log(`      before: ${a.map((s) => s.name).join(" > ")}\n      now:    ${b.map((s) => s.name).join(" > ")}`);
  }
}
console.log(bad ? "\nThe answers differ. A report posted between the two runs also shows up here." : "\nIDENTICAL, apart from time-based fields.");
process.exit(bad ? 1 : 0);
