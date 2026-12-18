import { CONTEST_BONUS, UNRATED_POINTS } from "./config";

/** The parts of a Codeforces submission the score depends on. */
export type CfSubmission = {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: number; index: string; name: string; rating?: number };
  author: { participantType?: string };
};

export type SolvedProblem = {
  id: string;
  contestId: number;
  index: string;
  name: string;
  rating: number | null;
  at: number;
  live: boolean;
};

export type ContestEntry = { contestId: number; solved: number; at: number };

export type ScoreResult = {
  solved: SolvedProblem[];
  contests: ContestEntry[];
  solvedCount: number;
  ratingSum: number;
  contestCount: number;
  multiplier: number;
  score: number;
};

const GYM_FROM = 100000;
const LIVE_TYPES = new Set(["CONTESTANT", "OUT_OF_COMPETITION"]);

export function multiplierFor(contestCount: number): number {
  return Math.round((1 + CONTEST_BONUS * contestCount) * 100) / 100;
}

export function scoreFor(ratingSum: number, contestCount: number): number {
  return Math.round(ratingSum * (1 + CONTEST_BONUS * contestCount) * 100) / 100;
}

/**
 * Turns a submission history into a score.
 * - Only accepted submissions at or after `fromSeconds` count.
 * - A problem counts once, however often it is accepted. The same problem shared by the
 *   two divisions of one round (same name, neighbouring contest ids) also counts once.
 * - A problem without a rating yet counts as UNRATED_POINTS; its real rating replaces that on a later sync.
 * - A contest counts when at least one problem was accepted while taking part in it live.
 */
export function computeScore(submissions: CfSubmission[], fromSeconds: number): ScoreResult {
  const ordered = [...submissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.id - b.id,
  );

  const solved = new Map<string, SolvedProblem>();
  const contestsByName = new Map<string, number[]>();
  const liveProblems = new Map<number, { keys: Set<string>; at: number }>();

  for (const sub of ordered) {
    if (sub.verdict !== "OK") continue;
    if (sub.creationTimeSeconds < fromSeconds) continue;
    const contestId = sub.problem.contestId ?? sub.contestId;
    if (contestId === undefined || contestId >= GYM_FROM) continue;

    const key = `${contestId}-${sub.problem.index}`;
    const live = LIVE_TYPES.has(sub.author.participantType ?? "");

    if (live) {
      const entry = liveProblems.get(contestId) ?? { keys: new Set<string>(), at: sub.creationTimeSeconds };
      entry.keys.add(key);
      liveProblems.set(contestId, entry);
    }

    if (solved.has(key)) continue;
    const sameName = contestsByName.get(sub.problem.name) ?? [];
    if (sameName.some((other) => Math.abs(other - contestId) <= 1)) continue;

    sameName.push(contestId);
    contestsByName.set(sub.problem.name, sameName);
    solved.set(key, {
      id: key,
      contestId,
      index: sub.problem.index,
      name: sub.problem.name,
      rating: typeof sub.problem.rating === "number" ? sub.problem.rating : null,
      at: sub.creationTimeSeconds,
      live,
    });
  }

  const solvedList = [...solved.values()].sort((a, b) => b.at - a.at);
  const contests = [...liveProblems.entries()]
    .map(([contestId, entry]) => ({ contestId, solved: entry.keys.size, at: entry.at }))
    .sort((a, b) => b.at - a.at);
  const ratingSum = solvedList.reduce((sum, p) => sum + (p.rating ?? UNRATED_POINTS), 0);

  return {
    solved: solvedList,
    contests,
    solvedCount: solvedList.length,
    ratingSum,
    contestCount: contests.length,
    multiplier: multiplierFor(contests.length),
    score: scoreFor(ratingSum, contests.length),
  };
}
