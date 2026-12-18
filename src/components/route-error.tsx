import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-6xl px-4 py-24 md:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Couldn't load this page</h1>
      <p className="mt-2 text-muted-foreground">The data didn't come through. It usually works on a second try.</p>
      <p className="mt-2 text-sm text-red-400">Debug: {String((error as Error)?.message ?? error)}</p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-24 md:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Not on the board</h1>
      <p className="mt-2 text-muted-foreground">There's no fresher with that handle here.</p>
      <Button asChild className="mt-6">
        <Link to="/">Back to standings</Link>
      </Button>
    </div>
  );
}
