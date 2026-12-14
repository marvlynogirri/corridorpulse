-- Coordinates are APPROXIMATE placeholders. Verify each on openstreetmap.org and adjust.
INSERT INTO corridors (slug, name) VALUES ('festac-yaba', 'Festac ↔ Mile 2 ↔ Yaba') ON CONFLICT (slug) DO NOTHING;
INSERT INTO stops (corridor_id, name, seq_order, geom)
SELECT c.id, v.name, v.seq, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography
FROM corridors c, (VALUES
  ('Festac 1st Gate',  1, 6.4672, 3.2790),
  ('Apple Junction',   2, 6.4640, 3.2980),
  ('Mile 2 Bridge',    3, 6.4640, 3.3130),
  ('Costain',          4, 6.4930, 3.3570),
  ('Yaba Terminal',    5, 6.5150, 3.3720)
) AS v(name, seq, lat, lng)
WHERE c.slug = 'festac-yaba'
ON CONFLICT (corridor_id, seq_order) DO NOTHING;
