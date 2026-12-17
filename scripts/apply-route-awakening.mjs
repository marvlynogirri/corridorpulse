// Adds the Route Awakening animation to app/layout.tsx.
//   node scripts/apply-route-awakening.mjs            (run from the project folder)
// It makes a backup first, changes only two things (one import line, one tag), and is safe to run twice.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";

const file = process.argv[2] ?? "app/layout.tsx";
const IMPORT = 'import RouteAwakening from "@/components/RouteAwakening";';
const TAG = "<RouteAwakening />";
const fail = (msg) => { console.error(`\nNot changed: ${msg}\nAdd these two lines by hand instead:\n  1) after your last import:  ${IMPORT}\n  2) inside <body>, just before {children}:  ${TAG}\n`); process.exit(1); };

if (!existsSync(file)) fail(`${file} was not found. Run this from the corridorpulse folder.`);
const src = readFileSync(file, "utf8");
if (src.includes("RouteAwakening")) { console.log(`${file} already includes RouteAwakening. Nothing to do.`); process.exit(0); }

const eol = src.includes("\r\n") ? "\r\n" : "\n";
// 1. the import goes after the last import statement (single or multi-line)
const imports = [...src.matchAll(/^import\s[^;]*?["'][^"']+["'];?[ \t]*$/gm)];
if (!imports.length) fail("no import lines were found.");
const last = imports[imports.length - 1];
const at = last.index + last[0].length;
let out = src.slice(0, at) + eol + IMPORT + src.slice(at);

// 2. the tag goes inside <body>, right before {children}
const body = out.search(/<body[\s>]/), kids = out.indexOf("{children}");
if (body === -1) fail("no <body> element was found.");
if (kids === -1 || kids < body) fail("{children} was not found inside <body>.");
out = out.slice(0, kids) + TAG + out.slice(kids);

copyFileSync(file, `${file}.bak-route-awakening`);
writeFileSync(file, out);
console.log(`Done. Added the import and ${TAG} to ${file}.\nA backup of the original is ${file}.bak-route-awakening`);
