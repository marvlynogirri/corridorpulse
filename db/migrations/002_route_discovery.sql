-- Stage 1 (expand only): routes become ordered collections of stops, and stops get stable URLs.
-- Additive and safe to run twice. Nothing is dropped. reports and report_votes are NOT touched.
-- Run this BEFORE deploying the new feed code. The old feed code keeps working on the migrated database.
BEGIN;

-- 1. Safety copies of the only two tables this migration changes (locked down like every other table)
CREATE TABLE IF NOT EXISTS stops_backup_v2 AS TABLE stops;
CREATE TABLE IF NOT EXISTS corridors_backup_v2 AS TABLE corridors;
ALTER TABLE stops_backup_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE corridors_backup_v2 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE stops_backup_v2, corridors_backup_v2 FROM anon, authenticated;

-- 2. Routes: the corridors table stays, and the app calls its rows "routes"
ALTER TABLE corridors
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS is_active  boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order int     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS aliases    text[]  NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- 3. Stops: independent identity (slug for URLs, optional area, spelling variants, on/off switch)
ALTER TABLE stops
  ADD COLUMN IF NOT EXISTS slug      text,
  ADD COLUMN IF NOT EXISTS area      text,
  ADD COLUMN IF NOT EXISTS aliases   text[]  NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- 4. Slugs: "Mile 2 Bridge" becomes "mile-2-bridge"
CREATE OR REPLACE FUNCTION cp_slugify(t text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_catalog AS $$
  SELECT trim(both '-' from lower(regexp_replace(t, '[^a-zA-Z0-9]+', '-', 'g')))
$$;

-- Not needed by anyone but the database itself, so it is not callable through the public API
REVOKE EXECUTE ON FUNCTION cp_slugify(text) FROM PUBLIC, anon, authenticated;

UPDATE stops s SET slug = x.slug
FROM (
  SELECT id, base || CASE WHEN rn > 1 THEN '-' || rn ELSE '' END AS slug
  FROM (SELECT id, COALESCE(NULLIF(cp_slugify(name), ''), 'stop') AS base,
               row_number() OVER (PARTITION BY COALESCE(NULLIF(cp_slugify(name), ''), 'stop') ORDER BY id) AS rn
        FROM stops WHERE slug IS NULL) t
) x
WHERE s.id = x.id;

ALTER TABLE stops ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS stops_slug_key ON stops (slug);

-- A stop inserted without a slug (seed file, manual SQL) gets one automatically
CREATE OR REPLACE FUNCTION cp_stops_before_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_catalog AS $$
DECLARE base text; candidate text; n int := 1;
BEGIN
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    base := COALESCE(NULLIF(cp_slugify(NEW.name), ''), 'stop');
    candidate := base;
    WHILE EXISTS (SELECT 1 FROM stops WHERE slug = candidate) LOOP
      n := n + 1; candidate := base || '-' || n;
    END LOOP;
    NEW.slug := candidate;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cp_stops_before_insert ON stops;
CREATE TRIGGER cp_stops_before_insert BEFORE INSERT ON stops FOR EACH ROW EXECUTE FUNCTION cp_stops_before_insert();

-- 5. route_stops: which stops a route visits, in order. A stop can be on many routes.
--    position: gapped (10, 20, 30...) so a stop can be inserted between two others without renumbering.
--    travel_sign: 1 = the route travels through the stop in the stop's own forward direction, -1 = the opposite way.
CREATE TABLE IF NOT EXISTS route_stops (
  route_id    uuid     NOT NULL REFERENCES corridors(id) ON DELETE CASCADE,
  stop_id     uuid     NOT NULL REFERENCES stops(id)     ON DELETE CASCADE,
  position    int      NOT NULL CHECK (position > 0),
  travel_sign smallint NOT NULL DEFAULT 1 CHECK (travel_sign IN (1, -1)),
  PRIMARY KEY (route_id, stop_id),
  UNIQUE (route_id, position)
);
CREATE INDEX IF NOT EXISTS route_stops_stop_idx ON route_stops (stop_id);
ALTER TABLE route_stops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE route_stops FROM anon, authenticated;

-- Each existing stop becomes a member of its own corridor, in its existing order
INSERT INTO route_stops (route_id, stop_id, position, travel_sign)
SELECT corridor_id, id, seq_order * 10, 1 FROM stops
ON CONFLICT DO NOTHING;

-- While old code paths still insert stops directly (seed file, manual SQL), keep route_stops in step
CREATE OR REPLACE FUNCTION cp_stops_after_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_catalog AS $$
BEGIN
  INSERT INTO route_stops (route_id, stop_id, position, travel_sign)
  VALUES (NEW.corridor_id, NEW.id, NEW.seq_order * 10, 1)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cp_stops_after_insert ON stops;
CREATE TRIGGER cp_stops_after_insert AFTER INSERT ON stops FOR EACH ROW EXECUTE FUNCTION cp_stops_after_insert();

-- 6. One known spelling variant (it appears in the product plan); more can be added later
UPDATE stops SET aliases = ARRAY['Festac First Gate'] WHERE name = 'Festac 1st Gate' AND aliases = '{}';

-- 7. Search support for a later stage. Only installed if the database offers it (yours does: version 1.6).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
      CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
    ELSE
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
    END IF;
  ELSE
    RAISE NOTICE 'pg_trgm is not available on this database; skipped (needed later for search)';
  END IF;
END $$;

COMMIT;
