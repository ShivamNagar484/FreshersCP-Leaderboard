import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNumber, rankBand } from "@/lib/cf-rank";
import { SITE_NAME } from "@/lib/config";
import { addFresher, getMyAccess, removeFresher } from "@/lib/standings.functions";
import { standingsQuery } from "@/lib/standings.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/manage")({
  head: () => ({
    meta: [
      { title: `Manage freshers — ${SITE_NAME}` },
      { name: "description", content: "Add or remove freshers on the leaderboard." },
      { property: "og:title", content: `Manage freshers — ${SITE_NAME}` },
      { property: "og:description", content: "Add or remove freshers on the leaderboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Manage,
});

function Manage() {
  const access = useServerFn(getMyAccess);
  const accessQuery = useQuery({ queryKey: ["my-access"], queryFn: () => access() });

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-8 md:pt-14">
      <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Manage freshers</h1>
      {accessQuery.isPending ? (
        <p className="mt-6 text-muted-foreground">Checking your access…</p>
      ) : accessQuery.isError ? (
        <p role="alert" className="mt-6 text-muted-foreground">
          Couldn't check your access. Reload the page to try again.
        </p>
      ) : accessQuery.data.organiser ? (
        <Roster />
      ) : (
        <div className="mt-6 max-w-xl">
          <p className="leading-relaxed text-muted-foreground">
            <span className="text-foreground">{accessQuery.data.email}</span> isn't an organiser account, so it can't
            change the list. Sign out and use an organiser account, or ask an organiser to add this one.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/">Back to standings</Link>
          </Button>
        </div>
      )}
    </main>
  );
}

function Roster() {
  const queryClient = useQueryClient();
  const add = useServerFn(addFresher);
  const remove = useServerFn(removeFresher);
  const { data: rows = [], isPending } = useQuery(standingsQuery);
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const addMutation = useMutation({
    mutationFn: (input: { handle: string; name: string }) => add({ data: input }),
    onSuccess: async (result) => {
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setHandle("");
      setName("");
      setFormError(null);
      toast.success(`${result.handle} is on the board`);
      await queryClient.invalidateQueries({ queryKey: standingsQuery.queryKey });
    },
    onError: () => setFormError("That didn't save. Check the handle and try again."),
  });

  const removeMutation = useMutation({
    mutationFn: (target: string) => remove({ data: { handle: target } }),
    onSuccess: async (_result, target) => {
      toast.success(`${target} removed`);
      await queryClient.invalidateQueries({ queryKey: standingsQuery.queryKey });
      await queryClient.invalidateQueries({ queryKey: ["participant"] });
    },
    onError: () => toast.error("Couldn't remove that entry. Try again."),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    addMutation.mutate({ handle: handle.trim(), name: name.trim() });
  }

  const sorted = [...rows].sort((a, b) => a.handle.toLowerCase().localeCompare(b.handle.toLowerCase()));

  return (
    <>
      <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
        Add a fresher by their Codeforces handle. Their score is worked out from Codeforces straight away and kept up
        to date on its own.
      </p>

      <form onSubmit={onSubmit} className="mt-8 rounded-lg border bg-card p-5 md:p-6">
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div className="grid gap-2">
            <Label htmlFor="handle">Codeforces handle</Label>
            <Input
              id="handle"
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
              placeholder="e.g. tourist"
              autoComplete="off"
              spellCheck={false}
              required
              pattern="[A-Za-z0-9_.\-]{3,24}"
              title="3 to 24 letters, digits, dots, dashes or underscores"
              className="num h-10"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Full name"
              autoComplete="off"
              required
              minLength={2}
              maxLength={40}
              className="h-10"
            />
          </div>
          <Button type="submit" className="h-10" disabled={addMutation.isPending}>
            {addMutation.isPending ? "Checking Codeforces…" : "Add fresher"}
          </Button>
        </div>
        {formError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {formError}
          </p>
        ) : null}
      </form>

      <div className="mt-10 flex items-baseline gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">On the board</h2>
        <span className="num text-sm text-muted-foreground">{rows.length}</span>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border bg-card">
        {sorted.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">
            {isPending ? "Loading…" : "No freshers yet. Add the first one above."}
          </p>
        ) : (
          <ul>
            {sorted.map((row, position) => (
              <li
                key={row.handle}
                className={cn(
                  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 md:grid-cols-[minmax(0,1fr)_7rem_auto] md:px-6",
                  position > 0 && "border-t",
                )}
              >
                <div className="min-w-0">
                  <Link
                    to="/u/$handle"
                    params={{ handle: row.handle }}
                    className={cn("num block truncate text-[15px] font-medium hover:underline", rankBand(row.cfRating).text)}
                  >
                    {row.handle}
                  </Link>
                  <span className="block truncate text-[13px] text-muted-foreground">{row.displayName}</span>
                </div>
                <span className="num hidden text-right text-sm text-muted-foreground md:block">
                  {formatNumber(row.score)} pts
                </span>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                      Remove
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove {row.handle}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        They disappear from the standings. You can add them again later and their score is rebuilt
                        from Codeforces.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep</AlertDialogCancel>
                      <AlertDialogAction onClick={() => removeMutation.mutate(row.handle)}>Remove</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
