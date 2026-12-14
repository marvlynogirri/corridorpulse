import { test } from "node:test";
import assert from "node:assert/strict";
import { CRED, classifyLocation, locationFactor, score, credibilityLabel, isCurrent, type ReportSignals } from "./credibility.ts";

const base: ReportSignals = { ageMin: 0, confirms: 0, outdated: 0, locationStatus: "unavailable" };
const make = (o: Partial<ReportSignals>): ReportSignals => ({ ...base, ...o });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not close to ${b}`);

test("freshness: score halves every 15 minutes", () => {
  near(score(make({ ageMin: 0 })), 1);
  near(score(make({ ageMin: 15 })), 0.5);
  near(score(make({ ageMin: 30 })), 0.25);
});

test("votes move the score up and down, with diminishing returns", () => {
  near(score(make({ confirms: 3 })), 1 + Math.tanh(1));
  near(score(make({ outdated: 3 })), 1 + Math.tanh(-1));
  assert.ok(score(make({ confirms: 50 })) < 2); // can never reach 2
});

test("location: bonus only when nearby with a usable GPS fix", () => {
  assert.equal(locationFactor("verified_nearby", 20), CRED.LOCATION_BONUS);
  assert.equal(locationFactor("verified_nearby", null), CRED.LOCATION_BONUS); // older reports had no accuracy
  assert.equal(locationFactor("verified_nearby", 500), 1);  // vague GPS fix
  assert.equal(locationFactor("too_far", 10), 1);            // far is not a penalty
  assert.equal(locationFactor("unavailable"), 1);            // no GPS is not a penalty
});

test("classifyLocation uses the 300 m threshold", () => {
  assert.equal(classifyLocation(null), "unavailable");
  assert.equal(classifyLocation(undefined), "unavailable");
  assert.equal(classifyLocation(NaN), "unavailable");
  assert.equal(classifyLocation(300), "verified_nearby");
  assert.equal(classifyLocation(300.1), "too_far");
});

test("location bonus cannot overpower strong contradicting votes", () => {
  const nearbyButContradicted = make({ locationStatus: "verified_nearby", gpsAccuracyM: 10, outdated: 3 });
  const noGpsNoVotes = make({});
  assert.ok(score(nearbyButContradicted) < score(noGpsNoVotes));
  assert.equal(credibilityLabel(nearbyButContradicted), "OUTDATED");
});

test("labels: one vote is never enough to confirm", () => {
  assert.equal(credibilityLabel(make({})), "NEW");
  assert.equal(credibilityLabel(make({ confirms: 1 })), "NEW");
  assert.equal(credibilityLabel(make({ outdated: 1 })), "NEW");
});

test("labels: confirmed, conflicting, outdated-by-votes", () => {
  assert.equal(credibilityLabel(make({ confirms: 2 })), "COMMUNITY_CONFIRMED");
  assert.equal(credibilityLabel(make({ confirms: 3, outdated: 1 })), "COMMUNITY_CONFIRMED");
  assert.equal(credibilityLabel(make({ confirms: 2, outdated: 1 })), "CONFLICTING");
  assert.equal(credibilityLabel(make({ confirms: 1, outdated: 1 })), "CONFLICTING");
  assert.equal(credibilityLabel(make({ outdated: 2 })), "OUTDATED");
  assert.equal(credibilityLabel(make({ confirms: 1, outdated: 3 })), "OUTDATED");
});

test("labels: age expiry", () => {
  assert.equal(credibilityLabel(make({ ageMin: 49 })), "NEW");       // score about 0.104
  assert.equal(credibilityLabel(make({ ageMin: 50 })), "OUTDATED");  // score about 0.099
  // a well-confirmed report lasts longer, but never past the hard 60 min cap
  assert.equal(credibilityLabel(make({ ageMin: 55, confirms: 5 })), "COMMUNITY_CONFIRMED");
  assert.equal(credibilityLabel(make({ ageMin: 60, confirms: 5 })), "OUTDATED");
});

test("isCurrent follows the label", () => {
  assert.equal(isCurrent(make({ ageMin: 10 })), true);
  assert.equal(isCurrent(make({ ageMin: 70 })), false);
});

test("bad input does not crash or inflate scores", () => {
  const weird = make({ ageMin: NaN, confirms: -5, outdated: NaN });
  near(score(weird), 1);
  assert.equal(credibilityLabel(weird), "NEW");
});
