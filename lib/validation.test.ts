import { test } from "node:test";
import assert from "node:assert/strict";
import { ReportBody, resolveLevel, TRAFFIC_LEVELS, VoteBody, ReportId } from "./validation.ts";

const STOP = "3f2b8c1e-5a6d-4e7f-9a1b-2c3d4e5f6a7b";
const ok = (extra: object = {}) => ({ stop_id: STOP, direction: 1, traffic_level: "heavy", ...extra });
const accepts = (b: object) => ReportBody.safeParse(b).success;

test("all five traffic levels are accepted", () => {
  for (const l of TRAFFIC_LEVELS) assert.ok(accepts(ok({ traffic_level: l })), l);
  assert.equal(TRAFFIC_LEVELS.length, 5);
});

test("unsupported traffic levels are rejected", () => {
  assert.equal(accepts(ok({ traffic_level: "gridlock" })), false);
  assert.equal(accepts(ok({ traffic_level: "HEAVY" })), false);
  assert.equal(accepts(ok({ traffic_level: "" })), false);
});

test("exactly one of traffic_level or legacy status is required", () => {
  assert.equal(accepts({ stop_id: STOP, direction: 1 }), false);
  assert.equal(accepts(ok({ status: "no_queue" })), false);
  assert.ok(accepts({ stop_id: STOP, direction: 1, status: "no_queue" }));
});

test("legacy statuses map to the same levels as the migration", () => {
  const level = (status: string) => resolveLevel(ReportBody.parse({ stop_id: STOP, direction: 1, status }));
  assert.equal(level("no_queue"), "free_flowing");
  assert.equal(level("moving_fast"), "free_flowing");
  assert.equal(level("long_queue"), "moderate");
  assert.equal(level("heavy_gridlock"), "heavy");
  assert.equal(level("fare_hike"), null);
});

test("incidents: valid categories, none, and invalid", () => {
  for (const c of ["accident", "roadworks", "flooding", "other"]) assert.ok(accepts(ok({ incident_category: c })), c);
  assert.ok(accepts(ok()));                                         // no incident
  assert.equal(accepts(ok({ incident_category: "meteor" })), false);
  assert.equal(accepts(ok({ incident_category: "none" })), false);  // "no incident" means leaving it out
});

test("incident description is optional, limited, and needs a category", () => {
  assert.ok(accepts(ok({ incident_category: "accident" })));
  assert.ok(accepts(ok({ incident_category: "accident", incident_description: "x".repeat(140) })));
  assert.equal(accepts(ok({ incident_category: "accident", incident_description: "x".repeat(141) })), false);
  assert.equal(accepts(ok({ incident_description: "lorry broke down" })), false);
  const parsed = ReportBody.parse(ok({ incident_category: "flooding", incident_description: "  deep water  " }));
  assert.equal(parsed.incident_description, "deep water"); // trimmed
});

test("location is optional, but lat and lng come as a pair and in range", () => {
  assert.ok(accepts(ok()));
  assert.ok(accepts(ok({ lat: 6.46, lng: 3.28, accuracy_m: 20 })));
  assert.equal(accepts(ok({ lat: 6.46 })), false);
  assert.equal(accepts(ok({ lat: 91, lng: 3.28 })), false);
  assert.equal(accepts(ok({ lat: 6.46, lng: 181 })), false);
});

test("other fields are limited, and unknown fields are rejected", () => {
  assert.equal(accepts(ok({ direction: 2 })), false);
  assert.equal(accepts(ok({ stop_id: "not-a-uuid" })), false);
  assert.equal(accepts(ok({ fare_ngn: 100001 })), false);
  assert.equal(accepts(ok({ fare_ngn: 12.5 })), false);
  assert.ok(accepts(ok({ fare_ngn: 800 })));
  assert.equal(accepts(ok({ note: "x".repeat(101) })), false);
  assert.equal(accepts(ok({ reporter_geom: "POINT(1 1)" })), false);
  assert.equal(accepts(ok({ device_id: STOP })), false);
});

test("votes: only 1 and -1 are valid, nothing extra", () => {
  assert.ok(VoteBody.safeParse({ value: 1 }).success);
  assert.ok(VoteBody.safeParse({ value: -1 }).success);
  for (const bad of [{ value: 0 }, { value: 2 }, { value: "1" }, { value: "up" }, {}, { value: 1, report_id: "x" }, null])
    assert.equal(VoteBody.safeParse(bad).success, false, JSON.stringify(bad));
  assert.ok(ReportId.safeParse(STOP).success);
  assert.equal(ReportId.safeParse("abc").success, false);
});
