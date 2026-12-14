-- Stage 1: additive migration for Traffic Intelligence (V2 feature 1).
-- Nothing is dropped. The legacy "status" column stays. The current app keeps working unchanged.
BEGIN;

CREATE TABLE IF NOT EXISTS reports_backup_v1 AS TABLE reports;
ALTER TABLE reports_backup_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE reports_backup_v1 FROM anon, authenticated;

DO $$ BEGIN CREATE TYPE traffic_level AS ENUM ('free_flowing','light','moderate','heavy','standstill');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE incident_category AS ENUM ('accident','roadworks','flooding','other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE location_status AS ENUM ('verified_nearby','too_far','unavailable');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS traffic_level         traffic_level,
  ADD COLUMN IF NOT EXISTS incident_category     incident_category,
  ADD COLUMN IF NOT EXISTS incident_description  varchar(140),
  ADD COLUMN IF NOT EXISTS location_status       location_status NOT NULL DEFAULT 'unavailable',
  ADD COLUMN IF NOT EXISTS gps_accuracy_m        real;

ALTER TABLE reports ALTER COLUMN status DROP NOT NULL;

UPDATE reports SET traffic_level = (CASE status::text
    WHEN 'no_queue'       THEN 'free_flowing'
    WHEN 'moving_fast'    THEN 'free_flowing'
    WHEN 'long_queue'     THEN 'moderate'
    WHEN 'heavy_gridlock' THEN 'heavy'
    ELSE NULL END)::traffic_level
WHERE traffic_level IS NULL;

UPDATE reports SET location_status = (CASE WHEN distance_m <= 300 THEN 'verified_nearby' ELSE 'too_far' END)::location_status
WHERE distance_m IS NOT NULL AND location_status = 'unavailable';

COMMIT;
