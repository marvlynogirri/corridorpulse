// Rules for who may vote on a report. Pure functions: no database, easy to test.
import { CRED } from "./credibility.ts";

export const VOTE_LIMIT = { MAX_VOTES: 20, WINDOW_MIN: 10 } as const; // per device; a guess, tune with real use

export type VoteDenial = "own_report" | "expired";

export interface VoteContext {
  reportDeviceId: string;
  voterDeviceId: string;
  ageMin: number;
  archived: boolean;
}

export function voteDenial(c: VoteContext): VoteDenial | null {
  // Compare in lower case: a UUID written in capitals is still the same device.
  if (c.reportDeviceId.toLowerCase() === c.voterDeviceId.toLowerCase()) return "own_report";
  // "!(x < y)" also catches a bad (NaN) age, which is treated as expired.
  if (c.archived || !(c.ageMin < CRED.MAX_AGE_MIN)) return "expired";
  return null;
}
