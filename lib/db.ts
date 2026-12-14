import { Pool } from "pg";
const g = globalThis as unknown as { _pool?: Pool };
export const pool: Pool =
  g._pool ??
  (g._pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false },
  }));
