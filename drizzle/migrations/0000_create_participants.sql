CREATE TABLE public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL,
  handle_lower text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  cf_rating integer,
  cf_max_rating integer,
  cf_rank text,
  solved_count integer NOT NULL DEFAULT 0,
  rating_sum integer NOT NULL DEFAULT 0,
  contest_count integer NOT NULL DEFAULT 0,
  score numeric NOT NULL DEFAULT 0,
  solved jsonb NOT NULL DEFAULT '[]'::jsonb,
  contests jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_synced_at timestamptz,
  sync_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX participants_last_synced_at_idx ON public.participants (last_synced_at NULLS FIRST);
GRANT SELECT ON public.participants TO anon, authenticated;
GRANT ALL ON public.participants TO service_role;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read participants" ON public.participants FOR SELECT TO anon, authenticated USING (true);