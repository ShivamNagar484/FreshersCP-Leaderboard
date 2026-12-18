<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Scoring lives only in `src/lib/scoring.ts` (pure, tested in `src/test/scoring.test.ts`); chosen values (name, start time, contest bonus) live in `src/lib/config.ts`. Why: one place to change the formula, and the UI never recomputes it differently.
- Codeforces is called only from the server (`src/lib/codeforces.server.ts`), and results are cached on `participants`; pages read the cache. Why: Codeforces rate-limits, and browser-supplied numbers could be faked.
- Every sync recomputes a fresher's numbers from their full submission list since the start time; never add increments. Why: recomputing cannot double-count and picks up ratings Codeforces assigns later.
- `participants` is written only through `supabaseAdmin` in `src/lib/standings.server.ts`; add/remove server functions check `has_role(..., 'admin')` first. Public reads use the publishable client. Why: freshers can only view.
- Organisers are `user_roles.role = 'admin'`; emails in `organiser_emails` get the role on first Google sign-in via a trigger. Why: organisers are named by email before they have an account.
- The app is dark-only (`class="dark"` on `<html>`, tokens in `:root`). Dates render in a fixed Asia/Kolkata format. Why: avoids server/browser mismatches.
