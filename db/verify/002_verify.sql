-- READ-ONLY checks for Stage 1. Run each statement on its own in the Supabase SQL Editor.

-- V1. Counts and integrity. Expected: stops 5, route_stops 5, then four zeros, then 5 and 1 backed up.
SELECT (SELECT count(*) FROM stops) AS stops,
       (SELECT count(*) FROM route_stops) AS route_stops,
       (SELECT count(*) FROM stops WHERE slug IS NULL) AS stops_without_slug,
       (SELECT count(*) FROM stops s WHERE NOT EXISTS (SELECT 1 FROM route_stops rs WHERE rs.stop_id = s.id)) AS stops_in_no_route,
       (SELECT count(*) FROM route_stops rs JOIN stops s ON s.id = rs.stop_id WHERE rs.route_id <> s.corridor_id) AS differs_from_home_corridor,
       (SELECT count(*) FROM route_stops rs JOIN stops s ON s.id = rs.stop_id WHERE rs.position <> s.seq_order * 10) AS differs_in_order,
       (SELECT count(*) FROM stops_backup_v2) AS stops_backed_up,
       (SELECT count(*) FROM corridors_backup_v2) AS corridors_backed_up;

-- V2. What each route now contains, in order.
SELECT c.slug AS route, rs.position, s.slug AS stop_slug, s.name, rs.travel_sign, s.aliases
FROM route_stops rs JOIN corridors c ON c.id = rs.route_id JOIN stops s ON s.id = rs.stop_id
ORDER BY c.slug, rs.position;

-- V3. Security of the new tables. Expected: rls_on true everywhere, public_api_privileges empty (null).
SELECT c.relname AS tbl, c.relrowsecurity AS rls_on,
       (SELECT string_agg(DISTINCT g.privilege_type, ', ') FROM information_schema.role_table_grants g
         WHERE g.table_schema = 'public' AND g.table_name = c.relname AND g.grantee IN ('anon', 'authenticated')) AS public_api_privileges
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
  AND c.relname IN ('corridors', 'stops', 'reports', 'report_votes', 'reports_backup_v1', 'route_stops', 'stops_backup_v2', 'corridors_backup_v2')
ORDER BY 1;

-- V4. Proof that reports and votes were not touched. Run BEFORE and AFTER the migration: the two results must be identical.
SELECT (SELECT count(*) FROM reports) AS reports,
       (SELECT md5(string_agg(id::text || ':' || confirms || ':' || outdated || ':' || created_at::text, ',' ORDER BY id)) FROM reports) AS reports_checksum,
       (SELECT count(*) FROM report_votes) AS votes,
       (SELECT md5(string_agg(report_id::text || device_id::text || value::text, ',' ORDER BY report_id, device_id)) FROM report_votes) AS votes_checksum;

-- V5. Extensions. Expected: postgis, and pg_trgm now installed.
SELECT extname, extversion, (SELECT nspname FROM pg_namespace WHERE oid = extnamespace) AS in_schema
FROM pg_extension WHERE extname IN ('postgis', 'pg_trgm') ORDER BY 1;
