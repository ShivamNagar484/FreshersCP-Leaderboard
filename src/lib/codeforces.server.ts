import type { CfSubmission } from "./scoring";

const API = "https://codeforces.com/api";
const PAGE_SIZE = 500;
const MAX_PAGES = 20;

export class CodeforcesError extends Error {
  constructor(
    message: string,
    public readonly notFound = false,
  ) {
    super(message);
  }
}

export type CfUser = { handle: string; rating: number | null; maxRating: number | null; rank: string | null };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function call<T>(method: string, params: Record<string, string>): Promise<T> {
  const url = `${API}/${method}?${new URLSearchParams(params).toString()}`;
  let lastError = "Codeforces did not respond";

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(1500);
    let body: { status?: string; comment?: string; result?: T };
    try {
      const res = await fetch(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      body = (await res.json()) as typeof body;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
      continue;
    }
    if (body.status === "OK" && body.result !== undefined) return body.result;
    const comment = body.comment ?? "Codeforces request failed";
    if (/limit exceeded/i.test(comment)) {
      lastError = comment;
      continue;
    }
    throw new CodeforcesError(comment, /not found/i.test(comment));
  }
  throw new CodeforcesError(lastError);
}

export async function fetchUser(handle: string): Promise<CfUser> {
  const users = await call<Array<{ handle: string; rating?: number; maxRating?: number; rank?: string }>>(
    "user.info",
    { handles: handle },
  );
  const user = users[0];
  if (!user) throw new CodeforcesError("User not found", true);
  return {
    handle: user.handle,
    rating: user.rating ?? null,
    maxRating: user.maxRating ?? null,
    rank: user.rank ?? null,
  };
}

/** Newest first; stops paging once a page reaches back past `fromSeconds`. */
export async function fetchSubmissionsSince(handle: string, fromSeconds: number): Promise<CfSubmission[]> {
  const all: CfSubmission[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    if (page > 0) await sleep(400);
    const batch = await call<CfSubmission[]>("user.status", {
      handle,
      from: String(page * PAGE_SIZE + 1),
      count: String(PAGE_SIZE),
    });
    all.push(...batch);
    const oldest = batch[batch.length - 1];
    if (batch.length < PAGE_SIZE || !oldest || oldest.creationTimeSeconds < fromSeconds) break;
  }
  return all;
}
