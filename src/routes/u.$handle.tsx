import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { RouteError, RouteNotFound } from "@/components/route-error";
import { formatNumber, formatWhen, rankBand } from "@/lib/cf-rank";
import { SITE_NAME, UNRATED_POINTS } from "@/lib/config";
import { multiplierFor } from "@/lib/scoring";
import { participantQuery, standingsQuery } from "@/lib/standings.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/u/$handle")({
  loader: async ({ context, params }) => {
    const [participant] = await Promise.all([
      context.queryClient.ensureQueryData(participantQuery(params.handle)),
      context.queryClient.ensureQueryData(standingsQuery),
    ]);
    return { handle: participant.handle, score: participant.score };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: SITE_NAME }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.handle} — ${SITE_NAME}`;
    const description = `${loaderData.handle} has ${formatNumber(loaderData.score)} points on the ${SITE_NAME}.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: Fresher,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Tile({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className="bg-card px-5 py-4">
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className={cn("num mt-1.5 text-2xl font-semibold md:text-[28px]", accent && "text-primary")}>{value}</div>
      {note ? <div className="mt-1 text-[13px] text-muted-foreground">{note}</div> : null}
    </div>
  );
}

function Fresher() {
  const { handle } = Route.useParams();
  const { data: person } = useSuspenseQuery(participantQuery(handle));
  const { data: rows } = useSuspenseQuery(standingsQuery);
  const band = rankBand(person.cfRating);
  const rank = rows.find((row) => row.handle === person.handle)?.rank;
  const liveContests = new Set(person.contests.map((contest) => contest.contestId));

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 md:px-8 md:pt-10">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Standings
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div className="flex min-w-0 items-stretch gap-4">
          <span className={cn("w-1 shrink-0 rounded-full", band.bg)} aria-hidden="true" />
          <div className="min-w-0">
            <h1 className={cn("num truncate text-3xl font-semibold md:text-4xl", band.text)}>{person.handle}</h1>
            <p className="mt-1.5 text-muted-foreground">
              {[person.displayName, band.label, person.cfRating !== null ? `rated ${person.cfRating}` : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <a
          href={`https://codeforces.com/profile/${person.handle}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Codeforces profile
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-5">
        <Tile label="Rank" value={rank ? `#${rank}` : "—"} note={`of ${rows.length}`} />
        <Tile label="Solved" value={formatNumber(person.solvedCount)} />
        <Tile label="Rating sum" value={formatNumber(person.ratingSum)} />
        <Tile
          label="Boost"
          value={`×${multiplierFor(person.contestCount).toFixed(1)}`}
          note={`${person.contestCount} ${person.contestCount === 1 ? "contest" : "contests"}`}
        />
        <div className="col-span-2 bg-card md:col-span-1">
          <Tile label="Score" value={formatNumber(person.score)} accent />
        </div>
      </div>

      {person.syncError ? (
        <p className="mt-4 text-sm text-muted-foreground">
          The last refresh from Codeforces didn't go through, so these numbers may be a little behind.
        </p>
      ) : null}

      <div className="mt-10 flex items-baseline gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">Counted problems</h2>
        <span className="num text-sm text-muted-foreground">{person.solved.length}</span>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border bg-card">
        {person.solved.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">
            Nothing counted yet. Accepted problems appear here within a few minutes.
          </p>
        ) : (
          <ul>
            {person.solved.map((problem, position) => (
              <li key={problem.id} className={cn(position > 0 && "border-t")}>
                <a
                  href={`https://codeforces.com/contest/${problem.contestId}/problem/${problem.index}`}
                  target="_blank"
                  rel="noreferrer"
                  className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3.5 transition-colors hover:bg-accent/50 md:grid-cols-[5.5rem_minmax(0,1fr)_6rem_8rem_4rem] md:px-6"
                >
                  <span className="num text-sm text-muted-foreground">
                    {problem.contestId}
                    {problem.index}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px]">{problem.name}</span>
                    <span className="block text-[13px] text-muted-foreground md:hidden">{formatWhen(problem.at)}</span>
                  </span>
                  <span className="hidden text-[13px] text-muted-foreground md:block">
                    {problem.live && liveContests.has(problem.contestId) ? "In contest" : ""}
                  </span>
                  <span className="num hidden text-right text-[13px] text-muted-foreground md:block">
                    {formatWhen(problem.at)}
                  </span>
                  <span
                    className={cn(
                      "num text-right text-[15px] font-medium",
                      problem.rating === null ? "text-muted-foreground" : rankBand(problem.rating).text,
                    )}
                    title={problem.rating === null ? `Not rated yet, counts as ${UNRATED_POINTS} for now` : undefined}
                  >
                    {problem.rating ?? `~${UNRATED_POINTS}`}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
