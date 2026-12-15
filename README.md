# CorridorPulse

A mobile-first, crowdsourced traffic and transit tracker for one commuter corridor in Lagos: **Festac Town ↔ Mile 2 ↔ Yaba**.
Anyone can open the page and see live conditions at five stops without signing up. Commuters report what they see, and other commuters confirm or correct those reports. Recent, confirmed reports rise to the top, and old reports fade out.

**Status:** runs locally against a Supabase (Postgres + PostGIS) database. It is not deployed yet. The stop coordinates are approximate.

## What it does

- **Live stop cards** for Festac 1st Gate, Apple Junction, Mile 2 Bridge, Costain and Yaba Terminal, in either direction.
- **Four-step report form:** stop and traffic level, optional incident, optional fare and note, optional location.
- **Traffic levels:** Free Flowing, Light, Moderate, Heavy, Standstill. Colour is always shown together with its text label.
- **Incidents:** Accident, Roadworks, Flooding, Other. Description is limited to 140 characters. A plain note is limited to 100.
- **Credibility labels:** every report is NEW, COMMUNITY CONFIRMED, CONFLICTING or OUTDATED. Traffic severity and credibility are separate questions.
- **Community voting:** "Still accurate" and "Outdated". Voting rules are enforced on the server.
- **Map view** (Leaflet + OpenStreetMap) with a text legend.
- **Offline support:** a service worker caches the app shell and the last feed. The page shows a "Data as of" time so stale data is visible.
- **Honest empty state:** a stop with no current reports says so. Nothing is guessed.

## Architecture

```mermaid
flowchart LR
  A[Phone browser<br/>Next.js page + service worker] -->|GET feed every 15 s| B[Route handlers<br/>/api/corridors/slug/feed]
  A -->|POST report| C[/api/reports]
  A -->|POST vote| D[/api/reports/id/vote]
  B --> E[(Postgres + PostGIS<br/>Supabase)]
  C --> E
  D --> E
  B --> F[lib/summary.ts + lib/credibility.ts<br/>pure scoring functions]
```

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS. The feed is polled every 15 seconds while the tab is visible.
- **Backend:** Next.js route handlers using `pg` with `DATABASE_URL`, and `zod` for input validation.
- **Database:** Postgres with PostGIS. PostGIS computes the distance from a reporter to a stop.
- **Scoring is computed when the feed is read, not stored.** The score changes every minute, so storing it would mean constant writes. Only vote counters are stored on each report.
- **Pure functions:** the scoring, label and voting rules live in `lib/credibility.ts`, `lib/summary.ts` and `lib/voting.ts` with no database access, so they are unit tested directly.

## Credibility rules

```
score = 2^(-age / 15) × (1 + tanh((confirms − outdated) / 3)) × locationFactor
```

- **Freshness:** the score halves every 15 minutes.
- **Votes:** a bounded multiplier between 0 and 2, so a group of voters cannot push a score up without limit.
- **Location:** ×1.2 only when the reporter was within 300 m of the stop and the GPS accuracy was 100 m or better. Being far away or having no GPS is never a penalty.
- **Labels, checked in order:** OUTDATED if 60+ minutes old, score below 0.1, or outdated votes beat confirms by 2 or more. COMMUNITY CONFIRMED if confirms beat outdated votes by 2 or more. CONFLICTING if both kinds of vote exist. Otherwise NEW. One vote is never enough.
- **Stop headline:** the traffic level with the highest total score across current reports. Ties go to the most recent report.

All thresholds are in the `CRED` block at the top of `lib/credibility.ts`. They are judgment calls and have not been validated against real Lagos traffic.

## API

All requests need an `x-device-id` header (a random UUID the browser keeps in localStorage).

| Method and path | Purpose |
| --- | --- |
| `GET /api/corridors/[slug]/feed?dir=1` or `dir=-1` | Stops with a summary and current scored reports |
| `POST /api/reports` | Submit a report. Unknown fields are rejected with a 400 |
| `POST /api/reports/[id]/vote` | Body `{ "value": 1 }` or `{ "value": -1 }` |

Report body: `stop_id`, `direction` (1 or -1), `traffic_level`, and optionally `incident_category`, `incident_description`, `note`, `fare_ngn` (whole naira, 0 to 100000), `lat`, `lng` and `accuracy_m`. The server still accepts the old `status` field from before V2, and maps it to a traffic level.

## Anti-abuse rules

- 1 report per device per stop every 5 minutes, and at most 5 per hashed IP per stop every 5 minutes (mobile networks often share one IP).
- No voting on your own report (403). No voting on a report older than 60 minutes or archived (409).
- At most 20 votes per device in 10 minutes (429). One vote per device per report is enforced by the database primary key, and changing your vote replaces it.

## Privacy

- A reporter's coordinates are used once to calculate the distance to the stop. For new reports only the distance, a location status and the GPS accuracy are stored.
- IP addresses are stored only as salted hashes.
- Row Level Security is enabled with no policies on every table, and access for the public `anon` and `authenticated` roles is revoked (`db/migrations/000_enable_rls.sql`). The app connects directly to the database, so it is not affected.

## Known limitations

- Device identity is a random ID in the browser. Clearing browser data creates a new identity, so "independent users" is only approximated.
- Location is supplied by the client and can be faked. It is a small bonus, not proof.
- The rate-limit check and the insert are not atomic, so two simultaneous requests could both pass.
- Reports older than 60 minutes are hidden by the feed query. `archived_at` is only set if you schedule an archive job, which this repository does not include.
- Reports created before V2 may still hold exact coordinates in the database.
- Scoring thresholds are untested guesses.

## Run it locally

Requirements: Node 20 or newer, and a Supabase (or other Postgres with PostGIS) database.

```bash
npm install
cp .env.example .env.local     # on Windows PowerShell: copy .env.example .env.local
# edit .env.local: set DATABASE_URL and IP_SALT (random text)
npm run seed                   # creates the tables and the five stops
node --env-file=.env.local db/run-sql.mjs db/migrations/000_enable_rls.sql
node --env-file=.env.local db/run-sql.mjs db/migrations/001_traffic_intelligence.sql
npm run dev                    # http://localhost:3000
```

Never commit `.env.local`. It contains your database password.

## Tests

```bash
npm test               # unit tests for credibility, validation, voting and summaries
npx tsc --noEmit       # type check
npm run build          # production build
# with `npm run dev` running in another window:
npm run smoke          # report submission against the real API and database
npm run smoke:votes    # voting rules
npm run smoke:feed     # feed output
```

The smoke tests create real reports in your database, which fade from the app within an hour. If one is refused with a 429, wait 5 minutes and run it again.

## Project layout

```
app/                 pages and API route handlers
components/          ReportDrawer (four-step form), MapView
lib/                 credibility, summary, validation, voting, shared types, db, server helpers
db/                  schema.sql, seed.sql, migrations/, run-sql.mjs
public/              service worker, manifest, icons
scripts/             smoke tests
```

## Deploying

Not done yet. The app needs two environment variables on the host: `DATABASE_URL` (a Supabase connection string that works from the host's network) and `IP_SALT`.
