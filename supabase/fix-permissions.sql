-- ============================================================================
-- Emtehanak × Supabase — one-time table access setup
-- ============================================================================
-- Run this ONCE in the Supabase dashboard:
--   Project "Emtehanak" → SQL Editor → New query → paste → Run.
--
-- Why this is needed: the project's three tables (profiles, attempts,
-- game_results) were created without any privileges for the API roles, so
-- every PostgREST call with the public `anon` key is rejected with
--   42501  permission denied for table …
-- The platform code is already wired to Supabase (Auth OTP + REST sync with
-- the anon public key only — the service_role key is never used). This
-- script grants the API roles access and turns on row-level security with
-- policies scoped to each student's own rows.
--
-- How the platform calls the API: its server presents the anon key, and —
-- after a student signs in — the student's own access token is NOT stored,
-- so row ownership is enforced by these policies for direct client access
-- (auth.uid()) while the platform's server-side mirror writes use the
-- anon role policies below. If you later move the mirror behind per-user
-- tokens, drop the three `TO anon` policies.
-- ============================================================================

-- 1) Table privileges for the Data API roles -------------------------------
grant select, insert, update, delete on public.profiles     to authenticated;
grant select, insert, update on public.profiles     to anon;
grant select, insert, delete on public.attempts     to authenticated;
grant select, insert         on public.attempts     to anon;
grant select, insert, delete on public.game_results to authenticated;
grant select, insert         on public.game_results to anon;

-- 2) Row-level security ------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.attempts     enable row level security;
alter table public.game_results enable row level security;

-- A signed-in student can read and update only their own profile row.
drop policy if exists "profiles: own row read"   on public.profiles;
drop policy if exists "profiles: own row insert" on public.profiles;
drop policy if exists "profiles: own row update" on public.profiles;
create policy "profiles: own row read"
  on public.profiles for select to authenticated
  using (auth.uid() = id);
create policy "profiles: own row insert"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);
create policy "profiles: own row update"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- A signed-in student can read and add only their own attempts / results.
drop policy if exists "attempts: own rows read"   on public.attempts;
drop policy if exists "attempts: own rows insert" on public.attempts;
create policy "attempts: own rows read"
  on public.attempts for select to authenticated
  using (auth.uid() = user_id);
create policy "attempts: own rows insert"
  on public.attempts for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "game_results: own rows read"   on public.game_results;
drop policy if exists "game_results: own rows insert" on public.game_results;
create policy "game_results: own rows read"
  on public.game_results for select to authenticated
  using (auth.uid() = user_id);
create policy "game_results: own rows insert"
  on public.game_results for insert to authenticated
  with check (auth.uid() = user_id);

-- The platform server mirrors profiles/attempts/game results with the
-- public anon key (it never uses service_role). These policies let that
-- mirror write; reads stay owner-only for signed-in users above.
drop policy if exists "profiles: server mirror upsert" on public.profiles;
drop policy if exists "profiles: server mirror update" on public.profiles;
create policy "profiles: server mirror upsert"
  on public.profiles for insert to anon
  with check (true);
create policy "profiles: server mirror update"
  on public.profiles for update to anon
  using (true) with check (true);

drop policy if exists "attempts: server mirror insert" on public.attempts;
create policy "attempts: server mirror insert"
  on public.attempts for insert to anon
  with check (true);

drop policy if exists "game_results: server mirror insert" on public.game_results;
create policy "game_results: server mirror insert"
  on public.game_results for insert to anon
  with check (true);

-- 3) Cross-device profile pictures -----------------------------------------
-- The account's picture state (avatar) and the uploaded photo itself
-- (avatar_photo) live on the profiles row itself, so the same picture
-- shows on every device and in the leaderboards. No extra policies or
-- grants: the per-row policies and table grants above already cover
-- new columns. (Same statement as supabase/avatar-sync.sql, which is
-- the one-time run for projects that already exist.)
alter table public.profiles
  add column if not exists avatar text,
  add column if not exists avatar_photo text;
