import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeStop, type FeedReport } from "./summary.ts";

let n = 0;
const rep = (o: Partial<FeedReport> = {}): FeedReport => ({
  id: `r${++n}`, traffic_level: "moderate", incident_category: null, incident_description: null, fare_ngn: null, note: null,
  created_at: "2026-12-15T10:00:00.000Z", age_min: 0, confirms: 0, outdated: 0, location_status: "unavailable", gps_accuracy_m: null, ...o,
});

test("no reports: honest empty state, nothing invented", () => {
  const r = summarizeStop([]);
  assert.equal(r.summary, null);
  assert.deepEqual(r.reports, []);
});

test("only expired reports: also an empty state", () => {
  assert.equal(summarizeStop([rep({ age_min: 70 }), rep({ age_min: 55 })]).summary, null); // 55 min, no votes: score about 0.08
});

test("one fresh report becomes the summary", () => {
  const { summary } = summarizeStop([rep({ traffic_level: "heavy", age_min: 4.4 })]);
  assert.equal(summary?.level, "heavy");
  assert.equal(summary?.credibility, "NEW");
  assert.equal(summary?.report_count, 1);
  assert.equal(summary?.last_updated_age_min, 4);
  assert.equal(summary?.incident, null);
});

test("headline level is the level with the highest total score", () => {
  // two 30-minute-old heavy reports (0.25 each) lose to one fresh light report (1.0)
  const a = summarizeStop([rep({ traffic_level: "heavy", age_min: 30 }), rep({ traffic_level: "heavy", age_min: 30 }), rep({ traffic_level: "light", age_min: 0 })]);
  assert.equal(a.summary?.level, "light");
  // three fresh heavy reports beat one fresh light report
  const b = summarizeStop([rep({ traffic_level: "heavy", age_min: 5 }), rep({ traffic_level: "heavy", age_min: 5 }), rep({ traffic_level: "heavy", age_min: 5 }), rep({ traffic_level: "light", age_min: 0 })]);
  assert.equal(b.summary?.level, "heavy");
});

test("credibility is separate from severity", () => {
  const standstillUnconfirmed = summarizeStop([rep({ traffic_level: "standstill" })]).summary;
  assert.equal(standstillUnconfirmed?.level, "standstill");
  assert.equal(standstillUnconfirmed?.credibility, "NEW");
  const freeConfirmed = summarizeStop([rep({ traffic_level: "free_flowing", confirms: 3 })]).summary;
  assert.equal(freeConfirmed?.level, "free_flowing");
  assert.equal(freeConfirmed?.credibility, "COMMUNITY_CONFIRMED");
});

test("reports voted outdated drop out of the summary and the list", () => {
  const dead = rep({ traffic_level: "standstill", outdated: 2 });
  const live = rep({ traffic_level: "light" });
  const { summary, reports } = summarizeStop([dead, live]);
  assert.equal(summary?.level, "light");
  assert.equal(summary?.report_count, 1);
  assert.deepEqual(reports.map((r) => r.id), [live.id]);
});

test("conflicting reports stay visible with the CONFLICTING label", () => {
  const { reports } = summarizeStop([rep({ confirms: 2, outdated: 1 })]);
  assert.equal(reports[0].credibility, "CONFLICTING");
});

test("reports come back best score first", () => {
  const old = rep({ age_min: 20 }), fresh = rep({ age_min: 1 }), voted = rep({ age_min: 20, confirms: 3 });
  const { reports } = summarizeStop([old, fresh, voted]);
  assert.deepEqual(reports.map((r) => r.id), [fresh.id, voted.id, old.id]);
});

test("incident: most recent current incident is shown, expired ones are not", () => {
  const older = rep({ age_min: 20, incident_category: "roadworks", incident_description: "lane closed" });
  const newer = rep({ age_min: 3, incident_category: "accident", incident_description: "lorry across lanes" });
  const s = summarizeStop([older, newer, rep({ age_min: 1 })]).summary;
  assert.equal(s?.incident?.category, "accident");
  assert.equal(s?.incident?.description, "lorry across lanes");
  assert.equal(s?.incident?.age_min, 3);
  const expired = summarizeStop([rep({ age_min: 65, incident_category: "flooding" }), rep({ age_min: 2 })]).summary;
  assert.equal(expired?.incident, null);
});

test("old fare-hike rows have no level: counted as reports, but they never invent a headline", () => {
  const s = summarizeStop([rep({ traffic_level: null, fare_ngn: 1500 })]).summary;
  assert.equal(s?.report_count, 1);
  assert.equal(s?.level, null);
  assert.equal(s?.credibility, null);
});
