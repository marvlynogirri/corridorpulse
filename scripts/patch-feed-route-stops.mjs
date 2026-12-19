// Stage 1: points the feed at route_stops. Run AFTER 002_route_discovery.sql has been applied.
//   node scripts/patch-feed-route-stops.mjs
// It changes three fragments of the feed's SQL and nothing else, makes a backup first, and is safe to run twice.
// If your file does not match what it expects it changes nothing and says so.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";

const file = process.argv[2] ?? "app/api/corridors/[slug]/feed/route.ts";
const edits = [
  ["FROM corridors c JOIN stops s ON s.corridor_id = c.id",
   "FROM corridors c JOIN route_stops rs ON rs.route_id = c.id JOIN stops s ON s.id = rs.stop_id"],
  ["AND r.direction = $2 AND r.archived_at IS NULL",
   "AND r.direction = ($2::int * rs.travel_sign) AND r.archived_at IS NULL"],
  ["WHERE c.slug = $1 ORDER BY s.seq_order",
   "WHERE c.slug = $1 AND c.is_active ORDER BY rs.position"],
  ["s.id stop_id, s.name, s.seq_order,",
   "s.id stop_id, s.name, rs.position AS seq_order,"],
];
const fail = (msg) => { console.error(`\nNot changed: ${msg}\nThe feed's SQL needs these four replacements, made by hand:\n${edits.map(([a, b]) => `  ${a}\n  -> ${b}`).join("\n")}\n`); process.exit(1); };

if (!existsSync(file)) fail(`${file} was not found. Run this from the corridorpulse folder.`);
let src = readFileSync(file, "utf8");
if (src.includes("route_stops rs")) { console.log(`${file} already reads route_stops. Nothing to do.`); process.exit(0); }
for (const [from] of edits) {
  const n = src.split(from).length - 1;
  if (n !== 1) fail(`expected to find this exactly once but found it ${n} times: ${from}`);
}
for (const [from, to] of edits) src = src.replace(from, () => to);
copyFileSync(file, `${file}.bak-stage1`);
writeFileSync(file, src);
console.log(`Done. ${file} now reads route_stops.\nBackup of the original: ${file}.bak-stage1`);
