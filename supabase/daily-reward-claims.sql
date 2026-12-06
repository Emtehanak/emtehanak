-- =====================================================================
-- Emtehanak — daily reward claims table for the GitHub Pages edition
--
-- Run this file ONCE in the Supabase SQL editor (Dashboard → SQL
-- Editor → New query → paste → Run). It is idempotent: running it
-- again changes nothing. The same text is embedded in the platform
-- itself (Admin → النشر العام → «انسخ سكربت المكافأة اليومية»).
--
-- Why this table exists: the daily reward box must pay EXACTLY ONCE
-- per account per day, even when the student is signed in on two
-- devices at the same time. Until now the Pages edition decided
-- claims from the account's shared `game_results` "rewardbox" rows
-- (read → decide → insert), which closes the sequential case (claim
-- on one device, then open the other) but not two devices tapping
-- claim in the very same seconds: both reads pass before either
-- insert lands, and both devices pay.
--
-- This table carries the one thing the shared record was missing —
-- a UNIQUE (user_id, local_date) constraint enforced by Postgres
-- itself. The claim becomes a single INSERT: the first device wins,
-- the second gets a unique-violation (409) and is answered
-- "already claimed", in the same instant, with no race window.
--
-- The platform detects this table automatically: while it does not
-- exist yet, claims keep using the previous shared-record flow, so
-- running this script is a safe, separate step — nothing breaks
-- before or after.
-- =====================================================================

create table if not exists public.daily_reward_claims (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  local_date date not null,
  streak integer not null,
  points integer not null,
  created_at timestamptz not null default now(),
  unique (user_id, local_date)
);
create index if not exists daily_reward_claims_user_idx
  on public.daily_reward_claims (user_id, local_date);

-- Table privileges for the Data API roles (same shape as
-- fix-permissions.sql): the browser writes with the student's own
-- authenticated session; anon gets nothing on this table.
grant select, insert on public.daily_reward_claims to authenticated;

-- Row-level security: a signed-in student can read and add ONLY
-- their own claim rows. No update, no delete — a claim, once made,
-- is the record.
alter table public.daily_reward_claims enable row level security;

drop policy if exists "daily_reward_claims: own rows read"   on public.daily_reward_claims;
drop policy if exists "daily_reward_claims: own rows insert" on public.daily_reward_claims;
create policy "daily_reward_claims: own rows read"
  on public.daily_reward_claims for select to authenticated
  using (auth.uid() = user_id);
create policy "daily_reward_claims: own rows insert"
  on public.daily_reward_claims for insert to authenticated
  with check (auth.uid() = user_id);

-- Backfill: days already claimed through the shared rewardbox rows
-- become claim rows, so the day a student already took can never be
-- claimed again through the new path. The claiming device's local
-- day is the day its row was written (Africa/Cairo — the platform's
-- audience timezone; the row's points are carried over, and the
-- streak is rebuilt by the client from the calendar exactly like
-- the rewardbox merge does). Duplicates the old bug may have
-- produced collapse into the single earliest row per day.
insert into public.daily_reward_claims (user_id, local_date, streak, points, created_at)
select user_id,
       (created_at at time zone 'Africa/Cairo')::date,
       0,
       points,
       created_at
from (
  select user_id, points, created_at,
         row_number() over (
           partition by user_id, (created_at at time zone 'Africa/Cairo')::date
           order by created_at asc
         ) as rn
  from public.game_results
  where game = 'rewardbox' and points > 0
) earliest
where rn = 1
on conflict (user_id, local_date) do nothing;
