-- =====================================================================
-- Emtehanak — social tables for the GitHub Pages edition
-- (friend requests, friendships, game challenges, teams, team
-- battles, exam challenges and the community Q&A)
--
-- Run this file ONCE in the Supabase SQL editor (Dashboard → SQL
-- Editor → New query → paste → Run). It is idempotent: running it
-- again changes nothing.
--
-- Why these tables exist: the Pages edition has no platform server,
-- and these features must persist across sessions and devices and
-- work while the other student is offline — presence/broadcast
-- cannot carry them. The live games themselves (duels, word races,
-- study rooms, board matches, contests) still run over Supabase
-- Realtime and need no tables.
--
-- Table privileges (grants) for the authenticated API role are
-- included below — without them PostgREST rejects every call with
-- 42501 permission denied even when policies exist (the 2026-12-27
-- friend-request bug). RLS is enabled with permissive authenticated
-- policies, matching
-- the project's current state for profiles / attempts /
-- game_results / usage_minutes (see PUBLISHING.md). When you run
-- the launch-time tightening (supabase/tighten-rls.sql), it also
-- replaces these policies with least-privilege ones — its social
-- section at the end covers every table below.
-- =====================================================================

create table if not exists public.friend_requests (
  id bigint generated always as identity primary key,
  from_user uuid not null,
  to_user uuid not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists friend_requests_to_idx on public.friend_requests (to_user, status);
create index if not exists friend_requests_from_idx on public.friend_requests (from_user, status);

create table if not exists public.friendships (
  user_id uuid not null,
  friend_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

create table if not exists public.game_challenges (
  id bigint generated always as identity primary key,
  from_user uuid not null,
  to_user uuid not null,
  kind text not null,
  ref_id bigint not null,
  ref_code text not null,
  game text,
  bank_id text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists game_challenges_to_idx on public.game_challenges (to_user, status);
create index if not exists game_challenges_from_idx on public.game_challenges (from_user, status);

create table if not exists public.teams (
  id bigint generated always as identity primary key,
  name text not null,
  code text not null unique,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  user_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index if not exists team_members_team_idx on public.team_members (team_id);

create table if not exists public.team_battles (
  id bigint generated always as identity primary key,
  team_a_id bigint not null,
  team_b_id bigint,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  seed bigint not null default 0,
  created_by uuid not null,
  status text not null default 'open',
  started_at timestamptz,
  deadline_at timestamptz,
  finished_at timestamptz,
  winner_team_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists team_battles_status_idx on public.team_battles (status);

create table if not exists public.team_battle_plays (
  id bigint generated always as identity primary key,
  battle_id bigint not null references public.team_battles (id) on delete cascade,
  user_id uuid not null,
  team_id bigint not null,
  score int not null default 0,
  correct int not null default 0,
  total int not null default 0,
  awarded_points int,
  created_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create table if not exists public.exam_challenges (
  id bigint generated always as identity primary key,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  topic text,
  seed bigint not null default 0,
  challenger_id uuid not null,
  opponent_id uuid not null,
  challenger_correct int not null default 0,
  challenger_answered int not null default 0,
  opponent_correct int not null default 0,
  opponent_answered int not null default 0,
  winner_id uuid,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists exam_challenges_users_idx on public.exam_challenges (challenger_id, opponent_id, status);

create table if not exists public.exam_challenge_answers (
  id bigint generated always as identity primary key,
  challenge_id bigint not null references public.exam_challenges (id) on delete cascade,
  user_id uuid not null,
  q_index int not null,
  chosen int not null,
  correct int not null default 0,
  elapsed_ms int not null default 0,
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, q_index)
);

create table if not exists public.community_questions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_answers (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.community_questions (id) on delete cascade,
  user_id uuid not null,
  body text not null,
  is_best int not null default 0,
  best_awarded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists community_answers_question_idx on public.community_answers (question_id);


-- Table privileges for the Data API roles. WITHOUT these grants every
-- PostgREST call is rejected with 42501 "permission denied for table"
-- even though the policies below exist — that is exactly the bug the
-- owner hit on 2026-12-27 (adding a friend by code failed with a
-- generic error): the tables and policies were created, the grants
-- were not. RLS policies still decide which rows each role can touch.
grant select, insert, update, delete on public.friend_requests        to authenticated;
grant select, insert, update, delete on public.friendships            to authenticated;
grant select, insert, update, delete on public.game_challenges        to authenticated;
grant select, insert, update, delete on public.teams                  to authenticated;
grant select, insert, update, delete on public.team_members           to authenticated;
grant select, insert, update, delete on public.team_battles           to authenticated;
grant select, insert, update, delete on public.team_battle_plays      to authenticated;
grant select, insert, update, delete on public.exam_challenges        to authenticated;
grant select, insert, update, delete on public.exam_challenge_answers to authenticated;
grant select, insert, update, delete on public.community_questions    to authenticated;
grant select, insert, update, delete on public.community_answers      to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Row Level Security: enabled on every table, with permissive
-- authenticated policies (the project's current pre-tightening
-- state). supabase/tighten-rls.sql replaces them at launch.
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.game_challenges enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_battles enable row level security;
alter table public.team_battle_plays enable row level security;
alter table public.exam_challenges enable row level security;
alter table public.exam_challenge_answers enable row level security;
alter table public.community_questions enable row level security;
alter table public.community_answers enable row level security;

drop policy if exists "social all" on public.friend_requests;
create policy "social all" on public.friend_requests
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.friendships;
create policy "social all" on public.friendships
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.game_challenges;
create policy "social all" on public.game_challenges
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.teams;
create policy "social all" on public.teams
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_members;
create policy "social all" on public.team_members
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_battles;
create policy "social all" on public.team_battles
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_battle_plays;
create policy "social all" on public.team_battle_plays
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.exam_challenges;
create policy "social all" on public.exam_challenges
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.exam_challenge_answers;
create policy "social all" on public.exam_challenge_answers
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.community_questions;
create policy "social all" on public.community_questions
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.community_answers;
create policy "social all" on public.community_answers
  for all to authenticated using (true) with check (true);
