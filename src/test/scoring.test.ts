import { describe, expect, it } from "vitest";

import { computeScore, type CfSubmission } from "@/lib/scoring";

const FROM = 1_000_000;

function sub(
  id: number,
  contestId: number,
  index: string,
  rating: number | undefined,
  options: { at?: number; verdict?: string; type?: string; name?: string } = {},
): CfSubmission {
  return {
    id,
    contestId,
    creationTimeSeconds: options.at ?? FROM + id,
    verdict: options.verdict ?? "OK",
    problem: { contestId, index, name: options.name ?? `P${contestId}${index}`, ...(rating ? { rating } : {}) },
    author: { participantType: options.type ?? "PRACTICE" },
  };
}

describe("leaderboard score", () => {
  it("is the rating sum times (1 + 0.2 x contests)", () => {
    const result = computeScore(
      [
        sub(1, 100, "A", 800, { type: "CONTESTANT" }),
        sub(2, 101, "B", 1200, { type: "CONTESTANT" }),
        sub(3, 50, "C", 1000),
      ],
      FROM,
    );
    expect(result.ratingSum).toBe(3000);
    expect(result.contestCount).toBe(2);
    expect(result.score).toBe(4200);
  });

  it("counts a problem once even when it is accepted again", () => {
    const result = computeScore([sub(1, 50, "A", 1500), sub(2, 50, "A", 1500), sub(3, 50, "A", 1500)], FROM);
    expect(result.solvedCount).toBe(1);
    expect(result.ratingSum).toBe(1500);
  });

  it("counts a problem shared by both divisions of a round once", () => {
    const result = computeScore(
      [sub(1, 200, "C", 1600, { name: "Shared" }), sub(2, 201, "A", 1600, { name: "Shared" })],
      FROM,
    );
    expect(result.solvedCount).toBe(1);
    expect(result.ratingSum).toBe(1600);
  });

  it("ignores work from before the start time", () => {
    const result = computeScore(
      [sub(1, 50, "A", 2000, { at: FROM - 1, type: "CONTESTANT" }), sub(2, 51, "A", 900, { at: FROM })],
      FROM,
    );
    expect(result.solvedCount).toBe(1);
    expect(result.ratingSum).toBe(900);
    expect(result.contestCount).toBe(0);
  });

  it("counts a contest only when a problem was solved in it live", () => {
    const result = computeScore(
      [
        sub(1, 300, "A", 800, { type: "CONTESTANT", verdict: "WRONG_ANSWER" }),
        sub(2, 301, "A", 800, { type: "VIRTUAL" }),
        sub(3, 302, "A", 800, { type: "PRACTICE" }),
        sub(4, 303, "A", 800, { type: "CONTESTANT" }),
        sub(5, 303, "B", 1000, { type: "CONTESTANT" }),
      ],
      FROM,
    );
    expect(result.contestCount).toBe(1);
    expect(result.ratingSum).toBe(3400);
    expect(result.score).toBe(4080);
  });

  it("leaves out wrong answers and gym problems", () => {
    const result = computeScore(
      [sub(1, 50, "A", 1000, { verdict: "WRONG_ANSWER" }), sub(2, 100500, "A", 1200)],
      FROM,
    );
    expect(result.solvedCount).toBe(0);
    expect(result.score).toBe(0);
  });

  it("counts a problem without a rating as 800, then its real rating once it has one", () => {
    const before = computeScore([sub(1, 51, "A", undefined, { type: "CONTESTANT" }), sub(2, 51, "B", 1000)], FROM);
    expect(before.ratingSum).toBe(1800);
    expect(before.score).toBe(2160);

    const after = computeScore([sub(1, 51, "A", 1400, { type: "CONTESTANT" }), sub(2, 51, "B", 1000)], FROM);
    expect(after.ratingSum).toBe(2400);
    expect(after.score).toBe(2880);
  });
});
