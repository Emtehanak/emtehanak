-- ============================================================================
-- Emtehanak × Supabase — RLS TIGHTENING for the public launch (PREPARED)
-- ============================================================================
-- STATUS: prepared 2026-12-03; REVISED 2026-12-29 after a full audit of
-- what the client actually reads. The first draft's own-row-only reads
-- would have broken the leaderboard (cross-student aggregates), the
-- admin panel (all accounts + dossiers) and friend lookup. This
-- revision keeps those working safely: profiles stay readable by
-- signed-in students (names/avatars for boards & friends; anon gets
-- NO read), attempts/game_results/usage become own-row-or-admin, the
-- leaderboard aggregates move behind a security-definer RPC that
-- returns totals only (client tries the RPC first, falls back to the
-- old direct reads until this script runs), daily_reward_claims is
-- covered, and a trigger stops any non-admin from changing a role
-- (self-promotion to admin). It has NOT been run yet — running it is
-- one of the owner's launch steps (see below).
-- Original status note: prepared in the repo on 2026-12-03 as part of the GitHub Pages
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
      and tablename in ('profiles', 'attempts', 'game_results', 'usage_minutes', 'daily_reward_claims', 'daily_reward_claims')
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

-- 2b) Admin helper + role-escalation guard -----------------------------------
-- is_admin(): true only when the caller's own profile row says admin.
-- security definer so policies can consult profiles without recursion.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.profiles
  where id = auth.uid() and role = 'admin'
) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Nobody but an admin may change a role: a signed-in student inserting
-- their first profile row is forced to 'student', and role updates by
-- non-admins (including the anon server mirror, which has no uid) are
-- frozen. The owner's existing admin row is untouched.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then
      new.role := 'student';
    end if;
  elsif new.role is distinct from old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before insert or update on public.profiles
  for each row execute function public.guard_profile_role();

-- 3) profiles — signed-in read (leaderboard/friends/admin lists show
--    names and avatars cross-student by design); writes stay own-row,
--    except admins who manage accounts. Anon gets NO select. ----------
create policy "profiles: signed-in read"
  on public.profiles for select to authenticated
  using (true);
create policy "profiles: admin update"
  on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "profiles: admin delete"
  on public.profiles for delete to authenticated
  using (public.is_admin());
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
create policy "attempts: own or admin read"
  on public.attempts for select to authenticated
  using (auth.uid() = user_id or public.is_admin());
create policy "attempts: admin delete"
  on public.attempts for delete to authenticated
  using (public.is_admin());
create policy "attempts: own rows insert"
  on public.attempts for insert to authenticated
  with check (auth.uid() = user_id);
create policy "attempts: server mirror insert"
  on public.attempts for insert to anon
  with check (true);

-- 5) game_results — own rows only ----------------------------------------------
create policy "game_results: own or admin read"
  on public.game_results for select to authenticated
  using (auth.uid() = user_id or public.is_admin());
create policy "game_results: admin delete"
  on public.game_results for delete to authenticated
  using (public.is_admin());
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
    execute 'create policy "usage_minutes: own or admin read"
      on public.usage_minutes for select to authenticated
      using (auth.uid() = user_id or public.is_admin())';
    execute 'create policy "usage_minutes: admin delete"
      on public.usage_minutes for delete to authenticated
      using (public.is_admin())';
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

-- 6b) daily_reward_claims — own rows only (guarded) --------------------------
do $$
begin
  if to_regclass('public.daily_reward_claims') is not null then
    execute 'alter table public.daily_reward_claims enable row level security';
    execute 'create policy "daily_reward_claims: own rows read"
      on public.daily_reward_claims for select to authenticated
      using (auth.uid() = user_id)';
    execute 'create policy "daily_reward_claims: own rows insert"
      on public.daily_reward_claims for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "daily_reward_claims: admin delete"
      on public.daily_reward_claims for delete to authenticated
      using (public.is_admin())';
    execute 'grant select, insert, delete on public.daily_reward_claims to authenticated';
  end if;
end $$;

