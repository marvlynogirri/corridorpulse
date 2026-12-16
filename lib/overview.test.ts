import { test } from "node:test";
import assert from "node:assert/strict";
import { corridorOverview } from "./overview.ts";
import type { Stop } from "./shared.ts";

const stop = (name: string, sum: Partial<NonNullable<Stop["summary"]>> | null): Stop => ({
  id: name, name, lat: 0, lng: 0, reports: [],
  summary: sum ? { level: "light", credibility: "NEW", report_count: 1, last_updated_at: "", last_updated_age_min: 5, incident: null, ...sum } : null,
});

test("no stops or no reports: honest empty overview", () => {
  const o = corridorOverview([stop("A", null), stop("B", null)]);
  assert.equal(o.worst, null);
  assert.equal(o.latestAgeMin, null);
  assert.equal(o.totalReports, 0);
  assert.equal(o.stopsWithReports, 0);
  assert.equal(o.totalStops, 2);
  assert.equal(corridorOverview([]).totalStops, 0);
});

test("worst level wins, with its stop name and credibility", () => {
  const o = corridorOverview([stop("A", { level: "light" }), stop("B", { level: "standstill", credibility: "COMMUNITY_CONFIRMED" }), stop("C", { level: "heavy" })]);
  assert.deepEqual(o.worst, { level: "standstill", stopName: "B", credibility: "COMMUNITY_CONFIRMED" });
});

test("a tie on severity goes to the fresher stop", () => {
  const o = corridorOverview([stop("A", { level: "heavy", last_updated_age_min: 30 }), stop("B", { level: "heavy", last_updated_age_min: 2 })]);
  assert.equal(o.worst?.stopName, "B");
});

test("counts, latest update and incidents come from the real summaries", () => {
  const o = corridorOverview([
    stop("A", { report_count: 3, last_updated_age_min: 9, incident: { category: "accident", description: null, age_min: 4, credibility: "NEW" } }),
    stop("B", { report_count: 2, last_updated_age_min: 4 }),
    stop("C", null),
  ]);
  assert.equal(o.totalReports, 5);
  assert.equal(o.stopsWithReports, 2);
  assert.equal(o.totalStops, 3);
  assert.equal(o.latestAgeMin, 4);
  assert.equal(o.incidents, 1);
});

test("old fare-only stops (no level) count as reports but never invent a worst level", () => {
  const o = corridorOverview([stop("A", { level: null, report_count: 1 })]);
  assert.equal(o.worst, null);
  assert.equal(o.totalReports, 1);
});
