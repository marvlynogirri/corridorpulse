-- Stage 0: lock down the Supabase Data API. The app connects directly as the table owner, which bypasses RLS.
ALTER TABLE corridors    ENABLE ROW LEVEL SECURITY;
ALTER TABLE stops        ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports      ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE corridors, stops, reports, report_votes FROM anon, authenticated;
