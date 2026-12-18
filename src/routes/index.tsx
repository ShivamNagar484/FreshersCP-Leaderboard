import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { RouteError, RouteNotFound } from "@/components/route-error";
import { ScoreInfo } from "@/components/score-info";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { formatNumber, formatWhen, rankBand } from "@/lib/cf-rank";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";
import { multiplierFor } from "@/lib/scoring";
import { refreshOne } from "@/lib/standings.functions";
import { standingsQuery } from "@/lib/standings.queries";
import type { StandingRow } from "@/lib/standings.types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({
    meta: [
      { title: `${SITE_NAME} — Standings` },
      { name: "description", content: SITE_TAGLINE },
      { property: "og:title", content: `${SITE_NAME} — Standings` },
      { property: "og:description", content: SITE_TAGLINE },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(standingsQuery),
  component: Standings,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const COLS =
  "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 md:grid-cols-[2.5rem_minmax(0,1fr)_4.5rem_4.5rem_5rem_6rem_4.5rem_9rem] md:gap-x-5 md:px-6";

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-card px-5 py-4">
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div
        className={cn("num mt-1.5 text-2xl font-semibold md:text-[28px]", accent && "text-primary")}
      >
        {value}
      </div>
    </div>
  );
}

function RefreshButton({ handle }: { handle: string }) {
  const refresh = useServerFn(refreshOne);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => refresh({ data: { handle } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: standingsQuery.queryKey });
      await queryClient.invalidateQueries({ queryKey: ["participant", handle.toLowerCase()] });
      if (result.recent) toast(`${handle} was checked a moment ago`);
      else if (result.newSolves > 0)
        toast.success(
          `${handle}: ${result.newSolves} new ${result.newSolves === 1 ? "solve" : "solves"} counted`,
        );
      else toast(`${handle} is up to date`);
    },
    onError: () => toast.error(`Couldn't refresh ${handle}. Try again.`),
  });

  return (
    <button
      type="button"
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending}
      aria-label={`Refresh ${handle}`}
      title="Check Codeforces for new solves"
      className="mr-2 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground focus-visible:outline-hidden disabled:cursor-default md:mr-4"
    >
      <RefreshCw
        className={cn("size-4", mutation.isPending && "animate-spin")}
        aria-hidden="true"
      />
    </button>
  );
}

function Row({ row, leading }: { row: StandingRow; leading: number }) {
  const band = rankBand(row.cfRating);
  const share = leading > 0 ? Math.max(0, Math.min(1, row.score / leading)) : 0;
  return (
    <li className="flex items-center border-t">
      <Link
        to="/u/$handle"
        params={{ handle: row.handle }}
        className={cn(
          COLS,
          "min-w-0 flex-1 py-4 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-hidden",
        )}
      >
        <span
          className={cn(
            "num text-[15px]",
            row.rank <= 3 && row.score > 0 ? "text-foreground" : "text-muted-foreground/60",
          )}
        >
          {row.rank}
        </span>
        <span className="flex min-w-0 items-stretch gap-3.5">
          <span className={cn("w-0.5 shrink-0 rounded-full", band.bg)} aria-hidden="true" />
          <span className="min-w-0">
            <span className={cn("num block truncate text-[15px] font-medium", band.text)}>
              {row.handle}
            </span>
            <span className="block truncate text-[13px] text-muted-foreground">
              {row.displayName || band.label}
            </span>
          </span>
        </span>
        <span
          className={cn(
            "num hidden text-right text-[15px] md:block",
            row.cfRating === null && "text-muted-foreground/60",
          )}
        >
          {row.cfRating ?? "—"}
        </span>
        <span className="num hidden text-right text-[15px] md:block">{row.solvedCount}</span>
        <span className="num hidden text-right text-[15px] md:block">{row.contestCount}</span>
        <span className="num hidden text-right text-[15px] md:block">
          {formatNumber(row.ratingSum)}
        </span>
        <span className="num hidden text-right text-[15px] text-muted-foreground md:block">
          ×{multiplierFor(row.contestCount).toFixed(1)}
        </span>
        <span className="w-24 md:w-auto">
          <span className="num block text-right text-[15px] font-semibold">
            {formatNumber(row.score)}
          </span>
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-foreground/55"
              style={{ width: `${share * 100}%` }}
            />
          </span>
        </span>
      </Link>
      <RefreshButton handle={row.handle} />
    </li>
  );
}

