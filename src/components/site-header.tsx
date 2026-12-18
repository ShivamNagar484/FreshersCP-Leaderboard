import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";

import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { SITE_NAME } from "@/lib/config";

function Mark() {
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
      <rect x="1" y="12" width="4.5" height="7" rx="1" className="fill-rank-newbie" />
      <rect x="7.75" y="7" width="4.5" height="12" rx="1" className="fill-rank-specialist" />
      <rect x="14.5" y="1" width="4.5" height="18" rx="1" className="fill-primary" />
    </svg>
  );
}

const navLink =
  "border-b-2 border-transparent py-4 text-sm text-muted-foreground transition-colors hover:text-foreground data-[status=active]:border-foreground data-[status=active]:text-foreground";

export function SiteHeader() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/", replace: true });
  }

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2.5 py-4">
          <Mark />
          <span className="truncate text-[15px] font-semibold tracking-tight">{SITE_NAME}</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-5 md:gap-7">
          <Link to="/" activeOptions={{ exact: true }} className={navLink}>
            Standings
          </Link>
          {auth.ready && auth.email ? (
            <>
              <Link to="/manage" className={navLink}>
                Manage
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="cursor-pointer text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign out
              </button>
            </>
          ) : auth.ready ? (
            <Link to="/auth" className={navLink}>
              Organisers
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
