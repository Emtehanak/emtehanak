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
// local engine answering from the shipped banks + curriculum facts,
// and optional Gemini with the student's own key (localAi.ts) — the
// chat surfaces call that engine directly rather than these actions.
// Assistant voice here is the browser's own speech synthesis (the
// platform's natural server voice stays hosted-only), and the spoken
// surfaces (topic explanations, read-aloud questions, the oral exam,
// pronunciation and recitation models) speak through it too. Online
// BOARD matches work in full — by code, by quick match and through
// the open-challenges lobby — over Supabase Realtime (realtimeMatch.ts).
// Points, levels and ranks merge this device's rows with the
// account's Supabase-mirrored totals, so they match the hosted
// edition across devices. The admin panel works as well: accounts,
// roles, points and level/rank control read and write the shared
// Supabase tables, while bans, announcements, curriculum-fact edits
// and guardian links live in a device-wide store (the four Supabase
// tables have no room for them) — real on the managing device, as
// PUBLISHING.md states honestly. Features that still fundamentally
// need the platform server — photo OCR/translation without a Gemini
// key, handwriting review, live duels and word races, study rooms,
// team battles, tournaments, the community and friends — are NOT
// faked here: their actions answer with a clear "not available in
// the GitHub Pages edition" error. See PUBLISHING.md for the full
// honest list.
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
} from "./staticBanks";
import { FACTS_OVERRIDE_KEY, getEffectiveFacts } from "./curriculumFacts";
import { PUBLISH_GUIDE_MD, PUBLISH_RLS_SQL } from "./publishKit";

// ---------- storage keys ----------

const SESSION_KEY = "emtehanak.sb.session.v1";
const PROFILE_KEY = "emtehanak.sb.profile.v1";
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
interface AdminStore {
  overrides: Record<string, AdminOverride>;
  bans: Record<string, AdminBan>;
  announcements: StoredAnnouncement[];
  announcementEntries: Record<string, string[]>;
  links: Record<string, string[]>;
  cheat: Record<string, StoredCheatEvent[]>;
}

const blankAdminStore = (): AdminStore => ({
  overrides: {},
  bans: {},
  announcements: [],
  announcementEntries: {},
  links: {},
  cheat: {},
});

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

interface RemoteTotals { gamePoints: number; examCorrect: number; gamesCount: number; attemptsCount: number }
const remoteTotalsCache = new Map<string, { at: number; totals: RemoteTotals }>();

