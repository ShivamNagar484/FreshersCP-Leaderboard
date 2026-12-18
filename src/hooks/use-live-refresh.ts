import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";

import { refreshStale } from "@/lib/standings.functions";

/** Keeps the board current: asks the server to refresh out-of-date entries, a few at a time. */
export function useLiveRefresh() {
  const refresh = useServerFn(refreshStale);
  const queryClient = useQueryClient();
  const running = useRef(false);
  const [state, setState] = useState({ busy: false, remaining: 0, failed: false });

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (let round = 0; round < 200; round++) {
        const result = await refresh();
        if (result.synced === 0) break;
        setState({ busy: result.remaining > 0, remaining: result.remaining, failed: false });
        await queryClient.invalidateQueries();
        if (result.remaining === 0) break;
      }
      setState((current) => ({ ...current, busy: false, remaining: 0 }));
    } catch {
      setState({ busy: false, remaining: 0, failed: true });
    } finally {
      running.current = false;
    }
  }, [refresh, queryClient]);

  useEffect(() => {
    void run();
    const timer = setInterval(() => void run(), 3 * 60_000);
    return () => clearInterval(timer);
  }, [run]);

  return state;
}
