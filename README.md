# منصة امتحانك — Emtehanak

منصة اختبارات تفاعلية لطلاب مصر في كل المراحل (ابتدائي، إعدادي، ثانوي):
**86 بنك أسئلة × 1,000 سؤال = 86,000 سؤال** مع الشرح، بواجهة عربية/إنجليزية
كاملة (RTL/LTR)، وثيم فاتح وداكن، وتدفّق مصمّم للموبايل أولاً مع شريط تنقّل سفلي ثابت.

An interactive exam platform for Egyptian school students (primary, preparatory
and secondary): **86 question banks × 1,000 questions = 86,000 questions** with
explanations, a full Arabic/English UI (RTL/LTR), light/dark themes, and a
mobile-first flow with a fixed bottom navigation bar.

## Features

- **Exams & practice** — timed exam mode and instant-feedback practice mode,
  per stage → grade → subject, with review of every answer.
- **Accounts on the platform's own server, mirrored to Supabase** — sign up /
  sign in with email or Egyptian mobile. Sign-in is always two steps for
  security: a correct password (at sign-in **and** at account creation) is
  followed by a mandatory one-time code before any session is issued — the
  code is emailed via Supabase (8 digits) for linked email accounts, with the
  platform's own 6-digit code as the on-screen channel for phone/unlinked
  accounts and as the backup alongside every emailed code; signing in with
  a code directly remains available as the alternative tab. Every account gets **one permanent UUID (`account_id`)**
  that is assigned once and never changes — not on refresh, not on another
  device — and all progress, exam results and game results are tied to it.
  Passwords are stored only as salted PBKDF2 hashes; parents/teachers can
  link a student (by identifier or personal link code) and follow their
  progress.
- **Supabase sync (with local fallback)** — email accounts are mirrored to
  the Supabase project **Emtehanak**: registration also creates the Supabase
  Auth user, email sign-in codes are sent and verified by **Supabase Auth**
  (8-digit OTP by email), and the first Supabase sign-in with the same email
  links a pre-existing local account to its permanent **Supabase UUID**
  (`auth.users` id, stored in `users.supabase_id` and in the Supabase
  `profiles` table). Profiles, exam attempts and game results are mirrored
  to the Supabase `profiles` / `attempts` / `game_results` tables. Every
  Supabase call is best-effort: if Supabase is unreachable or rejects a
  call, the platform's own server keeps working as the fallback (local
  6-digit codes, local progress) and nothing is blocked or lost. Only the
  public `anon` key is used (see `server/src/supabase-config.ts`) — the
  `service_role` key is **never** used or stored anywhere in this repo.
  - ⚠️ **One-time setup still required in the Supabase dashboard:** the
    project's tables were created without API privileges, so PostgREST
    currently answers `42501 permission denied` to the anon role and the
    mirror cannot write yet. Run [`supabase/fix-permissions.sql`](supabase/fix-permissions.sql)
    once in the project's SQL Editor to grant access and enable the
    row-level-security policies; the Settings screen shows the live sync
    state (connected / tables pending / unreachable).
  - 📧 **Email template step (required for emailed codes):** Supabase renders
    the sign-in email from the project's dashboard email template. The
    default **Magic Link** template contains only a sign-in *link*
    (`{{ .ConfirmationURL }}`) — and that link redirects to the project's
    Site URL, which still defaults to `http://localhost:3000`, so it opens a
    dead page on a phone. In **Authentication → Email Templates**, set the
    **Magic Link** (and **Confirm sign up**) template body to the code
    version below so the email carries the 8-digit code the platform asks
    for:
    ```html
    <h2>Your sign-in code</h2>
    <p>Your Emtehanak sign-in code is:</p>
    <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px;">{{ .Token }}</p>
    <p>Enter it in the platform to sign in. It expires in one hour — never share it.</p>
    ```
    Until that is done, the platform still signs students in: every emailed
    request also issues a local 6-digit backup code, revealed on the login
    screen when the student taps “the email contained a link instead of a
    code?”. (Optionally also set **Authentication → URL Configuration →
    Site URL** away from the `localhost:3000` default; with the code
    template above, no emailed link is needed at all.)
  - 📧 **Email sending:** the project sends through a custom SMTP provider
    (Brevo) configured under Authentication → Settings in the dashboard,
    which lifts Supabase's very low built-in send rate. If sending is ever
    throttled or unavailable, the platform automatically falls back to its
    local sign-in codes, so students are never locked out.
- **Educational games corner (ركن الترفيه التعليمي)** — six interactive games
  built from the platform's own questions for the student's stage/grade/subject:
  speed race, true/false streak, drag-to-order, drag-to-match, drag-to-classify
  and a flip-card memory game. Drag & drop (with tap fallbacks), instant
  right/wrong feedback, combos, hearts, animated timers, difficulty levels,
  points, badges, day streaks, a daily challenge and a leaderboard. Results
  are saved to the student's account and shown under «تقدّمي».
- **Curricula (المناهج)** — per-subject curriculum units plus links to the
  official free sources only (Ministry of Education e-library & textbooks,
  Egyptian Knowledge Bank). No third-party commercial books are hosted.
- **Progress** — every attempt and game result is stored server-side per
  account, with JSON export/import.

## Public launch — GitHub + Render + Supabase (prepared 2026-12-03, NOT live yet)