-- 6c) Leaderboard totals RPC --------------------------------------------------
-- The boards need every account's TOTALS, not their rows. This
-- security-definer function returns aggregates only, so attempts /
-- game_results / usage_minutes can stay own-row-or-admin above.
-- The client calls this first and falls back to direct reads while
-- the function does not exist yet (before this script runs).
create or replace function public.leaderboard_totals()
returns table (
  user_id uuid, exams integer, questions_answered integer,
  correct_answers integer, game_points integer, games_played integer,
  usage_minutes integer
)
language sql stable security definer set search_path = public
as $$
  select p.id,
    coalesce(a.exams, 0)::integer, coalesce(a.answered, 0)::integer,
    coalesce(a.correct, 0)::integer, coalesce(g.points, 0)::integer,
    coalesce(g.played, 0)::integer, coalesce(u.minutes, 0)::integer
  from public.profiles p
  left join (select user_id, count(*) exams, sum(total) answered,
                    sum(score) correct
             from public.attempts group by user_id) a on a.user_id = p.id
  left join (select user_id, sum(points) points, count(*) played
             from public.game_results group by user_id) g on g.user_id = p.id
  left join (select user_id, sum(minutes) minutes
             from public.usage_minutes group by user_id) u on u.user_id = p.id
$$;
revoke all on function public.leaderboard_totals() from public;
grant execute on function public.leaderboard_totals() to authenticated;

