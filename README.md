# CorridorPulse

Real-time, crowdsourced traffic and fare tracker for one Lagos commuter corridor: **Festac ↔ Mile 2 ↔ Yaba**. No login. One-tap reports. Installable PWA.

```mermaid
flowchart LR
  P[Phone PWA<br/>Next.js + Tailwind] -->|poll 15s| API[Next.js Route Handlers]
  P <-->|cache| SW[Service Worker]
  P -->|POST report / vote| API
  API -->|pg Pool| DB[(Postgres + PostGIS)]
  DB -->|score computed at read time| API
```

## Design decisions
- **Direction is stored on the report**, not the stop. Gridlock toward Yaba says nothing about the way back.
- **Ranking score is computed at read time**: `score = 2^(-t/15) * (1 + tanh((confirms - outdated)/3)) * (1.2 if reporter within 300 m else 1)`. `t` = age in minutes. Reports with score < 0.1 or older than 60 min are hidden and archived.
- **Stop status** = status with the highest summed score among active reports.
- **Votes**: composite PK `(report_id, device_id)` guarantees one vote per device; counters are denormalized on `reports`.
- **Rate limiting**: 1 report per device per stop per 5 min, plus a looser cap of 5 per hashed IP per stop (mobile carriers share IPs). It is checked in Postgres, so no Redis is needed at MVP scale.
- **Offline**: Service Worker caches the shell and the last feed (network-first).
- **Polling** every 15 s instead of SSE: simpler, battery-friendly, and works on serverless.

## Run locally
```bash
npm install
cp .env.example .env.local      # fill DATABASE_URL and IP_SALT
npm run seed                    # needs Node 20+
npm run dev
```

## Deploy (Vercel + Supabase)
1. Create a Supabase project. In the SQL editor run `create extension if not exists postgis;` (or just run `npm run seed` against the connection string).
2. Push this repo to GitHub, import it in Vercel.
3. Set env vars `DATABASE_URL` (Supabase pooled connection string) and `IP_SALT` in Vercel.
4. Optional archiving job (Supabase SQL): `select cron.schedule('archive-reports','*/10 * * * *',$$update reports set archived_at=now() where archived_at is null and created_at < now()-interval '60 minutes'$$);` The feed already hides stale reports, so this is housekeeping.

## Known limits / TODO
- Stop coordinates in `db/seed.sql` are approximate placeholders: verify them on OpenStreetMap.
- Half-life (15 min) and proximity radius (300 m) are untested guesses; tune with real data.
- Device ID is a localStorage UUID and can be reset, so it is a speed bump, not real anti-abuse.
- Add Upstash Redis rate limiting if traffic grows. Add tests for the scoring query.
