-- ============================================================================
-- Emtehanak × Supabase — cross-device progress sync repair
-- ============================================================================
-- Why this file exists (diagnosed live, 2026-12-05): the SAME account
-- showed different totals on two devices (phone: 22 game points /
-- 5 games / 4 usage minutes; tablet: 76 points / 50 games / 1.3 hours).
--
-- What was actually wrong, verified against the live project:
--   1. `usage_minutes` was EMPTY although the app "mirrored" every
--      usage ping: the live table names its date column `day`, but
--      the app posted `local_date`, so PostgREST refused every write
--      (400 PGRST204) and the app never checked the status. Usage
--      therefore lived only in each device's local storage.
--   2. Game-result / attempt mirrors also never checked the HTTP
--      status and had no retry queue, so any failed mirror was lost
--      permanently and each device kept showing its own local totals.
--   3. `game_results` (and one `attempts` row) hold rows whose
--      `user_id` matches NO current profile — leftovers of accounts
--      that were deleted (the 2026-12-01 test accounts and
--      pre-recreation ids). They are counted for nobody: every board
--      iterates `profiles` and joins totals by profile id.
--
-- THE CODE FIX NEEDS NO SCHEMA CHANGE. The shipped build now writes
-- usage against the real `day` column (read-then-write, verified),
-- checks every mirror's status with a durable retry outbox, and
-- reconciles each device against the account's shared totals at
-- sign-in (max-merge: it only ever RAISES the shared record to the
-- highest device's real numbers, never lowers anyone). The owner's
-- own numbers repair themselves the next time he signs in on the
-- tablet (the device holding the higher local record): its 76
-- points / 50 games / ~78 usage minutes are pushed up, and the phone
-- then reads the same shared totals.
--
-- THIS FILE IS ONLY FOR THE ORPHAN ROWS (item 3), and it is
-- deliberately conservative:
--   • Section A is read-only reporting — run it first.
--   • Section B reassigns ONE orphan id to ONE current profile. It
--     is a TEMPLATE with placeholders: run it only for an orphan you
--     have confirmed (from section A + the account's history) really
--     belongs to that student. The 2026-12-01 orphans visible today
--     belong to DELETED TEST ACCOUNTS — reassigning them to a real
--     student would fabricate progress, so they are meant to be left
--     alone (they are invisible to every board). Nothing in this file
--     deletes anything.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- A) REPORT — who owns what, and which rows are orphaned (read-only)
-- ---------------------------------------------------------------------------

-- A1. Per-account shared totals for every CURRENT profile.
select p.email,
       p.id as profile_id,
       coalesce(g.points, 0)  as game_points,
       coalesce(g.rows, 0)    as games_played,
       coalesce(a.correct, 0) as exam_correct,
       coalesce(a.answered, 0) as exam_answered,
       coalesce(u.minutes, 0) as usage_minutes
from public.profiles p
left join (select user_id, sum(points) as points, count(*) as rows
             from public.game_results group by user_id) g on g.user_id = p.id
left join (select user_id, sum(score) as correct, sum(total) as answered
             from public.attempts group by user_id) a on a.user_id = p.id
left join (select user_id, sum(minutes) as minutes
             from public.usage_minutes group by user_id) u on u.user_id = p.id
order by p.created_at;

-- A2. Orphaned game_results: user ids with rows but no profile.
select gr.user_id as orphan_user_id,
       sum(gr.points) as game_points,
       count(*) as games_played,
       min(gr.created_at) as first_row,
       max(gr.created_at) as last_row
from public.game_results gr
left join public.profiles p on p.id = gr.user_id
where p.id is null
group by gr.user_id
order by last_row;

-- A3. Orphaned attempts: user ids with rows but no profile.
select at.user_id as orphan_user_id,
       sum(at.score) as exam_correct,
       sum(at.total) as exam_answered,
       count(*) as exams,
       min(at.created_at) as first_row,
       max(at.created_at) as last_row
from public.attempts at
left join public.profiles p on p.id = at.user_id
where p.id is null
group by at.user_id
order by last_row;

-- A4. Usage sanity: the shared usage record, per account per day.
-- (Before the code fix this returned zero rows for everyone.)
select user_id, day, minutes
from public.usage_minutes
order by day desc, user_id
limit 100;

-- ---------------------------------------------------------------------------
-- B) TEMPLATE — reassign ONE confirmed orphan to its real owner
-- ---------------------------------------------------------------------------
-- Replace BOTH placeholders, then run the three statements together.
--   '<orphan_user_id>'   — an id from report A2/A3 that you confirmed
--                          belongs to the student (e.g. the student's
--                          own pre-recreation account id).
--   '<current_profile_id>' — that student's CURRENT profiles.id
--                          (report A1; for the platform owner today it
--                          is 3c7db07e-cd2c-430a-aa80-b5e0ad8076db).
-- This MOVES rows; it never deletes and never changes any points.

-- update public.game_results
--    set user_id = '<current_profile_id>'
--  where user_id = '<orphan_user_id>';
--
-- update public.attempts
--    set user_id = '<current_profile_id>'
--  where user_id = '<orphan_user_id>';
--
-- update public.usage_minutes
--    set user_id = '<current_profile_id>'
--  where user_id = '<orphan_user_id>';

-- ---------------------------------------------------------------------------
-- C) OPTIONAL — a uniqueness guard for usage days
-- ---------------------------------------------------------------------------
-- The app writes usage with read-then-write and does not need this,
-- but if you ever want database-level protection against duplicate
-- (account, day) rows, first check for duplicates:
--
--   select user_id, day, count(*) from public.usage_minutes
--    group by user_id, day having count(*) > 1;
--
-- and only when that returns no rows:
--
--   create unique index if not exists usage_minutes_user_day_key
--     on public.usage_minutes (user_id, day);
-- ============================================================================