-- 7) Social tables — friends, challenges, teams, battles, exam challenges,
--    community (guarded: skipped for any table that does not exist yet;
--    these are created by supabase/social-tables.sql). Policies are scoped
--    to the people each row actually involves; team/battle/community rows
--    stay readable by signed-in students because the team leaderboard,
--    the open-battles lobby and the community feed are cross-student by
--    design (they expose names and scores, never private progress).
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('friend_requests', 'friendships', 'game_challenges',
        'teams', 'team_members', 'team_battles', 'team_battle_plays',
        'exam_challenges', 'exam_challenge_answers',
        'community_questions', 'community_answers')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;

  if to_regclass('public.friend_requests') is not null then
    execute 'alter table public.friend_requests enable row level security';
    execute 'create policy "friend_requests: parties read"
      on public.friend_requests for select to authenticated
      using (auth.uid() in (from_user, to_user))';
    execute 'create policy "friend_requests: send as self"
      on public.friend_requests for insert to authenticated
      with check (auth.uid() = from_user)';
    execute 'create policy "friend_requests: parties update"
      on public.friend_requests for update to authenticated
      using (auth.uid() in (from_user, to_user))
      with check (auth.uid() in (from_user, to_user))';
  end if;

  if to_regclass('public.friendships') is not null then
    execute 'alter table public.friendships enable row level security';
    execute 'create policy "friendships: own list read"
      on public.friendships for select to authenticated
      using (auth.uid() = user_id)';
    execute 'create policy "friendships: pair insert"
      on public.friendships for insert to authenticated
      with check (auth.uid() in (user_id, friend_id))';
    execute 'create policy "friendships: own rows delete"
      on public.friendships for delete to authenticated
      using (auth.uid() = user_id)';
  end if;

  if to_regclass('public.game_challenges') is not null then
    execute 'alter table public.game_challenges enable row level security';
    execute 'create policy "game_challenges: parties read"
      on public.game_challenges for select to authenticated
      using (auth.uid() in (from_user, to_user))';
    execute 'create policy "game_challenges: send as self"
      on public.game_challenges for insert to authenticated
      with check (auth.uid() = from_user)';
    execute 'create policy "game_challenges: parties update"
      on public.game_challenges for update to authenticated
      using (auth.uid() in (from_user, to_user))
      with check (auth.uid() in (from_user, to_user))';
  end if;

  if to_regclass('public.teams') is not null then
    execute 'alter table public.teams enable row level security';
    execute 'create policy "teams: discoverable read"
      on public.teams for select to authenticated using (true)';
    execute 'create policy "teams: create as owner"
      on public.teams for insert to authenticated
      with check (auth.uid() = owner_id)';
    execute 'create policy "teams: owner update"
      on public.teams for update to authenticated
      using (auth.uid() = owner_id) with check (auth.uid() = owner_id)';
    execute 'create policy "teams: owner delete"
      on public.teams for delete to authenticated
      using (auth.uid() = owner_id)';
  end if;

  if to_regclass('public.team_members') is not null then
    execute 'alter table public.team_members enable row level security';
    execute 'create policy "team_members: discoverable read"
      on public.team_members for select to authenticated using (true)';
    execute 'create policy "team_members: join as self"
      on public.team_members for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "team_members: leave as self"
      on public.team_members for delete to authenticated
      using (auth.uid() = user_id)';
  end if;

  if to_regclass('public.team_battles') is not null then
    execute 'alter table public.team_battles enable row level security';
    execute 'create policy "team_battles: lobby read"
      on public.team_battles for select to authenticated using (true)';
    execute 'create policy "team_battles: create as creator"
      on public.team_battles for insert to authenticated
      with check (auth.uid() = created_by)';
    execute 'create policy "team_battles: participants update"
      on public.team_battles for update to authenticated
      using (exists (select 1 from public.team_members m
        where m.user_id = auth.uid() and m.team_id in (team_a_id, team_b_id)))
      with check (exists (select 1 from public.team_members m
        where m.user_id = auth.uid() and m.team_id in (team_a_id, team_b_id)))';
  end if;

  if to_regclass('public.team_battle_plays') is not null then
    execute 'alter table public.team_battle_plays enable row level security';
    execute 'create policy "team_battle_plays: battle read"
      on public.team_battle_plays for select to authenticated using (true)';
    execute 'create policy "team_battle_plays: play as self"
      on public.team_battle_plays for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "team_battle_plays: participants update"
      on public.team_battle_plays for update to authenticated
      using (exists (select 1 from public.team_battles b
        join public.team_members m on m.user_id = auth.uid()
          and m.team_id in (b.team_a_id, b.team_b_id)
        where b.id = battle_id))
      with check (exists (select 1 from public.team_battles b
        join public.team_members m on m.user_id = auth.uid()
          and m.team_id in (b.team_a_id, b.team_b_id)
        where b.id = battle_id))';
  end if;

  if to_regclass('public.exam_challenges') is not null then
    execute 'alter table public.exam_challenges enable row level security';
    execute 'create policy "exam_challenges: parties read"
      on public.exam_challenges for select to authenticated
      using (auth.uid() in (challenger_id, opponent_id))';
    execute 'create policy "exam_challenges: create as challenger"
      on public.exam_challenges for insert to authenticated
      with check (auth.uid() = challenger_id)';
    execute 'create policy "exam_challenges: parties update"
      on public.exam_challenges for update to authenticated
      using (auth.uid() in (challenger_id, opponent_id))
      with check (auth.uid() in (challenger_id, opponent_id))';
  end if;

  if to_regclass('public.exam_challenge_answers') is not null then
    execute 'alter table public.exam_challenge_answers enable row level security';
    execute 'create policy "exam_challenge_answers: parties read"
      on public.exam_challenge_answers for select to authenticated
      using (exists (select 1 from public.exam_challenges c
        where c.id = challenge_id
          and auth.uid() in (c.challenger_id, c.opponent_id)))';
    execute 'create policy "exam_challenge_answers: answer as self"
      on public.exam_challenge_answers for insert to authenticated
      with check (auth.uid() = user_id and exists (
        select 1 from public.exam_challenges c
        where c.id = challenge_id
          and auth.uid() in (c.challenger_id, c.opponent_id)))';
  end if;

  if to_regclass('public.community_questions') is not null then
    execute 'alter table public.community_questions enable row level security';
    execute 'create policy "community_questions: feed read"
      on public.community_questions for select to authenticated using (true)';
    execute 'create policy "community_questions: post as self"
      on public.community_questions for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "community_questions: author update"
      on public.community_questions for update to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id)';
  end if;

  if to_regclass('public.community_answers') is not null then
    execute 'alter table public.community_answers enable row level security';
    execute 'create policy "community_answers: feed read"
      on public.community_answers for select to authenticated using (true)';
    execute 'create policy "community_answers: post as self"
      on public.community_answers for insert to authenticated
      with check (auth.uid() = user_id)';
    execute 'create policy "community_answers: author or question owner update"
      on public.community_answers for update to authenticated
      using (auth.uid() = user_id or exists (
        select 1 from public.community_questions q
        where q.id = question_id and q.user_id = auth.uid()))
      with check (auth.uid() = user_id or exists (
        select 1 from public.community_questions q
        where q.id = question_id and q.user_id = auth.uid()))';
  end if;
end $$;


-- Social-table privileges: the same grants social-tables.sql carries,
-- repeated here (guarded per table) so running ONLY this file also
-- fixes a project where the social tables exist without grants —
-- the 42501 "permission denied" friend-request bug of 2026-12-27.
do $$
declare
  t text;
begin
  foreach t in array array['friend_requests','friendships','game_challenges',
    'teams','team_members','team_battles','team_battle_plays',
    'exam_challenges','exam_challenge_answers','community_questions',
    'community_answers']
  loop
    if to_regclass('public.' || t) is not null then
      execute format(
        'grant select, insert, update, delete on public.%I to authenticated', t);
    end if;
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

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
--     and tablename in ('profiles', 'attempts', 'game_results', 'usage_minutes', 'daily_reward_claims',
--       'friend_requests', 'friendships', 'game_challenges', 'teams',
--       'team_members', 'team_battles', 'team_battle_plays', 'exam_challenges',
--       'exam_challenge_answers', 'community_questions', 'community_answers')
--   order by tablename, policyname;
