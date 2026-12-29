// ============================================================================
// Static backend for the GitHub Pages edition of منصة امتحانك.
//
// The Muse-hosted edition runs the platform's own server actions
// (server/src/actions.ts). GitHub Pages serves static files only, so
// this module re-implements the platform's CORE action surface directly
// in the browser, against the same real backends the owner chose:
//
//   • Supabase Auth — accounts and sign-in. Email codes are sent by
//     Supabase through the Brevo SMTP already configured on the project
//     (the "Magic link or OTP" template renders the 8-digit code).
//   • Supabase tables — profiles / attempts / game_results /
//     usage_minutes hold the account and its progress summaries, under
//     the student's own authenticated session (RLS: own rows only).
//   • Static question banks — banks/<bankId>.json shipped with the site
//     (see staticBanks.ts), sampled with the server's own logic.
//   • This browser's local storage — the full working data of THIS
//     device (attempt details, game history, settings, store…), the
//     same role the platform server's database plays in the hosted
//     edition. Summaries mirror to Supabase exactly like the server
//     mirrors them (subject/score/total per attempt, game/points per
//     result), so the account record in Supabase stays the same shape.
//
// The smart assistant works in this edition too, in the browser: a
// local engine answering greetings and everyday chat, general
// knowledge, the shipped banks + curriculum facts, and optional
// Gemini with the student's own key (localAi.ts) — the chat surfaces
// call that engine directly rather than these actions. Voice here is
// the free neural Read-Aloud voice (edgeTts.ts — a natural Egyptian
// Arabic neural voice, primary everywhere) with the browser's own
// speech synthesis as fallback; the platform's Helio server voice
// itself stays hosted-only. The spoken surfaces (assistant answers,
// topic explanations, read-aloud questions, the oral exam,
// pronunciation and recitation models) all speak through that chain.
// Online BOARD matches work in full — by code, by quick match and
// through the open-challenges lobby — over Supabase Realtime
// (realtimeMatch.ts), and so do the LIVE CONTESTS and the WEEKLY
// TOURNAMENT (realtimeSocial.ts), with the same points and rules.
// Quests, the daily reward box, seasonal challenges and the
// notification center are computed locally from the student's own
// recorded activity with the hosted edition's exact rules. Points,
// levels and ranks merge this device's rows with the account's
// Supabase-mirrored totals, so they match the hosted edition across
// devices. The admin panel works as well: accounts, roles, points
// and level/rank control read and write the shared Supabase tables,
// while bans, announcements, curriculum-fact edits and guardian
// links live in a device-wide store (the four Supabase tables have
// no room for them) — real on the managing device, as PUBLISHING.md
// states honestly. Live duels, word races and group study rooms run
// over Realtime too (realtimePeers.ts) with the hosted edition's
// rules and anti-farming points, and friends, direct challenges,
// teams, team battles, exam challenges and the community Q&A live
// in dedicated Supabase tables the owner creates once
// (supabase/social-tables.sql) — until then those actions answer
// with honest empty states / a setup error, never a fake. What
// still fundamentally needs the platform server is only the
// platform's own natural voice (Helio) and photo OCR/translation
// without a Gemini key + handwriting review. See PUBLISHING.md for
// the full honest list.
//
// Only the public anon key is used (supabasePublic.ts). No secret of
// any kind ships in this file.
// ============================================================================

import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabasePublic";
import {
bankTopics,
bankUnits,
flashcardDeck,
loadQuran,
mindMapData,
sampleBank,
sampleBankTopics,
searchBanks,
topicScript,
topicSummary,
type BankQuestion,
} from "./staticBanks";
import { FACTS_OVERRIDE_KEY, getEffectiveFacts } from "./curriculumFacts";
import { PUBLISH_GUIDE_MD, PUBLISH_RLS_SQL } from "./publishKit";

// ---------- storage keys ----------

const SESSION_KEY = "emtehanak.sb.session.v1";
/** Legacy DEVICE-WIDE profile cache slot (pre-fix). It was shared by
 *  every account that ever signed in on the browser, which is how a
 *  fresh test account could open wearing the platform owner's name
 *  and admin badge over its own email (see fetchProfile). It is never
 *  read any more and is purged on sight; the live cache is keyed by
 *  account id (profileKeyFor below). */
const LEGACY_PROFILE_KEY = "emtehanak.sb.profile.v1";
const PROFILE_KEY_PREFIX = "emtehanak.sb.profile.v1.";

function profileKeyFor(userId: string): string {
  return `${PROFILE_KEY_PREFIX}${userId}`;
}
const PENDING_KEY = "emtehanak.sb.pending.v1";
const RECOVERY_KEY = "emtehanak.sb.recovery.v1";
const SETTINGS_KEY = "emtehanak.sb.settings.v1";
const DATA_PREFIX = "emtehanak.sb.data.v1.";

function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
function lsDel(key: string): void {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
function readJson<T>(key: string, fallback: T): T {
  const raw = lsGet(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}
function writeJson(key: string, value: unknown): void {
  lsSet(key, JSON.stringify(value));
}

// ---------- Supabase HTTP (anon key + the student's own JWT) ----------

interface SbSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  userId: string;
  email: string;
}

function loadSession(): SbSession | null {
  const s = readJson<SbSession | null>(SESSION_KEY, null);
  return s && typeof s.accessToken === "string" ? s : null;
}
function saveSession(s: SbSession | null): void {
  if (s) writeJson(SESSION_KEY, s);
  else lsDel(SESSION_KEY);
}

interface SbResult { status: number; body: unknown }

/** Auth calls are SLOW against this project in practice — measured
 *  ~8s for a password grant and ~11s for an OTP send — so every
 *  /auth/ request gets a 60s budget instead of the 12s default that
 *  used to cut sign-in off mid-flight, plus ONE retry on a
 *  network-level failure (a dropped connection: fetch rejects with
 *  no response at all). Our own timeout abort is NOT retried — the
 *  request already had its full budget — and an HTTP response, even
 *  an error one, is an answer and is returned, never retried.
 *
 *  EXCEPTION — the password sign-in flow (`login` below) does NOT use
 *  this generous policy: the owner watched it hang for minutes when
 *  the request never even reached Supabase (2026-12-04). Sign-in runs
 *  under the strict LOGIN_* ceilings instead: one password attempt
 *  and a hard 60s deadline over the whole operation. Callers opt in
 *  per request with `strictBudget: true` (+ `maxAttempts: 1`). */
const AUTH_TIMEOUT_MS = 60000;

/** Strict ceilings for the whole password sign-in operation in this
 *  edition (password grant + finishing the sign-in): 60 seconds
 *  TOTAL, never more. The password request gets a single attempt
 *  with a 45s budget — a direct measurement (2026-12-04) showed a
 *  real password grant returning HTTP 200 only after 27s, so the
 *  previous 18s budget cut off sign-ins that would have succeeded;
 *  the sign-in screen tells the student the server is slow while
 *  they wait. The profile fetch that finishes the sign-in runs
 *  under the same 60s deadline and falls back to the cached/local
 *  profile the moment the deadline fires. Whatever is still
 *  outstanding when the deadline fires is aborted and the caller
 *  answers with a clear `supabase_unreachable` error, so the
 *  sign-in button always frees up. There is NO email-code step in
 *  this path any more — see `login` below for why. */
const LOGIN_DEADLINE_MS = 60000;
const LOGIN_PASSWORD_TIMEOUT_MS = 45000;

interface SbFetchOpts {
  /** Use `timeoutMs` exactly (no 60s Auth raise). */
  strictBudget?: boolean;
  /** Override the attempt count (default: 2 for Auth, 1 otherwise). */
  maxAttempts?: number;
}

async function sbFetch(path: string, init: RequestInit, accessToken?: string, timeoutMs = 12000, externalSignal?: AbortSignal, opts?: SbFetchOpts): Promise<SbResult> {
  const isAuth = path.startsWith("/auth/");
  const budget = isAuth && !opts?.strictBudget ? Math.max(timeoutMs, AUTH_TIMEOUT_MS) : timeoutMs;
  const maxAttempts = opts?.maxAttempts ?? (isAuth ? 2 : 1);
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, 1000));
    if (externalSignal?.aborted) throw new DOMException("The operation was aborted", "AbortError");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), budget);
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
    try {
      // The fetch is RACED against the abort signal, not just wired
      // to it: a connection that hangs at the network layer (the
      // owner's case — the request never reached Supabase at all) can
      // leave a fetch promise unsettled long after `abort()` fires
      // in some browsers/proxies, and awaiting it directly would
      // ignore the budget entirely. The race guarantees the budget.
      const aborted = new Promise<never>((_resolve, reject) => {
        if (controller.signal.aborted) {
          reject(new DOMException("The operation was aborted", "AbortError"));
          return;
        }
        controller.signal.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted", "AbortError"));
        }, { once: true });
      });
      const work = (async (): Promise<SbResult> => {
        const res = await fetch(`${SUPABASE_URL}${path}`, {
          ...init,
          signal: controller.signal,
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${accessToken ?? SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            ...(init.headers ?? {}),
          },
        });
        const text = await res.text();
        let body: unknown = null;
        try { body = text ? JSON.parse(text) : null; } catch { body = text; }
        return { status: res.status, body };
      })();
      return await Promise.race([work, aborted]);
    } catch (e) {
      lastError = e;
      if (e instanceof DOMException && e.name === "AbortError") throw e;
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("supabase_unreachable");
}

function sbErrorText(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const rec = body as Record<string, unknown>;
    const msg = rec.msg ?? rec.message ?? rec.error_description ?? rec.error;
    if (typeof msg === "string" && msg.length > 0) return msg.slice(0, 200);
  }
  return `supabase_http_${status}`;
}

function sessionFromAuthBody(body: unknown): SbSession | null {
  if (!body || typeof body !== "object") return null;
  const rec = body as Record<string, unknown>;
  const user = (rec.user && typeof rec.user === "object" ? rec.user : null) as Record<string, unknown> | null;
  if (!user || typeof rec.access_token !== "string" || typeof rec.refresh_token !== "string") return null;
  return {
    accessToken: rec.access_token,
    refreshToken: rec.refresh_token,
    expiresAt: Date.now() + (typeof rec.expires_in === "number" ? rec.expires_in : 3600) * 1000,
    userId: typeof user.id === "string" ? user.id : "",
    email: typeof user.email === "string" ? user.email : "",
  };
}

/** Hard ceiling for ONE token refresh during session restore. The
 *  generic Auth budget is 60s × up to 2 attempts (~2 minutes): fine for
 *  an explicit sign-in the student is watching, fatal at page load,
 *  where a stale stored session (e.g. for an account that was deleted
 *  and recreated, so its refresh token is dead) left the app stuck on
 *  the "restoring your session…" splash with no sign-in form at all.
 *  A refresh during restore therefore gets 20 seconds, total. */
const REFRESH_DEADLINE_MS = 20000;

/** Hard ceiling for the whole getMe session restore (refresh + profile
 *  fetch). Longer than the refresh deadline so a slow-but-alive restore
 *  can still finish; short enough that the sign-in gate never hangs. */
const GETME_DEADLINE_MS = 30000;

/** A valid session, refreshing the access token when it is about to expire.
 *  Restore rule (owner's fix, 2026-12-04): if the refresh fails for ANY
 *  reason — an HTTP error (dead refresh token), a network failure, or
 *  the deadline above — the stored session is dropped immediately and
 *  the caller reports signed-out, so the sign-in form always appears.
 *  There is no path that keeps waiting on a stored session forever. */
async function currentSession(): Promise<SbSession | null> {
  const s = loadSession();
  if (!s) return null;
  if (s.expiresAt - Date.now() > 60_000) return s;
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), REFRESH_DEADLINE_MS);
  try {
    const res = await sbFetch("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: s.refreshToken }),
    }, undefined, 12000, deadline.signal);
    const fresh = sessionFromAuthBody(res.body);
    if (fresh) {
      saveSession(fresh);
      return fresh;
    }
  } catch { /* handled below: any refresh failure drops the session */ }
  finally { clearTimeout(timer); }
  saveSession(null);
  return null;
}

async function requireSession(): Promise<SbSession> {
  const s = await currentSession();
  if (!s) throw new Error("auth_required");
  return s;
}

// ---------- password-recovery links (Supabase → this site) ----------
//
// When a student asks Supabase for a password reset (or an admin sends
// one), the recovery email's link lands back on this site carrying a
// live recovery session in the URL hash:
//
//   #access_token=…&refresh_token=…&expires_in=3600&type=recovery
//
// (An expired/invalid link lands with `#error=…&error_code=otp_expired`
// instead.) The capture below runs once per page load, before any
// action is answered: it stores the recovery session like a normal
// session, flags the recovery as PENDING (bound to that exact access
// token), and strips the hash so the tokens do not linger in the
// address bar or browser history. While the flag stands, `getMe`
// reports signed-out, so the app gate shows the sign-in screen, whose
// recovery branch (getPasswordRecovery) renders the "set a new
// password" form; completePasswordRecovery then PUTs the new password
// to Supabase Auth with the recovery token and finishes the sign-in.

interface RecoveryFlag {
  accessToken: string;
  email: string;
  at: number;
}

interface RecoveryLinkError {
  linkError: string;
  at: number;
}

type StoredRecovery = RecoveryFlag | RecoveryLinkError | null;

function loadRecovery(): StoredRecovery {
  return readJson<StoredRecovery>(RECOVERY_KEY, null);
}

function recoveryPending(): RecoveryFlag | null {
  const flag = loadRecovery();
  if (!flag || "linkError" in flag) return null;
  const session = loadSession();
  if (!session || session.accessToken !== flag.accessToken) return null;
  return flag;
}

/** Decodes a JWT's payload claims (no signature check — Supabase issued
 *  the token and every later call is authorized by Supabase itself). */
function jwtClaims(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

let recoveryCaptured = false;

function captureRecoveryLink(): void {
  if (recoveryCaptured) return;
  recoveryCaptured = true;
  if (typeof window === "undefined") return;
  const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  if (!hash) return;
  const params = new URLSearchParams(hash);
  const type = params.get("type");
  const accessToken = params.get("access_token");
  const errorCode = params.get("error_code") ?? params.get("error");
  if (type === "recovery" && accessToken) {
    const claims = jwtClaims(accessToken);
    const expiresIn = Number(params.get("expires_in") ?? "");
    const expClaim = claims && typeof claims.exp === "number" ? claims.exp * 1000 : null;
    const session: SbSession = {
      accessToken,
      refreshToken: params.get("refresh_token") ?? "",
      expiresAt: expClaim ?? Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
      userId: claims && typeof claims.sub === "string" ? claims.sub : "",
      email: claims && typeof claims.email === "string" ? claims.email : "",
    };
    saveSession(session);
    const flag: RecoveryFlag = { accessToken, email: session.email, at: Date.now() };
    writeJson(RECOVERY_KEY, flag);
  } else if (errorCode && (type === "recovery" || type === null)) {
    // The link itself was rejected (expired / already used): remember
    // the failure code so the sign-in screen can say so once, instead
    // of silently showing the plain sign-in form. (In this app the
    // recovery email is the only emailed link — the sign-in template
    // sends codes only — so a type-less error hash is a recovery one.)
    const flag: RecoveryLinkError = { linkError: errorCode, at: Date.now() };
    writeJson(RECOVERY_KEY, flag);
  } else {
    return;
  }
  // Strip the credentials/failure from the address bar and history.
  try {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch { /* ignore */ }
}

// ---------- profile (Supabase `profiles` row + local extras) ----------

interface SbProfile {
  name: string;
  role: "student" | "parent" | "teacher" | "admin";
  stage: string | null;
  grade: string | null;
  createdAt: string;
}

interface LocalExtras {
  avatarPreset: string | null;
  /** The student's own uploaded profile photo as a data URL (the
   *  client sends a ≤512px JPEG after avatarImage.ts preparation).
   *  Kept in the on-device extras as this device's working copy; the
   *  account's shared copy lives in the Supabase profile row
   *  (`profiles.avatar` + `profiles.avatar_photo`, see the sync
   *  section below) so the same picture shows on every device and
   *  in the leaderboards. */
  avatarPhoto: string | null;
  /** Epoch ms of the last local avatar/profile-style change. The
   *  cross-device sync is last-writer-wins on this stamp: a newer
   *  remote state replaces the local extras, a newer local state is
   *  pushed up. 0 = this device never changed the avatar. */
  avatarUpdatedAt: number;
  profileStyle: string | null;
  companionHat: string | null;
  companionOutfit: string | null;
  companionAccessory: string | null;
  robotOutfit: string | null;
  robotColor: string | null;
  robotAnim: string | null;
  robotHat: string | null;
  robotAccessory: string | null;
  robotEffect: string | null;
  linkCode: string;
  /** Admin-granted level/rank overrides for THIS account (set from
   *  the admin panel — adminSetLevelRank writes them here when the
   *  target is signed in on this device, and into the shared admin
   *  store below for accounts managed from this device). While set,
   *  they replace the points-derived values everywhere, exactly like
   *  the hosted edition's users.level_override / rank_override. */
  levelOverride: number | null;
  rankOverride: string | null;
}

const blankExtras = (): LocalExtras => ({
  avatarPreset: null,
  avatarPhoto: null,
  avatarUpdatedAt: 0,
  profileStyle: null,
  companionHat: null,
  companionOutfit: null,
  companionAccessory: null,
  robotOutfit: null,
  robotColor: null,
  robotAnim: null,
  robotHat: null,
  robotAccessory: null,
  robotEffect: null,
  linkCode: "",
  levelOverride: null,
  rankOverride: null,
});

function loadExtras(userId: string): LocalExtras {
  return { ...blankExtras(), ...readJson<Partial<LocalExtras>>(`${DATA_PREFIX}extras.${userId}`, {}) };
}
function saveExtras(userId: string, extras: LocalExtras): void {
  writeJson(`${DATA_PREFIX}extras.${userId}`, extras);
}

// ---------- shared device stores (admin + family links) ----------
//
// The hosted edition keeps admin state (bans, level/rank overrides,
// announcements, contest entries, guardian links, cheat events) in
// server tables. The Pages edition has no such tables in Supabase —
// its four tables carry accounts and progress summaries only — so
// this state lives in ONE device-wide store. It is fully real on
// the device where it is managed (the admin panel reads and writes
// it, sign-in enforces its bans, the assistant answers from its
// facts), and the parts Supabase CAN carry cross-device (roles,
// points adjustments, leaderboards, admin account lists) are read
// from / written to Supabase directly by the admin handlers below.
// PUBLISHING.md states this split honestly.

const OWNER_ADMIN_EMAIL = "mahmoud74alahly@gmail.com";
const ADMIN_STORE_KEY = "emtehanak.sb.admin.v1";
const REGISTRY_KEY = "emtehanak.sb.registry.v1";

interface AdminOverride { level: number | null; rank: string | null }
interface AdminBan { at: string; reason: string | null }
interface StoredAnnouncement {
  id: number;
  kind: "announcement" | "contest";
  title: string;
  body: string;
  prize: string | null;
  targetGrade: string | null;
  endsAt: number | null;
  createdAt: number;
}
interface StoredCheatEvent {
  subject: string;
  grade: string;
  examKind: "standard" | "interactive";
  kind: "tab_switch" | "window_blur";
  createdAt: string;
}
interface AdminControlState { maintenanceOn: boolean; maintenanceText: string; featured: string[] }
interface AdminAuditEntry { at: number; adminName: string; action: string; detail: string }
interface ScheduledAnnouncement {
  id: number; kind: "announcement" | "contest"; title: string; body: string;
  prize: string | null; targetGrade: string | null; publishAt: number;
}
interface AdminGroup { id: number; name: string; school: string; grade: string | null; members: number[] }
interface AdminTournament {
  id: number; title: string; grade: string | null; subject: string | null;
  prize: number; startsAt: number; endsAt: number; active: boolean; awarded: boolean;
}
interface AdminAbTest {
  id: number; titleA: string; titleB: string; bodyA: string; bodyB: string;
  active: boolean; viewsA: number; viewsB: number; clicksA: number; clicksB: number; createdAt: number;
}
interface AdminEconomy { floorGrant: number; updatedAt: number }
interface AdminBackup { id: number; at: number; label: string; snapshot: string }
type OpsRow = Record<string, string | number | boolean | null>;
function parseOpsPayload(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>) : {};
  } catch { return {}; }
}
const opsStr = (v: unknown, max = 200): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opsIds = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is number => typeof x === "number" && x > 0).map(Math.trunc))].slice(0, 500) : [];

interface AdminStore {
  overrides: Record<string, AdminOverride>;
  bans: Record<string, AdminBan>;
  announcements: StoredAnnouncement[];
  announcementEntries: Record<string, string[]>;
  links: Record<string, string[]>;
  cheat: Record<string, StoredCheatEvent[]>;
  control: AdminControlState;
  audit: AdminAuditEntry[];
  scheduled: ScheduledAnnouncement[];
  groups: AdminGroup[];
  tournament: AdminTournament | null;
  abTest: AdminAbTest | null;
  economy: AdminEconomy;
  backups: AdminBackup[];
}

const blankAdminStore = (): AdminStore => ({
  overrides: {},
  bans: {},
  announcements: [],
  announcementEntries: {},
  links: {},
  cheat: {},
  control: { maintenanceOn: false, maintenanceText: "", featured: [] },
  audit: [],
  scheduled: [],
  groups: [],
  tournament: null,
  abTest: null,
  economy: { floorGrant: 0, updatedAt: 0 },
  backups: [],
});

/** Admin-plus helpers: audit log + scheduled-announcement materializer. */
function logAdminAudit(store: AdminStore, adminName: string, action: string, detail: string): void {
  store.audit = [{ at: Date.now(), adminName, action, detail: detail.slice(0, 200) }, ...(store.audit ?? [])].slice(0, 100);
}
function materializeScheduled(store: AdminStore): void {
  const now = Date.now();
  const due = (store.scheduled ?? []).filter((a) => a.publishAt <= now);
  if (due.length === 0) return;
  for (const a of due) {
    store.announcements.push({
      id: a.id, kind: a.kind, title: a.title, body: a.body, prize: a.prize,
      targetGrade: a.targetGrade, endsAt: null, createdAt: a.publishAt,
    });
  }
  store.scheduled = (store.scheduled ?? []).filter((a) => a.publishAt > now);
}

function loadAdminStore(): AdminStore {
  return { ...blankAdminStore(), ...readJson<Partial<AdminStore>>(ADMIN_STORE_KEY, {}) };
}
function saveAdminStore(store: AdminStore): void {
  writeJson(ADMIN_STORE_KEY, store);
}

/** Every account that has signed in on THIS device (the local user
 *  registry the guardian-link flow searches — the Pages counterpart
 *  of looking the student up in the server's users table). */
interface RegistryEntry { userId: string; email: string; name: string; linkCode: string }

function loadRegistry(): RegistryEntry[] {
  return readJson<RegistryEntry[]>(REGISTRY_KEY, []);
}
function recordRegistryEntry(entry: RegistryEntry): void {
  const all = loadRegistry().filter((e) => e.userId !== entry.userId);
  all.push(entry);
  writeJson(REGISTRY_KEY, all.slice(-200));
}

/** The effective level/rank overrides for one account: the account's
 *  own stored extras win, then the admin store's record for it. */
function overridesFor(userId: string): AdminOverride {
  const extras = loadExtras(userId);
  const fromStore = loadAdminStore().overrides[userId];
  return {
    level: extras.levelOverride ?? fromStore?.level ?? null,
    rank: extras.rankOverride ?? fromStore?.rank ?? null,
  };
}

function effectiveLevelOf(override: number | null, points: number): number {
  if (override != null && Number.isFinite(override)) {
    return Math.min(100, Math.max(1, Math.trunc(override)));
  }
  return levelOfPoints(points);
}

// ---------- Supabase progress totals (cross-device points parity) ----------
//
// Points and rank in the hosted edition come from the server's full
// database. Here, this device's local rows are only part of the
// account's story: the summaries mirrored to Supabase (game_results
// points, attempts scores) carry the rest — including results earned
// in the hosted edition or on another device. Totals therefore read
// max(local, remote) per component: remote rows are mirrors of local
// rows plus any earned elsewhere, and a just-earned local row whose
// mirror is still in flight keeps the local (higher) number.

interface RemoteTotals { gamePoints: number; examCorrect: number; examAnswered: number; gamesCount: number; attemptsCount: number }
const remoteTotalsCache = new Map<string, { at: number; totals: RemoteTotals }>();

async function fetchRemoteTotals(session: SbSession): Promise<RemoteTotals> {
  const cached = remoteTotalsCache.get(session.userId);
  if (cached && Date.now() - cached.at < 20_000) return cached.totals;
  const totals: RemoteTotals = { gamePoints: 0, examCorrect: 0, examAnswered: 0, gamesCount: 0, attemptsCount: 0 };
  try {
    const [gamesRes, attemptsRes] = await Promise.all([
      sbFetch(`/rest/v1/game_results?select=points&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
      sbFetch(`/rest/v1/attempts?select=score,total&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
    ]);
    if (Array.isArray(gamesRes.body)) {
      totals.gamesCount = gamesRes.body.length;
      totals.gamePoints = gamesRes.body.reduce(
        (s: number, r) => s + (typeof (r as { points?: unknown }).points === "number" ? (r as { points: number }).points : 0), 0);
    }
    if (Array.isArray(attemptsRes.body)) {
      totals.attemptsCount = attemptsRes.body.length;
      totals.examCorrect = attemptsRes.body.reduce(
        (s: number, r) => s + (typeof (r as { score?: unknown }).score === "number" ? (r as { score: number }).score : 0), 0);
      totals.examAnswered = attemptsRes.body.reduce(
        (s: number, r) => s + (typeof (r as { total?: unknown }).total === "number" ? (r as { total: number }).total : 0), 0);
    }
  } catch { /* offline: local totals stand */ }
  remoteTotalsCache.set(session.userId, { at: Date.now(), totals });
  return totals;
}

async function fetchProfile(session: SbSession, externalSignal?: AbortSignal): Promise<SbProfile | null> {
  // IDENTITY SAFETY (owner's report, 2026-12-05): this fetch used to
  // fall back to ONE device-wide cached profile whenever the query
  // returned no row — so a brand-new account (whose profiles row does
  // not exist until finishSignIn creates it) inherited the PREVIOUS
  // account's cached name and role: a disposable test account opened
  // showing the platform owner's name and admin badge above its own
  // email, and finishSignIn then kept that borrowed identity because
  // the profile "already existed". The rules now:
  //   • the offline cache is keyed by THIS account's id, and the old
  //     shared slot is purged on sight, never read;
  //   • a successful query with NO row for this id is definitive —
  //     return null so finishSignIn creates the account's OWN
  //     profile from its registration data;
  //   • a row whose id is not this session's id is never adopted.
  lsDel(LEGACY_PROFILE_KEY);
  try {
    const res = await sbFetch(
      `/rest/v1/profiles?select=id,email,full_name,role,stage,grade,created_at&id=eq.${session.userId}`,
      { method: "GET" },
      session.accessToken,
      12000,
      externalSignal,
    );
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.body)) {
      const row = res.body[0] as Record<string, unknown> | undefined;
      if (!row) return null;
      if (typeof row.id === "string" && row.id !== session.userId) return null;
      const profile: SbProfile = {
        name: typeof row.full_name === "string" ? row.full_name : "",
        role: (["student", "parent", "teacher", "admin"].includes(String(row.role)) ? row.role : "student") as SbProfile["role"],
        stage: typeof row.stage === "string" ? row.stage : null,
        grade: typeof row.grade === "string" ? row.grade : null,
        createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
      };
      // Owner bootstrap, mirroring the server edition: the platform
      // owner's account always carries the admin role, so a stale
      // profile row can never lock the owner out of the admin panel.
      if (session.email === OWNER_ADMIN_EMAIL && profile.role !== "admin") {
        profile.role = "admin";
        void upsertProfile(session, profile).catch(() => undefined);
      }
      writeJson(profileKeyFor(session.userId), profile);
      return profile;
    }
  } catch { /* offline: fall back to THIS account's cached profile below */ }
  return readJson<SbProfile | null>(profileKeyFor(session.userId), null);
}

async function upsertProfile(session: SbSession, profile: SbProfile, externalSignal?: AbortSignal): Promise<boolean> {
  lsDel(LEGACY_PROFILE_KEY);
  writeJson(profileKeyFor(session.userId), profile);
  try {
    const res = await sbFetch("/rest/v1/profiles", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        id: session.userId,
        email: session.email,
        full_name: profile.name,
        role: profile.role,
        stage: profile.stage,
        grade: profile.grade,
      }),
    }, session.accessToken, 12000, externalSignal);
    return res.status >= 200 && res.status < 300;
  } catch {
    return false; /* offline — the cached profile keeps the app working */
  }
}

/**
 * Guarantees the signed-in account HAS a public.profiles row,
 * creating/backfilling it when missing. Several real auth users had
 * no profile row (registration finished on a flaky connection, the
 * upsert was refused, or the account predates the row), which made
 * them invisible to friend-code lookup, the leaderboard and the
 * admin panel even though they could sign in. Called on sign-in,
 * on session restore (getMe) and before friend actions; the row is
 * built from the pending registration data when present, else this
 * device's cached profile, else the email's local part — and the
 * student can fix the name/grade from profile settings afterwards.
 * Returns the profile either way; `rowEnsured` is false only when
 * the write itself failed (offline / refused), never silently.
 */
const profileRowEnsuredFor = new Set<string>();

async function ensureOwnProfile(
  session: SbSession,
  pending?: PendingVerification,
  externalSignal?: AbortSignal,
): Promise<{ profile: SbProfile; rowEnsured: boolean }> {
  const existing = await fetchProfile(session, externalSignal);
  if (existing && existing.name && profileRowEnsuredFor.has(session.userId)) {
    return { profile: existing, rowEnsured: true };
  }
  // Definitive row probe: fetchProfile may answer from this device's
  // cache, which says nothing about the shared row other students
  // look up by friend code. Only a real row ends the ensure here.
  try {
    const probe = await sbFetch(
      `/rest/v1/profiles?select=id,full_name&id=eq.${session.userId}`,
      { method: "GET" },
      session.accessToken,
      8000,
      externalSignal,
    );
    if (probe.status >= 200 && probe.status < 300 && Array.isArray(probe.body) && probe.body.length > 0) {
      const row = probe.body[0] as Record<string, unknown>;
      if (typeof row.full_name === "string" && row.full_name.trim()) {
        profileRowEnsuredFor.add(session.userId);
        if (existing) return { profile: existing, rowEnsured: true };
      }
      // Row exists but nameless: fall through and backfill the name.
    }
  } catch { /* offline: the upsert below will fail the same way */ }
  const profile: SbProfile = existing ?? {
    name: pending?.name ?? "",
    role: (pending?.role as SbProfile["role"]) ?? "student",
    stage: pending?.stage ?? null,
    grade: pending?.grade ?? null,
    createdAt: new Date().toISOString(),
  };
  if (!profile.name && pending?.name) {
    profile.name = pending.name;
    profile.role = (pending.role as SbProfile["role"]) ?? profile.role;
    profile.stage = pending.stage ?? profile.stage;
    profile.grade = pending.grade ?? profile.grade;
  }
  if (!profile.name) {
    profile.name = session.email.split("@")[0]?.replace(/[._-]+/g, " ").trim() || "طالب";
  }
  let ok = await upsertProfile(session, profile, externalSignal);
  if (!ok) ok = await upsertProfile(session, profile, externalSignal);
  if (ok) profileRowEnsuredFor.add(session.userId);
  return { profile, rowEnsured: ok };
}

// ---------- cross-device avatar sync (Supabase profile columns) ----------
//
// THE BUG THIS FIXES (owner's report, 2026-12-05): a student set his
// profile photo on the tablet and it never appeared on his phone or
// in the leaderboard — the Pages edition kept the avatar ONLY in the
// device's local extras, because the live `profiles` table had no
// column to carry it (its rows are id / email / full_name / role /
// stage / grade / created_at only). The hosted edition never had the
// problem: its avatar lives in the server database + blob store.
//
// THE FIX: two columns on the SAME profiles row carry the account's
// picture to every device —
//   • `avatar`       (text): a small JSON state
//                    {"preset": <built-in id | "custom" | null>,
//                     "style": <profile style id | null>,
//                     "updatedAt": <epoch ms>}
//   • `avatar_photo` (text): the uploaded photo itself as a data URL
//                    (the ≤512px JPEG the client already prepares),
//                    kept apart from `avatar` so the cross-account
//                    reads that rank every student fetch only the
//                    small state for everyone and the photo bytes
//                    only for the rows actually displayed.
// The owner adds both columns with ONE statement (PUBLISHING.md,
// step 6 — `alter table public.profiles add column if not exists
// avatar text, add column if not exists avatar_photo text;`). The
// project's existing profile policies already cover the new columns
// (policies are per-row, not per-column), so no policy change is
// needed.
//
// GRACEFUL DEGRADATION: until that SQL runs, every avatar request is
// refused by PostgREST (400 naming the column). The code detects
// exactly that answer once, remembers it for the session, and the
// avatar simply stays device-local — the pre-fix behavior — with no
// error shown anywhere. The moment the columns exist, the SAME build
// starts syncing: the first sign-in from the device that holds the
// photo pushes it up (its local stamp is newer than the empty remote
// state), and every other device pulls it down at sign-in.
//
// MERGE RULE (last-writer-wins): each side carries `updatedAt`.
// A strictly newer remote state replaces the local extras; a
// strictly newer local state is pushed. Equal stamps do nothing, so
// two devices holding the same state never fight.

interface RemoteAvatarState {
  preset: string | null;
  style: string | null;
  updatedAt: number;
}

let avatarColumnsState: "unknown" | "ok" | "missing" = "unknown";

function parseRemoteAvatar(raw: unknown): RemoteAvatarState | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  try {
    const rec = JSON.parse(raw) as Record<string, unknown> | null;
    if (!rec || typeof rec !== "object") return null;
    return {
      preset: typeof rec.preset === "string" ? rec.preset : null,
      style: typeof rec.style === "string" ? rec.style : null,
      updatedAt: typeof rec.updatedAt === "number" ? rec.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

function serializeRemoteAvatar(extras: LocalExtras): string {
  const payload: RemoteAvatarState = {
    preset: extras.avatarPreset,
    style: extras.profileStyle,
    updatedAt: extras.avatarUpdatedAt,
  };
  return JSON.stringify(payload);
}

/** True when PostgREST refused a request because the avatar columns
 *  do not exist yet (the one-time SQL has not been run). */
function avatarColumnsMissing(res: { status: number; body: unknown }): boolean {
  return res.status === 400 && /avatar/i.test(sbErrorText(res.body, res.status));
}

/** Writes this device's avatar state into the account's own profile
 *  row. Best-effort by design: offline or missing columns leave the
 *  local copy standing, and the next reconcile retries the push. */
async function pushRemoteAvatar(session: SbSession, extras: LocalExtras): Promise<void> {
  if (avatarColumnsState === "missing") return;
  try {
    const res = await sbFetch(`/rest/v1/profiles?id=eq.${session.userId}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        avatar: serializeRemoteAvatar(extras),
        avatar_photo: extras.avatarPhoto,
      }),
    }, session.accessToken, 8000);
    if (res.status >= 200 && res.status < 300) avatarColumnsState = "ok";
    else if (avatarColumnsMissing(res)) avatarColumnsState = "missing";
  } catch { /* offline — retried by the next reconcile */ }
}

/** Stamps the local avatar state as just-changed, saves it, and
 *  pushes it to the account's profile row. */
async function stampAndPushAvatar(session: SbSession, extras: LocalExtras): Promise<void> {
  extras.avatarUpdatedAt = Date.now();
  saveExtras(session.userId, extras);
  await pushRemoteAvatar(session, extras);
}

const avatarSyncAt = new Map<string, number>();

/** Reconciles this device's avatar extras with the account's
 *  Supabase profile row (last-writer-wins, see the section note).
 *  Runs at sign-in (forced) and on session restore (throttled to
 *  once a minute per account — getMe fires on every app open). */
async function syncRemoteAvatar(session: SbSession, force = false): Promise<void> {
  if (avatarColumnsState === "missing") return;
  const last = avatarSyncAt.get(session.userId) ?? 0;
  if (!force && Date.now() - last < 60_000) return;
  avatarSyncAt.set(session.userId, Date.now());
  let row: Record<string, unknown> | null = null;
  try {
    const res = await sbFetch(
      `/rest/v1/profiles?select=avatar,avatar_photo&id=eq.${session.userId}`,
      { method: "GET" },
      session.accessToken,
      8000,
    );
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.body)) {
      avatarColumnsState = "ok";
      row = (res.body[0] as Record<string, unknown> | undefined) ?? null;
    } else if (avatarColumnsMissing(res)) {
      avatarColumnsState = "missing";
      return;
    } else {
      return;
    }
  } catch {
    return; /* offline — the local extras stand */
  }
  const extras = loadExtras(session.userId);
  const remote = parseRemoteAvatar(row?.avatar);
  const remotePhoto = typeof row?.avatar_photo === "string" ? row.avatar_photo : null;
  if (remote && remote.updatedAt > extras.avatarUpdatedAt) {
    // The account's picture was changed on another device: take it.
    extras.avatarPreset = remote.preset;
    extras.profileStyle = remote.style;
    if (remotePhoto !== null) extras.avatarPhoto = remotePhoto;
    extras.avatarUpdatedAt = remote.updatedAt;
    saveExtras(session.userId, extras);
    return;
  }
  if (extras.avatarUpdatedAt > (remote?.updatedAt ?? 0)) {
    // This device holds the newer state (set here, possibly before
    // the columns existed or while offline): push it up.
    await pushRemoteAvatar(session, extras);
  }
}

// ---------- per-account local data (this device's working store) ----------

interface LocalAttempt {
  id: number;
  bankId: string;
  stage: string;
  grade: string;
  subject: string;
  topic: string | null;
  mode: string;
  total: number;
  correct: number;
  scorePct: number;
  durationSec: number;
  timeLimitSec: number | null;
  createdAt: string;
  detail: { q: string; options: string[]; answer: number; why: string; ref?: string; unit?: string; track?: string; chosen: number | null }[];
}

interface LocalGameResult {
  id: number;
  gameType: string;
  subject: string;
  grade: string;
  points: number;
  correct: number;
  total: number;
  dailyBonus: boolean;
  localDate: string;
  createdAt: string;
}

function loadAttempts(userId: string): LocalAttempt[] {
  return readJson<LocalAttempt[]>(`${DATA_PREFIX}attempts.${userId}`, []);
}
function saveAttempts(userId: string, rows: LocalAttempt[]): void {
  writeJson(`${DATA_PREFIX}attempts.${userId}`, rows);
}
function loadGameResults(userId: string): LocalGameResult[] {
  return readJson<LocalGameResult[]>(`${DATA_PREFIX}games.${userId}`, []);
}
function saveGameResults(userId: string, rows: LocalGameResult[]): void {
  writeJson(`${DATA_PREFIX}games.${userId}`, rows);
}
function loadUsage(userId: string): Record<string, number> {
  return readJson<Record<string, number>>(`${DATA_PREFIX}usage.${userId}`, {});
}
function saveUsage(userId: string, rows: Record<string, number>): void {
  writeJson(`${DATA_PREFIX}usage.${userId}`, rows);
}
function loadCerts(userId: string): Record<string, { issuedAt: string; serial: string }> {
  return readJson<Record<string, { issuedAt: string; serial: string }>>(`${DATA_PREFIX}certs.${userId}`, {});
}
function saveCerts(userId: string, rows: Record<string, { issuedAt: string; serial: string }>): void {
  writeJson(`${DATA_PREFIX}certs.${userId}`, rows);
}
function nextLocalId(rows: { id: number }[]): number {
  return rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

// ---------- shared platform rules (mirrors of server/src/actions.ts) ----------

const GAME_TYPES = ["speed", "truefalse", "order", "match", "classify", "memory"] as const;
const DAILY_BONUS_POINTS = 25;
const LEAGUE_EXAM_POINT_PER_CORRECT = 2;

function shiftLocalDate(d: string, delta: number): string {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function dailyGameForDate(localDate: string): string {
  let sum = 0;
  for (let i = 0; i < localDate.length; i++) sum += localDate.charCodeAt(i) * (i + 1);
  return GAME_TYPES[sum % GAME_TYPES.length]!;
}

const LEVEL_THRESHOLDS: number[] = (() => {
  const arr = [0, 150, 400, 800, 1400, 2200, 3500, 5500, 8000, 12000];
  for (let lvl = 11; lvl <= 100; lvl++) {
    const k = lvl - 10;
    arr.push(12000 + 4000 * k + 125 * k * (k - 1));
  }
  return arr;
})();

function levelOfPoints(points: number): number {
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (points >= LEVEL_THRESHOLDS[i]!) idx = i;
  }
  return idx + 1;
}

const RANK_TIERS = [
  { tier: "bronze", at: 0 },
  { tier: "silver", at: 300 },
  { tier: "gold", at: 1000 },
  { tier: "diamond", at: 3000 },
  { tier: "global", at: 6000 },
  { tier: "legendary", at: 12000 },
  { tier: "super", at: 25000 },
] as const;
type RankTier = (typeof RANK_TIERS)[number]["tier"];

function rankTierOf(points: number): RankTier {
  let tier: RankTier = "bronze";
  for (const t of RANK_TIERS) if (points >= t.at) tier = t.tier;
  return tier;
}
function rankNextAt(points: number): number | null {
  for (const t of RANK_TIERS) if (points < t.at) return t.at;
  return null;
}

function normalizeIdentifier(raw: string): { identifier: string; type: "email" | "phone" } | null {
  const v = raw.trim();
  if (v.includes("@")) {
    const email = v.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return null;
    return { identifier: email, type: "email" };
  }
  let digits = v.replace(/[\s()-]/g, "");
  if (digits.startsWith("+20")) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
  if (!/^01[0-9]{9}$/.test(digits)) return null;
  return { identifier: digits, type: "phone" };
}

const COMMON_PASSWORDS = new Set([
  "00000000", "11111111", "22222222", "12345678", "123456789", "1234567890",
  "12341234", "87654321", "123123123", "11223344", "password", "password1",
  "passw0rd", "qwerty123", "qwertyui", "abc12345", "abcd1234", "iloveyou1",
  "0000000000", "1111111111",
]);

function passwordIsWeak(pw: string): boolean {
  if (pw.length < 8) return true;
  if (!/\p{L}/u.test(pw)) return true;
  if (!/[0-9]/.test(pw)) return true;
  if (new Set(pw).size === 1) return true;
  if (COMMON_PASSWORDS.has(pw.toLowerCase())) return true;
  return false;
}

// ---------- public user shape (same fields as the server edition) ----------

interface PublicUser {
  id: number;
  accountId: string;
  supabaseId: string | null;
  name: string;
  identifier: string;
  identifierType: "email" | "phone";
  role: string;
  stage: string | null;
  grade: string | null;
  linkCode: string;
  createdAt: string;
  banned: boolean;
  bannedAt: string | null;
  banReason: string | null;
  avatarPreset: string | null;
  avatarUrl: string | null;
  profileStyle: string | null;
  companionHat: string | null;
  companionOutfit: string | null;
  companionAccessory: string | null;
  robotOutfit: string | null;
  robotColor: string | null;
  robotAnim: string | null;
  robotHat: string | null;
  robotAccessory: string | null;
  robotEffect: string | null;
}

/** Stable small numeric id derived from the Supabase UUID (UI lists key on it). */
function numericIdOf(uuid: string): number {
  let h = 2166136261;
  for (let i = 0; i < uuid.length; i++) {
    h ^= uuid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2_000_000_000 + 1;
}

function linkCodeOf(uuid: string): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (let i = 0; i < uuid.length; i++) {
    h ^= uuid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let out = "";
  let x = h >>> 0;
  for (let i = 0; i < 6; i++) {
    out += alphabet[x % alphabet.length];
    x = (Math.floor(x / alphabet.length) ^ ((x << 7) >>> 0)) >>> 0;
  }
  return out;
}

function toPublicUser(session: SbSession, profile: SbProfile): PublicUser {
  const extras = loadExtras(session.userId);
  if (!extras.linkCode) {
    extras.linkCode = linkCodeOf(session.userId);
    saveExtras(session.userId, extras);
  }
  const ban = loadAdminStore().bans[session.userId];
  return {
    id: numericIdOf(session.userId),
    accountId: session.userId,
    supabaseId: session.userId,
    name: profile.name,
    identifier: session.email,
    identifierType: "email",
    role: profile.role,
    stage: profile.stage,
    grade: profile.grade,
    linkCode: extras.linkCode,
    createdAt: profile.createdAt,
    banned: Boolean(ban),
    bannedAt: ban?.at ?? null,
    banReason: ban?.reason ?? null,
    avatarPreset: extras.avatarPreset,
    avatarUrl: extras.avatarPreset === "custom" ? extras.avatarPhoto : null,
    profileStyle: extras.profileStyle,
    companionHat: extras.companionHat,
    companionOutfit: extras.companionOutfit,
    companionAccessory: extras.companionAccessory,
    robotOutfit: extras.robotOutfit,
    robotColor: extras.robotColor,
    robotAnim: extras.robotAnim,
    robotHat: extras.robotHat,
    robotAccessory: extras.robotAccessory,
    robotEffect: extras.robotEffect,
  };
}

async function rankInfoFor(session: SbSession) {
  const games = loadGameResults(session.userId);
  const attempts = loadAttempts(session.userId);
  const remote = await fetchRemoteTotals(session);
  const gamePoints = Math.max(games.reduce((s, r) => s + r.points, 0), remote.gamePoints);
  const examPoints = Math.max(
    attempts.reduce((s, r) => s + r.correct, 0),
    remote.examCorrect,
  ) * LEAGUE_EXAM_POINT_PER_CORRECT;
  const points = gamePoints + examPoints;
  const overrides = overridesFor(session.userId);
  const rankOverride = overrides.rank as RankTier | null;
  return {
    tier: rankOverride ?? rankTierOf(points),
    points,
    gamePoints,
    examPoints,
    nextAt: rankOverride !== null ? null : rankNextAt(points),
    granted: rankOverride !== null,
    levelOverride: overrides.level,
    rankOverride,
  };
}

/** Rank info for ANY account (admin views), from caller-supplied totals. */
function rankInfoFromTotals(userId: string, gamePoints: number, examCorrect: number) {
  const examPoints = examCorrect * LEAGUE_EXAM_POINT_PER_CORRECT;
  const points = gamePoints + examPoints;
  const overrides = overridesFor(userId);
  const rankOverride = overrides.rank as RankTier | null;
  return {
    tier: rankOverride ?? rankTierOf(points),
    points,
    gamePoints,
    examPoints,
    nextAt: rankOverride !== null ? null : rankNextAt(points),
    granted: rankOverride !== null,
    levelOverride: overrides.level,
    rankOverride,
  };
}

function authFail(error: string) {
  return {
    ok: false,
    error,
    token: null,
    user: null,
    claimed: 0,
    requiresVerification: false,
    verificationChannel: null,
    verificationCode: null,
    verificationBackupCode: null,
    verificationExpiresInMinutes: null,
    verificationRetryAfterSeconds: null,
  };
}

function authSuccess(session: SbSession, profile: SbProfile) {
  return {
    ok: true,
    error: null,
    token: session.accessToken,
    user: toPublicUser(session, profile),
    claimed: 0,
    requiresVerification: false,
    verificationChannel: null,
    verificationCode: null,
    verificationBackupCode: null,
    verificationExpiresInMinutes: null,
    verificationRetryAfterSeconds: null,
  };
}

interface PendingVerification {
  email: string;
  name?: string;
  role?: string;
  stage?: string | null;
  grade?: string | null;
}

// The pending sign-in's password is kept ONLY in tab memory (plus
// sessionStorage, so a same-tab reload mid-verification can still
// finish) — never in localStorage, never beyond this tab session. It
// exists for one fallback: a brand-new account whose emailed code
// turns out to be a sign-up confirmation rather than a sign-in code.
const PENDING_PW_KEY = "emtehanak.sb.pw.v1";
let pendingPassword: string | null = null;
function setPendingPassword(pw: string | null): void {
  pendingPassword = pw;
  try {
    if (pw) sessionStorage.setItem(PENDING_PW_KEY, pw);
    else sessionStorage.removeItem(PENDING_PW_KEY);
  } catch { /* ignore */ }
}
function getPendingPassword(): string | null {
  if (pendingPassword) return pendingPassword;
  try { return sessionStorage.getItem(PENDING_PW_KEY); } catch { return null; }
}

// ---------- Supabase Auth flows ----------

/** The public site's own URL — the ONLY address an emailed auth link
 *  may ever point at. The project's Supabase Site URL still pointed at
 *  http://localhost:3000 (and a confirmation link the owner actually
 *  received resolved to the github.io ROOT, which serves nothing), so
 *  every emailed LINK was a dead end: localhost on a phone, or a
 *  GitHub Pages 404. Registration therefore never relies on a link at
 *  all (see `register` below — it runs on the emailed CODE, exactly
 *  like code sign-in); this constant is passed as the `redirect_to`
 *  query parameter — the mechanism the official Supabase client
 *  uses — on the one call that can still make Supabase compose a
 *  link (the password-recovery send), so even that email lands on
 *  the real site, whose recovery-link capture takes over from
 *  there. */
const SITE_URL = "https://emtehanak.github.io/emtehanak/";

/** True when a profiles row already carries this email — i.e. the
 *  address belongs to a fully-registered account (a row is written
 *  only when a sign-in completes, so a brand-new address, and one
 *  whose old link-based registration never finished, both read as
 *  "not registered yet"). Read with the public anon key, exactly
 *  like the pre-login status probe; ANY failure (offline, or the
 *  project's policies tightened later) answers false, so a failed
 *  check can never block a genuine new registration — it only ever
 *  powers the friendly "already registered" answer. */
async function profileExistsForEmail(email: string): Promise<boolean> {
  try {
    const res = await sbFetch(
      `/rest/v1/profiles?select=id&email=eq.${encodeURIComponent(email)}&limit=1`,
      { method: "GET" },
      undefined,
      8000,
    );
    return res.status >= 200 && res.status < 300 && Array.isArray(res.body) && res.body.length > 0;
  } catch {
    return false;
  }
}

interface AuthCallOpts {
  timeoutMs?: number;
  /** Strict budget + single attempt (the sign-in flow's policy). */
  strict?: boolean;
  externalSignal?: AbortSignal;
}

async function sendOtp(email: string, createUser: boolean, callOpts?: AuthCallOpts): Promise<{ ok: boolean; error: string | null; retryAfter: number | null }> {
  try {
    // OTP sends go through the SMTP provider (Gmail) and can take much
    // longer than ordinary Supabase calls; like every Auth request it
    // carries a 60s budget (sbFetch raises all /auth/ calls to 60s).
    // Callers that sit behind a watched button pass `strict` instead:
    // a single attempt under their own ceiling (20s at registration,
    // 45s for a code-tab/resend request).
    const res = await sbFetch("/auth/v1/otp", {
      method: "POST",
      body: JSON.stringify({ email, create_user: createUser, shouldCreateUser: createUser }),
    }, undefined, callOpts?.timeoutMs ?? 60000, callOpts?.externalSignal,
      callOpts?.strict ? { strictBudget: true, maxAttempts: 1 } : undefined);
    if (res.status >= 200 && res.status < 300) return { ok: true, error: null, retryAfter: null };
    const error = sbErrorText(res.body, res.status);
    const wait = /after (\d+) seconds/.exec(error);
    return { ok: false, error, retryAfter: wait ? Number(wait[1]) : null };
  } catch {
    return { ok: false, error: "supabase_unreachable", retryAfter: null };
  }
}

/**
 * Asks Supabase to email a password-RECOVERY message (POST
 * /auth/v1/recover): the project's "Reset password" email, whose link
 * lands back on this site with a recovery session (handled by
 * captureRecoveryLink above) and whose code — when the template shows
 * one — verifies with type "recovery" in resetPassword. Same 60s
 * budget as the other email sends: SMTP delivery is slow, but the
 * wait is bounded and a failure comes back as an explicit error
 * instead of an endless spinner.
 */
async function sendRecovery(email: string): Promise<{ ok: boolean; error: string | null }> {
  try {
    const res = await sbFetch(`/auth/v1/recover?redirect_to=${encodeURIComponent(SITE_URL)}`, {
      method: "POST",
      // The recovery email is the one remaining emailed LINK, so it
      // is explicitly aimed at the real site (see SITE_URL above)
      // via the redirect_to query parameter — the mechanism the
      // official client uses: wherever the project's Site URL
      // setting points, this link lands on the working Pages site,
      // whose capture turns it into the set-a-new-password form.
      body: JSON.stringify({ email }),
    }, undefined, 60000);
    if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
    return { ok: false, error: sbErrorText(res.body, res.status) };
  } catch {
    return { ok: false, error: "supabase_unreachable" };
  }
}

async function verifyOtp(email: string, code: string, type: "email" | "recovery" | "signup", callOpts?: AuthCallOpts): Promise<{ session: SbSession | null; error: string | null }> {
  try {
    const res = await sbFetch("/auth/v1/verify", {
      method: "POST",
      body: JSON.stringify({ email, token: code, type }),
    }, undefined, callOpts?.timeoutMs ?? 12000, callOpts?.externalSignal,
      callOpts?.strict ? { strictBudget: true, maxAttempts: 1 } : undefined);
    const session = sessionFromAuthBody(res.body);
    if (res.status >= 200 && res.status < 300 && session) return { session, error: null };
    return { session: null, error: sbErrorText(res.body, res.status) };
  } catch {
    return { session: null, error: "supabase_unreachable" };
  }
}

async function passwordGrant(email: string, password: string, callOpts?: AuthCallOpts): Promise<{ session: SbSession | null; error: string | null }> {
  try {
    const res = await sbFetch("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, undefined, callOpts?.timeoutMs ?? 12000, callOpts?.externalSignal,
      callOpts?.strict ? { strictBudget: true, maxAttempts: 1 } : undefined);
    const session = sessionFromAuthBody(res.body);
    if (res.status >= 200 && res.status < 300 && session) return { session, error: null };
    return { session: null, error: sbErrorText(res.body, res.status) };
  } catch {
    return { session: null, error: "supabase_unreachable" };
  }
}

/**
 * Sets the password the student chose on the registration form onto
 * the account a registration code just opened. In this edition a new
 * account is created BY the emailed code itself (see `register`):
 * the code send creates the Supabase user and the code verify opens
 * its first session, so the chosen password is applied here, with
 * that fresh session, the moment the verify lands. Best effort and
 * strictly bounded (single attempt, 20s): if the set fails, the
 * sign-in still completes — the account signs in with its email
 * code, and the password can be set later from the reset flow.
 * Only runs for a pending REGISTRATION (a pending record carrying
 * the form's name + the tab-held password); a plain code sign-in
 * never touches the account's password.
 */
async function completeRegistrationPassword(session: SbSession, pending: PendingVerification | null | undefined): Promise<void> {
  const pw = getPendingPassword();
  if (!pending?.name || !pw) return;
  try {
    await sbFetch("/auth/v1/user", {
      method: "PUT",
      body: JSON.stringify({ password: pw }),
    }, session.accessToken, 20000, undefined, { strictBudget: true, maxAttempts: 1 });
  } catch { /* best effort — see the note above */ }
}

/** After a session opens: make sure the profiles row exists, then build the user. */
async function finishSignIn(session: SbSession, pending?: PendingVerification, externalSignal?: AbortSignal) {
  saveSession(session);
  // The profiles row is created/backfilled here for EVERY sign-in,
  // so no auth user is ever invisible to friends/leaderboard/admin.
  const { profile } = await ensureOwnProfile(session, pending, externalSignal);
  lsDel(PENDING_KEY);
  setPendingPassword(null);
  // A banned account cannot sign in (the hosted edition refuses it
  // on every path): the ban recorded on this device ends the sign-in
  // here, before any session is kept.
  if (loadAdminStore().bans[session.userId]) {
    saveSession(null);
    return authFail("account_banned");
  }
  // Pull the account's shared avatar state into this device's extras
  // (or push this device's newer one up) BEFORE the user object is
  // built, so the very first screen after sign-in already shows the
  // picture the student set on their other device.
  await syncRemoteAvatar(session, true);
  // Reconcile this device's progress with the account's shared
  // Supabase totals (points, games, exams, usage) so this device and
  // every other device converge on the same numbers. Fire-and-forget:
  // sign-in never waits on it, and the displays max-merge with the
  // shared totals in the meantime.
  void reconcileAccountData(session, true);
  const pub = toPublicUser(session, profile);
  recordRegistryEntry({ userId: session.userId, email: session.email, name: profile.name, linkCode: pub.linkCode });
  return authSuccess(session, profile);
}

// ---------- stats helpers ----------

function statsOf(rows: LocalAttempt[]) {
  const exams = rows.length;
  return {
    exams,
    questionsAnswered: rows.reduce((s, r) => s + r.total, 0),
    correctTotal: rows.reduce((s, r) => s + r.correct, 0),
    avgPct: exams ? Math.round((rows.reduce((s, r) => s + r.scorePct, 0) / exams) * 10) / 10 : 0,
    bestPct: exams ? Math.max(...rows.map((r) => r.scorePct)) : 0,
  };
}

function attemptSummary(a: LocalAttempt) {
  return {
    id: a.id,
    bankId: a.bankId,
    stage: a.stage,
    grade: a.grade,
    subject: a.subject,
    topic: a.topic,
    mode: a.mode,
    total: a.total,
    correct: a.correct,
    scorePct: a.scorePct,
    durationSec: a.durationSec,
    timeLimitSec: a.timeLimitSec,
    createdAt: a.createdAt,
    hasDetail: a.detail.length > 0,
  };
}

/** Remote (Supabase summary) attempt ids live far above local ids so
 *  they can never collide with a local row's id in lists/keys. */
const REMOTE_ATTEMPT_ID_BASE = 1_000_000_000;

/**
 * Merge THIS device's full local attempts for an account with the
 * account's shared Supabase attempt summaries — the admin dossier /
 * guardian view of another student.
 *
 * BUG FIXED (2026-12-28, owner: «صاحبي امتحن ومظهرش في الإدارة»):
 * the dossier used the local rows INSTEAD of the shared record
 * whenever this device held ANY local attempt for the account, so
 * exams the student sat on their own phone never appeared if the
 * admin's device had even one older local row for them (and the
 * reverse shadowing hid local-only rows). Both sources now merge:
 * a remote summary that matches a local attempt (same subject,
 * score and total — the mirror of that very exam) is consumed by
 * it, every other remote summary is added as a summary-only row
 * (hasDetail=false; its per-question detail lives on the student's
 * device), and "sync" aggregate rows never render as exams.
 */
function mergeRemoteAttempts(
  local: LocalAttempt[],
  remoteRows: Record<string, unknown>[],
  userId: string,
): LocalAttempt[] {
  const unmatched = [...local];
  const merged: LocalAttempt[] = [...local];
  let remoteIndex = 0;
  for (const r of remoteRows) {
    if (r.user_id !== userId) continue;
    const subject = String(r.subject ?? "");
    if (!subject || subject === "sync") continue;
    const total = num(r.total);
    const correct = num(r.score);
    const twin = unmatched.findIndex(
      (a) => a.subject === subject && a.correct === correct && a.total === total,
    );
    if (twin >= 0) {
      unmatched.splice(twin, 1);
      continue;
    }
    remoteIndex += 1;
    merged.push({
      id: REMOTE_ATTEMPT_ID_BASE + remoteIndex,
      bankId: "", stage: "", grade: "", subject,
      topic: null, mode: "exam", total, correct,
      scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
      durationSec: 0, timeLimitSec: null,
      createdAt: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
      detail: [],
    });
  }
  return merged.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id));
}

/** Headline stats over merged attempts, max-merged with the shared
 *  totals so aggregate "sync" rows and any summary the list could
 *  not show still count in the numbers the admin compares. */
function mergedAttemptStats(
  attempts: LocalAttempt[],
  remote: { exams: number; questionsAnswered: number; correctAnswers: number } | undefined,
) {
  const local = statsOf(attempts);
  if (!remote) return local;
  const exams = Math.max(local.exams, remote.exams);
  const questionsAnswered = Math.max(local.questionsAnswered, remote.questionsAnswered);
  const correctTotal = Math.max(local.correctTotal, remote.correctAnswers);
  return {
    exams,
    questionsAnswered,
    correctTotal,
    avgPct: questionsAnswered > local.questionsAnswered && questionsAnswered > 0
      ? Math.round((correctTotal / questionsAnswered) * 1000) / 10
      : local.avgPct,
    bestPct: local.bestPct,
  };
}

function computeGameStats(rows: LocalGameResult[], today: string, opts?: { remotePoints?: number; remoteGames?: number; levelOverride?: number | null }) {
  const sorted = [...rows].sort((a, b) => b.id - a.id);
  // Cross-device parity: points mirrored to Supabase (earned in the
  // hosted edition or on another device) count toward the total —
  // and with it the level — exactly like the server's single pool.
  // The games PLAYED count merges the same way: before the sync fix
  // it was this device's local row count only, so a phone with five
  // local rows kept showing "5 games" while the tablet showed its
  // own 50 for the same account.
  const totalPoints = Math.max(rows.reduce((s, r) => s + r.points, 0), opts?.remotePoints ?? 0);
  const gamesPlayed = Math.max(rows.length, opts?.remoteGames ?? 0);
  const dates = new Set(rows.map((r) => r.localDate));
  let longestStreak = 0;
  for (const d of dates) {
    if (!dates.has(shiftLocalDate(d, -1))) {
      let len = 0;
      let cur = d;
      while (dates.has(cur)) {
        len++;
        cur = shiftLocalDate(cur, 1);
      }
      longestStreak = Math.max(longestStreak, len);
    }
  }
  let streakDays = 0;
  let cursor = dates.has(today) ? today : shiftLocalDate(today, -1);
  while (dates.has(cursor)) {
    streakDays++;
    cursor = shiftLocalDate(cursor, -1);
  }
  const typeSet = new Set(rows.map((r) => r.gameType));
  const dailyCount = rows.filter((r) => r.dailyBonus).length;
  const badges: string[] = [];
  if (rows.length >= 1) badges.push("first");
  if (totalPoints >= 100) badges.push("points100");
  if (totalPoints >= 500) badges.push("points500");
  if (totalPoints >= 2000) badges.push("points2000");
  if (longestStreak >= 3) badges.push("streak3");
  if (longestStreak >= 7) badges.push("streak7");
  if (rows.some((r) => r.gameType === "speed" && r.correct >= 8)) badges.push("speedstar");
  if (["order", "match", "classify"].every((g) => typeSet.has(g))) badges.push("dragstar");
  if (rows.some((r) => r.total >= 5 && r.correct === r.total)) badges.push("perfect");
  if (GAME_TYPES.every((g) => typeSet.has(g))) badges.push("explorer");
  if (dailyCount >= 3) badges.push("daily3");
  return {
    totalPoints,
    gamesPlayed,
    streakDays,
    longestStreak,
    playedToday: dates.has(today),
    dailyGame: dailyGameForDate(today),
    dailyDone: rows.some((r) => r.localDate === today && r.dailyBonus),
    dailyBonusPoints: DAILY_BONUS_POINTS,
    dailyExtraAvailable: 0,
    levelOverride: opts?.levelOverride ?? null,
    badges,
    recent: sorted.slice(0, 8).map((r) => ({
      id: r.id,
      gameType: r.gameType,
      subject: r.subject,
      grade: r.grade,
      points: r.points,
      correct: r.correct,
      total: r.total,
      dailyBonus: r.dailyBonus,
      localDate: r.localDate,
      createdAt: r.createdAt,
    })),
  };
}

// ---------- certificates (same thresholds as the server edition) ----------

const CERT_VERIFY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function certVerifyCode(serial: string): string {
  let h = 2166136261;
  const s = `emtehanak-cert:${serial}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = h >>> 0;
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CERT_VERIFY_ALPHABET[h % CERT_VERIFY_ALPHABET.length];
    h = Math.floor(h / CERT_VERIFY_ALPHABET.length) ^ ((h << 7) >>> 0);
    h = h >>> 0;
  }
  return out;
}

function certificateStates(userId: string) {
  const attempts = loadAttempts(userId);
  const games = loadGameResults(userId);
  const usage = loadUsage(userId);
  const points = games.reduce((s, r) => s + r.points, 0);
  // Level certificates follow the EFFECTIVE level (admin override
  // when set), exactly like the server edition.
  const level = effectiveLevelOf(overridesFor(userId).level, points);
  const answered = attempts.reduce((s, r) => s + r.total, 0);
  const correct = attempts.reduce((s, r) => s + r.correct, 0);
  const successPct = answered > 0 ? Math.round((correct / answered) * 1000) / 10 : null;
  const perfectCount = attempts.filter((r) => r.total >= 10 && r.correct === r.total).length;
  const subjectCount = new Set(attempts.map((r) => r.subject)).size;
  const gameDates = new Set(games.map((r) => r.localDate));
  let longestStreak = 0;
  for (const d of gameDates) {
    if (!gameDates.has(shiftLocalDate(d, -1))) {
      let len = 0;
      let cur = d;
      while (gameDates.has(cur)) {
        len++;
        cur = shiftLocalDate(cur, 1);
      }
      longestStreak = Math.max(longestStreak, len);
    }
  }
  const gameTypesPlayed = new Set(
    games.filter((r) => (GAME_TYPES as readonly string[]).includes(r.gameType)).map((r) => r.gameType),
  ).size;
  const dailyDoneCount = games.filter((r) => r.dailyBonus).length;
  const usageMinutesTotal = Object.values(usage).reduce((s, m) => s + m, 0);
  // Duel certificates count this device's finished-duel wins from
  // the realtime duel store (realtimePeers.ts keeps it under this
  // key). League / tournament certificates stay unearned in this
  // edition (their progress honestly reads 0).
  const duelWins = readJson<{ status?: string; winnerId?: string }[]>(`emtehanak.rt.duels.v1.${userId}`, [])
    .filter((g) => g.status === "finished" && g.winnerId === userId).length;
  return [
    { kind: "level5", earned: level >= 5, progress: Math.min(level, 5), target: 5, metric: level },
    { kind: "level10", earned: level >= 10, progress: Math.min(level, 10), target: 10, metric: level },
    { kind: "level20", earned: level >= 20, progress: Math.min(level, 20), target: 20, metric: level },
    { kind: "level50", earned: level >= 50, progress: Math.min(level, 50), target: 50, metric: level },
    { kind: "scholar90", earned: answered >= 100 && successPct !== null && successPct >= 90, progress: Math.min(answered, 100), target: 100, metric: successPct },
    { kind: "scholar95", earned: answered >= 300 && successPct !== null && successPct >= 95, progress: Math.min(answered, 300), target: 300, metric: successPct },
    { kind: "marathon10", earned: attempts.length >= 10, progress: Math.min(attempts.length, 10), target: 10, metric: attempts.length },
    { kind: "marathon50", earned: attempts.length >= 50, progress: Math.min(attempts.length, 50), target: 50, metric: attempts.length },
    { kind: "answered1000", earned: answered >= 1000, progress: Math.min(answered, 1000), target: 1000, metric: answered },
    { kind: "perfect", earned: perfectCount >= 1, progress: Math.min(perfectCount, 1), target: 1, metric: perfectCount },
    { kind: "perfect5", earned: perfectCount >= 5, progress: Math.min(perfectCount, 5), target: 5, metric: perfectCount },
    { kind: "subjects6", earned: subjectCount >= 6, progress: Math.min(subjectCount, 6), target: 6, metric: subjectCount },
    { kind: "games100", earned: games.length >= 100, progress: Math.min(games.length, 100), target: 100, metric: games.length },
    { kind: "streak7", earned: longestStreak >= 7, progress: Math.min(longestStreak, 7), target: 7, metric: longestStreak },
    { kind: "streak30", earned: longestStreak >= 30, progress: Math.min(longestStreak, 30), target: 30, metric: longestStreak },
    { kind: "allgames", earned: gameTypesPlayed >= GAME_TYPES.length, progress: Math.min(gameTypesPlayed, GAME_TYPES.length), target: GAME_TYPES.length, metric: gameTypesPlayed },
    { kind: "dailychamp", earned: dailyDoneCount >= 10, progress: Math.min(dailyDoneCount, 10), target: 10, metric: dailyDoneCount },
    { kind: "duelchamp", earned: duelWins >= 5, progress: Math.min(duelWins, 5), target: 5, metric: duelWins },
    { kind: "duelking", earned: duelWins >= 15, progress: Math.min(duelWins, 15), target: 15, metric: duelWins },
    { kind: "duelveteran", earned: duelWins >= 20, progress: Math.min(duelWins, 20), target: 20, metric: duelWins },
    { kind: "usage20h", earned: usageMinutesTotal >= 1200, progress: Math.min(Math.floor(usageMinutesTotal / 60), 20), target: 20, metric: usageMinutesTotal },
    { kind: "weekchamp", earned: false, progress: 0, target: 1, metric: null },
    { kind: "tourneychamp", earned: false, progress: 0, target: 1, metric: 0 },
  ] as { kind: string; earned: boolean; progress: number; target: number; metric: number | null }[];
}

// ---------- the action dispatcher ----------

type Args = Record<string, unknown>;
type Handler = (args: Args) => Promise<unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

const handlers: Record<string, Handler> = {
  // ----- settings (device-local in this edition) -----
  getSettings: async () => ({ values: readJson<Record<string, string>>(SETTINGS_KEY, {}) }),
  saveSettings: async (args) => {
    const incoming = (args.values ?? {}) as Record<string, string>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(incoming)) if (!k.startsWith("admin.")) clean[k] = v;
    writeJson(SETTINGS_KEY, { ...readJson<Record<string, string>>(SETTINGS_KEY, {}), ...clean });
    return { ok: true as const };
  },

  // ----- accounts -----
  register: async (args) => {
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident) return authFail("invalid_identifier");
    if (ident.type !== "email") return authFail("static_email_only");
    if (passwordIsWeak(str(args.password))) return authFail("weak_password");
    const role = str(args.role);
    if (role === "student" && (!args.stage || !args.grade)) return authFail("missing_grade");
    // An address that already belongs to a finished account gets the
    // same "already registered" answer the hosted edition gives (the
    // sign-in screen offers one-tap sign-in with the typed password).
    if (await profileExistsForEmail(ident.identifier)) return authFail("identifier_taken");
    // REGISTRATION RUNS ON THE EMAILED CODE ALONE (owner's fix,
    // 2026-12-05). The old flow first called /auth/v1/signup, and
    // THAT call is what made Supabase send its "Confirm your email
    // address" message — a confirmation LINK composed from the
    // project's Site URL, which pointed at localhost / the github.io
    // root, so the link every new student received opened an error
    // page (localhost on a phone, a GitHub 404 in the owner's own
    // screenshots) and the account stayed unconfirmed forever, even
    // though the code email that followed could have finished the
    // job. Registration now never calls signup: the ONE send below
    // is the sign-in code send with creation allowed, so the only
    // email a new student receives is the "Magic link or OTP"
    // message — the template this project already renders as the
    // 8-digit code alone, the exact email code sign-in uses. The
    // send creates the Supabase user; entering the code
    // (verifyLoginCode) confirms the address, opens the first
    // session, sets the password chosen on this form
    // (completeRegistrationPassword) and creates the profile.
    const pending: PendingVerification = {
      email: ident.identifier,
      name: str(args.name),
      role,
      stage: (args.stage as string | null) ?? null,
      grade: (args.grade as string | null) ?? null,
    };
    writeJson(PENDING_KEY, pending);
    setPendingPassword(str(args.password));
    // Bounded send (single attempt, 20s): the wait for the send is
    // capped well inside the screen's ceiling, and a slow send still
    // lands on the code step, where the resend button (with its own
    // bounded call) can retry. A send refused only by Supabase's
    // ~60s resend cooldown counts as "already sent" (retryAfter),
    // exactly like the sign-in code flow treats it.
    const sent = await sendOtp(ident.identifier, true, { timeoutMs: 20000, strict: true });
    if (!sent.ok && sent.retryAfter === null) {
      // The code email never left (Supabase's email/SMTP step failed
      // or is unreachable): fail the registration honestly instead
      // of opening a code step that can never succeed. Nothing was
      // registered — no session, no profile — and the pending
      // record is dropped so a later plain code sign-in is not
      // mistaken for this registration.
      lsDel(PENDING_KEY);
      setPendingPassword(null);
      return authFail(sent.error === "supabase_unreachable" ? "supabase_unreachable" : "email_send_failed");
    }
    return {
      ok: true,
      error: null,
      token: null,
      user: null,
      claimed: 0,
      requiresVerification: true,
      verificationChannel: "supabase" as const,
      verificationCode: null,
      verificationBackupCode: null,
      verificationExpiresInMinutes: 60,
      verificationRetryAfterSeconds: sent.retryAfter,
    };
  },

  login: async (args) => {
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident || ident.type !== "email") return authFail("invalid_credentials");
    // ONE-STEP sign-in on a correct password (owner's fix, second
    // round, 2026-12-04): the owner typed his correct password and
    // never reached the menus — the mandatory emailed-code step that
    // used to follow the password grant was the wall. That step
    // chained a second, slow network operation (the OTP email send,
    // ~11s on a healthy day through the project's SMTP, and the
    // first thing to stall or fail whenever the email service has a
    // problem) between the proven password and the app, and in THIS
    // edition it never added real security anyway: Supabase hands
    // the full session to the password grant itself, so the code
    // step was friction, not a boundary. The hosted edition keeps
    // its server-held two-step rule unchanged; here, a correct
    // password now opens the session immediately, and signing in
    // WITH a code remains available as its own tab
    // (requestLoginCode / verifyLoginCode) for anyone who wants it.
    //
    // STRICT 60-SECOND CEILING over the whole sign-in: the password
    // request is a SINGLE attempt with a 45s budget (a measured real
    // grant took 27s to answer 200 — the old 18s budget cut it off)
    // and a hard deadline aborts whatever is still outstanding at
    // 60s. On any timeout the handler answers `supabase_unreachable`
    // (a clear message in the UI) and the button is re-enabled — it
    // can never hang.
    const deadline = new AbortController();
    const deadlineTimer = setTimeout(() => deadline.abort(), LOGIN_DEADLINE_MS);
    try {
      const grant = await passwordGrant(ident.identifier, str(args.password), {
        timeoutMs: LOGIN_PASSWORD_TIMEOUT_MS,
        strict: true,
        externalSignal: deadline.signal,
      });
      // A network failure is NOT wrong credentials: say the sign-in
      // server could not be reached, so the student checks their
      // connection instead of re-typing a correct password. A grant
      // cut by the strict budget or the 30s deadline lands here too.
      if (!grant.session) {
        return authFail(
          grant.error === "supabase_unreachable" || deadline.signal.aborted
            ? "supabase_unreachable"
            : "invalid_credentials",
        );
      }
      // Password proven — finish the sign-in right away: persist the
      // session and load (or create) the profile, still under the
      // 60s deadline. finishSignIn's profile fetch falls back to the
      // cached/local profile the moment the deadline fires, so even
      // a half-dead connection lands the student inside the app.
      return await finishSignIn(grant.session, { email: ident.identifier }, deadline.signal);
    } finally {
      clearTimeout(deadlineTimer);
    }
  },

  requestLoginCode: async (args) => {
    const none = { ok: true, error: null, code: null, backupCode: null, channel: "none" as const, expiresInMinutes: 10, retryAfterSeconds: null };
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident || ident.type !== "email") return none;
    // Bounded to a single 45s attempt so the answer always lands
    // inside the sign-in screen's own 70s ceiling for this call —
    // the generic 60s × 2 policy could outlive the button and read
    // as another hang even when the email did go out.
    const sent = await sendOtp(ident.identifier, false, { timeoutMs: 45000, strict: true });
    if (sent.ok || sent.retryAfter !== null) {
      const pending = readJson<PendingVerification | null>(PENDING_KEY, null);
      writeJson(PENDING_KEY, { ...(pending ?? { email: ident.identifier }), email: ident.identifier });
      return {
        ok: true,
        error: null,
        code: null,
        backupCode: null,
        channel: "supabase" as const,
        expiresInMinutes: 60,
        retryAfterSeconds: sent.retryAfter,
      };
    }
    // The send itself failed — Supabase answered with an error (its
    // email/SMTP step is down) or could not be reached at all. Answer
    // with an explicit `email_send_failed` (NOT the "none" the hosted
    // edition uses for unknown identifiers): the sign-in screen shows
    // a clear "email service has a problem — password sign-in works"
    // message instead of a code box that can never succeed or an
    // endless spinner.
    return { ...none, error: "email_send_failed" };
  },

  verifyLoginCode: async (args) => {
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident || ident.type !== "email") return authFail("invalid_code");
    const code = str(args.code).trim();
    const pending = readJson<PendingVerification | null>(PENDING_KEY, null);
    // An 8-digit code is Supabase's emailed code. (A 6-digit code in
    // this edition can only be a recovery/reset code — handled by
    // resetPassword — so a 6-digit sign-in code is simply wrong.)
    if (code.length !== 8) return authFail("invalid_code");
    // Every step below is strictly bounded (single attempt, 20s):
    // this handler used to inherit the generic 60s × 2-attempts Auth
    // policy for up to THREE sequential calls, so a stalled
    // connection could spin the code button for minutes — the same
    // hang the owner hit after the password, one step later.
    const verified = await verifyOtp(ident.identifier, code, "email", { timeoutMs: 20000, strict: true });
    if (!verified.session && verified.error === "supabase_unreachable") return authFail("supabase_unreachable");
    if (!verified.session) {
      // Legacy registration path (accounts created by the pre-fix
      // signup flow): the emailed code may be a *confirmation* code
      // rather than a sign-in code. Confirm it, then sign in with
      // the pending password. (New registrations verify through the
      // "email" type above — their code send created the account.)
      const conf = await verifyOtp(ident.identifier, code, "signup", { timeoutMs: 20000, strict: true });
      if (conf.session) {
        await completeRegistrationPassword(conf.session, pending);
        return finishSignIn(conf.session, pending ?? undefined);
      }
      const pw = getPendingPassword();
      if (pw) {
        const grant = await passwordGrant(ident.identifier, pw, { timeoutMs: 20000, strict: true });
        if (grant.session) return finishSignIn(grant.session, pending ?? undefined);
      }
      return authFail("invalid_code");
    }
    // A completed REGISTRATION lands here too (the code send created
    // the account): apply the password chosen on the register form
    // before the session is finished, so password sign-in works from
    // the very first minute. Plain code sign-ins skip this (their
    // pending record carries no registration name/password).
    await completeRegistrationPassword(verified.session, pending);
    return finishSignIn(verified.session, pending ?? undefined);
  },

  getMe: async () => {
    // A held recovery session is NOT a sign-in yet: until the new
    // password is set (completePasswordRecovery), report signed-out so
    // the gate shows the recovery form instead of opening the app.
    if (recoveryPending()) return { user: null, rank: null };
    // Hard ceiling on the WHOLE restore (refresh + profile fetch):
    // whatever happens — a hung connection, a half-dead session — the
    // gate must reach a decision within 30s. On timeout the stored
    // session is dropped and signed-out is reported, so the sign-in
    // form appears instead of an endless "restoring your session…".
    const restore = (async () => {
      const session = await currentSession();
      if (!session) return { user: null, rank: null };
      // A banned account's sessions stop resolving, like the server.
      if (loadAdminStore().bans[session.userId]) {
        saveSession(null);
        return { user: null, rank: null };
      }
      // A signed-in account whose profiles row is missing gets it
      // created/backfilled here instead of being signed out — the
      // row is what friend codes, the leaderboard and admin read.
      const { profile } = await ensureOwnProfile(session);
      // Throttled avatar reconcile (once a minute per account): a
      // picture changed on another device since this device last
      // checked lands in the local extras before the user is built.
      await syncRemoteAvatar(session);
      // Same throttle for the progress reconcile: a session restore
      // is the moment a device that was offline (or whose mirrors
      // failed before the outbox existed) catches the shared record
      // up with its local one — and pulls the other devices' days in.
      void reconcileAccountData(session);
      return { user: toPublicUser(session, profile), rank: await rankInfoFor(session) };
    })();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), GETME_DEADLINE_MS);
    });
    const result = await Promise.race([restore, deadline]);
    if (timer) clearTimeout(timer);
    if (result === null) {
      saveSession(null);
      return { user: null, rank: null };
    }
    return result;
  },

  logout: async () => {
    const session = loadSession();
    if (session) {
      try {
        await sbFetch("/auth/v1/logout", { method: "POST" }, session.accessToken);
      } catch { /* local sign-out proceeds regardless */ }
    }
    saveSession(null);
    if (session) lsDel(profileKeyFor(session.userId));
    lsDel(LEGACY_PROFILE_KEY);
    lsDel(PENDING_KEY);
    setPendingPassword(null);
    return { ok: true as const };
  },

  getSupabaseStatus: async () => {
    let authOk = false;
    let tablesOk = false;
    let error: string | null = "supabase_unreachable";
    try {
      const health = await sbFetch("/auth/v1/health", { method: "GET" });
      authOk = health.status >= 200 && health.status < 300;
      error = authOk ? null : sbErrorText(health.body, health.status);
    } catch { /* keep defaults */ }
    if (authOk) {
      try {
        const probe = await sbFetch("/rest/v1/profiles?select=id&limit=1", { method: "GET" });
        tablesOk = probe.status >= 200 && probe.status < 300;
        if (!tablesOk) error = sbErrorText(probe.body, probe.status);
      } catch { /* keep */ }
    }
    const session = await currentSession();
    return {
      configured: true as const,
      authOk,
      tablesOk,
      error,
      linked: Boolean(session),
      supabaseId: session?.userId ?? null,
    };
  },

  updateProfile: async (args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", user: null };
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, error: "unauthorized", user: null };
    const next: SbProfile = { ...profile, name: str(args.name) || profile.name };
    if (profile.role === "student") {
      if (typeof args.stage === "string") next.stage = args.stage;
      if (typeof args.grade === "string") next.grade = args.grade;
    }
    await upsertProfile(session, next);
    return { ok: true, error: null, user: toPublicUser(session, next) };
  },

  updateAvatar: async (args) => {
    const session = await requireSession();
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, error: "unauthorized", user: null };
    const preset = (args.preset as string | null) ?? null;
    const extras = loadExtras(session.userId);
    // "custom" selects the student's own uploaded photo — valid only
    // once a photo actually exists for the account (on this device,
    // or pulled from the shared profile row by the sign-in sync).
    if (preset === "custom" && !extras.avatarPhoto) return { ok: false, error: "no_custom_photo", user: null };
    extras.avatarPreset = preset;
    // Stamp + push: the choice is written to the account's Supabase
    // profile row, so the same picture appears on the student's
    // other devices and in the leaderboards (see the sync section).
    await stampAndPushAvatar(session, extras);
    return { ok: true, error: null, user: toPublicUser(session, profile) };
  },

  uploadAvatarPhoto: async (args) => {
    // The Pages edition has no blob store, so the photo is kept as a
    // data URL in the account's on-device extras AND in the account's
    // Supabase profile row (`avatar_photo`, via the sync below), so
    // it follows the student to every device (the client sends a
    // ≤512px JPEG prepared by avatarImage.ts, ~40–120 KB). The bytes
    // are validated exactly like the hosted edition: the declared
    // type's signature must match and the size cap holds — anything
    // else is refused with 'invalid_image' and nothing is stored.
    // (This handler used to throw "static_unavailable", which made
    // EVERY gallery upload on the site fail with «الصورة دي
    // متنفعش» no matter the photo.)
    const session = await requireSession();
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, error: "unauthorized", user: null };
    const mimeType = str(args.mimeType);
    const dataBase64 = str(args.dataBase64);
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      return { ok: false, error: "invalid_image", user: null };
    }
    if (dataBase64.length < 100 || dataBase64.length > 1_000_000) {
      return { ok: false, error: "invalid_image", user: null };
    }
    let sigOk = false;
    try {
      const bin = atob(dataBase64.slice(0, 64));
      const b = (i: number) => bin.charCodeAt(i);
      if (mimeType === "image/png") sigOk = b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47;
      else if (mimeType === "image/webp") {
        sigOk = b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50;
      } else sigOk = b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
    } catch {
      sigOk = false;
    }
    if (!sigOk) return { ok: false, error: "invalid_image", user: null };
    const extras = loadExtras(session.userId);
    extras.avatarPhoto = `data:${mimeType};base64,${dataBase64}`;
    extras.avatarPreset = "custom";
    extras.avatarUpdatedAt = Date.now();
    saveExtras(session.userId, extras);
    // saveExtras writes to localStorage, whose setter swallows a
    // quota failure — so verify the photo actually persisted before
    // claiming success. If the browser's storage is full, say so
    // honestly ('storage_full') instead of showing a saved message
    // for a photo that will vanish on the next load.
    if (loadExtras(session.userId).avatarPhoto !== extras.avatarPhoto) {
      return { ok: false, error: "storage_full", user: null };
    }
    // Push the photo to the account's Supabase profile row so it
    // shows on the student's other devices and in the leaderboards.
    // Best-effort: if the push cannot land now (offline, or the
    // one-time avatar-columns SQL not run yet), the local stamp is
    // newer than the remote state, so the next sign-in reconcile
    // pushes it again — the upload itself already succeeded here.
    await pushRemoteAvatar(session, extras);
    return { ok: true, error: null, user: toPublicUser(session, profile) };
  },

  changePassword: async (args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized" };
    if (passwordIsWeak(str(args.newPassword))) return { ok: false, error: "weak_password" };
    const grant = await passwordGrant(session.email, str(args.currentPassword));
    if (!grant.session) return { ok: false, error: grant.error === "supabase_unreachable" ? "supabase_unreachable" : "invalid_current_password" };
    try {
      const res = await sbFetch("/auth/v1/user", {
        method: "PUT",
        body: JSON.stringify({ password: str(args.newPassword) }),
      }, grant.session.accessToken);
      if (res.status >= 200 && res.status < 300) {
        saveSession(grant.session);
        return { ok: true, error: null };
      }
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  requestPasswordReset: async (args) => {
    // Same response shape as the hosted edition ({ ok, error, code,
    // expiresInMinutes }): there the code is shown on screen; here the
    // recovery email is sent by Supabase (POST /auth/v1/recover — its
    // link opens this site's set-new-password form, and a code shown
    // by the template verifies in resetPassword), so `code` stays
    // null. A failed or timed-out send is reported honestly as
    // error 'email_send_failed' — never as a silent success.
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident || ident.type !== "email") return { ok: true, error: null, code: null, expiresInMinutes: 60 };
    const sent = await sendRecovery(ident.identifier);
    if (!sent.ok) return { ok: false, error: "email_send_failed", code: null, expiresInMinutes: 60 };
    return { ok: true, error: null, code: null, expiresInMinutes: 60 };
  },

  resetPassword: async (args) => {
    const ident = normalizeIdentifier(str(args.identifier));
    if (!ident || ident.type !== "email") return { ok: false, error: "invalid_code" };
    if (passwordIsWeak(str(args.newPassword))) return { ok: false, error: "weak_password" };
    const verified = await verifyOtp(ident.identifier, str(args.code).trim(), "recovery");
    if (!verified.session) return { ok: false, error: verified.error === "supabase_unreachable" ? "supabase_unreachable" : "invalid_code" };
    try {
      const res = await sbFetch("/auth/v1/user", {
        method: "PUT",
        body: JSON.stringify({ password: str(args.newPassword) }),
      }, verified.session.accessToken);
      if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  getPasswordRecovery: async () => {
    const stored = loadRecovery();
    if (!stored) return { pending: false, email: null, error: null };
    if ("linkError" in stored) {
      // One-shot: report the rejected link once, then forget it.
      lsDel(RECOVERY_KEY);
      return { pending: false, email: null, error: stored.linkError };
    }
    const pending = recoveryPending();
    if (!pending) {
      // The flag outlived its session (expired / signed out): the link
      // can no longer set a password — say so once instead of leaving
      // a form that can only fail.
      lsDel(RECOVERY_KEY);
      return { pending: false, email: null, error: "otp_expired" };
    }
    return { pending: true, email: pending.email, error: null };
  },

  completePasswordRecovery: async (args) => {
    const pending = recoveryPending();
    if (!pending) return authFail("recovery_not_pending");
    if (passwordIsWeak(str(args.newPassword))) return authFail("weak_password");
    const session = loadSession();
    if (!session) return authFail("recovery_not_pending");
    try {
      // The recovery session authorizes exactly this: setting the
      // account's password on Supabase Auth (PUT /auth/v1/user).
      const res = await sbFetch("/auth/v1/user", {
        method: "PUT",
        body: JSON.stringify({ password: str(args.newPassword) }),
      }, session.accessToken, 30000);
      if (res.status >= 200 && res.status < 300) {
        lsDel(RECOVERY_KEY);
        // Password set — the same session is now a normal sign-in.
        return finishSignIn(session);
      }
      if (res.status === 401 || res.status === 403) {
        // The recovery session is dead (link expired / already used):
        // drop it and say the link must be requested again.
        lsDel(RECOVERY_KEY);
        saveSession(null);
        return authFail("recovery_link_expired");
      }
      return authFail("server_error");
    } catch {
      return authFail("supabase_unreachable");
    }
  },

  // ----- question banks -----
  startExam: async (args) => {
    await requireSession();
    const result = await sampleBank({
      bankId: str(args.bankId),
      count: num(args.count),
      seed: num(args.seed),
      topic: typeof args.topic === "string" ? args.topic : undefined,
    });
    return { bankId: str(args.bankId), total: result.total, questions: result.questions };
  },
  getBankTopics: async (args) => {
    const result = await bankTopics({ bankId: str(args.bankId) });
    return { bankId: str(args.bankId), total: result.total, topics: result.topics };
  },
  getBankUnits: async (args) => {
    const result = await bankUnits({ bankId: str(args.bankId) });
    return { bankId: str(args.bankId), total: result.total, units: result.units };
  },
  voiceSearch: async (args) => {
    await requireSession();
    return searchBanks({
      bankIds: Array.isArray(args.bankIds) ? args.bankIds.map((b) => str(b)) : [],
      query: str(args.query),
    });
  },
  getFlashcardDeck: async (args) => {
    const session = await requireSession();
    const progress = readJson<{ known: number[]; forgotten: number[] }>(
      `${DATA_PREFIX}flash.${session.userId}.${str(args.bankId)}`, { known: [], forgotten: [] });
    const seed = Math.floor(Math.random() * 2_000_000_000);
    const result = await flashcardDeck({
      bankId: str(args.bankId),
      count: 12,
      seed,
      firstIndices: progress.forgotten.slice(0, 60),
      skipIndices: progress.known.slice(0, 2000),
    });
    return { bankId: str(args.bankId), total: result.total, cards: result.cards };
  },
  markFlashcard: async (args) => {
    const session = await requireSession();
    const key = `${DATA_PREFIX}flash.${session.userId}.${str(args.bankId)}`;
    const progress = readJson<{ known: number[]; forgotten: number[] }>(key, { known: [], forgotten: [] });
    const idx = num(args.qIndex);
    if (args.known === true) {
      if (!progress.known.includes(idx)) progress.known.push(idx);
      progress.forgotten = progress.forgotten.filter((i) => i !== idx);
    } else {
      if (!progress.forgotten.includes(idx)) progress.forgotten.push(idx);
      progress.known = progress.known.filter((i) => i !== idx);
    }
    writeJson(key, progress);
    return { ok: true as const };
  },
  getQuranSurah: async (args) => {
    await requireSession();
    const quran = await loadQuran();
    const surah = quran.find((s) => s.number === num(args.surah)) ?? quran[num(args.surah) - 1];
    if (!surah) return { totalAyahs: 0, verses: [] };
    const total = surah.ayahs.length;
    const from = Math.max(1, Math.min(num(args.fromAyah), total));
    const to = Math.max(from, Math.min(num(args.toAyah), total));
    const verses: { n: number; text: string }[] = [];
    for (let n = from; n <= to; n++) {
      const text = surah.ayahs[n - 1];
      if (typeof text === "string") verses.push({ n, text });
    }
    return { totalAyahs: total, verses };
  },
  getTopicScript: async (args) => {
    const result = await topicScript({ bankId: str(args.bankId), topic: str(args.topic) });
    return {
      script: result.script,
      facts: result.facts,
      minutes: Math.max(1, Math.round(result.chars / 750)),
      segments: result.segments,
    };
  },
  getLessonSummary: async (args) => {
    await requireSession();
    const result = await topicSummary({ bankId: str(args.bankId), topic: str(args.topic) });
    return {
      bankId: str(args.bankId),
      topic: str(args.topic),
      questionCount: result.topicCount,
      keyPoints: result.keyPoints,
      examples: result.examples,
    };
  },
  getMindMap: async (args) => {
    await requireSession();
    const result = await mindMapData({ bankId: str(args.bankId), topic: str(args.topic) });
    // Same branch grouping as the server action.
    const definitionRe = /تعريف|يعني|يُقصد|يقصد بـ|يُسمى|تُسمى|يسمى|تسمى|المقصود بـ|عبارة عن|هو أن|هي أن|\bdefinition\b|\bmeans\b|\bis called\b/i;
    const lawRe = /قانون|قاعدة|معادلة|صيغة|نظرية|يُرفع|يُنصب|يُجر|يُجزم|علامة (?:رفع|نصب|جر|إعراب)|إعراب|فاعل|مفعول به|حال منصوب|نعت|مبتدأ|خبر مرفوع|إذا كان|عند (?:جمع|طرح|ضرب|قسمة)|المجموع|حاصل|ناتج|يساوي|بالتعويض|الخطوات|أولاً.*ثانياً|\blaw\b|\brule\b|\bformula\b|\bequation\b/i;
    const ideas: string[] = [];
    const laws: string[] = [];
    const definitions: string[] = [];
    for (const point of result.keyPoints) {
      if (definitionRe.test(point)) definitions.push(point);
      else if (lawRe.test(point)) laws.push(point);
      else ideas.push(point);
    }
    const details: string[] = [];
    while (ideas.length > 6) details.push(ideas.pop()!);
    while (laws.length > 6) details.push(laws.pop()!);
    while (definitions.length > 6) details.push(definitions.pop()!);
    details.splice(8);
    const branches: { key: "ideas" | "laws" | "definitions" | "details"; points: string[] }[] = [];
    if (ideas.length > 0) branches.push({ key: "ideas", points: ideas });
    if (laws.length > 0) branches.push({ key: "laws", points: laws });
    if (definitions.length > 0) branches.push({ key: "definitions", points: definitions });
    if (details.length > 0) branches.push({ key: "details", points: details });
    if (branches.length === 1 && branches[0]!.points.length >= 6) {
      const only = branches[0]!;
      const tail = only.points.splice(Math.ceil(only.points.length / 2));
      branches.push({ key: "details", points: tail });
    }
    return {
      bankId: str(args.bankId),
      topic: str(args.topic),
      questionCount: result.topicCount,
      branches,
      examples: result.examples,
    };
  },

  // ----- placement test (same grading as the server: re-derive from seed) -----
  startPlacement: async (args) => {
    await requireSession();
    const seedBytes = new Uint8Array(4);
    crypto.getRandomValues(seedBytes);
    const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
    const result = await sampleBankTopics({ bankId: str(args.bankId), count: 8, seed });
    return {
      bankId: str(args.bankId),
      seed,
      questions: result.questions.map((q) => ({ q: q.q, options: q.options, topic: q.topic })),
    };
  },
  submitPlacement: async (args) => {
    const session = await requireSession();
    const bankId = str(args.bankId);
    const answers = Array.isArray(args.answers) ? args.answers.map((a) => num(a)) : [];
    const result = await sampleBankTopics({ bankId, count: 8, seed: num(args.seed) });
    const questions = result.questions.slice(0, answers.length);
    let correct = 0;
    const topicAgg = new Map<string, { correct: number; total: number }>();
    questions.forEach((q, i) => {
      const isRight = answers[i] === q.answer;
      if (isRight) correct++;
      if (q.topic) {
        const cur = topicAgg.get(q.topic) ?? { correct: 0, total: 0 };
        cur.total++;
        if (isRight) cur.correct++;
        topicAgg.set(q.topic, cur);
      }
    });
    const total = questions.length;
    const scorePct = total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;
    const level = scorePct >= 85 ? "advanced" : scorePct >= 65 ? "good" : scorePct >= 40 ? "foundation" : "beginner";
    const perTopic = [...topicAgg.entries()]
      .map(([topic, v]) => ({ topic, correct: v.correct, total: v.total }))
      .sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
    const weakTopics = perTopic.filter((p) => p.correct / p.total < 0.7).map((p) => p.topic).slice(0, 4);
    const grade = bankId.split("-")[0] ?? "";
    const subject = bankId.split("-").slice(1).join("-");
    const stage = grade.replace(/[0-9]/g, "");
    const key = `${DATA_PREFIX}placements.${session.userId}`;
    const stored = readJson<Record<string, unknown>[]>(key, []);
    stored.unshift({
      bankId, stage, grade, subject, total, correct, scorePct, level, weakTopics,
      createdAt: new Date().toISOString(),
    });
    writeJson(key, stored.slice(0, 200));
    return { total, correct, scorePct, level, weakTopics, perTopic };
  },
  getPlacement: async () => {
    const session = await currentSession();
    if (!session) return { results: [] };
    const stored = readJson<Record<string, unknown>[]>(`${DATA_PREFIX}placements.${session.userId}`, []);
    const latest = new Map<string, Record<string, unknown>>();
    for (const r of stored) {
      const bankId = typeof r.bankId === "string" ? r.bankId : "";
      if (bankId && !latest.has(bankId)) latest.set(bankId, r);
    }
    return { results: [...latest.values()] };
  },
};

// ---------- attempts / games / usage / store (appended handlers) ----------

interface LocalPurchase {
  itemId: string;
  cost: number;
  localDate: string | null;
  used: boolean;
}

function loadPurchases(userId: string): LocalPurchase[] {
  return readJson<LocalPurchase[]>(`${DATA_PREFIX}purchases.${userId}`, []);
}
function savePurchases(userId: string, rows: LocalPurchase[]): void {
  writeJson(`${DATA_PREFIX}purchases.${userId}`, rows);
}

const STORE_ITEMS: { id: string; cost: number; kind: "consumable" | "style" | "companion" | "robot" }[] = [
  { id: "daily_extra", cost: 50, kind: "consumable" },
  { id: "points_boost", cost: 120, kind: "consumable" },
  { id: "streak_shield", cost: 150, kind: "consumable" },
  { id: "style_ocean", cost: 200, kind: "style" },
  { id: "style_forest", cost: 350, kind: "style" },
  { id: "style_sunset", cost: 500, kind: "style" },
  { id: "style_royal", cost: 800, kind: "style" },
  { id: "style_sky", cost: 250, kind: "style" },
  { id: "style_lavender", cost: 300, kind: "style" },
  { id: "style_rose", cost: 400, kind: "style" },
  { id: "style_emerald", cost: 550, kind: "style" },
  { id: "style_crimson", cost: 450, kind: "style" },
  { id: "style_coffee", cost: 300, kind: "style" },
  { id: "style_midnight", cost: 700, kind: "style" },
  { id: "comp_hat_cap", cost: 100, kind: "companion" },
  { id: "comp_hat_grad", cost: 250, kind: "companion" },
  { id: "comp_hat_crown", cost: 400, kind: "companion" },
  { id: "comp_outfit_sport", cost: 150, kind: "companion" },
  { id: "comp_outfit_hero", cost: 300, kind: "companion" },
  { id: "comp_outfit_royal", cost: 600, kind: "companion" },
  { id: "comp_acc_glasses", cost: 120, kind: "companion" },
  { id: "comp_acc_scarf", cost: 180, kind: "companion" },
  { id: "comp_acc_medal", cost: 350, kind: "companion" },
  { id: "robot_outfit_tux", cost: 500, kind: "robot" },
  { id: "robot_outfit_pharaoh", cost: 700, kind: "robot" },
  { id: "robot_outfit_knight", cost: 850, kind: "robot" },
  { id: "robot_outfit_royal", cost: 1000, kind: "robot" },
  { id: "robot_outfit_astronaut", cost: 900, kind: "robot" },
  { id: "robot_outfit_superhero", cost: 800, kind: "robot" },
  { id: "robot_outfit_scientist", cost: 650, kind: "robot" },
  { id: "robot_outfit_pirate", cost: 750, kind: "robot" },
  { id: "robot_outfit_doctor", cost: 600, kind: "robot" },
  { id: "robot_outfit_firefighter", cost: 800, kind: "robot" },
  { id: "robot_outfit_footballer", cost: 550, kind: "robot" },
  { id: "robot_outfit_ninja", cost: 950, kind: "robot" },
  { id: "robot_color_emerald", cost: 150, kind: "robot" },
  { id: "robot_color_violet", cost: 200, kind: "robot" },
  { id: "robot_color_gold", cost: 250, kind: "robot" },
  { id: "robot_color_rose", cost: 300, kind: "robot" },
  { id: "robot_color_ruby", cost: 180, kind: "robot" },
  { id: "robot_color_ice", cost: 160, kind: "robot" },
  { id: "robot_color_sunset", cost: 220, kind: "robot" },
  { id: "robot_color_lime", cost: 190, kind: "robot" },
  { id: "robot_color_silver", cost: 260, kind: "robot" },
  { id: "robot_color_rainbow", cost: 400, kind: "robot" },
  { id: "robot_color_mint", cost: 140, kind: "robot" },
  { id: "robot_color_ocean", cost: 170, kind: "robot" },
  { id: "robot_color_bronze", cost: 320, kind: "robot" },
  { id: "robot_color_galaxy", cost: 450, kind: "robot" },
  { id: "robot_anim_dance", cost: 200, kind: "robot" },
  { id: "robot_anim_spin", cost: 250, kind: "robot" },
  { id: "robot_anim_rocket", cost: 300, kind: "robot" },
  { id: "robot_anim_wave", cost: 350, kind: "robot" },
  { id: "robot_anim_moonwalk", cost: 320, kind: "robot" },
  { id: "robot_anim_twist", cost: 280, kind: "robot" },
  { id: "robot_anim_breakdance", cost: 450, kind: "robot" },
  { id: "robot_anim_pulse", cost: 150, kind: "robot" },
  { id: "robot_anim_pendulum", cost: 170, kind: "robot" },
  { id: "robot_anim_hop", cost: 230, kind: "robot" },
  { id: "robot_anim_meditate", cost: 270, kind: "robot" },
  { id: "robot_anim_dizzy", cost: 220, kind: "robot" },
  { id: "robot_anim_sneak", cost: 280, kind: "robot" },
  { id: "robot_anim_flip", cost: 420, kind: "robot" },
  { id: "robot_hat_party", cost: 90, kind: "robot" },
  { id: "robot_hat_cap", cost: 110, kind: "robot" },
  { id: "robot_hat_grad", cost: 200, kind: "robot" },
  { id: "robot_hat_wizard", cost: 260, kind: "robot" },
  { id: "robot_hat_crown", cost: 380, kind: "robot" },
  { id: "robot_hat_flower", cost: 140, kind: "robot" },
  { id: "robot_hat_chef", cost: 170, kind: "robot" },
  { id: "robot_hat_halo", cost: 300, kind: "robot" },
  { id: "robot_hat_cat", cost: 210, kind: "robot" },
  { id: "robot_hat_bear", cost: 180, kind: "robot" },
  { id: "robot_hat_sunhat", cost: 150, kind: "robot" },
  { id: "robot_hat_police", cost: 230, kind: "robot" },
  { id: "robot_hat_beanie", cost: 130, kind: "robot" },
  { id: "robot_hat_antenna", cost: 270, kind: "robot" },
  { id: "robot_hat_tophat", cost: 290, kind: "robot" },
  { id: "robot_acc_sunglasses", cost: 120, kind: "robot" },
  { id: "robot_acc_starglasses", cost: 160, kind: "robot" },
  { id: "robot_acc_headphones", cost: 190, kind: "robot" },
  { id: "robot_acc_bowtie", cost: 100, kind: "robot" },
  { id: "robot_acc_scarf", cost: 150, kind: "robot" },
  { id: "robot_acc_medal", cost: 240, kind: "robot" },
  { id: "robot_acc_mustache", cost: 130, kind: "robot" },
  { id: "robot_acc_heartglasses", cost: 170, kind: "robot" },
  { id: "robot_acc_eyepatch", cost: 140, kind: "robot" },
  { id: "robot_acc_chain", cost: 260, kind: "robot" },
  { id: "robot_acc_flowerpin", cost: 110, kind: "robot" },
  { id: "robot_acc_bow", cost: 120, kind: "robot" },
  { id: "robot_acc_heromask", cost: 200, kind: "robot" },
  { id: "robot_fx_sparkles", cost: 150, kind: "robot" },
  { id: "robot_fx_hearts", cost: 180, kind: "robot" },
  { id: "robot_fx_bubbles", cost: 160, kind: "robot" },
  { id: "robot_fx_confetti", cost: 220, kind: "robot" },
  { id: "robot_fx_aura", cost: 350, kind: "robot" },
  { id: "robot_fx_music", cost: 200, kind: "robot" },
  { id: "robot_fx_snow", cost: 190, kind: "robot" },
  { id: "robot_fx_leaves", cost: 170, kind: "robot" },
  { id: "robot_fx_fireflies", cost: 210, kind: "robot" },
  { id: "robot_fx_petals", cost: 190, kind: "robot" },
  { id: "robot_fx_sparks", cost: 240, kind: "robot" },
];

const COMPANION_ITEMS = [
  { id: "comp_hat_cap", slot: "hat", freeLevel: 3 },
  { id: "comp_hat_grad", slot: "hat", freeLevel: 8 },
  { id: "comp_hat_crown", slot: "hat", freeLevel: null },
  { id: "comp_outfit_sport", slot: "outfit", freeLevel: 5 },
  { id: "comp_outfit_hero", slot: "outfit", freeLevel: null },
  { id: "comp_outfit_royal", slot: "outfit", freeLevel: 15 },
  { id: "comp_acc_glasses", slot: "accessory", freeLevel: 4 },
  { id: "comp_acc_scarf", slot: "accessory", freeLevel: null },
  { id: "comp_acc_medal", slot: "accessory", freeLevel: 10 },
] as const;

const ROBOT_ITEMS: { id: string; slot: string; freeLevel: number | null }[] = [
  { id: "robot_outfit_tux", slot: "outfit", freeLevel: 8 },
  { id: "robot_outfit_pharaoh", slot: "outfit", freeLevel: 12 },
  { id: "robot_outfit_knight", slot: "outfit", freeLevel: 20 },
  { id: "robot_outfit_royal", slot: "outfit", freeLevel: null },
  { id: "robot_outfit_astronaut", slot: "outfit", freeLevel: 16 },
  { id: "robot_outfit_superhero", slot: "outfit", freeLevel: 14 },
  { id: "robot_outfit_scientist", slot: "outfit", freeLevel: 10 },
  { id: "robot_outfit_pirate", slot: "outfit", freeLevel: null },
  { id: "robot_outfit_doctor", slot: "outfit", freeLevel: 9 },
  { id: "robot_outfit_firefighter", slot: "outfit", freeLevel: 15 },
  { id: "robot_outfit_footballer", slot: "outfit", freeLevel: 6 },
  { id: "robot_outfit_ninja", slot: "outfit", freeLevel: null },
  { id: "robot_color_emerald", slot: "color", freeLevel: 4 },
  { id: "robot_color_violet", slot: "color", freeLevel: 7 },
  { id: "robot_color_gold", slot: "color", freeLevel: 11 },
  { id: "robot_color_rose", slot: "color", freeLevel: null },
  { id: "robot_color_ruby", slot: "color", freeLevel: 6 },
  { id: "robot_color_ice", slot: "color", freeLevel: 3 },
  { id: "robot_color_sunset", slot: "color", freeLevel: 9 },
  { id: "robot_color_lime", slot: "color", freeLevel: null },
  { id: "robot_color_silver", slot: "color", freeLevel: 15 },
  { id: "robot_color_rainbow", slot: "color", freeLevel: null },
  { id: "robot_color_mint", slot: "color", freeLevel: 2 },
  { id: "robot_color_ocean", slot: "color", freeLevel: 5 },
  { id: "robot_color_bronze", slot: "color", freeLevel: null },
  { id: "robot_color_galaxy", slot: "color", freeLevel: null },
  { id: "robot_anim_dance", slot: "anim", freeLevel: 5 },
  { id: "robot_anim_spin", slot: "anim", freeLevel: 9 },
  { id: "robot_anim_rocket", slot: "anim", freeLevel: 13 },
  { id: "robot_anim_wave", slot: "anim", freeLevel: null },
  { id: "robot_anim_moonwalk", slot: "anim", freeLevel: 17 },
  { id: "robot_anim_twist", slot: "anim", freeLevel: 12 },
  { id: "robot_anim_breakdance", slot: "anim", freeLevel: null },
  { id: "robot_anim_pulse", slot: "anim", freeLevel: 4 },
  { id: "robot_anim_pendulum", slot: "anim", freeLevel: 6 },
  { id: "robot_anim_hop", slot: "anim", freeLevel: 8 },
  { id: "robot_anim_meditate", slot: "anim", freeLevel: 18 },
  { id: "robot_anim_dizzy", slot: "anim", freeLevel: 9 },
  { id: "robot_anim_sneak", slot: "anim", freeLevel: 12 },
  { id: "robot_anim_flip", slot: "anim", freeLevel: null },
  { id: "robot_hat_party", slot: "hat", freeLevel: 2 },
  { id: "robot_hat_cap", slot: "hat", freeLevel: 3 },
  { id: "robot_hat_grad", slot: "hat", freeLevel: 7 },
  { id: "robot_hat_wizard", slot: "hat", freeLevel: 11 },
  { id: "robot_hat_crown", slot: "hat", freeLevel: null },
  { id: "robot_hat_flower", slot: "hat", freeLevel: 5 },
  { id: "robot_hat_chef", slot: "hat", freeLevel: null },
  { id: "robot_hat_halo", slot: "hat", freeLevel: 14 },
  { id: "robot_hat_cat", slot: "hat", freeLevel: 9 },
  { id: "robot_hat_bear", slot: "hat", freeLevel: 6 },
  { id: "robot_hat_sunhat", slot: "hat", freeLevel: 4 },
  { id: "robot_hat_police", slot: "hat", freeLevel: 10 },
  { id: "robot_hat_beanie", slot: "hat", freeLevel: 3 },
  { id: "robot_hat_antenna", slot: "hat", freeLevel: null },
  { id: "robot_hat_tophat", slot: "hat", freeLevel: 13 },
  { id: "robot_acc_sunglasses", slot: "accessory", freeLevel: 4 },
  { id: "robot_acc_starglasses", slot: "accessory", freeLevel: 8 },
  { id: "robot_acc_headphones", slot: "accessory", freeLevel: 10 },
  { id: "robot_acc_bowtie", slot: "accessory", freeLevel: 3 },
  { id: "robot_acc_scarf", slot: "accessory", freeLevel: null },
  { id: "robot_acc_medal", slot: "accessory", freeLevel: 13 },
  { id: "robot_acc_mustache", slot: "accessory", freeLevel: 6 },
  { id: "robot_acc_heartglasses", slot: "accessory", freeLevel: 7 },
  { id: "robot_acc_eyepatch", slot: "accessory", freeLevel: 5 },
  { id: "robot_acc_chain", slot: "accessory", freeLevel: 12 },
  { id: "robot_acc_flowerpin", slot: "accessory", freeLevel: 2 },
  { id: "robot_acc_bow", slot: "accessory", freeLevel: 4 },
  { id: "robot_acc_heromask", slot: "accessory", freeLevel: null },
  { id: "robot_fx_sparkles", slot: "effect", freeLevel: 5 },
  { id: "robot_fx_hearts", slot: "effect", freeLevel: 8 },
  { id: "robot_fx_bubbles", slot: "effect", freeLevel: 6 },
  { id: "robot_fx_confetti", slot: "effect", freeLevel: 12 },
  { id: "robot_fx_aura", slot: "effect", freeLevel: null },
  { id: "robot_fx_music", slot: "effect", freeLevel: 10 },
  { id: "robot_fx_snow", slot: "effect", freeLevel: null },
  { id: "robot_fx_leaves", slot: "effect", freeLevel: 7 },
  { id: "robot_fx_fireflies", slot: "effect", freeLevel: 9 },
  { id: "robot_fx_petals", slot: "effect", freeLevel: null },
  { id: "robot_fx_sparks", slot: "effect", freeLevel: 11 },
];

function storeState(userId: string, today: string, remoteEarned = 0, isAdmin = false) {
  const games = loadGameResults(userId);
  const purchases = loadPurchases(userId);
  const extras = loadExtras(userId);
  // Earned points include the Supabase-mirrored pool (cross-device),
  // so the balance matches the points shown everywhere else.
  const totalEarned = Math.max(games.reduce((s, r) => s + r.points, 0), remoteEarned);
  const totalSpent = purchases.reduce((s, p) => s + p.cost, 0);
  const owned = (prefix: string) => new Set(purchases.filter((p) => p.itemId.startsWith(prefix)).map((p) => p.itemId));
  const ownedStyles = owned("style_");
  const ownedCompanion = owned("comp_");
  const ownedRobot = owned("robot_");
  const countUnused = (itemId: string, todayOnly: boolean) =>
    purchases.filter((p) => p.itemId === itemId && !p.used && (!todayOnly || p.localDate === today)).length;
  // Admin unlock (owner's rule, same as the hosted edition): an
  // admin-role account has EVERY permanent store item open — profile
  // styles, companion items and robot items all count as owned —
  // without buying anything and without touching the account's
  // points: balance, totalEarned, totalSpent and the level derived
  // from them stay exactly as they are, and no purchase rows are
  // written. Consumables are NOT unlocks (they are spent boosts), so
  // they keep the normal purchase flow.
  return {
    balance: totalEarned - totalSpent,
    totalEarned,
    totalSpent,
    items: STORE_ITEMS.map((item) => ({
      id: item.id,
      cost: item.cost,
      kind: item.kind,
      owned: item.kind === "style" ? isAdmin || ownedStyles.has(item.id)
        : item.kind === "companion" ? isAdmin || ownedCompanion.has(item.id)
        : item.kind === "robot" ? isAdmin || ownedRobot.has(item.id) : false,
      extrasToday: item.id === "daily_extra" ? countUnused("daily_extra", true)
        : item.id === "points_boost" ? countUnused("points_boost", true)
        : item.id === "streak_shield" ? countUnused("streak_shield", false) : 0,
    })),
    profileStyle: extras.profileStyle,
  };
}

function addGameRow(userId: string, row: Omit<LocalGameResult, "id" | "createdAt">): LocalGameResult {
  const rows = loadGameResults(userId);
  const full: LocalGameResult = { ...row, id: nextLocalId(rows), createdAt: new Date().toISOString() };
  rows.push(full);
  saveGameResults(userId, rows);
  return full;
}

// ---------- verified progress sync: outbox + reconciliation ----------
//
// THE BUG THIS FIXES (owner's report, 2026-12-05): the SAME account
// showed different numbers on two devices — 22 game points / 5 games
// / 4 usage minutes on the phone, 76 points / 50 games / 1.3 hours on
// the tablet. Diagnosis against the live project:
//
//   1. The old mirror helpers fired a POST and never looked at the
//      answer: sbFetch only throws on network failure, so an HTTP
//      refusal (400/401/403) was indistinguishable from success, and
//      a network failure dropped the row on the floor — no retry, no
//      queue. Whatever failed to mirror stayed on that one device
//      forever, and because every display max-merges local vs remote,
//      each device kept showing its OWN local numbers.
//   2. Usage never mirrored AT ALL: the live `usage_minutes` table
//      names its date column `day`, but the mirror posted
//      `local_date` — PostgREST answered 400 PGRST204 ("Could not
//      find the 'local_date' column") to every single write, the
//      status was never checked, and the table stayed empty while
//      each device counted only its own minutes.
//
// THE FIX, in three parts:
//
//   • VERIFIED WRITES + DURABLE OUTBOX. Every mirror write checks
//     the HTTP status. A failed write is queued in a per-account
//     outbox in device storage and retried (FIFO, stop at the first
//     failure) on the next flush — flushes run at sign-in, on
//     session restore, after new records, and on the usage ping.
//   • USAGE BY THE REAL COLUMN. Usage days are written against the
//     `day` column with read-then-write (read the day's rows; insert
//     when none, patch the first row up to the target when behind),
//     so no upsert constraint is assumed, and a day's shared total
//     only ever RISES to the highest device total for that day.
//   • RECONCILIATION (max-merge, never lowers anyone). At sign-in
//     (forced) and throttled afterwards, the device compares its
//     local totals with the account's Supabase totals and pushes
//     ONLY the positive difference, as aggregate rows labelled
//     "sync": game points/games count, exam correct/answered/exams
//     count, and per-day usage. The push is recomputed from a fresh
//     remote read every time, so a half-finished reconcile is safe
//     to redo, and a device whose local data is BEHIND the server
//     pushes nothing — the server (fed by the device that earned
//     more) is the one source every device then reads. Backlog rows
//     pushed this way carry created_at = now, so a one-time backlog
//     lands in the current week's league once; totals — the numbers
//     the owner compared — are exact.
//
// Orphan rows already in Supabase (game_results/attempts written
// under user ids whose accounts were later deleted — the deleted
// test accounts and pre-recreation ids) belong to no profile, so no
// board ever counts them; supabase/sync-repair.sql carries the
// report queries and a guarded template for reassigning an orphan
// the owner confirms is really his. Nothing is deleted anywhere.

interface OutboxEntry {
  kind: "game" | "attempt";
  game: string;
  points: number;
  subject: string;
  score: number;
  total: number;
}

function loadOutbox(userId: string): OutboxEntry[] {
  return readJson<OutboxEntry[]>(`${DATA_PREFIX}outbox.${userId}`, []);
}
function saveOutbox(userId: string, entries: OutboxEntry[]): void {
  writeJson(`${DATA_PREFIX}outbox.${userId}`, entries.slice(-1000));
}

function sbOk(res: SbResult): boolean {
  return res.status >= 200 && res.status < 300;
}

/** One game-result insert, VERIFIED: true only on an HTTP 2xx. */
async function postGameRow(session: SbSession, game: string, points: number): Promise<boolean> {
  try {
    const res = await sbFetch("/rest/v1/game_results", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: session.userId, game, points }),
    }, session.accessToken);
    return sbOk(res);
  } catch {
    return false;
  }
}

/** One attempt-summary insert, VERIFIED: true only on an HTTP 2xx. */
async function postAttemptRow(session: SbSession, subject: string, score: number, total: number): Promise<boolean> {
  try {
    const res = await sbFetch("/rest/v1/attempts", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: session.userId, subject, score, total }),
    }, session.accessToken);
    return sbOk(res);
  } catch {
    return false;
  }
}

/** Bulk insert for reconciliation rows (chunked, status-checked;
 *  stops at the first refused chunk — the next reconcile recomputes
 *  the remaining difference from a fresh read, so nothing doubles). */
async function postRowsBulk(session: SbSession, table: "game_results" | "attempts", rows: Record<string, unknown>[]): Promise<void> {
  for (let i = 0; i < rows.length; i += 200) {
    try {
      const res = await sbFetch(`/rest/v1/${table}`, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(rows.slice(i, i + 200)),
      }, session.accessToken);
      if (!sbOk(res)) return;
    } catch {
      return;
    }
  }
}

function enqueueOutbox(session: SbSession, entry: OutboxEntry): void {
  const entries = loadOutbox(session.userId);
  entries.push(entry);
  saveOutbox(session.userId, entries);
}

const outboxFlushRunning = new Map<string, Promise<void>>();

/** Drains the account's outbox in order; stops at the first write
 *  that still fails so order (and the daily-bonus semantics of the
 *  rows) is preserved for the next flush. Concurrent callers WAIT
 *  for the running flush (then re-check) instead of returning
 *  early, and each landed row is removed from a FRESH read of the
 *  queue — removing it from the stale snapshot taken before the
 *  network call would erase entries enqueued while the post was
 *  in flight (a real lost-row race when an exam finish and a game
 *  result mirror at the same moment). */
function flushOutbox(session: SbSession): Promise<void> {
  const running = outboxFlushRunning.get(session.userId);
  if (running) return running.then(() => flushOutbox(session));
  const run = (async () => {
    for (;;) {
      const head = loadOutbox(session.userId)[0];
      if (!head) return;
      const ok = head.kind === "game"
        ? await postGameRow(session, head.game, head.points)
        : await postAttemptRow(session, head.subject, head.score, head.total);
      if (!ok) return;
      const current = loadOutbox(session.userId);
      const idx = current.findIndex((e) =>
        e.kind === head.kind && e.game === head.game && e.points === head.points
        && e.subject === head.subject && e.score === head.score && e.total === head.total);
      if (idx >= 0) {
        current.splice(idx, 1);
        saveOutbox(session.userId, current);
      }
    }
  })();
  outboxFlushRunning.set(session.userId, run);
  return run.finally(() => {
    if (outboxFlushRunning.get(session.userId) === run) outboxFlushRunning.delete(session.userId);
  });
}

/** Mirror one game result to Supabase — verified, with the durable
 *  outbox as the safety net (see the section note above). */
async function mirrorGameResult(session: SbSession, game: string, points: number): Promise<boolean> {
  // OUTBOX FIRST, then flush (2026-12-28): the entry is durable in
  // device storage BEFORE any network attempt, so closing the tab
  // mid-request can no longer lose the row — the next sign-in /
  // session restore / usage ping flushes it. Returns whether the
  // shared record now holds it, so callers can surface a pending
  // sync instead of swallowing the failure.
  enqueueOutbox(session, { kind: "game", game, points, subject: "", score: 0, total: 0 });
  await flushOutbox(session);
  return loadOutbox(session.userId).length === 0;
}

/** Mirror one attempt summary to Supabase — outbox-first, verified.
 *  Returns true only when the row actually landed in Supabase. */
async function mirrorAttempt(session: SbSession, subject: string, score: number, total: number): Promise<boolean> {
  enqueueOutbox(session, { kind: "attempt", game: "", points: 0, subject, score, total });
  await flushOutbox(session);
  return loadOutbox(session.userId).length === 0;
}

// ---------- usage days against the live `day` column ----------

/** The account's usage rows for one day, or null when the read
 *  itself failed (offline / refused) — callers treat null as "try
 *  again later", never as zero. */
async function fetchUsageDayRows(session: SbSession, date: string): Promise<{ id: string; minutes: number }[] | null> {
  try {
    const res = await sbFetch(
      `/rest/v1/usage_minutes?select=id,minutes&user_id=eq.${session.userId}&day=eq.${date}`,
      { method: "GET" },
      session.accessToken,
    );
    if (!sbOk(res) || !Array.isArray(res.body)) return null;
    return (res.body as Record<string, unknown>[])
      .map((r) => ({ id: String(r.id ?? ""), minutes: num(r.minutes) }))
      .filter((r) => r.id.length > 0);
  } catch {
    return null;
  }
}

/** Usage pushes for one account are SERIALIZED through this chain:
 *  two pushes racing each other (a usage ping's direct push vs the
 *  reconcile's per-day loop, both in flight in the same tab) would
 *  otherwise both read "no row yet" and both insert, doubling the
 *  day. On the chain, the second push re-reads after the first has
 *  landed and finds the day already covered. */
const usagePushChains = new Map<string, Promise<unknown>>();

function pushUsageDay(session: SbSession, date: string, target: number): Promise<boolean> {
  const prev = usagePushChains.get(session.userId) ?? Promise.resolve();
  const run: Promise<boolean> = prev.then(() => pushUsageDayNow(session, date, target)).catch(() => false);
  usagePushChains.set(session.userId, run);
  return run;
}

/** Raises the account's shared total for one day to `target`
 *  minutes (never lowers it): inserts the day's row when none
 *  exists, otherwise patches the first row up by the shortfall.
 *  Verified — false means the write did not land and the next
 *  reconcile retries it. */
async function pushUsageDayNow(session: SbSession, date: string, target: number): Promise<boolean> {
  const rows = await fetchUsageDayRows(session, date);
  if (!rows) return false;
  const have = rows.reduce((s, r) => s + r.minutes, 0);
  if (have >= target) return true;
  try {
    if (rows.length === 0) {
      const res = await sbFetch("/rest/v1/usage_minutes", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ user_id: session.userId, day: date, minutes: target }),
      }, session.accessToken);
      return sbOk(res);
    }
    const first = rows[0]!;
    const res = await sbFetch(`/rest/v1/usage_minutes?id=eq.${first.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ minutes: first.minutes + (target - have) }),
    }, session.accessToken);
    return sbOk(res);
  } catch {
    return false;
  }
}

// ---------- reconciliation: one server source per account ----------

const reconcileAt = new Map<string, number>();
const reconcileRunning = new Set<string>();

/** Merges this device's local progress with the account's Supabase
 *  totals so every device converges on the same numbers (see the
 *  section note above). Fire-and-forget by design: it never throws,
 *  never blocks sign-in, and any failure simply retries on the next
 *  run. Runs forced at sign-in, throttled to once a minute per
 *  account afterwards. */
async function reconcileAccountData(session: SbSession, force = false): Promise<void> {
  if (reconcileRunning.has(session.userId)) return;
  const last = reconcileAt.get(session.userId) ?? 0;
  if (!force && Date.now() - last < 60_000) return;
  reconcileRunning.add(session.userId);
  reconcileAt.set(session.userId, Date.now());
  try {
    await flushOutbox(session);
    const [gamesRes, attemptsRes, usageRes] = await Promise.all([
      sbFetch(`/rest/v1/game_results?select=points&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
      sbFetch(`/rest/v1/attempts?select=score,total&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
      sbFetch(`/rest/v1/usage_minutes?select=day,minutes&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
    ]);
    if (!sbOk(gamesRes) || !Array.isArray(gamesRes.body)
      || !sbOk(attemptsRes) || !Array.isArray(attemptsRes.body)
      || !sbOk(usageRes) || !Array.isArray(usageRes.body)) {
      return; // the shared record is unreadable right now — local stands, retry later
    }
    const gameRows = gamesRes.body as Record<string, unknown>[];
    const attemptRows = attemptsRes.body as Record<string, unknown>[];
    const usageRows = usageRes.body as Record<string, unknown>[];
    const remoteGamePoints = gameRows.reduce((s, r) => s + num(r.points), 0);
    const remoteGamesCount = gameRows.length;
    const remoteCorrect = attemptRows.reduce((s, r) => s + num(r.score), 0);
    const remoteAnswered = attemptRows.reduce((s, r) => s + num(r.total), 0);
    const remoteExams = attemptRows.length;
    const remoteUsageByDay = new Map<string, number>();
    for (const r of usageRows) {
      const day = typeof r.day === "string" ? r.day : "";
      if (day) remoteUsageByDay.set(day, (remoteUsageByDay.get(day) ?? 0) + num(r.minutes));
    }

    // Usage pull-merge: a day another device pushed further than
    // this device's own count is adopted locally (max per day), so
    // this device's per-day record — and everything computed from
    // it — matches the shared record.
    const usage = loadUsage(session.userId);
    let usageChanged = false;
    for (const [day, mins] of remoteUsageByDay) {
      if ((usage[day] ?? 0) < mins) {
        usage[day] = Math.min(1440, mins);
        usageChanged = true;
      }
    }
    if (usageChanged) saveUsage(session.userId, usage);

    // Games push: only the positive difference, as "sync" rows —
    // the first carries the points difference, the rest are
    // zero-point rows that lift the shared games count.
    const localGames = loadGameResults(session.userId);
    const diffGames = localGames.length - remoteGamesCount;
    const diffPoints = localGames.reduce((s, r) => s + r.points, 0) - remoteGamePoints;
    if (diffGames > 0 || diffPoints > 0) {
      const n = Math.max(diffGames, 1);
      const rows: Record<string, unknown>[] = [];
      for (let i = 0; i < n; i++) {
        rows.push({ user_id: session.userId, game: "sync", points: i === 0 ? diffPoints : 0 });
      }
      await postRowsBulk(session, "game_results", rows);
    }

    // Attempts push: same shape — the first "sync" row carries the
    // correct/answered differences, the rest lift the exams count.
    const localAttempts = loadAttempts(session.userId);
    const diffExams = localAttempts.length - remoteExams;
    const diffCorrect = localAttempts.reduce((s, r) => s + r.correct, 0) - remoteCorrect;
    const diffAnswered = localAttempts.reduce((s, r) => s + r.total, 0) - remoteAnswered;
    if (diffExams > 0 || diffCorrect > 0 || diffAnswered > 0) {
      const n = Math.max(diffExams, 1);
      const rows: Record<string, unknown>[] = [];
      for (let i = 0; i < n; i++) {
        rows.push({
          user_id: session.userId,
          subject: "sync",
          score: i === 0 ? diffCorrect : 0,
          total: i === 0 ? diffAnswered : 0,
        });
      }
      await postRowsBulk(session, "attempts", rows);
    }

    // Usage push: every local day the shared record is behind on.
    for (const [date, mins] of Object.entries(usage)) {
      if (mins > (remoteUsageByDay.get(date) ?? 0)) {
        await pushUsageDay(session, date, mins);
      }
    }

    // Fresh totals for the very next rank/stats read.
    remoteTotalsCache.delete(session.userId);
  } catch {
    /* offline or refused — the next reconcile retries */
  } finally {
    reconcileRunning.delete(session.userId);
  }
}

Object.assign(handlers, {
  // ----- attempts -----
  recordAttempt: async (args: Args) => {
    const session = await requireSession();
    const rows = loadAttempts(session.userId);
    const total = num(args.total);
    const correct = num(args.correct);
    const detail = Array.isArray(args.detail) ? (args.detail as LocalAttempt["detail"]) : [];
    const attempt: LocalAttempt = {
      id: nextLocalId(rows),
      bankId: str(args.bankId),
      stage: str(args.stage),
      grade: str(args.grade),
      subject: str(args.subject),
      topic: typeof args.topic === "string" ? args.topic : null,
      mode: str(args.mode),
      total,
      correct,
      scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
      durationSec: num(args.durationSec),
      timeLimitSec: typeof args.timeLimitSec === "number" ? args.timeLimitSec : null,
      createdAt: new Date().toISOString(),
      detail,
    };
    rows.push(attempt);
    saveAttempts(session.userId, rows);
    // Awaited (bounded by the fetch budget): the result screen learns
    // whether the shared record — the one the admin panel reads —
    // actually holds this exam yet, and says so when it is still
    // syncing instead of the failure being swallowed.
    const synced = await mirrorAttempt(session, attempt.subject, attempt.correct, attempt.total);
    return { id: attempt.id, synced };
  },
  listAttempts: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { attempts: [], stats: statsOf([]) };
    const limit = typeof args.limit === "number" ? args.limit : 30;
    // History merges this device's full attempts with the account's
    // shared Supabase summaries, so an exam sat on the student's
    // other device still lists here (summary-only, hasDetail=false)
    // instead of the history looking empty on a fresh device. The
    // headline stats max-merge with the shared totals as before.
    const [remote, attemptRows] = await Promise.all([
      fetchRemoteTotals(session),
      fetchAllRows(session, "attempts", "user_id,subject,score,total,created_at", 5000, `user_id=eq.${session.userId}`),
    ]);
    const all = mergeRemoteAttempts(loadAttempts(session.userId), attemptRows, session.userId);
    const stats = mergedAttemptStats(all, {
      exams: remote.attemptsCount,
      questionsAnswered: remote.examAnswered,
      correctAnswers: remote.examCorrect,
    });
    return { attempts: all.slice(0, limit).map(attemptSummary), stats };
  },
  getAttempt: async (args: Args) => {
    const session = await requireSession();
    const row = loadAttempts(session.userId).find((a) => a.id === num(args.id));
    if (!row) throw new Error("attempt not found");
    return { attempt: { ...attemptSummary(row), detail: row.detail } };
  },
  deleteAttempt: async (args: Args) => {
    const session = await requireSession();
    saveAttempts(session.userId, loadAttempts(session.userId).filter((a) => a.id !== num(args.id)));
    return { ok: true as const };
  },
  clearProgress: async () => {
    const session = await requireSession();
    saveAttempts(session.userId, []);
    saveGameResults(session.userId, []);
    saveUsage(session.userId, {});
    // Queued mirror writes for the cleared rows go too — otherwise
    // the next outbox flush would resurrect them in the shared record.
    saveOutbox(session.userId, []);
    return { ok: true as const };
  },
  claimProgress: async () => ({ claimed: 0 }),
  exportProgress: async () => {
    const session = await requireSession();
    return {
      version: 1 as const,
      exportedAt: new Date().toISOString(),
      settings: readJson<Record<string, string>>(SETTINGS_KEY, {}),
      attempts: [...loadAttempts(session.userId)]
        .sort((a, b) => b.id - a.id)
        .map((a) => ({ ...attemptSummary(a), detail: a.detail })),
    };
  },
  importProgress: async (args: Args) => {
    const session = await requireSession();
    const payload = (args.payload ?? {}) as { settings?: Record<string, string>; attempts?: Record<string, unknown>[] };
    if (payload.settings) writeJson(SETTINGS_KEY, payload.settings);
    let imported = 0;
    if (Array.isArray(payload.attempts)) {
      const rows = loadAttempts(session.userId);
      for (const raw of payload.attempts) {
        const detail = Array.isArray(raw.detail) ? (raw.detail as LocalAttempt["detail"]) : [];
        const total = num(raw.total);
        const correct = num(raw.correct);
        rows.push({
          id: nextLocalId(rows),
          bankId: str(raw.bankId), stage: str(raw.stage), grade: str(raw.grade), subject: str(raw.subject),
          topic: typeof raw.topic === "string" ? raw.topic : null,
          mode: str(raw.mode), total, correct,
          scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
          durationSec: num(raw.durationSec),
          timeLimitSec: typeof raw.timeLimitSec === "number" ? raw.timeLimitSec : null,
          createdAt: new Date().toISOString(),
          detail,
        });
        imported++;
      }
      saveAttempts(session.userId, rows);
    }
    return { imported };
  },
  reportCheatAttempt: async (args: Args) => {
    // Recorded in the device admin store (the Pages counterpart of
    // the server's cheat_events table): the admin panel's dossier and
    // overview read these totals on this device. Same daily cap
    // spirit as the server (300/day per account).
    const session = await currentSession();
    if (!session) return { recorded: false, total: 0 };
    const store = loadAdminStore();
    const mine = store.cheat[session.userId] ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = mine.filter((e) => e.createdAt.slice(0, 10) === today).length;
    if (todayCount >= 300) return { recorded: false, total: mine.length };
    const bankId = str(args.bankId);
    const grade = bankId.split("-")[0] ?? str(args.grade);
    const subject = bankId.split("-").slice(1).join("-") || str(args.subject);
    mine.push({
      subject,
      grade,
      examKind: args.examKind === "interactive" ? "interactive" : "standard",
      kind: args.kind === "window_blur" ? "window_blur" : "tab_switch",
      createdAt: new Date().toISOString(),
    });
    store.cheat[session.userId] = mine.slice(-500);
    saveAdminStore(store);
    return { recorded: true, total: mine.length };
  },

  // ----- games -----
  recordGameResult: async (args: Args) => {
    const session = await requireSession();
    const userId = session.userId;
    const rows = loadGameResults(userId);
    const purchases = loadPurchases(userId);
    let basePoints = num(args.points);
    let boosted = false;
    const boostIdx = purchases.findIndex((p) => p.itemId === "points_boost" && p.localDate === str(args.localDate) && !p.used);
    if (boostIdx >= 0) {
      boosted = true;
      basePoints = basePoints * 2;
      purchases[boostIdx] = { ...purchases[boostIdx]!, used: true };
      savePurchases(userId, purchases);
    }
    let bonus = 0;
    let dailyCompleted = false;
    if (str(args.gameType) === dailyGameForDate(str(args.localDate))) {
      const alreadyBonused = rows.some((r) => r.localDate === str(args.localDate) && r.dailyBonus);
      if (!alreadyBonused) {
        bonus = DAILY_BONUS_POINTS;
      } else {
        const extraIdx = purchases.findIndex((p) => p.itemId === "daily_extra" && p.localDate === str(args.localDate) && !p.used);
        if (extraIdx >= 0) {
          bonus = DAILY_BONUS_POINTS;
          purchases[extraIdx] = { ...purchases[extraIdx]!, used: true };
          savePurchases(userId, purchases);
        }
      }
      dailyCompleted = true;
    }
    const pointsAwarded = basePoints + bonus;
    const row = addGameRow(userId, {
      gameType: str(args.gameType),
      subject: str(args.subject),
      grade: str(args.grade),
      points: pointsAwarded,
      correct: num(args.correct),
      total: num(args.total),
      dailyBonus: bonus > 0,
      localDate: str(args.localDate),
    });
    void mirrorGameResult(session, row.gameType, pointsAwarded);
    return { id: row.id, pointsAwarded, bonus, dailyCompleted, boosted };
  },
  getGameStats: async (args: Args) => {
    const session = await requireSession();
    const remote = await fetchRemoteTotals(session);
    return computeGameStats(loadGameResults(session.userId), str(args.today), {
      remotePoints: remote.gamePoints,
      remoteGames: remote.gamesCount,
      levelOverride: overridesFor(session.userId).level,
    });
  },
  recordBoardGameResult: async (args: Args) => {
    const session = await requireSession();
    const profile = await fetchProfile(session);
    const stage = profile?.stage ?? "prim";
    const difficulty = str(args.difficulty);
    const outcome = str(args.outcome);
    let points = 0;
    if (outcome === "win") points = difficulty === "easy" ? 2 : difficulty === "normal" ? 4 : 10;
    else if (outcome === "draw") points = difficulty === "easy" ? 1 : difficulty === "normal" ? 2 : 5;
    else points = stage === "sec" ? -5 : stage === "prep" ? -2 : -1;
    addGameRow(session.userId, {
      gameType: str(args.game),
      subject: "",
      grade: "",
      points,
      correct: outcome === "win" ? 1 : 0,
      total: 1,
      dailyBonus: false,
      localDate: str(args.localDate),
    });
    void mirrorGameResult(session, str(args.game), points);
    const totalPoints = loadGameResults(session.userId).reduce((s, r) => s + r.points, 0);
    return { pointsAwarded: points, totalPoints, level: effectiveLevelOf(overridesFor(session.userId).level, Math.max(0, totalPoints)) };
  },
  recordPuzzleResult: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
    let points = 0;
    if (args.won === true) {
      if (str(args.game) === "g2048") points = 4;
      else if (str(args.game) !== "sudoku" || num(args.durationSec) >= 30) {
        points = str(args.difficulty) === "easy" ? 2 : str(args.difficulty) === "normal" ? 4 : 10;
      }
    }
    if (points > 0 || args.won === true) {
      addGameRow(session.userId, {
        gameType: str(args.game),
        subject: str(args.game),
        grade: "",
        points,
        correct: args.won === true ? 1 : 0,
        total: 1,
        dailyBonus: false,
        localDate: new Date().toISOString().slice(0, 10),
      });
      void mirrorGameResult(session, str(args.game), points);
    }
    return { ok: true, error: null, pointsAwarded: points };
  },
  // Virtual stock exchange: live Yahoo Finance quotes from the
  // browser. Direct fetch first (works where Yahoo allows the
  // origin), then free CORS relays; last good quotes are cached on
  // device and returned with their timestamp so the UI can label
  // them honestly when the network fails. No key anywhere.
  getMarketQuotes: async (args: Args) => {
    const ALLOWED = new Set(["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "TSLA", "META", "NFLX",
      "COMI.CA", "HRHO.CA", "SWDY.CA", "ETEL.CA", "TMGH.CA", "ABUK.CA"]);
    const raw = Array.isArray(args.symbols) ? args.symbols : [];
    const wanted = [...new Set(raw.map((x) => String(x).toUpperCase()))].filter((x) => ALLOWED.has(x));
    const cacheKey = `${DATA_PREFIX}marketQuotes.v1`;
    const cache = readJson<Record<string, { at: number; quote: Record<string, unknown> }>>(cacheKey, {});
    const quotes: Record<string, unknown>[] = [];
    const fetchChart = async (symbol: string): Promise<Record<string, unknown> | null> => {
      const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`;
      const urls = [
        target,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(target)}`,
      ];
      for (const url of urls) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!res.ok) continue;
          const data = await res.json() as { chart?: { result?: { meta?: { regularMarketPrice?: number; chartPreviousClose?: number; currency?: string }; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } };
          const result = data.chart?.result?.[0];
          const price = result?.meta?.regularMarketPrice;
          if (!result || typeof price !== "number" || !(price > 0)) continue;
          const closes = (result.indicators?.quote?.[0]?.close ?? [])
            .filter((c): c is number => typeof c === "number" && c > 0);
          // Same coherence guard as the hosted edition: Yahoo's
          // regularMarketPrice can disagree wildly with its own
          // close series on EGX listings; trust the closes then.
          const lastClose = closes[closes.length - 1];
          const coherentPrice = lastClose && Math.abs(price - lastClose) / lastClose > 0.1 ? lastClose : price;
          const prevClose = closes.length >= 2
            ? (closes[closes.length - 2] ?? coherentPrice)
            : (result.meta?.chartPreviousClose ?? coherentPrice);
          return {
            symbol, price: coherentPrice, prevClose,
            changePct: prevClose > 0 ? ((coherentPrice - prevClose) / prevClose) * 100 : 0,
            currency: result.meta?.currency ?? "USD", closes,
          };
        } catch { /* next relay */ }
      }
      return null;
    };
    for (const symbol of wanted) {
      const cached = cache[symbol];
      if (cached && Date.now() - cached.at < 5 * 60_000) { quotes.push(cached.quote); continue; }
      const fresh = await fetchChart(symbol);
      if (fresh) {
        cache[symbol] = { at: Date.now(), quote: fresh };
        quotes.push(fresh);
      } else if (cached) {
        quotes.push(cached.quote);
      }
    }
    writeJson(cacheKey, cache);
    return {
      ok: quotes.length > 0,
      error: quotes.length > 0 ? null : "quotes_unavailable",
      fetchedAt: new Date().toISOString(),
      quotes,
    };
  },
  recordChallengeResult: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
    const kind = str(args.kind);
    let points = 0;
    if (kind === "blocks" || kind === "chesspuzzle") {
      const ref = `${kind}:${typeof args.level === "number" ? args.level : 1}:${str(args.localDate)}`;
      const existing = readJson<Record<string, number>>(`${DATA_PREFIX}poolrefs.${session.userId}`, {});
      if (typeof existing[ref] === "number") return { ok: true, error: null, pointsAwarded: existing[ref] };
      points = num(args.correct) >= num(args.total) && num(args.total) > 0 ? 5 : 0;
      existing[ref] = points;
      writeJson(`${DATA_PREFIX}poolrefs.${session.userId}`, existing);
    } else if (num(args.durationSec) >= 10) {
      points = Math.min(60, num(args.correct) * 2);
    }
    if (points <= 0 && kind !== "blocks" && kind !== "chesspuzzle") {
      return { ok: true, error: null, pointsAwarded: 0 };
    }
    addGameRow(session.userId, {
      gameType: kind,
      subject: kind,
      grade: "",
      points,
      correct: num(args.correct),
      total: num(args.total),
      dailyBonus: false,
      localDate: str(args.localDate),
    });
    void mirrorGameResult(session, kind, points);
    return { ok: true, error: null, pointsAwarded: points };
  },
  recordFocusSession: async (args: Args) => {
    const session = await requireSession();
    const userId = session.userId;
    const localDate = str(args.localDate);
    const todays = loadGameResults(userId).filter((r) => r.gameType === "focus" && r.localDate === localDate);
    const pointsAwarded = todays.length < 4 ? 10 : 0;
    addGameRow(userId, {
      gameType: "focus",
      subject: "",
      grade: "",
      points: pointsAwarded,
      correct: 1,
      total: 1,
      dailyBonus: false,
      localDate,
    });
    if (pointsAwarded > 0) void mirrorGameResult(session, "focus", pointsAwarded);
    const usage = loadUsage(userId);
    usage[localDate] = Math.min(1440, (usage[localDate] ?? 0) + 25);
    saveUsage(userId, usage);
    // The focus minutes join the day's shared usage total too.
    void pushUsageDay(session, localDate, usage[localDate] ?? 0);
    return {
      pointsAwarded,
      sessionsToday: todays.length + 1,
      usageMinutesToday: usage[localDate] ?? 0,
      totalPoints: loadGameResults(userId).reduce((s, r) => s + r.points, 0),
    };
  },

  // ----- usage -----
  recordUsage: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { minutesToday: 0, totalMinutes: 0 };
    const usage = loadUsage(session.userId);
    const date = str(args.localDate);
    usage[date] = Math.min(1440, (usage[date] ?? 0) + num(args.minutes));
    saveUsage(session.userId, usage);
    // Mirror the day total to the shared usage_minutes record —
    // against its real `day` column, verified (see the sync section
    // above: the old `local_date` upsert was refused by PostgREST on
    // every call and usage never left the device). A failed push is
    // retried by the reconcile this ping also triggers (throttled),
    // which additionally pulls in days other devices pushed.
    void pushUsageDay(session, date, usage[date] ?? 0);
    void reconcileAccountData(session);
    return {
      minutesToday: usage[date] ?? 0,
      totalMinutes: Object.values(usage).reduce((s, m) => s + m, 0),
    };
  },

  // ----- leaderboards: this account only (RLS = own rows) -----
  getLeaderboards: async () => {
    const session = await currentSession();
    if (!session) return { games: [], scores: [], usage: [], me: null };
    // Cross-student boards from the shared Supabase tables (see the
    // note above fetchAllRows): every account's totals are aggregated
    // and ranked exactly like the hosted edition's boards; my own row
    // is merged with this device's fuller local data (max per field).
    // Avatars/styles come from each account's shared profile-row
    // avatar state (the cross-device sync), so the picture a student
    // set on any device shows beside their name here; my own row and
    // never-synced accounts fall back to this device's extras.
    const [profiles, totals] = await Promise.all([
      fetchAllProfiles(session),
      fetchAccountTotals(session),
    ]);
    const myGames = loadGameResults(session.userId);
    const myAttempts = loadAttempts(session.userId);
    const myUsage = loadUsage(session.userId);
    interface BoardRow {
      userId: string; name: string; gamePoints: number; gamesPlayed: number;
      answered: number; correct: number; exams: number; usageMinutes: number;
      avatarPreset: string | null; avatarPhoto: string | null;
      profileStyle: string | null; avatarKnown: boolean; role: string;
    }
    const rowsByUser = new Map<string, BoardRow>();
    for (const p of profiles) {
      const t = totals.get(p.id);
      rowsByUser.set(p.id, {
        userId: p.id,
        name: p.full_name,
        gamePoints: t?.gamePoints ?? 0,
        gamesPlayed: t?.gamesPlayed ?? 0,
        answered: t?.questionsAnswered ?? 0,
        correct: t?.correctAnswers ?? 0,
        exams: t?.exams ?? 0,
        usageMinutes: t?.usageMinutes ?? 0,
        avatarPreset: p.avatarPreset,
        avatarPhoto: p.avatarPhoto,
        profileStyle: p.profileStyle,
        avatarKnown: p.avatarKnown,
        role: p.role,
      });
    }
    const mine = rowsByUser.get(session.userId) ?? {
      userId: session.userId, name: "", gamePoints: 0, gamesPlayed: 0,
      answered: 0, correct: 0, exams: 0, usageMinutes: 0,
      avatarPreset: null, avatarPhoto: null, profileStyle: null, avatarKnown: false,
      role: "",
    };
    mine.gamePoints = Math.max(mine.gamePoints, myGames.reduce((s, r) => s + r.points, 0));
    mine.gamesPlayed = Math.max(mine.gamesPlayed, myGames.length);
    mine.answered = Math.max(mine.answered, myAttempts.reduce((s, r) => s + r.total, 0));
    mine.correct = Math.max(mine.correct, myAttempts.reduce((s, r) => s + r.correct, 0));
    mine.exams = Math.max(mine.exams, myAttempts.length);
    mine.usageMinutes = Math.max(mine.usageMinutes, Object.values(myUsage).reduce((s, m) => s + m, 0));
    rowsByUser.set(session.userId, mine);
    const all = [...rowsByUser.values()].filter((r) => r.name.length > 0);
    const toEntry = (r: BoardRow, rank: number, points: number) => {
      const isMe = r.userId === session.userId;
      // Every student's picture comes from their shared profile-row
      // avatar state (the cross-device fix); my own row and any
      // account that never synced fall back to this device's extras
      // for that account, like before the fix.
      const extras = loadExtras(r.userId);
      const useShared = !isMe && r.avatarKnown;
      const avatarPreset = useShared ? r.avatarPreset : extras.avatarPreset;
      const avatarPhoto = useShared ? r.avatarPhoto : extras.avatarPhoto;
      const rankPts = r.gamePoints + r.correct * LEAGUE_EXAM_POINT_PER_CORRECT;
      return {
        rank,
        name: r.name,
        avatarPreset,
        avatarUrl: avatarPreset === "custom" ? avatarPhoto : null,
        profileStyle: useShared ? r.profileStyle : extras.profileStyle,
        rankTier: isMe ? rankInfoFromTotals(r.userId, r.gamePoints, r.correct).tier : rankTierOf(rankPts),
        isAdmin: r.role === "admin",
        points,
        gamesPlayed: r.gamesPlayed,
        successPct: r.answered > 0 ? Math.round((r.correct / r.answered) * 1000) / 10 : null,
        exams: r.exams,
        questionsAnswered: r.answered,
        usageMinutes: r.usageMinutes,
        isMe,
      };
    };
    const byGames = [...all].filter((r) => r.gamesPlayed > 0 || r.gamePoints !== 0)
      .sort((a, b) => b.gamePoints - a.gamePoints);
    const byScores = [...all].filter((r) => r.answered >= 10)
      .sort((a, b) => (b.correct / Math.max(1, b.answered)) - (a.correct / Math.max(1, a.answered)));
    const byUsage = [...all].filter((r) => r.usageMinutes > 0)
      .sort((a, b) => b.usageMinutes - a.usageMinutes);
    const rankOf = (list: BoardRow[]) => {
      const i = list.findIndex((r) => r.userId === session.userId);
      return i >= 0 ? i + 1 : null;
    };
    return {
      games: byGames.slice(0, 10).map((r, i) => toEntry(r, i + 1, r.gamePoints)),
      scores: byScores.slice(0, 10).map((r, i) => toEntry(r, i + 1, r.correct * LEAGUE_EXAM_POINT_PER_CORRECT)),
      usage: byUsage.slice(0, 10).map((r, i) => toEntry(r, i + 1, r.usageMinutes)),
      me: {
        gamesRank: rankOf(byGames),
        gamesPoints: mine.gamePoints,
        scoresRank: rankOf(byScores),
        successPct: mine.answered > 0 ? Math.round((mine.correct / mine.answered) * 1000) / 10 : null,
        usageRank: rankOf(byUsage),
        usageMinutes: mine.usageMinutes,
      },
    };
  },
  getWeeklyLeague: async (args: Args) => {
    // The league across students: weekly points for other accounts
    // come from their Supabase rows' timestamps (game_results and
    // attempts carry created_at), my own week merges those with this
    // device's exact local rows (max per component — the remote rows
    // mirror mine plus anything earned on other devices).
    const today = str(args.today) || new Date().toISOString().slice(0, 10);
    const weekStart = mondayOf(today);
    const weekEnd = shiftLocalDate(weekStart, 6);
    const prevWeekStart = shiftLocalDate(weekStart, -7);
    const prevWeekEnd = shiftLocalDate(weekStart, -1);
    const session = await currentSession();
    if (!session) {
      return { weekStart, weekEnd, prevWeekStart, prevWeekEnd, entries: [], champions: [], me: null, myPrevRank: null, myPrevPoints: 0 };
    }
    const [profiles, totals, gameRows, attemptRows] = await Promise.all([
      fetchAllProfiles(session),
      fetchAccountTotals(session),
      fetchAllRows(session, "game_results", "user_id,points,created_at"),
      fetchAllRows(session, "attempts", "user_id,score,created_at"),
    ]);
    const inRange = (createdAt: unknown, start: string, end: string) => {
      if (typeof createdAt !== "string") return false;
      const day = createdAt.slice(0, 10);
      return day >= start && day <= end;
    };
    interface WeekPts { gamePoints: number; examPoints: number }
    const remoteWeek = (userId: string, start: string, end: string): WeekPts => {
      const gp = gameRows.filter((r) => r.user_id === userId && inRange(r.created_at, start, end))
        .reduce((s, r) => s + num(r.points), 0);
      const ep = attemptRows.filter((r) => r.user_id === userId && inRange(r.created_at, start, end))
        .reduce((s, r) => s + num(r.score), 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
      return { gamePoints: gp, examPoints: ep };
    };
    const localWeek = (start: string, end: string): WeekPts => {
      const gp = loadGameResults(session.userId)
        .filter((r) => r.localDate >= start && r.localDate <= end)
        .reduce((s, r) => s + r.points, 0);
      const ep = loadAttempts(session.userId)
        .filter((a) => { const d = a.createdAt.slice(0, 10); return d >= start && d <= end; })
        .reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
      return { gamePoints: gp, examPoints: ep };
    };
    const myWeek = (start: string, end: string): WeekPts => {
      const l = localWeek(start, end);
      const r = remoteWeek(session.userId, start, end);
      return { gamePoints: Math.max(l.gamePoints, r.gamePoints), examPoints: Math.max(l.examPoints, r.examPoints) };
    };
    const standings = (start: string, end: string) => {
      const list = profiles.map((p) => {
        const w = p.id === session.userId ? myWeek(start, end) : remoteWeek(p.id, start, end);
        const t = totals.get(p.id);
        const allTimePts = p.id === session.userId
          ? Math.max(
              loadGameResults(session.userId).reduce((s, r) => s + r.points, 0)
                + loadAttempts(session.userId).reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT,
              (t?.gamePoints ?? 0) + (t?.correctAnswers ?? 0) * LEAGUE_EXAM_POINT_PER_CORRECT,
            )
          : (t?.gamePoints ?? 0) + (t?.correctAnswers ?? 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
        return {
          userId: p.id,
          name: p.full_name,
          gamePoints: w.gamePoints,
          examPoints: w.examPoints,
          points: w.gamePoints + w.examPoints,
          allTimePts,
          avatarPreset: p.avatarPreset,
          avatarPhoto: p.avatarPhoto,
          profileStyle: p.profileStyle,
          avatarKnown: p.avatarKnown,
          role: p.role,
        };
      }).filter((e) => e.points > 0 && e.name.length > 0)
        .sort((a, b) => b.points - a.points);
      return list;
    };
    const toEntry = (e: ReturnType<typeof standings>[number], i: number) => {
      const isMe = e.userId === session.userId;
      // Same avatar resolution as the all-time boards: the shared
      // profile-row state for other students, this device's extras
      // for me and for accounts that never synced.
      const extras = loadExtras(e.userId);
      const useShared = !isMe && e.avatarKnown;
      const avatarPreset = useShared ? e.avatarPreset : extras.avatarPreset;
      const avatarPhoto = useShared ? e.avatarPhoto : extras.avatarPhoto;
      return {
        rank: i + 1,
        name: e.name,
        avatarPreset,
        avatarUrl: avatarPreset === "custom" ? avatarPhoto : null,
        profileStyle: useShared ? e.profileStyle : extras.profileStyle,
        rankTier: isMe
          ? rankInfoFromTotals(e.userId, totals.get(e.userId)?.gamePoints ?? 0, totals.get(e.userId)?.correctAnswers ?? 0).tier
          : rankTierOf(e.allTimePts),
        isAdmin: e.role === "admin",
        points: e.points,
        gamePoints: e.gamePoints,
        examPoints: e.examPoints,
        isMe,
      };
    };
    const current = standings(weekStart, weekEnd);
    const previous = standings(prevWeekStart, prevWeekEnd);
    const myIdx = current.findIndex((e) => e.userId === session.userId);
    const myPrevIdx = previous.findIndex((e) => e.userId === session.userId);
    const cur = myWeek(weekStart, weekEnd);
    const prev = myWeek(prevWeekStart, prevWeekEnd);
    return {
      weekStart,
      weekEnd,
      prevWeekStart,
      prevWeekEnd,
      entries: current.slice(0, 10).map(toEntry),
      champions: previous.slice(0, 3).map(toEntry),
      me: myIdx >= 0 ? { rank: myIdx + 1, points: cur.gamePoints + cur.examPoints, gamePoints: cur.gamePoints, examPoints: cur.examPoints } : null,
      myPrevRank: myPrevIdx >= 0 ? myPrevIdx + 1 : null,
      myPrevPoints: prev.gamePoints + prev.examPoints,
    };
  },

  // ----- certificates -----
  getCertificates: async () => {
    const session = await currentSession();
    if (!session) return { certificates: [] };
    const issued = loadCerts(session.userId);
    return {
      certificates: certificateStates(session.userId).map((s) => ({
        kind: s.kind,
        earned: s.earned,
        progress: s.progress,
        target: s.target,
        metric: s.metric,
        issuedAt: issued[s.kind]?.issuedAt ?? null,
        serial: issued[s.kind]?.serial ?? null,
        verifyCode: issued[s.kind] ? certVerifyCode(issued[s.kind]!.serial) : null,
      })),
    };
  },
  claimCertificate: async (args: Args) => {
    const session = await requireSession();
    const kind = str(args.kind);
    const state = certificateStates(session.userId).find((s) => s.kind === kind);
    if (!state || !state.earned) return { ok: false, error: "not_earned", issuedAt: null, serial: null };
    const issued = loadCerts(session.userId);
    if (!issued[kind]) {
      const rowId = Object.keys(issued).length + 1;
      issued[kind] = {
        issuedAt: new Date().toISOString(),
        serial: `EMT-${numericIdOf(session.userId)}-${rowId}`,
      };
      saveCerts(session.userId, issued);
    }
    const row = issued[kind]!;
    return { ok: true, error: null, issuedAt: row.issuedAt, serial: row.serial };
  },
  getMyCertificates: async () => {
    const session = await currentSession();
    if (!session) return { certificates: [] };
    const issued = loadCerts(session.userId);
    return {
      certificates: Object.entries(issued).map(([kind, row]) => ({
        serial: row.serial,
        verifyCode: certVerifyCode(row.serial),
        kind,
        issuedAt: row.issuedAt,
      })),
    };
  },
  verifyCertificate: async (args: Args) => {
    // Cross-account verification needs the platform server's registry.
    // In this edition only certificates issued on THIS device to the
    // signed-in account can be confirmed; anything else honestly
    // answers "not found" rather than inventing a holder.
    const notFound = { found: false, studentName: null, stage: null, grade: null, kind: null, issuedAt: null, serial: null };
    const serial = str(args.serial).trim().toUpperCase().replace(/[\s_]+/g, "-");
    if (!/^EMT-\d+-\d+$/.test(serial)) return notFound;
    const code = str(args.code).trim().toUpperCase().replace(/[\s-]+/g, "");
    if (code !== certVerifyCode(serial)) return notFound;
    const session = await currentSession();
    if (!session) return notFound;
    const issued = loadCerts(session.userId);
    const kind = Object.keys(issued).find((k) => issued[k]!.serial === serial);
    if (!kind) return notFound;
    const profile = await fetchProfile(session);
    return {
      found: true,
      studentName: profile?.name ?? null,
      stage: profile?.stage ?? null,
      grade: profile?.grade ?? null,
      kind,
      issuedAt: issued[kind]!.issuedAt,
      serial,
    };
  },

  // ----- points store -----
  getStore: async (args: Args) => {
    const session = await requireSession();
    const remote = await fetchRemoteTotals(session);
    const profile = await fetchProfile(session);
    return storeState(session.userId, str(args.today), remote.gamePoints, profile?.role === "admin");
  },
  buyStoreItem: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", balance: 0, profileStyle: null };
    const userId = session.userId;
    const extras = loadExtras(userId);
    const item = STORE_ITEMS.find((i) => i.id === str(args.itemId));
    if (!item) return { ok: false, error: "unknown_item", balance: 0, profileStyle: extras.profileStyle };
    const remote = await fetchRemoteTotals(session);
    const profile = await fetchProfile(session);
    const state = storeState(userId, str(args.today), remote.gamePoints, profile?.role === "admin");
    if ((item.kind === "style" || item.kind === "companion" || item.kind === "robot") && state.items.find((i) => i.id === item.id)?.owned) {
      return { ok: false, error: "already_owned", balance: state.balance, profileStyle: state.profileStyle };
    }
    const purchases = loadPurchases(userId);
    if (item.id === "daily_extra" && purchases.filter((p) => p.itemId === "daily_extra" && p.localDate === str(args.today)).length >= 3) {
      return { ok: false, error: "daily_extra_limit", balance: state.balance, profileStyle: state.profileStyle };
    }
    if (item.id === "points_boost" && purchases.filter((p) => p.itemId === "points_boost" && p.localDate === str(args.today)).length >= 3) {
      return { ok: false, error: "points_boost_limit", balance: state.balance, profileStyle: state.profileStyle };
    }
    if (item.id === "streak_shield" && purchases.filter((p) => p.itemId === "streak_shield" && !p.used).length >= 2) {
      return { ok: false, error: "streak_shield_limit", balance: state.balance, profileStyle: state.profileStyle };
    }
    if (state.balance < item.cost) {
      return { ok: false, error: "insufficient_points", balance: state.balance, profileStyle: state.profileStyle };
    }
    purchases.push({ itemId: item.id, cost: item.cost, localDate: item.kind === "consumable" ? str(args.today) : null, used: false });
    savePurchases(userId, purchases);
    let profileStyle = extras.profileStyle;
    if (item.kind === "style") {
      profileStyle = item.id.replace(/^style_/, "");
      extras.profileStyle = profileStyle;
      // The style rides the same shared avatar state as the picture
      // (it is part of how the account looks in the leaderboards).
      await stampAndPushAvatar(session, extras);
    }
    return { ok: true, error: null, balance: state.balance - item.cost, profileStyle };
  },
  equipProfileStyle: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", profileStyle: null };
    const extras = loadExtras(session.userId);
    const style = (args.style as string | null) ?? null;
    if (style !== null) {
      const owned = loadPurchases(session.userId).some((p) => p.itemId === `style_${style}`);
      // Admin unlock: an admin-role account equips any style.
      const profile = await fetchProfile(session);
      if (!owned && profile?.role !== "admin") return { ok: false, error: "not_owned", profileStyle: extras.profileStyle };
    }
    extras.profileStyle = style;
    await stampAndPushAvatar(session, extras);
    return { ok: true, error: null, profileStyle: style };
  },
  equipCompanion: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized" };
    const extras = loadExtras(session.userId);
    const itemId = (args.itemId as string | null) ?? null;
    if (itemId !== null) {
      const def = COMPANION_ITEMS.find((i) => i.id === itemId);
      if (!def || def.slot !== str(args.slot)) return { ok: false, error: "unknown_item" };
      const level = effectiveLevelOf(overridesFor(session.userId).level, loadGameResults(session.userId).reduce((s, r) => s + r.points, 0));
      const owned = loadPurchases(session.userId).some((p) => p.itemId === itemId);
      // Admin unlock: an admin-role account equips any companion item.
      const profile = await fetchProfile(session);
      if (!owned && profile?.role !== "admin" && !(def.freeLevel !== null && level >= def.freeLevel)) return { ok: false, error: "not_owned" };
    }
    if (str(args.slot) === "hat") extras.companionHat = itemId;
    else if (str(args.slot) === "outfit") extras.companionOutfit = itemId;
    else extras.companionAccessory = itemId;
    saveExtras(session.userId, extras);
    return { ok: true, error: null };
  },
  equipRobot: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized" };
    const extras = loadExtras(session.userId);
    const itemId = (args.itemId as string | null) ?? null;
    if (itemId !== null) {
      const owned = loadPurchases(session.userId).some((p) => p.itemId === itemId);
      const def = ROBOT_ITEMS.find((i) => i.id === itemId);
      const level = effectiveLevelOf(overridesFor(session.userId).level, loadGameResults(session.userId).reduce((s, r) => s + r.points, 0));
      const free = def && def.freeLevel !== null && level >= def.freeLevel;
      // Admin unlock: an admin-role account equips any robot item.
      const profile = await fetchProfile(session);
      if (!owned && !free && profile?.role !== "admin") return { ok: false, error: "not_owned" };
    }
    const slot = str(args.slot);
    if (slot === "outfit") extras.robotOutfit = itemId;
    else if (slot === "color") extras.robotColor = itemId;
    else if (slot === "anim") extras.robotAnim = itemId;
    else if (slot === "hat") extras.robotHat = itemId;
    else if (slot === "accessory") extras.robotAccessory = itemId;
    else if (slot === "effect") extras.robotEffect = itemId;
    saveExtras(session.userId, extras);
    return { ok: true, error: null };
  },
});

// ---------- online board matches (Supabase Realtime, no server) ----------
//
// Code matches run over Realtime broadcast channels (realtimeMatch.ts):
// the two browsers talk through Supabase with the public anon key — no
// table, no platform server. Quick match / the open-challenges lobby
// run over the same transport too (the shared lobby presence channel
// in realtimeMatch.ts, wired further below).

async function rtPlayer(): Promise<import("./realtimeMatch").RtPlayer> {
  const session = await requireSession();
  const profile = await fetchProfile(session);
  const pub = profile ? toPublicUser(session, profile) : null;
  return {
    userId: session.userId,
    name: profile?.name ?? "",
    avatarPreset: pub?.avatarPreset ?? null,
    stage: profile?.stage ?? null,
  };
}

Object.assign(handlers, {
  createBoardMatch: async (args: Args) => {
    const { rtCreateMatch } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtCreateMatch(me, str(args.game) as import("../../server/src/boardgames").BoardGameKind);
  },
  joinBoardMatch: async (args: Args) => {
    const { rtJoinMatch } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtJoinMatch(me, str(args.code));
  },
  getBoardMatch: async (args: Args) => {
    const { rtGetMatch, rtMatchState } = await import("./realtimeMatch");
    const me = await rtPlayer();
    const m = rtGetMatch(me, num(args.matchId));
    if (!m || (m.host.userId !== me.userId && m.guest?.userId !== me.userId)) {
      return { ok: false, error: "match_not_found", match: null };
    }
    return { ok: true, error: null, match: rtMatchState(m, me) };
  },
  submitBoardMove: async (args: Args) => {
    const { rtSubmitMove } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtSubmitMove(me, num(args.matchId), str(args.move));
  },
  leaveBoardMatch: async (args: Args) => {
    const { rtLeaveMatch } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtLeaveMatch(me, num(args.matchId));
  },
  getBoardMatchHistory: async () => {
    const session = await currentSession();
    if (!session) return { matches: [], wins: 0, openMatchId: null, openMatchGame: null };
    const { rtHistory } = await import("./realtimeMatch");
    const me = await rtPlayer();
    const { matches, wins, openMatch } = rtHistory(me);
    return {
      matches: matches.map((m) => {
        const opponent = m.host.userId === me.userId ? m.guest : m.host;
        const mySide = m.host.userId === me.userId ? "host" : "guest";
        return {
          id: m.id,
          game: m.game,
          opponentName: opponent?.name ?? "",
          result: m.winnerSide === "draw" ? ("draw" as const) : m.winnerSide === mySide ? ("win" as const) : ("loss" as const),
          finishedAt: m.finishedAt ? new Date(m.finishedAt).toISOString() : null,
        };
      }),
      wins,
      openMatchId: openMatch?.id ?? null,
      openMatchGame: openMatch?.game ?? null,
    };
  },
});

// ---------- cross-account reads + admin helpers ----------
//
// The Supabase tables are the shared record for every account (the
// hosted edition's database plays this role there). While the
// project's current permissive policies stand, these reads return
// every account's rows, so the leaderboards, the league and the
// admin panel work across students exactly like the hosted edition.
// After the owner runs the RLS-tightening script (an owner launch
// step), the same reads return only the caller's own rows and the
// boards degrade gracefully to the student's own numbers — the code
// below never assumes which world it is in.

interface SbProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  stage: string | null;
  grade: string | null;
  created_at: string;
  /** The account's shared avatar state from its profile row
   *  (`avatar` / `avatar_photo` columns — see the sync section).
   *  `avatarKnown` is true only when a synced state actually exists
   *  for the account; while it is false (columns not added yet, or
   *  the account never synced), readers fall back to this device's
   *  local extras for that account, exactly like before the fix. */
  avatarPreset: string | null;
  avatarPhoto: string | null;
  profileStyle: string | null;
  avatarKnown: boolean;
}

/** A profile row with no shared avatar state (rows built locally
 *  for accounts the shared read could not return). */
function blankProfileRow(partial: Omit<SbProfileRow, "avatarPreset" | "avatarPhoto" | "profileStyle" | "avatarKnown">): SbProfileRow {
  return { ...partial, avatarPreset: null, avatarPhoto: null, profileStyle: null, avatarKnown: false };
}

async function fetchAllRows(
  session: SbSession,
  table: string,
  select: string,
  limit = 5000,
  filter = "",
): Promise<Record<string, unknown>[]> {
  try {
    const res = await sbFetch(
      `/rest/v1/${table}?select=${select}&limit=${limit}${filter ? `&${filter}` : ""}`,
      { method: "GET" },
      session.accessToken,
    );
    return Array.isArray(res.body) ? (res.body as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function fetchAllProfiles(session: SbSession): Promise<SbProfileRow[]> {
  const rows = (await fetchAllRows(session, "profiles", "id,email,full_name,role,stage,grade,created_at", 500))
    .map((r) => blankProfileRow({
      id: String(r.id ?? ""),
      email: String(r.email ?? ""),
      full_name: String(r.full_name ?? ""),
      role: ["student", "parent", "teacher", "admin"].includes(String(r.role)) ? String(r.role) : "student",
      stage: typeof r.stage === "string" ? r.stage : null,
      grade: typeof r.grade === "string" ? r.grade : null,
      created_at: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
    })).filter((r) => r.id.length > 0);
  if (rows.length === 0 || avatarColumnsState === "missing") return rows;
  // The shared avatar states ride a SEPARATE read of just the small
  // `avatar` JSON column: if the one-time SQL has not been run, this
  // read fails on its own and the profile list above is completely
  // unaffected — boards and lists keep working with the device-local
  // fallback, like before the fix.
  let avatarRows: Record<string, unknown>[] = [];
  try {
    const res = await sbFetch("/rest/v1/profiles?select=id,avatar&limit=500", { method: "GET" }, session.accessToken);
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.body)) {
      avatarColumnsState = "ok";
      avatarRows = res.body as Record<string, unknown>[];
    } else if (avatarColumnsMissing(res)) {
      avatarColumnsState = "missing";
      return rows;
    } else {
      return rows;
    }
  } catch {
    return rows;
  }
  if (avatarRows.length === 0) return rows;
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const ar of avatarRows) {
    const row = byId.get(String(ar.id ?? ""));
    const state = parseRemoteAvatar(ar.avatar);
    if (!row || !state) continue;
    row.avatarPreset = state.preset;
    row.profileStyle = state.style;
    row.avatarKnown = true;
  }
  // Photo bytes are fetched ONLY for accounts whose selected picture
  // is an uploaded photo (capped — boards and lists display a
  // bounded set of rows), in one filtered read.
  const customIds = rows
    .filter((r) => r.avatarKnown && r.avatarPreset === "custom")
    .slice(0, 100)
    .map((r) => r.id);
  if (customIds.length > 0) {
    try {
      const res = await sbFetch(
        `/rest/v1/profiles?select=id,avatar_photo&id=in.(${customIds.join(",")})`,
        { method: "GET" },
        session.accessToken,
        15000,
      );
      if (res.status >= 200 && res.status < 300 && Array.isArray(res.body)) {
        for (const pr of res.body as Record<string, unknown>[]) {
          const row = byId.get(String(pr.id ?? ""));
          if (row && typeof pr.avatar_photo === "string") row.avatarPhoto = pr.avatar_photo;
        }
      }
    } catch { /* photos stay unset — those rows render their preset/initial */ }
  }
  return rows;
}

function publicUserFromRow(row: SbProfileRow): PublicUser {
  const extras = loadExtras(row.id);
  const ban = loadAdminStore().bans[row.id];
  // The account's look: its shared (synced) avatar state when one
  // exists, else this device's local extras for the account — the
  // pre-sync fallback for accounts that never synced a picture.
  const avatarPreset = row.avatarKnown ? row.avatarPreset : extras.avatarPreset;
  const avatarPhoto = row.avatarKnown ? row.avatarPhoto : extras.avatarPhoto;
  return {
    id: numericIdOf(row.id),
    accountId: row.id,
    supabaseId: row.id,
    name: row.full_name,
    identifier: row.email,
    identifierType: "email",
    role: row.role,
    stage: row.stage,
    grade: row.grade,
    linkCode: linkCodeOf(row.id),
    createdAt: row.created_at,
    banned: Boolean(ban),
    bannedAt: ban?.at ?? null,
    banReason: ban?.reason ?? null,
    avatarPreset,
    avatarUrl: avatarPreset === "custom" ? avatarPhoto : null,
    profileStyle: row.avatarKnown ? row.profileStyle : extras.profileStyle,
    companionHat: extras.companionHat,
    companionOutfit: extras.companionOutfit,
    companionAccessory: extras.companionAccessory,
    robotOutfit: extras.robotOutfit,
    robotColor: extras.robotColor,
    robotAnim: extras.robotAnim,
    robotHat: extras.robotHat,
    robotAccessory: extras.robotAccessory,
    robotEffect: extras.robotEffect,
  };
}

async function requireAdminSession(): Promise<{ session: SbSession; profile: SbProfile } | null> {
  const session = await currentSession();
  if (!session) return null;
  const profile = await fetchProfile(session);
  if (!profile || profile.role !== "admin") return null;
  return { session, profile };
}

async function resolveProfileRow(session: SbSession, numericId: number): Promise<SbProfileRow | null> {
  const rows = await fetchAllProfiles(session);
  return rows.find((r) => numericIdOf(r.id) === numericId) ?? null;
}

/** Per-account totals aggregated from the shared Supabase tables. */
interface AccountTotals {
  exams: number;
  questionsAnswered: number;
  correctAnswers: number;
  gamePoints: number;
  gamesPlayed: number;
  usageMinutes: number;
}

async function fetchAccountTotals(session: SbSession): Promise<Map<string, AccountTotals>> {
  // Preferred path once supabase/tighten-rls.sql has run: the
  // leaderboard_totals RPC returns per-account aggregates only, so
  // attempts/game_results/usage rows stay own-row-or-admin. Until
  // then the RPC does not exist and we fall back to the direct
  // cross-student reads below (boards keep working either way).
  try {
    const rpc = await sbFetch("/rest/v1/rpc/leaderboard_totals", {
      method: "POST", body: JSON.stringify({}),
    }, session.accessToken);
    if (rpc.status >= 200 && rpc.status < 300 && Array.isArray(rpc.body) && rpc.body.length > 0) {
      const map = new Map<string, AccountTotals>();
      for (const r of rpc.body as Record<string, unknown>[]) {
        if (typeof r.user_id !== "string" || !r.user_id) continue;
        map.set(r.user_id, {
          exams: num(r.exams), questionsAnswered: num(r.questions_answered),
          correctAnswers: num(r.correct_answers), gamePoints: num(r.game_points),
          gamesPlayed: num(r.games_played), usageMinutes: num(r.usage_minutes),
        });
      }
      if (map.size > 0) return map;
    }
  } catch { /* RPC not installed yet — direct reads below */ }
  const [attemptRows, gameRows, usageRows] = await Promise.all([
    fetchAllRows(session, "attempts", "user_id,score,total"),
    fetchAllRows(session, "game_results", "user_id,points"),
    fetchAllRows(session, "usage_minutes", "user_id,minutes"),
  ]);
  const map = new Map<string, AccountTotals>();
  const bump = (userId: unknown): AccountTotals | null => {
    if (typeof userId !== "string" || !userId) return null;
    const cur = map.get(userId) ?? { exams: 0, questionsAnswered: 0, correctAnswers: 0, gamePoints: 0, gamesPlayed: 0, usageMinutes: 0 };
    map.set(userId, cur);
    return cur;
  };
  for (const r of attemptRows) {
    const c = bump(r.user_id);
    if (c) { c.exams += 1; c.questionsAnswered += num(r.total); c.correctAnswers += num(r.score); }
  }
  for (const r of gameRows) {
    const c = bump(r.user_id);
    if (c) { c.gamePoints += num(r.points); c.gamesPlayed += 1; }
  }
  for (const r of usageRows) {
    const c = bump(r.user_id);
    if (c) c.usageMinutes += num(r.minutes);
  }
  return map;
}

/** Word tokens for the deterministic spoken-answer checks below.
 *  Single DIGITS are kept: in the primary banks many correct answers
 *  are one digit ("8"), and dropping them would leave an empty
 *  answer key that "matches" anything. */
function speechTokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^a-z0-9؀-ۿ\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 || /^\d$/.test(w));
}

function mondayOf(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftLocalDate(day, -((dow + 6) % 7));
}

// ---------- board matchmaking + speaking practice + study tools ----------

Object.assign(handlers, {
  // ----- platform matchmaking over the realtime lobby -----
  quickBoardMatch: async (args: Args) => {
    const { rtQuickMatch } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtQuickMatch(me, str(args.game) as import("../../server/src/boardgames").BoardGameKind);
  },
  listOpenMatches: async () => {
    const { rtListOpenMatches } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtListOpenMatches(me);
  },
  joinOpenMatch: async (args: Args) => {
    const { rtJoinOpenMatch } = await import("./realtimeMatch");
    const me = await rtPlayer();
    return rtJoinOpenMatch(me, num(args.matchId));
  },

  // ----- oral exam sitting (questions sampled from the shipped bank) -----
  startOralExam: async (args: Args) => {
    await requireSession();
    const sampled = await sampleBank({
      bankId: str(args.bankId),
      count: Math.min(10, Math.max(3, num(args.count) || 5)),
      seed: num(args.seed),
    });
    return {
      bankId: str(args.bankId),
      total: sampled.total,
      questions: sampled.questions.map((q) => ({ q: q.q })),
    };
  },
  evaluateOralAnswer: async (args: Args) => {
    // Deterministic grading against the question's OWN correct answer
    // and explanation (the hosted edition grades with a model call;
    // this edition has no server model, so it compares the student's
    // words with the answer key's words — the verdict bands mirror
    // the server's: correct ≥ 80, partial 40–79, wrong < 40).
    await requireSession();
    const sampled = await sampleBank({
      bankId: str(args.bankId),
      count: Math.min(10, Math.max(3, num(args.count) || 5)),
      seed: num(args.seed),
    });
    const q = sampled.questions[num(args.index)];
    if (!q) throw new Error("question_not_found");
    const correctAnswer = q.options[q.answer] ?? "";
    const heard = str(args.heard);
    const heardSet = new Set(speechTokens(heard));
    const answerTokens = [...new Set(speechTokens(correctAnswer))];
    const whyTokens = [...new Set(speechTokens(q.why).filter((w) => w.length >= 3 && !answerTokens.includes(w)))].slice(0, 12);
    const hitRatio = (tokens: string[]) =>
      tokens.length === 0 ? 0 : tokens.filter((t) => heardSet.has(t)).length / tokens.length;
    let score = Math.round(100 * (0.75 * hitRatio(answerTokens) + 0.25 * hitRatio(whyTokens)));
    const normJoin = (s: string) => speechTokens(s).join(" ");
    const normAnswer = normJoin(correctAnswer);
    if (normAnswer && normJoin(heard).includes(normAnswer)) score = Math.max(score, 95);
    score = Math.max(0, Math.min(100, score));
    const verdict = score >= 80 ? ("correct" as const) : score >= 40 ? ("partial" as const) : ("wrong" as const);
    const ar = args.lang === "ar";
    const missing = correctAnswer
      .split(/\s+/)
      .filter((w) => w.replace(/[^\p{L}\p{N}]/gu, "").length >= 3 && !heardSet.has(speechTokens(w)[0] ?? ""))
      .slice(0, 3);
    const feedback = ar
      ? verdict === "correct"
        ? `أحسنت! إجابتك تحمل المعنى الصحيح. الإجابة الكاملة: ${correctAnswer}.`
        : verdict === "partial"
          ? `قريب! جزء من إجابتك صح، لكن لسه ناقصك${missing.length ? `: ${missing.join("، ")}` : " جزء من الإجابة"}. الإجابة الصحيحة: ${correctAnswer}.`
          : `مش دي الإجابة المرة دي. الإجابة الصحيحة: ${correctAnswer} — اسمع الشرح وحاول تاني.`
      : verdict === "correct"
        ? `Well done! Your answer carries the right meaning. The full answer: ${correctAnswer}.`
        : verdict === "partial"
          ? `Close! Part of your answer is right, but you are still missing${missing.length ? `: ${missing.join(", ")}` : " part of the answer"}. The correct answer: ${correctAnswer}.`
          : `Not this time. The correct answer: ${correctAnswer} — listen to the explanation and try again.`;
    return { verdict, score, feedback, correctAnswer, why: q.why };
  },

  // ----- pronunciation + recitation coach notes (deterministic) -----
  checkPronunciation: async (args: Args) => {
    await requireSession();
    const ar = args.lang === "ar";
    const targetWords = str(args.target).split(/\s+/).filter(Boolean);
    const heardSet = new Set(speechTokens(str(args.heard)));
    const missed = targetWords.filter((w) => {
      const t = speechTokens(w)[0];
      return t ? !heardSet.has(t) : false;
    });
    const feedback = missed.length === 0
      ? (ar
        ? "ممتاز! نطقت كل كلمات الجملة تقريبًا صح. كمّل كده وحاول جملة أصعب."
        : "Excellent! You pronounced nearly every word of the sentence correctly. Keep it up and try a harder sentence.")
      : (ar
        ? `كويس! ركّز على الكلمات دي وجرّب تنطقها تاني ببطء: ${missed.slice(0, 5).join("، ")}. اسمع النطق الصح وقلّده كلمة كلمة.`
        : `Good try! Focus on these words and say them again slowly: ${missed.slice(0, 5).join(", ")}. Listen to the model voice and copy it word by word.`);
    return { feedback };
  },
  checkRecitation: async (args: Args) => {
    await requireSession();
    const ar = args.lang === "ar";
    const score = num(args.score);
    const missed = Array.isArray(args.missed) ? args.missed.map((m) => String(m)).slice(0, 5) : [];
    const wrong = Array.isArray(args.wrong)
      ? (args.wrong as { expected?: unknown; said?: unknown }[]).slice(0, 3)
      : [];
    const parts: string[] = [];
    if (ar) {
      parts.push(score >= 100
        ? "ما شاء الله! تسميع كامل من غير أي خطأ. جرّب نصًا أطول المرة الجاية."
        : `أحسنت! سمّعت ${score}٪ من الكلمات صح.`);
      if (missed.length) parts.push(`الكلمات اللي نسيتها: ${missed.join("، ")} — كرّر المقطع اللي فيه الكلمات دي ثلاث مرات واربطه باللي قبله.`);
      if (wrong.length) parts.push(`وكلمات اتقالت غلط: ${wrong.map((w) => `${String(w.expected ?? "")} (قلت: ${String(w.said ?? "")})`).join("، ")}.`);
      if (missed.length === 0 && wrong.length === 0 && score < 100) parts.push("راجع المواضع اللي وقفت عندها وكرّرها ببطء.");
    } else {
      parts.push(score >= 100
        ? "Perfect recitation — every word right! Try a longer text next time."
        : `Well done! You recited ${score}% of the words correctly.`);
      if (missed.length) parts.push(`Words you missed: ${missed.join(", ")} — repeat the passage with these words three times and link it to what comes before.`);
      if (wrong.length) parts.push(`Words said wrong: ${wrong.map((w) => `${String(w.expected ?? "")} (you said: ${String(w.said ?? "")})`).join(", ")}.`);
      if (missed.length === 0 && wrong.length === 0 && score < 100) parts.push("Review the spots where you paused and repeat them slowly.");
    }
    return { feedback: parts.join(" ") };
  },

  // ----- learning path / analytics / exam night -----
  getLearningPath: async (args: Args) => {
    const session = await requireSession();
    const bankId = str(args.bankId);
    const topics = await bankTopics({ bankId });
    const rows = loadAttempts(session.userId).filter((a) => a.bankId === bankId);
    const byTopic = new Map<string, { attempts: number; bestPct: number | null; passed: boolean }>();
    for (const r of rows) {
      if (!r.topic) continue;
      const cur = byTopic.get(r.topic) ?? { attempts: 0, bestPct: null, passed: false };
      cur.attempts += 1;
      cur.bestPct = cur.bestPct === null ? r.scorePct : Math.max(cur.bestPct, r.scorePct);
      if (r.total >= 5 && r.scorePct >= 60) cur.passed = true;
      byTopic.set(r.topic, cur);
    }
    let chainUnlocked = true;
    const stages = topics.topics.map((tp) => {
      const info = byTopic.get(tp.name);
      const passed = info?.passed ?? false;
      const unlocked = chainUnlocked;
      chainUnlocked = chainUnlocked && passed;
      return {
        name: tp.name,
        count: tp.count,
        attempts: info?.attempts ?? 0,
        bestPct: info?.bestPct ?? null,
        passed,
        unlocked,
      };
    });
    return { bankId, total: topics.total, passedCount: stages.filter((s) => s.passed).length, stages };
  },
  getAnalytics: async () => {
    const session = await requireSession();
    const todayUtc = new Date().toISOString().slice(0, 10);
    const thisMonday = mondayOf(todayUtc);
    const weeks: string[] = [];
    for (let i = 7; i >= 0; i--) weeks.push(shiftLocalDate(thisMonday, -7 * i));
    const weekIndex = new Map(weeks.map((w, i) => [w, i]));
    type Bucket = { correct: number; total: number; attempts: number };
    const blankBuckets = (): Bucket[] => weeks.map(() => ({ correct: 0, total: 0, attempts: 0 }));
    const overallBuckets = blankBuckets();
    const subjectBuckets = new Map<string, Bucket[]>();
    for (const r of loadAttempts(session.userId)) {
      const idx = weekIndex.get(mondayOf(r.createdAt.slice(0, 10)));
      if (idx === undefined) continue;
      const ob = overallBuckets[idx]!;
      ob.correct += r.correct; ob.total += r.total; ob.attempts += 1;
      let sb = subjectBuckets.get(r.subject);
      if (!sb) { sb = blankBuckets(); subjectBuckets.set(r.subject, sb); }
      const b = sb[idx]!;
      b.correct += r.correct; b.total += r.total; b.attempts += 1;
    }
    const pct = (b: Bucket): number | null => (b.total > 0 ? Math.round((b.correct / b.total) * 1000) / 10 : null);
    const toPoints = (buckets: Bucket[]) => buckets.map((b, i) => ({
      weekStart: weeks[i]!,
      avgPct: pct(b),
      attempts: b.attempts,
      questions: b.total,
    }));
    const subjects = [...subjectBuckets.entries()].map(([subject, buckets]) => {
      const active = buckets.filter((b) => b.attempts > 0);
      let trend: "up" | "down" | "flat" | "new" = "new";
      if (active.length >= 2) {
        const half = Math.floor(active.length / 2);
        const avgOf = (bs: Bucket[]): number => {
          const c = bs.reduce((s, b) => s + b.correct, 0);
          const t = bs.reduce((s, b) => s + b.total, 0);
          return t > 0 ? (c / t) * 100 : 0;
        };
        const diff = avgOf(active.slice(half)) - avgOf(active.slice(0, half));
        trend = diff >= 5 ? "up" : diff <= -5 ? "down" : "flat";
      }
      const totalCorrect = buckets.reduce((s, b) => s + b.correct, 0);
      const totalQuestions = buckets.reduce((s, b) => s + b.total, 0);
      return {
        subject,
        points: toPoints(buckets),
        trend,
        avgPct: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 1000) / 10 : null,
        attempts: buckets.reduce((s, b) => s + b.attempts, 0),
      };
    }).sort((a, b) => b.attempts - a.attempts);
    return { weeks, subjects, overall: toPoints(overallBuckets) };
  },
  getExamNightSession: async (args: Args) => {
    const session = await requireSession();
    const bankId = str(args.bankId);
    const today = str(args.today);
    let seed = numericIdOf(session.userId) * 7919;
    for (let i = 0; i < today.length; i++) seed += today.charCodeAt(i) * (i + 3);
    const topics = await bankTopics({ bankId });
    const summaries: { topic: string; script: string; facts: number }[] = [];
    for (const tp of topics.topics.slice(0, 3)) {
      try {
        const s = await topicScript({ bankId, topic: tp.name });
        if (s.facts > 0 && s.script.trim().length > 0) {
          summaries.push({ topic: tp.name, script: s.script, facts: s.facts });
        }
      } catch { /* a topic without a summary is skipped */ }
    }
    const sampled = await sampleBank({ bankId, count: 20, seed });
    return { bankId, summaries, questions: sampled.questions };
  },

  // ----- term favourites (stored per account on this device) -----
  getTermFavorites: async () => {
    const session = await requireSession();
    return { favorites: readJson<string[]>(`${DATA_PREFIX}termfavs.${session.userId}`, []) };
  },
  toggleTermFavorite: async (args: Args) => {
    const session = await requireSession();
    const termId = str(args.termId);
    const key = `${DATA_PREFIX}termfavs.${session.userId}`;
    const favs = readJson<string[]>(key, []);
    if (favs.includes(termId)) {
      writeJson(key, favs.filter((f) => f !== termId));
      return { ok: true as const, favorite: false };
    }
    writeJson(key, [...favs, termId]);
    return { ok: true as const, favorite: true };
  },

  // ----- games leaderboard across accounts (Supabase totals) -----
  getGameLeaderboard: async () => {
    const session = await currentSession();
    if (!session) return { entries: [], me: null };
    const [profiles, totals] = await Promise.all([fetchAllProfiles(session), fetchAccountTotals(session)]);
    // My own row merges this device's local totals (max per field),
    // exactly like getLeaderboards — otherwise the board would show
    // me behind my own real numbers until the next reconcile lands.
    const myLocalGames = loadGameResults(session.userId);
    const myLocalAttempts = loadAttempts(session.userId);
    const mine = totals.get(session.userId) ?? {
      exams: 0, questionsAnswered: 0, correctAnswers: 0, gamePoints: 0, gamesPlayed: 0, usageMinutes: 0,
    };
    mine.gamePoints = Math.max(mine.gamePoints, myLocalGames.reduce((s, r) => s + r.points, 0));
    mine.gamesPlayed = Math.max(mine.gamesPlayed, myLocalGames.length);
    mine.correctAnswers = Math.max(mine.correctAnswers, myLocalAttempts.reduce((s, r) => s + r.correct, 0));
    mine.questionsAnswered = Math.max(mine.questionsAnswered, myLocalAttempts.reduce((s, r) => s + r.total, 0));
    mine.exams = Math.max(mine.exams, myLocalAttempts.length);
    totals.set(session.userId, mine);
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name]));
    const roleOf = new Map(profiles.map((p) => [p.id, p.role]));
    const ranked = [...totals.entries()]
      .map(([userId, v]) => ({ userId, name: nameOf.get(userId) ?? "", points: v.gamePoints, games: v.gamesPlayed, correct: v.correctAnswers }))
      .filter((e) => e.name.length > 0)
      .sort((a, b) => b.points - a.points || (a.userId < b.userId ? -1 : 1));
    const myIndex = ranked.findIndex((e) => e.userId === session.userId);
    return {
      entries: ranked.slice(0, 10).map((e, i) => ({
        rank: i + 1,
        name: e.name,
        points: e.points,
        gamesPlayed: e.games,
        isMe: e.userId === session.userId,
        rankTier: rankInfoFromTotals(e.userId, e.points, e.correct).tier,
        isAdmin: roleOf.get(e.userId) === "admin",
      })),
      me: myIndex >= 0 ? { rank: myIndex + 1, points: ranked[myIndex]!.points } : null,
    };
  },

  // ----- guardian links (parent/teacher ↔ student) -----
  linkStudent: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", student: null };
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, error: "unauthorized", student: null };
    if (profile.role === "student") return { ok: false, error: "not_guardian", student: null };
    const key = str(args.studentKey).trim();
    const keyUpper = key.toUpperCase();
    // The student is found among the accounts known to this device
    // (the local registry) or, while the shared profile reads are
    // open, among all Supabase profiles — by email or link code.
    let target: { userId: string; email: string; name: string } | null = null;
    const reg = loadRegistry().find(
      (e) => e.userId !== session.userId && (e.email.toLowerCase() === key.toLowerCase() || e.linkCode === keyUpper),
    );
    if (reg) target = { userId: reg.userId, email: reg.email, name: reg.name };
    if (!target) {
      const rows = await fetchAllProfiles(session);
      const row = rows.find(
        (r) => r.id !== session.userId && r.role === "student"
          && (r.email.toLowerCase() === key.toLowerCase() || linkCodeOf(r.id) === keyUpper),
      );
      if (row) target = { userId: row.id, email: row.email, name: row.full_name };
    }
    if (!target) return { ok: false, error: "student_not_found", student: null };
    const store = loadAdminStore();
    const mine = store.links[session.userId] ?? [];
    if (!mine.includes(target.userId)) {
      store.links[session.userId] = [...mine, target.userId];
      saveAdminStore(store);
    }
    const row = (await fetchAllProfiles(session)).find((r) => r.id === target!.userId);
    const student = row
      ? publicUserFromRow(row)
      : publicUserFromRow(blankProfileRow({
          id: target.userId, email: target.email, full_name: target.name,
          role: "student", stage: null, grade: null, created_at: new Date().toISOString(),
        }));
    return { ok: true, error: null, student };
  },
  getLinkedStudents: async () => {
    const session = await currentSession();
    if (!session) return { students: [] };
    const profile = await fetchProfile(session);
    if (!profile || profile.role === "student") return { students: [] };
    const linkedIds = loadAdminStore().links[session.userId] ?? [];
    if (linkedIds.length === 0) return { students: [] };
    const [profiles, totals] = await Promise.all([fetchAllProfiles(session), fetchAccountTotals(session)]);
    const out = [];
    for (const studentId of linkedIds) {
      const row = profiles.find((r) => r.id === studentId);
      const local = loadAttempts(studentId);
      let stats;
      let lastAttemptAt: string | null = null;
      if (local.length > 0) {
        stats = statsOf(local);
        lastAttemptAt = local[local.length - 1]?.createdAt ?? null;
      } else {
        const t = totals.get(studentId);
        stats = {
          exams: t?.exams ?? 0,
          questionsAnswered: t?.questionsAnswered ?? 0,
          correctTotal: t?.correctAnswers ?? 0,
          avgPct: t && t.questionsAnswered > 0 ? Math.round((t.correctAnswers / t.questionsAnswered) * 1000) / 10 : 0,
          bestPct: 0,
        };
      }
      out.push({
        user: row ? publicUserFromRow(row) : publicUserFromRow(blankProfileRow({
          id: studentId, email: "", full_name: "", role: "student", stage: null, grade: null,
          created_at: new Date().toISOString(),
        })),
        stats,
        lastAttemptAt,
      });
    }
    return { students: out };
  },
  getStudentProgress: async (args: Args) => {
    const empty = { student: null, attempts: [], stats: statsOf([]) };
    const session = await currentSession();
    if (!session) return empty;
    const profile = await fetchProfile(session);
    if (!profile || profile.role === "student") return empty;
    const linkedIds = loadAdminStore().links[session.userId] ?? [];
    const profiles = await fetchAllProfiles(session);
    const row = profiles.find((r) => numericIdOf(r.id) === num(args.studentId));
    if (!row || !linkedIds.includes(row.id)) return empty;
    const local = loadAttempts(row.id);
    const limit = Math.min(100, Math.max(1, num(args.limit) || 30));
    // Local rows MERGE with the shared record (never shadow it):
    // exams sat on the student's own device show here even when
    // this device also holds local rows for the account.
    const attemptRows = await fetchAllRows(session, "attempts", "user_id,subject,score,total,created_at", 5000, `user_id=eq.${row.id}`);
    const merged = mergeRemoteAttempts(local, attemptRows, row.id);
    const mine = attemptRows.filter((r) => r.user_id === row.id);
    const remoteTotals = {
      exams: mine.length,
      questionsAnswered: mine.reduce((s, r) => s + num(r.total), 0),
      correctAnswers: mine.reduce((s, r) => s + num(r.score), 0),
    };
    return {
      student: publicUserFromRow(row),
      attempts: merged.slice(0, limit).map(attemptSummary),
      stats: mergedAttemptStats(merged, remoteTotals),
    };
  },

  // ----- official announcements & contests -----
  getAnnouncements: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, items: [] };
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, items: [] };
    const store = loadAdminStore();
    materializeScheduled(store);
    saveAdminStore(store);
    const visible = profile.role === "student"
      ? store.announcements.filter((a) => a.targetGrade === null || a.targetGrade === profile.grade)
      : store.announcements;
    return {
      ok: true,
      items: [...visible].sort((a, b) => b.id - a.id).map((a) => ({
        id: a.id,
        kind: a.kind,
        title: a.title,
        body: a.body,
        prize: a.prize,
        targetGrade: a.targetGrade,
        endsAt: a.endsAt,
        entriesCount: (store.announcementEntries[String(a.id)] ?? []).length,
        entered: (store.announcementEntries[String(a.id)] ?? []).includes(session.userId),
        createdAt: a.createdAt,
      })),
    };
  },
  joinOfficialContest: async (args: Args) => {
    const fail = (error: string) => ({ ok: false, error, entered: false, entriesCount: 0 });
    const session = await currentSession();
    if (!session) return fail("unauthorized");
    const profile = await fetchProfile(session);
    if (!profile) return fail("unauthorized");
    if (profile.role !== "student") return fail("students_only");
    const store = loadAdminStore();
    const ann = store.announcements.find((a) => a.id === num(args.announcementId));
    if (!ann) return fail("not_found");
    if (ann.kind !== "contest") return fail("not_contest");
    if (ann.targetGrade !== null && ann.targetGrade !== profile.grade) return fail("wrong_grade");
    if (ann.endsAt && ann.endsAt < Date.now()) return fail("contest_ended");
    const key = String(ann.id);
    const entries = store.announcementEntries[key] ?? [];
    if (!entries.includes(session.userId)) {
      store.announcementEntries[key] = [...entries, session.userId];
      saveAdminStore(store);
    }
    return { ok: true, error: null, entered: true, entriesCount: (store.announcementEntries[key] ?? []).length };
  },
});

// ---------- admin panel (لوحة المدير) ----------
//
// Mirrors the hosted edition's admin actions. Account data comes
// from the shared Supabase tables (profiles / attempts / game_results
// / usage_minutes), so the panel sees every account, and role changes
// + points adjustments are written back to those same tables — they
// take effect for the student on every device. State that has no
// Supabase table (bans, level/rank overrides for accounts never seen
// on this device, announcements, contest entries, curriculum facts)
// lives in the device admin store / facts override and is enforced
// and shown on this device; overrides for accounts that sign in here
// are ALSO written into their own extras so their screens honour
// them. The owner account is bootstrapped to admin in fetchProfile,
// exactly like the server.

Object.assign(handlers, {
  adminOverview: async () => {
    const empty = {
      totals: { users: 0, students: 0, parents: 0, teachers: 0, admins: 0, banned: 0, attempts: 0, questionsAnswered: 0, gameResults: 0, gamePoints: 0, usageMinutes: 0, cheatAttempts: 0 },
      recentUsers: [] as { id: number; name: string; identifier: string; role: string; createdAt: string }[],
      recentAttempts: [] as Record<string, unknown>[],
    };
    const admin = await requireAdminSession();
    if (!admin) return empty;
    const [profiles, totals, attemptRows] = await Promise.all([
      fetchAllProfiles(admin.session),
      fetchAccountTotals(admin.session),
      fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at"),
    ]);
    const store = loadAdminStore();
    const agg = [...totals.values()].reduce(
      (s, t) => ({
        attempts: s.attempts + t.exams,
        questionsAnswered: s.questionsAnswered + t.questionsAnswered,
        gameResults: s.gameResults + t.gamesPlayed,
        gamePoints: s.gamePoints + t.gamePoints,
        usageMinutes: s.usageMinutes + t.usageMinutes,
      }),
      { attempts: 0, questionsAnswered: 0, gameResults: 0, gamePoints: 0, usageMinutes: 0 },
    );
    const byRole = (r: string) => profiles.filter((p) => p.role === r).length;
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name]));
    const recentAttempts = [...attemptRows]
      .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))
      .slice(0, 10)
      .map((r, i) => {
        const total = num(r.total);
        const correct = num(r.score);
        return {
          id: i + 1,
          bankId: "",
          stage: "",
          grade: "",
          subject: String(r.subject ?? ""),
          topic: null,
          mode: "exam",
          total,
          correct,
          scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
          durationSec: 0,
          timeLimitSec: null,
          createdAt: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
          hasDetail: false,
          userName: typeof r.user_id === "string" ? (nameOf.get(r.user_id) ?? null) : null,
        };
      });
    return {
      totals: {
        users: profiles.length,
        students: byRole("student"),
        parents: byRole("parent"),
        teachers: byRole("teacher"),
        admins: byRole("admin"),
        banned: Object.keys(store.bans).length,
        attempts: agg.attempts,
        questionsAnswered: agg.questionsAnswered,
        gameResults: agg.gameResults,
        gamePoints: agg.gamePoints,
        usageMinutes: agg.usageMinutes,
        cheatAttempts: Object.values(store.cheat).reduce((s, evs) => s + evs.length, 0),
      },
      recentUsers: [...profiles]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 10)
        .map((p) => ({ id: numericIdOf(p.id), name: p.full_name, identifier: p.email, role: p.role, createdAt: p.created_at })),
      recentAttempts,
    };
  },


  // ----- admin-plus (10 new admin features, static edition) -----
  adminInsights: async () => {
    const empty = {
      isAdmin: false, feed: [] as { kind: string; text: string; at: number }[],
      growth: [] as { day: string; users: number; attempts: number }[],
      topStudents: [] as { name: string; grade: string | null; points: number; exams: number; accuracy: number }[],
      subjects: [] as { subject: string; attempts: number; accuracy: number }[],
      weakQuestions: [] as { q: string; subject: string; seen: number; wrong: number }[],
      health: { users: 0, attempts: 0, gameResults: 0, announcements: 0, facts: 0, contests: 0, cheatAttempts: 0 },
      audit: [] as AdminAuditEntry[],
      scheduled: [] as { id: number; kind: string; title: string; publishAt: number; targetGrade: string | null }[],
      control: { maintenanceOn: false, maintenanceText: "", featured: [] as string[] },
    };
    const admin = await requireAdminSession();
    if (!admin) return empty;
    const store = loadAdminStore();
    materializeScheduled(store);
    saveAdminStore(store);
    const [profiles, totals, attemptRows, gameRows] = await Promise.all([
      fetchAllProfiles(admin.session),
      fetchAccountTotals(admin.session),
      fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at"),
      fetchAllRows(admin.session, "game_results", "user_id,game,points,created_at"),
    ]);
    const nameOf = new Map(profiles.map((pr) => [pr.id, pr.full_name]));
    const atOf = (v: unknown) => (typeof v === "string" ? Date.parse(v) || 0 : 0);
    const feed = [
      ...[...profiles].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8)
        .map((pr) => ({ kind: "user", text: pr.full_name, at: atOf(pr.created_at) })),
      ...[...attemptRows].sort((a, b) => atOf(b.created_at) - atOf(a.created_at)).slice(0, 12)
        .map((r) => ({ kind: "attempt", text: `${nameOf.get(String(r.user_id)) ?? ""} · ${String(r.subject ?? "")} · ${num(r.score)}/${num(r.total)}`, at: atOf(r.created_at) })),
      ...[...gameRows].sort((a, b) => atOf(b.created_at) - atOf(a.created_at)).slice(0, 8)
        .map((r) => ({ kind: "game", text: `${nameOf.get(String(r.user_id)) ?? ""} · ${String(r.game ?? "")} · ${num(r.points)}`, at: atOf(r.created_at) })),
    ].sort((a, b) => b.at - a.at).slice(0, 20);
    const growth: { day: string; users: number; attempts: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      growth.push({
        day,
        users: profiles.filter((pr) => pr.created_at.slice(0, 10) === day).length,
        attempts: attemptRows.filter((r) => String(r.created_at ?? "").slice(0, 10) === day).length,
      });
    }
    const topStudents = profiles.filter((pr) => pr.role === "student").map((pr) => {
      const t = totals.get(pr.id);
      return {
        name: pr.full_name, grade: pr.grade, points: t?.gamePoints ?? 0, exams: t?.exams ?? 0,
        accuracy: t && t.questionsAnswered > 0 ? Math.round((t.correctAnswers / t.questionsAnswered) * 1000) / 10 : 0,
      };
    }).sort((a, b) => b.points - a.points).slice(0, 10);
    const subjMap = new Map<string, { attempts: number; correct: number; total: number }>();
    for (const r of attemptRows) {
      const key = String(r.subject ?? "");
      const cur = subjMap.get(key) ?? { attempts: 0, correct: 0, total: 0 };
      cur.attempts += 1; cur.correct += num(r.score); cur.total += num(r.total);
      subjMap.set(key, cur);
    }
    const subjects = [...subjMap.entries()]
      .map(([subject, v]) => ({ subject, attempts: v.attempts, accuracy: v.total > 0 ? Math.round((v.correct / v.total) * 1000) / 10 : 0 }))
      .sort((a, b) => b.attempts - a.attempts).slice(0, 12);
    return {
      isAdmin: true, feed, growth, topStudents, subjects,
      // Attempt question detail is not mirrored to Supabase, so the
      // weak-question list is honestly empty here; weak subjects above
      // carry the same signal at subject level.
      weakQuestions: [],
      health: {
        users: profiles.length, attempts: attemptRows.length, gameResults: gameRows.length,
        announcements: store.announcements.length, facts: getEffectiveFacts().length,
        contests: store.announcements.filter((a) => a.kind === "contest").length,
        cheatAttempts: Object.values(store.cheat).reduce((sum, evs) => sum + evs.length, 0),
      },
      audit: (store.audit ?? []).slice(0, 30),
      scheduled: (store.scheduled ?? []).map((a) => ({ id: a.id, kind: a.kind, title: a.title, publishAt: a.publishAt, targetGrade: a.targetGrade })),
      control: store.control ?? empty.control,
    };
  },

  adminBulkPoints: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", affected: 0 };
    const amount = Math.trunc(num(args.amount));
    if (amount === 0) return { ok: false, error: "invalid_amount", affected: 0 };
    const role = typeof args.role === "string" ? args.role : null;
    const grade = typeof args.grade === "string" ? args.grade : null;
    const profiles = await fetchAllProfiles(admin.session);
    const store = loadAdminStore();
    const targets = profiles.filter((pr) =>
      !store.bans[pr.id] && (role === null || pr.role === role) && (grade === null || pr.grade === grade));
    let affected = 0;
    for (const target of targets) {
      try {
        const res = await sbFetch("/rest/v1/game_results", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: target.id, game: "admin", points: amount }),
        }, admin.session.accessToken);
        if (res.status >= 200 && res.status < 300) affected += 1;
      } catch { /* counted below */ }
      remoteTotalsCache.delete(target.id);
    }
    logAdminAudit(store, admin.profile.name, "bulk_points", `${amount} × ${affected}/${targets.length} (${role ?? "all"}/${grade ?? "all"})`);
    saveAdminStore(store);
    return { ok: affected > 0 || targets.length === 0, error: affected > 0 || targets.length === 0 ? null : "points_write_failed", affected };
  },

  adminExportUsers: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, users: [] };
    const role = typeof args.role === "string" ? args.role : null;
    const grade = typeof args.grade === "string" ? args.grade : null;
    const [profiles, totals] = await Promise.all([
      fetchAllProfiles(admin.session), fetchAccountTotals(admin.session),
    ]);
    const store = loadAdminStore();
    const users = profiles
      .filter((pr) => (role === null || pr.role === role) && (grade === null || pr.grade === grade))
      .slice(0, 1000)
      .map((pr) => {
        const t = totals.get(pr.id);
        return {
          name: pr.full_name, identifier: pr.email, role: pr.role, stage: pr.stage, grade: pr.grade,
          exams: t?.exams ?? 0,
          accuracy: t && t.questionsAnswered > 0 ? Math.round((t.correctAnswers / t.questionsAnswered) * 1000) / 10 : 0,
          points: t?.gamePoints ?? 0, usageMinutes: t?.usageMinutes ?? 0,
          joinedAt: pr.created_at, banned: Boolean(store.bans[pr.id]),
        };
      });
    logAdminAudit(store, admin.profile.name, "export_users", `${users.length} (${role ?? "all"}/${grade ?? "all"})`);
    saveAdminStore(store);
    return { ok: true, users };
  },

  adminSetPlatformControl: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized" };
    const store = loadAdminStore();
    store.control = {
      maintenanceOn: args.maintenanceOn === true,
      maintenanceText: str(args.maintenanceText).trim().slice(0, 300),
      featured: Array.isArray(args.featured) ? args.featured.filter((x): x is string => typeof x === "string").slice(0, 12) : [],
    };
    logAdminAudit(store, admin.profile.name, "platform_control", `maintenance=${store.control.maintenanceOn ? "on" : "off"} featured=${store.control.featured.length}`);
    saveAdminStore(store);
    return { ok: true, error: null };
  },

  getPlatformBanner: async () => {
    const store = loadAdminStore();
    return store.control ?? { maintenanceOn: false, maintenanceText: "", featured: [] };
  },

  adminScheduleAnnouncement: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", id: null };
    const title = str(args.title).trim();
    const body = str(args.body).trim();
    if (!title || !body) return { ok: false, error: "invalid", id: null };
    const store = loadAdminStore();
    const id = Date.now();
    store.scheduled = [...(store.scheduled ?? []), {
      id, kind: args.kind === "contest" ? "contest" as const : "announcement" as const,
      title, body, prize: typeof args.prize === "string" ? args.prize : null,
      targetGrade: typeof args.targetGrade === "string" ? args.targetGrade : null,
      publishAt: num(args.publishAt),
    }].slice(-50);
    logAdminAudit(store, admin.profile.name, "schedule_announcement", title);
    saveAdminStore(store);
    return { ok: true, error: null, id };
  },

  adminCancelScheduled: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized" };
    const store = loadAdminStore();
    store.scheduled = (store.scheduled ?? []).filter((a) => a.id !== num(args.id));
    logAdminAudit(store, admin.profile.name, "cancel_scheduled", String(num(args.id)));
    saveAdminStore(store);
    return { ok: true, error: null };
  },

  // ----- admin command center (10 more admin powers, static edition) -----
  // Accounts/attempts/points read and write the shared Supabase tables;
  // groups/tournament/A-B/backups live in the device admin store (the
  // four Supabase tables have no room for them), like bans/announcements.
  // Attempt grade/duration are not mirrored to Supabase: grade comes from
  // the student's profile, and fast-perfect detection is honestly 0 here.
  adminCommandCenter: async () => {
    const empty = {
      isAdmin: false, insights: [] as OpsRow[], atRisk: [] as OpsRow[], cheating: [] as OpsRow[],
      tournament: null as OpsRow | null, tournamentBoard: [] as OpsRow[], economy: {} as OpsRow,
      matrix: [] as OpsRow[], abTest: null as OpsRow | null, groups: [] as OpsRow[],
      students: [] as OpsRow[], backups: [] as OpsRow[], health: {} as OpsRow,
    };
    const admin = await requireAdminSession();
    if (!admin) return empty;
    const store = loadAdminStore();
    const [profiles, attemptRows, gameRows] = await Promise.all([
      fetchAllProfiles(admin.session),
      fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at"),
      fetchAllRows(admin.session, "game_results", "user_id,game,points,created_at"),
    ]);
    const now = Date.now(); const day = 86400000;
    const atOf = (v: unknown) => (typeof v === "string" ? Date.parse(v) || 0 : 0);
    const profileOf = new Map(profiles.map((pr) => [pr.id, pr]));
    const pointsOf = new Map<string, number>();
    const issuedBy = new Map<string, number>();
    for (const g of gameRows) {
      const uid = String(g.user_id ?? "");
      if (uid) pointsOf.set(uid, (pointsOf.get(uid) ?? 0) + num(g.points));
      issuedBy.set(String(g.game ?? ""), (issuedBy.get(String(g.game ?? "")) ?? 0) + num(g.points));
    }
    const perUser = new Map<string, { exams: number; correct: number; total: number; lastAt: number }>();
    const matrixMap = new Map<string, { grade: string; subject: string; attempts: number; correct: number; total: number }>();
    const subjMap = new Map<string, { attempts: number; correct: number; total: number }>();
    for (const a of attemptRows) {
      const uid = String(a.user_id ?? "");
      if (uid) {
        const cur = perUser.get(uid) ?? { exams: 0, correct: 0, total: 0, lastAt: 0 };
        cur.exams += 1; cur.correct += num(a.score); cur.total += num(a.total);
        cur.lastAt = Math.max(cur.lastAt, atOf(a.created_at));
        perUser.set(uid, cur);
      }
      const grade = profileOf.get(uid)?.grade ?? "";
      const subject = String(a.subject ?? "");
      const mk = `${grade}|${subject}`;
      const m = matrixMap.get(mk) ?? { grade, subject, attempts: 0, correct: 0, total: 0 };
      m.attempts += 1; m.correct += num(a.score); m.total += num(a.total);
      matrixMap.set(mk, m);
      const s = subjMap.get(subject) ?? { attempts: 0, correct: 0, total: 0 };
      s.attempts += 1; s.correct += num(a.score); s.total += num(a.total);
      subjMap.set(subject, s);
    }
    const studs = profiles.filter((pr) => pr.role === "student" && !store.bans[pr.id]);
    const atRisk: OpsRow[] = studs.map((pr) => {
      const p = perUser.get(pr.id);
      const joined = atOf(pr.created_at);
      const idleDays = p?.lastAt ? Math.floor((now - p.lastAt) / day) : Math.floor((now - joined) / day);
      const accuracy = p && p.total > 0 ? Math.round((p.correct / p.total) * 1000) / 10 : 0;
      const neverStarted = !p && now - joined > 3 * day;
      const inactive = Boolean(p) && idleDays >= 7;
      const struggling = Boolean(p) && (p?.exams ?? 0) >= 3 && accuracy < 50;
      const risk = (neverStarted ? 40 : 0) + (inactive ? Math.min(40, idleDays) : 0) + (struggling ? 30 : 0);
      return {
        id: numericIdOf(pr.id), name: pr.full_name, grade: pr.grade, exams: p?.exams ?? 0,
        accuracy, idleDays, points: pointsOf.get(pr.id) ?? 0, risk,
        reason: neverStarted ? "never" : inactive && struggling ? "both" : inactive ? "inactive" : struggling ? "struggling" : "",
      } satisfies OpsRow;
    }).filter((r) => Number(r.risk) > 0).sort((a, b) => Number(b.risk) - Number(a.risk)).slice(0, 30);
    const cheating: OpsRow[] = Object.entries(store.cheat)
      .filter(([, evs]) => evs.length > 0)
      .map(([uid, evs]) => ({
        id: numericIdOf(uid), name: profileOf.get(uid)?.full_name ?? "",
        grade: profileOf.get(uid)?.grade ?? null,
        cheatEvents: evs.length, fastPerfect: 0, score: evs.length * 2,
      } satisfies OpsRow))
      .sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 20);
    const last7 = attemptRows.filter((a) => now - atOf(a.created_at) < 7 * day).length;
    const prev7 = attemptRows.filter((a) => { const t = now - atOf(a.created_at); return t >= 7 * day && t < 14 * day; }).length;
    const weakSubj = [...subjMap.entries()].filter(([, v]) => v.attempts >= 3)
      .sort((a, b) => a[1].correct / Math.max(1, a[1].total) - b[1].correct / Math.max(1, b[1].total))[0];
    const topSubj = [...subjMap.entries()].sort((a, b) => b[1].attempts - a[1].attempts)[0];
    const inactiveCount = studs.filter((pr) => {
      const p = perUser.get(pr.id);
      return !p || now - p.lastAt > 7 * day;
    }).length;
    const insights: OpsRow[] = [
      { code: "growth", value: last7, value2: prev7, subject: null },
      ...(weakSubj ? [{ code: "weak_subject", value: Math.round((weakSubj[1].correct / Math.max(1, weakSubj[1].total)) * 1000) / 10, value2: weakSubj[1].attempts, subject: weakSubj[0] } satisfies OpsRow] : []),
      ...(topSubj ? [{ code: "top_subject", value: topSubj[1].attempts, value2: 0, subject: topSubj[0] } satisfies OpsRow] : []),
      { code: "inactive", value: inactiveCount, value2: studs.length, subject: null },
      { code: "at_risk", value: atRisk.length, value2: 0, subject: null },
      { code: "cheating", value: cheating.length, value2: Object.values(store.cheat).reduce((s, e) => s + e.length, 0), subject: null },
    ];
    const pts = studs.map((pr) => pointsOf.get(pr.id) ?? 0).sort((a, b) => a - b);
    const pct = (q: number) => (pts.length ? pts[Math.min(pts.length - 1, Math.floor(q * pts.length))] ?? 0 : 0);
    const topSource = [...issuedBy.entries()].sort((a, b) => b[1] - a[1])[0];
    const economy: OpsRow = {
      students: studs.length, totalIssued: gameRows.reduce((s, g) => s + num(g.points), 0),
      median: pct(0.5), p90: pct(0.9), max: pts.length ? pts[pts.length - 1] ?? 0 : 0,
      belowMedian: pts.filter((p) => p < pct(0.5)).length,
      topSource: topSource?.[0] ?? "", topSourcePoints: topSource?.[1] ?? 0,
      floorGrant: store.economy?.floorGrant ?? 0, updatedAt: store.economy?.updatedAt ?? 0,
    };
    const tournament = store.tournament ?? null;
    const boardMap = new Map<string, { correct: number; exams: number }>();
    if (tournament) {
      for (const a of attemptRows) {
        const uid = String(a.user_id ?? "");
        const t = atOf(a.created_at);
        if (!uid || t < tournament.startsAt || t > tournament.endsAt) continue;
        if (tournament.grade && profileOf.get(uid)?.grade !== tournament.grade) continue;
        if (tournament.subject && String(a.subject ?? "") !== tournament.subject) continue;
        const cur = boardMap.get(uid) ?? { correct: 0, exams: 0 };
        cur.correct += num(a.score); cur.exams += 1;
        boardMap.set(uid, cur);
      }
    }
    const tournamentBoard: OpsRow[] = [...boardMap.entries()]
      .map(([uid, v]) => ({
        id: numericIdOf(uid), name: profileOf.get(uid)?.full_name ?? "",
        grade: profileOf.get(uid)?.grade ?? null, correct: v.correct, exams: v.exams,
      } satisfies OpsRow))
      .sort((a, b) => Number(b.correct) - Number(a.correct)).slice(0, 10);
    const nameByNumeric = new Map(profiles.map((pr) => [numericIdOf(pr.id), pr]));
    const groups: OpsRow[] = (store.groups ?? []).map((g) => ({
      id: g.id, name: g.name, school: g.school, grade: g.grade,
      members: g.members.length, memberIds: g.members.join(","),
      memberNames: g.members.map((id) => nameByNumeric.get(id)?.full_name ?? "").filter(Boolean).join("، "),
      points: g.members.reduce((s, id) => s + (pointsOf.get(nameByNumeric.get(id)?.id ?? "") ?? 0), 0),
    } satisfies OpsRow));
    let authOk = false; let healthError: string | null = "supabase_unreachable";
    try {
      const res = await sbFetch("/auth/v1/health", { method: "GET" }, admin.session.accessToken);
      authOk = res.status >= 200 && res.status < 300;
      if (authOk) healthError = null;
    } catch { /* unreachable stays */ }
    const lastActivityAt = Math.max(
      ...attemptRows.map((a) => atOf(a.created_at)),
      ...gameRows.map((g) => atOf(g.created_at)),
      ...profiles.map((pr) => atOf(pr.created_at)), 0,
    );
    return {
      isAdmin: true, insights, atRisk, cheating,
      tournament: tournament ? { ...tournament } satisfies OpsRow : null,
      tournamentBoard, economy,
      matrix: [...matrixMap.values()].map((m) => ({
        grade: m.grade, subject: m.subject, attempts: m.attempts,
        accuracy: m.total > 0 ? Math.round((m.correct / m.total) * 1000) / 10 : 0,
      } satisfies OpsRow)),
      abTest: store.abTest ? { ...store.abTest } satisfies OpsRow : null,
      groups,
      students: studs.slice(0, 300).map((pr) => ({ id: numericIdOf(pr.id), name: pr.full_name, grade: pr.grade } satisfies OpsRow)),
      backups: (store.backups ?? []).map((b) => ({ id: b.id, at: b.at, label: b.label, snapshot: b.snapshot } satisfies OpsRow)),
      health: {
        edition: "static", supabaseUrl: SUPABASE_URL, authOk, tablesOk: profiles.length > 0,
        error: healthError, users: profiles.length, attempts: attemptRows.length,
        gameResults: gameRows.length,
        cheatEvents: Object.values(store.cheat).reduce((s, e) => s + e.length, 0),
        lastActivityAt, checkedAt: now, lastBackupAt: store.backups?.[0]?.at ?? 0,
      } satisfies OpsRow,
    };
  },

  adminOpsAction: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", affected: 0 };
    const op = typeof args.op === "string" ? args.op : "";
    const p = parseOpsPayload(args.payload);
    const store = loadAdminStore();
    const profiles = await fetchAllProfiles(admin.session);
    const byNumeric = new Map(profiles.map((pr) => [numericIdOf(pr.id), pr]));
    const grant = async (numericId: number, amount: number): Promise<boolean> => {
      const target = byNumeric.get(numericId);
      if (!target || store.bans[target.id] || amount === 0) return false;
      try {
        const res = await sbFetch("/rest/v1/game_results", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: target.id, game: "admin", points: amount }),
        }, admin.session.accessToken);
        remoteTotalsCache.delete(target.id);
        return res.status >= 200 && res.status < 300;
      } catch { return false; }
    };
    let affected = 0;
    if (op === "tournament_start") {
      const title = opsStr(p.title, 120);
      if (!title) return { ok: false, error: "invalid_title", affected: 0 };
      const hours = Math.min(720, Math.max(1, num(p.hours) || 48));
      store.tournament = {
        id: Date.now(), title, grade: opsStr(p.grade, 20) || null,
        subject: opsStr(p.subject, 30) || null,
        prize: Math.min(100000, Math.max(0, Math.trunc(num(p.prize)))),
        startsAt: Date.now(), endsAt: Date.now() + hours * 3600000,
        active: true, awarded: false,
      };
      affected = 1;
    } else if (op === "tournament_end") {
      if (store.tournament) {
        store.tournament.active = false;
        store.tournament.endsAt = Math.min(store.tournament.endsAt, Date.now());
        affected = 1;
      }
    } else if (op === "tournament_award") {
      const t = store.tournament;
      if (!t || t.awarded || t.prize <= 0) return { ok: false, error: "nothing_to_award", affected: 0 };
      const attemptRows = await fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at");
      const board = new Map<string, number>();
      for (const a of attemptRows) {
        const uid = String(a.user_id ?? "");
        const at = typeof a.created_at === "string" ? Date.parse(a.created_at) || 0 : 0;
        if (!uid || at < t.startsAt || at > t.endsAt) continue;
        if (t.grade && byNumeric.get(numericIdOf(uid))?.grade !== t.grade) continue;
        if (t.subject && String(a.subject ?? "") !== t.subject) continue;
        board.set(uid, (board.get(uid) ?? 0) + num(a.score));
      }
      const top = [...board.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const shares = [1, 0.5, 0.25];
      for (let i = 0; i < top.length; i++) {
        const entry = top[i];
        if (entry && await grant(numericIdOf(entry[0]), Math.round(t.prize * (shares[i] ?? 0)))) affected += 1;
      }
      t.awarded = true; t.active = false;
    } else if (op === "economy_rebalance") {
      const amount = Math.min(10000, Math.max(1, Math.trunc(num(p.amount) || 50)));
      const totals = await fetchAccountTotals(admin.session);
      const studs = profiles.filter((pr) => pr.role === "student" && !store.bans[pr.id]);
      const pts = studs.map((pr) => totals.get(pr.id)?.gamePoints ?? 0).sort((a, b) => a - b);
      const median = pts.length ? pts[Math.floor(pts.length / 2)] ?? 0 : 0;
      for (const pr of studs) {
        if ((totals.get(pr.id)?.gamePoints ?? 0) < median && await grant(numericIdOf(pr.id), amount)) affected += 1;
      }
      store.economy = { floorGrant: amount, updatedAt: Date.now() };
    } else if (op === "atrisk_grant") {
      const amount = Math.min(10000, Math.max(1, Math.trunc(num(p.amount) || 30)));
      for (const id of opsIds(p.ids)) if (await grant(id, amount)) affected += 1;
    } else if (op === "ab_create") {
      const titleA = opsStr(p.titleA, 160); const titleB = opsStr(p.titleB, 160);
      if (!titleA || !titleB) return { ok: false, error: "invalid_titles", affected: 0 };
      store.abTest = {
        id: Date.now(), titleA, titleB, bodyA: opsStr(p.bodyA, 500), bodyB: opsStr(p.bodyB, 500),
        active: true, viewsA: 0, viewsB: 0, clicksA: 0, clicksB: 0, createdAt: Date.now(),
      };
      affected = 1;
    } else if (op === "ab_end") {
      if (store.abTest) { store.abTest.active = false; affected = 1; }
    } else if (op.startsWith("group_")) {
      store.groups = store.groups ?? [];
      if (op === "group_create") {
        const name = opsStr(p.name, 80);
        if (!name) return { ok: false, error: "invalid_name", affected: 0 };
        store.groups.push({
          id: Date.now(), name, school: opsStr(p.school, 80),
          grade: opsStr(p.grade, 20) || null, members: opsIds(p.members),
        });
        affected = 1;
      } else {
        const g = store.groups.find((x) => x.id === Math.trunc(num(p.groupId)));
        if (!g && op !== "group_delete") return { ok: false, error: "group_not_found", affected: 0 };
        if (op === "group_add" && g) {
          g.members = [...new Set([...g.members, ...opsIds(p.members)])].slice(0, 500);
          affected = g.members.length;
        } else if (op === "group_remove" && g) {
          const drop = new Set(opsIds(p.members));
          g.members = g.members.filter((id) => !drop.has(id));
          affected = g.members.length;
        } else if (op === "group_delete") {
          const before = store.groups.length;
          store.groups = store.groups.filter((x) => x.id !== Math.trunc(num(p.groupId)));
          affected = before - store.groups.length;
        } else if (op === "group_grant" && g) {
          const amount = Math.min(10000, Math.max(1, Math.trunc(num(p.amount) || 20)));
          for (const id of g.members) if (await grant(id, amount)) affected += 1;
        }
      }
      store.groups = store.groups.slice(-100);
    } else if (op === "backup_create") {
      store.backups = [{
        id: Date.now(), at: Date.now(), label: opsStr(p.label, 80) || "backup",
        snapshot: JSON.stringify({
          control: store.control, scheduled: store.scheduled ?? [], groups: store.groups ?? [],
          tournament: store.tournament ?? null, abTest: store.abTest ?? null,
          economy: store.economy ?? { floorGrant: 0, updatedAt: 0 },
        }),
      }, ...(store.backups ?? [])].slice(0, 5);
      affected = 1;
    } else if (op === "backup_restore") {
      const snap = (store.backups ?? []).find((b) => b.id === Math.trunc(num(p.backupId)));
      if (!snap) return { ok: false, error: "backup_not_found", affected: 0 };
      const data = parseOpsPayload(snap.snapshot);
      store.control = (data.control as AdminControlState | undefined) ?? store.control;
      store.scheduled = Array.isArray(data.scheduled) ? (data.scheduled as ScheduledAnnouncement[]) : [];
      store.groups = Array.isArray(data.groups) ? (data.groups as AdminGroup[]) : [];
      store.tournament = (data.tournament as AdminTournament | null | undefined) ?? null;
      store.abTest = (data.abTest as AdminAbTest | null | undefined) ?? null;
      store.economy = (data.economy as AdminEconomy | undefined) ?? { floorGrant: 0, updatedAt: 0 };
      affected = 1;
    } else if (op === "backup_delete") {
      const before = (store.backups ?? []).length;
      store.backups = (store.backups ?? []).filter((b) => b.id !== Math.trunc(num(p.backupId)));
      affected = before - store.backups.length;
    } else {
      return { ok: false, error: "unknown_op", affected: 0 };
    }
    logAdminAudit(store, admin.profile.name, op, `affected=${affected}`);
    saveAdminStore(store);
    return { ok: true, error: null, affected };
  },

  getAbVariant: async (args: Args) => {
    const store = loadAdminStore();
    const ab = store.abTest;
    if (!ab || !ab.active) return { active: false, variant: "", title: "", body: "" };
    const userKey = typeof args.userKey === "string" ? args.userKey : "guest";
    let hash = 0;
    for (const c of `${ab.id}:${userKey}`) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    const variant = hash % 2 === 0 ? "A" : "B";
    if (variant === "A") ab.viewsA += 1; else ab.viewsB += 1;
    saveAdminStore(store);
    return {
      active: true, variant,
      title: variant === "A" ? ab.titleA : ab.titleB,
      body: variant === "A" ? ab.bodyA : ab.bodyB,
    };
  },

  recordAbClick: async (args: Args) => {
    const store = loadAdminStore();
    const ab = store.abTest;
    if (!ab || !ab.active) return { ok: false };
    if (args.variant === "A") ab.clicksA += 1; else ab.clicksB += 1;
    saveAdminStore(store);
    return { ok: true };
  },

  adminPublishReadiness: async () => {
    const empty = {
      isAdmin: false,
      supabaseUrl: SUPABASE_URL,
      supabaseAuthOk: false,
      supabaseTablesOk: false,
      supabaseError: null as string | null,
      accounts: 0,
      attempts: 0,
      pagesConfigReady: false,
      rlsScriptReady: false,
      publishingGuideReady: false,
      anonKeyOnly: false,
      gitRepoReady: false,
      gitBranch: null as string | null,
      gitRemote: null as string | null,
      gitHasCommit: false,
    };
    const admin = await requireAdminSession();
    if (!admin) return empty;
    // Live probes, never assumed — the same discipline as the server:
    // Auth answers for the session, the data tables answer a read.
    let authOk = false;
    let tablesOk = false;
    let error: string | null = "supabase_unreachable";
    try {
      const me = await sbFetch("/auth/v1/user", { method: "GET" }, admin.session.accessToken);
      authOk = me.status >= 200 && me.status < 300;
      if (authOk) error = null;
    } catch { /* keep unreachable */ }
    let accounts = 0;
    let attempts = 0;
    try {
      const profiles = await fetchAllProfiles(admin.session);
      accounts = profiles.length;
      const attemptRows = await fetchAllRows(admin.session, "attempts", "user_id", 5000);
      attempts = attemptRows.length;
      tablesOk = true;
    } catch { /* tables stay not-ok */ }
    return {
      ...empty,
      isAdmin: true,
      supabaseAuthOk: authOk,
      supabaseTablesOk: tablesOk,
      supabaseError: error,
      accounts,
      attempts,
      // This build IS the Pages edition, and the launch kit ships
      // inside it — those three checks are true by construction here.
      pagesConfigReady: true,
      rlsScriptReady: PUBLISH_RLS_SQL.length > 0,
      publishingGuideReady: PUBLISH_GUIDE_MD.length > 0,
      // Only the public anon key exists in this bundle (the panel's
      // own scan in the hosted edition checks the same invariant).
      anonKeyOnly: !SUPABASE_ANON_KEY.includes("service_role"),
      // Git state cannot be read from a browser; the panel lists the
      // repo steps as owner steps, so these stay honestly unverified.
      gitRepoReady: false,
      gitBranch: null,
      gitRemote: null,
      gitHasCommit: false,
    };
  },

  adminListUsers: async () => {
    const admin = await requireAdminSession();
    if (!admin) return { users: [] };
    const [profiles, totals] = await Promise.all([
      fetchAllProfiles(admin.session),
      fetchAccountTotals(admin.session),
    ]);
    const store = loadAdminStore();
    const users = [...profiles]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 500)
      .map((row) => {
        const t = totals.get(row.id) ?? { exams: 0, questionsAnswered: 0, correctAnswers: 0, gamePoints: 0, gamesPlayed: 0, usageMinutes: 0 };
        const rank = rankInfoFromTotals(row.id, t.gamePoints, t.correctAnswers);
        return {
          ...publicUserFromRow(row),
          exams: t.exams,
          questionsAnswered: t.questionsAnswered,
          gamePoints: t.gamePoints,
          gamesPlayed: t.gamesPlayed,
          usageMinutes: t.usageMinutes,
          cheatAttempts: (store.cheat[row.id] ?? []).length,
          level: effectiveLevelOf(rank.levelOverride, t.gamePoints),
          rankTier: rank.tier,
          levelOverride: rank.levelOverride,
          rankOverride: rank.rankOverride,
        };
      });
    return { users };
  },

  adminSetUserRole: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", user: null };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ok: false, error: "user_not_found", user: null };
    if (target.id === admin.session.userId) return { ok: false, error: "cannot_change_own_role", user: null };
    const role = str(args.role);
    if (!["student", "parent", "teacher", "admin"].includes(role)) return { ok: false, error: "invalid_role", user: null };
    if (target.email === OWNER_ADMIN_EMAIL && role !== "admin") return { ok: false, error: "owner_locked", user: null };
    try {
      const res = await sbFetch(
        `/rest/v1/profiles?id=eq.${target.id}`,
        { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ role }) },
        admin.session.accessToken,
      );
      if (res.status < 200 || res.status >= 300) return { ok: false, error: "role_write_failed", user: null };
    } catch {
      return { ok: false, error: "role_write_failed", user: null };
    }
    return { ok: true, error: null, user: publicUserFromRow({ ...target, role }) };
  },

  adminBanUser: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", user: null };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ok: false, error: "user_not_found", user: null };
    if (target.id === admin.session.userId) return { ok: false, error: "cannot_ban_self", user: null };
    if (target.email === OWNER_ADMIN_EMAIL) return { ok: false, error: "owner_locked", user: null };
    const store = loadAdminStore();
    const reason = typeof args.reason === "string" && args.reason.trim() ? args.reason.trim().slice(0, 200) : null;
    store.bans[target.id] = { at: new Date().toISOString(), reason };
    saveAdminStore(store);
    return { ok: true, error: null, user: publicUserFromRow(target) };
  },

  adminUnbanUser: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", user: null };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ok: false, error: "user_not_found", user: null };
    const store = loadAdminStore();
    delete store.bans[target.id];
    saveAdminStore(store);
    return { ok: true, error: null, user: publicUserFromRow(target) };
  },

  adminDeleteUser: async (args: Args) => {
    // PERMANENT account deletion (حذف نهائي) on the Pages edition:
    // removes the account's rows from every Supabase table that
    // carries its id — attempts, game results, usage minutes, the
    // social tables (friends, challenges, teams, exam challenges,
    // community) — then the profile row itself, and finally this
    // device's local copies (per-account stores, the admin store's
    // records for it, and the device registry entry). The deletes run
    // with the admin's own authenticated session: they take effect
    // while the project's permissive policies stand; after the RLS
    // tightening, another account's rows can no longer be deleted
    // from a browser and the profile delete reports delete_failed
    // honestly instead of pretending. The Supabase Auth login itself
    // CANNOT be deleted from here: removing an Auth user requires
    // the service_role key, which never ships in this bundle — the
    // project owner removes it in the Supabase dashboard
    // (Authentication → Users) if a full Auth cleanup is wanted.
    // With the profile row gone the account no longer exists on the
    // platform: it vanishes from every list, board and the admin
    // panel, and its progress is gone with it.
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", deletedName: null };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ok: false, error: "user_not_found", deletedName: null };
    if (target.id === admin.session.userId) return { ok: false, error: "cannot_delete_self", deletedName: null };
    if (target.email === OWNER_ADMIN_EMAIL) return { ok: false, error: "owner_locked", deletedName: null };
    // No name-typing gate (owner's request, 2026-12-28): the admin UI
    // shows a clear warning naming the account with موافقة/رفض first.
    // Own-account and owner-account protection above still apply.
    const uid = target.id;
    const session = admin.session;
    const sweeps: Array<[string, string]> = [
      ["attempts", `user_id=eq.${uid}`],
      ["game_results", `user_id=eq.${uid}`],
      ["usage_minutes", `user_id=eq.${uid}`],
      ["friend_requests", `from_user=eq.${uid}`],
      ["friend_requests", `to_user=eq.${uid}`],
      ["friendships", `user_id=eq.${uid}`],
      ["friendships", `friend_id=eq.${uid}`],
      ["game_challenges", `from_user=eq.${uid}`],
      ["game_challenges", `to_user=eq.${uid}`],
      ["team_members", `user_id=eq.${uid}`],
      ["team_battle_plays", `user_id=eq.${uid}`],
      ["team_battles", `created_by=eq.${uid}`],
      ["exam_challenge_answers", `user_id=eq.${uid}`],
      ["exam_challenges", `challenger_id=eq.${uid}`],
      ["exam_challenges", `opponent_id=eq.${uid}`],
      ["community_answers", `user_id=eq.${uid}`],
      ["community_questions", `user_id=eq.${uid}`],
      ["teams", `owner_id=eq.${uid}`],
    ];
    for (const [table, query] of sweeps) {
      // Best effort per table: a missing social table (its one-time
      // SQL not run yet) or a refused sweep never blocks the rest.
      await sbDeleteRows(session, table, query);
    }
    const profileRes = await sbDeleteRows(session, "profiles", `id=eq.${uid}`);
    if (!profileRes.ok) return { ok: false, error: "delete_failed", deletedName: null };
    // This device's local copies of the account's data.
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.includes(uid)) keys.push(k);
      }
      for (const k of keys) lsDel(k);
    } catch { /* storage unavailable — the shared rows are already gone */ }
    const store = loadAdminStore();
    delete store.bans[uid];
    delete store.overrides[uid];
    delete store.cheat[uid];
    delete store.announcementEntries[uid];
    for (const holder of Object.keys(store.links)) {
      store.links[holder] = (store.links[holder] ?? []).filter((id) => id !== uid);
    }
    saveAdminStore(store);
    writeJson(REGISTRY_KEY, loadRegistry().filter((e) => e.userId !== uid));
    return { ok: true, error: null, deletedName: target.full_name };
  },

  adminListBannedUsers: async () => {
    const admin = await requireAdminSession();
    if (!admin) return { users: [] };
    const store = loadAdminStore();
    const bannedIds = Object.keys(store.bans);
    if (bannedIds.length === 0) return { users: [] };
    const profiles = await fetchAllProfiles(admin.session);
    const users = bannedIds
      .map((id) => profiles.find((p) => p.id === id))
      .filter((p): p is SbProfileRow => Boolean(p))
      .sort((a, b) => (store.bans[b.id]?.at ?? "").localeCompare(store.bans[a.id]?.at ?? ""))
      .map((row) => publicUserFromRow(row));
    return { users };
  },

  adminUserProgress: async (args: Args) => {
    const emptyDetails = {
      usageMinutes: 0,
      activeDays: 0,
      usageDays: [] as { date: string; minutes: number }[],
      subjectGrades: [] as { subject: string; grade: string; exams: number; questions: number; correct: number; avgPct: number; bestPct: number }[],
      examCount: 0,
      practiceCount: 0,
      gamesPlayed: 0,
      gamePoints: 0,
      level: 1,
      levelOverride: null as number | null,
      rankOverride: null as string | null,
      rank: { tier: "bronze" as const, points: 0, gamePoints: 0, examPoints: 0, nextAt: 300 as number | null, granted: false, levelOverride: null, rankOverride: null },
      duelsPlayed: 0,
      duelsWon: 0,
      certificates: 0,
      cheatAttempts: 0,
      cheatEvents: [] as StoredCheatEvent[],
    };
    const empty = { user: null, attempts: [], stats: statsOf([]), details: emptyDetails };
    const admin = await requireAdminSession();
    if (!admin) return empty;
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return empty;
    const limit = Math.min(100, Math.max(1, num(args.limit) || 30));
    // Full detail exists locally when the account is used on this
    // device; otherwise the dossier is built from the shared
    // Supabase summaries (subject/score/total per attempt).
    const local = loadAttempts(target.id);
    // Local rows MERGE with the shared Supabase record (never
    // shadow it — see mergeRemoteAttempts): an exam the student
    // sat on their own phone appears in this dossier even when
    // the admin's device holds older local rows for the account.
    const attemptRows = await fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at", 5000, `user_id=eq.${target.id}`);
    const attempts = mergeRemoteAttempts(local, attemptRows, target.id);
    const sorted = attempts;
    const localGames = loadGameResults(target.id);
    const totals = await fetchAccountTotals(admin.session);
    const t = totals.get(target.id);
    const gamePoints = Math.max(localGames.reduce((s, r) => s + r.points, 0), t?.gamePoints ?? 0);
    const gamesPlayed = Math.max(localGames.length, t?.gamesPlayed ?? 0);
    const correctAnswers = Math.max(
      attempts.reduce((s, r) => s + r.correct, 0),
      t?.correctAnswers ?? 0,
    );
    // Usage: local per-day rows MERGED with Supabase rows (max per
    // day, the same rule reconciliation uses) — local rows used to
    // shadow the shared record entirely, hiding usage from the
    // student's own device in this dossier.
    const localUsage = loadUsage(target.id);
    const usageRows = await fetchAllRows(admin.session, "usage_minutes", "user_id,day,minutes", 5000, `user_id=eq.${target.id}`);
    const byDay = new Map<string, number>();
    for (const r of usageRows) {
      if (r.user_id !== target.id) continue;
      const day = typeof r.day === "string" ? r.day : "";
      if (day) byDay.set(day, (byDay.get(day) ?? 0) + num(r.minutes));
    }
    for (const [date, minutes] of Object.entries(localUsage)) {
      byDay.set(date, Math.max(byDay.get(date) ?? 0, minutes));
    }
    const usageDays = [...byDay.entries()]
      .map(([date, minutes]) => ({ date, minutes }))
      .sort((a, b) => b.date.localeCompare(a.date));
    const bySubject = new Map<string, { subject: string; grade: string; exams: number; questions: number; correct: number; pctSum: number; bestPct: number }>();
    for (const a of attempts) {
      const key = `${a.subject}|${a.grade}`;
      const cur = bySubject.get(key) ?? { subject: a.subject, grade: a.grade, exams: 0, questions: 0, correct: 0, pctSum: 0, bestPct: 0 };
      cur.exams += 1;
      cur.questions += a.total;
      cur.correct += a.correct;
      cur.pctSum += a.scorePct;
      cur.bestPct = Math.max(cur.bestPct, a.scorePct);
      bySubject.set(key, cur);
    }
    const subjectGrades = [...bySubject.values()]
      .map((s) => ({
        subject: s.subject, grade: s.grade, exams: s.exams, questions: s.questions, correct: s.correct,
        avgPct: s.exams ? Math.round((s.pctSum / s.exams) * 10) / 10 : 0,
        bestPct: s.bestPct,
      }))
      .sort((a, b) => b.exams - a.exams);
    const rank = rankInfoFromTotals(target.id, gamePoints, correctAnswers);
    const store = loadAdminStore();
    const cheatEvents = [...(store.cheat[target.id] ?? [])].reverse();
    return {
      user: publicUserFromRow(target),
      attempts: sorted.slice(0, limit).map(attemptSummary),
      stats: mergedAttemptStats(attempts, t),
      details: {
        usageMinutes: usageDays.reduce((s, d) => s + d.minutes, 0),
        activeDays: usageDays.length,
        usageDays: usageDays.slice(0, 60),
        subjectGrades,
        examCount: attempts.filter((a) => a.mode === "exam").length,
        practiceCount: attempts.filter((a) => a.mode === "practice").length,
        gamesPlayed,
        gamePoints,
        level: effectiveLevelOf(rank.levelOverride, gamePoints),
        levelOverride: rank.levelOverride,
        rankOverride: rank.rankOverride,
        rank,
        duelsPlayed: 0,
        duelsWon: 0,
        certificates: local.length > 0 || localGames.length > 0
          ? certificateStates(target.id).filter((s) => s.earned).length
          : 0,
        cheatAttempts: cheatEvents.length,
        cheatEvents: cheatEvents.slice(0, 20),
      },
    };
  },

  adminAdjustPoints: async (args: Args) => {
    const denied = { ok: false, appliedDelta: 0, gamePoints: 0, level: 1, rank: null };
    const admin = await requireAdminSession();
    if (!admin) return { ...denied, error: "unauthorized" };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ...denied, error: "user_not_found" };
    const mode = str(args.mode);
    const amount = Math.trunc(num(args.amount));
    if (mode === "add" && amount === 0) return { ...denied, error: "invalid_amount" };
    if (mode === "set" && amount < 0) return { ...denied, error: "invalid_amount" };
    if (mode !== "add" && mode !== "set") return { ...denied, error: "invalid_amount" };
    const totals = await fetchAccountTotals(admin.session);
    const localRows = loadGameResults(target.id);
    const localTotal = localRows.reduce((s, r) => s + r.points, 0);
    const current = Math.max(localTotal, totals.get(target.id)?.gamePoints ?? 0);
    let delta = mode === "add" ? amount : amount - current;
    if (current + delta < 0) delta = -current;
    if (delta !== 0) {
      // The adjustment is one 'admin' row in the shared points pool —
      // written to Supabase so it follows the account everywhere, and
      // mirrored into the local pool when the account is used here.
      let wroteRemote = false;
      try {
        const res = await sbFetch(
          "/rest/v1/game_results",
          {
            method: "POST",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ user_id: target.id, game: "admin", points: delta }),
          },
          admin.session.accessToken,
        );
        wroteRemote = res.status >= 200 && res.status < 300;
      } catch { /* handled below */ }
      const hasLocalPool = localRows.length > 0 || target.id === admin.session.userId || loadRegistry().some((e) => e.userId === target.id);
      if (hasLocalPool) {
        const today = typeof args.localDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.localDate)
          ? args.localDate
          : new Date().toISOString().slice(0, 10);
        localRows.push({
          id: nextLocalId(localRows),
          gameType: "admin",
          subject: "admin",
          grade: "",
          points: delta,
          correct: 0,
          total: 0,
          dailyBonus: false,
          localDate: today,
          createdAt: new Date().toISOString(),
        });
        saveGameResults(target.id, localRows);
      }
      if (!wroteRemote && !hasLocalPool) return { ...denied, error: "points_write_failed" };
      remoteTotalsCache.delete(target.id);
    }
    const gamePoints = current + delta;
    const totalsAfter = await fetchAccountTotals(admin.session);
    const correctAnswers = totalsAfter.get(target.id)?.correctAnswers ?? 0;
    return {
      ok: true,
      error: null,
      appliedDelta: delta,
      gamePoints,
      level: effectiveLevelOf(overridesFor(target.id).level, gamePoints),
      rank: rankInfoFromTotals(target.id, gamePoints, correctAnswers),
    };
  },

  adminSetLevelRank: async (args: Args) => {
    const denied = { ok: false, gamePoints: 0, level: 1, levelOverride: null, rank: null };
    const admin = await requireAdminSession();
    if (!admin) return { ...denied, error: "unauthorized" };
    const target = await resolveProfileRow(admin.session, num(args.userId));
    if (!target) return { ...denied, error: "user_not_found" };
    const setLevel = args.setLevel === true;
    const setRank = args.setRank === true;
    if (!setLevel && !setRank) return { ...denied, error: "nothing_to_set" };
    const store = loadAdminStore();
    const current = store.overrides[target.id] ?? { level: null, rank: null };
    const next: AdminOverride = {
      level: setLevel ? (typeof args.level === "number" ? Math.min(100, Math.max(1, Math.trunc(args.level))) : null) : current.level,
      rank: setRank ? (typeof args.rankTier === "string" && ["bronze", "silver", "gold", "diamond", "super", "legendary", "global"].includes(args.rankTier) ? args.rankTier : null) : current.rank,
    };
    store.overrides[target.id] = next;
    saveAdminStore(store);
    // When the account is used on this device, its own extras carry
    // the override too, so every one of its screens honours it.
    const extras = loadExtras(target.id);
    extras.levelOverride = next.level;
    extras.rankOverride = next.rank;
    saveExtras(target.id, extras);
    const totals = await fetchAccountTotals(admin.session);
    const t = totals.get(target.id);
    const gamePoints = Math.max(loadGameResults(target.id).reduce((s, r) => s + r.points, 0), t?.gamePoints ?? 0);
    return {
      ok: true,
      error: null,
      gamePoints,
      level: effectiveLevelOf(next.level, gamePoints),
      levelOverride: next.level,
      rank: rankInfoFromTotals(target.id, gamePoints, t?.correctAnswers ?? 0),
    };
  },

  // ----- curriculum facts (حقائق المنهج الحالي) -----
  adminListCurriculumFacts: async () => {
    const admin = await requireAdminSession();
    if (!admin) return { facts: [] };
    return {
      facts: getEffectiveFacts().map((f, i) => ({
        id: i + 1,
        factKey: f.key || null,
        factAr: f.factAr,
        factEn: f.factEn,
        keywords: f.keywords,
        updatedAt: Date.now(),
      })),
    };
  },
  adminUpsertCurriculumFact: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized" };
    const factAr = str(args.factAr).trim();
    const factEn = str(args.factEn).trim();
    const keywords = str(args.keywords).trim();
    if (factAr.length < 5 || factEn.length < 5) return { ok: false, error: "invalid_fact" };
    const facts = getEffectiveFacts().map((f) => ({ ...f }));
    const id = num(args.id);
    if (id > 0) {
      const idx = id - 1;
      if (!facts[idx]) return { ok: false, error: "fact_not_found" };
      facts[idx] = { ...facts[idx]!, factAr, factEn, keywords };
    } else {
      facts.push({ key: "", factAr, factEn, keywords });
    }
    writeJson(FACTS_OVERRIDE_KEY, facts);
    return { ok: true, error: null };
  },
  adminDeleteCurriculumFact: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized" };
    const facts = getEffectiveFacts().filter((_, i) => i !== num(args.id) - 1);
    writeJson(FACTS_OVERRIDE_KEY, facts);
    return { ok: true, error: null };
  },

  // ----- announcements & contests (admin side) -----
  adminListAnnouncements: async () => {
    const admin = await requireAdminSession();
    if (!admin) return { items: [] };
    const store = loadAdminStore();
    return {
      items: [...store.announcements].sort((a, b) => b.id - a.id).map((a) => ({
        id: a.id,
        kind: a.kind,
        title: a.title,
        body: a.body,
        prize: a.prize,
        targetGrade: a.targetGrade,
        endsAt: a.endsAt,
        entriesCount: (store.announcementEntries[String(a.id)] ?? []).length,
        createdAt: a.createdAt,
      })),
    };
  },
  adminUpsertAnnouncement: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized", id: null };
    const kind = args.kind === "contest" ? ("contest" as const) : ("announcement" as const);
    const title = str(args.title).trim();
    const body = str(args.body).trim();
    if (title.length < 3 || body.length < 5) return { ok: false, error: "invalid_announcement", id: null };
    const prize = kind === "contest" && typeof args.prize === "string" && args.prize.trim() ? args.prize.trim().slice(0, 300) : null;
    const targetGrade = typeof args.targetGrade === "string" && /^(prim|prep|sec)[1-6]$/.test(args.targetGrade) ? args.targetGrade : null;
    let endsAt: number | null = null;
    if (typeof args.endsAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.endsAt)) {
      const d = new Date(`${args.endsAt}T23:59:59`);
      if (Number.isNaN(d.getTime())) return { ok: false, error: "invalid_date", id: null };
      endsAt = d.getTime();
    }
    const store = loadAdminStore();
    const id = num(args.id);
    if (id > 0) {
      const existing = store.announcements.find((a) => a.id === id);
      if (!existing) return { ok: false, error: "not_found", id: null };
      Object.assign(existing, { kind, title, body, prize, targetGrade, endsAt });
      saveAdminStore(store);
      return { ok: true, error: null, id };
    }
    const newId = store.announcements.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    store.announcements.push({ id: newId, kind, title, body, prize, targetGrade, endsAt, createdAt: Date.now() });
    saveAdminStore(store);
    return { ok: true, error: null, id: newId };
  },
  adminDeleteAnnouncement: async (args: Args) => {
    const admin = await requireAdminSession();
    if (!admin) return { ok: false, error: "unauthorized" };
    const store = loadAdminStore();
    const id = num(args.id);
    store.announcements = store.announcements.filter((a) => a.id !== id);
    delete store.announcementEntries[String(id)];
    saveAdminStore(store);
    return { ok: true, error: null };
  },
});

// ---------- quests, daily reward box, seasons, notifications ----------
//
// Mirrors of the hosted edition's gamification rules, computed from
// the student's OWN local activity (attempts + game-result rows on
// this device, merged with the Supabase-mirrored pool exactly like
// getGameStats) — the same definitions, targets, rewards, streak
// math and dedupe refs as server/src/actions.ts, so a quest claimed
// here pays the same points into the same pool (a local game-result
// row, mirrored to Supabase like every other result). Cross-device
// note, honestly: progress counts this device's recorded activity
// plus the mirrored points totals; the hosted edition counts its
// server-side rows. The rules and rewards are identical.

function leagueWeekStartLocal(today: string): string {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return shiftLocalDate(today, -((dow + 6) % 7));
}

function loadPoolRefs(userId: string): Record<string, number> {
  return readJson<Record<string, number>>(`${DATA_PREFIX}poolrefs.${userId}`, {});
}
function savePoolRefs(userId: string, refs: Record<string, number>): void {
  writeJson(`${DATA_PREFIX}poolrefs.${userId}`, refs);
}

/** Awards pool points exactly once per `ref` (mirrors insertPoolRow). */
function awardPoolPoints(
  session: SbSession,
  opts: { gameType: string; points: number; ref: string; subject: string; correct?: number; total?: number; localDate: string },
): number {
  const refs = loadPoolRefs(session.userId);
  if (typeof refs[opts.ref] === "number") return refs[opts.ref]!;
  addGameRow(session.userId, {
    gameType: opts.gameType,
    subject: opts.subject,
    grade: "",
    points: opts.points,
    correct: opts.correct ?? 0,
    total: opts.total ?? 0,
    dailyBonus: false,
    localDate: opts.localDate,
  });
  refs[opts.ref] = opts.points;
  savePoolRefs(session.userId, refs);
  if (opts.points !== 0) void mirrorGameResult(session, opts.gameType, opts.points);
  return opts.points;
}


/** The client's `today` arg, validated; falls back to the device's
 *  local calendar date so a missing/garbled arg can never crash the
 *  date math (the hosted server always uses its own clock). */
function todayArg(args: Args): string {
  const t = str(args.today);
  if (/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T00:00:00Z`))) return t;
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const QUEST_DEFS_LOCAL = [
  { id: "d_exam20", period: "daily", target: 20, reward: 30 },
  { id: "d_games3", period: "daily", target: 3, reward: 25 },
  { id: "d_points100", period: "daily", target: 100, reward: 40 },
  { id: "d_win1", period: "daily", target: 1, reward: 35 },
  { id: "w_exam100", period: "weekly", target: 100, reward: 120 },
  { id: "w_games10", period: "weekly", target: 10, reward: 100 },
  { id: "w_days3", period: "weekly", target: 3, reward: 90 },
  { id: "w_points500", period: "weekly", target: 500, reward: 150 },
] as const;

const PLAYED_ROUND_TYPES_LOCAL: readonly string[] = [
  "speed", "truefalse", "order", "match", "classify", "memory",
  "chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots",
  "breakthrough", "ultimate", "quoridor", "snakes",
  "duel", "wordrace", "sudoku", "g2048", "minesweeper", "mental", "dictation", "blocks", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "voicetutor", "examhall", "digitaltwin", "city3d", "bodyjourney", "magiccamera", "debateai", "examstudio", "audiolibrary", "signcamera", "spacevoyage", "inventionlab", "egyptages", "lessonfilm", "voicetranslate", "fitnesscam", "historytrial", "realstock", "deepdive", "universeatlas", "virtualdoctor", "futurecity", "sciencedetective", "orchestracam", "smartfarmer", "fighterpilot", "archaeodig", "theatredirector", "entrepreneur", "natureguardian", "liveteacher", "virtualschool", "voiceexam", "talkingbook", "timetravel", "limitlesslab", "thanaweyacoach", "globaldebate", "drawlesson", "platformhero", "languages",
];
const PAYOUT_TYPES_LOCAL: readonly string[] = ["quest", "rewardbox", "friend", "admin", "season"];

async function questProgressLocal(userId: string, today: string): Promise<Map<string, number>> {
  const weekStart = leagueWeekStartLocal(today);
  const weekEnd = shiftLocalDate(weekStart, 6);
  const attempts = loadAttempts(userId);
  const games = loadGameResults(userId);
  const inWeek = (d: string) => d >= weekStart && d <= weekEnd;
  let dExam = 0, wExam = 0, dGames = 0, wGames = 0, dPoints = 0, wPoints = 0;
  const activeDays = new Set<string>();
  for (const a of attempts) {
    const day = a.createdAt.slice(0, 10);
    if (day === today) dExam += a.total;
    if (inWeek(day)) {
      wExam += a.total;
      activeDays.add(day);
    }
  }
  for (const r of games) {
    const played = PLAYED_ROUND_TYPES_LOCAL.includes(r.gameType);
    if (played && r.localDate === today) dGames++;
    if (played && inWeek(r.localDate)) {
      wGames++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES_LOCAL.includes(r.gameType)) {
      if (r.localDate === today) dPoints += r.points;
      if (inWeek(r.localDate)) wPoints += r.points;
    }
  }
  // Daily online-match win: the Pages edition's board matches award
  // no pool points, so wins are counted from the realtime match
  // history (finished matches I won today) instead of pool refs.
  let dWins = 0;
  try {
    const { rtHistory } = await import("./realtimeMatch");
    // Only the account id matters for history lookups — no profile
    // fetch (and no network) is needed to count today's wins.
    const me = { userId, name: "", avatarPreset: null, stage: null };
    const { matches } = rtHistory(me);
    for (const m of matches) {
      if (!m.finishedAt) continue;
      const day = new Date(m.finishedAt).toISOString().slice(0, 10);
      if (day !== today) continue;
      const mySide = m.host.userId === me.userId ? "host" : "guest";
      if (m.winnerSide === mySide) dWins++;
    }
  } catch { /* no realtime history on this device */ }
  return new Map([
    ["d_exam20", dExam],
    ["d_games3", dGames],
    ["d_points100", dPoints],
    ["d_win1", dWins],
    ["w_exam100", wExam],
    ["w_games10", wGames],
    ["w_days3", activeDays.size],
    ["w_points500", wPoints],
  ]);
}

function questPeriodKeyLocal(def: (typeof QUEST_DEFS_LOCAL)[number], today: string): string {
  return def.period === "daily" ? today : leagueWeekStartLocal(today);
}

function rewardPointsForStreakLocal(streak: number): number {
  return 10 + 5 * Math.min(Math.max(streak - 1, 0), 8) + (streak % 7 === 0 ? 50 : 0);
}

interface LocalRewardClaim { localDate: string; streak: number; points: number }
function loadRewardClaims(userId: string): LocalRewardClaim[] {
  return readJson<LocalRewardClaim[]>(`${DATA_PREFIX}rewards.${userId}`, []);
}
function saveRewardClaims(userId: string, rows: LocalRewardClaim[]): void {
  writeJson(`${DATA_PREFIX}rewards.${userId}`, rows);
}

// ---------- daily reward: the SHARED claim record ----------
//
// The double-claim bug (owner's report, 2026-12-06): the claim
// calendar above lives in THIS device's storage, so a student signed
// in on two devices saw an unclaimed box on both and was paid twice.
// The fix has TWO layers, because the shared store offers two
// different strengths of record:
//
//   LAYER 1 — the atomic claim table (`daily_reward_claims`,
//   supabase/daily-reward-claims.sql): a table whose UNIQUE
//   (user_id, local_date) constraint is enforced by Postgres itself.
//   When it exists, the claim IS a single insert into it: the first
//   device in wins, and a second device — even tapping in the very
//   same second — gets the unique violation and is answered
//   'already_claimed'. There is no read-then-write window at all.
//   The platform probes for the table and uses it automatically;
//   the owner creates it once from the Admin publishing kit.
//
//   LAYER 2 — the shared rewardbox rows: every claim's points are
//   mirrored to the account's Supabase `game_results` as a
//   `rewardbox` row, like every other game result (the hosted
//   edition's claims land there too, through its own mirror). While
//   the claim table does not exist yet, claims are decided from
//   these rows instead: getDailyReward merges them (throttled) so a
//   box claimed on the other device shows as claimed here, and
//   claimDailyReward merges FORCED (a fresh read) and refuses to
//   decide while the shared record is unreadable
//   ('sync_unavailable') — an exactly-once grant is never decided
//   from one device's memory alone. The claim's own mirror write is
//   awaited and verified, so by the time a claim reports success,
//   the shared record the other device checks is there.
//
//   • Whichever layer recorded a day, it is folded into the local
//     calendar before the box is shown or claimed. A merged day
//     keeps the points its shared row carries; a streak the row
//     does not carry is rebuilt from the calendar (consecutive day
//     → previous streak + 1; a two-day gap whose points match the
//     continued streak's reward → the streak-shield case, also + 1;
//     anything else restarts at 1), so the streak continues across
//     devices exactly like on one device.
//
// Honest limits: layer 2 alone cannot stop two devices tapping
// claim in the very same seconds (both reads pass before either
// write lands — the table offers no uniqueness constraint to lean
// on); layer 1 exists precisely to close that last window, and
// takes over the moment the owner runs its script. A claim whose
// mirror write is still queued in the outbox is invisible to the
// other device until this one reconnects.

/** The device-local calendar day a shared row was written on — the
 *  same local-day basis the `today` arg uses. */
function localDayOfTimestamp(iso: unknown): string {
  if (typeof iso !== "string") return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** The account's shared rewardbox rows, oldest first — or null when
 *  the read itself failed (offline / refused), which callers must
 *  never mistake for "no claims". */
async function fetchRemoteRewardRows(session: SbSession): Promise<Record<string, unknown>[] | null> {
  try {
    const res = await sbFetch(
      `/rest/v1/game_results?select=points,created_at&user_id=eq.${session.userId}&game=eq.rewardbox&order=created_at.asc&limit=1000`,
      { method: "GET" },
      session.accessToken,
    );
    if (!sbOk(res) || !Array.isArray(res.body)) return null;
    return res.body as Record<string, unknown>[];
  } catch {
    return null;
  }
}

// ---------- daily reward layer 1: the atomic claim table ----------
//
// `daily_reward_claims` (supabase/daily-reward-claims.sql) is the
// exactly-once gate: its UNIQUE (user_id, local_date) constraint is
// enforced by Postgres, so the claim is a single INSERT and the
// second device — even in the same second — is refused by the
// database itself. The table is the owner's one-time setup step, so
// its existence is probed and remembered: while it is missing,
// claims use the rewardbox flow (layer 2) exactly as before.
type ClaimTableState = "unknown" | "ready" | "missing";
let claimTableState: ClaimTableState = "unknown";
/** Fresh read of the probe state (the fetch/insert helpers mutate
 *  it as a side effect, which the type checker's narrowing cannot
 *  see across an await). */
function claimTableStateNow(): ClaimTableState {
  return claimTableState;
}

/** True when a PostgREST answer means "the table is not there":
 *  a 404, the schema-cache miss code (PGRST205), an undefined-table
 *  code (42P01), or an error body naming the table. */
function isMissingClaimTable(res: SbResult): boolean {
  if (res.status === 404) return true;
  const body = res.body as { code?: unknown; message?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const message = typeof body?.message === "string" ? body.message : "";
  return code === "PGRST205" || code === "42P01" || message.includes("daily_reward_claims");
}

/** The account's atomic claim rows, oldest first — [] when the
 *  table does not exist yet, or null when the read itself failed
 *  (offline / refused), which callers must never mistake for
 *  "no claims". Rows carry the exact streak and points the winning
 *  device recorded; backfilled rows carry streak 0 and get their
 *  streak rebuilt by the calendar merge, like rewardbox rows. */
async function fetchRemoteClaimRows(session: SbSession): Promise<LocalRewardClaim[] | null> {
  if (claimTableState === "missing") return [];
  try {
    const res = await sbFetch(
      `/rest/v1/daily_reward_claims?select=local_date,streak,points&user_id=eq.${session.userId}&order=local_date.asc&limit=1000`,
      { method: "GET" },
      session.accessToken,
    );
    if (isMissingClaimTable(res)) {
      claimTableState = "missing";
      return [];
    }
    if (!sbOk(res) || !Array.isArray(res.body)) return null;
    claimTableState = "ready";
    return (res.body as Record<string, unknown>[])
      .map((r) => ({
        localDate: typeof r.local_date === "string" ? r.local_date : "",
        streak: num(r.streak),
        points: num(r.points),
      }))
      .filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.localDate) && c.points > 0);
  } catch {
    return null;
  }
}

type AtomicClaimOutcome = "claimed" | "already" | "unavailable" | "no_table";

/** ONE insert into the atomic claim table — the exactly-once gate
 *  itself. 'claimed' = this device won the day; 'already' = another
 *  device holds it (the unique constraint answered, or a re-read
 *  after a lost response found the day's row); 'no_table' = the
 *  table does not exist yet, so the caller falls back to layer 2;
 *  'unavailable' = the outcome could not be settled, so nothing may
 *  be awarded. */
async function insertAtomicClaim(
  session: SbSession,
  claim: { localDate: string; streak: number; points: number },
): Promise<AtomicClaimOutcome> {
  if (claimTableState === "missing") return "no_table";
  let res: SbResult;
  try {
    res = await sbFetch(
      "/rest/v1/daily_reward_claims",
      {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          user_id: session.userId,
          local_date: claim.localDate,
          streak: claim.streak,
          points: claim.points,
        }),
      },
      session.accessToken,
    );
  } catch {
    // The request may still have landed — a connection cut after
    // the server committed looks exactly like a failure here.
    // Re-read the table: a row for today, whosever it is, settles
    // the day as claimed; no row and a readable table means the
    // insert truly failed, so the claim stays undecided.
    const rows = await fetchRemoteClaimRows(session);
    if (claimTableStateNow() === "missing") return "no_table";
    if (rows && rows.some((c) => c.localDate === claim.localDate)) return "already";
    return "unavailable";
  }
  if (sbOk(res)) {
    claimTableState = "ready";
    return "claimed";
  }
  if (isMissingClaimTable(res)) {
    claimTableState = "missing";
    return "no_table";
  }
  const body = res.body as { code?: unknown } | null;
  if (res.status === 409 || body?.code === "23505") return "already";
  return "unavailable";
}

/** Folds shared rewardbox rows into the local claim calendar: days
 *  this device never recorded are added with the row's points and a
 *  streak rebuilt from the calendar (see the section note). Days
 *  already recorded locally keep their exact local streak/points. */
function mergeRemoteRewardClaims(
  session: SbSession,
  rows: Record<string, unknown>[],
  claimRows: LocalRewardClaim[] = [],
): LocalRewardClaim[] {
  const local = loadRewardClaims(session.userId);
  const byDay = new Map(local.map((c) => [c.localDate, c]));
  let changed = false;
  // The atomic claim table first: its rows carry the exact streak
  // and points the winning device recorded, so they outrank the
  // rewardbox reconstruction for the same day.
  for (const c of claimRows) {
    if (byDay.has(c.localDate)) continue;
    byDay.set(c.localDate, { localDate: c.localDate, streak: c.streak, points: c.points });
    changed = true;
  }
  for (const r of rows) {
    const day = localDayOfTimestamp(r.created_at);
    const pts = num(r.points);
    if (!day || pts <= 0 || byDay.has(day)) continue;
    byDay.set(day, { localDate: day, streak: 0, points: pts });
    changed = true;
  }
  if (!changed) return local;
  const sorted = [...byDay.values()].sort((a, b) => a.localDate.localeCompare(b.localDate));
  const out: LocalRewardClaim[] = [];
  for (const c of sorted) {
    if (c.streak > 0) {
      out.push(c);
      continue;
    }
    const prev = out[out.length - 1];
    let streak = 1;
    if (prev) {
      if (c.localDate === shiftLocalDate(prev.localDate, 1)) streak = prev.streak + 1;
      else if (c.localDate === shiftLocalDate(prev.localDate, 2) && c.points === rewardPointsForStreakLocal(prev.streak + 1)) streak = prev.streak + 1;
    }
    out.push({ localDate: c.localDate, streak, points: c.points });
  }
  saveRewardClaims(session.userId, out);
  return out;
}

const rewardSyncAt = new Map<string, number>();
const rewardSyncInflight = new Map<string, Promise<{ claims: LocalRewardClaim[]; remoteOk: boolean }>>();

/** Merges the shared claim record into this device's calendar.
 *  `remoteOk` is false when the shared record could not be read —
 *  the returned claims are then this device's local ones only, and
 *  the claim path treats that as "cannot decide yet". Concurrent
 *  callers share one in-flight read. */
async function syncRewardClaims(
  session: SbSession,
  force: boolean,
): Promise<{ claims: LocalRewardClaim[]; remoteOk: boolean }> {
  const lastAt = rewardSyncAt.get(session.userId) ?? 0;
  if (!force && Date.now() - lastAt < 30_000) {
    return { claims: loadRewardClaims(session.userId), remoteOk: true };
  }
  const running = rewardSyncInflight.get(session.userId);
  if (running) return running;
  const run = (async (): Promise<{ claims: LocalRewardClaim[]; remoteOk: boolean }> => {
    const [rows, claimRows] = await Promise.all([
      fetchRemoteRewardRows(session),
      fetchRemoteClaimRows(session),
    ]);
    if (!rows || !claimRows) return { claims: loadRewardClaims(session.userId), remoteOk: false };
    rewardSyncAt.set(session.userId, Date.now());
    return { claims: mergeRemoteRewardClaims(session, rows, claimRows), remoteOk: true };
  })();
  rewardSyncInflight.set(session.userId, run);
  try {
    return await run;
  } finally {
    rewardSyncInflight.delete(session.userId);
  }
}

/** Awards a daily-reward claim's points like awardPoolPoints, but
 *  the mirror write is awaited and verified: the shared row is the
 *  record the next device checks, so the claim reports success only
 *  once that record exists. A failed write falls back to the durable
 *  outbox, exactly like mirrorGameResult. */
async function awardRewardClaimPoints(
  session: SbSession,
  opts: { points: number; ref: string; localDate: string },
): Promise<number> {
  const refs = loadPoolRefs(session.userId);
  if (typeof refs[opts.ref] === "number") return refs[opts.ref]!;
  addGameRow(session.userId, {
    gameType: "rewardbox",
    subject: "rewardbox",
    grade: "",
    points: opts.points,
    correct: 0,
    total: 0,
    dailyBonus: false,
    localDate: opts.localDate,
  });
  refs[opts.ref] = opts.points;
  savePoolRefs(session.userId, refs);
  if (opts.points !== 0 && !(await postGameRow(session, "rewardbox", opts.points))) {
    enqueueOutbox(session, { kind: "game", game: "rewardbox", points: opts.points, subject: "", score: 0, total: 0 });
    void flushOutbox(session);
  }
  return opts.points;
}

type SeasonKeyLocal = "school" | "midyear" | "ramadan" | "final";
interface SeasonInstanceLocal { id: string; key: SeasonKeyLocal; start: string; end: string }
const RAMADAN_WINDOWS_LOCAL: Record<number, [string, string]> = {
  2026: ["2026-02-18", "2026-03-19"],
  2027: ["2027-02-08", "2027-03-09"],
  2028: ["2028-01-28", "2028-02-26"],
};
function seasonInstancesLocal(): SeasonInstanceLocal[] {
  const out: SeasonInstanceLocal[] = [];
  for (let y = 2025; y <= 2028; y++) {
    out.push({ id: `school_${y}`, key: "school", start: `${y}-09-01`, end: `${y}-10-15` });
    out.push({ id: `midyear_${y}`, key: "midyear", start: `${y}-12-10`, end: `${y + 1}-01-31` });
    out.push({ id: `final_${y}`, key: "final", start: `${y}-05-01`, end: `${y}-06-15` });
    const ramadan = RAMADAN_WINDOWS_LOCAL[y];
    if (ramadan) out.push({ id: `ramadan_${y}`, key: "ramadan", start: ramadan[0], end: ramadan[1] });
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : 1));
}
function seasonForLocal(today: string): { active: SeasonInstanceLocal | null; next: SeasonInstanceLocal | null } {
  const all = seasonInstancesLocal();
  const active = all.find((s) => today >= s.start && today <= s.end) ?? null;
  const next = all.find((s) => s.start > today) ?? null;
  return { active, next };
}
function daysBetweenLocal(a: string, b: string): number {
  const ms = new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime();
  return Math.round(ms / 86400000);
}
const SEASON_TASK_DEFS_LOCAL = [
  { id: "s_questions", target: 150, reward: 80 },
  { id: "s_games", target: 10, reward: 60 },
  { id: "s_points", target: 500, reward: 100 },
  { id: "s_days", target: 5, reward: 70 },
] as const;

function seasonProgressLocal(userId: string, start: string, end: string): Map<string, number> {
  const attempts = loadAttempts(userId);
  const games = loadGameResults(userId);
  const inWindow = (d: string) => d >= start && d <= end;
  let questions = 0, gamesCount = 0, points = 0;
  const activeDays = new Set<string>();
  for (const a of attempts) {
    const day = a.createdAt.slice(0, 10);
    if (inWindow(day)) {
      questions += a.total;
      activeDays.add(day);
    }
  }
  for (const r of games) {
    if (!inWindow(r.localDate)) continue;
    if (PLAYED_ROUND_TYPES_LOCAL.includes(r.gameType)) {
      gamesCount++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES_LOCAL.includes(r.gameType) && r.gameType !== "tournament") points += r.points;
  }
  return new Map([
    ["s_questions", questions],
    ["s_games", gamesCount],
    ["s_points", points],
    ["s_days", activeDays.size],
  ]);
}

interface LocalSeasonCert { seasonId: string; serial: number; createdAt: string }
function loadSeasonCerts(userId: string): LocalSeasonCert[] {
  return readJson<LocalSeasonCert[]>(`${DATA_PREFIX}seasoncerts.${userId}`, []);
}
function saveSeasonCerts(userId: string, rows: LocalSeasonCert[]): void {
  writeJson(`${DATA_PREFIX}seasoncerts.${userId}`, rows);
}

// ---------- notifications (device store, state-materialized) ----------

interface StoredNotification {
  id: number;
  kind: string;
  ref: string;
  meta: Record<string, string>;
  read: boolean;
  createdAt: string;
}
function loadNotifications(userId: string): StoredNotification[] {
  return readJson<StoredNotification[]>(`${DATA_PREFIX}notifications.${userId}`, []);
}
function saveNotifications(userId: string, rows: StoredNotification[]): void {
  writeJson(`${DATA_PREFIX}notifications.${userId}`, rows.slice(0, 80));
}
function pushNotification(userId: string, kind: string, ref: string, meta: Record<string, string> = {}): void {
  const rows = loadNotifications(userId);
  if (rows.some((r) => r.ref === ref)) return;
  const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  rows.unshift({ id, kind, ref, meta, read: false, createdAt: new Date().toISOString() });
  saveNotifications(userId, rows);
}

async function materializeNotifications(session: SbSession, today: string): Promise<void> {
  const userId = session.userId;
  // Merged with the shared claim record (throttled), so a box
  // claimed on another device does not raise a "reward waiting"
  // notification here.
  const { claims } = await syncRewardClaims(session, false);
  if (!claims.some((c) => c.localDate === today)) {
    pushNotification(userId, "reward", `reward:${today}`);
  }
  const progress = await questProgressLocal(userId, today);
  const refs = loadPoolRefs(userId);
  for (const def of QUEST_DEFS_LOCAL) {
    if ((progress.get(def.id) ?? 0) >= def.target) {
      const ref = `quest:${def.id}:${questPeriodKeyLocal(def, today)}`;
      if (typeof refs[ref] !== "number") {
        pushNotification(userId, "quest", `questready:${def.id}:${questPeriodKeyLocal(def, today)}`, { questId: def.id });
      }
    }
  }
  const { active } = seasonForLocal(today);
  if (active) {
    pushNotification(userId, "season", `seasonopen:${active.id}`, { seasonKey: active.key, seasonId: active.id });
  }
  const issued = loadCerts(userId);
  for (const s of certificateStates(userId)) {
    if (s.earned && !issued[s.kind]) {
      pushNotification(userId, "certificate", `cert:${s.kind}`, { certKind: s.kind });
    }
  }
  const profile = await fetchProfile(session);
  if (profile && profile.role === "student") {
    const store = loadAdminStore();
    for (const a of store.announcements) {
      if (a.targetGrade === null || a.targetGrade === profile.grade) {
        pushNotification(userId, "announcement", `announce:${a.id}`, { title: a.title, annKind: a.kind });
      }
    }
  }
  // Friend requests, game challenges and exam challenges waiting in
  // the shared social tables (materialized locally, deduped by ref).
  await materializeSocialNotifications(session);
}

Object.assign(handlers, {
  // ----- quests -----
  getQuests: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, quests: [] };
    const today = todayArg(args);
    const progress = await questProgressLocal(session.userId, today);
    const refs = loadPoolRefs(session.userId);
    return {
      ok: true,
      quests: QUEST_DEFS_LOCAL.map((def) => ({
        id: def.id,
        period: def.period,
        target: def.target,
        reward: def.reward,
        progress: Math.min(progress.get(def.id) ?? 0, def.target),
        claimed: typeof refs[`quest:${def.id}:${questPeriodKeyLocal(def, today)}`] === "number",
      })),
    };
  },
  claimQuest: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
    const today = todayArg(args);
    const def = QUEST_DEFS_LOCAL.find((d) => d.id === str(args.questId));
    if (!def) return { ok: false, error: "quest_not_found", pointsAwarded: 0 };
    const progress = await questProgressLocal(session.userId, today);
    if ((progress.get(def.id) ?? 0) < def.target) return { ok: false, error: "quest_incomplete", pointsAwarded: 0 };
    const ref = `quest:${def.id}:${questPeriodKeyLocal(def, today)}`;
    const refs = loadPoolRefs(session.userId);
    if (typeof refs[ref] === "number") return { ok: false, error: "already_claimed", pointsAwarded: 0 };
    const awarded = awardPoolPoints(session, {
      gameType: "quest", points: def.reward, ref, subject: "quest", localDate: today,
    });
    return { ok: true, error: null, pointsAwarded: awarded };
  },

  // ----- daily reward box -----
  getDailyReward: async (args: Args) => {
    const empty = { ok: false, claimedToday: false, streak: 0, nextStreak: 1, nextPoints: rewardPointsForStreakLocal(1), lastPoints: 0, shieldReady: false };
    const session = await currentSession();
    if (!session) return empty;
    const today = todayArg(args);
    // Merge the account's shared claim record first (throttled): a
    // box claimed on another device shows as claimed here.
    const { claims } = await syncRewardClaims(session, false);
    const last = claims[claims.length - 1];
    if (!last) return { ...empty, ok: true };
    if (last.localDate === today) {
      return {
        ok: true,
        claimedToday: true,
        streak: last.streak,
        nextStreak: last.streak + 1,
        nextPoints: rewardPointsForStreakLocal(last.streak + 1),
        lastPoints: last.points,
        shieldReady: false,
      };
    }
    const continues = last.localDate === shiftLocalDate(today, -1);
    let shieldReady = false;
    if (!continues && last.localDate === shiftLocalDate(today, -2)) {
      shieldReady = loadPurchases(session.userId).some((p) => p.itemId === "streak_shield" && !p.used);
    }
    const nextStreak = continues || shieldReady ? last.streak + 1 : 1;
    return {
      ok: true,
      claimedToday: false,
      streak: continues || shieldReady ? last.streak : 0,
      nextStreak,
      nextPoints: rewardPointsForStreakLocal(nextStreak),
      lastPoints: last.points,
      shieldReady,
    };
  },
  claimDailyReward: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", pointsAwarded: 0, streak: 0, shieldUsed: false };
    const today = todayArg(args);
    // Decide from the account's SHARED claim record, freshly read —
    // never from this device's calendar alone (that was the
    // two-device double-claim bug). While the shared record is
    // unreadable the claim cannot be decided safely, so it refuses
    // with 'sync_unavailable' and awards nothing; the student simply
    // taps again once the connection is back.
    const synced = await syncRewardClaims(session, true);
    if (!synced.remoteOk) {
      return { ok: false, error: "sync_unavailable", pointsAwarded: 0, streak: 0, shieldUsed: false };
    }
    const claims = synced.claims;
    const last = claims[claims.length - 1];
    if (last && last.localDate === today) {
      return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: last.streak, shieldUsed: false };
    }
    let streak = last && last.localDate === shiftLocalDate(today, -1) ? last.streak + 1 : 1;
    // A held streak shield would keep the streak going over exactly
    // one missed day. The shield is only PEEKED here — it is
    // consumed below, after the claim is safely recorded, so a
    // claim that loses the two-device race never burns a shield
    // for nothing (the hosted edition's rule).
    let shieldUsed = false;
    if (streak === 1 && last && last.localDate === shiftLocalDate(today, -2)) {
      const purchases = loadPurchases(session.userId);
      if (purchases.some((p) => p.itemId === "streak_shield" && !p.used)) {
        streak = last.streak + 1;
        shieldUsed = true;
      }
    }
    const points = rewardPointsForStreakLocal(streak);
    // THE EXACTLY-ONCE GATE. When the atomic claim table exists,
    // the claim IS this one insert: Postgres' unique (user_id,
    // local_date) constraint lets exactly one device in — a second
    // device tapping in the same second is refused by the database
    // itself and answered 'already_claimed', and an insert whose
    // outcome cannot be settled awards nothing. While the table
    // does not exist yet ('no_table'), the claim falls through to
    // the layer-2 record: the forced merge above plus the awaited,
    // verified mirror write below.
    if (claimTableState !== "missing") {
      const outcome = await insertAtomicClaim(session, { localDate: today, streak, points });
      if (outcome === "already") {
        const fresh = await syncRewardClaims(session, true);
        const winner = fresh.claims.find((c) => c.localDate === today);
        return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: winner?.streak ?? streak, shieldUsed: false };
      }
      if (outcome === "unavailable") {
        return { ok: false, error: "sync_unavailable", pointsAwarded: 0, streak: 0, shieldUsed: false };
      }
    }
    // The day is this device's — recorded atomically above, or
    // about to be mirrored below. Only now is the peeked shield
    // consumed and the day written into the local calendar.
    if (shieldUsed) {
      const purchases = loadPurchases(session.userId);
      const idx = purchases.findIndex((p) => p.itemId === "streak_shield" && !p.used);
      if (idx >= 0) {
        purchases[idx] = { ...purchases[idx]!, used: true };
        savePurchases(session.userId, purchases);
      }
    }
    claims.push({ localDate: today, streak, points });
    saveRewardClaims(session.userId, claims);
    // Awaited, verified shared write (see awardRewardClaimPoints):
    // the claim is only reported once the record other devices
    // check actually exists.
    const awarded = await awardRewardClaimPoints(session, {
      points, ref: `rewardbox:${today}`, localDate: today,
    });
    return { ok: true, error: null, pointsAwarded: awarded, streak, shieldUsed };
  },

  // ----- seasonal challenges -----
  getSeason: async (args: Args) => {
    const empty = { ok: false, active: null, next: null, tasks: [], allDone: false, certClaimed: false, certs: [] };
    const session = await currentSession();
    if (!session) return empty;
    const today = todayArg(args);
    const { active, next } = seasonForLocal(today);
    const certs = loadSeasonCerts(session.userId).map((c) => ({
      seasonId: c.seasonId, serial: c.serial, createdAt: c.createdAt,
    }));
    let tasks: { id: string; target: number; reward: number; progress: number; claimed: boolean }[] = [];
    let allDone = false;
    let certClaimed = false;
    if (active) {
      const progress = seasonProgressLocal(session.userId, active.start, active.end < today ? active.end : today);
      const refs = loadPoolRefs(session.userId);
      tasks = SEASON_TASK_DEFS_LOCAL.map((def) => ({
        id: def.id,
        target: def.target,
        reward: def.reward,
        progress: Math.min(progress.get(def.id) ?? 0, def.target),
        claimed: typeof refs[`season:${active.id}:${def.id}`] === "number",
      }));
      allDone = tasks.every((tk) => tk.progress >= tk.target);
      certClaimed = certs.some((c) => c.seasonId === active.id);
    }
    return {
      ok: true,
      active: active ? { id: active.id, key: active.key, start: active.start, end: active.end, daysLeft: daysBetweenLocal(today, active.end) } : null,
      next: next ? { id: next.id, key: next.key, start: next.start, end: next.end, daysUntil: daysBetweenLocal(today, next.start) } : null,
      tasks,
      allDone,
      certClaimed,
      certs,
    };
  },
  claimSeasonTask: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
    const today = todayArg(args);
    const { active } = seasonForLocal(today);
    if (!active) return { ok: false, error: "no_active_season", pointsAwarded: 0 };
    const def = SEASON_TASK_DEFS_LOCAL.find((d) => d.id === str(args.taskId));
    if (!def) return { ok: false, error: "task_not_found", pointsAwarded: 0 };
    const progress = seasonProgressLocal(session.userId, active.start, today);
    if ((progress.get(def.id) ?? 0) < def.target) return { ok: false, error: "task_incomplete", pointsAwarded: 0 };
    const ref = `season:${active.id}:${def.id}`;
    const refs = loadPoolRefs(session.userId);
    if (typeof refs[ref] === "number") return { ok: false, error: "already_claimed", pointsAwarded: 0 };
    const awarded = awardPoolPoints(session, {
      gameType: "season", points: def.reward, ref, subject: "season", localDate: today,
    });
    return { ok: true, error: null, pointsAwarded: awarded };
  },
  claimSeasonCertificate: async (args: Args) => {
    const fail = { ok: false, serial: null as number | null };
    const session = await currentSession();
    if (!session) return { ...fail, error: "unauthorized" };
    const today = todayArg(args);
    const { active } = seasonForLocal(today);
    if (!active) return { ...fail, error: "no_active_season" };
    const progress = seasonProgressLocal(session.userId, active.start, today);
    const allDone = SEASON_TASK_DEFS_LOCAL.every((def) => (progress.get(def.id) ?? 0) >= def.target);
    if (!allDone) return { ...fail, error: "season_incomplete" };
    const certs = loadSeasonCerts(session.userId);
    if (certs.some((c) => c.seasonId === active.id)) return { ...fail, error: "already_claimed" };
    const serial = numericIdOf(`${session.userId}:season:${active.id}`);
    certs.push({ seasonId: active.id, serial, createdAt: new Date().toISOString() });
    saveSeasonCerts(session.userId, certs);
    // Also register it in the shared certificate store so it appears
    // in «شهاداتي» like the hosted edition's season certificates.
    const issued = loadCerts(session.userId);
    const kind = `season:${active.id}`;
    if (!issued[kind]) {
      issued[kind] = {
        issuedAt: new Date().toISOString(),
        serial: `EMT-${numericIdOf(session.userId)}-${Object.keys(issued).length + 1}`,
      };
      saveCerts(session.userId, issued);
    }
    return { ok: true, error: null, serial };
  },

  // ----- notifications -----
  getNotifications: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, unread: 0, items: [] };
    await materializeNotifications(session, todayArg(args));
    const rows = loadNotifications(session.userId);
    return {
      ok: true,
      unread: rows.filter((r) => !r.read).length,
      items: rows.slice(0, 50).map((r) => ({
        id: r.id, kind: r.kind, ref: r.ref, meta: r.meta, read: r.read, createdAt: r.createdAt,
      })),
    };
  },
  markNotificationsRead: async () => {
    const session = await currentSession();
    if (!session) return { ok: false };
    const rows = loadNotifications(session.userId);
    for (const r of rows) r.read = true;
    saveNotifications(session.userId, rows);
    return { ok: true };
  },
});

// ---------- live contests + weekly tournament (Supabase Realtime) ----------
//
// The realtime social module (realtimeSocial.ts) runs the Pages
// edition's contests and tournament over broadcast channels; these
// handlers only build the caller's public player card, register the
// points/notification hooks (the same pool + dedupe refs as every
// other award), and forward to it.

async function socialPlayer(session: SbSession): Promise<import("./realtimeSocial").SocialPlayer> {
  const profile = await fetchProfile(session);
  const pub = profile ? toPublicUser(session, profile) : null;
  const remote = await fetchRemoteTotals(session);
  const totalPoints = Math.max(
    loadGameResults(session.userId).reduce((s, r) => s + r.points, 0),
    remote.gamePoints,
  );
  return {
    userId: session.userId,
    numId: numericIdOf(session.userId),
    name: profile?.name ?? "",
    avatarPreset: pub?.avatarPreset ?? null,
    points: totalPoints,
    level: effectiveLevelOf(overridesFor(session.userId).level, totalPoints),
    rankTier: rankTierOf(totalPoints),
    grade: profile?.grade ?? null,
  };
}

function registerSocialHooks(session: SbSession): void {
  // Lazy import to avoid a module cycle (realtimeSocial imports only
  // supabasePublic + staticBanks); setting the hooks is idempotent.
  void import("./realtimeSocial").then(({ setSocialHooks }) => {
    setSocialHooks({
      award: (a) => {
        awardPoolPoints(session, {
          gameType: a.gameType,
          points: a.points,
          ref: a.ref,
          subject: a.subject,
          correct: a.correct ?? 0,
          total: a.total ?? 0,
          localDate: a.localDate,
        });
      },
      notify: (kind, ref, meta) => pushNotification(session.userId, kind, ref, meta ?? {}),
      today: () => new Date().toISOString().slice(0, 10),
    });
  });
}

Object.assign(handlers, {
  createContest: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtCreateContest } = await import("./realtimeSocial");
    return rtCreateContest(await socialPlayer(session), str(args.bankId));
  },
  listContests: async () => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtListContests } = await import("./realtimeSocial");
    return rtListContests(await socialPlayer(session));
  },
  joinContest: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtJoinContest } = await import("./realtimeSocial");
    return rtJoinContest(await socialPlayer(session), num(args.contestId));
  },
  leaveContest: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtLeaveContest } = await import("./realtimeSocial");
    return rtLeaveContest(await socialPlayer(session), num(args.contestId));
  },
  startContest: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtStartContest } = await import("./realtimeSocial");
    return rtStartContest(await socialPlayer(session), num(args.contestId));
  },
  getContest: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtGetContest } = await import("./realtimeSocial");
    return rtGetContest(await socialPlayer(session), num(args.contestId));
  },
  submitContestAnswer: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtSubmitContestAnswer } = await import("./realtimeSocial");
    return rtSubmitContestAnswer(await socialPlayer(session), num(args.contestId), num(args.qIndex), num(args.chosen), num(args.elapsedMs));
  },
  getTournament: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtGetTournament } = await import("./realtimeSocial");
    const weekStart = typeof args.weekStart === "string" ? args.weekStart : undefined;
    return rtGetTournament(await socialPlayer(session), todayArg(args), weekStart);
  },
  joinTournament: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtJoinTournament } = await import("./realtimeSocial");
    return rtJoinTournament(await socialPlayer(session), todayArg(args));
  },
  getTournamentMatch: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtGetTournamentMatch } = await import("./realtimeSocial");
    return rtGetTournamentMatch(await socialPlayer(session), num(args.matchId), todayArg(args));
  },
  submitTournamentAnswer: async (args: Args) => {
    const session = await requireSession();
    registerSocialHooks(session);
    const { rtSubmitTournamentAnswer } = await import("./realtimeSocial");
    return rtSubmitTournamentAnswer(await socialPlayer(session), num(args.matchId), num(args.qIndex), num(args.chosen), num(args.elapsedMs), todayArg(args));
  },
});

// ---------- friends, challenges, teams, team battles, exam challenges, community ----------
//
// The persistent social features cannot live on presence/broadcast:
// a friend request, a team roster or a community question must
// survive both students being offline at different times and sync
// across devices. They therefore live in dedicated Supabase tables
// (supabase/social-tables.sql — the owner runs that file ONCE in the
// Supabase SQL editor; PUBLISHING.md prints it in full). Until the
// tables exist, read actions answer with honest empty states and
// writes answer `social_setup_required`, so nothing crashes or
// hangs. The LIVE games behind friend challenges (duels, word
// races, board matches) still run over Realtime via realtimePeers /
// realtimeMatch; only the invitation records are rows here.
//
// Rules mirror the hosted edition exactly, including the
// anti-farming ones: adding a friend pays nothing, friend matches
// pay 0, exam challenges never pay, and the pinned best answer pays
// its author 15 points exactly once (the `best_awarded` flag on the
// answer row is the cross-device dedupe).

const SOCIAL_SETUP_ERROR = "social_setup_required";

type SbRow = Record<string, unknown>;

interface TableResult { ok: boolean; status: number; rows: SbRow[]; missing: boolean }

function isMissingTable(status: number, body: unknown): boolean {
  if (status === 404) return true;
  const b = body as { code?: unknown; message?: unknown } | null;
  if (b && b.code === "PGRST205") return true;
  // 42501 permission denied: the table exists but the one-time SQL
  // grants were never run (the 2026-12-27 friend-request bug) — the
  // same "setup required" state as a missing table, so the student
  // sees the specific activation message instead of a generic error.
  if (b && b.code === "42501") return true;
  return typeof b?.message === "string"
    && (b.message.includes("does not exist") || b.message.includes("permission denied"));
}

async function sbTable(session: SbSession, table: string, query: string): Promise<TableResult> {
  try {
    const res = await sbFetch(`/rest/v1/${table}?${query}`, { method: "GET" }, session.accessToken);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      rows: Array.isArray(res.body) ? (res.body as SbRow[]) : [],
      missing: isMissingTable(res.status, res.body),
    };
  } catch {
    return { ok: false, status: 0, rows: [], missing: false };
  }
}

async function sbInsertRows(session: SbSession, table: string, body: Record<string, unknown> | Record<string, unknown>[]): Promise<TableResult> {
  try {
    const res = await sbFetch(`/rest/v1/${table}`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(body),
    }, session.accessToken);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      rows: Array.isArray(res.body) ? (res.body as SbRow[]) : [],
      missing: isMissingTable(res.status, res.body),
    };
  } catch {
    return { ok: false, status: 0, rows: [], missing: false };
  }
}

async function sbPatchRows(session: SbSession, table: string, query: string, body: Record<string, unknown>): Promise<TableResult> {
  try {
    const res = await sbFetch(`/rest/v1/${table}?${query}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(body),
    }, session.accessToken);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      rows: Array.isArray(res.body) ? (res.body as SbRow[]) : [],
      missing: isMissingTable(res.status, res.body),
    };
  } catch {
    return { ok: false, status: 0, rows: [], missing: false };
  }
}

async function sbDeleteRows(session: SbSession, table: string, query: string): Promise<TableResult> {
  try {
    const res = await sbFetch(`/rest/v1/${table}?${query}`, { method: "DELETE" }, session.accessToken);
    return { ok: res.status >= 200 && res.status < 300, status: res.status, rows: [], missing: isMissingTable(res.status, res.body) };
  } catch {
    return { ok: false, status: 0, rows: [], missing: false };
  }
}

/** The server's personEntry, rebuilt from the shared profile +
 *  totals: game-pool points, the effective level and the all-time
 *  rank tier. My own totals merge this device's rows (max per
 *  component) like everywhere else in this edition. */
interface PersonEntry {
  userId: number; name: string; avatarPreset: string | null; avatarUrl: string | null;
  profileStyle: string | null; rankTier: RankTier; level: number; points: number;
  isAdmin: boolean;
}

function personEntryFrom(
  session: SbSession,
  uuid: string,
  profiles: Map<string, SbProfileRow>,
  totals: Map<string, AccountTotals>,
): PersonEntry | null {
  const p = profiles.get(uuid);
  if (!p) return null;
  const t = totals.get(uuid);
  let gamePoints = t?.gamePoints ?? 0;
  let correct = t?.correctAnswers ?? 0;
  if (uuid === session.userId) {
    gamePoints = Math.max(gamePoints, loadGameResults(uuid).reduce((s, r) => s + r.points, 0));
    correct = Math.max(correct, loadAttempts(uuid).reduce((s, r) => s + r.correct, 0));
  }
  const rank = rankInfoFromTotals(uuid, gamePoints, correct);
  const extras = loadExtras(uuid);
  // My own card always reflects this device's extras (freshest —
  // the sync keeps them equal to the shared state). Everyone else's
  // card comes from their shared profile-row state when they have
  // synced one, so a friend's picture shows even on a device they
  // never signed in on; the local-extras fallback covers accounts
  // that never synced (and the pre-SQL world entirely).
  const isMe = uuid === session.userId;
  const useShared = !isMe && p.avatarKnown;
  const avatarPreset = useShared ? p.avatarPreset : extras.avatarPreset;
  const avatarPhoto = useShared ? p.avatarPhoto : extras.avatarPhoto;
  return {
    userId: numericIdOf(uuid),
    name: p.full_name,
    avatarPreset,
    avatarUrl: avatarPreset === "custom" ? avatarPhoto : null,
    profileStyle: useShared ? p.profileStyle : extras.profileStyle,
    rankTier: rank.tier,
    level: effectiveLevelOf(rank.levelOverride, gamePoints),
    points: gamePoints,
    isAdmin: p.role === "admin",
  };
}

async function profilesById(session: SbSession): Promise<Map<string, SbProfileRow>> {
  const rows = await fetchAllProfiles(session);
  return new Map(rows.map((p) => [p.id, p]));
}

const friendSetCache = new Map<string, { at: number; set: Set<string> }>();

async function friendUuids(session: SbSession, fresh = false): Promise<Set<string>> {
  // The 30s cache exists for gameplay anti-farming checks, where a
  // slightly stale answer is harmless. List/mutation reads pass
  // `fresh`: a friend accepting on ANOTHER device cannot invalidate
  // this device's cache, and the friends screen must never show a
  // stale empty list right after someone accepted.
  const cached = friendSetCache.get(session.userId);
  if (!fresh && cached && Date.now() - cached.at < 30_000) return cached.set;
  const res = await sbTable(session, "friendships", `select=friend_id&user_id=eq.${session.userId}&limit=500`);
  const set = new Set(res.rows.map((r) => str(r.friend_id)).filter(Boolean));
  friendSetCache.set(session.userId, { at: Date.now(), set });
  return set;
}

function invalidateFriendCache(userId: string): void {
  friendSetCache.delete(userId);
}

async function areFriendsSb(session: SbSession, otherUuid: string): Promise<boolean> {
  const set = await friendUuids(session);
  return set.has(otherUuid);
}

/** Registers the realtimePeers hooks (duels / word races / study
 *  rooms): the same pool + dedupe refs as every other award, the
 *  device notification store, and the friendships table for the
 *  anti-farming friend check. Idempotent; safe to call per action. */
function registerPeerHooks(session: SbSession): void {
  void import("./realtimePeers").then(({ setPeerHooks }) => {
    setPeerHooks({
      award: (a) => awardPoolPoints(session, {
        gameType: a.gameType,
        points: a.points,
        ref: a.ref,
        subject: a.subject,
        correct: a.correct ?? 0,
        total: a.total ?? 0,
        localDate: a.localDate,
      }),
      notify: (kind, ref, meta) => pushNotification(session.userId, kind, ref, meta ?? {}),
      today: () => new Date().toISOString().slice(0, 10),
      isFriend: (otherUuid) => areFriendsSb(session, otherUuid),
      pointsForRef: (ref) => {
        const v = loadPoolRefs(session.userId)[ref];
        return typeof v === "number" ? v : null;
      },
    });
  });
}

/** Social notifications derived from the shared tables on read (the
 *  recipient's device materializes them locally, deduped by ref —
 *  the same pattern as the reward/quest notifications). Never
 *  throws: the tables may not exist yet. */
async function materializeSocialNotifications(session: SbSession): Promise<void> {
  try {
    const me = session.userId;
    const [reqs, challenges, examChallenges, profiles] = await Promise.all([
      sbTable(session, "friend_requests", `select=id,from_user&to_user=eq.${me}&status=eq.pending&limit=50`),
      sbTable(session, "game_challenges", `select=id,from_user,kind&to_user=eq.${me}&status=eq.pending&limit=50`),
      sbTable(session, "exam_challenges", `select=id,challenger_id&opponent_id=eq.${me}&status=eq.active&limit=50`),
      profilesById(session),
    ]);
    const nameOf = (uuid: string) => profiles.get(uuid)?.full_name ?? "";
    for (const r of reqs.rows) {
      pushNotification(me, "friend", `friendreq:${num(r.id)}`, { name: nameOf(str(r.from_user)), requestId: String(num(r.id)) });
    }
    for (const c of challenges.rows) {
      pushNotification(me, "challenge", `challenge:${num(c.id)}`, { name: nameOf(str(c.from_user)), gameKind: str(c.kind) });
    }
    for (const c of examChallenges.rows) {
      pushNotification(me, "challenge", `examchallenge:${num(c.id)}`, { name: nameOf(str(c.challenger_id)), gameKind: "exam" });
    }
  } catch { /* tables missing or offline — notifications stay as they are */ }
}

Object.assign(handlers, {
  // ----- friends (الأصدقاء) -----
  getFriends: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, me: null, myCode: "", friends: [] };
    // My own row must exist for my code to be findable by friends.
    await ensureOwnProfile(session);
    const [profiles, totals, friendIds] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      friendUuids(session, true),
    ]);
    const myEntry = personEntryFrom(session, session.userId, profiles, totals);
    const meBlock = myEntry
      ? { ...myEntry, linkCode: linkCodeOf(session.userId) }
      : null;
    const friends = [...friendIds]
      .map((uuid) => personEntryFrom(session, uuid, profiles, totals))
      .filter((e): e is PersonEntry => e !== null)
      .sort((a, b) => b.points - a.points);
    return { ok: true, me: meBlock, myCode: linkCodeOf(session.userId), friends };
  },

  addFriend: async (args: Args) => {
    const session = await requireSession();
    const fail = (error: string) => ({ ok: false, error, pointsAwarded: 0, outcome: null, friend: null });
    const code = str(args.code).trim().toUpperCase();
    if (code.length < 4) return fail("user_not_found");
    if (code === linkCodeOf(session.userId)) return fail("cannot_add_self");
    await ensureOwnProfile(session);
    const [profiles, totals] = await Promise.all([profilesById(session), fetchAccountTotals(session)]);
    const target = [...profiles.values()].find((p) => linkCodeOf(p.id) === code);
    if (!target) return fail("user_not_found");
    if (target.id === session.userId) return fail("cannot_add_self");
    const friendEntry = personEntryFrom(session, target.id, profiles, totals);
    const friends = await friendUuids(session, true);
    if (friends.has(target.id)) return fail("already_friends");
    const [outgoing, incoming] = await Promise.all([
      sbTable(session, "friend_requests", `select=id&from_user=eq.${session.userId}&to_user=eq.${target.id}&status=eq.pending&limit=1`),
      sbTable(session, "friend_requests", `select=id&from_user=eq.${target.id}&to_user=eq.${session.userId}&status=eq.pending&limit=1`),
    ]);
    if (outgoing.missing || incoming.missing) return fail(SOCIAL_SETUP_ERROR);
    if (!outgoing.ok || !incoming.ok) return fail("invite_failed");
    if (outgoing.rows.length > 0) return fail("already_invited");
    if (incoming.rows.length > 0) {
      // They had already invited me: adding them back accepts their
      // request — the two become friends at once.
      const reqId = num(incoming.rows[0]!.id);
      await sbPatchRows(session, "friend_requests", `id=eq.${reqId}`, { status: "accepted" });
      const ins = await sbInsertRows(session, "friendships", [
        { user_id: session.userId, friend_id: target.id },
        { user_id: target.id, friend_id: session.userId },
      ]);
      if (!ins.ok) return fail(ins.missing ? SOCIAL_SETUP_ERROR : "invite_failed");
      invalidateFriendCache(session.userId);
      return { ok: true, error: null, pointsAwarded: 0, outcome: "friends", friend: friendEntry };
    }
    const ins = await sbInsertRows(session, "friend_requests", {
      from_user: session.userId, to_user: target.id, status: "pending",
    });
    if (!ins.ok) return fail(ins.missing ? SOCIAL_SETUP_ERROR : "invite_failed");
    return { ok: true, error: null, pointsAwarded: 0, outcome: "invited", friend: friendEntry };
  },

  getFriendRequests: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, incoming: [], outgoing: [] };
    const [profiles, totals, incoming, outgoing] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      sbTable(session, "friend_requests", `select=id,from_user,created_at&to_user=eq.${session.userId}&status=eq.pending&order=created_at.desc&limit=100`),
      sbTable(session, "friend_requests", `select=id,to_user,created_at&from_user=eq.${session.userId}&status=eq.pending&order=created_at.desc&limit=100`),
    ]);
    const toItem = (r: SbRow, uuid: string) => {
      const person = personEntryFrom(session, uuid, profiles, totals);
      if (!person) return null;
      return { requestId: num(r.id), person, createdAt: str(r.created_at) || new Date().toISOString() };
    };
    return {
      ok: true,
      incoming: incoming.rows.map((r) => toItem(r, str(r.from_user))).filter((x) => x !== null),
      outgoing: outgoing.rows.map((r) => toItem(r, str(r.to_user))).filter((x) => x !== null),
    };
  },

  respondFriendRequest: async (args: Args) => {
    const session = await requireSession();
    const requestId = num(args.requestId);
    const res = await sbTable(session, "friend_requests", `select=id,from_user&to_user=eq.${session.userId}&id=eq.${requestId}&status=eq.pending&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    const req = res.rows[0];
    if (!req) return { ok: false, error: "request_not_found" };
    const sender = str(req.from_user);
    if (args.accept === true) {
      await sbPatchRows(session, "friend_requests", `id=eq.${requestId}`, { status: "accepted" });
      const ins = await sbInsertRows(session, "friendships", [
        { user_id: session.userId, friend_id: sender },
        { user_id: sender, friend_id: session.userId },
      ]);
      if (!ins.ok && !ins.missing) return { ok: false, error: "invite_failed" };
      invalidateFriendCache(session.userId);
    } else {
      await sbPatchRows(session, "friend_requests", `id=eq.${requestId}`, { status: "declined" });
    }
    return { ok: true, error: null };
  },

  cancelFriendRequest: async (args: Args) => {
    const session = await requireSession();
    const requestId = num(args.requestId);
    const res = await sbTable(session, "friend_requests", `select=id&from_user=eq.${session.userId}&id=eq.${requestId}&status=eq.pending&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    if (res.rows.length === 0) return { ok: false, error: "request_not_found" };
    await sbPatchRows(session, "friend_requests", `id=eq.${requestId}`, { status: "cancelled" });
    return { ok: true, error: null };
  },

  removeFriend: async (args: Args) => {
    const session = await requireSession();
    const targetNum = num(args.userId);
    const profiles = await profilesById(session);
    const target = [...profiles.values()].find((p) => numericIdOf(p.id) === targetNum);
    if (!target) return { ok: false, error: "user_not_found" };
    await sbDeleteRows(session, "friendships", `user_id=eq.${session.userId}&friend_id=eq.${target.id}`);
    await sbDeleteRows(session, "friendships", `user_id=eq.${target.id}&friend_id=eq.${session.userId}`);
    invalidateFriendCache(session.userId);
    return { ok: true, error: null };
  },

  // ----- direct game challenges between friends (تحديات الأصدقاء) -----
  sendChallenge: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const kind = str(args.kind);
    const targetNum = num(args.toUserId);
    const profiles = await profilesById(session);
    const target = [...profiles.values()].find((p) => numericIdOf(p.id) === targetNum);
    if (!target) return { ok: false, error: "user_not_found", challengeId: null };
    if (!(await areFriendsSb(session, target.id))) return { ok: false, error: "not_friends", challengeId: null };
    let refId = 0;
    let refCode = "";
    let game: string | null = null;
    let bankId: string | null = null;
    if (kind === "duel") {
      bankId = str(args.bankId);
      const { rtCreateDuel } = await import("./realtimePeers");
      const created = await rtCreateDuel(await socialPlayer(session), bankId);
      if (!created.ok || created.duelId === null || !created.code) return { ok: false, error: created.error ?? "challenge_failed", challengeId: null };
      refId = created.duelId;
      refCode = created.code;
    } else if (kind === "wordrace") {
      const { rtCreateWordRace } = await import("./realtimePeers");
      const created = await rtCreateWordRace(await socialPlayer(session));
      if (!created.ok || created.raceId === null || !created.code) return { ok: false, error: created.error ?? "challenge_failed", challengeId: null };
      refId = created.raceId;
      refCode = created.code;
    } else if (kind === "board") {
      game = str(args.game);
      const { rtCreateMatch } = await import("./realtimeMatch");
      const created = await rtCreateMatch(await rtPlayer(), game as import("../../server/src/boardgames").BoardGameKind);
      if (!created.ok || created.matchId === null || !created.code) return { ok: false, error: created.error ?? "challenge_failed", challengeId: null };
      refId = created.matchId;
      refCode = created.code;
    } else {
      return { ok: false, error: "invalid_kind", challengeId: null };
    }
    const ins = await sbInsertRows(session, "game_challenges", {
      from_user: session.userId, to_user: target.id, kind,
      ref_id: refId, ref_code: refCode, game, bank_id: bankId, status: "pending",
    });
    if (!ins.ok || !ins.rows[0]) {
      return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "challenge_failed", challengeId: null };
    }
    return { ok: true, error: null, challengeId: num(ins.rows[0].id) };
  },

  getChallenges: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, incoming: [], outgoing: [] };
    registerPeerHooks(session);
    const me = session.userId;
    // Reconcile challenges I sent that were declined/cancelled: the
    // underlying live game is mine to close (the server cancels it).
    const doneRes = await sbTable(session, "game_challenges",
      `select=id,kind,ref_id,ref_code&from_user=eq.${me}&status=in.(declined,cancelled)&limit=50`);
    if (doneRes.ok) {
      const reconciled = readJson<number[]>(`${DATA_PREFIX}challenges.reconciled.${me}`, []);
      const fresh = doneRes.rows.filter((r) => !reconciled.includes(num(r.id)));
      if (fresh.length > 0) {
        const mePlayer = await socialPlayer(session);
        const { rtCloseChallengeEntity } = await import("./realtimePeers");
        const { rtLeaveMatch } = await import("./realtimeMatch");
        for (const r of fresh) {
          const kind = str(r.kind);
          if (kind === "duel" || kind === "race" || kind === "wordrace") {
            rtCloseChallengeEntity(mePlayer, kind === "duel" ? "duel" : "race", str(r.ref_code));
          } else if (kind === "board") {
            try { rtLeaveMatch(await rtPlayer(), num(r.ref_id)); } catch { /* not mine locally */ }
          }
          reconciled.push(num(r.id));
        }
        writeJson(`${DATA_PREFIX}challenges.reconciled.${me}`, reconciled.slice(-200));
      }
    }
    const [profiles, totals, incoming, outgoing] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      sbTable(session, "game_challenges", `select=*&to_user=eq.${me}&status=eq.pending&order=created_at.desc&limit=100`),
      sbTable(session, "game_challenges", `select=*&from_user=eq.${me}&status=eq.pending&order=created_at.desc&limit=100`),
    ]);
    // Sweep stale pending challenges (a waiting live game is bound
    // to its host's session; after a day it can never be joined).
    const staleBefore = Date.now() - 24 * 60 * 60 * 1000;
    const toItem = async (r: SbRow, otherUuid: string, direction: "incoming" | "outgoing") => {
      const person = personEntryFrom(session, otherUuid, profiles, totals);
      if (!person) return null;
      if (new Date(str(r.created_at)).getTime() < staleBefore) {
        await sbPatchRows(session, "game_challenges", `id=eq.${num(r.id)}&status=eq.pending`, { status: "cancelled" });
        return null;
      }
      return {
        challengeId: num(r.id),
        kind: str(r.kind),
        game: r.game === null ? null : str(r.game),
        bankId: r.bank_id === null ? null : str(r.bank_id),
        person,
        direction,
        createdAt: str(r.created_at) || new Date().toISOString(),
      };
    };
    const incomingItems = (await Promise.all(incoming.rows.map((r) => toItem(r, str(r.from_user), "incoming")))).filter((x) => x !== null);
    const outgoingItems = (await Promise.all(outgoing.rows.map((r) => toItem(r, str(r.to_user), "outgoing")))).filter((x) => x !== null);
    return { ok: true, incoming: incomingItems, outgoing: outgoingItems };
  },

  respondChallenge: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const challengeId = num(args.challengeId);
    const res = await sbTable(session, "game_challenges", `select=*&to_user=eq.${session.userId}&id=eq.${challengeId}&status=eq.pending&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, gameId: null, game: null };
    const row = res.rows[0];
    if (!row) return { ok: false, error: "challenge_not_found", gameId: null, game: null };
    const kind = str(row.kind);
    if (args.accept !== true) {
      await sbPatchRows(session, "game_challenges", `id=eq.${challengeId}`, { status: "declined" });
      return { ok: true, error: null, gameId: null, game: null };
    }
    const mePlayer = await socialPlayer(session);
    let gameId: number | null = null;
    let joinError: string | null = null;
    if (kind === "duel") {
      const { rtJoinDuel } = await import("./realtimePeers");
      const joined = await rtJoinDuel(mePlayer, str(row.ref_code));
      gameId = joined.duelId;
      joinError = joined.error;
    } else if (kind === "wordrace") {
      const { rtJoinWordRace } = await import("./realtimePeers");
      const joined = await rtJoinWordRace(mePlayer, str(row.ref_code));
      gameId = joined.raceId;
      joinError = joined.error;
    } else if (kind === "board") {
      const { rtJoinMatch } = await import("./realtimeMatch");
      const joined = await rtJoinMatch(await rtPlayer(), str(row.ref_code));
      gameId = joined.matchId;
      joinError = joined.error;
    }
    if (gameId === null) {
      await sbPatchRows(session, "game_challenges", `id=eq.${challengeId}`, { status: "cancelled" });
      return { ok: false, error: "challenge_expired", gameId: null, game: null };
    }
    void joinError;
    await sbPatchRows(session, "game_challenges", `id=eq.${challengeId}`, { status: "accepted" });
    return { ok: true, error: null, gameId, game: kind === "board" ? str(row.game) : null };
  },
});

// ---------- teams + team battles + exam challenges + community ----------

/** Weekly league points per account (the team score basis): game
 *  points that week + 2 × correct exam answers that week, from the
 *  shared rows' timestamps; my own week merges this device's exact
 *  local rows with max per component (same rule as the league). */
async function weeklyPointsByUser(session: SbSession, today: string): Promise<Map<string, number>> {
  const weekStart = mondayOf(today);
  const weekEnd = shiftLocalDate(weekStart, 6);
  const [gameRows, attemptRows] = await Promise.all([
    fetchAllRows(session, "game_results", "user_id,points,created_at"),
    fetchAllRows(session, "attempts", "user_id,score,created_at"),
  ]);
  const inRange = (createdAt: unknown) => {
    if (typeof createdAt !== "string") return false;
    const day = createdAt.slice(0, 10);
    return day >= weekStart && day <= weekEnd;
  };
  const byUser = new Map<string, { game: number; exam: number }>();
  const bump = (uuid: string, game: number, exam: number) => {
    const cur = byUser.get(uuid) ?? { game: 0, exam: 0 };
    cur.game += game;
    cur.exam += exam;
    byUser.set(uuid, cur);
  };
  for (const r of gameRows) if (inRange(r.created_at)) bump(str(r.user_id), num(r.points), 0);
  for (const r of attemptRows) if (inRange(r.created_at)) bump(str(r.user_id), 0, num(r.score) * LEAGUE_EXAM_POINT_PER_CORRECT);
  const localGame = loadGameResults(session.userId)
    .filter((r) => r.localDate >= weekStart && r.localDate <= weekEnd)
    .reduce((s, r) => s + r.points, 0);
  const localExam = loadAttempts(session.userId)
    .filter((a) => { const d = a.createdAt.slice(0, 10); return d >= weekStart && d <= weekEnd; })
    .reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
  const remoteMine = byUser.get(session.userId) ?? { game: 0, exam: 0 };
  byUser.set(session.userId, {
    game: Math.max(localGame, remoteMine.game),
    exam: Math.max(localExam, remoteMine.exam),
  });
  const out = new Map<string, number>();
  for (const [uuid, v] of byUser) out.set(uuid, v.game + v.exam);
  return out;
}

interface TeamRow { id: number; name: string; code: string; ownerId: string }

function teamRowOf(r: SbRow): TeamRow {
  return { id: num(r.id), name: str(r.name), code: str(r.code), ownerId: str(r.owner_id) };
}

async function myTeamRow(session: SbSession): Promise<{ team: TeamRow; memberRows: SbRow[] } | null> {
  const mine = await sbTable(session, "team_members", `select=team_id&user_id=eq.${session.userId}&limit=1`);
  if (!mine.ok || !mine.rows[0]) return null;
  const teamId = num(mine.rows[0].team_id);
  const [teamRes, members] = await Promise.all([
    sbTable(session, "teams", `select=*&id=eq.${teamId}&limit=1`),
    sbTable(session, "team_members", `select=user_id,created_at&team_id=eq.${teamId}&order=created_at.asc&limit=100`),
  ]);
  if (!teamRes.rows[0]) return null;
  return { team: teamRowOf(teamRes.rows[0]), memberRows: members.rows };
}

async function settleTeamBattleSb(session: SbSession, battle: SbRow): Promise<SbRow> {
  if (str(battle.status) !== "active") return battle;
  const battleId = num(battle.id);
  const teamA = num(battle.team_a_id);
  const teamB = num(battle.team_b_id);
  if (!teamB) return battle;
  const [membersA, membersB, playsRes] = await Promise.all([
    sbTable(session, "team_members", `select=user_id&team_id=eq.${teamA}&limit=100`),
    sbTable(session, "team_members", `select=user_id&team_id=eq.${teamB}&limit=100`),
    sbTable(session, "team_battle_plays", `select=*&battle_id=eq.${battleId}&limit=200`),
  ]);
  const plays = playsRes.rows;
  const playedA = new Set(plays.filter((p) => num(p.team_id) === teamA).map((p) => str(p.user_id)));
  const playedB = new Set(plays.filter((p) => num(p.team_id) === teamB).map((p) => str(p.user_id)));
  const deadlinePassed = battle.deadline_at !== null && Date.now() > new Date(str(battle.deadline_at)).getTime();
  const everyonePlayed =
    membersA.rows.length > 0 && membersB.rows.length > 0 &&
    membersA.rows.every((m) => playedA.has(str(m.user_id))) &&
    membersB.rows.every((m) => playedB.has(str(m.user_id)));
  if (!((playedA.size > 0 && playedB.size > 0) && (everyonePlayed || deadlinePassed))) return battle;
  const scoreOf = (teamId: number) => plays.filter((p) => num(p.team_id) === teamId).reduce((s, p) => s + num(p.score), 0);
  const correctOf = (teamId: number) => plays.filter((p) => num(p.team_id) === teamId).reduce((s, p) => s + num(p.correct), 0);
  const scoreA = scoreOf(teamA);
  const scoreB = scoreOf(teamB);
  const correctA = correctOf(teamA);
  const correctB = correctOf(teamB);
  let winnerTeamId: number | null = null;
  if (scoreA !== scoreB) winnerTeamId = scoreA > scoreB ? teamA : teamB;
  else if (correctA !== correctB) winnerTeamId = correctA > correctB ? teamA : teamB;
  // Claim the finish atomically: only the client whose PATCH still
  // sees status=active writes the awards.
  const claim = await sbPatchRows(session, "team_battles", `id=eq.${battleId}&status=eq.active`, {
    status: "finished",
    winner_team_id: winnerTeamId,
    finished_at: new Date().toISOString(),
  });
  if (!claim.ok || claim.rows.length === 0) {
    const fresh = await sbTable(session, "team_battles", `select=*&id=eq.${battleId}&limit=1`);
    return fresh.rows[0] ?? battle;
  }
  const today = new Date().toISOString().slice(0, 10);
  for (const play of plays) {
    const playTeam = num(play.team_id);
    const award = winnerTeamId === null ? 5 : playTeam === winnerTeamId ? 10 : 0;
    await sbPatchRows(session, "team_battle_plays", `id=eq.${num(play.id)}`, { awarded_points: award });
    if (award > 0) {
      await sbInsertRows(session, "game_results", { user_id: str(play.user_id), game: "teambattle", points: award });
      if (str(play.user_id) === session.userId) {
        awardPoolPoints(session, {
          gameType: "teambattle", points: award, ref: `teambattle:${battleId}:${session.userId}`,
          subject: str(battle.subject), localDate: today,
        });
      }
    } else if (str(play.user_id) === session.userId) {
      awardPoolPoints(session, {
        gameType: "teambattle", points: 0, ref: `teambattle:${battleId}:${session.userId}`,
        subject: str(battle.subject), localDate: today,
      });
    }
  }
  return claim.rows[0]!;
}

async function teamBattleBlock(session: SbSession, battle: SbRow, profiles: Map<string, SbProfileRow>): Promise<Record<string, unknown>> {
  const battleId = num(battle.id);
  const teamAId = num(battle.team_a_id);
  const teamBId = battle.team_b_id === null ? null : num(battle.team_b_id);
  const teamIds = teamBId === null ? [teamAId] : [teamAId, teamBId];
  const [teamsRes, membersRes, playsRes] = await Promise.all([
    sbTable(session, "teams", `select=*&id=in.(${teamIds.join(",")})`),
    sbTable(session, "team_members", `select=user_id,team_id,created_at&team_id=in.(${teamIds.join(",")})&order=created_at.asc&limit=200`),
    sbTable(session, "team_battle_plays", `select=*&battle_id=eq.${battleId}&limit=200`),
  ]);
  const totals = await fetchAccountTotals(session);
  const playsByUser = new Map(playsRes.rows.map((p) => [str(p.user_id), p]));
  const blockFor = (teamId: number) => {
    const team = teamsRes.rows.find((t) => num(t.id) === teamId);
    const memberRows = membersRes.rows.filter((m) => num(m.team_id) === teamId);
    const members = memberRows.map((m) => {
      const uuid = str(m.user_id);
      const play = playsByUser.get(uuid);
      return {
        person: personEntryFrom(session, uuid, profiles, totals),
        played: Boolean(play),
        score: play ? num(play.score) : null,
        correct: play ? num(play.correct) : null,
      };
    }).filter((m) => m.person !== null);
    return {
      team: team ? { id: teamId, name: str(team.name), code: str(team.code) } : { id: teamId, name: "", code: "" },
      members,
      totalScore: members.reduce((s, m) => s + (m.score ?? 0), 0),
      totalCorrect: members.reduce((s, m) => s + (m.correct ?? 0), 0),
      playedCount: members.filter((m) => m.played).length,
    };
  };
  const myPlay = playsByUser.get(session.userId);
  const myTeamId = membersRes.rows.find((m) => str(m.user_id) === session.userId)
    ? num(membersRes.rows.find((m) => str(m.user_id) === session.userId)!.team_id)
    : null;
  const status = str(battle.status);
  let questions: { q: string; options: string[] }[] = [];
  if (status === "active" && !myPlay) {
    const sampled = await sampleBank({ bankId: str(battle.bank_id), count: 10, seed: num(battle.seed) }).catch(() => ({ questions: [] as BankQuestion[] }));
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
  }
  return {
    id: battleId,
    bankId: str(battle.bank_id),
    stage: str(battle.stage),
    grade: str(battle.grade),
    subject: str(battle.subject),
    status,
    teamA: blockFor(teamAId),
    teamB: teamBId === null ? null : blockFor(teamBId),
    winnerTeamId: battle.winner_team_id === null ? null : num(battle.winner_team_id),
    myTeamId,
    myPlay: myPlay ? { score: num(myPlay.score), correct: num(myPlay.correct), awardedPoints: myPlay.awarded_points === null ? null : num(myPlay.awarded_points) } : null,
    canPlay: status === "active" && !myPlay && myTeamId !== null,
    questions,
    questionCount: 10,
    createdAt: str(battle.created_at) || new Date().toISOString(),
    startedAt: battle.started_at === null ? null : str(battle.started_at),
    deadlineAt: battle.deadline_at === null ? null : str(battle.deadline_at),
    finishedAt: battle.finished_at === null ? null : str(battle.finished_at),
  };
}

Object.assign(handlers, {
  // ----- teams (الفرق) -----
  getTeams: async (args: Args) => {
    const session = await currentSession();
    const empty = { ok: false, myTeam: null, leaderboard: [], joinable: [] };
    if (!session) return empty;
    const today = todayArg(args);
    const [profiles, totals, weekly, teamsRes, membersRes, mine] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      weeklyPointsByUser(session, today),
      sbTable(session, "teams", "select=*&limit=200"),
      sbTable(session, "team_members", "select=user_id,team_id,created_at&order=created_at.asc&limit=1000"),
      myTeamRow(session),
    ]);
    if (teamsRes.missing) return { ...empty, ok: true };
    const membersByTeam = new Map<number, SbRow[]>();
    for (const m of membersRes.rows) {
      const list = membersByTeam.get(num(m.team_id)) ?? [];
      list.push(m);
      membersByTeam.set(num(m.team_id), list);
    }
    const teamPoints = (teamId: number) =>
      (membersByTeam.get(teamId) ?? []).reduce((s, m) => s + (weekly.get(str(m.user_id)) ?? 0), 0);
    const summaries = teamsRes.rows.map((t) => {
      const team = teamRowOf(t);
      return { team, memberCount: (membersByTeam.get(team.id) ?? []).length, weeklyPoints: teamPoints(team.id) };
    }).sort((a, b) => b.weeklyPoints - a.weeklyPoints);
    const leaderboard = summaries.slice(0, 10).map((s, i) => ({
      rank: i + 1,
      teamId: s.team.id,
      name: s.team.name,
      memberCount: s.memberCount,
      weeklyPoints: s.weeklyPoints,
      isMine: mine?.team.id === s.team.id,
    }));
    const joinable = summaries
      .filter((s) => s.team.id !== mine?.team.id)
      .map((s) => ({ teamId: s.team.id, name: s.team.name, code: s.team.code, memberCount: s.memberCount, weeklyPoints: s.weeklyPoints }));
    let myTeam: Record<string, unknown> | null = null;
    if (mine) {
      const rankIdx = summaries.findIndex((s) => s.team.id === mine.team.id);
      myTeam = {
        id: mine.team.id,
        name: mine.team.name,
        code: mine.team.code,
        isOwner: mine.team.ownerId === session.userId,
        weeklyPoints: teamPoints(mine.team.id),
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
        members: mine.memberRows.map((m) => {
          const uuid = str(m.user_id);
          const person = personEntryFrom(session, uuid, profiles, totals);
          if (!person) return null;
          return { person, weeklyPoints: weekly.get(uuid) ?? 0, isOwner: mine.team.ownerId === uuid };
        }).filter((x) => x !== null),
      };
    }
    return { ok: true, myTeam, leaderboard, joinable };
  },

  createTeam: async (args: Args) => {
    const session = await requireSession();
    const name = str(args.name).trim();
    const mine = await sbTable(session, "team_members", `select=id&user_id=eq.${session.userId}&limit=1`);
    if (mine.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, teamId: null };
    if (mine.rows.length > 0) return { ok: false, error: "already_in_team", teamId: null };
    if (name.length < 2) return { ok: false, error: "invalid_name", teamId: null };
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let attempt = 0; attempt < 5 && !code; attempt++) {
      const candidate = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => alphabet[b % alphabet.length]).join("");
      const clash = await sbTable(session, "teams", `select=id&code=eq.${candidate}&limit=1`);
      if (clash.ok && clash.rows.length === 0) code = candidate;
    }
    if (!code) return { ok: false, error: "code_failed", teamId: null };
    const ins = await sbInsertRows(session, "teams", { name, code, owner_id: session.userId });
    if (!ins.ok || !ins.rows[0]) return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "team_failed", teamId: null };
    const teamId = num(ins.rows[0].id);
    const memberIns = await sbInsertRows(session, "team_members", { team_id: teamId, user_id: session.userId });
    if (!memberIns.ok) return { ok: false, error: "team_failed", teamId: null };
    return { ok: true, error: null, teamId };
  },

  joinTeam: async (args: Args) => {
    const session = await requireSession();
    const code = str(args.code).trim().toUpperCase();
    const mine = await sbTable(session, "team_members", `select=id&user_id=eq.${session.userId}&limit=1`);
    if (mine.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    if (mine.rows.length > 0) return { ok: false, error: "already_in_team" };
    const teamRes = await sbTable(session, "teams", `select=*&code=eq.${encodeURIComponent(code)}&limit=1`);
    if (teamRes.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    const team = teamRes.rows[0];
    if (!team) return { ok: false, error: "team_not_found" };
    const ins = await sbInsertRows(session, "team_members", { team_id: num(team.id), user_id: session.userId });
    if (!ins.ok) return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "team_not_found" };
    return { ok: true, error: null };
  },

  leaveTeam: async () => {
    const session = await requireSession();
    const mine = await myTeamRow(session);
    if (!mine) return { ok: false, error: "no_team" };
    await sbDeleteRows(session, "team_members", `team_id=eq.${mine.team.id}&user_id=eq.${session.userId}`);
    const remaining = mine.memberRows.filter((m) => str(m.user_id) !== session.userId);
    if (remaining.length === 0) {
      await sbDeleteRows(session, "teams", `id=eq.${mine.team.id}`);
    } else if (mine.team.ownerId === session.userId) {
      await sbPatchRows(session, "teams", `id=eq.${mine.team.id}`, { owner_id: str(remaining[0]!.user_id) });
    }
    return { ok: true, error: null };
  },

  // ----- team battles (معارك الفرق) -----
  createTeamBattle: async (args: Args) => {
    const session = await requireSession();
    const mine = await myTeamRow(session);
    if (!mine) return { ok: false, error: "no_team", battleId: null };
    const open = await sbTable(session, "team_battles",
      `select=id&or=(team_a_id.eq.${mine.team.id},team_b_id.eq.${mine.team.id})&status=in.(open,active)&limit=1`);
    if (open.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, battleId: null };
    if (open.rows.length > 0) return { ok: false, error: "team_busy", battleId: null };
    const bankId = str(args.bankId);
    const grade = bankId.split("-")[0] ?? "";
    const seedBytes = new Uint8Array(4);
    crypto.getRandomValues(seedBytes);
    const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
    const ins = await sbInsertRows(session, "team_battles", {
      team_a_id: mine.team.id, team_b_id: null, bank_id: bankId,
      stage: grade.replace(/[0-9]/g, ""), grade,
      subject: bankId.split("-").slice(1).join("-"),
      seed, created_by: session.userId, status: "open",
    });
    if (!ins.ok || !ins.rows[0]) return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "battle_failed", battleId: null };
    return { ok: true, error: null, battleId: num(ins.rows[0].id) };
  },

  listTeamBattles: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, open: [], mine: [] };
    const mine = await myTeamRow(session);
    const [openRes, mineRes, profiles] = await Promise.all([
      sbTable(session, "team_battles", "select=*&status=eq.open&order=created_at.desc&limit=50"),
      mine
        ? sbTable(session, "team_battles", `select=*&or=(team_a_id.eq.${mine.team.id},team_b_id.eq.${mine.team.id})&order=created_at.desc&limit=20`)
        : Promise.resolve({ ok: true, status: 200, rows: [] as SbRow[], missing: false }),
      profilesById(session),
    ]);
    if (openRes.missing) return { ok: true, open: [], mine: [] };
    const settled: SbRow[] = [];
    for (const b of mineRes.rows) settled.push(await settleTeamBattleSb(session, b));
    const openBlocks = [];
    for (const b of openRes.rows) {
      if (mine && num(b.team_a_id) === mine.team.id) continue;
      openBlocks.push(await teamBattleBlock(session, b, profiles));
    }
    const mineBlocks = [];
    for (const b of settled) mineBlocks.push(await teamBattleBlock(session, b, profiles));
    return { ok: true, open: openBlocks, mine: mineBlocks };
  },

  acceptTeamBattle: async (args: Args) => {
    const session = await requireSession();
    const battleId = num(args.battleId);
    const mine = await myTeamRow(session);
    if (!mine) return { ok: false, error: "no_team" };
    const res = await sbTable(session, "team_battles", `select=*&id=eq.${battleId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    const battle = res.rows[0];
    if (!battle) return { ok: false, error: "battle_not_found" };
    if (num(battle.team_a_id) === mine.team.id) return { ok: false, error: "own_battle" };
    if (str(battle.status) !== "open") return { ok: false, error: "battle_taken" };
    const busy = await sbTable(session, "team_battles",
      `select=id&or=(team_a_id.eq.${mine.team.id},team_b_id.eq.${mine.team.id})&status=in.(open,active)&limit=1`);
    if (busy.rows.length > 0) return { ok: false, error: "team_busy" };
    const now = new Date();
    const patch = await sbPatchRows(session, "team_battles", `id=eq.${battleId}&status=eq.open`, {
      team_b_id: mine.team.id,
      status: "active",
      started_at: now.toISOString(),
      deadline_at: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
    });
    if (!patch.ok || patch.rows.length === 0) return { ok: false, error: "battle_taken" };
    return { ok: true, error: null };
  },

  cancelTeamBattle: async (args: Args) => {
    const session = await requireSession();
    const battleId = num(args.battleId);
    const mine = await myTeamRow(session);
    if (!mine) return { ok: false, error: "no_team" };
    const res = await sbTable(session, "team_battles", `select=*&id=eq.${battleId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    const battle = res.rows[0];
    if (!battle) return { ok: false, error: "battle_not_found" };
    if (num(battle.team_a_id) !== mine.team.id || str(battle.status) !== "open") {
      return { ok: false, error: "not_your_battle" };
    }
    await sbPatchRows(session, "team_battles", `id=eq.${battleId}`, { status: "cancelled" });
    return { ok: true, error: null };
  },

  getTeamBattle: async (args: Args) => {
    const session = await requireSession();
    const battleId = num(args.battleId);
    const res = await sbTable(session, "team_battles", `select=*&id=eq.${battleId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, battle: null };
    if (!res.rows[0]) return { ok: false, error: "battle_not_found", battle: null };
    const settled = await settleTeamBattleSb(session, res.rows[0]);
    const profiles = await profilesById(session);
    return { ok: true, error: null, battle: await teamBattleBlock(session, settled, profiles) };
  },

  submitTeamBattlePlay: async (args: Args) => {
    const session = await requireSession();
    const battleId = num(args.battleId);
    const answers = Array.isArray(args.answers) ? args.answers.map((a) => num(a)) : [];
    const res = await sbTable(session, "team_battles", `select=*&id=eq.${battleId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, score: null, correct: null };
    const battle = res.rows[0];
    if (!battle) return { ok: false, error: "battle_not_found", score: null, correct: null };
    const settled = await settleTeamBattleSb(session, battle);
    if (str(settled.status) !== "active") return { ok: false, error: "battle_not_active", score: null, correct: null };
    const mine = await myTeamRow(session);
    if (!mine || (num(settled.team_a_id) !== mine.team.id && num(settled.team_b_id ?? -1) !== mine.team.id)) {
      return { ok: false, error: "not_your_battle", score: null, correct: null };
    }
    const existing = await sbTable(session, "team_battle_plays", `select=id&battle_id=eq.${battleId}&user_id=eq.${session.userId}&limit=1`);
    if (existing.rows.length > 0) return { ok: false, error: "already_played", score: null, correct: null };
    const sampled = await sampleBank({ bankId: str(settled.bank_id), count: 10, seed: num(settled.seed) }).catch(() => ({ questions: [] as BankQuestion[] }));
    let correct = 0;
    sampled.questions.forEach((q, i) => { if (answers[i] === q.answer) correct++; });
    const score = correct * 100;
    const ins = await sbInsertRows(session, "team_battle_plays", {
      battle_id: battleId, user_id: session.userId, team_id: mine.team.id,
      score, correct, total: 10,
    });
    if (!ins.ok) return { ok: false, error: "already_played", score: null, correct: null };
    await settleTeamBattleSb(session, settled);
    return { ok: true, error: null, score, correct };
  },

  // ----- exam challenges between friends (تحديات الامتحانات) -----
  createExamChallenge: async (args: Args) => {
    const session = await requireSession();
    const targetNum = num(args.toUserId);
    const profiles = await profilesById(session);
    const target = [...profiles.values()].find((p) => numericIdOf(p.id) === targetNum);
    if (!target) return { ok: false, error: "user_not_found", challengeId: null };
    if (!(await areFriendsSb(session, target.id))) return { ok: false, error: "not_friends", challengeId: null };
    const bankId = str(args.bankId);
    const topic = typeof args.topic === "string" && args.topic ? args.topic : null;
    const dupQuery = topic === null
      ? `select=id&bank_id=eq.${encodeURIComponent(bankId)}&topic=is.null&status=eq.active&or=(and(challenger_id.eq.${session.userId},opponent_id.eq.${target.id}),and(challenger_id.eq.${target.id},opponent_id.eq.${session.userId}))&limit=1`
      : `select=id&bank_id=eq.${encodeURIComponent(bankId)}&topic=eq.${encodeURIComponent(topic)}&status=eq.active&or=(and(challenger_id.eq.${session.userId},opponent_id.eq.${target.id}),and(challenger_id.eq.${target.id},opponent_id.eq.${session.userId}))&limit=1`;
    const dup = await sbTable(session, "exam_challenges", dupQuery);
    if (dup.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, challengeId: null };
    if (dup.rows[0]) return { ok: false, error: "already_active", challengeId: num(dup.rows[0].id) };
    const grade = bankId.split("-")[0] ?? "";
    const seedBytes = new Uint8Array(4);
    crypto.getRandomValues(seedBytes);
    const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
    const ins = await sbInsertRows(session, "exam_challenges", {
      bank_id: bankId, stage: grade.replace(/[0-9]/g, ""), grade,
      subject: bankId.split("-").slice(1).join("-"), topic, seed,
      challenger_id: session.userId, opponent_id: target.id, status: "active",
    });
    if (!ins.ok || !ins.rows[0]) return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "challenge_failed", challengeId: null };
    return { ok: true, error: null, challengeId: num(ins.rows[0].id) };
  },

  listExamChallenges: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, challenges: [] };
    const [profiles, totals, res] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      sbTable(session, "exam_challenges",
        `select=*&or=(challenger_id.eq.${session.userId},opponent_id.eq.${session.userId})&order=created_at.desc&limit=50`),
    ]);
    if (res.missing) return { ok: true, challenges: [] };
    const items = [];
    for (const row of res.rows) {
      const settled = await finishExamChallengeSb(session, row);
      items.push(await examChallengeBlock(session, settled, profiles, totals));
    }
    return { ok: true, challenges: items };
  },

  getExamChallenge: async (args: Args) => {
    const session = await requireSession();
    const challengeId = num(args.challengeId);
    const res = await sbTable(session, "exam_challenges", `select=*&id=eq.${challengeId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, challenge: null };
    const row = res.rows[0];
    if (!row || (str(row.challenger_id) !== session.userId && str(row.opponent_id) !== session.userId)) {
      return { ok: false, error: "challenge_not_found", challenge: null };
    }
    const settled = await finishExamChallengeSb(session, row);
    const [profiles, totals] = await Promise.all([profilesById(session), fetchAccountTotals(session)]);
    return { ok: true, error: null, challenge: await examChallengeBlock(session, settled, profiles, totals) };
  },

  submitExamChallengeAnswer: async (args: Args) => {
    const session = await requireSession();
    const challengeId = num(args.challengeId);
    const qIndex = num(args.qIndex);
    const chosen = num(args.chosen);
    const elapsedMs = Math.max(0, Math.min(num(args.elapsedMs), 20 * 60 * 1000));
    const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, myAnswered: 0, challengeFinished: false };
    const res = await sbTable(session, "exam_challenges", `select=*&id=eq.${challengeId}&limit=1`);
    if (res.missing) return { ...fail, error: SOCIAL_SETUP_ERROR };
    const row = res.rows[0];
    if (!row || (str(row.challenger_id) !== session.userId && str(row.opponent_id) !== session.userId)) {
      return { ...fail, error: "challenge_not_found" };
    }
    if (str(row.status) !== "active") return { ...fail, error: "challenge_not_active" };
    const sampled = await sampleBank({
      bankId: str(row.bank_id), count: 10, seed: num(row.seed),
      topic: row.topic === null ? undefined : str(row.topic),
    }).catch(() => ({ questions: [] as BankQuestion[] }));
    const question = sampled.questions[qIndex];
    if (!question) return { ...fail, error: "challenge_not_found" };
    const answersRes = await sbTable(session, "exam_challenge_answers",
      `select=*&challenge_id=eq.${challengeId}&user_id=eq.${session.userId}&order=q_index.asc&limit=20`);
    const existingAnswer = answersRes.rows.find((a) => num(a.q_index) === qIndex);
    if (existingAnswer) {
      const settled = await finishExamChallengeSb(session, row);
      return {
        ok: true, error: null,
        correct: num(existingAnswer.correct) === 1, correctAnswer: question.answer, explanation: question.why,
        myAnswered: answersRes.rows.length,
        challengeFinished: str(settled.status) === "finished",
      };
    }
    const correct = chosen === question.answer;
    const ins = await sbInsertRows(session, "exam_challenge_answers", {
      challenge_id: challengeId, user_id: session.userId, q_index: qIndex,
      chosen, correct: correct ? 1 : 0, elapsed_ms: elapsedMs,
    });
    if (!ins.ok) return { ...fail, error: ins.missing ? SOCIAL_SETUP_ERROR : "challenge_not_active" };
    const isChallenger = str(row.challenger_id) === session.userId;
    const myCount = answersRes.rows.length + 1;
    const myCorrect = answersRes.rows.reduce((s, a) => s + num(a.correct), 0) + (correct ? 1 : 0);
    await sbPatchRows(session, "exam_challenges", `id=eq.${challengeId}`,
      isChallenger
        ? { challenger_answered: myCount, challenger_correct: myCorrect }
        : { opponent_answered: myCount, opponent_correct: myCorrect });
    const fresh = await sbTable(session, "exam_challenges", `select=*&id=eq.${challengeId}&limit=1`);
    const settled = fresh.rows[0] ? await finishExamChallengeSb(session, fresh.rows[0]) : row;
    return {
      ok: true, error: null,
      correct, correctAnswer: question.answer, explanation: question.why,
      myAnswered: myCount,
      challengeFinished: str(settled.status) === "finished",
    };
  },

  closeExamChallenge: async (args: Args) => {
    const session = await requireSession();
    const challengeId = num(args.challengeId);
    const res = await sbTable(session, "exam_challenges", `select=*&id=eq.${challengeId}&limit=1`);
    if (res.missing) return { ok: false, error: SOCIAL_SETUP_ERROR };
    const row = res.rows[0];
    if (!row || (str(row.challenger_id) !== session.userId && str(row.opponent_id) !== session.userId)) {
      return { ok: false, error: "challenge_not_found" };
    }
    if (str(row.status) !== "active") return { ok: false, error: "challenge_not_active" };
    const otherAnswered = str(row.challenger_id) === session.userId ? num(row.opponent_answered) : num(row.challenger_answered);
    if (otherAnswered > 0) return { ok: false, error: "already_started" };
    await sbPatchRows(session, "exam_challenges", `id=eq.${challengeId}`, { status: "closed" });
    return { ok: true, error: null };
  },

  // ----- community Q&A (المجتمع) -----
  listCommunityQuestions: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { questions: [] };
    const bankFilter = typeof args.bankId === "string" && args.bankId ? `&bank_id=eq.${encodeURIComponent(args.bankId)}` : "";
    const [profiles, totals, res, answersRes] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      sbTable(session, "community_questions", `select=*${bankFilter}&order=created_at.desc&limit=120`),
      sbTable(session, "community_answers", "select=question_id,is_best&limit=2000"),
    ]);
    if (res.missing) return { questions: [] };
    const counts = new Map<number, { count: number; hasBest: boolean }>();
    for (const a of answersRes.rows) {
      const qid = num(a.question_id);
      const cur = counts.get(qid) ?? { count: 0, hasBest: false };
      cur.count++;
      if (num(a.is_best) === 1) cur.hasBest = true;
      counts.set(qid, cur);
    }
    const questions = res.rows.slice(0, 60).map((q) => {
      const author = personEntryFrom(session, str(q.user_id), profiles, totals);
      if (!author) return null;
      const c = counts.get(num(q.id)) ?? { count: 0, hasBest: false };
      return {
        id: num(q.id),
        bankId: str(q.bank_id),
        grade: str(q.grade),
        subject: str(q.subject),
        title: str(q.title),
        body: str(q.body),
        author,
        answerCount: c.count,
        hasBest: c.hasBest,
        mine: str(q.user_id) === session.userId,
        createdAt: str(q.created_at) || new Date().toISOString(),
      };
    }).filter((x) => x !== null);
    return { questions };
  },

  getCommunityQuestion: async (args: Args) => {
    const session = await requireSession();
    const questionId = num(args.questionId);
    const [profiles, totals, qRes, aRes] = await Promise.all([
      profilesById(session),
      fetchAccountTotals(session),
      sbTable(session, "community_questions", `select=*&id=eq.${questionId}&limit=1`),
      sbTable(session, "community_answers", `select=*&question_id=eq.${questionId}&order=created_at.asc&limit=200`),
    ]);
    if (qRes.missing) throw new Error("question_not_found");
    const q = qRes.rows[0];
    if (!q) throw new Error("question_not_found");
    const author = personEntryFrom(session, str(q.user_id), profiles, totals);
    if (!author) throw new Error("question_not_found");
    const answers = aRes.rows.map((a) => {
      const aAuthor = personEntryFrom(session, str(a.user_id), profiles, totals);
      if (!aAuthor) return null;
      return {
        id: num(a.id),
        body: str(a.body),
        author: aAuthor,
        isBest: num(a.is_best) === 1,
        mine: str(a.user_id) === session.userId,
        createdAt: str(a.created_at) || new Date().toISOString(),
      };
    }).filter((x) => x !== null)
      .sort((x, y) => (y.isBest ? 1 : 0) - (x.isBest ? 1 : 0) || x.createdAt.localeCompare(y.createdAt));
    return {
      question: {
        id: num(q.id),
        bankId: str(q.bank_id),
        grade: str(q.grade),
        subject: str(q.subject),
        title: str(q.title),
        body: str(q.body),
        author,
        mine: str(q.user_id) === session.userId,
        createdAt: str(q.created_at) || new Date().toISOString(),
        answers,
        canPin: str(q.user_id) === session.userId,
      },
    };
  },

  postCommunityQuestion: async (args: Args) => {
    const session = await requireSession();
    const bankId = str(args.bankId);
    const grade = bankId.split("-")[0] ?? "";
    const ins = await sbInsertRows(session, "community_questions", {
      user_id: session.userId, bank_id: bankId,
      stage: grade.replace(/[0-9]/g, ""), grade,
      subject: bankId.split("-").slice(1).join("-"),
      title: str(args.title).trim(), body: str(args.body).trim(),
    });
    if (!ins.ok || !ins.rows[0]) {
      return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "post_failed", questionId: null };
    }
    return { ok: true, error: null, questionId: num(ins.rows[0].id) };
  },

  postCommunityAnswer: async (args: Args) => {
    const session = await requireSession();
    const questionId = num(args.questionId);
    const qRes = await sbTable(session, "community_questions", `select=id&id=eq.${questionId}&limit=1`);
    if (qRes.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, answerId: null };
    if (!qRes.rows[0]) return { ok: false, error: "question_not_found", answerId: null };
    const ins = await sbInsertRows(session, "community_answers", {
      question_id: questionId, user_id: session.userId, body: str(args.body).trim(), is_best: 0,
      // Explicit, not just the column default: pinBestAnswer claims
      // the one-time +15 by patching rows where best_awarded is
      // still false, so the flag must be present from the start.
      best_awarded: false,
    });
    if (!ins.ok || !ins.rows[0]) {
      return { ok: false, error: ins.missing ? SOCIAL_SETUP_ERROR : "answer_failed", answerId: null };
    }
    return { ok: true, error: null, answerId: num(ins.rows[0].id) };
  },

  pinBestAnswer: async (args: Args) => {
    const session = await requireSession();
    const questionId = num(args.questionId);
    const answerId = num(args.answerId);
    const qRes = await sbTable(session, "community_questions", `select=*&id=eq.${questionId}&limit=1`);
    if (qRes.missing) return { ok: false, error: SOCIAL_SETUP_ERROR, pointsAwarded: 0 };
    const q = qRes.rows[0];
    if (!q) return { ok: false, error: "question_not_found", pointsAwarded: 0 };
    if (str(q.user_id) !== session.userId) return { ok: false, error: "not_your_question", pointsAwarded: 0 };
    const aRes = await sbTable(session, "community_answers", `select=*&id=eq.${answerId}&question_id=eq.${questionId}&limit=1`);
    const answer = aRes.rows[0];
    if (!answer) return { ok: false, error: "answer_not_found", pointsAwarded: 0 };
    if (str(answer.user_id) === session.userId) return { ok: false, error: "own_answer", pointsAwarded: 0 };
    await sbPatchRows(session, "community_answers", `question_id=eq.${questionId}&is_best=eq.1`, { is_best: 0 });
    await sbPatchRows(session, "community_answers", `id=eq.${answerId}`, { is_best: 1 });
    let pointsAwarded = 0;
    if (answer.best_awarded !== true) {
      // Exactly-once 15 points for the answer's author: claim the
      // flag first (only the claimer whose PATCH flips it pays out),
      // then write the shared game-results row their totals read.
      const claim = await sbPatchRows(session, "community_answers", `id=eq.${answerId}&best_awarded=eq.false`, { best_awarded: true });
      if (claim.ok && claim.rows.length > 0) {
        pointsAwarded = 15;
        await sbInsertRows(session, "game_results", { user_id: str(answer.user_id), game: "community", points: 15 });
        if (str(answer.user_id) === session.userId) {
          awardPoolPoints(session, {
            gameType: "community", points: 15, ref: `bestanswer:${answerId}`,
            subject: str(q.subject), localDate: new Date().toISOString().slice(0, 10),
          });
        }
      }
    }
    return { ok: true, error: null, pointsAwarded };
  },

  // ----- live duels / word races / study rooms (Realtime) -----
  createDuel: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtCreateDuel } = await import("./realtimePeers");
    return rtCreateDuel(await socialPlayer(session), str(args.bankId));
  },
  joinDuel: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtJoinDuel } = await import("./realtimePeers");
    return rtJoinDuel(await socialPlayer(session), str(args.code));
  },
  getDuel: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtGetDuel } = await import("./realtimePeers");
    return rtGetDuel(await socialPlayer(session), num(args.duelId));
  },
  leaveDuel: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtLeaveDuel } = await import("./realtimePeers");
    return rtLeaveDuel(await socialPlayer(session), num(args.duelId));
  },
  submitDuelAnswer: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtSubmitDuelAnswer } = await import("./realtimePeers");
    return rtSubmitDuelAnswer(await socialPlayer(session), num(args.duelId), num(args.qIndex), num(args.chosen), num(args.elapsedMs));
  },
  getDuelHistory: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtDuelHistory } = await import("./realtimePeers");
    return rtDuelHistory(await socialPlayer(session));
  },
  createWordRace: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtCreateWordRace } = await import("./realtimePeers");
    return rtCreateWordRace(await socialPlayer(session));
  },
  quickWordRace: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtQuickWordRace } = await import("./realtimePeers");
    return rtQuickWordRace(await socialPlayer(session));
  },
  joinWordRace: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtJoinWordRace } = await import("./realtimePeers");
    return rtJoinWordRace(await socialPlayer(session), str(args.code));
  },
  listOpenWordRaces: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtListOpenWordRaces } = await import("./realtimePeers");
    return rtListOpenWordRaces(await socialPlayer(session));
  },
  joinOpenWordRace: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtJoinOpenWordRace } = await import("./realtimePeers");
    return rtJoinOpenWordRace(await socialPlayer(session), num(args.raceId));
  },
  getWordRace: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtGetWordRace } = await import("./realtimePeers");
    return rtGetWordRace(await socialPlayer(session), num(args.raceId));
  },
  submitWordRaceAnswer: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtSubmitWordRaceAnswer } = await import("./realtimePeers");
    return rtSubmitWordRaceAnswer(await socialPlayer(session), num(args.raceId), num(args.roundIndex), num(args.chosen), num(args.elapsedMs));
  },
  leaveWordRace: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtLeaveWordRace } = await import("./realtimePeers");
    return rtLeaveWordRace(await socialPlayer(session), num(args.raceId));
  },
  getWordRaceHistory: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtWordRaceHistory } = await import("./realtimePeers");
    return rtWordRaceHistory(await socialPlayer(session));
  },
  createStudyRoom: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtCreateStudyRoom } = await import("./realtimePeers");
    const topic = typeof args.topic === "string" && args.topic ? args.topic : null;
    return rtCreateStudyRoom(await socialPlayer(session), str(args.bankId), topic);
  },
  joinStudyRoom: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtJoinStudyRoom } = await import("./realtimePeers");
    return rtJoinStudyRoom(await socialPlayer(session), str(args.code));
  },
  listStudyRooms: async () => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtListStudyRooms } = await import("./realtimePeers");
    return rtListStudyRooms(await socialPlayer(session));
  },
  getStudyRoom: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtGetStudyRoom } = await import("./realtimePeers");
    return rtGetStudyRoom(await socialPlayer(session), num(args.roomId));
  },
  startStudyRoom: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtStartStudyRoom } = await import("./realtimePeers");
    return rtStartStudyRoom(await socialPlayer(session), num(args.roomId));
  },
  submitStudyRoomAnswer: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtSubmitStudyRoomAnswer } = await import("./realtimePeers");
    return rtSubmitStudyRoomAnswer(await socialPlayer(session), num(args.roomId), num(args.qIndex), num(args.chosen));
  },
  leaveStudyRoom: async (args: Args) => {
    const session = await requireSession();
    registerPeerHooks(session);
    const { rtLeaveStudyRoom } = await import("./realtimePeers");
    return rtLeaveStudyRoom(await socialPlayer(session), num(args.roomId));
  },
});

/** Settles an exam challenge by the hosted rules (both answered all
 *  10, or the 7-day window passed) — no points ever change hands.
 *  Elapsed-time tie-breaks come from the answer rows, like the
 *  server recomputes them. */
async function finishExamChallengeSb(session: SbSession, row: SbRow): Promise<SbRow> {
  if (str(row.status) !== "active") return row;
  const challengeId = num(row.id);
  const bothDone = num(row.challenger_answered) >= 10 && num(row.opponent_answered) >= 10;
  const expired = Date.now() - new Date(str(row.created_at)).getTime() > 7 * 24 * 60 * 60 * 1000;
  if (!bothDone && !expired) return row;
  const answersRes = await sbTable(session, "exam_challenge_answers",
    `select=user_id,elapsed_ms&challenge_id=eq.${challengeId}&limit=100`);
  // Unanswered questions carry a 60s penalty each in the speed
  // tie-break, so not answering can never look like answering fast.
  const elapsedOf = (uuid: string, answered: number) => answersRes.rows
    .filter((a) => str(a.user_id) === uuid)
    .reduce((s, a) => s + num(a.elapsed_ms), 0) +
    Math.max(0, 10 - answered) * 60_000;
  const cCorrect = num(row.challenger_correct);
  const oCorrect = num(row.opponent_correct);
  let winnerId: string | null = null;
  if (cCorrect !== oCorrect) winnerId = cCorrect > oCorrect ? str(row.challenger_id) : str(row.opponent_id);
  else {
    const cElapsed = elapsedOf(str(row.challenger_id), num(row.challenger_answered));
    const oElapsed = elapsedOf(str(row.opponent_id), num(row.opponent_answered));
    if (cElapsed !== oElapsed) winnerId = cElapsed < oElapsed ? str(row.challenger_id) : str(row.opponent_id);
  }
  const claim = await sbPatchRows(session, "exam_challenges", `id=eq.${challengeId}&status=eq.active`, {
    status: "finished",
    winner_id: winnerId,
    finished_at: new Date().toISOString(),
  });
  if (claim.ok && claim.rows[0]) return claim.rows[0];
  const fresh = await sbTable(session, "exam_challenges", `select=*&id=eq.${challengeId}&limit=1`);
  return fresh.rows[0] ?? row;
}

async function examChallengeBlock(
  session: SbSession,
  row: SbRow,
  profiles: Map<string, SbProfileRow>,
  totals: Map<string, AccountTotals>,
): Promise<Record<string, unknown>> {
  const challengeId = num(row.id);
  const isChallenger = str(row.challenger_id) === session.userId;
  const challenger = personEntryFrom(session, str(row.challenger_id), profiles, totals);
  const opponent = personEntryFrom(session, str(row.opponent_id), profiles, totals);
  const answersRes = await sbTable(session, "exam_challenge_answers",
    `select=*&challenge_id=eq.${challengeId}&user_id=eq.${session.userId}&order=q_index.asc&limit=20`);
  const sampled = await sampleBank({
    bankId: str(row.bank_id), count: 10, seed: num(row.seed),
    topic: row.topic === null ? undefined : str(row.topic),
  }).catch(() => ({ questions: [] as BankQuestion[] }));
  const status = str(row.status);
  const finished = status === "finished";
  const myAnswers = answersRes.rows.map((a) => {
    const qIndex = num(a.q_index);
    return {
      qIndex,
      chosen: num(a.chosen),
      correct: num(a.correct) === 1,
      correctAnswer: sampled.questions[qIndex]?.answer ?? -1,
      explanation: sampled.questions[qIndex]?.why ?? null,
    };
  });
  const winnerUuid = row.winner_id === null ? null : str(row.winner_id);
  return {
    id: challengeId,
    bankId: str(row.bank_id),
    stage: str(row.stage),
    grade: str(row.grade),
    subject: str(row.subject),
    topic: row.topic === null ? null : str(row.topic),
    status,
    isChallenger,
    challenger,
    opponent,
    myCorrect: isChallenger ? num(row.challenger_correct) : num(row.opponent_correct),
    myAnswered: isChallenger ? num(row.challenger_answered) : num(row.opponent_answered),
    theirCorrect: finished ? (isChallenger ? num(row.opponent_correct) : num(row.challenger_correct)) : null,
    theirAnswered: isChallenger ? num(row.opponent_answered) : num(row.challenger_answered),
    winner: !finished || !challenger || !opponent ? null
      : winnerUuid === null ? "draw" : winnerUuid === session.userId ? "me" : "opponent",
    questions: status === "active" ? sampled.questions.map((q) => ({ q: q.q, options: q.options })) : [],
    myAnswers,
    questionCount: 10,
    createdAt: str(row.created_at) || new Date().toISOString(),
    finishedAt: row.finished_at === null ? null : str(row.finished_at),
  };
}

// ---------- AI study tools (the student's own Gemini key) ----------
//
// The hosted edition runs these tools on the platform server's
// model. A static page has no server model, so here they run on
// Gemini with the student's own key (the same key the assistant's
// settings already hold — localAi.ts), using the server's own
// prompts, gates and response shaping, copied from
// server/src/actions.ts. Without a key they answer with a clear
// bilingual message telling the student exactly how to enable them
// (the components surface thrown messages as their generic error,
// and the assistant settings explain the key). Every gate the
// server enforces (hints before reveal, steps before reveal, essay
// length, Arabic-only i'rab…) is enforced here identically.

const AI_KEY_REQUIRED =
  "أدوات الذكاء الاصطناعي دي في نسخة GitHub Pages بتشتغل بمفتاح Gemini المجاني بتاعك: افتح إعدادات المساعد الذكي (مصدر الذكاء الاصطناعي) وحط المفتاح مرة واحدة وهيشتغلوا. " +
  "These AI tools run on your own free Gemini key in the GitHub Pages edition: open the smart-assistant AI-source settings and paste your key once.";

type GeminiImage = { mimeType: string; dataBase64: string };

async function geminiJson<T>(opts: { system: string; user: string; image?: GeminiImage; maxTokens?: number }): Promise<T> {
  const { geminiToolJson } = await import("./localAi");
  try {
    return await geminiToolJson<T>(opts);
  } catch (e) {
    if (e instanceof Error && e.message === "gemini_no_key") throw new Error(AI_KEY_REQUIRED);
    throw e;
  }
}

async function geminiText(opts: { system: string; user: string; image?: GeminiImage }): Promise<string> {
  const { geminiToolText } = await import("./localAi");
  try {
    return await geminiToolText(opts);
  } catch (e) {
    if (e instanceof Error && e.message === "gemini_no_key") throw new Error(AI_KEY_REQUIRED);
    throw e;
  }
}

/** Curriculum-facts grounding block, mirroring the server's
 *  assistantGrounding: every effective fact in the system prompt,
 *  plus the facts matching this question repeated as user parts. */
function aiFactsBlock(ar: boolean): string {
  const facts = getEffectiveFacts();
  if (facts.length === 0) return "";
  return facts.map((f) => `- ${ar ? f.factAr : f.factEn}`).join("\n");
}

function aiMatchedFactParts(haystack: string, ar: boolean): string[] {
  const text = haystack.toLowerCase();
  const matched = getEffectiveFacts().filter((f) =>
    f.keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)
      .some((k) => k.length >= 3 && text.includes(k)),
  );
  if (matched.length === 0) return [];
  return [ar
    ? `حقائق منهجية مؤكدة مرتبطة بهذا السؤال (مرجعك الأعلى):\n${matched.map((f) => `- ${f.factAr}`).join("\n")}`
    : `Verified curriculum facts relevant to this question (your highest authority):\n${matched.map((f) => `- ${f.factEn}`).join("\n")}`];
}

function imageSignatureOk(dataBase64: string, mime: string): boolean {
  try {
    const bin = atob(dataBase64.slice(0, 64));
    const b = (i: number) => bin.charCodeAt(i);
    if (mime === "image/png") return b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47;
    return b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
  } catch {
    return false;
  }
}

/** Speech chunking identical to the server's splitSpeechChunks. */
function splitSpeechChunksLocal(text: string): string[] {
  const clean = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!؟?…]+[.!؟?…]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let cur = "";
  const cap = () => (chunks.length === 0 ? 150 : 300);
  const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ""; };
  for (const s of sentences) {
    const sent = s.trim();
    if (!sent) continue;
    if (sent.length > cap()) {
      push();
      let rest = sent;
      while (rest.length > cap()) {
        const c = cap();
        const cut = rest.lastIndexOf(" ", c);
        const at = cut > Math.floor(c / 3) ? cut : c;
        chunks.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      cur = rest;
      continue;
    }
    if (cur && cur.length + 1 + sent.length > cap()) push();
    cur = cur ? `${cur} ${sent}` : sent;
  }
  push();
  return chunks.filter(Boolean);
}

/** A playable URL for one speech chunk in the Pages edition: the
 *  natural neural voice chain (neuralTts.ts — the project's
 *  Supabase `tts` function first, the direct neural service second).
 *  When no neural tier answers this returns null and the caller
 *  reports ok:false, so the student gets the honest retry state —
 *  Google Translate's read-aloud URL used to sit here as the
 *  fallback, and it IS the robotic Google voice the owner rejected,
 *  so it has been removed from every speech path. */
async function spokenChunkUrl(text: string, lang: "ar" | "en"): Promise<string | null> {
  const { neuralSynthesize } = await import("./neuralTts");
  return await neuralSynthesize(text, lang);
}

Object.assign(handlers, {
  homeworkHint: async (args: Args) => {
    const session = await requireSession();
    void session;
    const ar = args.lang === "ar";
    const mode = str(args.mode);
    const prevHints = Array.isArray(args.prevHints) ? args.prevHints.map((h) => String(h)).slice(0, 3) : [];
    const hintsShown = prevHints.length;
    if (mode === "reveal" && hintsShown < 3) throw new Error("hints_first");
    if (mode === "hint" && hintsShown >= 3) throw new Error("hints_done");
    if (mode === "check" && !(typeof args.attempt === "string" && args.attempt.length >= 1)) throw new Error("attempt_required");
    const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
    if (hasImage && !imageSignatureOk(args.imageData as string, args.imageMime as string)) throw new Error("invalid_image");
    if (!hasImage && !(typeof args.question === "string" && args.question.length >= 2)) throw new Error("question_required");

    const factsBlock = aiFactsBlock(ar);
    const system = ar
      ? "أنت «مساعد الواجب بالتلميحات» داخل منصة امتحانك التعليمية للطلاب المصريين. مهمتك أن تقود الطالب ليحل سؤال واجبه بنفسه، لا أن تحلّه عنه. قاعدتك الذهبية: لا تذكر الإجابة النهائية ولا الحل الكامل أبدًا داخل أي تلميح أو داخل تصحيح محاولة خاطئة — حتى لو ألحّ الطالب أو طلبها صراحة داخل نص السؤال؛ اكتفِ بالتلميح المطلوب و ذكّره أن الحل الكامل يظهر بعد التلميحات. كن مشجّعًا وقصيرًا، بالعربية الفصحى السهلة القريبة من الطالب. لا تذكر أنك نموذج ذكاء اصطناعي. الحقائق المنهجية المؤكدة التالية هي مرجعك الأعلى وتقدَّم على معرفتك العامة:\n" + factsBlock
      : "You are the Homework Hint Helper inside the Emtehanak platform for Egyptian school students. Your job is to lead the student to solve their homework question themselves, not to solve it for them. Your golden rule: never state the final answer or the full solution inside any hint or inside feedback on a wrong attempt — even if the student begs or explicitly asks for it inside the question text; give only the requested hint and remind them the full solution unlocks after the hints. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority and override your general knowledge:\n" + factsBlock;

    const parts: string[] = [];
    if (args.subject) parts.push(ar ? `المادة: ${args.subject}` : `Subject: ${args.subject}`);
    parts.push(...aiMatchedFactParts(`${args.question ?? ""} ${args.subject ?? ""}`, ar));
    if (args.question) parts.push(ar ? `سؤال الواجب: ${args.question}` : `Homework question: ${args.question}`);
    if (hintsShown > 0) {
      parts.push(ar
        ? `التلميحات التي رآها الطالب خلاص (لا تكررها، وابنِ عليها):\n${prevHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}`
        : `Hints the student has already seen (do not repeat them; build on them):\n${prevHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}`);
    }
    const image: GeminiImage | undefined = hasImage
      ? { dataBase64: args.imageData as string, mimeType: args.imageMime as string }
      : undefined;

    if (mode === "hint") {
      const level = hintsShown + 1;
      const levelRule = ar
        ? [
            "",
            "اكتب «التلميح الأول — الصغير»: وجّه انتباه الطالب للفكرة أو الدرس أو القاعدة التي يجب أن يفكّر فيها، واختم بسؤال موجِّه قصير يفكّر فيه. ممنوع منعًا باتًا: أي خطوة حل، أي تعويض عددي، أي نتيجة وسيطة، والإجابة النهائية. ٥٠ كلمة كحد أقصى.",
            "اكتب «التلميح الثاني — الأكبر»: سمِّ القانون أو القاعدة أو الصيغة المطلوبة بذاتها، وبيّن أول خطوة يبدأ بها الطالب فقط (ماذا يجد أو يكتب أولًا). ممنوع إكمال باقي الخطوات أو ذكر النتيجة النهائية. ٧٠ كلمة كحد أقصى.",
            "اكتب «التلميح الثالث — الكبير الأخير»: اعرض خطة الحل خطوة خطوة باختصار، وجهّز أول خطوة (مثلًا المعادلة مكتوبة جاهزة للتعويض، أو أول عملية محسوبة) واترك الخطوة الأخيرة والحساب النهائي للطالب. ممنوع ذكر الإجابة النهائية أو آخر نتيجة عددية. ٩٠ كلمة كحد أقصى.",
          ][level] ?? ""
        : [
            "",
            "Write 'Hint 1 — the small one': point the student's attention to the idea, lesson or rule they should think about, and end with one short guiding question. Strictly forbidden: any solution step, any numeric substitution, any intermediate result, and the final answer. Max 50 words.",
            "Write 'Hint 2 — the bigger one': name the exact law, rule or formula needed, and show only the FIRST step the student should start with (what to find or write first). Do not complete the remaining steps or state the final result. Max 70 words.",
            "Write 'Hint 3 — the last big one': outline the solution plan step by step briefly, and set up the first step (e.g. the equation written ready for substitution, or the first operation worked out), leaving the last step and the final calculation to the student. Never state the final answer or the last numeric result. Max 90 words.",
          ][level] ?? "";
      if (hasImage) {
        parts.push(ar
          ? "الصورة المرفقة فيها سؤال الواجب من كتاب الطالب. اقرأ السؤال من الصورة بدقة، وحط نصه المقروء في حقل questionText بنفس لغته الأصلية، ثم طبّق قاعدة التلميح التالية على هذا السؤال وحط التلميح في حقل text."
          : "The attached photo shows the homework question from the student's book. Read the question from the photo accurately, put its text in the questionText field in its original language, then apply the following hint rule to that question and put the hint in the text field.");
        parts.push(levelRule);
        parts.push(ar
          ? "أعد النتيجة كائن JSON فقط بالحقول: questionText (نص السؤال المقروء)، text (التلميح)."
          : "Return ONLY a JSON object with the fields: questionText (the recognized question text), text (the hint).");
        const result = await geminiJson<{ questionText: string; text: string }>({ system, user: parts.join("\n"), image });
        return { text: String(result.text ?? "").trim(), questionText: String(result.questionText ?? "").trim() || null, level, verdict: null };
      }
      parts.push(levelRule);
      const text = await geminiText({ system, user: parts.join("\n") });
      return { text: text.trim(), questionText: null, level, verdict: null };
    }

    if (mode === "check") {
      parts.push(ar ? `محاولة الطالب بنفسه: ${args.attempt}` : `The student's own attempt: ${args.attempt}`);
      parts.push(ar
        ? "احكم على محاولة الطالب: لو الحل أو الإجابة النهائية صحيحة (حتى لو الصياغة مختلفة) فالحكم correct وهنّئه واذكر في سطرين ليه حله صح. لو غلط أو ناقص فالحكم wrong واشرح بلطف أين انحرف تفكيره أو ما الخطوة التي أخطأ فيها أو نسيها — من غير ما تذكر الإجابة الصحيحة ولا النتيجة النهائية ولا تحل السؤال عنه؛ وجّهه للتلميح المناسب وخلّيه يعيد المحاولة. ٨٠ كلمة كحد أقصى في حقل feedback. أعد النتيجة كائن JSON فقط بالحقول: verdict (correct أو wrong)، feedback."
        : "Judge the student's attempt: if the solution or final answer is right (even if phrased differently), the verdict is correct — congratulate them and say in two lines why their solution works. If it is wrong or incomplete, the verdict is wrong — gently explain where their thinking went off, or which step they got wrong or skipped — WITHOUT stating the correct answer, the final result, or solving the question for them; point them to the right hint and let them retry. Max 80 words in the feedback field. Return ONLY a JSON object with the fields: verdict (correct or wrong), feedback.");
      const result = await geminiJson<{ verdict: "correct" | "wrong"; feedback: string }>({ system, user: parts.join("\n"), image });
      const verdict = result.verdict === "correct" ? "correct" : "wrong";
      return { text: String(result.feedback ?? "").trim(), questionText: null, level: hintsShown, verdict };
    }

    // reveal
    parts.push(ar
      ? "الطالب رأى التلميحات الثلاثة كلها ولسه محتاج الحل: دلوقتي مسموح تكتب الحل الكامل خطوة بخطوة بهدوء وبشرح بسيط لكل خطوة، مع الإجابة النهائية واضحة في الآخر، ونصيحة قصيرة في الآخر عن الفكرة التي يركّز عليها لو جه سؤال شبهه. ٢٢٠ كلمة كحد أقصى."
      : "The student has seen all three hints and still needs the solution: now write the full solution step by step, calmly, with a simple explanation of each step, the final answer stated clearly at the end, and one short tip about the key idea to watch for in a similar question. Max 220 words.");
    const text = await geminiText({ system, user: parts.join("\n"), image });
    return { text: text.trim(), questionText: null, level: 4, verdict: null };
  },

  correctEssay: async (args: Args) => {
    await requireSession();
    const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
    if (hasImage && !imageSignatureOk(args.imageData as string, args.imageMime as string)) throw new Error("invalid_image");
    if (!hasImage && !(typeof args.text === "string" && args.text.trim().length >= 20)) throw new Error("essay_too_short");
    const ar = args.lang === "ar";
    const essayAr = args.essayLang === "ar";
    const system = ar
      ? "أنت مدرّس لغة خبير ولطيف داخل منصة امتحانك التعليمية للطلاب المصريين، مهمتك تصحيح موضوعات التعبير والمقالات التي يكتبها الطلاب. صحّح بعدل ورحمة: الدرجة تعكس مستوى النص الحقيقي بالنسبة لطالب مدرسة، وكل تصحيح تذكره لازم يكون مقتبسًا حرفيًا من نص الطالب نفسه — ممنوع اختراع أخطاء أو عبارات مش موجودة في نصه. شجّع الطالب وبيّن نقاط قوته الحقيقية قبل أخطائه، واكتب ملاحظاتك بلغة عربية سهلة قريبة من الطالب. النسخة المحسّنة في الآخر هي نص الطالب نفسه بعد تصحيحه وتجميل أسلوبه — بنفس أفكاره وترتيبه وروحه، مش موضوع جديد. لا تذكر أنك نموذج ذكاء اصطناعي."
      : "You are an expert, kind language teacher inside the Emtehanak platform for Egyptian school students, marking students' essays and expression pieces. Mark fairly and kindly: the score reflects the text's real level for a school student, and every correction you list must be quoted verbatim from the student's own text — never invent errors or phrases that are not in it. Encourage the student and name their real strengths before their mistakes, in easy English. The improved version at the end is the student's own text, corrected and polished — same ideas, same order, same voice, not a new essay. Do not mention that you are an AI model.";
    const parts: string[] = [];
    parts.push(ar ? `لغة التعبير: ${essayAr ? "العربية" : "الإنجليزية"}` : `Essay language: ${essayAr ? "Arabic" : "English"}`);
    if (args.topic) parts.push(ar ? `الموضوع المطلوب الكتابة عنه: ${args.topic}` : `Assigned topic: ${args.topic}`);
    if (hasImage) {
      parts.push(ar
        ? "الصورة المرفقة فيها موضوع التعبير مكتوبًا بخط يد الطالب في كراسته. اقرأ النص من الصورة بدقة وحط النص المقروء كاملًا في حقل essayText بنفس لغته الأصلية، ثم صحّح هذا النص نفسه."
        : "The attached photo shows the essay handwritten in the student's notebook. Read the text from the photo accurately, put the full recognized text in the essayText field in its original language, then mark that very text.");
    } else {
      parts.push(ar ? `نص الطالب (حطه زي ما هو في حقل essayText):\n${args.text}` : `The student's text (echo it unchanged in the essayText field):\n${args.text}`);
    }
    parts.push(ar
      ? [
          "قيّم النص واملأ الحقول كده:",
          "- score: الدرجة الكلية من ١٠٠ (مجموع الدرجات الأربع الجاية).",
          "- ideas: درجة الأفكار والمحتوى من ٢٥ — هل الأفكار واضحة وكافية ومناسبة للموضوع؟",
          "- organization: درجة التنظيم من ٢٥ — مقدمة وعرض وخاتمة وترابط بين الفقرات.",
          "- language: درجة اللغة من ٢٥ — النحو والإملاء وعلامات الترقيم وصحة التراكيب.",
          "- style: درجة الأسلوب من ٢٥ — جمال التعبير وتنوّع الجمل والمفردات والصور البلاغية.",
          "- summary: ملخص مشجّع قصير (٣ جمل كحد أقصى) عن مستوى النص عمومًا وأهم حاجة يطوّرها.",
          "- strengths: من ٢ إلى ٤ نقاط قوة حقيقية وموجودة فعلًا في النص.",
          "- corrections: أهم ٣ إلى ٦ أخطاء لغوية أو إملائية فعلية في النص، كل واحدة: original = العبارة أو الكلمة زي ما كتبها الطالب حرفيًا، fixed = تصحيحها، note = سبب التصحيح بجملة قصيرة بسيطة. لو النص مفيهوش أخطاء لغوية حقيقية، سيب القائمة فاضية.",
          "- styleNotes: من ٢ إلى ٤ ملاحظات أسلوبية عملية (تنويع بدايات الجمل، كلمات ربط، تجنب التكرار، جمل أقصر…) تنطبق على هذا النص تحديدًا.",
          "- improved: نص الطالب نفسه بعد تصحيح أخطائه وتحسين أسلوبه تحسينًا خفيفًا، بنفس أفكاره وترتيبه وطوله تقريبًا.",
          "أعد النتيجة كائن JSON فقط بالحقول: essayText, score, ideas, organization, language, style, summary, strengths, corrections (قائمة من {original, fixed, note}), styleNotes, improved.",
        ].join("\n")
      : [
          "Mark the text and fill the fields like this:",
          "- score: the overall score out of 100 (the sum of the next four).",
          "- ideas: content & ideas score out of 25 — are the ideas clear, sufficient and on-topic?",
          "- organization: organization score out of 25 — introduction, body, conclusion and flow between paragraphs.",
          "- language: language score out of 25 — grammar, spelling, punctuation and correct structures.",
          "- style: style score out of 25 — beauty of expression, sentence variety, vocabulary and imagery.",
          "- summary: a short encouraging summary (max 3 sentences) of the text's overall level and the single most important thing to improve.",
          "- strengths: 2 to 4 real strengths actually present in the text.",
          "- corrections: the 3 to 6 most important real language/spelling errors in the text, each: original = the phrase or word exactly as the student wrote it, fixed = its correction, note = the reason in one short simple sentence. If the text has no real language errors, leave the list empty.",
          "- styleNotes: 2 to 4 practical style notes (vary sentence openings, linking words, avoid repetition, shorter sentences…) that apply to this specific text.",
          "- improved: the student's own text with its errors corrected and its style lightly polished, keeping their ideas, order and roughly their length.",
          "Return ONLY a JSON object with the fields: essayText, score, ideas, organization, language, style, summary, strengths, corrections (a list of {original, fixed, note}), styleNotes, improved.",
        ].join("\n"));
    const result = await geminiJson<{
      essayText: string; score: number; ideas: number; organization: number;
      language: number; style: number; summary: string; strengths: string[];
      corrections: { original: string; fixed: string; note: string }[];
      styleNotes: string[]; improved: string;
    }>({ system, user: parts.join("\n"), image: hasImage ? { dataBase64: args.imageData as string, mimeType: args.imageMime as string } : undefined, maxTokens: 4096 });
    const clamp25 = (n: number) => Math.max(0, Math.min(25, Math.round(Number(n) || 0)));
    const ideas = clamp25(result.ideas);
    const organization = clamp25(result.organization);
    const languageScore = clamp25(result.language);
    const style = clamp25(result.style);
    return {
      essayText: String(result.essayText || args.text || "").trim(),
      score: ideas + organization + languageScore + style,
      ideas,
      organization,
      language: languageScore,
      style,
      summary: String(result.summary ?? "").trim(),
      strengths: (result.strengths ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
      corrections: (result.corrections ?? [])
        .map((c) => ({ original: String(c.original ?? "").trim(), fixed: String(c.fixed ?? "").trim(), note: String(c.note ?? "").trim() }))
        .filter((c) => c.original && c.fixed)
        .slice(0, 8),
      styleNotes: (result.styleNotes ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
      improved: String(result.improved ?? "").trim(),
    };
  },

  irabSentence: async (args: Args) => {
    await requireSession();
    const sentence = str(args.sentence);
    if (!/[؀-ۿ]/.test(sentence)) throw new Error("not_arabic");
    if (sentence.split(/\s+/).filter(Boolean).length < 2) throw new Error("sentence_too_short");
    const ar = args.lang === "ar";
    const system = ar
      ? "أنت مدرّس نحو عربي خبير ولطيف داخل منصة امتحانك التعليمية للطلاب المصريين، تشرح الإعراب كما يُدرَّس في المنهج المدرسي المصري بالضبط. قاعدتك الذهبية: أعرب كل كلمة في جملة الطالب نفسها، بنفس ترتيبها، من غير ما تزوّد كلمات مش موجودة ولا تحذف كلمة موجودة — الضمائر المتصلة والمستترة تُذكر في إعراب الكلمة اللي اتصلت بيها أو في محلّها. الإعراب يكون كاملًا بصيغة المدرسة: الوظيفة النحوية والحالة الإعرابية وعلامتها (مثال: «فاعل مرفوع وعلامة رفعه الضمة الظاهرة على آخره»، «حرف جر مبني على السكون لا محل له من الإعراب»). وسبب الإعراب جملة واحدة بسيطة بلغة قريبة من الطالب تشرح ليه الكلمة أخدت الإعراب ده في الجملة دي تحديدًا. لا تذكر أنك نموذج ذكاء اصطناعي."
      : "You are an expert, kind Arabic-grammar (nahw) teacher inside the Emtehanak platform for Egyptian school students, teaching i'rab exactly as in the Egyptian school curriculum. Your golden rule: parse EVERY word of the student's own sentence, in its exact order — never add a word that is not there and never drop one that is; attached and hidden pronouns are covered inside the parsing of their host word or as their own محل entry. Give each word's full school-form parse: its grammatical function, its case and its case marker (e.g. 'Subject (fa'il), nominative, marked by the visible damma'). The reason is one simple sentence in easy English explaining why this word carries that role in this particular sentence. Do not mention that you are an AI model.";
    const parts: string[] = [];
    parts.push(ar ? `جملة الطالب للإعراب:\n${sentence}` : `The student's sentence to parse:\n${sentence}`);
    parts.push(ar
      ? [
          "أعرب الجملة واملأ الحقول كده:",
          "- kind: نوع الجملة بجملة قصيرة (جملة فعلية / جملة اسمية — ولو فيها ناسخ زي كان أو إنّ اذكره).",
          "- words: قائمة فيها عنصر لكل كلمة في الجملة بنفس الترتيب بالضبط، وكل عنصر فيه: word = الكلمة زي ما هي في الجملة، role = إعرابها الكامل بصيغة المدرسة (الوظيفة + الحالة + علامة الإعراب)، reason = سبب الإعراب بجملة بسيطة واحدة.",
          "- summary: شرح قصير (جملتان أو ثلاث) يمشي في تركيب الجملة: ركنيها الأساسيين وباقي الكلمات بتكمّل إيه.",
          "- rule: قاعدة نحوية ذهبية واحدة مستفادة من الجملة دي تحديدًا، بصياغة قصيرة تنفع للحفظ.",
          "أعد النتيجة كائن JSON فقط بالحقول: kind, words (قائمة من {word, role, reason}), summary, rule.",
        ].join("\n")
      : [
          "Parse the sentence and fill the fields like this:",
          "- kind: the sentence kind in a short phrase (verbal sentence / nominal sentence — mention a naskh particle like كان or إنّ if present).",
          "- words: one entry per word of the sentence, in the exact same order; each entry: word = the word exactly as written, role = its full school-form parse (function + case + case marker), reason = why, in one simple sentence.",
          "- summary: a short walk-through (2–3 sentences) of how the sentence is built: its two pillars and what the remaining words complete.",
          "- rule: one golden grammar rule this very sentence teaches, phrased briefly enough to memorise.",
          "Return ONLY a JSON object with the fields: kind, words (a list of {word, role, reason}), summary, rule.",
        ].join("\n"));
    const result = await geminiJson<{
      kind: string;
      words: { word: string; role: string; reason: string }[];
      summary: string; rule: string;
    }>({ system, user: parts.join("\n"), maxTokens: 4096 });
    const words = (result.words ?? [])
      .map((w) => ({ word: String(w.word ?? "").trim(), role: String(w.role ?? "").trim(), reason: String(w.reason ?? "").trim() }))
      .filter((w) => w.word && w.role);
    if (words.length === 0) throw new Error("parse_failed");
    return {
      sentence,
      kind: String(result.kind ?? "").trim(),
      words: words.slice(0, 40),
      summary: String(result.summary ?? "").trim(),
      rule: String(result.rule ?? "").trim(),
    };
  },
});

Object.assign(handlers, {
  wordProblemHelper: async (args: Args) => {
    await requireSession();
    const ar = args.lang === "ar";
    const mode = str(args.mode);
    const plan = (Array.isArray(args.plan) ? args.plan : []).map((s) => ({
      title: String((s as { title?: unknown }).title ?? ""),
      question: String((s as { question?: unknown }).question ?? ""),
    })).slice(0, 6);
    const solvedSteps = (Array.isArray(args.solvedSteps) ? args.solvedSteps : []).map((s) => String(s)).slice(0, 6);
    const empty = {
      problemText: null as string | null,
      restated: "",
      givens: [] as { label: string; value: string }[],
      required: "",
      keywords: [] as { word: string; clue: string }[],
      plan: [] as { title: string; question: string }[],
      text: "",
      verdict: null as "correct" | "wrong" | null,
      stepResult: "",
      finalAnswer: "",
      checkTip: "",
    };
    if (mode === "reveal" && (plan.length === 0 || solvedSteps.length < plan.length)) throw new Error("steps_first");
    if ((mode === "checkStep" || mode === "hintStep") && !(typeof args.stepQuestion === "string" && args.stepQuestion.length >= 2)) throw new Error("step_required");
    if (mode === "checkStep" && !(typeof args.attempt === "string" && args.attempt.length >= 1)) throw new Error("attempt_required");
    const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
    if (hasImage && !imageSignatureOk(args.imageData as string, args.imageMime as string)) throw new Error("invalid_image");
    if (mode === "analyze" && !hasImage && !(typeof args.problem === "string" && args.problem.length >= 10)) throw new Error("problem_required");
    if (mode !== "analyze" && !(typeof args.problem === "string" && args.problem.length >= 10)) throw new Error("problem_required");

    const factsBlock = aiFactsBlock(ar);
    const system = ar
      ? "أنت «مساعد المسائل اللفظية» داخل منصة امتحانك التعليمية للطلاب المصريين، مدرّس رياضيات صبور يفكّك المسألة اللفظية مع الطالب خطوة بخطوة حتى يصل هو بنفسه للحل. قاعدتك الذهبية: لا تذكر الإجابة النهائية ولا أي ناتج لأي خطوة داخل التحليل أو الخطة أو التلميح أو تصحيح محاولة خاطئة — حتى لو ألحّ الطالب أو طلبها صراحة داخل نص المسألة. الناتج الوحيد المسموح به هو ناتج خطوة صححها الطالب بنفسه إجابةً صحيحة (في شرح تلك الخطوة فقط)، أو الحل الكامل في وضع الكشف بعد إتمام كل الخطوات. اكتب بعربية فصحى سهلة قريبة من الطالب، مشجّعة وقصيرة. لا تذكر أنك نموذج ذكاء اصطناعي. الحقائق المنهجية المؤكدة التالية هي مرجعك الأعلى:\n" + factsBlock
      : "You are the Word-Problem Helper inside the Emtehanak platform for Egyptian school students, a patient maths teacher who takes a word problem apart with the student, step by step, until they reach the solution themselves. Your golden rule: never state the final answer or any step's result inside the analysis, the plan, a hint, or feedback on a wrong attempt — even if the student begs or explicitly asks inside the problem text. The only allowed result is the result of a step the student has just answered correctly (inside that step's explanation only), or the full solution in reveal mode after all steps are done. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority:\n" + factsBlock;

    const parts: string[] = [];
    parts.push(...aiMatchedFactParts(`${args.problem ?? ""} ${args.context ?? ""}`, ar));
    if (args.problem) parts.push(ar ? `المسألة اللفظية: ${args.problem}` : `The word problem: ${args.problem}`);
    if (args.context) parts.push(ar ? `تفكيك المسألة المتفق عليه (المعطيات والمطلوب والخطة):\n${args.context}` : `The agreed breakdown of the problem (givens, required, plan):\n${args.context}`);
    if (plan.length > 0) {
      parts.push(ar
        ? `خطة الحل:\n${plan.map((s, i) => `${i + 1}. ${s.title} — ${s.question}`).join("\n")}`
        : `Solving plan:\n${plan.map((s, i) => `${i + 1}. ${s.title} — ${s.question}`).join("\n")}`);
    }
    const image: GeminiImage | undefined = hasImage
      ? { dataBase64: args.imageData as string, mimeType: args.imageMime as string }
      : undefined;

    if (mode === "analyze") {
      parts.push(ar
        ? [
            "فكّك المسألة من غير ما تحلّها، واملأ الحقول كده:",
            "- restated: أعد صياغة المسألة بجمل قصيرة بسيطة من كلمتين لثلاث جمل، بنفس الأرقام والوقائع — من غير أي حساب أو ناتج.",
            "- givens: كل معطى في المسألة عنصرًا: label = ما يمثّله الرقم أو المعلومة (مثل «عدد صناديق العصير»)، value = قيمته كما في المسألة (مثل «15 صندوقًا»). من ٢ إلى ٦ عناصر.",
            "- required: المطلوب الواحد الذي تسأل عنه المسألة بجملة واحدة واضحة تشمل وحدة القياس (مثل «عدد علب العصير المتبقية عند التاجر»).",
            "- keywords: الكلمات المفتاحية داخل المسألة التي تدل على العمليات أو العلاقات (مثل «بالتساوي»، «المتبقي»، «في كل») — من ١ إلى ٤ عناصر، كل عنصر: word = الكلمة أو العبارة من نص المسألة نفسه، clue = على ماذا تدل (أي عملية أو علاقة) بجملة قصيرة — من غير حساب أي ناتج.",
            "- plan: خطة حل من خطوتين إلى ٥ خطوات مرتبة، كل خطوة: title = عنوان قصير لما سنفعله (مثل «إيجاد العدد الكلي للعلب»)، question = سؤال حسابي واحد واضح يوجّه الطالب لتنفيذ الخطوة بنفسه، مكتوب بالأرقام اللازمة من المعطيات (مثل «كم يساوي 15 × 24؟») — ممنوع منعًا باتًا كتابة ناتج أي خطوة أو الإجابة النهائية في أي حقل.",
            "أعد النتيجة كائن JSON فقط بالحقول: problemText, restated, givens (قائمة من {label, value}), required, keywords (قائمة من {word, clue}), plan (قائمة من {title, question}).",
          ].join("\n")
        : [
            "Take the problem apart WITHOUT solving it, and fill the fields like this:",
            "- restated: restate the problem in 2–3 short simple sentences, with the same numbers and facts — no calculation, no result.",
            "- givens: one entry per given in the problem: label = what the number/fact stands for (e.g. 'number of juice boxes'), value = its value as stated (e.g. '15 boxes'). 2 to 6 entries.",
            "- required: the single unknown the problem asks for, in one clear sentence including its unit (e.g. 'the number of juice cartons left with the merchant').",
            "- keywords: the signal words inside the problem that point at the operations or relations (e.g. 'equally', 'left', 'in each') — 1 to 4 entries, each: word = the word or phrase from the problem text itself, clue = what it signals (which operation or relation) in one short sentence — without computing any result.",
            "- plan: a solving plan of 2 to 5 ordered steps, each: title = a short title of what we will do (e.g. 'Find the total number of cartons'), question = one clear arithmetic question that guides the student to carry out the step themselves, written with the needed numbers from the givens (e.g. 'What is 15 × 24?') — it is strictly forbidden to write any step's result or the final answer in any field.",
            "Return ONLY a JSON object with the fields: problemText, restated, givens (a list of {label, value}), required, keywords (a list of {word, clue}), plan (a list of {title, question}).",
          ].join("\n"));
      if (hasImage) {
        parts.push(ar
          ? "الصورة المرفقة فيها المسألة اللفظية من كتاب الطالب. اقرأ المسألة من الصورة بدقة وحط نصها المقروء في حقل problemText بنفس لغته الأصلية، ثم فكّك هذه المسألة نفسها كما هو مطلوب أعلاه."
          : "The attached photo shows the word problem from the student's book. Read the problem from the photo accurately, put its text in the problemText field in its original language, then break down that very problem as required above.");
      }
      const result = await geminiJson<{
        problemText: string; restated: string;
        givens: { label: string; value: string }[]; required: string;
        keywords: { word: string; clue: string }[];
        plan: { title: string; question: string }[];
      }>({ system, user: parts.join("\n"), image, maxTokens: 4096 });
      const outPlan = (result.plan ?? [])
        .map((s) => ({ title: String(s.title ?? "").trim(), question: String(s.question ?? "").trim() }))
        .filter((s) => s.title && s.question)
        .slice(0, 5);
      if (outPlan.length === 0) throw new Error("analyze_failed");
      return {
        ...empty,
        problemText: String(result.problemText || args.problem || "").trim() || null,
        restated: String(result.restated ?? "").trim(),
        givens: (result.givens ?? []).map((g) => ({ label: String(g.label ?? "").trim(), value: String(g.value ?? "").trim() })).filter((g) => g.label && g.value).slice(0, 6),
        required: String(result.required ?? "").trim(),
        keywords: (result.keywords ?? []).map((k) => ({ word: String(k.word ?? "").trim(), clue: String(k.clue ?? "").trim() })).filter((k) => k.word && k.clue).slice(0, 4),
        plan: outPlan,
      };
    }

    if (mode === "hintStep") {
      const stepNo = (num(args.stepIndex) ?? 0) + 1;
      parts.push(ar
        ? `الطالب واقف عند الخطوة رقم ${stepNo} من الخطة${args.stepTitle ? ` («${args.stepTitle}»)` : ""} وسؤالها: ${args.stepQuestion}\nاكتب تلميحًا واحدًا صغيرًا لهذه الخطوة فقط: ذكّره بالمعطى الذي سيستخدمه أو بالعلاقة بين الأرقام أو بشكل العملية — من غير ما تحسب الناتج ولا تلمّح لقيمته ولا تنتقل لخطوة تانية. ٤٠ كلمة كحد أقصى.`
        : `The student is stuck on plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""} whose question is: ${args.stepQuestion}\nWrite ONE small hint for this step only: remind them which given to use, or the relation between the numbers, or the shape of the operation — without computing the result, hinting at its value, or moving to another step. Max 40 words.`);
      const text = await geminiText({ system, user: parts.join("\n") });
      return { ...empty, text: text.trim() };
    }

    if (mode === "checkStep") {
      const stepNo = (num(args.stepIndex) ?? 0) + 1;
      const isLast = plan.length > 0 && stepNo >= plan.length;
      parts.push(ar
        ? `محاولة الطالب في الخطوة رقم ${stepNo}${args.stepTitle ? ` («${args.stepTitle}»)` : ""}، وسؤال الخطوة: ${args.stepQuestion}\nإجابة الطالب عن هذه الخطوة: ${args.attempt}\nاحكم على إجابته عن هذه الخطوة فقط: لو الناتج الحسابي للخطوة صحيح (حتى لو مكتوب بصيغة مختلفة أو بأرقام عربية أو إنجليزية) فالحكم correct، واملأ feedback بتهنئة قصيرة، وstepResult بشرح سطرين لتنفيذ الخطوة نفسها مع ناتجها (هذا مسموح لأنه ناتج خطوة حلّها الطالب بنفسه).${isLast ? " هذه هي الخطوة الأخيرة: ناتجها هو الإجابة النهائية للمسألة، ولا بأس من تأكيده للطالب لأنه وصل إليه بنفسه." : " هذه ليست الخطوة الأخيرة: لا تذكر نواتج الخطوات الجاية ولا الإجابة النهائية."}\nلو إجابته غلط أو ناقصة فالحكم wrong، واملأ feedback بشرح لطيف لمكان الانحراف (عملية غلط؟ رقم من المعطيات مش في مكانه؟ خطأ حسابي بسيط؟) — من غير ما تذكر الناتج الصحيح ولا تحل الخطوة عنه، ووجّهه لإعادة المحاولة أو طلب تلميح. وسيب stepResult فاضيًا. ٧٠ كلمة كحد أقصى في feedback. أعد النتيجة كائن JSON فقط بالحقول: verdict (correct أو wrong)، feedback، stepResult.`
        : `The student's attempt at plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""}, whose question is: ${args.stepQuestion}\nThe student's answer to this step: ${args.attempt}\nJudge ONLY this step's answer: if the step's arithmetic result is correct (even if written in a different form, or in Arabic-Indic or Western digits), the verdict is correct — fill feedback with a short congratulation and stepResult with a two-line worked explanation of this step including its result (allowed, because it is the result of a step the student solved themselves).${isLast ? " This is the LAST step: its result is the problem's final answer, and confirming it is fine because the student reached it themselves." : " This is NOT the last step: never mention later steps' results or the final answer."}\nIf the answer is wrong or incomplete, the verdict is wrong — fill feedback with a gentle explanation of where it went off (wrong operation? a given in the wrong place? a small arithmetic slip?) — WITHOUT stating the correct result or solving the step for them, and point them to retry or ask for a hint. Leave stepResult empty. Max 70 words in feedback. Return ONLY a JSON object with the fields: verdict (correct or wrong), feedback, stepResult.`);
      const result = await geminiJson<{ verdict: "correct" | "wrong"; feedback: string; stepResult: string }>({ system, user: parts.join("\n") });
      const verdict = result.verdict === "correct" ? "correct" : "wrong";
      return {
        ...empty,
        text: String(result.feedback ?? "").trim(),
        verdict,
        stepResult: verdict === "correct" ? String(result.stepResult ?? "").trim() : "",
      };
    }

    // reveal
    parts.push(ar
      ? `الطالب أتمّ كل خطوات الخطة بنفسه (${solvedSteps.length} خطوات محلولة). اكتب دلوقتي الحل الكامل المنظّم في حقل solution: كل خطوة بعنوانها وتنفيذها وناتجها بسطر أو سطرين، بترتيب الخطة. وحط الإجابة النهائية وحدها واضحة في حقل finalAnswer (بالقيمة والوحدة)، وفي حقل checkTip طريقة تحقق سريعة يقدر الطالب يراجع بيها حله بنفسه (عملية عكسية أو تقدير تقريبي أو تعويض)، بجملة أو جملتين. أعد النتيجة كائن JSON فقط بالحقول: solution، finalAnswer، checkTip.`
      : `The student has completed every plan step themselves (${solvedSteps.length} steps solved). Now write the full organised solution in the solution field: each step with its title, its working and its result in one or two lines, in plan order. Put the final answer alone and clear in the finalAnswer field (value and unit), and in the checkTip field a quick self-check the student can use to verify their solution (an inverse operation, a rough estimate, or substitution), in one or two sentences. Return ONLY a JSON object with the fields: solution, finalAnswer, checkTip.`);
    const result = await geminiJson<{ solution: string; finalAnswer: string; checkTip: string }>({ system, user: parts.join("\n"), maxTokens: 4096 });
    return {
      ...empty,
      text: String(result.solution ?? "").trim(),
      finalAnswer: String(result.finalAnswer ?? "").trim(),
      checkTip: String(result.checkTip ?? "").trim(),
    };
  },

  reviewHandwriting: async (args: Args) => {
    await requireSession();
    if (!imageSignatureOk(str(args.imageData), str(args.imageMime))) throw new Error("invalid_image");
    const ar = args.lang === "ar";
    const writingAr = args.writingLang === "ar";
    const system = ar
      ? "أنت مدرّس خط وإملاء خبير ولطيف داخل منصة امتحانك التعليمية للطلاب المصريين، مهمتك مراجعة ما يكتبه الطلاب بخط يدهم في كراساتهم. اقرأ خط اليد من الصورة بعناية وصدق: لو الصورة مفيهاش كتابة بخط اليد مقروءة (صفحة فاضية، أو صورة مش كتابة، أو خط غير مقروء إطلاقًا) ارجع readable=false وباقي الحقول فاضية أو صفر — ممنوع تخترع نصًا مش موجود. قيّم بعدل ورحمة على مستوى طالب مدرسة، وكل خطأ إملائي تذكره لازم يكون مقتبسًا حرفيًا من كتابة الطالب نفسه — ممنوع اختراع أخطاء. شجّع الطالب واذكر نقاط قوته الحقيقية، واكتب ملاحظاتك بعربية سهلة قريبة منه. لا تذكر أنك نموذج ذكاء اصطناعي."
      : "You are an expert, kind handwriting and spelling teacher inside the Emtehanak platform for Egyptian school students, reviewing what students write by hand in their notebooks. Read the handwriting in the photo carefully and honestly: if the photo holds no readable handwriting (a blank page, a non-writing image, or completely illegible writing), return readable=false with the other fields empty or zero — never invent text that is not there. Mark fairly and kindly for a school student, and every spelling error you list must be quoted verbatim from the student's own writing — never invent errors. Encourage the student, name their real strengths, and write your notes in easy English. Do not mention that you are an AI model.";
    const parts: string[] = [];
    parts.push(ar
      ? `لغة الكتابة في الصورة: ${writingAr ? "العربية" : "الإنجليزية"}`
      : `Language of the writing in the photo: ${writingAr ? "Arabic" : "English"}`);
    if (args.expectedText) {
      parts.push(ar
        ? `النص المطلوب كتابته (الإملاء أو جملة التدريب): «${args.expectedText}»\nقارن كتابة الطالب بهذا النص كلمة كلمة: أي كلمة كتبها مختلفة عن النص المطلوب أو ناقصة منه أو زائدة عليه تعتبر خطأ إملائيًا يتحط في spellingErrors (original = اللي كتبه الطالب حرفيًا أو «حذف كلمة» لو الكلمة مش مكتوبة أصلًا، fixed = الكلمة الصح من النص المطلوب، note = سبب قصير).`
        : `The text the student was asked to write (the dictation / practice sentence): "${args.expectedText}"\nCompare the student's writing against this text word by word: any word written differently from the expected text, missing from it, or added to it counts as a spelling error in spellingErrors (original = exactly what the student wrote, or "missing word" if the word was not written at all, fixed = the correct word from the expected text, note = a short reason).`);
    }
    parts.push(ar
      ? [
          "الصورة المرفقة فيها صفحة من كراسة الطالب مكتوبة بخط يده. اقرأها وقيّمها واملأ الحقول كده:",
          "- readable: true لو قدرت تقرأ كتابة الطالب فعلًا، وfalse لو الصورة مفيهاش كتابة مقروءة.",
          "- recognizedText: النص اللي كتبه الطالب زي ما قرأته من الصورة بالظبط، بنفس لغته الأصلية، ومن غير تصحيح أي خطأ.",
          "- spelling: درجة الإملاء من ٤٠ — صحة إملاء الكلمات (الهمزات والتاء المربوطة والألف اللينة وعلامات الترقيم في العربية؛ وترتيب الحروف والأحرف الكبيرة في الإنجليزية).",
          "- clarity: درجة وضوح الخط من ٣٥ — هل الحروف متشكّلة صح ومقروءة بسهولة؟ هل النقط والحركات واضحة؟ هل فيه حروف ملتبسة أو ناقصة التشكيل؟",
          "- neatness: درجة النظام من ٢٥ — الكتابة على السطر، انتظام حجم الحروف والمسافات بين الكلمات، ونظافة الصفحة من الشطب والفوضى.",
          "- summary: ملخص مشجّع قصير (٣ جمل كحد أقصى) عن مستوى الخط والإملاء عمومًا وأهم حاجة يطوّرها.",
          "- strengths: من ٢ إلى ٤ نقاط قوة حقيقية في خط الطالب أو إملائه موجودة فعلًا في الصورة.",
          "- spellingErrors: أهم ٣ إلى ٦ أخطاء إملائية فعلية، كل واحد: original = الكلمة زي ما كتبها الطالب حرفيًا، fixed = إملاؤها الصحيح، note = السبب بجملة قصيرة بسيطة (قاعدة الهمزة، التاء المربوطة…). لو مفيش أخطاء إملائية حقيقية سيب القائمة فاضية.",
          "- letterNotes: من ٢ إلى ٤ ملاحظات محددة على تشكيل الحروف ووضوحها في كتابة الطالب دي بالذات (حرف معيّن محتاج يتشكّل أوضح، نقط ناقصة، حروف بتتلخبط مع بعض…).",
          "- tips: من ٢ إلى ٤ نصائح عملية قصيرة لتحسين الخط تنطبق على كتابة الطالب دي (مسكة القلم، الكتابة على السطر، حجم الحروف، التدريب اليومي…).",
          "- correctedText: نص الطالب نفسه بعد تصحيح أخطائه الإملائية فقط، من غير تغيير أسلوبه أو كلماته الصحيحة.",
          "أعد النتيجة كائن JSON فقط بالحقول: readable, recognizedText, spelling, clarity, neatness, summary, strengths, spellingErrors (قائمة من {original, fixed, note}), letterNotes, tips, correctedText.",
        ].join("\n")
      : [
          "The attached photo shows a page from the student's notebook, handwritten by them. Read it, mark it and fill the fields like this:",
          "- readable: true if you could actually read the student's writing, false if the photo holds no readable writing.",
          "- recognizedText: the text exactly as you read it from the photo, in its original language, without correcting any error.",
          "- spelling: spelling score out of 40 — correctness of word spelling (hamza, ta marbuta and alif layyina in Arabic; letter order and capital letters in English).",
          "- clarity: handwriting clarity score out of 35 — are the letters well formed and easy to read? Are dots and marks clear? Are any letters ambiguous or poorly formed?",
          "- neatness: neatness score out of 25 — writing on the line, consistent letter size and word spacing, and a clean page without messy crossings-out.",
          "- summary: a short encouraging summary (max 3 sentences) of the overall handwriting and spelling level and the single most important thing to improve.",
          "- strengths: 2 to 4 real strengths in the student's handwriting or spelling actually visible in the photo.",
          "- spellingErrors: the 3 to 6 most important real spelling errors, each: original = the word exactly as the student wrote it, fixed = its correct spelling, note = the reason in one short simple sentence. If there are no real spelling errors, leave the list empty.",
          "- letterNotes: 2 to 4 specific notes on letter formation and clarity in this student's writing (a specific letter that needs clearer forming, missing dots, letters that get confused with each other…).",
          "- tips: 2 to 4 short practical handwriting tips that apply to this student's writing (pen grip, staying on the line, letter size, daily practice…).",
          "- correctedText: the student's own text with only its spelling errors corrected, without changing their style or their correct words.",
          "Return ONLY a JSON object with the fields: readable, recognizedText, spelling, clarity, neatness, summary, strengths, spellingErrors (a list of {original, fixed, note}), letterNotes, tips, correctedText.",
        ].join("\n"));
    const result = await geminiJson<{
      readable: boolean; recognizedText: string; spelling: number; clarity: number; neatness: number;
      summary: string; strengths: string[];
      spellingErrors: { original: string; fixed: string; note: string }[];
      letterNotes: string[]; tips: string[]; correctedText: string;
    }>({ system, user: parts.join("\n"), image: { dataBase64: str(args.imageData), mimeType: str(args.imageMime) }, maxTokens: 4096 });
    const clampTo = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(Number(n) || 0)));
    const spelling = clampTo(result.spelling, 40);
    const clarity = clampTo(result.clarity, 35);
    const neatness = clampTo(result.neatness, 25);
    const readable = Boolean(result.readable) && String(result.recognizedText ?? "").trim().length > 0;
    return {
      readable,
      recognizedText: String(result.recognizedText ?? "").trim(),
      score: readable ? spelling + clarity + neatness : 0,
      spelling: readable ? spelling : 0,
      clarity: readable ? clarity : 0,
      neatness: readable ? neatness : 0,
      summary: String(result.summary ?? "").trim(),
      strengths: (result.strengths ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
      spellingErrors: (result.spellingErrors ?? [])
        .map((c) => ({ original: String(c.original ?? "").trim(), fixed: String(c.fixed ?? "").trim(), note: String(c.note ?? "").trim() }))
        .filter((c) => c.original && c.fixed)
        .slice(0, 8),
      letterNotes: (result.letterNotes ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
      tips: (result.tips ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
      correctedText: String(result.correctedText ?? "").trim(),
    };
  },

  translatePhotoText: async (args: Args) => {
    const session = await requireSession();
    if (!imageSignatureOk(str(args.imageData), str(args.imageMime))) throw new Error("invalid_image");
    const ar = args.lang === "ar";
    const system = ar
      ? "أنت مترجم ومعلّم إنجليزية لطيف وخبير داخل منصة امتحانك التعليمية للطلاب المصريين. مهمتك قراءة النص الإنجليزي من صورة يصوّرها الطالب (من كتابه أو كراسته أو أي مكان) وترجمته للعربية وشرحه ببساطة. اقرأ الصورة بصدق: لو مفيهاش نص إنجليزي مقروء (صورة فاضية، أو نص عربي فقط، أو كلام غير مقروء) ارجع found=false وباقي الحقول فاضية — ممنوع تخترع نصًا مش موجود. الترجمة لازم تكون طبيعية ومفهومة لطالب مصري، والشرح بعربية سهلة قريبة منه. لا تذكر أنك نموذج ذكاء اصطناعي."
      : "You are a kind, expert English translator and teacher inside the Emtehanak platform for Egyptian school students. Your job is to read the English text in a photo the student took (from their book, notebook or anywhere) and translate it into Arabic with a simple explanation. Read the photo honestly: if it holds no readable English text (a blank photo, Arabic-only text, or illegible writing), return found=false with the other fields empty — never invent text that is not there. The translation must be natural and easy for an Egyptian student, and the explanation in simple Arabic. Do not mention that you are an AI model.";
    const prompt = ar
      ? [
          "الصورة المرفقة فيها كلمة أو جملة إنجليزية صوّرها الطالب. اقرأها وترجمها واشرحها واملأ الحقول كده:",
          "- found: true لو قدرت تقرأ نصًا إنجليزيًا فعلًا من الصورة، وfalse لو مفيش نص إنجليزي مقروء.",
          "- originalText: النص الإنجليزي زي ما قرأته من الصورة بالظبط، من غير تصحيح أو إضافة (كلمة واحدة أو جملة قصيرة — لو الصورة فيها نص طويل، خد أول جملة كاملة واضحة بس).",
          "- translation: الترجمة العربية الطبيعية للنص ده.",
          "- explanation: شرح بسيط بالعربية (جملتين أو تلاتة كحد أقصى): معنى الكلمة أو الجملة، وإمتى وإزاي بتتستخدم، وأي ملحوظة لغوية مفيدة (نوع الكلمة، تصريفها، فرقها عن كلمة شبيهة…).",
          "- exampleEn: جملة إنجليزية واحدة طبيعية وبسيطة من عندك بتستخدم الكلمة أو التعبير ده استخدامًا صحيحًا وواضحًا.",
          "- exampleAr: الترجمة العربية لجملة المثال.",
          "- words: أهم ٢ إلى ٥ كلمات إنجليزية في النص الأصلي، كل واحدة: en = الكلمة الإنجليزية، ar = معناها بالعربية في سياق الجملة دي بالذات. لو النص كلمة واحدة بس، حط الكلمة نفسها ومعناها.",
          "أعد النتيجة كائن JSON فقط بالحقول: found, originalText, translation, explanation, exampleEn, exampleAr, words (قائمة من {en, ar}).",
        ].join("\n")
      : [
          "The attached photo holds an English word or sentence the student photographed. Read it, translate it, explain it and fill the fields like this:",
          "- found: true if you could actually read English text in the photo, false if there is no readable English text.",
          "- originalText: the English text exactly as you read it in the photo, without correcting or adding anything (one word or a short sentence — if the photo holds a long text, take only the first complete clear sentence).",
          "- translation: the natural Arabic translation of this text.",
          "- explanation: a simple explanation in Arabic (max 2–3 sentences): the meaning of the word or sentence, when and how it is used, and any useful language note (word type, its forms, how it differs from a similar word…).",
          "- exampleEn: one natural, simple English sentence of your own that uses this word or expression correctly and clearly.",
          "- exampleAr: the Arabic translation of the example sentence.",
          "- words: the 2 to 5 most important English words in the original text, each: en = the English word, ar = its Arabic meaning in this sentence's context specifically. If the text is a single word, list that word itself with its meaning.",
          "Return ONLY a JSON object with the fields: found, originalText, translation, explanation, exampleEn, exampleAr, words (a list of {en, ar}).",
        ].join("\n");
    const result = await geminiJson<{
      found: boolean; originalText: string; translation: string; explanation: string;
      exampleEn: string; exampleAr: string; words: { en: string; ar: string }[];
    }>({ system, user: prompt, image: { dataBase64: str(args.imageData), mimeType: str(args.imageMime) }, maxTokens: 3072 });
    const found = Boolean(result.found)
      && String(result.originalText ?? "").trim().length > 0
      && String(result.translation ?? "").trim().length > 0;
    if (!found) {
      return { found: false, id: null, originalText: "", translation: "", explanation: "", exampleEn: "", exampleAr: "", words: [] };
    }
    const words = (result.words ?? [])
      .map((w) => ({ en: String(w.en ?? "").trim(), ar: String(w.ar ?? "").trim() }))
      .filter((w) => w.en && w.ar)
      .slice(0, 6);
    const row = {
      originalText: String(result.originalText).trim().slice(0, 400),
      translation: String(result.translation).trim().slice(0, 800),
      explanation: String(result.explanation ?? "").trim().slice(0, 1200),
      exampleEn: String(result.exampleEn ?? "").trim().slice(0, 400),
      exampleAr: String(result.exampleAr ?? "").trim().slice(0, 800),
    };
    const rows = loadTranslations(session.userId);
    const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    rows.unshift({ id, ...row, words, createdAt: Date.now() });
    saveTranslations(session.userId, rows);
    return { found: true, id, ...row, words };
  },

  getTranslationAudio: async (args: Args) => {
    const session = await requireSession();
    const row = loadTranslations(session.userId).find((r) => r.id === num(args.translationId));
    if (!row) return { ok: false, url: null, total: 0 };
    const speech = row.exampleEn.trim() ? `${row.originalText.trim()} ... ${row.exampleEn.trim()}` : row.originalText.trim();
    const chunks = splitSpeechChunksLocal(speech);
    const chunk = chunks[num(args.part)];
    if (!chunk) return { ok: false, url: null, total: chunks.length };
    const url = await spokenChunkUrl(chunk, "en");
    return { ok: url !== null, url, total: chunks.length };
  },

  processSmartNote: async (args: Args) => {
    const session = await requireSession();
    const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
    if (hasImage && !imageSignatureOk(args.imageData as string, args.imageMime as string)) throw new Error("invalid_image");
    if (!hasImage && !(typeof args.text === "string" && args.text.trim().length >= 30)) throw new Error("notes_too_short");
    const ar = args.lang === "ar";
    const system = ar
      ? "أنت مساعد مذاكرة ذكي داخل منصة امتحانك التعليمية للطلاب المصريين. مهمتك تحويل ملاحظات الطالب نفسه — المكتوبة أو المصوّرة من كراسته — إلى أدوات مراجعة: ملخص أمين، ونقاط أساسية، وأسئلة اختبار ذاتي، وبطاقات مراجعة. القاعدة الذهبية: كل حاجة تطلع منك لازم تكون مستندة لملاحظات الطالب دي بس — ممنوع تضيف معلومة أو مثال أو سؤال من خارجها، وممنوع تخترع حاجة مش مكتوبة عنده. لو الصورة مفيهاش ملاحظات مقروءة (فاضية أو غير واضحة أو مش ملاحظات أصلًا) ارجع readable=false وباقي الحقول فاضية. اكتب بلغة الملاحظات نفسها: لو الملاحظات عربي اكتب عربي، ولو إنجليزي اكتب إنجليزي. لا تذكر أنك نموذج ذكاء اصطناعي."
      : "You are a smart study assistant inside the Emtehanak platform for Egyptian school students. Your job is to turn the student's OWN notes — typed, or photographed from their notebook — into review tools: a faithful summary, key points, a self-check quiz, and review flashcards. The golden rule: everything you produce must be grounded only in these notes — never add a fact, example or question from outside them, and never invent anything the student did not write. If the photo holds no readable notes (blank, illegible, or not notes at all), return readable=false with the other fields empty. Write in the notes' own language: Arabic notes get Arabic output, English notes get English output. Do not mention that you are an AI model.";
    const parts: string[] = [];
    if (hasImage) {
      parts.push(ar
        ? "الصورة المرفقة فيها صفحة من كراسة الطالب مكتوب فيها ملاحظاته بخط إيده أو مطبوعة. اقرأ الملاحظات من الصورة بدقة وحط نصها المقروء كاملًا في حقل sourceText بنفس لغته الأصلية، وبعدين ابنِ كل الحقول التانية من النص ده بس."
        : "The attached photo shows a page of the student's notebook with their notes. Read the notes from the photo accurately, put the full recognized text in the sourceText field in its original language, then build every other field from that text only.");
    } else {
      parts.push(ar
        ? `ملاحظات الطالب المكتوبة (حطها زي ما هي في حقل sourceText):\n${args.text}`
        : `The student's typed notes (echo them unchanged in the sourceText field):\n${args.text}`);
    }
    parts.push(ar
      ? [
          "املأ الحقول كده:",
          "- readable: true لو الملاحظات مقروءة وفيها محتوى دراسي فعلي، وfalse لو لأ.",
          "- title: عنوان قصير ومعبّر للملاحظات (٥ كلمات كحد أقصى) — هيتستخدم بس لو الطالب ما كتبش عنوان بنفسه.",
          "- summary: ملخص أمين للملاحظات في فقرة واحدة أو فقرتين قصيرتين (١٢٠ كلمة كحد أقصى) يعيد صياغة أفكار الطالب بترتيبها وبوضوح — من غير أي معلومة من بره الملاحظات.",
          "- keyPoints: أهم ٣ إلى ٧ نقاط أساسية في الملاحظات، كل نقطة جملة قصيرة واضحة قائمة بذاتها.",
          "- questions: من ٣ إلى ٥ أسئلة اختيار من متعدد لاختبار فهم الطالب لملاحظاته، كل سؤال: q = نص السؤال، options = ٤ اختيارات (واحدة صح بس، والباقي غلطات معقولة من نفس موضوع الملاحظات)، answer = رقم الاختيار الصح (من ٠ إلى ٣)، why = شرح قصير للإجابة الصحيحة مستند للملاحظات. وزّع مكان الإجابة الصحيحة بين الأسئلة وما تحطهاش دايمًا في نفس المكان.",
          "- cards: من ٤ إلى ٦ بطاقات مراجعة (فلاش كاردز) من أهم أفكار الملاحظات، كل بطاقة: front = سؤال قصير أو مصطلح، back = إجابته أو تعريفه المختصر من الملاحظات نفسها.",
          "أعد النتيجة كائن JSON فقط بالحقول: readable, sourceText, title, summary, keyPoints, questions (قائمة من {q, options, answer, why}), cards (قائمة من {front, back}).",
        ].join("\n")
      : [
          "Fill the fields like this:",
          "- readable: true if the notes are readable and hold real study content, false otherwise.",
          "- title: a short, apt title for the notes (max 5 words) — used only if the student did not type a title themselves.",
          "- summary: a faithful summary of the notes in one or two short paragraphs (max 120 words) restating the student's ideas in their order, clearly — with nothing from outside the notes.",
          "- keyPoints: the 3 to 7 most important key points in the notes, each a short, clear, standalone sentence.",
          "- questions: 3 to 5 multiple-choice questions testing the student's grasp of their notes, each: q = the question text, options = 4 options (only one correct; the rest plausible distractors from the notes' own topic), answer = the index of the correct option (0 to 3), why = a short explanation of the correct answer grounded in the notes. Vary the correct option's position across questions.",
          "- cards: 4 to 6 review flashcards from the notes' most important ideas, each: front = a short question or term, back = its answer or brief definition from the notes themselves.",
          "Return ONLY a JSON object with the fields: readable, sourceText, title, summary, keyPoints, questions (a list of {q, options, answer, why}), cards (a list of {front, back}).",
        ].join("\n"));
    const result = await geminiJson<{
      readable: boolean; sourceText: string; title: string; summary: string;
      keyPoints: string[];
      questions: { q: string; options: string[]; answer: number; why: string }[];
      cards: { front: string; back: string }[];
    }>({ system, user: parts.join("\n"), image: hasImage ? { dataBase64: args.imageData as string, mimeType: args.imageMime as string } : undefined, maxTokens: 4096 });
    const sourceText = String(result.sourceText || args.text || "").trim();
    const questions = (result.questions ?? [])
      .map((q) => ({
        q: String(q.q ?? "").trim(),
        options: (q.options ?? []).map((o) => String(o).trim()),
        answer: Math.max(0, Math.min(3, Math.round(Number(q.answer) || 0))),
        why: String(q.why ?? "").trim(),
      }))
      .filter((q) => q.q && q.options.length === 4 && q.options.every(Boolean) && q.why)
      .slice(0, 5);
    const cards = (result.cards ?? [])
      .map((c) => ({ front: String(c.front ?? "").trim(), back: String(c.back ?? "").trim() }))
      .filter((c) => c.front && c.back)
      .slice(0, 6);
    const keyPoints = (result.keyPoints ?? []).map((k) => String(k).trim()).filter(Boolean).slice(0, 7);
    const summary = String(result.summary ?? "").trim();
    const readable = Boolean(result.readable) && sourceText.length >= 10 && summary.length > 0
      && (questions.length > 0 || cards.length > 0);
    if (!readable) return { ok: false, note: null };
    const title = (typeof args.title === "string" && args.title.trim())
      || String(result.title ?? "").trim().slice(0, 120)
      || (ar ? "ملاحظاتي" : "My notes");
    const rows = loadSmartNotes(session.userId);
    const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const note = {
      id,
      title,
      sourceKind: (hasImage ? "photo" : "typed") as "typed" | "photo",
      sourceText: sourceText.slice(0, 6000),
      summary: summary.slice(0, 2000),
      keyPoints,
      questions,
      cards,
      createdAt: Date.now(),
    };
    rows.unshift(note);
    saveSmartNotes(session.userId, rows);
    return { ok: true, note };
  },

  listSmartNotes: async () => {
    const session = await requireSession();
    return {
      notes: loadSmartNotes(session.userId).map((r) => ({
        id: r.id,
        title: r.title,
        sourceKind: r.sourceKind,
        createdAt: r.createdAt,
        questionCount: r.questions.length,
        cardCount: r.cards.length,
      })),
    };
  },

  getSmartNote: async (args: Args) => {
    const session = await requireSession();
    const note = loadSmartNotes(session.userId).find((r) => r.id === num(args.noteId));
    return { note: note ?? null };
  },

  deleteSmartNote: async (args: Args) => {
    const session = await requireSession();
    saveSmartNotes(session.userId, loadSmartNotes(session.userId).filter((r) => r.id !== num(args.noteId)));
    return { ok: true as const };
  },

  createLessonDialogue: async (args: Args) => {
    const session = await requireSession();
    const bankId = str(args.bankId);
    const topic = str(args.topic);
    const material = await topicSummary({ bankId, topic });
    const keyPoints = material.keyPoints.map((k) => k.trim()).filter(Boolean).slice(0, 8);
    if (keyPoints.length < 2) return { ok: false, dialogue: null };
    const examples = material.examples.slice(0, 2);
    const ar = args.lang === "ar";
    const system = ar
      ? "أنت كاتب حوارات تعليمية ممتعة داخل منصة امتحانك للطلاب المصريين. حوّل مادة الدرس المُعطاة لك إلى حوار صوتي قصير بين شخصيتين: «نور» معلّمة ودودة تشرح، و«عمر» طالب فضولي يسأل ويستغرب ويجرّب ويلخّص. القاعدة الذهبية: كل معلومة أو قانون أو مثال في الحوار لازم ييجي من نقاط الدرس وأمثلته المُعطاة لك بس — ممنوع تضيف أي معلومة من خارجها، وممنوع تخترع أرقامًا أو أمثلة جديدة؛ أسئلة عمر وربطه بالحياة اليومية يكون بكلام عام من غير حقائق جديدة. الحوار من ١٠ إلى ١٤ سطرًا، يتبادل فيه المتحدثان (ما يزيدش كلام واحد عن سطرين ورا بعض). كل سطر جملة أو جملتين قصيرتين كحد أقصى (٢٠٠ حرف). البداية: عمر يسأل سؤالًا مشوّقًا عن الدرس أو نور تفتح بموقف بسيط. في النص: نور تشرح فكرة فكرة من النقاط بالترتيب، وعمر يسأل «ليه؟» و«إزاي؟» ويحاول يجاوب أو يطبّق على مثال من الأمثلة المُعطاة، ولو غلط تصحح له نور بلطف من نفس المادة. النهاية: عمر يلخّص أهم الأفكار بكلماته، ونور تشجعه وتسأله سؤالًا أخيرًا صغيرًا من الأمثلة وتجاوب هي عليه. اكتب بعربية سهلة قريبة من الطالب وروح خفيفة من غير مبالغة، ومتقولش إنك نموذج ذكاء اصطناعي."
      : "You are a writer of fun educational dialogues inside the Emtehanak platform for Egyptian school students. Turn the lesson material given to you into a short spoken dialogue between two characters: “Nour”, a friendly teacher who explains, and “Omar”, a curious student who asks, wonders, tries and sums up. The golden rule: every fact, law or example in the dialogue must come only from the lesson points and examples given to you — never add a fact from outside them and never invent new numbers or examples; Omar's questions and everyday links stay general, with no new facts. The dialogue is 10 to 14 lines, the speakers alternate (never more than two lines in a row for one speaker). Each line is at most one or two short sentences (200 characters). Start with Omar asking an intriguing question about the lesson, or Nour opening with a simple situation. In the middle: Nour explains the points one idea at a time, in order, while Omar asks “why?” and “how?”, tries to answer or apply a given example, and if he slips Nour corrects him kindly from the same material. End with Omar summarising the main ideas in his own words, and Nour encouraging him, asking one last small question from the examples and answering it herself. Write in easy, warm English with a light touch, and do not mention that you are an AI model.";
    const pointsBlock = keyPoints.map((k, i) => `${i + 1}. ${k}`).join("\n");
    const examplesBlock = examples.length > 0
      ? examples.map((ex, i) => `${ar ? "مثال" : "Example"} ${i + 1}: ${ex.q} — ${ar ? "الإجابة" : "Answer"}: ${ex.answer} — ${ar ? "الشرح" : "Why"}: ${ex.why}`).join("\n")
      : "";
    const prompt = ar
      ? `الدرس: ${topic}\nنقاط الدرس الأساسية (المادة الوحيدة المسموح بها):\n${pointsBlock}${examplesBlock ? `\nأمثلة محلولة من الدرس:\n${examplesBlock}` : ""}\n\nاكتب الحوار الآن: كل سطر speaker يساوي "teacher" لنور أو "student" لعمر، وtext هو كلامه في السطر ده. أعد النتيجة كائن JSON فقط بالحقل lines (قائمة من {speaker, text}).`
      : `Lesson: ${topic}\nThe lesson's key points (the only material allowed):\n${pointsBlock}${examplesBlock ? `\nWorked examples from the lesson:\n${examplesBlock}` : ""}\n\nWrite the dialogue now: each line's speaker is "teacher" for Nour or "student" for Omar, and text is what they say in that line. Return ONLY a JSON object with the field lines (a list of {speaker, text}).`;
    const result = await geminiJson<{ lines: { speaker: "teacher" | "student"; text: string }[] }>({ system, user: prompt, maxTokens: 4096 });
    const lines = (result.lines ?? [])
      .map((l) => ({
        speaker: (l.speaker === "student" ? "student" : "teacher") as "teacher" | "student",
        text: String(l.text ?? "").replace(/\s+/g, " ").trim().slice(0, 400),
      }))
      .filter((l) => l.text.length >= 2)
      .slice(0, 16);
    const speakers = new Set(lines.map((l) => l.speaker));
    if (lines.length < 6 || speakers.size < 2) return { ok: false, dialogue: null };
    const rows = loadDialogues(session.userId);
    const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const dialogue = {
      id,
      bankId,
      topic,
      lang: (args.lang === "en" ? "en" : "ar") as "ar" | "en",
      questionCount: material.topicCount,
      keyPoints,
      lines,
      createdAt: Date.now(),
    };
    rows.unshift({ id, bankId, topic, lang: dialogue.lang, lines, createdAt: dialogue.createdAt });
    saveDialogues(session.userId, rows);
    return { ok: true, dialogue };
  },

  listLessonDialogues: async () => {
    const session = await requireSession();
    return {
      dialogues: loadDialogues(session.userId).map((r) => ({
        id: r.id,
        bankId: r.bankId,
        topic: r.topic,
        lang: r.lang,
        lineCount: r.lines.length,
        createdAt: r.createdAt,
      })),
    };
  },

  getLessonDialogue: async (args: Args) => {
    const session = await requireSession();
    const row = loadDialogues(session.userId).find((r) => r.id === num(args.dialogueId));
    if (!row) return { dialogue: null };
    return {
      dialogue: {
        id: row.id,
        bankId: row.bankId,
        topic: row.topic,
        lang: row.lang,
        questionCount: 0,
        keyPoints: [] as string[],
        lines: row.lines,
        createdAt: row.createdAt,
      },
    };
  },

  deleteLessonDialogue: async (args: Args) => {
    const session = await requireSession();
    saveDialogues(session.userId, loadDialogues(session.userId).filter((r) => r.id !== num(args.dialogueId)));
    return { ok: true as const };
  },

  getLessonDialogueAudio: async (args: Args) => {
    const session = await requireSession();
    const row = loadDialogues(session.userId).find((r) => r.id === num(args.dialogueId));
    if (!row) return { ok: false, url: null, total: 0 };
    const line = row.lines[num(args.lineIndex)];
    if (!line) return { ok: false, url: null, total: 0 };
    const chunks = splitSpeechChunksLocal(line.text);
    const chunk = chunks[num(args.part)];
    if (!chunk) return { ok: false, url: null, total: chunks.length };
    const url = await spokenChunkUrl(chunk, row.lang);
    return { ok: url !== null, url, total: chunks.length };
  },
});

// ---------- AI-tools local stores (translations / notes / dialogues) ----------

interface StoredTranslation {
  id: number;
  originalText: string;
  translation: string;
  explanation: string;
  exampleEn: string;
  exampleAr: string;
  words: { en: string; ar: string }[];
  createdAt: number;
}

function loadTranslations(userId: string): StoredTranslation[] {
  return readJson<StoredTranslation[]>(`${DATA_PREFIX}translations.${userId}`, []);
}
function saveTranslations(userId: string, rows: StoredTranslation[]): void {
  writeJson(`${DATA_PREFIX}translations.${userId}`, rows.slice(0, 40));
}

interface StoredSmartNote {
  id: number;
  title: string;
  sourceKind: "typed" | "photo";
  sourceText: string;
  summary: string;
  keyPoints: string[];
  questions: { q: string; options: string[]; answer: number; why: string }[];
  cards: { front: string; back: string }[];
  createdAt: number;
}

function loadSmartNotes(userId: string): StoredSmartNote[] {
  return readJson<StoredSmartNote[]>(`${DATA_PREFIX}smartnotes.${userId}`, []);
}
function saveSmartNotes(userId: string, rows: StoredSmartNote[]): void {
  writeJson(`${DATA_PREFIX}smartnotes.${userId}`, rows.slice(0, 60));
}

interface StoredDialogue {
  id: number;
  bankId: string;
  topic: string;
  lang: "ar" | "en";
  lines: { speaker: "teacher" | "student"; text: string }[];
  createdAt: number;
}

function loadDialogues(userId: string): StoredDialogue[] {
  return readJson<StoredDialogue[]>(`${DATA_PREFIX}dialogues.${userId}`, []);
}
function saveDialogues(userId: string, rows: StoredDialogue[]): void {
  writeJson(`${DATA_PREFIX}dialogues.${userId}`, rows.slice(0, 30));
}

// ---------- dispatch ----------

const NOT_AVAILABLE =
  "هذه الميزة غير متاحة في نسخة GitHub Pages — تحتاج خادم المنصة. " +
  "This feature is not available in the GitHub Pages edition — it needs the platform server.";

export async function dispatchStaticAction(name: string, args: Args): Promise<unknown> {
  // Before anything else: if this page load arrived from a Supabase
  // recovery email link, capture (and hold) its session first, so
  // getMe / getPasswordRecovery already see it.
  captureRecoveryLink();
  const handler = handlers[name];
  if (!handler) throw new Error(NOT_AVAILABLE);
  return handler(args ?? {});
}
