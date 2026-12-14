import fs from "node:fs";
import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false } });
await c.connect();
for (const f of process.argv.slice(2)) { await c.query(fs.readFileSync(f, "utf8")); console.log("ran", f); }
await c.end();
