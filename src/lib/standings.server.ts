import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";

import { CodeforcesError, fetchSubmissionsSince, fetchUser } from "./codeforces.server";
import { COUNT_FROM_SECONDS, MAX_PARTICIPANTS, REFRESH_COOLDOWN_SECONDS, STALE_AFTER_MINUTES } from "./config";
import { computeScore } from "./scoring";
import type { JoinResult, ParticipantDetail, RefreshResult, StandingRow } from "./standings.types";

const LIST_COLUMNS =
  "handle, display_name, cf_rating, cf_max_rating, solved_count, rating_sum, contest_count, score, last_synced_at" as const;

const solvedSchema = z.array(
  z.object({
    id: z.string(),
    contestId: z.number(),
    index: z.string(),
    name: z.string(),
    rating: z.number().nullable(),
    at: z.number(),
    live: z.boolean(),
  }),
);
const contestsSchema = z.array(z.object({ contestId: z.number(), solved: z.number(), at: z.number() }));

/** Read-only client for public data; row-level rules apply. */
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function listStandings(): Promise<StandingRow[]> {
  const { data, error } = await publicClient()
    .from("participants")
    .select(LIST_COLUMNS)
    .order("score", { ascending: false })
    .order("solved_count", { ascending: false })
    .order("handle_lower", { ascending: true })
    .limit(MAX_PARTICIPANTS);
  if (error) throw new Error(error.message);

  let rank = 0;
  let previous: number | null = null;
  return data.map((row, position) => {
    const score = Number(row.score);
    if (previous === null || score !== previous) rank = position + 1;
    previous = score;
    return {
      rank,
      handle: row.handle,
      displayName: row.display_name,
      cfRating: row.cf_rating,
      cfMaxRating: row.cf_max_rating,
      solvedCount: row.solved_count,
      ratingSum: row.rating_sum,
      contestCount: row.contest_count,
      score,
      lastSyncedAt: row.last_synced_at,
    };
  });
}

export async function findParticipant(handle: string): Promise<ParticipantDetail | null> {
  const { data, error } = await publicClient()
    .from("participants")
    .select(`${LIST_COLUMNS}, solved, contests, sync_error`)
    .eq("handle_lower", handle.toLowerCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    handle: data.handle,
    displayName: data.display_name,
    cfRating: data.cf_rating,
    cfMaxRating: data.cf_max_rating,
    solvedCount: data.solved_count,
    ratingSum: data.rating_sum,
    contestCount: data.contest_count,
    score: Number(data.score),
    lastSyncedAt: data.last_synced_at,
    solved: solvedSchema.catch([]).parse(data.solved),
    contests: contestsSchema.catch([]).parse(data.contests),
    syncError: data.sync_error,
  };
}

