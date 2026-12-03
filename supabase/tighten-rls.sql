-- ============================================================================
-- Emtehanak × Supabase — RLS TIGHTENING for the public launch (PREPARED)
-- ============================================================================
-- STATUS: prepared in the repo on 2026-12-03 as part of the GitHub Pages
-- public launch prep. It has NOT been run yet — running it is one of the
-- owner's launch steps (Supabase dashboard → project "Emtehanak" → SQL
-- Editor → New query → paste this file → Run), to be done when the
-- platform goes public, right before the real outside sign-in test.
-- It matters MORE on the Pages edition: there the browser talks to
-- Supabase directly with the student's own authenticated session, so
-- these own-row policies are the only thing standing between one
-- student's rows and every other signed-in student.
--
-- WHY: when the Supabase tables were first wired up (2026-12-01), access
-- was opened with permissive "for all" policies for the anon and
-- authenticated roles so the mirror could be tested quickly. That is fine
-- while the platform runs inside Muse for one owner, but it is NOT safe
-- for a public launch: with the public anon key (which ships in the code
-- by design), anyone could read or write other students' rows through the
-- Data API.
--
-- WHAT THIS SCRIPT DOES:
--   1. Drops every existing policy on the four platform tables, whatever
--      its name (so the permissive ones cannot survive under any name).
--   2. Recreates least-privilege policies: a signed-in student can read
--      and write ONLY their own rows (auth.uid()), on profiles, attempts,
--      game_results and usage_minutes.
--   3. Keeps the platform server's mirror working: the server writes with
--      the public anon key and never holds a per-user token, so anon keeps
--      INSERT (and profile upsert UPDATE) — but anon gets NO select and NO
--      delete anywhere, so the public key can no longer read anyone's data.
--
-- The script is idempotent: it can be re-run safely. Table privileges
-- (grants from fix-permissions.sql) are left untouched.
-- ============================================================================

-- 1) Drop ALL existing policies on the platform tables ----------------------
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'attempts', 'game_results', 'usage_minutes')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- 2) Row-level security stays ON ---------------------------------------------
alter table public.profiles      enable row level security;
alter table public.attempts      enable row level security;
alter table public.game_results  enable row level security;
-- usage_minutes is enabled inside its guarded block in section 6 (the
-- table may not exist in every environment, so it cannot be altered
-- unconditionally here).

-- 3) profiles — a student owns exactly one row: their own --------------------
create policy "profiles: own row read"
  on public.profiles for select to authenticated
  using (auth.uid() = id);
create policy "profiles: own row insert"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);
create policy "profiles: own row update"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- The platform server mirrors profiles with the anon key (upsert).
create policy "profiles: server mirror insert"
  on public.profiles for insert to anon
  with check (true);
create policy "profiles: server mirror update"
  on public.profiles for update to anon
  using (true) with check (true);

-- 4) attempts — own rows only -------------------------------------------------
create policy "attempts: own rows read"
  on public.attempts for select to authenticated
  using (auth.uid() = user_id);
create policy "attempts: own rows insert"
  on public.attempts for insert to authenticated
  with check (auth.uid() = user_id);
create policy "attempts: server mirror insert"
  on public.attempts for insert to anon
  with check (true);

-- 5) game_results — own rows only ----------------------------------------------
create policy "game_results: own rows read"
  on public.game_results for select to authenticated
  using (auth.uid() = user_id);
create policy "game_results: own rows insert"
  on public.game_results for insert to authenticated
  with check (auth.uid() = user_id);
create policy "game_results: server mirror insert"
  on public.game_results for insert to anon
  with check (true);

-- 6) usage_minutes — own rows only (guarded: skipped if the table is absent) ---
do $$
begin
  if to_regclass('public.usage_minutes') is not null then
    execute 'alter table public.usage_minutes enable row level security';
    execute 'create policy "usage_minutes: own rows read"
      on public.usage_minutes for select to authenticated
      using (auth.uid() = user_id)';
    execute 'create policy "usage_minutes: own rows insert"
      on public.usage_minutes for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "usage_minutes: own rows update"
      on public.usage_minutes for update to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id)';
    execute 'create policy "usage_minutes: server mirror insert"
      on public.usage_minutes for insert to anon
      with check (true)';
    execute 'create policy "usage_minutes: server mirror update"
      on public.usage_minutes for update to anon
      using (true) with check (true)';
  end if;
end $$;

-- Done. After running: sign in on the public site with a test account and
-- confirm (a) the emailed code arrives, (b) progress saves, and (c) in the
-- dashboard's Table Editor the rows appear under that account's UUID only.
--
-- Quick verification query (optional): list the policies now in force —
-- every row should be one of the "own row" / "server mirror" policies
-- created above, with no leftover permissive "for all" policy:
--
--   select tablename, policyname, roles, cmd
--   from pg_policies
--   where schemaname = 'public'
--     and tablename in ('profiles', 'attempts', 'game_results', 'usage_minutes')
--   order by tablename, policyname;
