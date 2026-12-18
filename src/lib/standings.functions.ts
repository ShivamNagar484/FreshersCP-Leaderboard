import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  addParticipant,
  findParticipant,
  listStandings,
  refreshParticipant,
  refreshStaleParticipants,
  removeParticipant,
} from "./standings.server";

const handleSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_.-]{3,24}$/, "That doesn't look like a Codeforces handle.");

export const getStandings = createServerFn({ method: "GET" }).handler(async () => listStandings());

export const getParticipant = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ handle: handleSchema }).parse(input))
  .handler(async ({ data }) => findParticipant(data.handle));

// Public on purpose: it only re-reads public Codeforces data for entries that are out of date.
export const refreshStale = createServerFn({ method: "POST" }).handler(async () => refreshStaleParticipants());

// Public on purpose: anyone may ask for one fresher's public Codeforces data to be re-read.
export const refreshOne = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ handle: handleSchema }).parse(input))
  .handler(async ({ data }) => refreshParticipant(data.handle));

async function assertOrganiser(context: {
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null; error: unknown }> };
  userId: string;
}) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || data !== true) throw new Error("Forbidden: organisers only");
}

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const email = context.claims["email"];
    return { organiser: data === true, email: typeof email === "string" ? email : "" };
  });

export const addFresher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ handle: handleSchema, name: z.string().trim().min(2).max(40) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertOrganiser(context);
    return addParticipant(data.handle, data.name);
  });

export const removeFresher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ handle: handleSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await assertOrganiser(context);
    await removeParticipant(data.handle);
    return { ok: true };
  });
