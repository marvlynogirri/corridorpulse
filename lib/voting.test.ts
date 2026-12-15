import { test } from "node:test";
import assert from "node:assert/strict";
import { voteDenial, VOTE_LIMIT } from "./voting.ts";

const A = "3f2b8c1e-5a6d-4e7f-9a1b-2c3d4e5f6a7b";
const B = "9d8c7b6a-1111-4222-8333-444455556666";
const ctx = (o = {}) => ({ reportDeviceId: A, voterDeviceId: B, ageMin: 5, archived: false, ...o });

test("a normal vote from another device on a fresh report is allowed", () => {
  assert.equal(voteDenial(ctx()), null);
});

test("voting on your own report is denied, even if the id is written in capitals", () => {
  assert.equal(voteDenial(ctx({ voterDeviceId: A })), "own_report");
  assert.equal(voteDenial(ctx({ voterDeviceId: A.toUpperCase() })), "own_report");
});

test("expired and archived reports cannot be voted on", () => {
  assert.equal(voteDenial(ctx({ ageMin: 59.9 })), null);
  assert.equal(voteDenial(ctx({ ageMin: 60 })), "expired");
  assert.equal(voteDenial(ctx({ archived: true })), "expired");
  assert.equal(voteDenial(ctx({ ageMin: NaN })), "expired");
});

test("own-report check comes before the expiry check", () => {
  assert.equal(voteDenial(ctx({ voterDeviceId: A, ageMin: 90 })), "own_report");
});

test("vote limit is a sensible positive number", () => {
  assert.ok(VOTE_LIMIT.MAX_VOTES > 0 && VOTE_LIMIT.WINDOW_MIN > 0);
});
