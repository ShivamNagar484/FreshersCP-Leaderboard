import type { ContestEntry, SolvedProblem } from "./scoring";

export type StandingRow = {
  rank: number;
  handle: string;
  displayName: string;
  cfRating: number | null;
  cfMaxRating: number | null;
  solvedCount: number;
  ratingSum: number;
  contestCount: number;
  score: number;
  lastSyncedAt: string | null;
};

export type ParticipantDetail = Omit<StandingRow, "rank"> & {
  solved: SolvedProblem[];
  contests: ContestEntry[];
  syncError: string | null;
};

export type RefreshResult =
  | { ok: true; newSolves: number; recent: boolean }
  | { ok: false; error: string };

export type JoinResult = { ok: true; handle: string } | { ok: false; error: string };