/** Recomputes one entry from Codeforces and returns its solved count. Earlier numbers stay, and null comes back, if Codeforces fails. */
async function syncParticipant(id: string, handle: string): Promise<number | null> {
  const now = new Date().toISOString();
  try {
    const user = await fetchUser(handle);
    const submissions = await fetchSubmissionsSince(user.handle, COUNT_FROM_SECONDS);
    const result = computeScore(submissions, COUNT_FROM_SECONDS);
    const { error } = await supabaseAdmin
      .from("participants")
      .update({
        cf_rating: user.rating,
        cf_max_rating: user.maxRating,
        cf_rank: user.rank,
        solved_count: result.solvedCount,
        rating_sum: result.ratingSum,
        contest_count: result.contestCount,
        score: result.score,
        solved: result.solved as unknown as NonNullable<Json>,
        contests: result.contests as unknown as NonNullable<Json>,
        last_synced_at: now,
        sync_error: null,
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return result.solvedCount;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Sync failed for ${handle}: ${message}`);
    await supabaseAdmin
      .from("participants")
      .update({ last_synced_at: now, sync_error: message.slice(0, 300) })
      .eq("id", id);
    return null;
  }
}

/** Refreshes the entries that have waited longest. Returns how many are still waiting. */
export async function refreshStaleParticipants(limit = 3): Promise<{ synced: number; remaining: number }> {
  const staleBefore = new Date(Date.now() - STALE_AFTER_MINUTES * 60_000).toISOString();
  const { data, count, error } = await supabaseAdmin
    .from("participants")
    .select("id, handle", { count: "exact" })
    .or(`last_synced_at.is.null,last_synced_at.lt.${staleBefore}`)
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (data.length === 0) return { synced: 0, remaining: 0 };

  // Mark the batch as taken so another visitor does not fetch the same entries.
  await supabaseAdmin
    .from("participants")
    .update({ last_synced_at: new Date().toISOString() })
    .in(
      "id",
      data.map((row) => row.id),
    );

  for (const row of data) {
    await syncParticipant(row.id, row.handle);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return { synced: data.length, remaining: Math.max(0, (count ?? data.length) - data.length) };
}

/** Re-checks one fresher right now. Skips Codeforces when they were checked a moment ago. */
export async function refreshParticipant(handle: string): Promise<RefreshResult> {
  const lower = handle.toLowerCase();
  const cutoff = new Date(Date.now() - REFRESH_COOLDOWN_SECONDS * 1000).toISOString();

  // Claiming the row in one statement stops repeated clicks from each calling Codeforces.
  const claim = await supabaseAdmin
    .from("participants")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("handle_lower", lower)
    .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
    .select("id, handle, solved_count");
  if (claim.error) throw new Error(claim.error.message);

  const row = claim.data[0];
  if (!row) {
    const existing = await supabaseAdmin.from("participants").select("id").eq("handle_lower", lower).maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (!existing.data) return { ok: false, error: "That fresher isn't on the board any more." };
    return { ok: true, newSolves: 0, recent: true };
  }

  const solvedCount = await syncParticipant(row.id, row.handle);
  if (solvedCount === null) {
    return { ok: false, error: "Codeforces isn't answering right now. Try again in a minute." };
  }
  return { ok: true, newSolves: Math.max(0, solvedCount - row.solved_count), recent: false };
}

export async function addParticipant(handleInput: string, name: string): Promise<JoinResult> {
  const lower = handleInput.toLowerCase();
  const existing = await supabaseAdmin
    .from("participants")
    .select("handle", { count: "exact" })
    .eq("handle_lower", lower);
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data[0]) return { ok: false, error: `${existing.data[0].handle} is already on the board.` };

  const total = await supabaseAdmin.from("participants").select("id", { count: "exact", head: true });
  if ((total.count ?? 0) >= MAX_PARTICIPANTS) return { ok: false, error: "The board is full." };

  let user;
  try {
    user = await fetchUser(handleInput);
  } catch (error) {
    if (error instanceof CodeforcesError && error.notFound) {
      return { ok: false, error: "No Codeforces account has that handle. Check the spelling." };
    }
    return { ok: false, error: "Codeforces isn't answering right now. Try again in a minute." };
  }

  const inserted = await supabaseAdmin
    .from("participants")
    .insert({
      handle: user.handle,
      handle_lower: user.handle.toLowerCase(),
      display_name: name,
      cf_rating: user.rating,
      cf_max_rating: user.maxRating,
      cf_rank: user.rank,
    })
    .select("id")
    .single();
  if (inserted.error) {
    if (inserted.error.code === "23505") return { ok: false, error: `${user.handle} is already on the board.` };
    throw new Error(inserted.error.message);
  }

  await syncParticipant(inserted.data.id, user.handle);
  return { ok: true, handle: user.handle };
}

export async function removeParticipant(handle: string): Promise<void> {
  const { error } = await supabaseAdmin.from("participants").delete().eq("handle_lower", handle.toLowerCase());
  if (error) throw new Error(error.message);
}
