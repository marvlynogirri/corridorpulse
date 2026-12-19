-- Undo for Stage 1. Only removes what 002_route_discovery.sql added. Existing data is not touched.
-- Switch the app back to the old feed code BEFORE running this, because the new feed reads route_stops.
-- pg_trgm is left installed: it is harmless, and nothing needs removing.
BEGIN;

DROP TRIGGER IF EXISTS stops_mirror_route_trg ON stops;
DROP TRIGGER IF EXISTS stops_set_slug_trg ON stops;
DROP FUNCTION IF EXISTS public.stops_mirror_route();
DROP FUNCTION IF EXISTS public.stops_set_slug();

DROP TABLE IF EXISTS route_stops;

ALTER TABLE stops
  DROP COLUMN IF EXISTS slug,
  DROP COLUMN IF EXISTS area,
  DROP COLUMN IF EXISTS aliases;

ALTER TABLE corridors
  DROP COLUMN IF EXISTS description,
  DROP COLUMN IF EXISTS is_active,
  DROP COLUMN IF EXISTS sort_order,
  DROP COLUMN IF EXISTS aliases;

COMMIT;
