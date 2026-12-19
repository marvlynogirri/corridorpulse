-- Stage 1, step A: a fresh safety copy of the two tables the Stage 1 migration changes.
-- Safe to run more than once: if the copies already exist they are kept as they are (the first copy is the useful one).
-- The reports and votes tables are not changed by Stage 1, so they are not copied here.
BEGIN;

CREATE TABLE IF NOT EXISTS bak_s1_corridors AS TABLE corridors;
CREATE TABLE IF NOT EXISTS bak_s1_stops     AS TABLE stops;

ALTER TABLE bak_s1_corridors ENABLE ROW LEVEL SECURITY;
ALTER TABLE bak_s1_stops     ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bak_s1_corridors, bak_s1_stops FROM anon, authenticated;

COMMIT;