async function fetchRemoteTotals(session: SbSession): Promise<RemoteTotals> {
  const cached = remoteTotalsCache.get(session.userId);
  if (cached && Date.now() - cached.at < 20_000) return cached.totals;
  const totals: RemoteTotals = { gamePoints: 0, examCorrect: 0, gamesCount: 0, attemptsCount: 0 };
  try {
    const [gamesRes, attemptsRes] = await Promise.all([
      sbFetch(`/rest/v1/game_results?select=points&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
      sbFetch(`/rest/v1/attempts?select=score&user_id=eq.${session.userId}&limit=5000`, { method: "GET" }, session.accessToken),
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
    }
  } catch { /* offline: local totals stand */ }
  remoteTotalsCache.set(session.userId, { at: Date.now(), totals });
  return totals;
}

async function fetchProfile(session: SbSession, externalSignal?: AbortSignal): Promise<SbProfile | null> {
  try {
    const res = await sbFetch(
      `/rest/v1/profiles?select=id,email,full_name,role,stage,grade,created_at&id=eq.${session.userId}`,
      { method: "GET" },
      session.accessToken,
      12000,
      externalSignal,
    );
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.body) && res.body[0]) {
      const row = res.body[0] as Record<string, unknown>;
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
      writeJson(PROFILE_KEY, profile);
      return profile;
    }
  } catch { /* offline: fall back to the cached profile below */ }
  return readJson<SbProfile | null>(PROFILE_KEY, null);
}

async function upsertProfile(session: SbSession, profile: SbProfile, externalSignal?: AbortSignal): Promise<void> {
  writeJson(PROFILE_KEY, profile);
  try {
    await sbFetch("/rest/v1/profiles", {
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
  } catch { /* best effort — the cached profile keeps the app working */ }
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
    avatarUrl: null,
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
    const res = await sbFetch("/auth/v1/recover", {
      method: "POST",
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

/** After a session opens: make sure the profiles row exists, then build the user. */
async function finishSignIn(session: SbSession, pending?: PendingVerification, externalSignal?: AbortSignal) {
  saveSession(session);
  let profile = await fetchProfile(session, externalSignal);
  if (!profile) {
    profile = {
      name: pending?.name ?? "",
      role: (pending?.role as SbProfile["role"]) ?? "student",
      stage: pending?.stage ?? null,
      grade: pending?.grade ?? null,
      createdAt: new Date().toISOString(),
    };
    await upsertProfile(session, profile, externalSignal);
  } else if (pending?.name && !profile.name) {
    profile = { ...profile, name: pending.name, role: (pending.role as SbProfile["role"]) ?? profile.role, stage: pending.stage ?? profile.stage, grade: pending.grade ?? profile.grade };
    await upsertProfile(session, profile, externalSignal);
  }
  lsDel(PENDING_KEY);
  setPendingPassword(null);
  // A banned account cannot sign in (the hosted edition refuses it
  // on every path): the ban recorded on this device ends the sign-in
  // here, before any session is kept.
  if (loadAdminStore().bans[session.userId]) {
    saveSession(null);
    return authFail("account_banned");
  }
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
  };
}

function computeGameStats(rows: LocalGameResult[], today: string, opts?: { remotePoints?: number; levelOverride?: number | null }) {
  const sorted = [...rows].sort((a, b) => b.id - a.id);
  // Cross-device parity: points mirrored to Supabase (earned in the
  // hosted edition or on another device) count toward the total —
  // and with it the level — exactly like the server's single pool.
  const totalPoints = Math.max(rows.reduce((s, r) => s + r.points, 0), opts?.remotePoints ?? 0);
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
    gamesPlayed: rows.length,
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
  // Duel / league / tournament certificates stay unearned in this
  // edition: those competitions need the platform server and do not
  // exist here (their progress honestly reads 0).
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
    { kind: "duelchamp", earned: false, progress: 0, target: 5, metric: 0 },
    { kind: "duelking", earned: false, progress: 0, target: 15, metric: 0 },
    { kind: "duelveteran", earned: false, progress: 0, target: 20, metric: 0 },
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
    writeJson(SETTINGS_KEY, (args.values ?? {}) as Record<string, string>);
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
    // Create the Supabase Auth user with the chosen password. When the
    // email already has an account, GoTrue answers with an obfuscated
    // user (empty identities) — surface the same "already registered"
    // outcome the hosted edition shows.
    let fresh = false;
    let signUpError: string | null = null;
    try {
      const res = await sbFetch("/auth/v1/signup", {
        method: "POST",
        body: JSON.stringify({ email: ident.identifier, password: str(args.password) }),
      }, undefined, 60000);
      if (res.body && typeof res.body === "object") {
        const identities = (res.body as Record<string, unknown>).identities;
        fresh = Array.isArray(identities) && identities.length > 0;
      }
      if (!(res.status >= 200 && res.status < 300)) signUpError = sbErrorText(res.body, res.status);
    } catch {
      signUpError = "supabase_unreachable";
    }
    if (signUpError) return authFail(signUpError === "supabase_unreachable" ? "supabase_unreachable" : "server_error");
    if (!fresh) return authFail("identifier_taken");
    // Two-step sign-in, exactly like the hosted edition: registration
    // alone opens no session — an emailed 8-digit code (Supabase →
    // Brevo) must be entered first.
    const pending: PendingVerification = {
      email: ident.identifier,
      name: str(args.name),
      role,
      stage: (args.stage as string | null) ?? null,
      grade: (args.grade as string | null) ?? null,
    };
    writeJson(PENDING_KEY, pending);
    setPendingPassword(str(args.password));
    // Bounded send (single attempt, 20s): registration still verifies
    // by emailed code — a brand-new account must prove it owns the
    // email — but the wait for the send is capped well inside the
    // screen's ceiling, and a slow send still lands on the code step,
    // where the resend button (with its own bounded call) can retry.
    const sent = await sendOtp(ident.identifier, false, { timeoutMs: 20000, strict: true });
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
      // Registration path: the account was created moments ago and the
      // emailed code may be a *confirmation* code rather than a sign-in
      // code. Confirm it, then sign in with the pending password.
      const conf = await verifyOtp(ident.identifier, code, "signup", { timeoutMs: 20000, strict: true });
      if (conf.session) return finishSignIn(conf.session, pending ?? undefined);
      const pw = getPendingPassword();
      if (pw) {
        const grant = await passwordGrant(ident.identifier, pw, { timeoutMs: 20000, strict: true });
        if (grant.session) return finishSignIn(grant.session, pending ?? undefined);
      }
      return authFail("invalid_code");
    }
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
      const profile = await fetchProfile(session);
      if (!profile) return { user: null, rank: null };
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
    lsDel(PROFILE_KEY);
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
    if (preset === "custom") return { ok: false, error: "no_custom_photo", user: null };
    const extras = loadExtras(session.userId);
    extras.avatarPreset = preset;
    saveExtras(session.userId, extras);
    return { ok: true, error: null, user: toPublicUser(session, profile) };
  },

  uploadAvatarPhoto: async () => {
    // Photo upload needs blob storage; the Pages edition has none.
    throw new Error("static_unavailable");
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

function storeState(userId: string, today: string, remoteEarned = 0) {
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
  return {
    balance: totalEarned - totalSpent,
    totalEarned,
    totalSpent,
    items: STORE_ITEMS.map((item) => ({
      id: item.id,
      cost: item.cost,
      kind: item.kind,
      owned: item.kind === "style" ? ownedStyles.has(item.id)
        : item.kind === "companion" ? ownedCompanion.has(item.id)
        : item.kind === "robot" ? ownedRobot.has(item.id) : false,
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

/** Mirror one game result to Supabase (best effort, same shape as the server mirror). */
async function mirrorGameResult(session: SbSession, game: string, points: number): Promise<void> {
  try {
    await sbFetch("/rest/v1/game_results", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: session.userId, game, points }),
    }, session.accessToken);
  } catch { /* best effort */ }
}

async function mirrorAttempt(session: SbSession, subject: string, score: number, total: number): Promise<void> {
  try {
    await sbFetch("/rest/v1/attempts", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: session.userId, subject, score, total }),
    }, session.accessToken);
  } catch { /* best effort */ }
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
    void mirrorAttempt(session, attempt.subject, attempt.correct, attempt.total);
    return { id: attempt.id };
  },
  listAttempts: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { attempts: [], stats: statsOf([]) };
    const all = [...loadAttempts(session.userId)].sort((a, b) => b.id - a.id);
    const limit = typeof args.limit === "number" ? args.limit : 30;
    return { attempts: all.slice(0, limit).map(attemptSummary), stats: statsOf(all) };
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
    // Mirror the day total to Supabase usage_minutes when that table
    // exists (best effort — the local record is authoritative here).
    void (async () => {
      try {
        await sbFetch("/rest/v1/usage_minutes", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ user_id: session.userId, local_date: date, minutes: usage[date] }),
        }, session.accessToken);
      } catch { /* table may not exist — local record stands */ }
    })();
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
    // is merged with this device's fuller local data (max per field),
    // and my avatar/style come from my local extras like the server's
    // profile fields.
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
      });
    }
    const mine = rowsByUser.get(session.userId) ?? {
      userId: session.userId, name: "", gamePoints: 0, gamesPlayed: 0,
      answered: 0, correct: 0, exams: 0, usageMinutes: 0,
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
      const extras = isMe ? loadExtras(r.userId) : null;
      const rankPts = r.gamePoints + r.correct * LEAGUE_EXAM_POINT_PER_CORRECT;
      return {
        rank,
        name: r.name,
        avatarPreset: extras?.avatarPreset ?? null,
        avatarUrl: null,
        profileStyle: extras?.profileStyle ?? null,
        rankTier: isMe ? rankInfoFromTotals(r.userId, r.gamePoints, r.correct).tier : rankTierOf(rankPts),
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
        };
      }).filter((e) => e.points > 0 && e.name.length > 0)
        .sort((a, b) => b.points - a.points);
      return list;
    };
    const toEntry = (e: ReturnType<typeof standings>[number], i: number) => {
      const isMe = e.userId === session.userId;
      const extras = isMe ? loadExtras(e.userId) : null;
      return {
        rank: i + 1,
        name: e.name,
        avatarPreset: extras?.avatarPreset ?? null,
        avatarUrl: null,
        profileStyle: extras?.profileStyle ?? null,
        rankTier: isMe
          ? rankInfoFromTotals(e.userId, totals.get(e.userId)?.gamePoints ?? 0, totals.get(e.userId)?.correctAnswers ?? 0).tier
          : rankTierOf(e.allTimePts),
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
    return storeState(session.userId, str(args.today), remote.gamePoints);
  },
  buyStoreItem: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", balance: 0, profileStyle: null };
    const userId = session.userId;
    const extras = loadExtras(userId);
    const item = STORE_ITEMS.find((i) => i.id === str(args.itemId));
    if (!item) return { ok: false, error: "unknown_item", balance: 0, profileStyle: extras.profileStyle };
    const remote = await fetchRemoteTotals(session);
    const state = storeState(userId, str(args.today), remote.gamePoints);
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
      saveExtras(userId, extras);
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
      if (!owned) return { ok: false, error: "not_owned", profileStyle: extras.profileStyle };
    }
    extras.profileStyle = style;
    saveExtras(session.userId, extras);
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
      if (!owned && !(def.freeLevel !== null && level >= def.freeLevel)) return { ok: false, error: "not_owned" };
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
      if (!owned && !free) return { ok: false, error: "not_owned" };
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
// stay server-only in this edition (they need a shared waiting list),
// so those two actions keep the honest not-available answer.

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
}

async function fetchAllRows(
  session: SbSession,
  table: string,
  select: string,
  limit = 5000,
): Promise<Record<string, unknown>[]> {
  try {
    const res = await sbFetch(
      `/rest/v1/${table}?select=${select}&limit=${limit}`,
      { method: "GET" },
      session.accessToken,
    );
    return Array.isArray(res.body) ? (res.body as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function fetchAllProfiles(session: SbSession): Promise<SbProfileRow[]> {
  const rows = await fetchAllRows(session, "profiles", "id,email,full_name,role,stage,grade,created_at", 500);
  return rows.map((r) => ({
    id: String(r.id ?? ""),
    email: String(r.email ?? ""),
    full_name: String(r.full_name ?? ""),
    role: ["student", "parent", "teacher", "admin"].includes(String(r.role)) ? String(r.role) : "student",
    stage: typeof r.stage === "string" ? r.stage : null,
    grade: typeof r.grade === "string" ? r.grade : null,
    created_at: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
  })).filter((r) => r.id.length > 0);
}

function publicUserFromRow(row: SbProfileRow): PublicUser {
  const extras = loadExtras(row.id);
  const ban = loadAdminStore().bans[row.id];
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
    avatarPreset: extras.avatarPreset,
    avatarUrl: null,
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
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name]));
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
      : publicUserFromRow({
          id: target.userId, email: target.email, full_name: target.name,
          role: "student", stage: null, grade: null, created_at: new Date().toISOString(),
        });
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
        user: row ? publicUserFromRow(row) : publicUserFromRow({
          id: studentId, email: "", full_name: "", role: "student", stage: null, grade: null,
          created_at: new Date().toISOString(),
        }),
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
    if (local.length > 0) {
      const sorted = [...local].sort((a, b) => b.id - a.id);
      return { student: publicUserFromRow(row), attempts: sorted.slice(0, limit).map(attemptSummary), stats: statsOf(local) };
    }
    const attemptRows = await fetchAllRows(session, "attempts", "user_id,subject,score,total,created_at");
    const mine = attemptRows.filter((r) => r.user_id === row.id);
    const pseudo: LocalAttempt[] = mine.map((r, i) => {
      const total = num(r.total);
      const correct = num(r.score);
      return {
        id: i + 1, bankId: "", stage: "", grade: "", subject: String(r.subject ?? ""),
        topic: null, mode: "exam", total, correct,
        scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
        durationSec: 0, timeLimitSec: null,
        createdAt: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
        detail: [],
      };
    }).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return { student: publicUserFromRow(row), attempts: pseudo.slice(0, limit).map(attemptSummary), stats: statsOf(pseudo) };
  },

  // ----- official announcements & contests -----
  getAnnouncements: async () => {
    const session = await currentSession();
    if (!session) return { ok: false, items: [] };
    const profile = await fetchProfile(session);
    if (!profile) return { ok: false, items: [] };
    const store = loadAdminStore();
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
    let attempts: LocalAttempt[] = local;
    if (local.length === 0) {
      const attemptRows = await fetchAllRows(admin.session, "attempts", "user_id,subject,score,total,created_at");
      attempts = attemptRows
        .filter((r) => r.user_id === target.id)
        .map((r, i) => {
          const total = num(r.total);
          const correct = num(r.score);
          return {
            id: i + 1, bankId: "", stage: "", grade: "", subject: String(r.subject ?? ""),
            topic: null, mode: "exam", total, correct,
            scorePct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
            durationSec: 0, timeLimitSec: null,
            createdAt: typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
            detail: [],
          };
        });
    }
    const sorted = [...attempts].sort((a, b) => b.id - a.id || (a.createdAt < b.createdAt ? 1 : -1));
    const localGames = loadGameResults(target.id);
    const totals = await fetchAccountTotals(admin.session);
    const t = totals.get(target.id);
    const gamePoints = Math.max(localGames.reduce((s, r) => s + r.points, 0), t?.gamePoints ?? 0);
    const gamesPlayed = Math.max(localGames.length, t?.gamesPlayed ?? 0);
    const correctAnswers = Math.max(
      attempts.reduce((s, r) => s + r.correct, 0),
      t?.correctAnswers ?? 0,
    );
    // Usage: local per-day rows when present, else Supabase rows.
    const localUsage = loadUsage(target.id);
    let usageDays: { date: string; minutes: number }[] = [];
    if (Object.keys(localUsage).length > 0) {
      usageDays = Object.entries(localUsage)
        .map(([date, minutes]) => ({ date, minutes }))
        .sort((a, b) => b.date.localeCompare(a.date));
    } else {
      const usageRows = await fetchAllRows(admin.session, "usage_minutes", "user_id,local_date,minutes");
      const byDay = new Map<string, number>();
      for (const r of usageRows) {
        if (r.user_id !== target.id) continue;
        const day = typeof r.local_date === "string" ? r.local_date : "";
        if (day) byDay.set(day, (byDay.get(day) ?? 0) + num(r.minutes));
      }
      usageDays = [...byDay.entries()].map(([date, minutes]) => ({ date, minutes })).sort((a, b) => b.date.localeCompare(a.date));
    }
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
      stats: statsOf(attempts),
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
