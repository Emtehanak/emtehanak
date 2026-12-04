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
// platform's natural server voice stays hosted-only). Online BOARD
// matches by code also work, over Supabase Realtime broadcast
// channels (realtimeMatch.ts, handlers below). Features that still
// fundamentally need the platform server — photo OCR/translation
// without a Gemini key, handwriting review, live duels and word
// races, study rooms, team battles, tournaments, contests, the
// community, friends, and the admin panel — are NOT faked here:
// their actions answer with a clear "not available in the GitHub
// Pages edition" error. See PUBLISHING.md for the full honest list.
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
});

function loadExtras(userId: string): LocalExtras {
  return { ...blankExtras(), ...readJson<Partial<LocalExtras>>(`${DATA_PREFIX}extras.${userId}`, {}) };
}
function saveExtras(userId: string, extras: LocalExtras): void {
  writeJson(`${DATA_PREFIX}extras.${userId}`, extras);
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
    banned: false,
    bannedAt: null,
    banReason: null,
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

function rankInfoFor(session: SbSession) {
  const games = loadGameResults(session.userId);
  const attempts = loadAttempts(session.userId);
  const gamePoints = games.reduce((s, r) => s + r.points, 0);
  const examPoints = attempts.reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
  const points = gamePoints + examPoints;
  return {
    tier: rankTierOf(points),
    points,
    gamePoints,
    examPoints,
    nextAt: rankNextAt(points),
    granted: false,
    levelOverride: null,
    rankOverride: null,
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

function computeGameStats(rows: LocalGameResult[], today: string) {
  const sorted = [...rows].sort((a, b) => b.id - a.id);
  const totalPoints = rows.reduce((s, r) => s + r.points, 0);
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
    levelOverride: null,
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
  const level = levelOfPoints(points);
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
      const profile = await fetchProfile(session);
      if (!profile) return { user: null, rank: null };
      return { user: toPublicUser(session, profile), rank: rankInfoFor(session) };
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

function storeState(userId: string, today: string) {
  const games = loadGameResults(userId);
  const purchases = loadPurchases(userId);
  const extras = loadExtras(userId);
  const totalEarned = games.reduce((s, r) => s + r.points, 0);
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
  reportCheatAttempt: async () => ({ ok: true as const }),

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
    return computeGameStats(loadGameResults(session.userId), str(args.today));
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
    return { pointsAwarded: points, totalPoints, level: levelOfPoints(Math.max(0, totalPoints)) };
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
    const profile = await fetchProfile(session);
    const games = loadGameResults(session.userId);
    const attempts = loadAttempts(session.userId);
    const usage = loadUsage(session.userId);
    const gamePoints = games.reduce((s, r) => s + r.points, 0);
    const answered = attempts.reduce((s, r) => s + r.total, 0);
    const correctTotal = attempts.reduce((s, r) => s + r.correct, 0);
    const successPct = answered > 0 ? Math.round((correctTotal / answered) * 1000) / 10 : null;
    const usageMinutes = Object.values(usage).reduce((s, m) => s + m, 0);
    const rankPts = gamePoints + correctTotal * LEAGUE_EXAM_POINT_PER_CORRECT;
    const entry = (points: number) => ({
      rank: 1,
      name: profile?.name ?? "",
      avatarPreset: loadExtras(session.userId).avatarPreset,
      avatarUrl: null,
      profileStyle: loadExtras(session.userId).profileStyle,
      rankTier: rankTierOf(rankPts),
      points,
      gamesPlayed: games.length,
      successPct,
      exams: attempts.length,
      questionsAnswered: answered,
      usageMinutes,
      isMe: true,
    });
    return {
      games: games.length > 0 ? [entry(gamePoints)] : [],
      scores: attempts.length > 0 ? [entry(correctTotal * LEAGUE_EXAM_POINT_PER_CORRECT)] : [],
      usage: usageMinutes > 0 ? [entry(usageMinutes)] : [],
      me: {
        gamesRank: games.length > 0 ? 1 : null,
        gamesPoints: gamePoints,
        scoresRank: attempts.length > 0 ? 1 : null,
        successPct,
        usageRank: usageMinutes > 0 ? 1 : null,
        usageMinutes,
      },
    };
  },
  getWeeklyLeague: async (args: Args) => {
    // The cross-student league needs the platform server (RLS gives
    // each student only their own rows); in this edition the student
    // sees their own week only — documented in PUBLISHING.md.
    const today = str(args.today) || new Date().toISOString().slice(0, 10);
    const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
    const weekStart = shiftLocalDate(today, -((dow + 6) % 7));
    const weekEnd = shiftLocalDate(weekStart, 6);
    const prevWeekStart = shiftLocalDate(weekStart, -7);
    const prevWeekEnd = shiftLocalDate(weekStart, -1);
    const session = await currentSession();
    if (!session) {
      return { weekStart, weekEnd, prevWeekStart, prevWeekEnd, entries: [], champions: [], me: null, myPrevRank: null, myPrevPoints: 0 };
    }
    const weekPoints = (start: string, end: string) => {
      const games = loadGameResults(session.userId).filter((r) => r.localDate >= start && r.localDate <= end);
      const attempts = loadAttempts(session.userId).filter((a) => {
        const day = a.createdAt.slice(0, 10);
        return day >= start && day <= end;
      });
      const gamePoints = games.reduce((s, r) => s + r.points, 0);
      const examPoints = attempts.reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
      return { gamePoints, examPoints, points: gamePoints + examPoints };
    };
    const cur = weekPoints(weekStart, weekEnd);
    const prev = weekPoints(prevWeekStart, prevWeekEnd);
    const profile = await fetchProfile(session);
    const extras = loadExtras(session.userId);
    const allTimeRankPts = loadGameResults(session.userId).reduce((s, r) => s + r.points, 0)
      + loadAttempts(session.userId).reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
    const entry = {
      rank: 1,
      name: profile?.name ?? "",
      avatarPreset: extras.avatarPreset,
      avatarUrl: null,
      profileStyle: extras.profileStyle,
      rankTier: rankTierOf(allTimeRankPts),
      points: cur.points,
      gamePoints: cur.gamePoints,
      examPoints: cur.examPoints,
      isMe: true,
    };
    return {
      weekStart,
      weekEnd,
      prevWeekStart,
      prevWeekEnd,
      entries: cur.points > 0 ? [entry] : [],
      champions: [],
      me: cur.points > 0 ? { rank: 1, points: cur.points, gamePoints: cur.gamePoints, examPoints: cur.examPoints } : null,
      myPrevRank: null,
      myPrevPoints: prev.points,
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
    return storeState(session.userId, str(args.today));
  },
  buyStoreItem: async (args: Args) => {
    const session = await currentSession();
    if (!session) return { ok: false, error: "unauthorized", balance: 0, profileStyle: null };
    const userId = session.userId;
    const extras = loadExtras(userId);
    const item = STORE_ITEMS.find((i) => i.id === str(args.itemId));
    if (!item) return { ok: false, error: "unknown_item", balance: 0, profileStyle: extras.profileStyle };
    const state = storeState(userId, str(args.today));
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
      const level = levelOfPoints(loadGameResults(session.userId).reduce((s, r) => s + r.points, 0));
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
      const level = levelOfPoints(loadGameResults(session.userId).reduce((s, r) => s + r.points, 0));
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