function Standings() {
  const { data: rows } = useSuspenseQuery(standingsQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(search.q ?? "");
  const sync = useLiveRefresh();

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? rows.filter(
        (row) =>
          row.handle.toLowerCase().includes(needle) ||
          row.displayName.toLowerCase().includes(needle),
      )
    : rows;

  const leading = rows[0]?.score ?? 0;
  const totalSolved = rows.reduce((sum, row) => sum + row.solvedCount, 0);
  const totalContests = rows.reduce((sum, row) => sum + row.contestCount, 0);
  const totalRating = rows.reduce((sum, row) => sum + row.ratingSum, 0);
  const lastSync = rows.reduce<string | null>(
    (latest, row) =>
      row.lastSyncedAt && (!latest || row.lastSyncedAt > latest) ? row.lastSyncedAt : latest,
    null,
  );

  function onSearch(value: string) {
    setQuery(value);
    const q = value.trim();
    void navigate({ to: ".", search: q ? { q } : {}, replace: true });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-8 md:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b pb-8">
        <div className="max-w-xl">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Standings</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
            Ranked by the difficulty of what you've solved on Codeforces, with a boost for every
            contest you show up to.
          </p>
        </div>
        <ScoreInfo />
      </div>

      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-5">
        <Stat label="Tracked" value={formatNumber(rows.length)} />
        <Stat label="Problems solved" value={formatNumber(totalSolved)} />
        <Stat label="Contests entered" value={formatNumber(totalContests)} />
        <Stat label="Rating banked" value={formatNumber(totalRating)} />
        <div className="col-span-2 md:col-span-1">
          <Stat label="Leading score" value={formatNumber(leading)} accent />
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {needle ? `${visible.length} of ${rows.length}` : `${rows.length} ranked`}
          {sync.busy ? (
            <span> · refreshing, {sync.remaining} to go</span>
          ) : lastSync ? (
            <span> · synced {formatWhen(Date.parse(lastSync) / 1000)}</span>
          ) : null}
        </p>
        <label className="relative block w-full sm:w-80">
          <span className="sr-only">Search by handle or name</span>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search by handle or name"
            className="h-11 w-full rounded-md border bg-card pl-10 pr-3 text-[15px] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-hidden"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border bg-card">
        <div className="flex items-center">
          <div className={cn(COLS, "min-w-0 flex-1 py-3 text-[13px] text-muted-foreground")}>
            <span>#</span>
            <span>User</span>
            <span className="hidden text-right md:block">Rating</span>
            <span className="hidden text-right md:block">Solved</span>
            <span className="hidden text-right md:block">Contests</span>
            <span className="hidden text-right md:block">Rating sum</span>
            <span className="hidden text-right md:block">Boost</span>
            <span className="text-right">Score</span>
          </div>
          <span className="mr-2 w-9 shrink-0 md:mr-4" aria-hidden="true" />
        </div>
        {visible.length > 0 ? (
          <ul>
            {visible.map((row) => (
              <Row key={row.handle} row={row} leading={leading} />
            ))}
          </ul>
        ) : (
          <div className="border-t px-6 py-16 text-center">
            <p className="font-medium">
              {rows.length === 0 ? "Nobody's on the board yet" : "No one matches that search"}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {rows.length === 0
                ? "Freshers show up here as soon as an organiser adds their Codeforces handle."
                : "Try a shorter part of the handle or name."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
