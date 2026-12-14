CREATE EXTENSION IF NOT EXISTS postgis;
DO $$ BEGIN CREATE TYPE report_status AS ENUM ('no_queue','long_queue','heavy_gridlock','moving_fast','fare_hike');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS corridors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL
);
CREATE TABLE IF NOT EXISTS stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  corridor_id uuid NOT NULL REFERENCES corridors ON DELETE CASCADE,
  name text NOT NULL,
  seq_order int NOT NULL,
  geom geography(Point,4326) NOT NULL,
  UNIQUE (corridor_id, seq_order)
);
CREATE INDEX IF NOT EXISTS stops_geom_gix ON stops USING GIST (geom);
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stop_id uuid NOT NULL REFERENCES stops ON DELETE CASCADE,
  direction smallint NOT NULL CHECK (direction IN (1,-1)),
  status report_status NOT NULL,
  fare_ngn int CHECK (fare_ngn BETWEEN 0 AND 100000),
  note varchar(100),
  reporter_geom geography(Point,4326),
  distance_m real,
  device_id uuid NOT NULL,
  ip_hash text NOT NULL,
  confirms int NOT NULL DEFAULT 0,
  outdated int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX IF NOT EXISTS reports_active_idx ON reports (stop_id, direction, created_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS reports_ratelimit_idx ON reports (device_id, stop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_ip_idx ON reports (ip_hash, stop_id, created_at DESC);
CREATE TABLE IF NOT EXISTS report_votes (
  report_id uuid REFERENCES reports ON DELETE CASCADE,
  device_id uuid NOT NULL,
  value smallint NOT NULL CHECK (value IN (1,-1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, device_id)
);
