import { Info } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CONTEST_BONUS, STALE_AFTER_MINUTES, UNRATED_POINTS } from "@/lib/config";

export function ScoreInfo() {
  return (
    <Popover>
      <PopoverTrigger className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        How the score works
        <Info className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 text-sm">
        <p className="num rounded-md bg-muted px-3 py-2 text-[13px]">
          score = rating sum × (1 + {CONTEST_BONUS} × contests)
        </p>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li>
            <span className="text-foreground">Rating sum</span> adds up the Codeforces rating of every problem you got
            accepted. A problem counts once, no matter how many times you submit it.
          </li>
          <li>
            <span className="text-foreground">Contests</span> are the rounds you entered live and solved at least one
            problem in. Virtual and practice runs don't count.
          </li>
          <li>
            A problem Codeforces hasn't rated yet counts as {UNRATED_POINTS}, and switches to its real rating once
            that's published.
          </li>
          <li>
            Scores are re-read from Codeforces about every {STALE_AFTER_MINUTES} minutes while the board is open. The
            refresh button on a row checks that person right away.
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}