> **Step-by-step launch guide: [`PUBLISHING.md`](PUBLISHING.md)** — what is
> prepared in the code, and the exact remaining owner steps (git push,
> Render Blueprint, Supabase RLS + Site URL, sign-in test from Egypt). The
> project is a local Git repository with an initial commit on `main` and
> `origin` set to `https://github.com/Emtehanak/emtehanak.git`, so the push
> is a single `git push -u origin main` from any device signed in to the
> owner's GitHub account.

The launch path was corrected on 2026-12-03: **`*.netlify.app` addresses
are blocked in Egypt**, where the platform's students are, so Netlify is
out. **GitHub is the permanent publishing source** and the platform's own
server is deployed on **Render's free plan** (`https://emtehanak.onrender.com`),
which opens in Egypt and — unlike a static host — runs the full platform.

**Prepared in this repo**

- [`standalone/server.ts`](standalone/server.ts) — a standalone Bun server
  that serves the built client and runs the same server actions and
  privileged handlers from the same origin, with a local SQLite database
  (repo migrations applied on first boot) and filesystem blob storage.
  Verified outside Muse: it builds, boots, serves question banks and
  registers and stores a real account. AI features use an
  OpenAI-compatible API when `INFERENCE_API_KEY` is set in the server
  environment; without it they answer "not configured" and everything
  else works.
- [`render.yaml`](render.yaml) — the Render Blueprint: a free web service
  (Frankfurt region) built by [`standalone/render-build.sh`](standalone/render-build.sh)
  (which temporarily points the `@hatch/space-sdk` dependency at the
  vendored copy in `standalone/vendor/` during the build, since the
  Muse-local path does not exist on Render) and started with
  `bun standalone/dist/server.js`. Every push to `main` redeploys
  automatically.
- [`supabase/tighten-rls.sql`](supabase/tighten-rls.sql) — the launch-time RLS
  tightening script (prepared, **not run**): drops every existing policy on
  `profiles` / `attempts` / `game_results` / `usage_minutes` and recreates
  least-privilege ones — each signed-in student touches only their own rows
  (`auth.uid()`), while the platform server's anon-key mirror keeps insert
  (and profile upsert) but loses all reads. This replaces the temporary
  permissive "for all" policies that were enabled during the 2026-12-01
  wiring tests.
- **Admin panel → «النشر العام على Render»** — a live readiness section
  (admin accounts only) that probes the real Supabase connection, checks
  `render.yaml` + the standalone server on disk, and shows this same
  checklist with honest statuses.

**Free-plan limits, stated plainly**

- The free service **sleeps after ~15 minutes** without traffic; the first
  visit afterwards takes about a minute to wake it.
- The free filesystem is **ephemeral and has no persistent disk**: the
  standalone server's SQLite database and uploaded files are wiped on
  every deploy / restart / spin-down, so accounts and progress created on
  the free Render copy are **not durable**. Supabase keeps its mirror and
  Auth accounts, but the server database is the working store. Durable
  data = a paid Render instance with a persistent disk mounted at
  `DATA_DIR` — no code change needed.

**Still required outside the code (owner steps, in order)**

1. Push this repository to GitHub: **Emtehanak/emtehanak** (needs the owner's
   own GitHub sign-in).
2. In Render (owner's login): *New → Blueprint* → connect the repo → Apply —
   settings come from `render.yaml`.
3. In the Supabase dashboard: run `supabase/tighten-rls.sql` once in the SQL
   Editor, then set **Authentication → URL Configuration → Site URL** to
   `https://emtehanak.onrender.com` (it still points at `http://localhost:3000`).
4. Real sign-in test from Egypt: open the Render address on a phone, sign
   in with an emailed code, and confirm the code arrives and the platform
   works. Only after this test is the launch actually confirmed.

## Repository layout

| Path | What it is |
| --- | --- |
| `client/` | React + Tailwind client (`client/src/App.tsx` main flow, `Games.tsx` games corner, `Curricula.tsx`, `i18n.ts` AR/EN strings) |
| `client/src/assets/` | Owned images: stage artwork, logo, question illustrations |
| `server/src/actions.ts` | Typed server actions: catalog, exams, accounts/auth (password + OTP), progress, games, leaderboard |
| `server/src/schema.ts` | Drizzle/SQLite schema (users, sessions, attempts, game results, settings…) |
| `server/src/privileged.ts` | Host-side handlers (question-bank file loading, Supabase Auth/REST calls) |
| `server/src/supabase-config.ts` | Supabase connection config — project URL + public `anon` key only, never any secret |
| `supabase/fix-permissions.sql` | One-time dashboard SQL: table grants + RLS policies for `profiles` / `attempts` / `game_results` |
| `render.yaml` + `standalone/` | Render Blueprint + the standalone Bun server for the public launch (build/start commands, same-origin client + actions) |
| `supabase/tighten-rls.sql` | Launch-time RLS tightening script (prepared, not yet run): per-user `auth.uid()` policies replacing the temporary permissive ones |
| `server/data/` | The 86 cleaned question banks (JSON, 1,000 questions each) |
| `drizzle/` | SQL migrations, applied in order |
| `DATA-PLAN.md` | Data provenance: sources, audits and every content fix applied to the banks |

## Develop & build

```bash
bun install
bun run typecheck   # client + server
bun run build       # builds server actions and the client bundle
```

The question banks are static, user-supplied content converted once into
`server/data/` and lazy-loaded per subject by the server — they are never
bundled into the client. User data lives in the platform database (`app.db`,
git-ignored) and is read fresh on every open.
