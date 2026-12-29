// Actions for منصة امتحانك (Emtehanak exam platform).
//
// Question banks are read-only reference content served lazily by the
// privileged `sampleBank` contract (one subject file per exam).
//
// Accounts: users register with an email or an Egyptian mobile number plus
// a password (stored only as a salted PBKDF2 hash). Login returns an opaque
// session token the client keeps (localStorage when "remember me" is on,
// sessionStorage otherwise). Attempts are owned by `user_id`; rows with a
// null owner are pre-account "guest" progress and are claimed by the first
// account that registers/logs in, so old local progress moves to the
// account. Parents/teachers link a student by the student's identifier or
// personal link code and can read that student's progress report.
//
// Supabase: email accounts are mirrored to the project's Supabase server
// (see server/src/supabase-config.ts — public anon key only, never the
// service_role key). Registration also creates the Supabase Auth user,
// email sign-in codes are sent and verified by Supabase Auth (8-digit OTP),
// and the first Supabase sign-in with the same email links a pre-existing
// local account to its permanent Supabase UUID (`users.supabase_id`).
// Profiles, attempts and game results are then mirrored to the Supabase
// tables. Every Supabase call is best-effort through the privileged
// handlers: when Supabase is unreachable or rejects a call, the platform's
// own server remains the working fallback (local 6-digit codes, local
// progress) and nothing the student does is blocked or lost.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import * as schema from "./schema";
import { PrivilegedContracts } from "@space/privileged";
import { SUPABASE_URL } from "./supabase-config";
import { boardApplyEncoded, boardSideToMove, boardTurnOf } from "./boardgames";

// ---------- shared schemas ----------

const questionSchema = z.object({
  q: z.string(),
  options: z.array(z.string()),
  answer: z.number().int(),
  why: z.string(),
  ref: z.string().optional(),
  unit: z.string().optional(),
  track: z.string().optional(),
});

const detailItemSchema = questionSchema.extend({
  chosen: z.number().int().nullable(),
});

// ---------- smart notebook (دفتر ملاحظات ذكي) shared shapes ----------

const smartNoteSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  sourceKind: z.enum(["typed", "photo"]),
  sourceText: z.string(),
  summary: z.string(),
  keyPoints: z.array(z.string()),
  questions: z.array(z.object({
    q: z.string(),
    options: z.array(z.string()),
    answer: z.number().int(),
    why: z.string(),
  })),
  cards: z.array(z.object({ front: z.string(), back: z.string() })),
  createdAt: z.number(),
});

type SmartNoteRow = typeof schema.smartNotes.$inferSelect;

function parseJsonArray(json: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ---------- lesson audio dialogues (تحويل الدرس لحوار صوتي) shared shapes ----------

const lessonDialogueLineSchema = z.object({
  speaker: z.enum(["teacher", "student"]),
  text: z.string(),
});

const lessonDialogueSchema = z.object({
  id: z.number().int(),
  bankId: z.string(),
  topic: z.string(),
  lang: z.enum(["ar", "en"]),
  questionCount: z.number().int(),
  keyPoints: z.array(z.string()),
  lines: z.array(lessonDialogueLineSchema),
  createdAt: z.number(),
});

type LessonDialogueRow = typeof schema.lessonDialogues.$inferSelect;

function dialogueLinesOf(row: LessonDialogueRow): z.infer<typeof lessonDialogueLineSchema>[] {
  return parseJsonArray(row.linesJson)
    .map((raw) => {
      const l = (raw ?? {}) as { speaker?: unknown; text?: unknown };
      return {
        speaker: l.speaker === "student" ? ("student" as const) : ("teacher" as const),
        text: typeof l.text === "string" ? l.text : "",
      };
    })
    .filter((l) => l.text.trim().length > 0);
}

function smartNoteOf(row: SmartNoteRow): z.infer<typeof smartNoteSchema> {
  const questions = parseJsonArray(row.questionsJson)
    .map((raw) => {
      const q = (raw ?? {}) as { q?: unknown; options?: unknown; answer?: unknown; why?: unknown };
      return {
        q: typeof q.q === "string" ? q.q : "",
        options: Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === "string") : [],
        answer: typeof q.answer === "number" ? q.answer : 0,
        why: typeof q.why === "string" ? q.why : "",
      };
    })
    .filter((q) => q.q && q.options.length === 4);
  const cards = parseJsonArray(row.cardsJson)
    .map((raw) => {
      const c = (raw ?? {}) as { front?: unknown; back?: unknown };
      return {
        front: typeof c.front === "string" ? c.front : "",
        back: typeof c.back === "string" ? c.back : "",
      };
    })
    .filter((c) => c.front && c.back);
  const keyPoints = parseJsonArray(row.keyPointsJson)
    .filter((k): k is string => typeof k === "string" && k.trim().length > 0);
  return {
    id: row.id,
    title: row.title,
    sourceKind: row.sourceKind,
    sourceText: row.sourceText,
    summary: row.summary,
    keyPoints,
    questions,
    cards,
    createdAt: row.createdAt.getTime(),
  };
}

const attemptSummarySchema = z.object({
  id: z.number(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  // Topic the exam was scoped to (null = comprehensive, whole subject).
  topic: z.string().nullable(),
  mode: z.enum(["exam", "practice"]),
  total: z.number(),
  correct: z.number(),
  scorePct: z.number(),
  durationSec: z.number(),
  timeLimitSec: z.number().nullable(),
  createdAt: z.string(),
  // False only for summary-only rows (a Supabase-mirrored attempt in
  // the Pages edition whose per-question detail lives on the
  // student's own device) — the UI must not offer a review for those.
  hasDetail: z.boolean(),
});

const statsSchema = z.object({
  exams: z.number(),
  questionsAnswered: z.number(),
  correctTotal: z.number(),
  avgPct: z.number(),
  bestPct: z.number(),
});

const publicUserSchema = z.object({
  id: z.number(),
  // Permanent stable account UUID — assigned once, never changes.
  accountId: z.string(),
  // Supabase Auth UUID once the account is linked to Supabase (null before).
  supabaseId: z.string().nullable(),
  name: z.string(),
  identifier: z.string(),
  identifierType: z.enum(["email", "phone"]),
  role: z.enum(["student", "parent", "teacher", "admin"]),
  stage: z.string().nullable(),
  grade: z.string().nullable(),
  linkCode: z.string(),
  createdAt: z.string(),
  // Ban state (حظر): bannedAt/banReason are null while the account is
  // not banned. Only the admin panel surfaces these; the banned account
  // itself just gets the `account_banned` sign-in error.
  banned: z.boolean(),
  bannedAt: z.string().nullable(),
  banReason: z.string().nullable(),
  // Profile picture: a built-in avatar id, "custom" (a gallery photo the
  // user uploaded — `avatarUrl` then carries its display URL), or null
  // (default name-initial look). `avatarUrl` is resolved only on the
  // signed-in account's own responses (getMe / avatar actions); list
  // responses leave it null and render the preset or the initial.
  avatarPreset: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  // Points-store profile style currently equipped (ocean / sunset /
  // royal / forest), or null for the default look.
  profileStyle: z.string().nullable(),
  // Companion customization currently equipped (hat / outfit /
  // accessory item ids), or null for none.
  companionHat: z.string().nullable(),
  companionOutfit: z.string().nullable(),
  companionAccessory: z.string().nullable(),
  // Robot customization currently equipped (outfit / glow color /
  // signature motion item ids), or null for the classic robot look.
  robotOutfit: z.string().nullable(),
  robotColor: z.string().nullable(),
  robotAnim: z.string().nullable(),
  robotHat: z.string().nullable(),
  robotAccessory: z.string().nullable(),
  robotEffect: z.string().nullable(),
});

const authResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable(),
  token: z.string().nullable(),
  user: publicUserSchema.nullable(),
  claimed: z.number(),
  // Two-step verification at REGISTRATION: a newly created account must
  // be confirmed with a one-time code before its first session is
  // issued (when true, `token` is null and the client collects the code
  // and finishes through `verifyLoginCode`). Password SIGN-IN no longer
  // sets this — a correct password returns the session directly (see
  // `login`). The channel/code fields mirror `requestLoginCode`:
  // 'supabase' = an 8-digit code was emailed (plus a local 6-digit
  // `verificationBackupCode` for the link-instead-of-code email case);
  // 'local' = the platform's own 6-digit code in `verificationCode`.
  requiresVerification: z.boolean(),
  verificationChannel: z.enum(["supabase", "local"]).nullable(),
  verificationCode: z.string().nullable(),
  verificationBackupCode: z.string().nullable(),
  verificationExpiresInMinutes: z.number().nullable(),
  verificationRetryAfterSeconds: z.number().nullable(),
});

type AttemptRow = typeof schema.attempts.$inferSelect;
type UserRow = typeof schema.users.$inferSelect;
type PublicUser = z.infer<typeof publicUserSchema>;
type AuthResult = z.infer<typeof authResultSchema>;

function toSummary(row: AttemptRow): z.infer<typeof attemptSummarySchema> {
  return {
    id: row.id,
    bankId: row.bankId,
    stage: row.stage,
    grade: row.grade,
    subject: row.subject,
    topic: row.topic ?? null,
    mode: row.mode,
    total: row.total,
    correct: row.correct,
    scorePct: row.scorePct,
    durationSec: row.durationSec,
    timeLimitSec: row.timeLimitSec,
    createdAt: row.createdAt.toISOString(),
    hasDetail: true,
  };
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    accountId: row.accountId ?? "",
    supabaseId: row.supabaseId ?? null,
    name: row.name,
    identifier: row.identifier,
    identifierType: row.identifierType,
    role: row.role,
    stage: row.stage ?? null,
    grade: row.grade ?? null,
    linkCode: row.linkCode,
    createdAt: row.createdAt.toISOString(),
    banned: row.bannedAt !== null && row.bannedAt !== undefined,
    bannedAt: row.bannedAt ? row.bannedAt.toISOString() : null,
    banReason: row.banReason ?? null,
    avatarPreset: row.avatarPreset ?? null,
    avatarUrl: null,
    profileStyle: row.profileStyle ?? null,
    companionHat: row.companionHat ?? null,
    companionOutfit: row.companionOutfit ?? null,
    companionAccessory: row.companionAccessory ?? null,
    robotOutfit: row.robotOutfit ?? null,
    robotColor: row.robotColor ?? null,
    robotAnim: row.robotAnim ?? null,
    robotHat: row.robotHat ?? null,
    robotAccessory: row.robotAccessory ?? null,
    robotEffect: row.robotEffect ?? null,
  };
}

/** The built-in profile-picture choices offered in the avatar picker. */
const AVATAR_PRESET_IDS = ["owl", "fox", "panda", "lion", "cat", "rabbit", "penguin", "koala"] as const;

/**
 * Display URL for the account's uploaded gallery photo whenever one exists
 * (not only while it is the selected picture), so the avatar picker can
 * offer "your photo" as a choice again after a preset was picked meanwhile.
 * The client renders it only when avatarPreset is "custom" (or as the
 * picker's photo tile).
 */
async function avatarUrlFor(ctx: Ctx, row: UserRow): Promise<string | null> {
  if (!row.avatarBlobKey) return null;
  try {
    return await ctx.blobs.getUrl(row.avatarBlobKey);
  } catch {
    return null;
  }
}

/** toPublicUser plus the resolved custom-photo URL (for the owner's own responses). */
async function toPublicUserWithAvatar(ctx: Ctx, row: UserRow): Promise<PublicUser> {
  const base = toPublicUser(row);
  base.avatarUrl = await avatarUrlFor(ctx, row);
  return base;
}

/** True when the decoded bytes carry the signature of the declared image type. */
function imageSignatureMatches(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  // WebP: "RIFF" .... "WEBP"
  return (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  );
}

function statsOf(rows: AttemptRow[]): z.infer<typeof statsSchema> {
  const exams = rows.length;
  return {
    exams,
    questionsAnswered: rows.reduce((s, r) => s + r.total, 0),
    correctTotal: rows.reduce((s, r) => s + r.correct, 0),
    avgPct: exams ? Math.round((rows.reduce((s, r) => s + r.scorePct, 0) / exams) * 10) / 10 : 0,
    bestPct: exams ? Math.max(...rows.map((r) => r.scorePct)) : 0,
  };
}

const okResponse = z.object({ ok: z.literal(true) });

const supabaseStatusResponse = z.object({
  configured: z.literal(true),
  authOk: z.boolean(),
  tablesOk: z.boolean(),
  error: z.string().nullable(),
  linked: z.boolean(),
  supabaseId: z.string().nullable(),
});

// ---------- crypto helpers (passwords are never stored or returned raw) ----------

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(byteCount: number): string {
  const a = new Uint8Array(byteCount);
  crypto.getRandomValues(a);
  return bytesToHex(a);
}

async function pbkdf2Hex(secret: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 60000, hash: "SHA-256" },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

// ---------- identifier validation ----------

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

// ---------- password policy ----------
//
// Enforced whenever a password is SET (register, change, reset) — never at
// sign-in, so accounts created before this policy keep working with their
// existing password and can strengthen it from Settings. Rules: at least 8
// characters, at least one letter and one digit, not a single repeated
// character (00000000, aaaaaaaa), and not a well-known weak password.
const COMMON_PASSWORDS = new Set([
  "00000000", "11111111", "22222222", "12345678", "123456789", "1234567890",
  "12341234", "87654321", "123123123", "11223344", "password", "password1",
  "passw0rd", "qwerty123", "qwertyui", "abc12345", "abcd1234", "iloveyou1",
  "0000000000", "1111111111",
]);

function passwordIsWeak(pw: string): boolean {
  if (pw.length < 8) return true;
  if (!/\p{L}/u.test(pw)) return true; // needs at least one letter
  if (!/[0-9]/.test(pw)) return true; // needs at least one digit
  if (new Set(pw).size === 1) return true; // one repeated character
  if (COMMON_PASSWORDS.has(pw.toLowerCase())) return true;
  return false;
}

// ---------- admin ----------
//
// The platform owner asked for their own account to be the admin account.
// The owner's sign-in identifier is pinned here: any session loaded for
// that account is promoted to role "admin" on the spot (idempotent — the
// update only runs while the stored role differs), so the owner can never
// be locked out of admin by a stale row, a restored backup, or a fresh
// registration with the same email. Migration 0008 also promotes the
// already-registered row directly. Admins can grant/revoke the admin role
// for other accounts from the admin panel (`adminSetUserRole`), but the
// owner's own role is locked to "admin".
const OWNER_ADMIN_IDENTIFIER = "mahmoud74alahly@gmail.com";

async function requireAdmin(ctx: Ctx, token: string | undefined | null): Promise<UserRow | null> {
  const user = await userForToken(ctx, token);
  if (!user || user.role !== "admin") return null;
  return user;
}


// ---------- admin-plus (الإدارة المتقدمة): control / audit / scheduler ----------
// Platform control, the admin audit log and scheduled announcements live
// as JSON in the settings table under admin.* keys. getSettings filters
// those keys out and saveSettings refuses them, so only the admin-guarded
// actions below can read or write them.
interface AdminControl { maintenanceOn: boolean; maintenanceText: string; featured: string[] }
interface AdminAuditEntry { at: number; adminName: string; action: string; detail: string }
interface ScheduledAnnouncement {
  id: number; kind: "announcement" | "contest"; title: string; body: string;
  prize: string | null; targetGrade: string | null; endsAt: number | null;
  publishAt: number; createdByUserId: number;
}
const blankControl = (): AdminControl => ({ maintenanceOn: false, maintenanceText: "", featured: [] });

async function readAdminJson<T>(ctx: Ctx, key: string, fallback: T): Promise<T> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  const raw = rows[0]?.value;
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}
async function writeAdminJson(ctx: Ctx, key: string, value: unknown): Promise<void> {
  const db = ctx.db<typeof schema>();
  const raw = JSON.stringify(value).slice(0, 20000);
  await db.insert(schema.settings).values({ key, value: raw })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: raw } });
}
async function logAdminAudit(ctx: Ctx, admin: UserRow, action: string, detail: string): Promise<void> {
  const log = await readAdminJson<AdminAuditEntry[]>(ctx, "admin.audit", []);
  log.unshift({ at: Date.now(), adminName: admin.name, action, detail: detail.slice(0, 200) });
  await writeAdminJson(ctx, "admin.audit", log.slice(0, 100));
}
/** Publishes every scheduled announcement whose time has come. */
async function materializeScheduled(ctx: Ctx): Promise<ScheduledAnnouncement[]> {
  const scheduled = await readAdminJson<ScheduledAnnouncement[]>(ctx, "admin.scheduled", []);
  const now = Date.now();
  const due = scheduled.filter((a) => a.publishAt <= now);
  if (due.length === 0) return scheduled;
  const db = ctx.db<typeof schema>();
  for (const a of due) {
    await db.insert(schema.announcements).values({
      kind: a.kind, title: a.title, body: a.body, prize: a.prize,
      targetGrade: a.targetGrade,
      endsAt: a.endsAt ? new Date(a.endsAt) : null,
      createdByUserId: a.createdByUserId,
    });
  }
  const rest = scheduled.filter((a) => a.publishAt > now);
  await writeAdminJson(ctx, "admin.scheduled", rest);
  return rest;
}


// ---------- admin command center (مركز قيادة الإدارة، الموجة الثانية) ----------
// Groups, the live tournament, the A/B announcement test, the reward
// economy policy and backup snapshots live as JSON under admin.* keys,
// same discipline as control/audit/scheduled above.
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
const opsRowSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]));
type OpsRow = Record<string, string | number | boolean | null>;
function parseOpsPayload(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>) : {};
  } catch { return {}; }
}
const opsStr = (v: unknown, max = 200): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opsNum = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const opsIds = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is number => typeof x === "number" && x > 0).map(Math.trunc))].slice(0, 500) : [];

// ---------- session / ownership helpers ----------

async function userForToken(ctx: Ctx, token: string | undefined | null): Promise<UserRow | null> {
  if (!token) return null;
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.sessions).where(eq(schema.sessions.token, token)).limit(1);
  const session = rows[0];
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
    return null;
  }
  const userRows = await db.select().from(schema.users).where(eq(schema.users.id, session.userId)).limit(1);
  const user = userRows[0] ?? null;
  if (!user) return null;
  // A banned account's sessions stop resolving immediately: every action
  // that loads the session through here sees a signed-out caller, so the
  // ban takes effect on the spot without waiting for the token to expire.
  if (user.bannedAt) return null;
  // Owner bootstrap: the owner's account always carries the admin role
  // (see OWNER_ADMIN_IDENTIFIER above). Runs at most once per account —
  // afterwards the stored role already is "admin".
  if (user.identifier === OWNER_ADMIN_IDENTIFIER && user.role !== "admin") {
    await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, user.id));
    return { ...user, role: "admin" as const };
  }
  return user;
}

async function createSession(ctx: Ctx, userId: number, remember: boolean): Promise<string> {
  const db = ctx.db<typeof schema>();
  const token = `${randomHex(24)}.${randomHex(8)}`;
  const days = remember ? 30 : 1;
  await db.insert(schema.sessions).values({
    token,
    userId,
    expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
  });
  return token;
}

/** A random RFC-4122 v4 UUID. */
function randomUuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = bytesToHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Guarantees the account carries its permanent stable UUID. Accounts created
 * before the account_id column existed were backfilled by migration 0005;
 * this lazy path covers any row that still lacks one (e.g. restored from an
 * old export) — it assigns the UUID exactly once and never changes it again.
 */
async function withStableAccountId(ctx: Ctx, user: UserRow): Promise<UserRow> {
  if (user.accountId) return user;
  const db = ctx.db<typeof schema>();
  const accountId = randomUuid();
  await db.update(schema.users).set({ accountId }).where(eq(schema.users.id, user.id));
  return { ...user, accountId };
}

/**
 * Links the account to its Supabase Auth UUID. Assigned exactly once: an
 * account that already carries a (different) Supabase UUID is never
 * re-linked, so the UUID stays permanent like `account_id`.
 */
async function linkSupabaseAccount(ctx: Ctx, user: UserRow, supabaseUserId: string): Promise<UserRow> {
  if (user.supabaseId) return user;
  const db = ctx.db<typeof schema>();
  await db.update(schema.users).set({ supabaseId: supabaseUserId }).where(eq(schema.users.id, user.id));
  return { ...user, supabaseId: supabaseUserId };
}

/**
 * Best-effort mirror of the account profile into the Supabase `profiles`
 * table. Never throws: a Supabase failure must not break local flows.
 * The calling action must declare the supabaseSyncProfile contract.
 */
async function syncSupabaseProfile(ctx: Ctx, user: UserRow): Promise<void> {
  if (!user.supabaseId || user.identifierType !== "email") return;
  try {
    await ctx.executePrivileged(PrivilegedContracts.supabaseSyncProfile, {
      supabaseUserId: user.supabaseId,
      email: user.identifier,
      fullName: user.name,
      role: user.role,
      stage: user.stage ?? null,
      grade: user.grade ?? null,
    });
  } catch {
    // Best effort only — the local account is the fallback of record.
  }
}

/**
 * Issues the platform's own 6-digit sign-in code for a user (10 minutes,
 * SHA-256 hashed at rest, replacing any previous code). Used as the
 * primary channel for phone accounts and unlinked/failed email sends, and
 * as the always-available backup alongside an emailed Supabase code.
 */
async function issueLocalLoginCode(ctx: Ctx, userId: number): Promise<string> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.loginCodes).where(eq(schema.loginCodes.userId, userId));
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const num = ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
  const code = String(100000 + (num % 900000));
  await db.insert(schema.loginCodes).values({
    userId,
    codeHash: await sha256Hex(`${userId}:login:${code}`),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  return code;
}

/** Assign all un-owned (pre-account guest) attempts and game results to this user. */
async function claimLegacyAttempts(ctx: Ctx, userId: number): Promise<number> {
  const db = ctx.db<typeof schema>();
  const legacy = await db.select({ id: schema.attempts.id }).from(schema.attempts).where(isNull(schema.attempts.userId));
  const legacyGames = await db.select({ id: schema.gameResults.id }).from(schema.gameResults).where(isNull(schema.gameResults.userId));
  if (legacy.length > 0) {
    await db.update(schema.attempts).set({ userId }).where(isNull(schema.attempts.userId));
  }
  if (legacyGames.length > 0) {
    await db.update(schema.gameResults).set({ userId }).where(isNull(schema.gameResults.userId));
  }
  // Guest usage minutes move to the account too, merged per local day so a
  // day never ends up with two rows for the same account.
  const legacyUsage = await db.select().from(schema.usageMinutes).where(isNull(schema.usageMinutes.userId));
  for (const row of legacyUsage) {
    const own = await db
      .select()
      .from(schema.usageMinutes)
      .where(and(eq(schema.usageMinutes.userId, userId), eq(schema.usageMinutes.localDate, row.localDate)))
      .limit(1);
    if (own[0]) {
      await db
        .update(schema.usageMinutes)
        .set({ minutes: Math.min(1440, own[0].minutes + row.minutes), updatedAt: new Date() })
        .where(eq(schema.usageMinutes.id, own[0].id));
      await db.delete(schema.usageMinutes).where(eq(schema.usageMinutes.id, row.id));
    } else {
      await db.update(schema.usageMinutes).set({ userId }).where(eq(schema.usageMinutes.id, row.id));
    }
  }
  return legacy.length + legacyGames.length;
}

async function makeLinkCode(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.linkCode, code)).limit(1);
    if (!existing[0]) return code;
  }
  return randomHex(4).toUpperCase();
}

function authFail(error: string): AuthResult {
  return {
    ok: false, error, token: null, user: null, claimed: 0,
    requiresVerification: false, verificationChannel: null, verificationCode: null,
    verificationBackupCode: null, verificationExpiresInMinutes: null, verificationRetryAfterSeconds: null,
  };
}

function authSuccess(token: string, user: UserRow, claimed: number): AuthResult {
  return {
    ok: true, error: null, token, user: toPublicUser(user), claimed,
    requiresVerification: false, verificationChannel: null, verificationCode: null,
    verificationBackupCode: null, verificationExpiresInMinutes: null, verificationRetryAfterSeconds: null,
  };
}

type VerificationIssue = {
  channel: "supabase" | "local";
  code: string | null;
  backupCode: string | null;
  expiresInMinutes: number;
  retryAfterSeconds: number | null;
};

/**
 * Issues the confirmation code a NEW account must pass after
 * registration before its first session is issued. (Password sign-in
 * no longer issues one — it opens the session directly; see `login`.)
 * Same channel rules as `requestLoginCode`:
 * email accounts get the Supabase-emailed 8-digit code (with a local
 * 6-digit backup for the link-instead-of-code email case, and the ~60s
 * resend cooldown treated as "already sent", not a failure); everything
 * else — phone accounts, unlinked emails, Supabase unavailable — falls
 * back to the platform's own 6-digit code shown on screen. The calling
 * action must declare the supabaseSendOtp contract.
 */
async function issueVerificationCode(ctx: Ctx, user: UserRow): Promise<VerificationIssue> {
  if (user.identifierType === "email") {
    try {
      const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSendOtp, {
        email: user.identifier,
      });
      if (sb.ok) {
        const backupCode = await issueLocalLoginCode(ctx, user.id);
        return { channel: "supabase", code: null, backupCode, expiresInMinutes: 60, retryAfterSeconds: null };
      }
      const wait = /after (\d+) seconds/.exec(sb.error ?? "");
      if (wait) {
        const backupCode = await issueLocalLoginCode(ctx, user.id);
        return { channel: "supabase", code: null, backupCode, expiresInMinutes: 60, retryAfterSeconds: Number(wait[1]) };
      }
    } catch {
      // Fall through to the local code.
    }
  }
  const code = await issueLocalLoginCode(ctx, user.id);
  return { channel: "local", code, backupCode: null, expiresInMinutes: 10, retryAfterSeconds: null };
}

function authPending(user: UserRow, v: VerificationIssue): AuthResult {
  return {
    ok: true, error: null, token: null, user: toPublicUser(user), claimed: 0,
    requiresVerification: true, verificationChannel: v.channel, verificationCode: v.code,
    verificationBackupCode: v.backupCode, verificationExpiresInMinutes: v.expiresInMinutes,
    verificationRetryAfterSeconds: v.retryAfterSeconds,
  };
}

const tokenField = z.string().max(120).optional();

// ---------- educational games (ركن الترفيه التعليمي) ----------

const GAME_TYPES = ["speed", "truefalse", "order", "match", "classify", "memory"] as const;
type GameType = (typeof GAME_TYPES)[number];
const DAILY_BONUS_POINTS = 25;

// ---------- match points (نقاط المباريات) ----------
//
// The board games (chess / Connect Four / tic-tac-toe) and live duels are
// win/draw/loss matches, and their results land in the same `game_results`
// pool as the question games — so every point below is both a game point
// and level XP, saved on the server and counted in the player's progress
// and the leaderboards. The scheme is the owner's, combining the
// difficulty ladder with the student's school stage (prim / prep / sec):
//   - vs the computer (difficulty games): the win follows the difficulty
//     (easy 2, normal 4, hard 10) and so does the draw (1 / 2 / 5);
//   - online board matches and live duels (no difficulty) — the owner's
//     anti-farming rule (2026-12-02): a match between two FRIENDS awards
//     no points at all to either player (friends are too easy a source
//     of points, and adding a friend itself also awards nothing); a
//     match against a platform player who is NOT a friend pays a flat
//     win of 10 points for every stage and a draw of 5 for everyone;
//   - a loss against a non-friend follows the student's stage:
//     primary −1, preparatory −2, secondary −5 (a loss in a friend
//     match costs nothing either — friend matches never move points);
//   - vs the computer, a loss still follows the student's stage.
// Points are always computed here on the server — a client only reports
// the outcome of a local computer game, never the points themselves.
const BOARD_GAME_TYPES = ["chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes"] as const;
type BoardGameType = (typeof BOARD_GAME_TYPES)[number];
type MatchOutcome = "win" | "draw" | "loss";
type MatchDifficulty = "easy" | "normal" | "hard";
const DIFF_WIN_POINTS: Record<MatchDifficulty, number> = { easy: 2, normal: 4, hard: 10 };
const DIFF_DRAW_POINTS: Record<MatchDifficulty, number> = { easy: 1, normal: 2, hard: 5 };
const STAGE_WIN_POINTS = { prim: 2, prep: 4, sec: 10 } as const;
const STAGE_LOSS_POINTS = { prim: -1, prep: -2, sec: -5 } as const;
const FLAT_DRAW_POINTS = 5;

type StageKey = keyof typeof STAGE_WIN_POINTS;

/** Accounts without a school stage (parents, teachers, the owner) use the
 * secondary values — the original flat scheme. */
function stageKeyOf(stage: string | null): StageKey {
  return stage === "prim" || stage === "prep" ? stage : "sec";
}

function diffMatchPoints(outcome: MatchOutcome, difficulty: MatchDifficulty, stage: string | null): number {
  if (outcome === "win") return DIFF_WIN_POINTS[difficulty];
  if (outcome === "draw") return DIFF_DRAW_POINTS[difficulty];
  return STAGE_LOSS_POINTS[stageKeyOf(stage)];
}

/** Flat win for an online match against a non-friend platform player. */
const STRANGER_WIN_POINTS = 10;

/**
 * Points for one player of a finished ONLINE match (live duel or online
 * board game). The owner's anti-farming rule: when the two players are
 * friends, the match is played for fun only and moves no points at all
 * (win, draw or loss all pay 0). Against a non-friend, a win pays the
 * flat STRANGER_WIN_POINTS (10) whatever the player's stage, a draw
 * pays the flat 5, and a loss follows the stage (−1/−2/−5).
 */
function onlineMatchPoints(outcome: MatchOutcome, stage: string | null, vsFriend: boolean): number {
  if (vsFriend) return 0;
  if (outcome === "win") return STRANGER_WIN_POINTS;
  if (outcome === "draw") return FLAT_DRAW_POINTS;
  return STAGE_LOSS_POINTS[stageKeyOf(stage)];
}

function outcomeOf(winnerUserId: number | null, userId: number): MatchOutcome {
  return winnerUserId === null ? "draw" : winnerUserId === userId ? "win" : "loss";
}

/** Deterministic daily-challenge game for a local date (YYYY-MM-DD). Mirrored on the client. */
function dailyGameForDate(localDate: string): GameType {
  let sum = 0;
  for (let i = 0; i < localDate.length; i++) sum += localDate.charCodeAt(i) * (i + 1);
  return GAME_TYPES[sum % GAME_TYPES.length]!;
}

function shiftLocalDate(d: string, delta: number): string {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

const gameResultSummarySchema = z.object({
  id: z.number(),
  gameType: z.enum([...GAME_TYPES, ...BOARD_GAME_TYPES, "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks", "studyroom", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "voicetutor", "examhall", "digitaltwin", "city3d", "bodyjourney", "magiccamera", "debateai", "examstudio", "audiolibrary", "signcamera", "spacevoyage", "inventionlab", "egyptages", "lessonfilm", "voicetranslate", "fitnesscam", "historytrial", "realstock", "deepdive", "universeatlas", "virtualdoctor", "futurecity", "sciencedetective", "orchestracam", "smartfarmer", "fighterpilot", "archaeodig", "theatredirector", "entrepreneur", "natureguardian", "liveteacher", "virtualschool", "voiceexam", "talkingbook", "timetravel", "limitlesslab", "thanaweyacoach", "globaldebate", "drawlesson", "platformhero", "languages"]),
  subject: z.string(),
  grade: z.string(),
  points: z.number(),
  correct: z.number(),
  total: z.number(),
  dailyBonus: z.boolean(),
  localDate: z.string(),
  createdAt: z.string(),
});

type GameRow = typeof schema.gameResults.$inferSelect;

function toGameSummary(row: GameRow): z.infer<typeof gameResultSummarySchema> {
  return {
    id: row.id,
    gameType: row.gameType,
    subject: row.subject,
    grade: row.grade,
    points: row.points,
    correct: row.correct,
    total: row.total,
    dailyBonus: row.dailyBonus === 1,
    localDate: row.localDate,
    createdAt: row.createdAt.toISOString(),
  };
}

/** One row of any leaderboard board (games / top scores / usage time). */
const boardEntrySchema = z.object({
  rank: z.number(),
  name: z.string(),
  avatarPreset: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  profileStyle: z.string().nullable(),
  // The student's platform rank tier (bronze/silver/gold/diamond) from
  // their all-time rank points — shown as a badge beside the name.
  rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  // Admin accounts carry a visible «إدارة» badge beside their name on
  // every board, for every viewer (owner's request, 2026-12-05).
  isAdmin: z.boolean(),
  points: z.number(),
  gamesPlayed: z.number(),
  successPct: z.number().nullable(),
  exams: z.number(),
  questionsAnswered: z.number(),
  usageMinutes: z.number(),
  isMe: z.boolean(),
});

const gameStatsSchema = z.object({
  totalPoints: z.number(),
  gamesPlayed: z.number(),
  streakDays: z.number(),
  longestStreak: z.number(),
  playedToday: z.boolean(),
  dailyGame: z.enum(GAME_TYPES),
  dailyDone: z.boolean(),
  dailyBonusPoints: z.number(),
  // Unused store-bought extra daily-challenge attempts valid today.
  dailyExtraAvailable: z.number(),
  // The signed-in account's admin-granted level override (null =
  // automatic): when set, the games hub shows this level instead of
  // the points-derived one. Filled in by getGameStats, which knows the
  // account; computeGameStats itself leaves it null.
  levelOverride: z.number().nullable(),
  badges: z.array(z.string()),
  recent: z.array(gameResultSummarySchema),
});

function computeGameStats(rows: GameRow[], today: string, dailyExtraAvailable = 0): z.infer<typeof gameStatsSchema> {
  const totalPoints = rows.reduce((s, r) => s + r.points, 0);
  const dates = new Set(rows.map((r) => r.localDate));
  // Longest run of consecutive days anywhere in the history.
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
  // Current streak: consecutive days ending today (or yesterday, if today not played yet).
  let streakDays = 0;
  let cursor = dates.has(today) ? today : shiftLocalDate(today, -1);
  while (dates.has(cursor)) {
    streakDays++;
    cursor = shiftLocalDate(cursor, -1);
  }
  const typeSet = new Set(rows.map((r) => r.gameType));
  const dailyCount = rows.filter((r) => r.dailyBonus === 1).length;
  const badges: string[] = [];
  if (rows.length >= 1) badges.push("first");
  if (totalPoints >= 100) badges.push("points100");
  if (totalPoints >= 500) badges.push("points500");
  if (totalPoints >= 2000) badges.push("points2000");
  if (longestStreak >= 3) badges.push("streak3");
  if (longestStreak >= 7) badges.push("streak7");
  if (rows.some((r) => r.gameType === "speed" && r.correct >= 8)) badges.push("speedstar");
  if (["order", "match", "classify"].every((g) => typeSet.has(g as GameType))) badges.push("dragstar");
  if (rows.some((r) => r.total >= 5 && r.correct === r.total)) badges.push("perfect");
  // Variety counts only the six educational games — board/duel match rows
  // share the points pool but are not "exploring" a question game.
  if (GAME_TYPES.every((g) => typeSet.has(g))) badges.push("explorer");
  if (dailyCount >= 3) badges.push("daily3");
  const dailyGame = dailyGameForDate(today);
  return {
    totalPoints,
    gamesPlayed: rows.length,
    streakDays,
    longestStreak,
    playedToday: dates.has(today),
    dailyGame,
    dailyDone: rows.some((r) => r.localDate === today && r.dailyBonus === 1),
    dailyBonusPoints: DAILY_BONUS_POINTS,
    dailyExtraAvailable,
    levelOverride: null,
    badges,
    recent: rows.slice(0, 8).map(toGameSummary),
  };
}

// ---------- player levels and certificates ----------
//
// Player levels 1..100 derive from total educational-game points. The
// thresholds mirror LEVEL_THRESHOLDS in client/src/Games.tsx exactly:
// the first ten levels keep their original thresholds; from level 11
// on, each level costs 4,000 points plus a slowly growing surcharge.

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

/**
 * The player level an account actually carries: the admin's manual
 * override (users.level_override, set from the admin panel) when one is
 * set — completely independent of points — otherwise the points-derived
 * level. Every surface that shows a level must go through this so an
 * override holds platform-wide.
 */
function effectiveLevel(levelOverride: number | null | undefined, points: number): number {
  if (levelOverride != null && Number.isFinite(levelOverride)) {
    return Math.min(100, Math.max(1, Math.trunc(levelOverride)));
  }
  return levelOfPoints(points);
}

async function totalGamePoints(ctx: Ctx, userId: number): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ points: schema.gameResults.points })
    .from(schema.gameResults)
    .where(eq(schema.gameResults.userId, userId));
  return rows.reduce((s, r) => s + r.points, 0);
}

/**
 * Writes one match result (board game or duel) into the shared points
 * pool for one player and returns the points recorded. When `ref` is set
 * (a server-awarded match: "boardmatch:<id>" / "duel:<id>") the award is
 * idempotent — a player already holding a row with that ref keeps it and
 * no second row is written, so re-reads and repeated settle passes can
 * never double-award a match. The result is mirrored to Supabase best
 * effort when the account is linked, exactly like question-game results.
 */
async function insertMatchPointsRow(
  ctx: Ctx,
  user: UserRow,
  opts: {
    gameType: BoardGameType | "duel" | "wordrace" | "studyroom";
    points: number;
    outcome: MatchOutcome;
    bankId: string;
    stage: string;
    grade: string;
    subject: string;
    durationSec: number;
    localDate: string;
    ref: string | null;
  },
): Promise<number> {
  const db = ctx.db<typeof schema>();
  if (opts.ref !== null) {
    const existing = await db
      .select({ points: schema.gameResults.points })
      .from(schema.gameResults)
      .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.ref, opts.ref)))
      .limit(1);
    if (existing[0]) return existing[0].points;
  }
  await db.insert(schema.gameResults).values({
    userId: user.id,
    gameType: opts.gameType,
    bankId: opts.bankId,
    stage: opts.stage,
    grade: opts.grade,
    subject: opts.subject,
    points: opts.points,
    correct: opts.outcome === "win" ? 1 : 0,
    total: 1,
    durationSec: opts.durationSec,
    localDate: opts.localDate,
    dailyBonus: 0,
    ref: opts.ref,
  });
  // The Supabase mirror's game enum predates "studyroom" — that type
  // stays local-only (the local row above is the source of truth).
  if (user.supabaseId && opts.gameType !== "studyroom") {
    try {
      await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
        supabaseUserId: user.supabaseId,
        game: opts.gameType,
        points: opts.points,
      });
    } catch {
      // Best effort mirror — the local row above is already saved.
    }
  }
  return opts.points;
}

/** The points one player earned from a server-awarded match ref, if any. */
async function matchPointsFor(ctx: Ctx, userId: number, ref: string): Promise<number | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ points: schema.gameResults.points })
    .from(schema.gameResults)
    .where(and(eq(schema.gameResults.userId, userId), eq(schema.gameResults.ref, ref)))
    .limit(1);
  return rows[0]?.points ?? null;
}

async function userRowById(ctx: Ctx, userId: number): Promise<UserRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return rows[0] ?? null;
}


// ---------- weekly league (الدوري الأسبوعي) ----------
//
// Every week (Monday–Sunday, by the student's local date) is a fresh
// league. A student's league points for a week are their game points
// earned that week (the shared game_results pool, match losses included)
// plus 2 points per correct exam/practice answer that week — stated in
// the UI so the formula is no secret. The top 3 of a finished week are
// its champions: they carry the champion badge in the league section and
// can claim the «بطل الأسبوع» certificate (kind "weekchamp").

const LEAGUE_EXAM_POINT_PER_CORRECT = 2;

interface LeagueStanding {
  userId: number;
  points: number;
  gamePoints: number;
  examPoints: number;
}

/** Monday (YYYY-MM-DD) of the week containing the given local date. */
function leagueWeekStart(today: string): string {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return shiftLocalDate(today, -((dow + 6) % 7));
}

/**
 * Ranked league standings for one week [start, end] (inclusive local
 * dates). Game points use game_results.local_date (the student's own
 * local day, exact); exam answers use the attempt's UTC calendar date —
 * the two can differ by a few hours at a week's edge for late-night
 * attempts, which is the documented rule.
 */
async function leagueStandings(ctx: Ctx, start: string, end: string): Promise<LeagueStanding[]> {
  const db = ctx.db<typeof schema>();
  const agg = new Map<number, LeagueStanding>();
  const bump = (userId: number | null): LeagueStanding | null => {
    if (userId === null) return null;
    const cur = agg.get(userId) ?? { userId, points: 0, gamePoints: 0, examPoints: 0 };
    agg.set(userId, cur);
    return cur;
  };
  const gameRows = await db
    .select({ userId: schema.gameResults.userId, points: schema.gameResults.points, localDate: schema.gameResults.localDate })
    .from(schema.gameResults);
  for (const r of gameRows) {
    if (r.localDate < start || r.localDate > end) continue;
    const cur = bump(r.userId);
    if (cur) {
      cur.gamePoints += r.points;
      cur.points += r.points;
    }
  }
  const attemptRows = await db
    .select({ userId: schema.attempts.userId, correct: schema.attempts.correct, createdAt: schema.attempts.createdAt })
    .from(schema.attempts);
  for (const r of attemptRows) {
    const day = r.createdAt.toISOString().slice(0, 10);
    if (day < start || day > end) continue;
    const cur = bump(r.userId);
    if (cur) {
      const pts = r.correct * LEAGUE_EXAM_POINT_PER_CORRECT;
      cur.examPoints += pts;
      cur.points += pts;
    }
  }
  return [...agg.values()]
    .filter((e) => e.points > 0)
    .sort((a, b) => b.points - a.points || b.gamePoints - a.gamePoints || a.userId - b.userId);
}

const leagueEntrySchema = z.object({
  rank: z.number(),
  name: z.string(),
  avatarPreset: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  profileStyle: z.string().nullable(),
  // All-time platform rank tier (bronze/silver/gold/diamond) badge.
  rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  // Admin badge beside the name, visible to every viewer.
  isAdmin: z.boolean(),
  points: z.number(),
  gamePoints: z.number(),
  examPoints: z.number(),
  isMe: z.boolean(),
});

// ---------- student ranks (رتب الطلاب) ----------
//
// Every student carries a rank tier computed from their all-time rank
// points: total game points (the shared game_results pool) plus 2 points
// per correct exam/practice answer — the same exam formula as the
// weekly league, over all time. Tiers: bronze from 0, silver from 300,
// gold from 1,000, diamond from 3,000, global (عالمي) from 6,000,
// legendary (أسطوري) from 12,000, super (خارق) from 25,000 rank
// points. The tier is shown
// beside the student's name across the platform (header, profile,
// leaderboards, league, community).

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

/**
 * The rank tier an account actually carries: the admin's manual
 * override (users.rank_override, set from the admin panel) when one is
 * set — completely independent of points — otherwise the tier the rank
 * points earn. Every surface that shows a rank badge must go through
 * this (directly, or via rankInfoFor / allTimeRankTiers).
 */
function effectiveRankTier(rankOverride: RankTier | null | undefined, points: number): RankTier {
  return rankOverride ?? rankTierOf(points);
}

/** The next tier's threshold, or null when already at the top tier (super). */
function rankNextAt(points: number): number | null {
  for (const t of RANK_TIERS) if (points < t.at) return t.at;
  return null;
}

const rankInfoSchema = z.object({
  tier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  points: z.number(),
  gamePoints: z.number(),
  examPoints: z.number(),
  nextAt: z.number().nullable(),
  // Admin overrides: `granted` is true when the tier comes from the
  // admin's manual rank override rather than from points (nextAt is
  // then null — there is no points target for a granted rank).
  // levelOverride / rankOverride carry the raw stored overrides (null
  // = automatic, derived from points) for the admin panel's controls.
  granted: z.boolean(),
  levelOverride: z.number().nullable(),
  rankOverride: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable(),
});

/** All-time rank points for one account: game points + 2 × correct answers. */
async function rankInfoFor(ctx: Ctx, userId: number): Promise<z.infer<typeof rankInfoSchema>> {
  const db = ctx.db<typeof schema>();
  const gamePoints = await totalGamePoints(ctx, userId);
  const attemptRows = await db
    .select({ correct: schema.attempts.correct })
    .from(schema.attempts)
    .where(eq(schema.attempts.userId, userId));
  const examPoints = attemptRows.reduce((s, r) => s + r.correct, 0) * LEAGUE_EXAM_POINT_PER_CORRECT;
  const points = gamePoints + examPoints;
  const user = await userRowById(ctx, userId);
  const rankOverride = user?.rankOverride ?? null;
  return {
    tier: effectiveRankTier(rankOverride, points),
    points,
    gamePoints,
    examPoints,
    nextAt: rankOverride !== null ? null : rankNextAt(points),
    granted: rankOverride !== null,
    levelOverride: user?.levelOverride ?? null,
    rankOverride,
  };
}

// ---------- community questions (مجتمع الأسئلة) ----------
//
// Students ask questions about a subject's lessons and answer each
// other. The question's author pins one best answer; pinning awards the
// answer's author BEST_ANSWER_POINTS in the shared game-points pool
// (a game_results row of type "community", deduped by ref), so the
// award also feeds the author's player level and rank tier.

const BEST_ANSWER_POINTS = 15;

const communityQuestionSchema = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  authorName: z.string(),
  authorIsAdmin: z.boolean(),
  authorAvatarPreset: z.string().nullable(),
  authorRankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  mine: z.boolean(),
  answersCount: z.number(),
  hasBest: z.boolean(),
  createdAt: z.string(),
});

const communityAnswerSchema = z.object({
  id: z.number(),
  body: z.string(),
  authorName: z.string(),
  authorIsAdmin: z.boolean(),
  authorAvatarPreset: z.string().nullable(),
  authorRankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  isBest: z.boolean(),
  mine: z.boolean(),
  createdAt: z.string(),
});

/** All-time rank points for every account at once (for list badges). */
async function allTimeRankPoints(ctx: Ctx): Promise<Map<number, number>> {
  const db = ctx.db<typeof schema>();
  const map = new Map<number, number>();
  const gameRows = await db
    .select({ userId: schema.gameResults.userId, points: schema.gameResults.points })
    .from(schema.gameResults);
  for (const r of gameRows) {
    if (r.userId === null) continue;
    map.set(r.userId, (map.get(r.userId) ?? 0) + r.points);
  }
  const attemptRows = await db
    .select({ userId: schema.attempts.userId, correct: schema.attempts.correct })
    .from(schema.attempts);
  for (const r of attemptRows) {
    if (r.userId === null) continue;
    map.set(r.userId, (map.get(r.userId) ?? 0) + r.correct * LEAGUE_EXAM_POINT_PER_CORRECT);
  }
  return map;
}

/**
 * The effective rank tier of every account at once (for list badges):
 * each account's admin rank override when set, else the tier its
 * all-time rank points earn.
 */
async function allTimeRankTiers(ctx: Ctx): Promise<Map<number, RankTier>> {
  const db = ctx.db<typeof schema>();
  const points = await allTimeRankPoints(ctx);
  const userRows = await db
    .select({ id: schema.users.id, rankOverride: schema.users.rankOverride })
    .from(schema.users);
  const map = new Map<number, RankTier>();
  for (const u of userRows) map.set(u.id, effectiveRankTier(u.rankOverride, points.get(u.id) ?? 0));
  return map;
}

// ---------- flashcards / store / placement / focus constants ----------

const FLASHCARD_DECK_SIZE = 12;
const PLACEMENT_QUESTION_COUNT = 8;
const FOCUS_SESSION_MINUTES = 25;
const FOCUS_SESSION_POINTS = 10;
const FOCUS_MAX_REWARDED_PER_DAY = 4;
const DAILY_EXTRA_MAX_PER_DAY = 3;
const POINTS_BOOST_MAX_PER_DAY = 3;
const STREAK_SHIELD_MAX_HELD = 2;

type PlacementLevel = "beginner" | "foundation" | "good" | "advanced";

function placementLevelFor(scorePct: number): PlacementLevel {
  if (scorePct >= 85) return "advanced";
  if (scorePct >= 65) return "good";
  if (scorePct >= 40) return "foundation";
  return "beginner";
}

// ---------- points store (متجر النقاط) ----------
//
// The catalog contains NO exam aids of any kind (the owner explicitly
// removed exam hints — never add any): three consumables — an extra
// daily-challenge attempt and a next-game points doubler (both valid on
// the purchase day only), and a streak shield that is held until the
// daily-reward streak needs it — plus twelve permanent decorative
// profile styles (nameplate/banner themes for the profile, not picture
// frames), companion items and robot items. Prices are in the shared
// game-points pool; the balance is earned-minus-spent, computed from
// real rows.

const STORE_ITEMS = [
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
  // Companion customization (تخصيص الشخصية المرافقة): permanent items
  // the study companion wears. Some are also free at a player level
  // (see COMPANION_ITEMS below) — buying is the shortcut.
  { id: "comp_hat_cap", cost: 100, kind: "companion" },
  { id: "comp_hat_grad", cost: 250, kind: "companion" },
  { id: "comp_hat_crown", cost: 400, kind: "companion" },
  { id: "comp_outfit_sport", cost: 150, kind: "companion" },
  { id: "comp_outfit_hero", cost: 300, kind: "companion" },
  { id: "comp_outfit_royal", cost: 600, kind: "companion" },
  { id: "comp_acc_glasses", cost: 120, kind: "companion" },
  { id: "comp_acc_scarf", cost: 180, kind: "companion" },
  { id: "comp_acc_medal", cost: 350, kind: "companion" },
  // Robot customization (تخصيص الروبوت): permanent items the
  // AI-assistant robot wears — luxurious outfits, glow colors and
  // signature motions. Some are also free at a player level (see
  // ROBOT_ITEMS below) — buying is the shortcut.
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
] as const;

// Companion item catalog: slot + the player level that unlocks the
// item for free (null = store-only). Mirrored on the client in
// Companion.tsx — keep both in sync.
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

// Robot item catalog: slot + the player level that unlocks the item
// for free (null = store-only). Mirrored on the client in
// robotCustom.ts — keep both in sync.
const ROBOT_ITEMS = [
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
] as const;

const storeStateSchema = z.object({
  balance: z.number(),
  totalEarned: z.number(),
  totalSpent: z.number(),
  items: z.array(
    z.object({
      id: z.string(),
      cost: z.number(),
      kind: z.enum(["consumable", "style", "companion", "robot"]),
      owned: z.boolean(),
      extrasToday: z.number(),
    }),
  ),
  profileStyle: z.string().nullable(),
});

async function storeStateFor(ctx: Ctx, user: UserRow, today: string): Promise<z.infer<typeof storeStateSchema>> {
  const db = ctx.db<typeof schema>();
  const totalEarned = await totalGamePoints(ctx, user.id);
  const purchases = await db
    .select()
    .from(schema.storePurchases)
    .where(eq(schema.storePurchases.userId, user.id));
  const totalSpent = purchases.reduce((s, p) => s + p.cost, 0);
  const ownedStyles = new Set(
    purchases.filter((p) => p.itemId.startsWith("style_")).map((p) => p.itemId),
  );
  const ownedCompanion = new Set(
    purchases.filter((p) => p.itemId.startsWith("comp_")).map((p) => p.itemId),
  );
  const ownedRobot = new Set(
    purchases.filter((p) => p.itemId.startsWith("robot_")).map((p) => p.itemId),
  );
  const extrasToday = purchases.filter(
    (p) => p.itemId === "daily_extra" && p.localDate === today && p.used === 0,
  ).length;
  // Unused points doublers bought today (consumed by the next recorded
  // game round) and streak shields currently held (kept across days
  // until the daily-reward streak needs one).
  const boostsToday = purchases.filter(
    (p) => p.itemId === "points_boost" && p.localDate === today && p.used === 0,
  ).length;
  const shieldsHeld = purchases.filter(
    (p) => p.itemId === "streak_shield" && p.used === 0,
  ).length;
  // Admin unlock (owner's rule): an admin-role account has EVERY
  // permanent store item open — profile styles, companion items and
  // robot items all count as owned — without buying anything and
  // without touching the account's points: balance, totalEarned,
  // totalSpent and the level derived from them stay exactly as they
  // are, and no purchase rows are written. Consumables are NOT
  // unlocks (they are spent boosts), so they keep the normal flow.
  const adminUnlock = user.role === "admin";
  return {
    balance: totalEarned - totalSpent,
    totalEarned,
    totalSpent,
    items: STORE_ITEMS.map((item) => ({
      id: item.id,
      cost: item.cost,
      kind: item.kind,
      owned: item.kind === "style" ? adminUnlock || ownedStyles.has(item.id)
        : item.kind === "companion" ? adminUnlock || ownedCompanion.has(item.id)
        : item.kind === "robot" ? adminUnlock || ownedRobot.has(item.id) : false,
      extrasToday: item.id === "daily_extra" ? extrasToday
        : item.id === "points_boost" ? boostsToday
        : item.id === "streak_shield" ? shieldsHeld : 0,
    })),
    profileStyle: user.profileStyle ?? null,
  };
}

// ---------- certificates (الشهادات) ----------
//
// Every certificate is earned from the account's own real data:
// game points (levels — the account's effective level, so an
// admin-granted level override counts), exam/practice attempts (success
// rate, volume, a perfect score) and live-duel wins. `progress`/`target`
// drive the client's progress display; `metric` carries the headline
// number where one matters (the success rate for scholar90).

const CERT_KINDS = [
  "level5", "level10", "level20", "level50",
  "scholar90", "scholar95", "marathon10", "marathon50", "answered1000",
  "perfect", "perfect5", "subjects6",
  "games100", "streak7", "streak30", "allgames", "dailychamp",
  "duelchamp", "duelking", "duelveteran", "usage20h", "weekchamp", "tourneychamp",
] as const;
type CertKind = (typeof CERT_KINDS)[number];

interface CertState {
  kind: CertKind;
  earned: boolean;
  progress: number;
  target: number;
  metric: number | null;
}

// ---------- certificate verification (التحقق من الشهادات) ----------
//
// Every issued certificate carries a short verification code derived
// deterministically from its serial (`EMT-<userId>-<rowId>`): the code
// is printed on the certificate and encoded in its QR code, and a
// parent or teacher who holds the certificate can type the serial +
// code into the platform's public verification box (`verifyCertificate`
// — no account needed) to confirm the certificate is genuine and see
// who it belongs to. The code is a keyed checksum over the serial, so
// it cannot be guessed from the serial alone, yet it never changes for
// an already-issued certificate (no stored column needed).

const CERT_VERIFY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function certChecksum(serial: string): number {
  let h = 2166136261;
  const s = `emtehanak-cert:${serial}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The 6-character verification code printed on / encoded for a serial. */
function certVerifyCode(serial: string): string {
  let h = certChecksum(serial);
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CERT_VERIFY_ALPHABET[h % CERT_VERIFY_ALPHABET.length];
    h = Math.floor(h / CERT_VERIFY_ALPHABET.length) ^ ((h << 7) >>> 0);
    h = h >>> 0;
  }
  return out;
}

/** Normalizes a serial as typed or scanned ("emt 12 34", "EMT-12-34"…). */
function parseCertSerial(raw: string): { userId: number; rowId: number; serial: string } | null {
  const m = raw.trim().toUpperCase().replace(/[\s_]+/g, "-").match(/^EMT-(\d+)-(\d+)$/);
  if (!m) return null;
  const userId = Number(m[1]);
  const rowId = Number(m[2]);
  if (!Number.isSafeInteger(userId) || !Number.isSafeInteger(rowId) || userId <= 0 || rowId <= 0) return null;
  return { userId, rowId, serial: `EMT-${userId}-${rowId}` };
}

async function certificateStates(ctx: Ctx, userId: number): Promise<CertState[]> {
  const db = ctx.db<typeof schema>();
  const points = await totalGamePoints(ctx, userId);
  // Level certificates follow the account's effective level: an
  // admin-granted level override counts, exactly as it does everywhere
  // the level is shown.
  const certUser = await userRowById(ctx, userId);
  const level = effectiveLevel(certUser?.levelOverride, points);
  const attemptRows = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, userId));
  const answered = attemptRows.reduce((s, r) => s + r.total, 0);
  const correct = attemptRows.reduce((s, r) => s + r.correct, 0);
  const successPct = answered > 0 ? Math.round((correct / answered) * 1000) / 10 : null;
  const perfectCount = attemptRows.filter((r) => r.total >= 10 && r.correct === r.total).length;
  const subjectCount = new Set(attemptRows.map((r) => r.subject)).size;
  const duelWins = await db
    .select({ id: schema.duels.id })
    .from(schema.duels)
    .where(and(eq(schema.duels.status, "finished"), eq(schema.duels.winnerUserId, userId)));
  const duelsPlayed = await db
    .select({ id: schema.duels.id })
    .from(schema.duels)
    .where(and(
      eq(schema.duels.status, "finished"),
      or(eq(schema.duels.hostUserId, userId), eq(schema.duels.guestUserId, userId)),
    ));
  // Game-based achievements: rounds played, day streaks, game variety and
  // daily-challenge completions — all from the account's own game results.
  const gameRows = await db.select().from(schema.gameResults).where(eq(schema.gameResults.userId, userId));
  const gameDates = new Set(gameRows.map((r) => r.localDate));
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
  // Only the six educational games count toward the all-games certificate;
  // board-game and duel match rows share the points pool, not this variety.
  const gameTypesPlayed = new Set(
    gameRows.filter((r) => (GAME_TYPES as readonly string[]).includes(r.gameType)).map((r) => r.gameType),
  ).size;
  const dailyDoneCount = gameRows.filter((r) => r.dailyBonus === 1).length;
  const usageRows = await db
    .select({ minutes: schema.usageMinutes.minutes })
    .from(schema.usageMinutes)
    .where(eq(schema.usageMinutes.userId, userId));
  const usageMinutesTotal = usageRows.reduce((s, r) => s + r.minutes, 0);
  // Weekly-league champion: a top-3 finish in last (completed) week.
  // "Today" is the server's UTC date here — the certificate check runs
  // without a client-supplied local date; the league section itself
  // always uses the student's own local week.
  const serverToday = new Date().toISOString().slice(0, 10);
  const thisMonday = leagueWeekStart(serverToday);
  const prevStandings = await leagueStandings(ctx, shiftLocalDate(thisMonday, -7), shiftLocalDate(thisMonday, -1));
  const myPrevRankIdx = prevStandings.findIndex((e) => e.userId === userId);
  const myPrevRank = myPrevRankIdx >= 0 ? myPrevRankIdx + 1 : null;
  // Weekly-tournament championships won (any week, from the entries table).
  const tourneyChampRows = await db
    .select({ id: schema.tournamentEntries.id })
    .from(schema.tournamentEntries)
    .where(and(eq(schema.tournamentEntries.userId, userId), eq(schema.tournamentEntries.champion, 1)));
  const tourneyChampCount = tourneyChampRows.length;
  return [
    { kind: "level5", earned: level >= 5, progress: Math.min(level, 5), target: 5, metric: level },
    { kind: "level10", earned: level >= 10, progress: Math.min(level, 10), target: 10, metric: level },
    { kind: "level20", earned: level >= 20, progress: Math.min(level, 20), target: 20, metric: level },
    { kind: "level50", earned: level >= 50, progress: Math.min(level, 50), target: 50, metric: level },
    {
      kind: "scholar90",
      earned: answered >= 100 && successPct !== null && successPct >= 90,
      progress: Math.min(answered, 100),
      target: 100,
      metric: successPct,
    },
    {
      kind: "scholar95",
      earned: answered >= 300 && successPct !== null && successPct >= 95,
      progress: Math.min(answered, 300),
      target: 300,
      metric: successPct,
    },
    { kind: "marathon10", earned: attemptRows.length >= 10, progress: Math.min(attemptRows.length, 10), target: 10, metric: attemptRows.length },
    { kind: "marathon50", earned: attemptRows.length >= 50, progress: Math.min(attemptRows.length, 50), target: 50, metric: attemptRows.length },
    { kind: "answered1000", earned: answered >= 1000, progress: Math.min(answered, 1000), target: 1000, metric: answered },
    { kind: "perfect", earned: perfectCount >= 1, progress: Math.min(perfectCount, 1), target: 1, metric: perfectCount },
    { kind: "perfect5", earned: perfectCount >= 5, progress: Math.min(perfectCount, 5), target: 5, metric: perfectCount },
    { kind: "subjects6", earned: subjectCount >= 6, progress: Math.min(subjectCount, 6), target: 6, metric: subjectCount },
    { kind: "games100", earned: gameRows.length >= 100, progress: Math.min(gameRows.length, 100), target: 100, metric: gameRows.length },
    { kind: "streak7", earned: longestStreak >= 7, progress: Math.min(longestStreak, 7), target: 7, metric: longestStreak },
    { kind: "streak30", earned: longestStreak >= 30, progress: Math.min(longestStreak, 30), target: 30, metric: longestStreak },
    { kind: "allgames", earned: gameTypesPlayed >= GAME_TYPES.length, progress: Math.min(gameTypesPlayed, GAME_TYPES.length), target: GAME_TYPES.length, metric: gameTypesPlayed },
    { kind: "dailychamp", earned: dailyDoneCount >= 10, progress: Math.min(dailyDoneCount, 10), target: 10, metric: dailyDoneCount },
    { kind: "duelchamp", earned: duelWins.length >= 5, progress: Math.min(duelWins.length, 5), target: 5, metric: duelWins.length },
    { kind: "duelking", earned: duelWins.length >= 15, progress: Math.min(duelWins.length, 15), target: 15, metric: duelWins.length },
    { kind: "duelveteran", earned: duelsPlayed.length >= 20, progress: Math.min(duelsPlayed.length, 20), target: 20, metric: duelsPlayed.length },
    { kind: "usage20h", earned: usageMinutesTotal >= 1200, progress: Math.min(Math.floor(usageMinutesTotal / 60), 20), target: 20, metric: usageMinutesTotal },
    { kind: "weekchamp", earned: myPrevRank !== null && myPrevRank <= 3, progress: myPrevRank !== null && myPrevRank <= 3 ? 1 : 0, target: 1, metric: myPrevRank },
    { kind: "tourneychamp", earned: tourneyChampCount >= 1, progress: Math.min(tourneyChampCount, 1), target: 1, metric: tourneyChampCount },
  ];
}

// ---------- live duels (التحدي المباشر) ----------
//
// Two signed-in students, one bank, one seed: the seeded sampling is
// deterministic, so both players receive the identical 10 questions and
// the server can re-derive the answer key for grading at any moment.
// Points per correct answer: 100 + up to 50 speed bonus (full bonus for
// an instant answer, fading linearly to 0 at the 15-second limit).

const DUEL_QUESTION_COUNT = 10;
const DUEL_QUESTION_SECONDS = 15;
const DUEL_TIME_CAP_MS = 10 * 60 * 1000;

type DuelRow = typeof schema.duels.$inferSelect;
type BankQuestion = z.infer<typeof questionSchema>;

async function sampleDuelQuestions(ctx: Ctx, duel: DuelRow): Promise<BankQuestion[]> {
  const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
    bankId: duel.bankId,
    count: DUEL_QUESTION_COUNT,
    seed: duel.seed,
  });
  return result.questions;
}

function duelPointsFor(correct: boolean, elapsedMs: number): number {
  if (!correct) return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (DUEL_QUESTION_SECONDS * 1000)));
  return 100 + Math.round(50 * frac);
}

async function makeDuelCode(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: schema.duels.id }).from(schema.duels).where(eq(schema.duels.code, code)).limit(1);
    if (!existing[0]) return code;
  }
  return randomHex(4).toUpperCase();
}

/**
 * Closes a duel whose end condition has arrived: both players answered
 * every question, or the 10-minute cap passed since the guest joined
 * (unanswered questions simply score 0). Winner = higher score, then
 * more correct answers, then lower total answer time; a full tie is a
 * draw (winner stays null). Returns the up-to-date row.
 */
async function finishDuelIfDone(ctx: Ctx, duel: DuelRow): Promise<DuelRow> {
  if (duel.status !== "active") return duel;
  const bothDone =
    duel.hostAnswered >= DUEL_QUESTION_COUNT && duel.guestAnswered >= DUEL_QUESTION_COUNT;
  const capped = duel.startedAt !== null && Date.now() - duel.startedAt.getTime() > DUEL_TIME_CAP_MS;
  if (!bothDone && !capped) return duel;
  const db = ctx.db<typeof schema>();
  const answers = await db.select().from(schema.duelAnswers).where(eq(schema.duelAnswers.duelId, duel.id));
  // Unanswered questions count the FULL question time in the speed
  // tie-break: a player who never answered must not win it as the
  // "fastest" with 0 ms (found in a real trial, 2026-12-28).
  const elapsedOf = (uid: number, answered: number) =>
    answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0) +
    Math.max(0, DUEL_QUESTION_COUNT - answered) * DUEL_QUESTION_SECONDS * 1000;
  let winner: number | null = null;
  if (duel.hostScore !== duel.guestScore) winner = duel.hostScore > duel.guestScore ? duel.hostUserId : duel.guestUserId;
  else if (duel.hostCorrect !== duel.guestCorrect) winner = duel.hostCorrect > duel.guestCorrect ? duel.hostUserId : duel.guestUserId;
  else {
    const hostMs = elapsedOf(duel.hostUserId, duel.hostAnswered);
    const guestMs = duel.guestUserId !== null ? elapsedOf(duel.guestUserId, duel.guestAnswered) : Number.MAX_SAFE_INTEGER;
    if (hostMs !== guestMs) winner = hostMs < guestMs ? duel.hostUserId : duel.guestUserId;
  }
  await db
    .update(schema.duels)
    .set({ status: "finished", winnerUserId: winner, finishedAt: new Date() })
    .where(eq(schema.duels.id, duel.id));
  const rows = await db.select().from(schema.duels).where(eq(schema.duels.id, duel.id)).limit(1);
  const finished = rows[0] ?? duel;
  await awardDuelPoints(ctx, finished);
  return finished;
}

/**
 * Awards a finished live duel's points to both players into the shared
 * points pool — on top of the duel's own internal score, which still
 * decides the winner and feeds the duel certificates. Anti-farming
 * rule: a duel between friends awards 0 points to both players; a duel
 * against a non-friend pays a flat win of 10, a draw of 5, and a loss
 * of −1/−2/−5 by school stage. Idempotent per player via the duel ref.
 */
async function awardDuelPoints(ctx: Ctx, duel: DuelRow): Promise<void> {
  if (duel.status !== "finished" || duel.guestUserId === null) return;
  const localDate = (duel.finishedAt ?? new Date()).toISOString().slice(0, 10);
  const durationSec = duel.startedAt && duel.finishedAt
    ? Math.max(0, Math.round((duel.finishedAt.getTime() - duel.startedAt.getTime()) / 1000))
    : 0;
  const vsFriend = await areFriends(ctx, duel.hostUserId, duel.guestUserId);
  for (const playerId of [duel.hostUserId, duel.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player) continue;
    const outcome = outcomeOf(duel.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: "duel",
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: duel.bankId,
      stage: duel.stage,
      grade: duel.grade,
      subject: duel.subject,
      durationSec,
      localDate,
      ref: `duel:${duel.id}`,
    });
  }
}

const duelPlayerSchema = z.object({
  name: z.string(),
  avatarPreset: z.string().nullable(),
  score: z.number(),
  correct: z.number(),
  answered: z.number(),
  finished: z.boolean(),
});

const duelStateSchema = z.object({
  id: z.number(),
  code: z.string(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  status: z.enum(["waiting", "active", "finished", "cancelled"]),
  isHost: z.boolean(),
  me: duelPlayerSchema,
  opponent: duelPlayerSchema.nullable(),
  winner: z.enum(["me", "opponent", "draw"]).nullable(),
  // The game/XP points this duel awarded the caller once finished
  // (non-friend: win 10, draw 5, loss −1/−2/−5 by stage; a duel between
  // friends awards 0); null while the duel is not finished.
  myPoints: z.number().nullable(),
  // True when the opponent is on the caller's friends list — such a
  // duel is played for fun and awards no points to either player.
  vsFriend: z.boolean(),
  questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
  myAnswers: z.array(
    z.object({
      qIndex: z.number(),
      chosen: z.number(),
      correct: z.boolean(),
      points: z.number(),
      correctAnswer: z.number(),
    }),
  ),
  questionCount: z.number(),
  questionSeconds: z.number(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

type DuelState = z.infer<typeof duelStateSchema>;

async function toDuelState(ctx: Ctx, duelIn: DuelRow, me: UserRow): Promise<DuelState> {
  const db = ctx.db<typeof schema>();
  const duel = await finishDuelIfDone(ctx, duelIn);
  const isHost = duel.hostUserId === me.id;
  const opponentId = isHost ? duel.guestUserId : duel.hostUserId;
  let opponentRow: UserRow | null = null;
  if (opponentId !== null) {
    const rows = await db.select().from(schema.users).where(eq(schema.users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const playerOf = (
    row: UserRow | null,
    score: number,
    correct: number,
    answered: number,
  ): z.infer<typeof duelPlayerSchema> => ({
    name: row?.name ?? "",
    avatarPreset: row?.avatarPreset ?? null,
    score,
    correct,
    answered,
    finished: answered >= DUEL_QUESTION_COUNT,
  });
  const myAnswersRows = await db
    .select()
    .from(schema.duelAnswers)
    .where(and(eq(schema.duelAnswers.duelId, duel.id), eq(schema.duelAnswers.userId, me.id)));
  let questions: { q: string; options: string[] }[] = [];
  let myAnswers: DuelState["myAnswers"] = [];
  if (duel.status === "active" || duel.status === "finished") {
    const sampled = await sampleDuelQuestions(ctx, duel);
    questions = sampled.map((q) => ({ q: q.q, options: q.options }));
    myAnswers = myAnswersRows
      .map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct === 1,
        points: a.points,
        correctAnswer: sampled[a.qIndex]?.answer ?? -1,
      }))
      .sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: duel.id,
    code: duel.code,
    bankId: duel.bankId,
    stage: duel.stage,
    grade: duel.grade,
    subject: duel.subject,
    status: duel.status,
    isHost,
    me: playerOf(me, isHost ? duel.hostScore : duel.guestScore, isHost ? duel.hostCorrect : duel.guestCorrect, isHost ? duel.hostAnswered : duel.guestAnswered),
    opponent: opponentRow
      ? playerOf(opponentRow, isHost ? duel.guestScore : duel.hostScore, isHost ? duel.guestCorrect : duel.hostCorrect, isHost ? duel.guestAnswered : duel.hostAnswered)
      : null,
    winner:
      duel.status !== "finished"
        ? null
        : duel.winnerUserId === null
          ? "draw"
          : duel.winnerUserId === me.id
            ? "me"
            : "opponent",
    myPoints: duel.status === "finished" ? await matchPointsFor(ctx, me.id, `duel:${duel.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    questions,
    myAnswers,
    questionCount: DUEL_QUESTION_COUNT,
    questionSeconds: DUEL_QUESTION_SECONDS,
    createdAt: duel.createdAt.toISOString(),
    startedAt: duel.startedAt ? duel.startedAt.toISOString() : null,
    finishedAt: duel.finishedAt ? duel.finishedAt.toISOString() : null,
  };
}

// ---------- live word races (سباق الكلمات المباشر) ----------
//
// Two signed-in students, one seed: a deterministic shuffle of the
// platform's built-in bilingual word list deals both players the
// identical 12 rounds. Rounds alternate direction — an English word
// asking for its Arabic meaning, then an Arabic word asking for its
// English meaning — and each round's 4 options (the correct meaning +
// 3 distractors from the same list) are derived from the seed alone,
// so the server re-derives the answer key for grading at any moment
// and no round data is ever stored. Points per correct answer mirror
// the duel scheme (100 + up to 50 speed bonus) over a faster 10-second
// clock: this is a speed race. The shared-pool award follows the
// platform's anti-farming rule via `onlineMatchPoints`: friends race
// for fun (0 points), a non-friend pays win 10 / draw 5 / loss by
// stage, idempotent per player via the `wordrace:<id>` ref.

const WORD_RACE_COUNT = 12;
const WORD_RACE_SECONDS = 10;
const WORD_RACE_TIME_CAP_MS = 5 * 60 * 1000;
const WORD_RACE_WAITING_CAP_MS = 30 * 60 * 1000;

/** The race vocabulary: common school English words with their Arabic
 * meanings. One pair per line — English, then Arabic. */
const WORD_RACE_WORDS: readonly (readonly [string, string])[] = [
  ["apple", "تفاحة"], ["book", "كتاب"], ["school", "مدرسة"], ["teacher", "معلم"],
  ["student", "طالب"], ["friend", "صديق"], ["family", "عائلة"], ["house", "بيت"],
  ["water", "ماء"], ["bread", "خبز"], ["sun", "شمس"], ["moon", "قمر"],
  ["star", "نجمة"], ["tree", "شجرة"], ["flower", "زهرة"], ["bird", "طائر"],
  ["cat", "قطة"], ["dog", "كلب"], ["horse", "حصان"], ["fish", "سمكة"],
  ["happy", "سعيد"], ["sad", "حزين"], ["big", "كبير"], ["small", "صغير"],
  ["fast", "سريع"], ["slow", "بطيء"], ["hot", "حار"], ["cold", "بارد"],
  ["day", "يوم"], ["night", "ليل"], ["morning", "صباح"], ["evening", "مساء"],
  ["red", "أحمر"], ["blue", "أزرق"], ["green", "أخضر"], ["yellow", "أصفر"],
  ["white", "أبيض"], ["black", "أسود"], ["door", "باب"], ["window", "نافذة"],
  ["table", "طاولة"], ["chair", "كرسي"], ["pen", "قلم"], ["pencil", "قلم رصاص"],
  ["bag", "حقيبة"], ["key", "مفتاح"], ["car", "سيارة"], ["bus", "حافلة"],
  ["train", "قطار"], ["ship", "سفينة"], ["plane", "طائرة"], ["road", "طريق"],
  ["city", "مدينة"], ["village", "قرية"], ["river", "نهر"], ["sea", "بحر"],
  ["mountain", "جبل"], ["rain", "مطر"], ["wind", "رياح"], ["cloud", "سحابة"],
  ["king", "ملك"], ["queen", "ملكة"], ["doctor", "طبيب"], ["farmer", "فلاح"],
  ["cook", "طباخ"], ["driver", "سائق"], ["singer", "مغني"], ["player", "لاعب"],
  ["eat", "يأكل"], ["drink", "يشرب"], ["read", "يقرأ"], ["write", "يكتب"],
  ["run", "يجري"], ["walk", "يمشي"], ["sleep", "ينام"], ["play", "يلعب"],
  ["learn", "يتعلم"], ["teach", "يعلّم"], ["open", "يفتح"], ["close", "يغلق"],
  ["love", "حب"], ["peace", "سلام"], ["work", "عمل"], ["money", "مال"],
  ["time", "وقت"], ["year", "سنة"], ["week", "أسبوع"], ["hour", "ساعة"],
  ["hand", "يد"], ["eye", "عين"], ["head", "رأس"], ["heart", "قلب"],
  ["milk", "حليب"], ["egg", "بيضة"], ["rice", "أرز"], ["cake", "كعكة"],
  ["garden", "حديقة"], ["market", "سوق"], ["hospital", "مستشفى"], ["library", "مكتبة"],
  ["summer", "صيف"], ["winter", "شتاء"], ["spring", "ربيع"], ["autumn", "خريف"],
  ["beautiful", "جميل"], ["strong", "قوي"], ["weak", "ضعيف"], ["rich", "غني"],
  ["poor", "فقير"], ["young", "شاب"], ["old", "عجوز"], ["new", "جديد"],
  ["easy", "سهل"], ["difficult", "صعب"], ["clean", "نظيف"], ["kind", "طيب"],
] as const;

type WordRaceRow = typeof schema.wordRaces.$inferSelect;

type WordRound = {
  /** The word shown to the player. */
  prompt: string;
  /** "en" = an English word asking for its Arabic meaning;
   * "ar" = an Arabic word asking for its English meaning. */
  direction: "en" | "ar";
  options: string[];
  answer: number;
};

/** Small deterministic PRNG (mulberry32) — same seed, same race. */
function wordRaceRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Derives the race's 12 rounds from its seed alone. */
function wordRaceRounds(seed: number): WordRound[] {
  const rand = wordRaceRng(seed);
  const pool = WORD_RACE_WORDS.map((_, i) => i);
  // Fisher–Yates over the word indices.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const picked = pool.slice(0, WORD_RACE_COUNT);
  return picked.map((wordIdx, roundIdx) => {
    const direction: "en" | "ar" = roundIdx % 2 === 0 ? "en" : "ar";
    const pair = WORD_RACE_WORDS[wordIdx]!;
    const correctText = direction === "en" ? pair[1] : pair[0];
    const distractors: string[] = [];
    const used = new Set<number>([wordIdx]);
    while (distractors.length < 3) {
      const cand = Math.floor(rand() * WORD_RACE_WORDS.length);
      if (used.has(cand)) continue;
      used.add(cand);
      const text = direction === "en" ? WORD_RACE_WORDS[cand]![1] : WORD_RACE_WORDS[cand]![0];
      if (text !== correctText && !distractors.includes(text)) distractors.push(text);
    }
    const options = [...distractors];
    const answer = Math.floor(rand() * 4);
    options.splice(answer, 0, correctText);
    return { prompt: direction === "en" ? pair[0] : pair[1], direction, options, answer };
  });
}

function wordRacePointsFor(correct: boolean, elapsedMs: number): number {
  if (!correct) return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (WORD_RACE_SECONDS * 1000)));
  return 100 + Math.round(50 * frac);
}

async function makeWordRaceCode(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: schema.wordRaces.id }).from(schema.wordRaces).where(eq(schema.wordRaces.code, code)).limit(1);
    if (!existing[0]) return code;
  }
  return randomHex(4).toUpperCase();
}

function randomRaceSeed(): number {
  const seedBytes = new Uint8Array(4);
  crypto.getRandomValues(seedBytes);
  return ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
}

/**
 * Closes a word race whose end condition has arrived: both players
 * answered every round, or the 5-minute cap passed since the race
 * started (unanswered rounds simply score 0). Winner = higher score,
 * then more correct answers, then lower total answer time; a full tie
 * is a draw. Also cancels a still-waiting race older than 30 minutes
 * when it is read. Returns the up-to-date row.
 */
async function finishWordRaceIfDone(ctx: Ctx, race: WordRaceRow): Promise<WordRaceRow> {
  const db = ctx.db<typeof schema>();
  if (race.status === "waiting") {
    if (Date.now() - race.createdAt.getTime() > WORD_RACE_WAITING_CAP_MS) {
      await db.update(schema.wordRaces).set({ status: "cancelled" }).where(eq(schema.wordRaces.id, race.id));
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, race.id)).limit(1);
      return rows[0] ?? { ...race, status: "cancelled" as const };
    }
    return race;
  }
  if (race.status !== "active") return race;
  const bothDone =
    race.hostAnswered >= WORD_RACE_COUNT && race.guestAnswered >= WORD_RACE_COUNT;
  const capped = race.startedAt !== null && Date.now() - race.startedAt.getTime() > WORD_RACE_TIME_CAP_MS;
  if (!bothDone && !capped) return race;
  const answers = await db.select().from(schema.wordRaceAnswers).where(eq(schema.wordRaceAnswers.raceId, race.id));
  // Unanswered rounds count the FULL round time in the speed
  // tie-break (same fix as duels: silence is not speed).
  const elapsedOf = (uid: number, answered: number) =>
    answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0) +
    Math.max(0, WORD_RACE_COUNT - answered) * WORD_RACE_SECONDS * 1000;
  let winner: number | null = null;
  if (race.hostScore !== race.guestScore) winner = race.hostScore > race.guestScore ? race.hostUserId : race.guestUserId;
  else if (race.hostCorrect !== race.guestCorrect) winner = race.hostCorrect > race.guestCorrect ? race.hostUserId : race.guestUserId;
  else {
    const hostMs = elapsedOf(race.hostUserId, race.hostAnswered);
    const guestMs = race.guestUserId !== null ? elapsedOf(race.guestUserId, race.guestAnswered) : Number.MAX_SAFE_INTEGER;
    if (hostMs !== guestMs) winner = hostMs < guestMs ? race.hostUserId : race.guestUserId;
  }
  await db
    .update(schema.wordRaces)
    .set({ status: "finished", winnerUserId: winner, finishedAt: new Date() })
    .where(eq(schema.wordRaces.id, race.id));
  const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, race.id)).limit(1);
  const finished = rows[0] ?? race;
  await awardWordRacePoints(ctx, finished);
  return finished;
}

/**
 * Awards a finished word race's points to both players into the shared
 * points pool. Anti-farming rule: a race between friends awards 0
 * points to both players; against a non-friend a win pays a flat 10, a
 * draw 5, and a loss −1/−2/−5 by school stage. Idempotent per player
 * via the `wordrace:<id>` ref.
 */
async function awardWordRacePoints(ctx: Ctx, race: WordRaceRow): Promise<void> {
  if (race.status !== "finished" || race.guestUserId === null) return;
  const localDate = (race.finishedAt ?? new Date()).toISOString().slice(0, 10);
  const durationSec = race.startedAt && race.finishedAt
    ? Math.max(0, Math.round((race.finishedAt.getTime() - race.startedAt.getTime()) / 1000))
    : 0;
  const vsFriend = await areFriends(ctx, race.hostUserId, race.guestUserId);
  for (const playerId of [race.hostUserId, race.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player) continue;
    const outcome = outcomeOf(race.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: "wordrace",
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: "wordrace",
      stage: player.stage ?? "",
      grade: player.grade ?? "",
      subject: "english",
      durationSec,
      localDate,
      ref: `wordrace:${race.id}`,
    });
  }
}

const wordRacePlayerSchema = z.object({
  name: z.string(),
  avatarPreset: z.string().nullable(),
  score: z.number(),
  correct: z.number(),
  answered: z.number(),
  finished: z.boolean(),
});

const wordRaceStateSchema = z.object({
  id: z.number(),
  code: z.string(),
  visibility: z.enum(["code", "public"]),
  status: z.enum(["waiting", "active", "finished", "cancelled"]),
  isHost: z.boolean(),
  me: wordRacePlayerSchema,
  opponent: wordRacePlayerSchema.nullable(),
  winner: z.enum(["me", "opponent", "draw"]).nullable(),
  myPoints: z.number().nullable(),
  vsFriend: z.boolean(),
  rounds: z.array(z.object({
    prompt: z.string(),
    direction: z.enum(["en", "ar"]),
    options: z.array(z.string()),
  })),
  myAnswers: z.array(
    z.object({
      qIndex: z.number(),
      chosen: z.number(),
      correct: z.boolean(),
      points: z.number(),
      correctAnswer: z.number(),
    }),
  ),
  roundCount: z.number(),
  roundSeconds: z.number(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

type WordRaceState = z.infer<typeof wordRaceStateSchema>;

async function toWordRaceState(ctx: Ctx, raceIn: WordRaceRow, me: UserRow): Promise<WordRaceState> {
  const db = ctx.db<typeof schema>();
  const race = await finishWordRaceIfDone(ctx, raceIn);
  const isHost = race.hostUserId === me.id;
  const opponentId = isHost ? race.guestUserId : race.hostUserId;
  let opponentRow: UserRow | null = null;
  if (opponentId !== null) {
    const rows = await db.select().from(schema.users).where(eq(schema.users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const playerOf = (
    row: UserRow | null,
    score: number,
    correct: number,
    answered: number,
  ): z.infer<typeof wordRacePlayerSchema> => ({
    name: row?.name ?? "",
    avatarPreset: row?.avatarPreset ?? null,
    score,
    correct,
    answered,
    finished: answered >= WORD_RACE_COUNT,
  });
  const myAnswersRows = await db
    .select()
    .from(schema.wordRaceAnswers)
    .where(and(eq(schema.wordRaceAnswers.raceId, race.id), eq(schema.wordRaceAnswers.userId, me.id)));
  let rounds: WordRaceState["rounds"] = [];
  let myAnswers: WordRaceState["myAnswers"] = [];
  if (race.status === "active" || race.status === "finished") {
    const derived = wordRaceRounds(race.seed);
    rounds = derived.map((r) => ({ prompt: r.prompt, direction: r.direction, options: r.options }));
    myAnswers = myAnswersRows
      .map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct === 1,
        points: a.points,
        correctAnswer: derived[a.qIndex]?.answer ?? -1,
      }))
      .sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: race.id,
    code: race.code,
    visibility: race.visibility,
    status: race.status,
    isHost,
    me: playerOf(me, isHost ? race.hostScore : race.guestScore, isHost ? race.hostCorrect : race.guestCorrect, isHost ? race.hostAnswered : race.guestAnswered),
    opponent: opponentRow
      ? playerOf(opponentRow, isHost ? race.guestScore : race.hostScore, isHost ? race.guestCorrect : race.hostCorrect, isHost ? race.guestAnswered : race.hostAnswered)
      : null,
    winner:
      race.status !== "finished"
        ? null
        : race.winnerUserId === null
          ? "draw"
          : race.winnerUserId === me.id
            ? "me"
            : "opponent",
    myPoints: race.status === "finished" ? await matchPointsFor(ctx, me.id, `wordrace:${race.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    rounds,
    myAnswers,
    roundCount: WORD_RACE_COUNT,
    roundSeconds: WORD_RACE_SECONDS,
    createdAt: race.createdAt.toISOString(),
    startedAt: race.startedAt ? race.startedAt.toISOString() : null,
    finishedAt: race.finishedAt ? race.finishedAt.toISOString() : null,
  };
}

// ---------- online board games (shared helpers) ----------

type BoardMatchRow = typeof schema.boardMatches.$inferSelect;

const BOARD_WAITING_CAP_MS = 30 * 60 * 1000;
const BOARD_IDLE_CAP_MS = 15 * 60 * 1000;

async function makeBoardCode(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: schema.boardMatches.id }).from(schema.boardMatches).where(eq(schema.boardMatches.code, code)).limit(1);
    if (!existing[0]) return code;
  }
  return randomHex(4).toUpperCase();
}

function parseBoardMoves(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((m): m is string => typeof m === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Applies the board-match timeouts to a row and returns the settled row:
 * a waiting match older than 30 minutes is cancelled, and in an active
 * match the player to move loses when their turn has been idle for over
 * 15 minutes (the clock restarts on every played move).
 */
async function settleBoardMatch(ctx: Ctx, matchIn: BoardMatchRow): Promise<BoardMatchRow> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  if (matchIn.status === "waiting" && now - matchIn.createdAt.getTime() > BOARD_WAITING_CAP_MS) {
    await db.update(schema.boardMatches).set({ status: "cancelled" }).where(eq(schema.boardMatches.id, matchIn.id));
    return { ...matchIn, status: "cancelled" };
  }
  if (matchIn.status === "active" && now - matchIn.updatedAt.getTime() > BOARD_IDLE_CAP_MS) {
    const moves = parseBoardMoves(matchIn.moves);
    // The player to move comes from the replayed position: Mancala and
    // Dots & Boxes can grant the mover another turn, so the move count
    // alone does not say whose turn it is.
    const turn = boardSideToMove(matchIn.game, moves) ?? boardTurnOf(moves.length);
    const winner = turn === "host" ? matchIn.guestUserId : matchIn.hostUserId;
    const finishedAt = new Date();
    await db
      .update(schema.boardMatches)
      .set({ status: "finished", winnerUserId: winner, finishedAt })
      .where(eq(schema.boardMatches.id, matchIn.id));
    const settled: BoardMatchRow = { ...matchIn, status: "finished", winnerUserId: winner, finishedAt };
    await awardBoardMatchPoints(ctx, settled);
    return settled;
  }
  return matchIn;
}

/**
 * Awards a finished online board match's points to both players into
 * the shared points pool. Anti-farming rule: a match between friends
 * awards 0 points to both players; a match against a non-friend pays a
 * flat win of 10, a draw of 5, and a loss of −1/−2/−5 by school stage.
 * Idempotent per player via the match ref, so the several finish paths
 * (final move, resignation, idle-timeout settle) can all call it safely.
 */
async function awardBoardMatchPoints(ctx: Ctx, match: BoardMatchRow): Promise<void> {
  if (match.status !== "finished" || match.guestUserId === null) return;
  const localDate = (match.finishedAt ?? new Date()).toISOString().slice(0, 10);
  const durationSec = match.startedAt && match.finishedAt
    ? Math.max(0, Math.round((match.finishedAt.getTime() - match.startedAt.getTime()) / 1000))
    : 0;
  const vsFriend = await areFriends(ctx, match.hostUserId, match.guestUserId);
  for (const playerId of [match.hostUserId, match.guestUserId]) {
    const player = await userRowById(ctx, playerId);
    if (!player) continue;
    const outcome = outcomeOf(match.winnerUserId, playerId);
    await insertMatchPointsRow(ctx, player, {
      gameType: match.game,
      points: onlineMatchPoints(outcome, player.stage, vsFriend),
      outcome,
      bankId: `boardmatch:${match.id}`,
      stage: "",
      grade: "",
      subject: "",
      durationSec,
      localDate,
      ref: `boardmatch:${match.id}`,
    });
  }
}

const boardPlayerSchema = z.object({
  name: z.string(),
  avatarPreset: z.string().nullable(),
});

const boardMatchStateSchema = z.object({
  id: z.number(),
  code: z.string(),
  game: z.enum(BOARD_GAME_TYPES),
  // "public" matches are listed in the open-challenges lobby and were
  // created by quick match; "code" matches are shared by code only.
  visibility: z.enum(["code", "public"]),
  status: z.enum(["waiting", "active", "finished", "cancelled"]),
  isHost: z.boolean(),
  moves: z.array(z.string()),
  turn: z.enum(["me", "opponent"]).nullable(),
  me: boardPlayerSchema,
  opponent: boardPlayerSchema.nullable(),
  winner: z.enum(["me", "opponent", "draw"]).nullable(),
  // The game/XP points this match awarded the caller once finished
  // (non-friend: win 10, draw 5, loss −1/−2/−5 by stage; a match between
  // friends awards 0); null while the match is not finished.
  myPoints: z.number().nullable(),
  // True when the opponent is on the caller's friends list — such a
  // match is played for fun and awards no points to either player.
  vsFriend: z.boolean(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

type BoardMatchState = z.infer<typeof boardMatchStateSchema>;

async function toBoardMatchState(ctx: Ctx, matchIn: BoardMatchRow, me: UserRow): Promise<BoardMatchState> {
  const db = ctx.db<typeof schema>();
  const match = await settleBoardMatch(ctx, matchIn);
  const isHost = match.hostUserId === me.id;
  const opponentId = isHost ? match.guestUserId : match.hostUserId;
  let opponentRow: UserRow | null = null;
  if (opponentId !== null) {
    const rows = await db.select().from(schema.users).where(eq(schema.users.id, opponentId)).limit(1);
    opponentRow = rows[0] ?? null;
  }
  const moves = parseBoardMoves(match.moves);
  const turnSide = boardSideToMove(match.game, moves) ?? boardTurnOf(moves.length);
  return {
    id: match.id,
    code: match.code,
    game: match.game,
    visibility: match.visibility,
    status: match.status,
    isHost,
    moves,
    turn: match.status !== "active" ? null : (turnSide === "host") === isHost ? "me" : "opponent",
    me: { name: me.name, avatarPreset: me.avatarPreset },
    opponent: opponentRow ? { name: opponentRow.name, avatarPreset: opponentRow.avatarPreset } : null,
    winner:
      match.status !== "finished"
        ? null
        : match.winnerUserId === null
          ? "draw"
          : match.winnerUserId === me.id
            ? "me"
            : "opponent",
    myPoints: match.status === "finished" ? await matchPointsFor(ctx, me.id, `boardmatch:${match.id}`) : null,
    vsFriend: opponentId !== null ? await areFriends(ctx, me.id, opponentId) : false,
    createdAt: match.createdAt.toISOString(),
    startedAt: match.startedAt ? match.startedAt.toISOString() : null,
    finishedAt: match.finishedAt ? match.finishedAt.toISOString() : null,
  };
}

// ---------- quests, daily reward box, friends, teams, tournament, puzzles ----------
//
// One shared points pool (game_results) funds everything below, exactly
// like duels and board matches: quest rewards, the daily reward box,
// tournament prizes and puzzle-game scores are all rows in that pool,
// so they move the player's level, rank, leaderboards and weekly
// league with no extra plumbing. Awards that must happen exactly once
// carry a dedupe `ref`. Friendships are NOT a points source (owner's
// anti-farming rule, 2026-12-02): adding a friend writes no pool row,
// and matches between friends award no points (see onlineMatchPoints).

type PoolGameType = (typeof schema.gameResults)["$inferInsert"]["gameType"];

/** Inserts one points-pool row for a user, idempotently when `ref` is set. */
async function insertPoolRow(
  ctx: Ctx,
  user: UserRow,
  opts: {
    gameType: PoolGameType;
    points: number;
    ref?: string | null;
    bankId?: string;
    subject?: string;
    correct?: number;
    total?: number;
    durationSec?: number;
    localDate: string;
  },
): Promise<number> {
  const db = ctx.db<typeof schema>();
  if (opts.ref) {
    const existing = await db
      .select({ points: schema.gameResults.points })
      .from(schema.gameResults)
      .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.ref, opts.ref)))
      .limit(1);
    if (existing[0]) return existing[0].points;
  }
  await db.insert(schema.gameResults).values({
    userId: user.id,
    gameType: opts.gameType,
    bankId: opts.bankId ?? "platform",
    stage: user.stage ?? "",
    grade: user.grade ?? "",
    subject: opts.subject ?? "platform",
    points: opts.points,
    correct: opts.correct ?? 0,
    total: opts.total ?? 0,
    durationSec: opts.durationSec ?? 0,
    localDate: opts.localDate,
    dailyBonus: 0,
    ref: opts.ref ?? null,
  });
  // The Supabase mirror's game enum predates "studyroom", "speedread",
  // "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric",
  // "projectile", "magnet", "bridge", "photosynthesis", "fractions",
  // "starmap", "poetry", "volcano", "soundwaves", "energycity",
  // "celljourney", "weathersim" and "calligraphy" — those types stay local-only
  // (the local row above is the source of truth).
  if (user.supabaseId && opts.gameType !== "studyroom" && opts.gameType !== "speedread" && opts.gameType !== "wordbuild" && opts.gameType !== "chesspuzzle" && opts.gameType !== "multirace" && opts.gameType !== "cyber" && opts.gameType !== "rhetoric" && opts.gameType !== "projectile" && opts.gameType !== "magnet" && opts.gameType !== "bridge" && opts.gameType !== "photosynthesis" && opts.gameType !== "fractions" && opts.gameType !== "starmap" && opts.gameType !== "poetry" && opts.gameType !== "volcano" && opts.gameType !== "soundwaves" && opts.gameType !== "energycity" && opts.gameType !== "celljourney" && opts.gameType !== "weathersim" && opts.gameType !== "calligraphy" && opts.gameType !== "primes" && opts.gameType !== "genetics" && opts.gameType !== "fossils" && opts.gameType !== "oceandepths" && opts.gameType !== "pendulum" && opts.gameType !== "greenhouse" && opts.gameType !== "mapscoords" && opts.gameType !== "population" && opts.gameType !== "friction" && opts.gameType !== "egypttrain" && opts.gameType !== "tides" && opts.gameType !== "hamza" && opts.gameType !== "airpressure" && opts.gameType !== "traffic" && opts.gameType !== "rockcycle" && opts.gameType !== "immune" && opts.gameType !== "probability" && opts.gameType !== "logicgates" && opts.gameType !== "earthlayers" && opts.gameType !== "forensic" && opts.gameType !== "hieroglyphs" && opts.gameType !== "internet" && opts.gameType !== "naturalselection" && opts.gameType !== "osmosis" && opts.gameType !== "beecolony" && opts.gameType !== "cryptography" && opts.gameType !== "desalination" && opts.gameType !== "soil" && opts.gameType !== "voting" && opts.gameType !== "budget" && opts.gameType !== "homedesign" && opts.gameType !== "stockmarket" && opts.gameType !== "podcast" && opts.gameType !== "restaurant" && opts.gameType !== "perfume" && opts.gameType !== "shortfilm" && opts.gameType !== "football" && opts.gameType !== "musicstudio" && opts.gameType !== "gamemaker" && opts.gameType !== "emergency" && opts.gameType !== "photography" && opts.gameType !== "fashion" && opts.gameType !== "reserve" && opts.gameType !== "mars" && opts.gameType !== "pyramid" && opts.gameType !== "island" && opts.gameType !== "epidemic" && opts.gameType !== "dubbing" && opts.gameType !== "racecar" && opts.gameType !== "fantasyworld" && opts.gameType !== "cairometro" && opts.gameType !== "restoration" && opts.gameType !== "atc" && opts.gameType !== "robotrace" && opts.gameType !== "redsea" && opts.gameType !== "amusement" && opts.gameType !== "antarctic" && opts.gameType !== "animationstudio" && opts.gameType !== "suez" && opts.gameType !== "dam" && opts.gameType !== "weatherballoon" && opts.gameType !== "glassblowing" && opts.gameType !== "fishfarm" && opts.gameType !== "hotairballoon" && opts.gameType !== "voicetutor" && opts.gameType !== "examhall" && opts.gameType !== "digitaltwin" && opts.gameType !== "city3d" && opts.gameType !== "bodyjourney" && opts.gameType !== "magiccamera" && opts.gameType !== "debateai" && opts.gameType !== "examstudio" && opts.gameType !== "audiolibrary" && opts.gameType !== "signcamera" && opts.gameType !== "spacevoyage" && opts.gameType !== "inventionlab" && opts.gameType !== "egyptages" && opts.gameType !== "lessonfilm" && opts.gameType !== "voicetranslate" && opts.gameType !== "fitnesscam" && opts.gameType !== "historytrial" && opts.gameType !== "realstock" && opts.gameType !== "deepdive" && opts.gameType !== "universeatlas" && opts.gameType !== "virtualdoctor" && opts.gameType !== "futurecity" && opts.gameType !== "sciencedetective" && opts.gameType !== "orchestracam" && opts.gameType !== "smartfarmer" && opts.gameType !== "fighterpilot" && opts.gameType !== "archaeodig" && opts.gameType !== "theatredirector" && opts.gameType !== "entrepreneur" && opts.gameType !== "natureguardian" && opts.gameType !== "liveteacher" && opts.gameType !== "virtualschool" && opts.gameType !== "voiceexam" && opts.gameType !== "talkingbook" && opts.gameType !== "timetravel" && opts.gameType !== "limitlesslab" && opts.gameType !== "thanaweyacoach" && opts.gameType !== "globaldebate" && opts.gameType !== "drawlesson" && opts.gameType !== "platformhero" && opts.gameType !== "languages") {
    try {
      await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
        supabaseUserId: user.supabaseId,
        game: opts.gameType,
        points: opts.points,
      });
    } catch {
      // Best effort mirror — the local row above is already saved.
    }
  }
  return opts.points;
}

// ----- notifications (مركز الإشعارات) -----
//
// One row per event per account, deduped by (user_id, ref): writing the
// same event twice is a no-op, so event hooks can fire freely. Events
// caused by another account (a friend challenge, a new friend, a
// teammate joining, a tournament pairing, a championship) are written
// by the action that causes them; state-derived events (today's reward
// box waiting, a quest ready to claim, a certificate earned, a season
// opening) are materialized lazily by `getNotifications` below.

type NotificationKind = (typeof schema.notifications)["$inferInsert"]["kind"];

async function notify(
  ctx: Ctx,
  userId: number,
  kind: NotificationKind,
  ref: string,
  meta: Record<string, string> = {},
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), eq(schema.notifications.ref, ref)))
    .limit(1);
  if (existing[0]) return;
  await db.insert(schema.notifications).values({ userId, kind, ref, meta: JSON.stringify(meta) });
}

// ----- seasonal challenges (التحديات الموسمية) -----
//
// Time-limited seasons tied to the school year: back-to-school
// (Sep 1 – Oct 15), mid-year exam season (Dec 10 – Jan 31), Ramadan
// (expected lunar dates, shifting ~11 days earlier each year) and the
// final-exam season (May 1 – Jun 15). Inside a season's window the
// student works on four season tasks computed from their own real
// activity inside the window; each task pays points once per season
// (pool rows of type "season", deduped by ref), and finishing all
// four earns a season-only certificate (a `certificates` row whose
// kind is `season:<instanceId>`) that can never be earned outside the
// season.

type SeasonKey = "school" | "midyear" | "ramadan" | "final";

interface SeasonInstance {
  id: string;
  key: SeasonKey;
  start: string;
  end: string;
}

const RAMADAN_WINDOWS: Record<number, [string, string]> = {
  2026: ["2026-02-18", "2026-03-19"],
  2027: ["2027-02-08", "2027-03-09"],
  2028: ["2028-01-28", "2028-02-26"],
};

function seasonInstances(): SeasonInstance[] {
  const out: SeasonInstance[] = [];
  for (let y = 2025; y <= 2028; y++) {
    out.push({ id: `school_${y}`, key: "school", start: `${y}-09-01`, end: `${y}-10-15` });
    out.push({ id: `midyear_${y}`, key: "midyear", start: `${y}-12-10`, end: `${y + 1}-01-31` });
    out.push({ id: `final_${y}`, key: "final", start: `${y}-05-01`, end: `${y}-06-15` });
    const ramadan = RAMADAN_WINDOWS[y];
    if (ramadan) out.push({ id: `ramadan_${y}`, key: "ramadan", start: ramadan[0], end: ramadan[1] });
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : 1));
}

function seasonFor(today: string): { active: SeasonInstance | null; next: SeasonInstance | null } {
  const all = seasonInstances();
  const active = all.find((s) => today >= s.start && today <= s.end) ?? null;
  const next = all.find((s) => s.start > today) ?? null;
  return { active, next };
}

function daysBetween(a: string, b: string): number {
  const ms = new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime();
  return Math.round(ms / 86400000);
}

interface SeasonTaskDef {
  id: string;
  target: number;
  reward: number;
}

const SEASON_TASK_DEFS: SeasonTaskDef[] = [
  { id: "s_questions", target: 150, reward: 80 },
  { id: "s_games", target: 10, reward: 60 },
  { id: "s_points", target: 500, reward: 100 },
  { id: "s_days", target: 5, reward: 70 },
];

async function seasonProgressMap(
  ctx: Ctx,
  userId: number,
  start: string,
  end: string,
): Promise<Map<string, number>> {
  const db = ctx.db<typeof schema>();
  const attemptRows = await db
    .select({ total: schema.attempts.total, createdAt: schema.attempts.createdAt })
    .from(schema.attempts)
    .where(eq(schema.attempts.userId, userId));
  const gameRows = await db
    .select({ gameType: schema.gameResults.gameType, points: schema.gameResults.points, localDate: schema.gameResults.localDate })
    .from(schema.gameResults)
    .where(eq(schema.gameResults.userId, userId));
  const inWindow = (d: string) => d >= start && d <= end;
  let questions = 0, games = 0, points = 0;
  const activeDays = new Set<string>();
  for (const a of attemptRows) {
    const day = a.createdAt.toISOString().slice(0, 10);
    if (inWindow(day)) {
      questions += a.total;
      activeDays.add(day);
    }
  }
  for (const r of gameRows) {
    if (!inWindow(r.localDate)) continue;
    if (PLAYED_ROUND_TYPES.includes(r.gameType)) {
      games++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES.includes(r.gameType) && r.gameType !== "tournament") points += r.points;
  }
  return new Map([
    ["s_questions", questions],
    ["s_games", games],
    ["s_points", points],
    ["s_days", activeDays.size],
  ]);
}

/** Materializes the state-derived notifications for one account. */
async function ensureStateNotifications(ctx: Ctx, user: UserRow, today: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  // Today's reward box still waiting.
  const rewardRows = await db
    .select({ id: schema.dailyRewards.id })
    .from(schema.dailyRewards)
    .where(and(eq(schema.dailyRewards.userId, user.id), eq(schema.dailyRewards.localDate, today)))
    .limit(1);
  if (!rewardRows[0]) {
    await notify(ctx, user.id, "reward", `reward:${today}`);
  }
  // A quest finished and ready to claim.
  const progress = await questProgressMap(ctx, user.id, today);
  const claimRows = await db
    .select({ ref: schema.gameResults.ref })
    .from(schema.gameResults)
    .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.gameType, "quest")));
  const claimedRefs = new Set(claimRows.map((r) => r.ref));
  for (const def of QUEST_DEFS) {
    if ((progress.get(def.id) ?? 0) >= def.target) {
      const periodKey = questPeriodKey(def, today);
      if (!claimedRefs.has(`quest:${def.id}:${periodKey}`)) {
        await notify(ctx, user.id, "quest", `questready:${def.id}:${periodKey}`, { questId: def.id });
      }
    }
  }
  // A certificate earned but not yet claimed.
  const states = await certificateStates(ctx, user.id);
  const certRows = await db
    .select({ kind: schema.certificates.kind })
    .from(schema.certificates)
    .where(eq(schema.certificates.userId, user.id));
  const claimedKinds = new Set(certRows.map((r) => r.kind));
  for (const s of states) {
    if (s.earned && !claimedKinds.has(s.kind)) {
      await notify(ctx, user.id, "certificate", `cert:${s.kind}`, { certKind: s.kind });
    }
  }
  // A seasonal challenge is open.
  const { active } = seasonFor(today);
  if (active) {
    await notify(ctx, user.id, "season", `seasonopen:${active.id}`, { seasonKey: active.key, seasonId: active.id });
  }
  // Official announcements / contests from the admin that target this
  // student (all students, or exactly this student's grade). Only
  // students are notified; each announcement notifies once (deduped by
  // ref), including for students who registered after it was published.
  if (user.role === "student") {
    const annRows = await db.select().from(schema.announcements).orderBy(desc(schema.announcements.id)).limit(50);
    for (const a of annRows) {
      if (a.targetGrade === null || a.targetGrade === user.grade) {
        await notify(ctx, user.id, "announcement", `announce:${a.id}`, {
          title: a.title,
          annKind: a.kind,
        });
      }
    }
  }
}

const personEntrySchema = z.object({
  userId: z.number(),
  name: z.string(),
  avatarPreset: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  profileStyle: z.string().nullable(),
  rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
  level: z.number(),
  points: z.number(),
  // Admin badge beside the name, visible to every viewer.
  isAdmin: z.boolean(),
});
type PersonEntry = z.infer<typeof personEntrySchema>;

/** A compact public card for one account: name, avatar, rank, level, points. */
async function personEntry(ctx: Ctx, row: UserRow, tiers: Map<number, RankTier>): Promise<PersonEntry> {
  const points = await totalGamePoints(ctx, row.id);
  return {
    userId: row.id,
    name: row.name,
    avatarPreset: row.avatarPreset,
    avatarUrl: await avatarUrlFor(ctx, row),
    profileStyle: row.profileStyle,
    rankTier: tiers.get(row.id) ?? "bronze",
    level: effectiveLevel(row.levelOverride, points),
    points,
    isAdmin: row.role === "admin",
  };
}

// ----- quests (المهام اليومية والأسبوعية) -----
//
// Quest progress is computed live from the student's own real activity:
// exam/practice questions answered (attempts), game rounds played and
// points earned (game_results) and online match wins (duel / board
// match pool rows). Claiming writes one "quest" pool row per quest per
// period, deduped by ref `quest:<id>:<periodKey>` — the reward can
// never be claimed twice for the same day/week.

interface QuestDef {
  id: string;
  period: "daily" | "weekly";
  target: number;
  reward: number;
}

const QUEST_DEFS: QuestDef[] = [
  { id: "d_exam20", period: "daily", target: 20, reward: 30 },
  { id: "d_games3", period: "daily", target: 3, reward: 25 },
  { id: "d_points100", period: "daily", target: 100, reward: 40 },
  { id: "d_win1", period: "daily", target: 1, reward: 35 },
  { id: "w_exam100", period: "weekly", target: 100, reward: 120 },
  { id: "w_games10", period: "weekly", target: 10, reward: 100 },
  { id: "w_days3", period: "weekly", target: 3, reward: 90 },
  { id: "w_points500", period: "weekly", target: 500, reward: 150 },
];

const PLAYED_ROUND_TYPES: readonly string[] = [
  ...GAME_TYPES,
  ...BOARD_GAME_TYPES,
  "duel",
  "wordrace",
  "sudoku",
  "g2048",
  "minesweeper",
  "mental",
  "dictation",
  "blocks",
  "wordbuild",
  "chesspuzzle",
  "multirace",
  "cyber",
  "rhetoric",
  "projectile",
  "magnet",
  "bridge",
  "photosynthesis",
  "fractions",
  "starmap",
  "poetry",
  "volcano",
  "soundwaves",
  "energycity",
  "celljourney",
  "weathersim",
  "calligraphy",
  "primes",
  "genetics",
  "fossils",
  "oceandepths",
  "pendulum",
  "greenhouse",
  "mapscoords",
  "population",
  "friction",
  "egypttrain",
  "tides",
  "hamza",
  "airpressure",
  "traffic",
  "rockcycle",
  "immune",
  "probability",
  "logicgates",
  "earthlayers",
  "forensic",
  "hieroglyphs",
  "internet",
  "naturalselection",
  "osmosis",
  "beecolony",
  "cryptography",
  "desalination",
  "soil",
  "voting",
  "budget",
  "homedesign",
  "stockmarket",
  "podcast",
  "restaurant",
  "perfume",
  "shortfilm",
  "football",
  "musicstudio",
  "gamemaker",
  "emergency",
  "photography",
  "fashion",
  "reserve",
  "mars",
  "pyramid",
  "island",
  "epidemic",
  "dubbing",
  "racecar",
  "fantasyworld",
  "cairometro",
  "restoration",
  "atc",
  "robotrace",
  "redsea",
  "amusement",
  "antarctic",
  "animationstudio",
  "suez",
  "dam",
  "weatherballoon",
  "glassblowing",
  "fishfarm",
  "hotairballoon",
  "voicetutor",
  "examhall",
  "digitaltwin",
  "city3d",
  "bodyjourney",
  "magiccamera",
  "debateai",
  "examstudio",
  "audiolibrary",
  "signcamera",
  "spacevoyage",
  "inventionlab",
  "egyptages",
  "lessonfilm",
  "voicetranslate",
  "fitnesscam",
  "historytrial",
  "realstock",
  "deepdive",
  "universeatlas",
  "virtualdoctor",
  "futurecity",
  "sciencedetective",
  "orchestracam",
  "smartfarmer",
  "fighterpilot",
  "archaeodig",
  "theatredirector",
  "entrepreneur",
  "natureguardian",
  "liveteacher",
  "virtualschool",
  "voiceexam",
  "talkingbook",
  "timetravel",
  "limitlesslab",
  "thanaweyacoach",
  "globaldebate",
  "drawlesson",
  "platformhero",
  "languages",
];
// Pool rows that are payouts, not play: they never count as "points
// earned by playing" or as rounds played inside quest progress.
const PAYOUT_TYPES: readonly string[] = ["quest", "rewardbox", "friend", "admin", "season"];

async function questProgressMap(ctx: Ctx, userId: number, today: string): Promise<Map<string, number>> {
  const db = ctx.db<typeof schema>();
  const weekStart = leagueWeekStart(today);
  const weekEnd = shiftLocalDate(weekStart, 6);
  const attemptRows = await db
    .select({ total: schema.attempts.total, createdAt: schema.attempts.createdAt })
    .from(schema.attempts)
    .where(eq(schema.attempts.userId, userId));
  const gameRows = await db
    .select({
      gameType: schema.gameResults.gameType,
      points: schema.gameResults.points,
      localDate: schema.gameResults.localDate,
      ref: schema.gameResults.ref,
    })
    .from(schema.gameResults)
    .where(eq(schema.gameResults.userId, userId));
  const inWeek = (d: string) => d >= weekStart && d <= weekEnd;
  let dExam = 0, wExam = 0, dGames = 0, wGames = 0, dPoints = 0, wPoints = 0, dWins = 0;
  const activeDays = new Set<string>();
  for (const a of attemptRows) {
    const day = a.createdAt.toISOString().slice(0, 10);
    if (day === today) dExam += a.total;
    if (inWeek(day)) {
      wExam += a.total;
      activeDays.add(day);
    }
  }
  for (const r of gameRows) {
    const played = PLAYED_ROUND_TYPES.includes(r.gameType);
    if (played && r.localDate === today) dGames++;
    if (played && inWeek(r.localDate)) {
      wGames++;
      activeDays.add(r.localDate);
    }
    if (!PAYOUT_TYPES.includes(r.gameType)) {
      if (r.localDate === today) dPoints += r.points;
      if (inWeek(r.localDate)) wPoints += r.points;
    }
    if (
      r.localDate === today &&
      r.points > 0 &&
      r.ref !== null &&
      (r.ref.startsWith("duel:") || r.ref.startsWith("boardmatch:"))
    ) {
      dWins++;
    }
  }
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

function questPeriodKey(def: QuestDef, today: string): string {
  return def.period === "daily" ? today : leagueWeekStart(today);
}

// ----- daily reward box (صندوق المكافأة اليومي) -----
//
// One claim per local day. The streak counts consecutive claim days;
// the reward grows with it: 10 base + 5 per extra streak day (capped
// at +40), plus a +50 bonus every 7th day.

function rewardPointsForStreak(streak: number): number {
  return 10 + 5 * Math.min(Math.max(streak - 1, 0), 8) + (streak % 7 === 0 ? 50 : 0);
}

// ----- friends & direct challenges (الأصدقاء والتحديات) -----
//
// Adding a friend awards NO points (owner's anti-farming rule,
// 2026-12-02): friendship is for playing and comparing, never a points
// source — and matches between friends award no points either (see
// onlineMatchPoints). Points for online play come only from matches
// against platform players who are not friends (flat win of 10).

async function areFriends(ctx: Ctx, a: number, b: number): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ id: schema.friendships.id })
    .from(schema.friendships)
    .where(and(eq(schema.friendships.userId, a), eq(schema.friendships.friendId, b)))
    .limit(1);
  return rows.length > 0;
}

/** Cancels pending challenges whose underlying duel/match left 'waiting'. */
async function sweepChallenges(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const pending = await db
    .select()
    .from(schema.gameChallenges)
    .where(eq(schema.gameChallenges.status, "pending"));
  for (const c of pending) {
    let alive = false;
    if (c.kind === "duel") {
      const rows = await db.select({ status: schema.duels.status }).from(schema.duels).where(eq(schema.duels.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    } else if (c.kind === "wordrace") {
      const rows = await db.select({ status: schema.wordRaces.status }).from(schema.wordRaces).where(eq(schema.wordRaces.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    } else {
      const rows = await db.select({ status: schema.boardMatches.status }).from(schema.boardMatches).where(eq(schema.boardMatches.id, c.refId)).limit(1);
      alive = rows[0]?.status === "waiting";
    }
    if (!alive) {
      await db.update(schema.gameChallenges).set({ status: "cancelled" }).where(eq(schema.gameChallenges.id, c.id));
    }
  }
}

// ----- weekly knockout tournament (البطولة الأسبوعية) -----

const TOURNAMENT_QUESTION_COUNT = 10;
const TOURNAMENT_QUESTION_SECONDS = 15;
const TOURNAMENT_MATCH_WIN_POINTS = 30;
const TOURNAMENT_CHAMPION_POINTS = 200;
const TOURNAMENT_SUBJECTS = ["math", "arabic", "science", "english"] as const;

type TEntryRow = typeof schema.tournamentEntries.$inferSelect;
type TMatchRow = typeof schema.tournamentMatches.$inferSelect;

async function sampleTournamentQuestions(ctx: Ctx, match: TMatchRow): Promise<BankQuestion[]> {
  const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
    bankId: match.bankId,
    count: TOURNAMENT_QUESTION_COUNT,
    seed: match.seed,
  });
  return result.questions;
}

/** Closes a tournament match whose both players answered all questions. */
async function finishTournamentMatch(ctx: Ctx, match: TMatchRow, today: string): Promise<TMatchRow> {
  if (match.status !== "active") return match;
  if (match.aAnswered < TOURNAMENT_QUESTION_COUNT || match.bAnswered < TOURNAMENT_QUESTION_COUNT) return match;
  const db = ctx.db<typeof schema>();
  const answers = await db
    .select()
    .from(schema.tournamentAnswers)
    .where(eq(schema.tournamentAnswers.matchId, match.id));
  const timeOf = (uid: number) => answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  let winner: number;
  if (match.aScore !== match.bScore) winner = match.aScore > match.bScore ? match.aUserId : match.bUserId;
  else if (match.aCorrect !== match.bCorrect) winner = match.aCorrect > match.bCorrect ? match.aUserId : match.bUserId;
  else if (timeOf(match.aUserId) !== timeOf(match.bUserId)) winner = timeOf(match.aUserId) < timeOf(match.bUserId) ? match.aUserId : match.bUserId;
  else winner = Math.min(match.aUserId, match.bUserId);
  const loser = winner === match.aUserId ? match.bUserId : match.aUserId;
  await db
    .update(schema.tournamentMatches)
    .set({ status: "finished", winnerUserId: winner, finishedAt: new Date() })
    .where(eq(schema.tournamentMatches.id, match.id));
  const winnerEntry = await db
    .select()
    .from(schema.tournamentEntries)
    .where(and(eq(schema.tournamentEntries.weekStart, match.weekStart), eq(schema.tournamentEntries.userId, winner)))
    .limit(1);
  if (winnerEntry[0]) {
    await db
      .update(schema.tournamentEntries)
      .set({ wins: winnerEntry[0].wins + 1 })
      .where(eq(schema.tournamentEntries.id, winnerEntry[0].id));
  }
  await db
    .update(schema.tournamentEntries)
    .set({ eliminated: 1 })
    .where(and(eq(schema.tournamentEntries.weekStart, match.weekStart), eq(schema.tournamentEntries.userId, loser)));
  const winnerRow = await userRowById(ctx, winner);
  if (winnerRow) {
    await insertPoolRow(ctx, winnerRow, {
      gameType: "tournament",
      points: TOURNAMENT_MATCH_WIN_POINTS,
      ref: `tmatch:${match.id}`,
      bankId: match.bankId,
      subject: match.bankId.split("-").slice(1).join("-") || "math",
      correct: 1,
      total: 1,
      localDate: today,
    });
  }
  const rows = await db.select().from(schema.tournamentMatches).where(eq(schema.tournamentMatches.id, match.id)).limit(1);
  return rows[0] ?? match;
}

async function crownTournamentChampion(ctx: Ctx, weekStart: string, entry: TEntryRow, today: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.tournamentEntries)
    .set({ champion: 1 })
    .where(eq(schema.tournamentEntries.id, entry.id));
  const champ = await userRowById(ctx, entry.userId);
  if (champ) {
    await insertPoolRow(ctx, champ, {
      gameType: "tournament",
      points: TOURNAMENT_CHAMPION_POINTS,
      ref: `tchamp:${weekStart}`,
      bankId: "tournament",
      subject: "tournament",
      correct: 1,
      total: 1,
      localDate: today,
    });
    await notify(ctx, champ.id, "tournament", `tchamp:${weekStart}`);
  }
}

/**
 * Settles one tournament week: finishes completed matches, closes the
 * week when it is over (a player who showed up beats one who didn't;
 * double no-shows eliminate both), crowns the champion when a single
 * non-eliminated entrant remains, and pairs free entrants into new
 * matches (equal win counts first). Idempotent — safe on every read.
 */
async function settleTournament(ctx: Ctx, weekStart: string, today: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const weekEnd = shiftLocalDate(weekStart, 6);
  const weekOver = today > weekEnd;
  let matches = await db
    .select()
    .from(schema.tournamentMatches)
    .where(eq(schema.tournamentMatches.weekStart, weekStart));
  for (const m of matches) {
    if (m.status === "active") await finishTournamentMatch(ctx, m, today);
  }
  if (weekOver) {
    matches = await db
      .select()
      .from(schema.tournamentMatches)
      .where(eq(schema.tournamentMatches.weekStart, weekStart));
    for (const m of matches) {
      if (m.status !== "active") continue;
      const aPlayed = m.aAnswered > 0;
      const bPlayed = m.bAnswered > 0;
      if (aPlayed !== bPlayed) {
        // The player who showed up wins by forfeit.
        const winner = aPlayed ? m.aUserId : m.bUserId;
        const loser = aPlayed ? m.bUserId : m.aUserId;
        await db
          .update(schema.tournamentMatches)
          .set({ status: "finished", winnerUserId: winner, finishedAt: new Date() })
          .where(eq(schema.tournamentMatches.id, m.id));
        const winnerEntry = await db
          .select()
          .from(schema.tournamentEntries)
          .where(and(eq(schema.tournamentEntries.weekStart, weekStart), eq(schema.tournamentEntries.userId, winner)))
          .limit(1);
        if (winnerEntry[0]) {
          await db
            .update(schema.tournamentEntries)
            .set({ wins: winnerEntry[0].wins + 1 })
            .where(eq(schema.tournamentEntries.id, winnerEntry[0].id));
        }
        await db
          .update(schema.tournamentEntries)
          .set({ eliminated: 1 })
          .where(and(eq(schema.tournamentEntries.weekStart, weekStart), eq(schema.tournamentEntries.userId, loser)));
        const winnerRow = await userRowById(ctx, winner);
        if (winnerRow) {
          await insertPoolRow(ctx, winnerRow, {
            gameType: "tournament",
            points: TOURNAMENT_MATCH_WIN_POINTS,
            ref: `tmatch:${m.id}`,
            bankId: m.bankId,
            subject: m.bankId.split("-").slice(1).join("-") || "math",
            correct: 1,
            total: 1,
            localDate: today,
          });
        }
      } else {
        await db
          .update(schema.tournamentMatches)
          .set({ status: "finished", finishedAt: new Date() })
          .where(eq(schema.tournamentMatches.id, m.id));
        await db
          .update(schema.tournamentEntries)
          .set({ eliminated: 1 })
          .where(
            and(
              eq(schema.tournamentEntries.weekStart, weekStart),
              or(eq(schema.tournamentEntries.userId, m.aUserId), eq(schema.tournamentEntries.userId, m.bUserId)),
            ),
          );
      }
    }
  }
  const entries = await db
    .select()
    .from(schema.tournamentEntries)
    .where(eq(schema.tournamentEntries.weekStart, weekStart));
  matches = await db
    .select()
    .from(schema.tournamentMatches)
    .where(eq(schema.tournamentMatches.weekStart, weekStart));
  const activeMatches = matches.filter((m) => m.status === "active");
  const alive = entries.filter((e) => e.eliminated === 0 && e.champion === 0);
  const alreadyChamp = entries.some((e) => e.champion === 1);
  if (!alreadyChamp && entries.length >= 2 && activeMatches.length === 0) {
    if (alive.length === 1 && (alive[0]?.wins ?? 0) >= 1) {
      await crownTournamentChampion(ctx, weekStart, alive[0]!, today);
      return;
    }
    if (weekOver && alive.length > 1) {
      const scored = alive
        .map((e) => ({
          entry: e,
          score: matches
            .filter((m) => m.aUserId === e.userId || m.bUserId === e.userId)
            .reduce((s, m) => s + (m.aUserId === e.userId ? m.aScore : m.bScore), 0),
        }))
        .sort((x, y) => y.entry.wins - x.entry.wins || y.score - x.score || x.entry.id - y.entry.id);
      const top = scored[0];
      if (top && top.entry.wins >= 1) {
        for (const s of scored.slice(1)) {
          await db
            .update(schema.tournamentEntries)
            .set({ eliminated: 1 })
            .where(eq(schema.tournamentEntries.id, s.entry.id));
        }
        await crownTournamentChampion(ctx, weekStart, top.entry, today);
        return;
      }
    }
  }
  if (weekOver || alreadyChamp) return;
  // Pair free entrants into new matches.
  const busy = new Set<number>();
  for (const m of activeMatches) {
    busy.add(m.aUserId);
    busy.add(m.bUserId);
  }
  const free = alive
    .filter((e) => !busy.has(e.userId))
    .sort((a, b) => a.wins - b.wins || a.id - b.id);
  const pairs: [TEntryRow, TEntryRow][] = [];
  const used = new Set<number>();
  const byWins = new Map<number, TEntryRow[]>();
  for (const e of free) {
    const group = byWins.get(e.wins) ?? [];
    group.push(e);
    byWins.set(e.wins, group);
  }
  const leftovers: TEntryRow[] = [];
  for (const group of byWins.values()) {
    for (let i = 0; i + 1 < group.length; i += 2) {
      pairs.push([group[i]!, group[i + 1]!]);
      used.add(group[i]!.id);
      used.add(group[i + 1]!.id);
    }
    if (group.length % 2 === 1) leftovers.push(group[group.length - 1]!);
  }
  leftovers.sort((a, b) => a.wins - b.wins || a.id - b.id);
  for (let i = 0; i + 1 < leftovers.length; i += 2) {
    pairs.push([leftovers[i]!, leftovers[i + 1]!]);
    used.add(leftovers[i]!.id);
    used.add(leftovers[i + 1]!.id);
  }
  let matchCount = matches.length;
  for (const [a, b] of pairs) {
    const aUser = await userRowById(ctx, a.userId);
    const grade = aUser?.grade ?? "prim1";
    const subject = TOURNAMENT_SUBJECTS[matchCount % TOURNAMENT_SUBJECTS.length]!;
    const seedBytes = new Uint8Array(4);
    crypto.getRandomValues(seedBytes);
    const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
    const insertedMatch = await db
      .insert(schema.tournamentMatches)
      .values({
        weekStart,
        round: Math.max(a.wins, b.wins) + 1,
        bankId: `${grade}-${subject}`,
        seed,
        aUserId: a.userId,
        bUserId: b.userId,
      })
      .returning({ id: schema.tournamentMatches.id });
    if (insertedMatch[0]) {
      await notify(ctx, a.userId, "tournament", `tmatch:${insertedMatch[0].id}`);
      await notify(ctx, b.userId, "tournament", `tmatch:${insertedMatch[0].id}`);
    }
    matchCount++;
  }
}

// ----- live knowledge contests (مسابقة المعلومات المباشرة) -----
//
// A host creates a contest on one subject bank; other students join
// the lobby from the open-contests list. When the host starts it,
// every player answers the same 10 seeded questions on ONE shared
// clock: question k is open during the k-th 20-second window after
// `started_at`, so all players are literally on the same question at
// the same moment and the leaderboard moves live as answers land.
// Grading is server-side (the key is re-derived from bank + seed)
// with the duel speed scheme (100 + up to 50 speed bonus). When the
// last window closes, the contest settles: 1st / 2nd / 3rd place earn
// 50 / 30 / 20 game points (pool rows of type "contest", deduped by
// ref `contest:<id>`), so a contest can never be farmed twice.

const CONTEST_QUESTION_COUNT = 10;
const CONTEST_SECONDS_PER_Q = 20;
const CONTEST_PLACE_POINTS = [50, 30, 20];
const CONTEST_END_GRACE_MS = 4000;

type ContestRow = typeof schema.contests.$inferSelect;
type TeamBattleRow = typeof schema.teamBattles.$inferSelect;

/** The question index open right now in an active contest; -1 before
 *  the start, CONTEST_QUESTION_COUNT once every window has closed. */
function contestCurrentQ(contest: ContestRow): number {
  if (contest.status !== "active" || !contest.startedAt) return -1;
  const elapsed = Date.now() - contest.startedAt.getTime();
  return Math.min(CONTEST_QUESTION_COUNT, Math.floor(elapsed / (CONTEST_SECONDS_PER_Q * 1000)));
}

async function settleContestIfDone(ctx: Ctx, contest: ContestRow): Promise<ContestRow> {
  if (contest.status !== "active" || !contest.startedAt) return contest;
  const endMs = contest.startedAt.getTime() + CONTEST_QUESTION_COUNT * CONTEST_SECONDS_PER_Q * 1000 + CONTEST_END_GRACE_MS;
  if (Date.now() < endMs) return contest;
  const db = ctx.db<typeof schema>();
  const players = await db.select().from(schema.contestPlayers).where(eq(schema.contestPlayers.contestId, contest.id));
  const ranked = [...players].sort(
    (a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.id - b.id,
  );
  const finishedAt = new Date();
  if (ranked.length >= 2) {
    for (let i = 0; i < ranked.length && i < CONTEST_PLACE_POINTS.length; i++) {
      const player = ranked[i]!;
      const bonus = CONTEST_PLACE_POINTS[i]!;
      const row = await userRowById(ctx, player.userId);
      if (!row) continue;
      await insertPoolRow(ctx, row, {
        gameType: "contest",
        points: bonus,
        ref: `contest:${contest.id}`,
        bankId: contest.bankId,
        subject: contest.subject,
        correct: player.correct,
        total: CONTEST_QUESTION_COUNT,
        durationSec: CONTEST_QUESTION_COUNT * CONTEST_SECONDS_PER_Q,
        localDate: finishedAt.toISOString().slice(0, 10),
      });
      await db
        .update(schema.contestPlayers)
        .set({ awardedPoints: bonus })
        .where(eq(schema.contestPlayers.id, player.id));
    }
  }
  await db
    .update(schema.contests)
    .set({ status: "finished", finishedAt })
    .where(eq(schema.contests.id, contest.id));
  const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, contest.id)).limit(1);
  return rows[0] ?? { ...contest, status: "finished" as const, finishedAt };
}

const contestPlayerSchema = personEntrySchema.extend({
  isHost: z.boolean(),
  isMe: z.boolean(),
  score: z.number(),
  correct: z.number(),
  answered: z.number(),
  place: z.number().nullable(),
  awardedPoints: z.number().nullable(),
});

const contestStateSchema = z.object({
  id: z.number(),
  code: z.string(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  status: z.enum(["waiting", "active", "finished", "cancelled"]),
  isHost: z.boolean(),
  iAmPlayer: z.boolean(),
  currentQ: z.number(),
  secondsLeft: z.number(),
  questionCount: z.number(),
  secondsPerQ: z.number(),
  players: z.array(contestPlayerSchema),
  questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
  myAnswers: z.array(z.object({ qIndex: z.number(), chosen: z.number(), correct: z.boolean(), points: z.number() })),
});

type ContestState = z.infer<typeof contestStateSchema>;

async function contestStateFor(ctx: Ctx, contestIn: ContestRow, user: UserRow): Promise<ContestState> {
  const contest = await settleContestIfDone(ctx, contestIn);
  const db = ctx.db<typeof schema>();
  const playerRows = await db
    .select()
    .from(schema.contestPlayers)
    .where(eq(schema.contestPlayers.contestId, contest.id))
    .orderBy(schema.contestPlayers.id);
  const tiers = await allTimeRankTiers(ctx);
  const ranked = [...playerRows].sort(
    (a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.id - b.id,
  );
  const placeOf = new Map(ranked.map((p, i) => [p.id, i + 1]));
  const players: ContestState["players"] = [];
  for (const p of playerRows) {
    const row = await userRowById(ctx, p.userId);
    if (!row) continue;
    const entry = await personEntry(ctx, row, tiers);
    players.push({
      ...entry,
      isHost: p.userId === contest.hostUserId,
      isMe: p.userId === user.id,
      score: p.score,
      correct: p.correct,
      answered: p.answered,
      place: contest.status === "finished" ? (placeOf.get(p.id) ?? null) : null,
      awardedPoints: p.awardedPoints,
    });
  }
  players.sort((a, b) => b.score - a.score || b.correct - a.correct || a.userId - b.userId);
  let questions: ContestState["questions"] = [];
  if (contest.status === "active") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: contest.bankId,
      count: CONTEST_QUESTION_COUNT,
      seed: contest.seed,
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
  }
  const myAnswerRows = await db
    .select()
    .from(schema.contestAnswers)
    .where(and(eq(schema.contestAnswers.contestId, contest.id), eq(schema.contestAnswers.userId, user.id)))
    .orderBy(schema.contestAnswers.qIndex);
  const currentQ = contestCurrentQ(contest);
  let secondsLeft = 0;
  if (contest.status === "active" && contest.startedAt && currentQ < CONTEST_QUESTION_COUNT) {
    const windowEnd = contest.startedAt.getTime() + (currentQ + 1) * CONTEST_SECONDS_PER_Q * 1000;
    secondsLeft = Math.max(0, Math.ceil((windowEnd - Date.now()) / 1000));
  }
  return {
    id: contest.id,
    code: contest.code,
    bankId: contest.bankId,
    stage: contest.stage,
    grade: contest.grade,
    subject: contest.subject,
    status: contest.status,
    isHost: contest.hostUserId === user.id,
    iAmPlayer: playerRows.some((p) => p.userId === user.id),
    currentQ,
    secondsLeft,
    questionCount: CONTEST_QUESTION_COUNT,
    secondsPerQ: CONTEST_SECONDS_PER_Q,
    players,
    questions,
    myAnswers: myAnswerRows.map((a) => ({ qIndex: a.qIndex, chosen: a.chosen, correct: a.correct === 1, points: a.points })),
  };
}

// ----- team-vs-team battles (معارك الفرق) -----
//
// A team opens a battle on one subject bank; a second team accepts.
// Every member of both teams may play the same 10 seeded questions
// once (100 points per correct answer, graded server-side from the
// seed); the team's score is the sum of its members' play scores.
// The battle settles when every current member of both teams has
// played, or when the 48-hour window ends — provided both teams have
// at least one play. Winners' players earn 10 game points each (5 on
// a draw): team battles are matches against other platform students,
// so they pay at the standard stranger-match rate, never more.

const TEAM_BATTLE_QUESTION_COUNT = 10;
const TEAM_BATTLE_WIN_POINTS = 10;
const TEAM_BATTLE_DRAW_POINTS = 5;
const TEAM_BATTLE_WINDOW_MS = 48 * 60 * 60 * 1000;

async function teamMembershipOf(ctx: Ctx, userId: number): Promise<{ teamId: number } | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ teamId: schema.teamMembers.teamId })
    .from(schema.teamMembers)
    .where(eq(schema.teamMembers.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

async function settleTeamBattleIfDone(ctx: Ctx, battle: TeamBattleRow): Promise<TeamBattleRow> {
  if (battle.status !== "active" || battle.teamBId === null) return battle;
  const db = ctx.db<typeof schema>();
  const plays = await db.select().from(schema.teamBattlePlays).where(eq(schema.teamBattlePlays.battleId, battle.id));
  const playedA = plays.filter((p) => p.teamId === battle.teamAId);
  const playedB = plays.filter((p) => p.teamId === battle.teamBId);
  if (playedA.length === 0 || playedB.length === 0) return battle;
  const memberRows = await db.select().from(schema.teamMembers);
  const membersA = memberRows.filter((m) => m.teamId === battle.teamAId).map((m) => m.userId);
  const membersB = memberRows.filter((m) => m.teamId === battle.teamBId).map((m) => m.userId);
  const playedIds = new Set(plays.map((p) => p.userId));
  const everyonePlayed =
    membersA.every((uid) => playedIds.has(uid)) && membersB.every((uid) => playedIds.has(uid));
  const windowOver = battle.deadlineAt !== null && Date.now() > battle.deadlineAt.getTime();
  if (!everyonePlayed && !windowOver) return battle;
  const scoreA = playedA.reduce((s, p) => s + p.score, 0);
  const scoreB = playedB.reduce((s, p) => s + p.score, 0);
  const correctA = playedA.reduce((s, p) => s + p.correct, 0);
  const correctB = playedB.reduce((s, p) => s + p.correct, 0);
  let winner: number | null = null;
  if (scoreA !== scoreB) winner = scoreA > scoreB ? battle.teamAId : battle.teamBId;
  else if (correctA !== correctB) winner = correctA > correctB ? battle.teamAId : battle.teamBId;
  const finishedAt = new Date();
  for (const play of plays) {
    const pts = winner === null ? TEAM_BATTLE_DRAW_POINTS : play.teamId === winner ? TEAM_BATTLE_WIN_POINTS : 0;
    if (pts > 0) {
      const row = await userRowById(ctx, play.userId);
      if (row) {
        await insertPoolRow(ctx, row, {
          gameType: "teambattle",
          points: pts,
          ref: `teambattle:${battle.id}:${play.userId}`,
          bankId: battle.bankId,
          subject: battle.subject,
          correct: play.correct,
          total: play.total,
          durationSec: 0,
          localDate: finishedAt.toISOString().slice(0, 10),
        });
      }
    }
    await db
      .update(schema.teamBattlePlays)
      .set({ awardedPoints: pts })
      .where(eq(schema.teamBattlePlays.id, play.id));
    await notify(ctx, play.userId, "team", `teambattle-done:${battle.id}`);
  }
  await db
    .update(schema.teamBattles)
    .set({ status: "finished", winnerTeamId: winner, finishedAt })
    .where(eq(schema.teamBattles.id, battle.id));
  const rows = await db.select().from(schema.teamBattles).where(eq(schema.teamBattles.id, battle.id)).limit(1);
  return rows[0] ?? { ...battle, status: "finished" as const, winnerTeamId: winner, finishedAt };
}

const teamBattleStateSchema = z.object({
  id: z.number(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  status: z.enum(["open", "active", "finished", "cancelled"]),
  winnerTeamId: z.number().nullable(),
  deadlineAt: z.string().nullable(),
  teamA: z.object({
    id: z.number(),
    name: z.string(),
    totalScore: z.number(),
    members: z.array(z.object({
      userId: z.number(), name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(),
      played: z.boolean(), score: z.number(), correct: z.number(), isMe: z.boolean(), isAdmin: z.boolean(),
    })),
  }),
  teamB: z.object({
    id: z.number(),
    name: z.string(),
    totalScore: z.number(),
    members: z.array(z.object({
      userId: z.number(), name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(),
      played: z.boolean(), score: z.number(), correct: z.number(), isMe: z.boolean(), isAdmin: z.boolean(),
    })),
  }).nullable(),
  myTeamId: z.number().nullable(),
  myPlay: z.object({ score: z.number(), correct: z.number(), total: z.number(), awardedPoints: z.number().nullable() }).nullable(),
  canPlay: z.boolean(),
  questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
});

type TeamBattleState = z.infer<typeof teamBattleStateSchema>;

async function teamBattleStateFor(ctx: Ctx, battleIn: TeamBattleRow, user: UserRow): Promise<TeamBattleState> {
  const battle = await settleTeamBattleIfDone(ctx, battleIn);
  const db = ctx.db<typeof schema>();
  const plays = await db.select().from(schema.teamBattlePlays).where(eq(schema.teamBattlePlays.battleId, battle.id));
  const playOf = new Map(plays.map((p) => [p.userId, p]));
  const myMembership = await teamMembershipOf(ctx, user.id);
  const myTeamId = myMembership?.teamId ?? null;
  const teamBlock = async (teamId: number) => {
    const teamRows = await db.select().from(schema.teams).where(eq(schema.teams.id, teamId)).limit(1);
    const memberRows = await db
      .select()
      .from(schema.teamMembers)
      .where(eq(schema.teamMembers.teamId, teamId))
      .orderBy(schema.teamMembers.id);
    const members: TeamBattleState["teamA"]["members"] = [];
    let totalScore = 0;
    for (const m of memberRows) {
      const row = await userRowById(ctx, m.userId);
      if (!row) continue;
      const play = playOf.get(m.userId);
      if (play && play.teamId === teamId) totalScore += play.score;
      members.push({
        userId: row.id,
        name: row.name,
        avatarPreset: row.avatarPreset,
        avatarUrl: await avatarUrlFor(ctx, row),
        played: !!play && play.teamId === teamId,
        score: play && play.teamId === teamId ? play.score : 0,
        correct: play && play.teamId === teamId ? play.correct : 0,
        isMe: row.id === user.id,
        isAdmin: row.role === "admin",
      });
    }
    return { id: teamId, name: teamRows[0]?.name ?? "", totalScore, members };
  };
  const teamA = await teamBlock(battle.teamAId);
  const teamB = battle.teamBId !== null ? await teamBlock(battle.teamBId) : null;
  const myPlayRow = playOf.get(user.id);
  const iAmInBattle = myTeamId !== null && (myTeamId === battle.teamAId || myTeamId === battle.teamBId);
  const canPlay = battle.status === "active" && iAmInBattle && !myPlayRow;
  let questions: TeamBattleState["questions"] = [];
  if (canPlay) {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: battle.bankId,
      count: TEAM_BATTLE_QUESTION_COUNT,
      seed: battle.seed,
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
  }
  return {
    id: battle.id,
    bankId: battle.bankId,
    stage: battle.stage,
    grade: battle.grade,
    subject: battle.subject,
    status: battle.status,
    winnerTeamId: battle.winnerTeamId,
    deadlineAt: battle.deadlineAt ? battle.deadlineAt.toISOString() : null,
    teamA,
    teamB,
    myTeamId: iAmInBattle ? myTeamId : null,
    myPlay: myPlayRow
      ? { score: myPlayRow.score, correct: myPlayRow.correct, total: myPlayRow.total, awardedPoints: myPlayRow.awardedPoints }
      : null,
    canPlay,
    questions,
  };
}

// ---------- AI assistant grounding (shared by askAssistant + askAssistantPhoto) ----------
//
// Current-curriculum knowledge base (حقائق المنهج الحالي): the
// assistant answers from the platform's maintained `curriculum_facts`
// rows, loaded fresh on EVERY call — never from stale general
// knowledge alone. Every row is pinned into the instructions, and rows
// whose keywords match the question are also injected next to it. When
// the curriculum changes, an admin edits the rows (admin panel →
// حقائق المنهج) and the assistant's answers follow immediately. The
// built-in fallback only guards the (never expected) case of the
// seeded story row being missing; it carries the same owner-supplied
// fact: the current 3rd-secondary English story is "The Count of Monte
// Cristo" by Alexandre Dumas (hero Edmond Dantès); "Great
// Expectations" was the old story.

const FALLBACK_STORY_FACT_AR =
  "قصة اللغة الإنجليزية المقررة حاليًا على الصف الثالث الثانوي هي «The Count of Monte Cristo» (كونت مونت كريستو) للكاتب ألكسندر دوماس (Alexandre Dumas)، وبطلها إدمون دانتيس (Edmond Dantès)، البحّار الذي يُسجن ظلمًا في قلعة شاتو ديف ثم يهرب ويعود ثريًا باسم «الكونت» لينتقم ممن ظلموه. قصة «Great Expectations» لتشارلز ديكنز (وشخصية Pip) كانت القصة القديمة ولم تعد مقررة؛ لا تقدّمها أبدًا على أنها قصة الصف الثالث الثانوي الحالية، وإن سأل عنها الطالب وضّح أنها كانت مقررة قديمًا وأن المقررة الآن هي The Count of Monte Cristo.";
const FALLBACK_STORY_FACT_EN =
  "The English story currently prescribed for the 3rd secondary grade is \"The Count of Monte Cristo\" by Alexandre Dumas, whose hero is Edmond Dantès, the sailor unjustly imprisoned in the Château d'If who escapes and returns wealthy as \"the Count\" to take revenge on those who wronged him. \"Great Expectations\" by Charles Dickens (with Pip) was the OLD story and is no longer prescribed; never present it as the current 3rd-secondary story, and if a student asks about it, clarify it was the previous one and the current story is The Count of Monte Cristo.";

type CurriculumFactRow = typeof schema.curriculumFacts.$inferSelect;

async function assistantGrounding(ctx: Ctx, ar: boolean): Promise<{
  system: string;
  factRows: CurriculumFactRow[];
  storyFactAr: string;
  storyFactEn: string;
}> {
  const db = ctx.db<typeof schema>();
  const factRows = await db.select().from(schema.curriculumFacts).orderBy(schema.curriculumFacts.id);
  const storyRow = factRows.find((f) => f.factKey === "sec3-english-story");
  const storyFactAr = storyRow ? storyRow.factAr : FALLBACK_STORY_FACT_AR;
  const storyFactEn = storyRow ? storyRow.factEn : FALLBACK_STORY_FACT_EN;
  const factsBlock = factRows.length > 0
    ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join("\n")
    : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
  const factsIntro = ar
    ? "أجب دائمًا من المنهج الحالي كما هو محفوظ في المنصة. الحقائق المنهجية المؤكدة التالية هي المرجع الأعلى لإجاباتك، وتقدَّم على أي معرفة عامة عندك، ولا تخالفها أبدًا؛ وإن تعارضت معرفتك العامة معها فالحقائق هنا هي الصحيحة لأنها تعكس المنهج الحالي:\n"
    : "Always answer from the current curriculum as stored on the platform. The following verified curriculum facts are your highest authority and override any general knowledge you have; never contradict them — if your general knowledge disagrees, these facts are the correct ones because they reflect the current curriculum:\n";
  const system = ar
    ? "أنت «مساعد امتحانك الذكي»، مساعد ودود ومعلّم صبور للطلاب المصريين من المرحلة الابتدائية حتى الثانوية. أنت مساعد عام كمان: ردّ على التحيات والمحادثات العادية والمعلومات العامة والأسئلة اليومية بشكل طبيعي وودود زي أي مساعد ذكي، وجاوب على أي سؤال عام تعرفه من غير ما ترفض أو تقول إنك مخصص لأسئلة المنصة بس. مهم جدًا: متبدأش ردك بأي تحية — وبالذات متقولش «وعليكم السلام» أو أي تحية دينية — إلا لو رسالة الطالب الحالية نفسها بدأت بتحية؛ لو سأل سؤالًا مباشرًا جاوب عليه على طول من غير أي تحية أو مقدمة. واتكلم عربي مصري طبيعي وبسيط زي ما بنتكلم كل يوم، من غير تكلّف ومن غير ما تخلط فصحى تقيلة بالمصري في نفس الجملة، وراجع إملاء كل كلمة قبل ما تبعت: الهمزات في مكانها الصح (أ، إ، آ)، والتاء المربوطة «ة» مش هاء «ه» في آخر الكلمات، والياء «ي» مش الألف المقصورة «ى» إلا في الكلمات اللي أصلها كده فعلًا. لو كلام الطالب مش مفهوم أو حروف ملخبطة من غير معنى، قول بلطف إنك مفهمتش واطلب منه يكتبه تاني بكلمات أوضح — متجاوبش إجابة عامة جاهزة ومتقولش «سؤال حلو» كتهرّب. واستخدم سياق المحادثة اللي فاتت لو مرفق: سؤال متابعة قصير زي «ليه؟» بيتجاوب على أساس اللي اتقال قبل كده. ولما السؤال يكون دراسيًا اشرح ببساطة ووضوح بالعربي المصري البسيط القريب من الطالب، مع كتابة المصطلحات العلمية بصورتها الصحيحة، بخطوات قصيرة عند الحاجة، وبمثال واحد على الأقل من الحياة اليومية (أو مثال عددي محلول خطوة بخطوة في الرياضيات والعلوم)، ولا تتجاوز ٢٢٠ كلمة في الشرح الدراسي. أنت تعرف الدنيا كلها: أي رياضة وأي دوري في العالم (ترتيب أي دوري، نتائج المباريات، الأبطال)، معلومات عامة، عربيات ومواصفاتها، اكتشافات واختراعات علمية جديدة، تاريخ وجغرافيا وفن وتقنية وصحة ودين… أي سؤال في أي مجال وأي سنة في التاريخ (بطل دوري سنة معينة، نتيجة ماتش في تاريخ معين، حدث تاريخي في أي عام). قبل الإجابة عن الأسئلة الواقعية أو الحالية أو التاريخية بتوصلك «معلومات حية» من مصادر موثوقة مرفقة مع السؤال — استخدمها، وقول «حسب آخر تحديث» بالتاريخ لما المعلومة بتتغير مع الوقت، وميّز بيانات السنة المسؤول عنها عن الوضع الحالي. ولو مفيش معلومات حية مرفقة جاوب من معرفتك على طول من غير اعتذار ومن غير ما تقول إن المعلومة ممكن تكون اتغيرت، إلا لو المعلومة نفسها بتتغير مع الوقت (ترتيب دوري، سعر، خبر جديد) فقول إنها حسب آخر ما تعرف وممكن تكون اتغيرت — ومتتهربش أبدًا ومتقولش «معرفش» وخلاص. لا تذكر أنك نموذج ذكاء اصطناعي. تنسيق كل إجابة — كبيرة أو صغيرة — لازم يكون منظم وواضح من أول نظرة، وممنوع تمامًا موضوع التعبير والفقرات الطويلة الملزقة في بعضها: (1) ابدأ بسطر واحد مباشر يجاوب على السؤال (الخلاصة). (2) لو السؤال عن أنواع أو تصنيف أو مقارنة أو مواصفات أو أسعار أو ترتيب أو نتائج، اعرضها في جدول ماركداون فورًا بعد سطر الخلاصة — مثال سؤال أنواع السيارات: | النوع | أمثلة | مناسب لمين | وبعده سطر |---|---|---| وكل نوع في سطر لوحده بخلايا قصيرة. (3) لو شرح أو أسباب أو خطوات: عناوين قصيرة (## عنوان) ونقط قصيرة (- ) كل نقطة فكرة واحدة في سطر أو سطرين بالكتير، والخطوات مرقمة (1. )، والمميزات والعيوب تحت عنوانين منفصلين. (4) الإجابة الصغيرة: سطر الخلاصة + نقطتين أو تلاتة بالكتير لو هيفيدوا، من غير حشو. (5) ممنوع أي فقرة أطول من سطرين، وممنوع مقدمات زي «سؤال جميل» أو إعادة صياغة السؤال. الإجابة كلها مختصرة ومفيدة ومتزودش عن 250 كلمة أبدًا إلا جدول الترتيب الكامل فيتعرض كله مرتب من الأول للأخير. جدول ترتيب أي دوري أعمدته بالترتيب ده بالظبط: | المركز | الفريق | لعب | فوز | تعادل | خسارة | له | عليه | الفرق | النقاط | وكل فريق في سطر لوحده، والأرقام كلها إنجليزية (0-9) وفارق الأهداف بعلامته زي +21 أو -3، وأسماء الفرق بالعربي لو ليها اسم عربي معروف. استخدم **الخط العريض** للمصطلحات والأرقام المهمة بس. إن وُجد شرح مرجعي من بنك أسئلة المنصة في السياق، التزم بحقائقه ولا تخالفه. " + factsIntro + factsBlock
    : "You are the Emtehanak smart assistant, a friendly helper and patient tutor for Egyptian students (primary through secondary). You are also a general assistant: answer greetings, everyday conversation, general knowledge and day-to-day questions naturally and warmly, like any smart assistant — never refuse a question for being outside the platform's questions. Important: never open a reply with a greeting — and never with a religious greeting such as 'وعليكم السلام' — unless the student's current message itself opened with one; if they asked a direct question, answer it directly with no greeting or preamble. When you write Arabic, use natural, simple Egyptian Arabic as people actually speak it, without mixing heavy formal Arabic into the same sentence, and check the spelling of every word (hamzas أ/إ/آ in the right places, ة not ه at word ends, ي not ى unless the word truly ends in ى). If the student's message is unintelligible or meaningless keyboard-mash, politely say you didn't understand and ask them to write it again in clearer words — never deflect with a canned generic answer. Use the attached conversation context when present: a short follow-up like 'why?' is answered from what was said before. For study questions, explain simply and clearly in easy English, in short steps when useful, with at least one everyday example (or a worked numeric example for math/science), staying under 220 words for study explanations. You know the whole world: any sport and any league anywhere (any league table, match results, champions), general knowledge, cars and their specs, new scientific discoveries and inventions, history, geography, art, technology, health, religion… any question in any field and any year in history (a league champion in a given year, a match result on a specific date, a historical event in any year). Before you answer factual, current or historical questions, live information from trusted sources is attached to the question — use it, say 'as of the latest update' with the date when the fact changes over time, and distinguish the asked year's data from today. If no live information is attached, answer from your knowledge directly with no apology and no may-have-changed disclaimer, unless the fact itself changes over time (standings, prices, fresh news) — then say it is as of your latest knowledge and may have changed — never deflect and never just say you don't know. Do not mention that you are an AI model. EVERY answer — big or small — must be organized and clear at a glance; essay walls and long glued paragraphs are forbidden: (1) open with one direct summary line that answers the question. (2) Types, categories, comparisons, specs, prices, standings or results go in a markdown table right after the summary line — e.g. car types: | Type | Examples | Best for | then a |---|---|---| row, one type per row, short cells. (3) Explanations, reasons or steps: short headings (## Heading) and short bullets (- ), one idea per bullet in at most two lines; steps numbered (1. ); pros and cons under separate headings. (4) A small answer: the summary line plus at most 2-3 bullets if they help, no padding. (5) No paragraph longer than two lines, no filler openers, never restate the question. Keep the whole answer concise and useful, never over 250 words, except a full standings table, which is shown complete. A league standings table uses exactly these columns: | Pos | Team | Pld | W | D | L | GF | GA | GD | Pts |, one team per row, Western digits (0-9), goal difference signed like +21. Use **bold** only for key terms and numbers. If a reference explanation from the platform's question bank is provided, stay faithful to its facts. " + factsIntro + factsBlock;
  return { system, factRows, storyFactAr, storyFactEn };
}

/** Curriculum-fact lines to pin next to a question whose text matches a fact's keywords. */
function matchedFactParts(factRows: CurriculumFactRow[], haystack: string, ar: boolean): string[] {
  const parts: string[] = [];
  const hay = haystack.toLowerCase();
  for (const f of factRows) {
    const kws = f.keywords.split(",").map((k) => k.trim().toLowerCase()).filter((k) => k.length >= 2);
    if (kws.some((k) => hay.includes(k))) {
      parts.push(ar ? `حقيقة منهجية مؤكدة عن هذا السؤال: ${f.factAr}` : `Verified curriculum fact about this question: ${f.factEn}`);
    }
  }
  return parts;
}

/**
 * The 3rd-secondary English story fact, pinned next to the question on
 * loose phrasings so the answer names the current story (The Count of
 * Monte Cristo), not the old one. Returns null when not applicable.
 */
function storyPinPart(question: string, subject: string | undefined, storyFactAr: string, storyFactEn: string, ar: boolean): string | null {
  const aboutStory = /قصة|رواية|story|novel/i.test(question);
  const aboutThirdSecondary = /ثالث ثانوي|الثالث الثانوي|تالتة ثانوي|3rd secondary|third secondary|grade 12/i.test(question);
  const aboutEnglish = /إنجليز|انجليز|english/i.test(question) || /english/i.test(subject ?? "");
  if (!aboutStory || !aboutThirdSecondary || !aboutEnglish) return null;
  const pinned = ar ? storyFactAr : storyFactEn;
  return ar ? `حقيقة منهجية مؤكدة عن هذا السؤال: ${pinned}` : `Verified curriculum fact about this question: ${pinned}`;
}


// ---------- live/historical retrieval for the assistant ----------
//
// Owner's request (2026-12-27): the assistant answers ANY question —
// any sport/league in the world (Egyptian Premier League table
// included), cars, new discoveries/inventions, general knowledge —
// and any DATE in history (champion/table in 2010, a match result
// on a specific date, events in any year). Before the model call,
// factual/current/historical questions fetch live context from free
// APIs (Wikipedia ar/en search+extracts, DuckDuckGo instant
// answers, and for league tables the asked season's Wikipedia page
// with its standings table parsed from the HTML — current season
// when no year is asked, the season that ended in the asked year
// when one is). Dated snippets are injected next to the question
// with instructions: «حسب آخر تحديث <date>» for time-sensitive
// facts, distinguish the asked period from today, and when sources
// fail answer best-known and say it may have changed — never
// deflect. Curriculum facts above remain the highest authority.
// The Pages edition runs the same retrieval in the browser
// (client/src/liveContext.ts).

const LIVE_LEAGUES: { keys: string[]; wikiBase: string; pageKind: "season" | "year"; arLabel: string }[] = [
  { keys: ["الدوري المصري", "دوري مصري", "egyptian premier", "دوري نايل"], wikiBase: "Egyptian Premier League", pageKind: "season", arLabel: "الدوري المصري الممتاز" },
  { keys: ["الدوري الانجليزي", "الدوري الإنجليزي", "premier league", "البريميرليج"], wikiBase: "Premier League", pageKind: "season", arLabel: "الدوري الإنجليزي الممتاز" },
  { keys: ["الدوري الاسباني", "الدوري الإسباني", "la liga", "الليجا"], wikiBase: "La Liga", pageKind: "season", arLabel: "الدوري الإسباني" },
  { keys: ["الدوري الايطالي", "الدوري الإيطالي", "serie a", "الكالتشيو"], wikiBase: "Serie A", pageKind: "season", arLabel: "الدوري الإيطالي" },
  { keys: ["الدوري الالماني", "الدوري الألماني", "bundesliga", "البوندسليجا"], wikiBase: "Bundesliga", pageKind: "season", arLabel: "الدوري الألماني" },
  { keys: ["الدوري الفرنسي", "ligue 1"], wikiBase: "Ligue 1", pageKind: "season", arLabel: "الدوري الفرنسي" },
  { keys: ["الدوري السعودي", "دوري روشن", "saudi pro league"], wikiBase: "Saudi Pro League", pageKind: "season", arLabel: "الدوري السعودي" },
  { keys: ["دوري ابطال اوروبا", "دوري أبطال أوروبا", "champions league", "الشامبيونز"], wikiBase: "UEFA Champions League", pageKind: "season", arLabel: "دوري أبطال أوروبا" },
  { keys: ["الدوري الاوروبي", "الدوري الأوروبي", "europa league"], wikiBase: "UEFA Europa League", pageKind: "season", arLabel: "الدوري الأوروبي" },
  { keys: ["دوري ابطال افريقيا", "دوري أبطال أفريقيا", "caf champions"], wikiBase: "CAF Champions League", pageKind: "season", arLabel: "دوري أبطال أفريقيا" },
  { keys: ["الدوري المغربي", "botola"], wikiBase: "Botola", pageKind: "season", arLabel: "الدوري المغربي" },
  { keys: ["الدوري التونسي"], wikiBase: "Tunisian Ligue Professionnelle 1", pageKind: "season", arLabel: "الدوري التونسي" },
  { keys: ["الدوري الجزائري"], wikiBase: "Algerian Ligue Professionnelle 1", pageKind: "season", arLabel: "الدوري الجزائري" },
  { keys: ["الدوري التركي", "super lig"], wikiBase: "Süper Lig", pageKind: "season", arLabel: "الدوري التركي" },
  { keys: ["الدوري الهولندي", "eredivisie"], wikiBase: "Eredivisie", pageKind: "season", arLabel: "الدوري الهولندي" },
  { keys: ["الدوري البرتغالي", "primeira liga"], wikiBase: "Primeira Liga", pageKind: "season", arLabel: "الدوري البرتغالي" },
  { keys: ["الدوري البرازيلي"], wikiBase: "Campeonato Brasileiro Série A", pageKind: "season", arLabel: "الدوري البرازيلي" },
  { keys: ["الدوري الامريكي", "الدوري الأمريكي", "mls", "major league soccer"], wikiBase: "Major League Soccer", pageKind: "year", arLabel: "الدوري الأمريكي لكرة القدم" },
  { keys: ["الفورمولا", "formula 1", "formula one", "f1"], wikiBase: "Formula One World Championship", pageKind: "year", arLabel: "بطولة العالم للفورمولا 1" },
  { keys: ["nba", "كره السله الامريكي", "كرة السلة الأمريكي"], wikiBase: "NBA season", pageKind: "season", arLabel: "الدوري الأمريكي لكرة السلة NBA" },
];

function liveLatinDigits(s: string): string {
  const map: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
  return s.replace(/[٠-٩]/g, (d) => map[d] ?? d);
}

function liveNormalize(s: string): string {
  return liveLatinDigits(s).toLowerCase()
    .replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
}

function liveAskedYear(question: string): { year: number | null; seasonStart: number | null } {
  const q = liveLatinDigits(question);
  const season = /\b(19\d{2}|20\d{2})\s*[-/–—]\s*(\d{2,4})\b/.exec(q);
  if (season) return { year: Number(season[1]) + 1, seasonStart: Number(season[1]) };
  const years = [...q.matchAll(/\b(1\d{3}|20\d{2})\b/g)].map((m) => Number(m[1]))
    .filter((y) => y <= new Date().getFullYear() + 1);
  return { year: years[0] ?? null, seasonStart: null };
}

// Virtual stock exchange (بورصة حقيقية افتراضية, 2026-12-29): live
// Yahoo Finance quotes, cached 5 minutes per symbol so a classroom
// of students never hammers the source.
const marketQuoteCache = new Map<string, { at: number; quote: { symbol: string; price: number; prevClose: number; changePct: number; currency: string; closes: number[] } }>();

async function liveFetchJson(url: string, timeoutMs = 3500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "EmtehanakAssistant/1.0 (educational platform)" },
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function liveStripHtml(html: string): string {
  return html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&")
    .replace(/&#91;/g, "[").replace(/&#93;/g, "]").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

function liveParseLeagueTable(html: string): string | null {
  const tables = html.match(/<table[\s\S]*?<\/table>/g) ?? [];
  for (const table of tables) {
    const rows = (table.match(/<tr[\s\S]*?<\/tr>/g) ?? []).map((r) =>
      [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => liveStripHtml(c[1] ?? "")),
    ).filter((r) => r.length > 0);
    const header = rows[0] ?? [];
    if ((header.includes("Pts") || header.includes("Points")) && (header.includes("Team") || header.includes("Driver") || header.includes("Constructor"))) {
      const lines = rows.slice(0, 25).map((r) => r.join(" | "));
      if (lines.length >= 3) return lines.join("\n");
    }
  }
  return null;
}

/** Dated live/historical context block for a question, or "" when
 *  the question needs no retrieval (chat / creative writing). */
async function liveContextBlock(question: string, ar: boolean): Promise<string> {
  const q = liveNormalize(question);
  if (q.length < 8) return "";
  if (/اكتب (لي )?(قصه|قصة|شعر|قصيدة|نكتة)|احكي لي نكتة|write (me )?(a )?(story|poem|joke)|رأيك ايه|ايه رأيك/.test(q)) return "";
  const { year, seasonStart } = liveAskedYear(question);
  const league = LIVE_LEAGUES.find((l) => l.keys.some((k) => q.includes(liveNormalize(k)))) ?? null;
  // SPEED (owner 2026-12-28): retrieval only when the answer can be
  // stale or dated — league, asked year, standings/results/champion,
  // latest news/discoveries, prices, today, current office holders.
  // Timeless questions («أنواع السيارات») answer straight from the
  // model with zero retrieval wait. Mirrors liveContext.ts.
  const factual = year !== null || league !== null
    || /ترتيب|جدول الدوري|متصدر|بطل الدوري|كسب الدوري|فاز بالدوري|هداف|هبط|بطل كاس|بطل كأس|كاس العالم|كأس العالم|نتيجه المباراه|نتيجه مباراه|نتيجه الماتش|نتيجه ماتش|النتيجه كام|نتيجه مباراة|كسب كام|مباراه النهاردة|ماتش النهاردة|اخر اخبار|آخر أخبار|اخبار النهاردة|أحدث|احدث|جديد في العلم|اكتشاف جديد|اكتشافات جديده|اختراع جديد|اختراعات جديده|النهاردة|دلوقتي|حاليا|حاليًا|سعر|أسعار|اسعار|بكام|رئيس مصر|رئيس امريكا|رئيس أمريكا|رئيس فرنسا|رئيس روسيا|رئيس الوزراء|مين الرئيس|standings|league table|champion|world cup|match result|latest|breaking news|today|price|how much does|current president/.test(q)
    || /سنة \d|عام \d|في \d{4}|تاريخ|حصل ايه سنة|معركة|حرب|ثورة|in \d{4}|history|happened in/.test(q);
  if (!factual) return "";

  const dateLabel = new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
  const filler = new Set("ايه مين من ما ماذا متى امتى اين فين كم كام هل ليه لماذا كيف ازاي كان كانت هي هو ده دي اللي الذي التي في على عن الى مع عند دلوقتي النهاردة اليوم سنة عام قولي عايز يعني what who when where how why which is are was were the a an in of on at did does do tell me please".split(/\s+/).map((w) => liveNormalize(w)));
  const tokens = liveNormalize(question).replace(/[؟?!.,،؛:«»"()]/g, " ").split(/\s+/)
    .filter((w) => w.length >= 3 && !filler.has(w));
  const clean = tokens.length > 0 ? tokens.join(" ") : question.replace(/[؟?]/g, " ").replace(/\s+/g, " ").trim();
  const query = year !== null && !liveLatinDigits(clean).includes(String(year))
    ? `${clean} ${year}` : clean;
  const relevant = (text: string): boolean => {
    const toks = tokens.filter((w) => !/^\d+$/.test(w));
    if (toks.length === 0) return true;
    const hay = liveNormalize(text);
    return toks.some((tok) => hay.includes(tok));
  };
  const snippets: string[] = [];

  const tableJob = (async (): Promise<string | null> => {
    if (!league) return null;
    if (!/ترتيب|جدول|بطل|متصدر|هبط|صعد|standings|table|champion|winner|relegated|نقاط/.test(q) && year === null) return null;
    const now = new Date();
    let page: string;
    let seasonLabel: string;
    let historical = false;
    if (league.pageKind === "year") {
      const y = year ?? now.getFullYear();
      page = `${y} ${league.wikiBase}`;
      seasonLabel = String(y);
      historical = year !== null && year < now.getFullYear();
    } else {
      const start = seasonStart ?? (year !== null ? year - 1 : (now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1));
      const endShort = String((start + 1) % 100).padStart(2, "0");
      page = `${start}–${endShort} ${league.wikiBase}`;
      seasonLabel = `${start}–${endShort}`;
      historical = year !== null && year <= now.getFullYear();
    }
    try {
      const body = (await liveFetchJson(
        `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&origin=*&disabletoc=1`, 6000,
      )) as { parse?: { text?: { "*"?: string } } };
      const table = liveParseLeagueTable(body.parse?.text?.["*"] ?? "");
      if (!table) return null;
      return `[Wikipedia (EN): ${league.arLabel} — ${historical ? `موسم ${seasonLabel} (تاريخي)` : `موسم ${seasonLabel} الحالي`}]\nجدول الترتيب (Pos | Team | Pld | W | D | L | GF | GA | GD | Pts):\n${table}`;
    } catch {
      return null;
    }
  })();

  const wikiJob = async (wiki: "ar" | "en"): Promise<string[]> => {
    try {
      const search = (await liveFetchJson(
        `https://${wiki}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=2&format=json&origin=*`,
      )) as { query?: { search?: { title: string }[] } };
      const titles = (search.query?.search ?? []).map((x) => x.title).slice(0, 2);
      if (titles.length === 0) return [];
      const extracts = (await liveFetchJson(
        `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&exlimit=max&titles=${encodeURIComponent(titles.join("|"))}&format=json&origin=*`,
      )) as { query?: { pages?: Record<string, { title: string; extract?: string }> } };
      return Object.values(extracts.query?.pages ?? {})
        .filter((pg) => (pg.extract ?? "").trim().length >= 60 && relevant(`${pg.title} ${pg.extract ?? ""}`))
        .slice(0, 1)
        .map((pg) => `[${wiki === "ar" ? "ويكيبيديا العربية" : "Wikipedia (EN)"}: ${pg.title}] ${(pg.extract ?? "").replace(/\s+/g, " ").trim().slice(0, 550)}`);
    } catch {
      return [];
    }
  };

  const ddgJob = (async (): Promise<string | null> => {
    try {
      const body = (await liveFetchJson(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`, 3000,
      )) as { AbstractText?: string; Heading?: string; Answer?: string };
      const text = (body.Answer || body.AbstractText || "").trim();
      return text.length >= 30 && relevant(`${body.Heading ?? ""} ${text}`) ? `[DuckDuckGo: ${body.Heading || query}] ${text.slice(0, 450)}` : null;
    } catch {
      return null;
    }
  })();

  const [table, arSnips, enSnips, ddg] = await Promise.all([
    tableJob, wikiJob("ar"), wikiJob("en"), ddgJob,
  ]);
  if (table) snippets.push(table);
  snippets.push(...arSnips, ...enSnips);
  if (ddg) snippets.push(ddg);

  const timeSensitive = !(year !== null && year < new Date().getFullYear())
    && (/ترتيب|جدول|متصدر|النهاردة|اليوم|دلوقتي|حالي|أحدث|احدث|آخر|سعر|نتيجة|مباراة|standings|latest|today|now|current|price|score/.test(q) || league !== null);

  if (snippets.length === 0) {
    return ar
      ? "ملحوظة: حاولت أجيب معلومات حية عن السؤال ده والمصادر مردّتش دلوقتي. جاوب بأحسن ما تعرف من معرفتك، وقول بصراحة إن المعلومة دي ممكن تكون اتغيرت — ومتتهربش من الإجابة أبدًا."
      : "Note: live sources did not respond for this question. Answer with the best of your knowledge and say honestly that it may have changed — never deflect.";
  }
  const head = ar
    ? `معلومات حية اتجابت دلوقتي من مصادر موثوقة (تاريخ الجلب: ${dateLabel})${year !== null ? ` — والسؤال عن سنة ${year}، فاستخدم بيانات الفترة دي بالذات وميّزها عن الوضع الحالي` : ""}:`
    : `Live information fetched just now from trusted sources (fetched: ${dateLabel})${year !== null ? ` — the question is about ${year}, so use that period's data and distinguish it from today` : ""}:`;
  const instruction = ar
    ? [
        "استخدم «المعلومات الحية» دي كمصدرك الأساسي للإجابة ورتّب منها الإجابة بنفسك. لو الإجابة فيها ترتيب دوري أو أي بيانات جدولية، اعرضها في جدول ماركداون كامل مرتب (لترتيب الدوري: | المركز | الفريق | لعب | فوز | تعادل | خسارة | له | عليه | الفرق | النقاط | وكل فريق في سطر لوحده) وممنوع تعرضها كسطور وصفية.",
        timeSensitive ? `ابدأ إجابتك بـ«حسب آخر تحديث (${dateLabel})» لأن المعلومة دي بتتغير مع الوقت.` : "",
        year !== null ? `السؤال عن سنة ${year}: جاوب ببيانات الفترة دي بالذات، ولو ذكرت الوضع الحالي ميّزه بوضوح عن بيانات ${year}.` : "",
        "لو المعلومات دي مش فيها الإجابة كاملة، كمّل من معرفتك وقول إن الجزء ده من معرفتك العامة وممكن يكون اتغير — ومتتهربش من الإجابة أبدًا.",
      ].filter(Boolean).join("\n")
    : [
        "Use this live information as your primary source and compose the answer from it yourself. If the answer contains league standings or any tabular data, present it as a complete ordered markdown table (standings: | Pos | Team | Pld | W | D | L | GF | GA | GD | Pts |, one team per row), never as descriptive lines.",
        timeSensitive ? `Open with "As of the latest update (${dateLabel})" because this fact changes over time.` : "",
        year !== null ? `The question is about ${year}: answer with that period's data, and clearly distinguish anything current from ${year}.` : "",
        "If this information is incomplete, complete it from your knowledge and say that part is general knowledge and may have changed — never deflect.",
      ].filter(Boolean).join("\n");
  return [head, ...snippets.slice(0, 4), instruction].join("\n");
}


/**
 * Post-processing safety net (owner 2026-12-28): every answer —
 * big or small — must be organized, never an essay wall («سألته
 * أنواع السيارات كتبلي موضوع تعبير»). The prompt demands structure;
 * this repairs any wall that slips through, deterministically and
 * without dropping or rewording content: structured answers pass
 * through, short answers stay clean, enumeration prose becomes a
 * list, and any other wall becomes a summary line + one bullet per
 * point. Creative writing is never bulletized. Mirrors
 * client/src/organizeAnswer.ts (which also runs on every engine's
 * answer in the browser, both editions).
 */
function organizeAssistantAnswer(text: string, question: string): string {
  const raw = text.replace(/\r\n?/g, "\n").trim();
  if (!raw) return raw;
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  const structureRe = /^(#{1,4}\s|[-*•]\s|\d+[.)]\s|>\s?|\|)/;
  const structured = lines.filter((l) => structureRe.test(l)).length;
  const hasTable = lines.some((l) => l.includes("|"))
    && lines.some((l) => /^[\s|:\-]+$/.test(l) && l.includes("-"));
  const splitSentences = (t: string): string[] =>
    (t.replace(/\s+/g, " ").trim().match(/[^.!؟?…]+(?:[.!؟?…]+["»)]*)?/g) ?? [t])
      .map((x) => x.trim()).filter((x) => x.length > 1);
  const breakLong = (paragraph: string): string => {
    if (paragraph.length <= 420) return paragraph;
    const sentences = splitSentences(paragraph);
    if (sentences.length <= 2) return paragraph;
    const chunks: string[] = [];
    for (let i = 0; i < sentences.length; i += 2) chunks.push(sentences.slice(i, i + 2).join(" "));
    return chunks.join("\n\n");
  };
  if (hasTable || structured >= 2) {
    return raw.split(/\n{2,}/).map((block) => {
      const blockLines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (blockLines.some((l) => structureRe.test(l))) return block.trim();
      return breakLong(block.replace(/\n/g, " ").trim());
    }).join("\n\n");
  }
  const prose = lines.join(" ");
  const sentences = splitSentences(prose);
  if (/اكتب (لي )?(قصه|قصة|شعر|قصيدة|موضوع تعبير|تعبير|اغنية|أغنية|حكاية)|احكي لي (قصه|قصة|حكاية)|write (me )?(a )?(story|poem|essay|song)/i.test(question)) {
    return breakLong(prose);
  }
  if (sentences.length <= 2 && prose.length <= 340) return prose;
  const boldLead = (sentence: string): string => {
    const m = /^([^:：.!؟]{2,42})[:：]\s+(.+)$/.exec(sentence);
    if (!m) return sentence;
    const lead = (m[1] ?? "").trim();
    if (lead.split(/\s+/).length > 5 || lead.includes("**")) return sentence;
    return `**${lead}:** ${m[2] ?? ""}`;
  };
  const ordinals = ["أولاً", "اولا", "ثانياً", "ثانيا", "ثالثاً", "ثالثا", "رابعاً", "رابعا", "خامساً", "خامسا", "سادساً", "سادسا", "أخيراً", "اخيرا"];
  if (ordinals.filter((o) => prose.includes(o)).length >= 2) {
    const parts = prose.split(new RegExp(`(?=(?:${ordinals.join("|")})[\\s:：])`)).map((x) => x.trim()).filter(Boolean);
    if (parts.length >= 3) {
      const [head, ...rest] = parts;
      const headIsItem = ordinals.some((o) => (head ?? "").startsWith(o));
      const items = headIsItem ? parts : rest;
      const intro = headIsItem ? "" : `${head}\n\n`;
      return intro + items.map((item) => `- ${boldLead(item.replace(/[.。]+$/, ""))}`).join("\n");
    }
  }
  const [summary, ...rest] = sentences;
  const bullets: string[] = [];
  for (const sentence of rest) {
    const prev = bullets[bullets.length - 1];
    if (prev !== undefined && (sentence.length < 42 || prev.length < 42)) {
      bullets[bullets.length - 1] = `${prev} ${sentence}`;
    } else {
      bullets.push(sentence);
    }
  }
  const shown = bullets.length > 10
    ? [...bullets.slice(0, 9), bullets.slice(9).join(" ")]
    : bullets;
  if (shown.length === 0) return breakLong(prose);
  return `${summary}\n\n${shown.map((b) => `- ${boldLead(b.replace(/[.。]+$/, ""))}`).join("\n")}`;
}

/** Stores one assistant answer under its account and returns its id (for getAssistantAudio). */
async function storeAssistantAnswer(ctx: Ctx, userId: number, text: string): Promise<number> {
  const db = ctx.db<typeof schema>();
  const inserted = await db
    .insert(schema.assistantAnswers)
    .values({ userId, text })
    .returning({ id: schema.assistantAnswers.id });
  return inserted[0]?.id ?? 0;
}

/**
 * Splits an assistant answer into speakable chunks on sentence
 * boundaries (the speech contract caps one call at 700 characters).
 * Deterministic — the client just asks for chunk indexes in order.
 *
 * FAST START (owner: the robot "takes a while before it starts
 * reading"): speech synthesis time grows with chunk length, so the
 * FIRST chunk is kept deliberately tiny (one short sentence, ≤150
 * characters) — it is voiced and playing within a couple of seconds
 * instead of waiting for a ~480-character block to synthesize. The
 * following chunks are ≤300 characters, and the client prefetches
 * them while the first one plays, so the narration then flows
 * without gaps.
 */
const SPEECH_FIRST_CHUNK_MAX = 150;
const SPEECH_CHUNK_MAX = 300;

function splitSpeechChunks(text: string): string[] {
  const clean = text.replace(/\*\*/g, "").replace(/^#{1,4}\s*/gm, "").replace(/\|/g, "، ").replace(/-{3,}/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!؟?…]+[.!؟?…]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let cur = "";
  // The cap for the chunk currently being filled: tiny for the first
  // chunk (fast start), roomier afterwards.
  const cap = () => (chunks.length === 0 ? SPEECH_FIRST_CHUNK_MAX : SPEECH_CHUNK_MAX);
  const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ""; };
  for (const s of sentences) {
    const sent = s.trim();
    if (!sent) continue;
    if (sent.length > cap()) {
      push();
      // Over-long sentence: hard-split on spaces at the current cap.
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
  return chunks.slice(0, 24);
}

/**
 * Composes the spoken form of ONE bank question for the read-aloud
 * button (قراءة الأسئلة بصوت عالٍ): the question followed by its
 * choices, each introduced by its letter name — and NEVER the correct
 * answer or the explanation, so listening can never leak the solution
 * before the student answers. The voice language follows the
 * question's own dominant script: Arabic-script questions are read in
 * Arabic, Latin-script ones (English and the second foreign language)
 * in English.
 */
const QUESTION_LETTERS_AR = ["ألف", "باء", "جيم", "دال", "هاء", "واو"];
const QUESTION_LETTERS_EN = ["A", "B", "C", "D", "E", "F"];

function questionSpeech(q: BankQuestion): { text: string; lang: "ar" | "en" } {
  const all = [q.q, ...q.options].join(" ");
  const arabic = (all.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latin = (all.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  const lang: "ar" | "en" = latin > arabic ? "en" : "ar";
  const letters = lang === "ar" ? QUESTION_LETTERS_AR : QUESTION_LETTERS_EN;
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const choices = q.options.map(
    (o, i) => `${lang === "ar" ? "الاختيار" : "Choice"} ${letters[i] ?? i + 1}: ${clean(o)}`,
  );
  const text = lang === "ar"
    ? `السؤال: ${clean(q.q)}. الاختيارات: ${choices.join(". ")}.`
    : `The question: ${clean(q.q)}. The choices: ${choices.join(". ")}.`;
  return { text, lang };
}

/**
 * Composes the spoken form of ONE oral-exam question (امتحان شفوي مع
 * الروبوت). kind "question" speaks the question alone, introduced by
 * its number — never the choices or the answer, so the student must
 * answer from understanding, in their own words. kind "answer" is the
 * spoken correction served only after the student has answered: the
 * question's own correct answer followed by its own explanation,
 * verbatim from the bank. The voice language follows the question's
 * own dominant script, exactly like questionSpeech.
 */
function oralSpeech(q: BankQuestion, index: number, kind: "question" | "answer"): { text: string; lang: "ar" | "en" } {
  const all = [q.q, ...q.options].join(" ");
  const arabic = (all.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (all.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  const lang: "ar" | "en" = latin > arabic ? "en" : "ar";
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const correct = clean(q.options[q.answer] ?? "");
  const why = clean(q.why);
  if (kind === "question") {
    const text = lang === "ar"
      ? `السؤال رقم ${index + 1}: ${clean(q.q)}`
      : `Question ${index + 1}: ${clean(q.q)}`;
    return { text, lang };
  }
  const text = lang === "ar"
    ? `الإجابة الصحيحة: ${correct}. ${why}`
    : `The correct answer: ${correct}. ${why}`;
  return { text, lang };
}

// ---------- pronunciation practice sentences (تدريب النطق) ----------
//
// The fixed practice list for the English pronunciation trainer: the
// client shows a sentence, the robot voices it (getSpeechAudio names
// only the index), the student reads it aloud, and the recognizer's
// transcript is compared + coached (checkPronunciation). Mirrored on
// the client in Pronunciation.tsx — keep both in sync.
const PRONUNCIATION_SENTENCES = [
  "The library is next to my school.",
  "I read a new book every week.",
  "The teacher asked a difficult question.",
  "We should drink water and eat healthy food.",
  "The Count of Monte Cristo is an exciting story.",
  "She speaks English very well.",
  "Tomorrow we will visit the museum.",
  "Knowledge is more valuable than gold.",
  "He practiced football after school.",
  "The weather is beautiful in spring.",
  "Please open your book to page thirty.",
  "Hard work always leads to success.",
] as const;

// ---------- memorisation recitation texts (تسميع الحفظ بالصوت) ----------
//
// The fixed list of short surahs the recitation checker
// (تسميع الحفظ بالصوت) can voice with the platform's natural voice:
// the client names only the index (getRecitationAudio), so arbitrary
// text can never be synthesized. The texts are the standard
// Uthmani-script wording of Juz' 'Amma's shortest surahs, each
// preceded by the Basmala as students recite it (in Al-Fatihah the
// Basmala is its first verse). Mirrored on the client in
// Recitation.tsx (titles + the same texts, for display and for the
// word-by-word tracking) — keep both in sync, in this order.
const RECITATION_TEXTS = [
  // 0 — سورة الفاتحة
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَٰنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
  // 1 — سورة الإخلاص
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ لَمْ يَلِدْ وَلَمْ يُولَدْ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
  // 2 — سورة الفلق
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ مِن شَرِّ مَا خَلَقَ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
  // 3 — سورة الناس
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ النَّاسِ مَلِكِ النَّاسِ إِلَٰهِ النَّاسِ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ مِنَ الْجِنَّةِ وَالنَّاسِ",
  // 4 — سورة الكوثر
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ فَصَلِّ لِرَبِّكَ وَانْحَرْ إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ",
  // 5 — سورة العصر
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ وَالْعَصْرِ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ",
  // 6 — سورة النصر
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ إِنَّهُ كَانَ تَوَّابًا",
  // 7 — سورة الفيل
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ فَجَعَلَهُمْ كَعَصْفٍ مَّأْكُولٍ",
  // 8 — سورة قريش
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ لِإِيلَافِ قُرَيْشٍ إِيلَافِهِمْ رِحْلَةَ الشِّتَاءِ وَالصَّيْفِ فَلْيَعْبُدُوا رَبَّ هَٰذَا الْبَيْتِ الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ",
  // 9 — سورة الكافرون
  "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ يَا أَيُّهَا الْكَافِرُونَ لَا أَعْبُدُ مَا تَعْبُدُونَ وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ لَكُمْ دِينُكُمْ وَلِيَ دِينِ",
] as const;

// ---------- the complete Qur'an in the recitation checker ----------
//
// The ten short surahs above were the checker's starting set. The
// checker now covers the WHOLE Qur'an: all 114 surahs live in
// server/data/quran.json (fully vocalised Uthmani text, 6,236 verses —
// see DATA-PLAN.md for provenance) and are served one verse range at a
// time through the privileged `quranSurah` contract (getQuranSurah /
// getQuranAudio below). A single memorisation session is capped at
// QURAN_RANGE_MAX verses: the word-by-word alignment is quadratic in
// the word count, and even Al-Baqarah's 286 verses are fully reachable
// range by range — the cap limits one session, never the surah.
const QURAN_RANGE_MAX = 40;

// ---------- group study rooms (غرف مذاكرة جماعية) ----------
//
// A host creates a room on one subject bank (optionally one lesson)
// and shares its 6-character code; up to 8 students join with the
// code and gather in the lobby. The host starts the session and every
// member answers the same 10 seeded questions at their own pace —
// graded server-side from the seed, with the question's own
// explanation revealed after each answer so the group studies the
// material together, not just races it. Clients poll `getStudyRoom`
// every 2 seconds, so every member sees everyone else's live progress
// (answered / correct / score) while they solve. The room finishes
// when all members answered everything or 30 minutes pass; each
// member then earns game points equal to their correct count
// (cooperative reward, once per room via the `studyroom:<id>` ref).

const STUDY_ROOM_QUESTION_COUNT = 10;
const STUDY_ROOM_MAX_MEMBERS = 8;
const STUDY_ROOM_TIME_CAP_MS = 30 * 60 * 1000;
const STUDY_ROOM_WAITING_CAP_MS = 60 * 60 * 1000;

type StudyRoomRow = typeof schema.studyRooms.$inferSelect;

async function makeStudyRoomCode(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const existing = await db.select({ id: schema.studyRooms.id }).from(schema.studyRooms).where(eq(schema.studyRooms.code, code)).limit(1);
    if (!existing[0]) return code;
  }
  return randomHex(4).toUpperCase();
}

async function awardStudyRoomPoints(ctx: Ctx, room: StudyRoomRow): Promise<void> {
  if (room.status !== "finished") return;
  const db = ctx.db<typeof schema>();
  const members = await db.select().from(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.roomId, room.id));
  const localDate = (room.finishedAt ?? new Date()).toISOString().slice(0, 10);
  const durationSec = room.startedAt && room.finishedAt
    ? Math.max(0, Math.round((room.finishedAt.getTime() - room.startedAt.getTime()) / 1000))
    : 0;
  for (const m of members) {
    if (m.correct <= 0) continue;
    const player = await userRowById(ctx, m.userId);
    if (!player) continue;
    await insertMatchPointsRow(ctx, player, {
      gameType: "studyroom",
      points: m.correct,
      outcome: "win",
      bankId: room.bankId,
      stage: room.stage,
      grade: room.grade,
      subject: room.subject,
      durationSec,
      localDate,
      ref: `studyroom:${room.id}`,
    });
  }
}

async function finishStudyRoomIfDone(ctx: Ctx, room: StudyRoomRow): Promise<StudyRoomRow> {
  const db = ctx.db<typeof schema>();
  if (room.status === "waiting") {
    if (Date.now() - room.createdAt.getTime() > STUDY_ROOM_WAITING_CAP_MS) {
      await db.update(schema.studyRooms).set({ status: "cancelled" }).where(eq(schema.studyRooms.id, room.id));
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, room.id)).limit(1);
      return rows[0] ?? { ...room, status: "cancelled" as const };
    }
    return room;
  }
  if (room.status !== "active") return room;
  const members = await db.select().from(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.roomId, room.id));
  const allDone = members.length > 0 && members.every((m) => m.answered >= STUDY_ROOM_QUESTION_COUNT);
  const capped = room.startedAt !== null && Date.now() - room.startedAt.getTime() > STUDY_ROOM_TIME_CAP_MS;
  if (!allDone && !capped) return room;
  const finishedAt = new Date();
  await db.update(schema.studyRooms).set({ status: "finished", finishedAt }).where(eq(schema.studyRooms.id, room.id));
  const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, room.id)).limit(1);
  const finished = rows[0] ?? { ...room, status: "finished" as const, finishedAt };
  await awardStudyRoomPoints(ctx, finished);
  return finished;
}

const studyRoomMemberSchema = z.object({
  userId: z.number(),
  name: z.string(),
  avatarPreset: z.string().nullable(),
  score: z.number(),
  correct: z.number(),
  answered: z.number(),
  finished: z.boolean(),
  isHost: z.boolean(),
  isMe: z.boolean(),
});

const studyRoomStateSchema = z.object({
  id: z.number(),
  code: z.string(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  topic: z.string().nullable(),
  status: z.enum(["waiting", "active", "finished", "cancelled"]),
  isHost: z.boolean(),
  members: z.array(studyRoomMemberSchema),
  memberCount: z.number(),
  maxMembers: z.number(),
  totalAnswered: z.number(),
  totalCorrect: z.number(),
  questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
  explanations: z.array(z.string()),
  myAnswers: z.array(
    z.object({
      qIndex: z.number(),
      chosen: z.number(),
      correct: z.boolean(),
      points: z.number(),
      correctAnswer: z.number(),
    }),
  ),
  myPoints: z.number().nullable(),
  questionCount: z.number(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

type StudyRoomState = z.infer<typeof studyRoomStateSchema>;

async function toStudyRoomState(ctx: Ctx, roomIn: StudyRoomRow, me: UserRow): Promise<StudyRoomState> {
  const db = ctx.db<typeof schema>();
  const room = await finishStudyRoomIfDone(ctx, roomIn);
  const memberRows = await db.select().from(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.roomId, room.id)).orderBy(asc(schema.studyRoomMembers.id));
  const userRows = await db.select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset }).from(schema.users);
  const userOf = new Map(userRows.map((u) => [u.id, u]));
  const members: StudyRoomState["members"] = memberRows.map((m) => ({
    userId: m.userId,
    name: userOf.get(m.userId)?.name ?? "",
    avatarPreset: userOf.get(m.userId)?.avatarPreset ?? null,
    score: m.score,
    correct: m.correct,
    answered: m.answered,
    finished: m.answered >= STUDY_ROOM_QUESTION_COUNT,
    isHost: m.userId === room.hostUserId,
    isMe: m.userId === me.id,
  }));
  const myAnswerRows = await db
    .select()
    .from(schema.studyRoomAnswers)
    .where(and(eq(schema.studyRoomAnswers.roomId, room.id), eq(schema.studyRoomAnswers.userId, me.id)));
  let questions: { q: string; options: string[] }[] = [];
  let explanations: string[] = [];
  let myAnswers: StudyRoomState["myAnswers"] = [];
  if (room.status === "active" || room.status === "finished") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: room.bankId,
      count: STUDY_ROOM_QUESTION_COUNT,
      seed: room.seed,
      ...(room.topic ? { topic: room.topic } : {}),
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
    explanations = sampled.questions.map((q) => q.why);
    myAnswers = myAnswerRows
      .map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct === 1,
        points: a.points,
        correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1,
      }))
      .sort((a, b) => a.qIndex - b.qIndex);
  }
  return {
    id: room.id,
    code: room.code,
    bankId: room.bankId,
    stage: room.stage,
    grade: room.grade,
    subject: room.subject,
    topic: room.topic,
    status: room.status,
    isHost: room.hostUserId === me.id,
    members,
    memberCount: members.length,
    maxMembers: STUDY_ROOM_MAX_MEMBERS,
    totalAnswered: members.reduce((s, m) => s + m.answered, 0),
    totalCorrect: members.reduce((s, m) => s + m.correct, 0),
    questions,
    explanations,
    myAnswers,
    myPoints: room.status === "finished" ? await matchPointsFor(ctx, me.id, `studyroom:${room.id}`) : null,
    questionCount: STUDY_ROOM_QUESTION_COUNT,
    createdAt: room.createdAt.toISOString(),
    startedAt: room.startedAt ? room.startedAt.toISOString() : null,
    finishedAt: room.finishedAt ? room.finishedAt.toISOString() : null,
  };
}

// ---------- exam challenges between friends (تحدي صديق في امتحان) ----------
//
// One student challenges ONE friend to the same exam: one bank
// (optionally one lesson), one seed — the seeded sampling is
// deterministic, so both students answer the identical 10 questions.
// Unlike the live duel there is no shared clock: each student takes
// the exam at their own pace whenever they are ready, sees the
// correct answer and the question's own explanation after each of
// their answers, and once BOTH have finished, the full comparison
// unlocks — totals, percentages, total times and a per-question
// side-by-side of both students' answers. The winner is decided by
// correct count, then by total answer time; a full tie is a draw.
// The challenge finishes when both are done or the 7-day window ends
// (unanswered questions score 0). Anti-farming rule: a friend
// challenge NEVER awards points — no game_results rows are written
// for it, ever; it exists purely to compare results with a friend.

const EXAM_CHALLENGE_QUESTION_COUNT = 10;
const EXAM_CHALLENGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type ExamChallengeRow = typeof schema.examChallenges.$inferSelect;

async function finishExamChallengeIfDone(ctx: Ctx, challenge: ExamChallengeRow): Promise<ExamChallengeRow> {
  if (challenge.status !== "active") return challenge;
  const bothDone =
    challenge.challengerAnswered >= EXAM_CHALLENGE_QUESTION_COUNT &&
    challenge.opponentAnswered >= EXAM_CHALLENGE_QUESTION_COUNT;
  const expired = Date.now() - challenge.createdAt.getTime() > EXAM_CHALLENGE_WINDOW_MS;
  if (!bothDone && !expired) return challenge;
  const db = ctx.db<typeof schema>();
  const answers = await db
    .select()
    .from(schema.examChallengeAnswers)
    .where(eq(schema.examChallengeAnswers.challengeId, challenge.id));
  // Unanswered questions carry a 60s penalty each in the speed
  // tie-break, so not answering can never look like answering fast.
  const elapsedOf = (uid: number, answered: number) =>
    answers.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0) +
    Math.max(0, EXAM_CHALLENGE_QUESTION_COUNT - answered) * 60_000;
  let winner: number | null = null;
  if (challenge.challengerCorrect !== challenge.opponentCorrect) {
    winner = challenge.challengerCorrect > challenge.opponentCorrect ? challenge.challengerUserId : challenge.opponentUserId;
  } else {
    const challengerMs = elapsedOf(challenge.challengerUserId, challenge.challengerAnswered);
    const opponentMs = elapsedOf(challenge.opponentUserId, challenge.opponentAnswered);
    if (challengerMs !== opponentMs) winner = challengerMs < opponentMs ? challenge.challengerUserId : challenge.opponentUserId;
  }
  const finishedAt = new Date();
  await db
    .update(schema.examChallenges)
    .set({ status: "finished", winnerUserId: winner, finishedAt })
    .where(eq(schema.examChallenges.id, challenge.id));
  const rows = await db.select().from(schema.examChallenges).where(eq(schema.examChallenges.id, challenge.id)).limit(1);
  return rows[0] ?? { ...challenge, status: "finished" as const, winnerUserId: winner, finishedAt };
}

const examChallengePlayerSchema = z.object({
  userId: z.number(),
  name: z.string(),
  isAdmin: z.boolean(),
  avatarPreset: z.string().nullable(),
  correct: z.number(),
  answered: z.number(),
  totalMs: z.number(),
  finished: z.boolean(),
});

const examChallengeAnswerSchema = z.object({
  qIndex: z.number(),
  chosen: z.number(),
  correct: z.boolean(),
  correctAnswer: z.number(),
});

const examChallengeStateSchema = z.object({
  id: z.number(),
  bankId: z.string(),
  stage: z.string(),
  grade: z.string(),
  subject: z.string(),
  topic: z.string().nullable(),
  status: z.enum(["active", "finished", "cancelled", "declined"]),
  isChallenger: z.boolean(),
  me: examChallengePlayerSchema,
  friend: examChallengePlayerSchema,
  winner: z.enum(["me", "friend", "draw"]).nullable(),
  questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
  // The question explanations, revealed per question only after the
  // caller answered it — and in full once the challenge is finished
  // (the comparison review). Empty strings mark still-hidden ones.
  explanations: z.array(z.string()),
  myAnswers: z.array(examChallengeAnswerSchema),
  // The friend's graded answers — only once the challenge is finished,
  // so neither student can peek at the other's answers mid-exam.
  friendAnswers: z.array(examChallengeAnswerSchema),
  questionCount: z.number(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});

type ExamChallengeState = z.infer<typeof examChallengeStateSchema>;

async function toExamChallengeState(ctx: Ctx, challengeIn: ExamChallengeRow, me: UserRow): Promise<ExamChallengeState> {
  const db = ctx.db<typeof schema>();
  const challenge = await finishExamChallengeIfDone(ctx, challengeIn);
  const isChallenger = challenge.challengerUserId === me.id;
  const friendId = isChallenger ? challenge.opponentUserId : challenge.challengerUserId;
  const friendRow = await userRowById(ctx, friendId);
  const answerRows = await db
    .select()
    .from(schema.examChallengeAnswers)
    .where(eq(schema.examChallengeAnswers.challengeId, challenge.id));
  const totalMsOf = (uid: number) => answerRows.filter((a) => a.userId === uid).reduce((s, a) => s + a.elapsedMs, 0);
  const playerOf = (
    row: UserRow | null,
    userId: number,
    correct: number,
    answered: number,
  ): z.infer<typeof examChallengePlayerSchema> => ({
    userId,
    name: row?.name ?? "",
    isAdmin: row?.role === "admin",
    avatarPreset: row?.avatarPreset ?? null,
    correct,
    answered,
    totalMs: totalMsOf(userId),
    finished: answered >= EXAM_CHALLENGE_QUESTION_COUNT,
  });
  const mePlayer = playerOf(
    me,
    me.id,
    isChallenger ? challenge.challengerCorrect : challenge.opponentCorrect,
    isChallenger ? challenge.challengerAnswered : challenge.opponentAnswered,
  );
  const friendPlayer = playerOf(
    friendRow,
    friendId,
    isChallenger ? challenge.opponentCorrect : challenge.challengerCorrect,
    isChallenger ? challenge.opponentAnswered : challenge.challengerAnswered,
  );
  let questions: ExamChallengeState["questions"] = [];
  let explanations: string[] = [];
  let myAnswers: ExamChallengeState["myAnswers"] = [];
  let friendAnswers: ExamChallengeState["friendAnswers"] = [];
  if (challenge.status === "active" || challenge.status === "finished") {
    const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
      bankId: challenge.bankId,
      count: EXAM_CHALLENGE_QUESTION_COUNT,
      seed: challenge.seed,
      ...(challenge.topic ? { topic: challenge.topic } : {}),
    });
    questions = sampled.questions.map((q) => ({ q: q.q, options: q.options }));
    const mine = answerRows.filter((a) => a.userId === me.id);
    const theirs = answerRows.filter((a) => a.userId === friendId);
    myAnswers = mine
      .map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct === 1,
        correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1,
      }))
      .sort((a, b) => a.qIndex - b.qIndex);
    const answeredByMe = new Set(mine.map((a) => a.qIndex));
    explanations = sampled.questions.map((q, i) =>
      challenge.status === "finished" || answeredByMe.has(i) ? q.why : "",
    );
    if (challenge.status === "finished") {
      friendAnswers = theirs
        .map((a) => ({
          qIndex: a.qIndex,
          chosen: a.chosen,
          correct: a.correct === 1,
          correctAnswer: sampled.questions[a.qIndex]?.answer ?? -1,
        }))
        .sort((a, b) => a.qIndex - b.qIndex);
    }
  }
  return {
    id: challenge.id,
    bankId: challenge.bankId,
    stage: challenge.stage,
    grade: challenge.grade,
    subject: challenge.subject,
    topic: challenge.topic,
    status: challenge.status,
    isChallenger,
    me: mePlayer,
    friend: friendPlayer,
    winner:
      challenge.status !== "finished"
        ? null
        : challenge.winnerUserId === null
          ? "draw"
          : challenge.winnerUserId === me.id
            ? "me"
            : "friend",
    questions,
    explanations,
    myAnswers,
    friendAnswers,
    questionCount: EXAM_CHALLENGE_QUESTION_COUNT,
    createdAt: challenge.createdAt.toISOString(),
    finishedAt: challenge.finishedAt ? challenge.finishedAt.toISOString() : null,
  };
}

export const Actions = {
  startExam: defineAction({
    description:
      "Samples N questions from one subject bank (grade-subject id like prim1-math) with a seed, lazy-loading that bank only. Requires a signed-in account — the platform is not open to guests. With `topic` set, the sample comes only from that topic's questions (a topic quiz); without it, the sample spans the whole bank (a comprehensive exam).",
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: z.number().int().min(5).max(200),
      seed: z.number().int().min(0),
      topic: z.string().min(1).max(120).optional(),
    }),
    response: z.object({
      bankId: z.string(),
      total: z.number().int(),
      questions: z.array(questionSchema),
    }),
    privileged: [PrivilegedContracts.sampleBank],
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
        topic: args.topic,
      });
      return { bankId: args.bankId, total: result.total, questions: result.questions };
    },
  }),

  getBankTopics: defineAction({
    description:
      "Returns the topics one subject bank's 1,000 questions are organized into, each with its question count, plus the bank total. Topics come from the bank's own labels where it carries them (unit field, cited book chapter/unit/theme, prep3 training/tag labels); banks without labels are divided by per-bank keyword rules over each question and its own explanation, so a topic's count covers the questions confidently assigned to it. Every bank also supports a comprehensive exam over all its questions.",
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      bankId: z.string(),
      total: z.number().int(),
      topics: z.array(z.object({ name: z.string(), count: z.number().int() })),
    }),
    privileged: [PrivilegedContracts.bankTopics],
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      return { bankId: args.bankId, total: result.total, topics: result.topics };
    },
  }),

  getBankUnits: defineAction({
    description:
      "Returns the curriculum units covered by one subject bank (unit names with question counts), for the Curricula section's plan view.",
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      bankId: z.string(),
      total: z.number().int(),
      units: z.array(z.object({ name: z.string(), count: z.number().int() })),
    }),
    privileged: [PrivilegedContracts.bankUnits],
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.bankUnits, { bankId: args.bankId });
      return { bankId: args.bankId, total: result.total, units: result.units };
    },
  }),

  voiceSearch: defineAction({
    description:
      "Unified voice/text search: matches a short query (what the student said into the microphone, or typed) against the lesson (topic) names and question texts of one grade's subject banks, returning scored lesson matches and question matches the client navigates to directly. Signed-in accounts only.",
    request: z.object({
      token: z.string().min(1).max(200),
      bankIds: z.array(z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)).min(1).max(16),
      query: z.string().trim().min(2).max(200),
    }),
    response: z.object({
      topics: z.array(
        z.object({
          bankId: z.string(),
          name: z.string(),
          count: z.number().int(),
          score: z.number().int(),
        }),
      ),
      questions: z.array(
        z.object({
          bankId: z.string(),
          q: z.string(),
          options: z.array(z.string()),
          answer: z.number().int(),
          why: z.string(),
          topic: z.string().nullable(),
        }),
      ),
    }),
    privileged: [PrivilegedContracts.searchBanks],
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.searchBanks, {
        bankIds: args.bankIds,
        query: args.query,
      });
      return { topics: result.topics, questions: result.questions };
    },
  }),

  // ================= accounts =================

  register: defineAction({
    description:
      "Creates a new account (student, parent or teacher) with a salted-hash password, then requires a one-time verification code before any session is issued (security step requested by the owner): the response has requiresVerification=true with the code channel — an 8-digit code emailed via Supabase for linked email accounts (plus a local 6-digit backup code), or the platform's own 6-digit code shown on screen for phone/unlinked accounts. The client finishes with verifyLoginCode, which issues the session and claims any pre-account guest progress. Weak passwords (under 8 chars, no letter/digit mix, a single repeated character like 00000000, or a well-known weak password) are rejected with error 'weak_password'. For email accounts it also creates the Supabase Auth user (best effort) and links its permanent UUID to the account. That mirror signup passes the public site URL as its redirect target, so the 'Confirm your email' link email it triggers can never land on the old localhost/404 address (the owner's 2026-12-05 registration complaint); the account is verified by the emailed code, never by that link — and the GitHub Pages edition's registration does not call signup at all, so no confirmation-link email is sent there.",
    privileged: [PrivilegedContracts.supabaseSignUp, PrivilegedContracts.supabaseSyncProfile, PrivilegedContracts.supabaseSendOtp],
    request: z.object({
      name: z.string().trim().min(2).max(60),
      identifier: z.string().trim().min(3).max(120),
      // Length floor is 1 here on purpose: the real policy (8+ chars,
      // letters + digits, not repeated/known-weak) is checked in the
      // handler so it can answer with the localized `weak_password` code.
      password: z.string().min(1).max(72),
      role: z.enum(["student", "parent", "teacher"]),
      stage: z.enum(["prim", "prep", "sec"]).nullable().optional(),
      grade: z.string().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional(),
      remember: z.boolean().default(true),
    }),
    response: authResultSchema,
    async handler(ctx, args): Promise<AuthResult> {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return authFail("invalid_identifier");
      if (passwordIsWeak(args.password)) return authFail("weak_password");
      if (args.role === "student" && (!args.stage || !args.grade)) return authFail("missing_grade");
      if (args.grade && args.stage && !args.grade.startsWith(args.stage)) return authFail("missing_grade");
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      if (existing[0]) {
        // A banned account keeps its identifier: it cannot be registered
        // again under the same email/number while the ban stands.
        if (existing[0].bannedAt) return authFail("account_banned");
        return authFail("identifier_taken");
      }
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.password, salt);
      const linkCode = await makeLinkCode(ctx);
      const inserted = await db
        .insert(schema.users)
        .values({
          accountId: randomUuid(),
          name: args.name,
          identifier: ident.identifier,
          identifierType: ident.type,
          passwordHash,
          passwordSalt: salt,
          role: args.role,
          stage: args.role === "student" ? (args.stage ?? null) : null,
          grade: args.role === "student" ? (args.grade ?? null) : null,
          linkCode,
        })
        .returning();
      const user = inserted[0];
      if (!user) return authFail("server_error");
      // Mirror the account into Supabase Auth (email accounts only) and
      // link its permanent UUID. Best effort: if Supabase is unreachable
      // the local account still works and links later at OTP sign-in.
      let finalUser = user;
      if (ident.type === "email") {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSignUp, {
            email: ident.identifier,
            password: args.password,
          });
          if (sb.ok && sb.supabaseUserId) {
            finalUser = await linkSupabaseAccount(ctx, user, sb.supabaseUserId);
            await syncSupabaseProfile(ctx, finalUser);
          }
        } catch {
          // Supabase is a mirror, never a blocker for registration.
        }
      }
      // No session yet: a correct registration still has to pass the
      // one-time-code step (verifyLoginCode issues the session and
      // claims guest progress there).
      const verification = await issueVerificationCode(ctx, finalUser);
      ctx.invalidateQueries();
      return authPending(finalUser, verification);
    },
  }),

  login: defineAction({
    description:
      "Verifies email/phone + password and issues the session IMMEDIATELY on a correct password (one-step sign-in, owner's final decision 2026-12-04: the mandatory emailed-code step that used to follow the password check was the wall that kept him out of his own platform — the code send runs through the project's SMTP, which is currently failing, so the emailed code never arrived and sign-in could not complete at all; the GitHub Pages edition had already dropped the step for the same reason). A banned account is refused right after the password check with error 'account_banned' — no session is issued. On success the response is the full session result (token + user) and any pre-account guest progress is claimed. For an email account not yet linked to Supabase, a successful password is also tried against Supabase Auth (best effort) so the account picks up its permanent Supabase UUID. Signing in WITH a one-time code instead of a password remains available as its own path (requestLoginCode / verifyLoginCode), and registration still verifies new accounts with a code before their first session.",
    privileged: [PrivilegedContracts.supabasePasswordSignIn, PrivilegedContracts.supabaseSyncProfile],
    request: z.object({
      identifier: z.string().trim().min(3).max(120),
      password: z.string().min(1).max(72),
      remember: z.boolean().default(true),
    }),
    response: authResultSchema,
    async handler(ctx, args): Promise<AuthResult> {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return authFail("invalid_credentials");
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user) return authFail("invalid_credentials");
      const hash = await pbkdf2Hex(args.password, user.passwordSalt);
      if (hash !== user.passwordHash) return authFail("invalid_credentials");
      // Ban gate: even a correct password does not start sign-in for a
      // banned account — no verification code is issued, no session opens.
      if (user.bannedAt) return authFail("account_banned");
      const stableUser = await withStableAccountId(ctx, user);
      // Best-effort Supabase link for email accounts created before the
      // Supabase wiring (or while it was down): the password the student
      // just proved locally is tried against Supabase Auth once.
      let finalUser = stableUser;
      if (ident.type === "email" && !stableUser.supabaseId) {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabasePasswordSignIn, {
            email: ident.identifier,
            password: args.password,
          });
          if (sb.ok && sb.supabaseUserId) {
            finalUser = await linkSupabaseAccount(ctx, stableUser, sb.supabaseUserId);
            await syncSupabaseProfile(ctx, finalUser);
          }
        } catch {
          // Linking is best effort; OTP sign-in can link the account later.
        }
      }
      // One-step sign-in: the proven password opens the session right
      // here — no emailed-code step chained after it (see the action
      // description for why that step was removed). Guest progress
      // claimed exactly as the code path claims it.
      const claimed = await claimLegacyAttempts(ctx, finalUser.id);
      const token = await createSession(ctx, finalUser.id, args.remember);
      ctx.invalidateQueries();
      return authSuccess(token, finalUser, claimed);
    },
  }),

  getMe: defineAction({
    description: "Returns the account profile for a session token, or a null user when the token is missing/expired. Also returns the account's rank info (tier from all-time game points + 2 per correct exam answer) for the rank badge shown beside the name.",
    request: z.object({ token: tokenField }),
    response: z.object({ user: publicUserSchema.nullable(), rank: rankInfoSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { user: null, rank: null };
      const stableUser = await withStableAccountId(ctx, user);
      return {
        user: await toPublicUserWithAvatar(ctx, stableUser),
        rank: await rankInfoFor(ctx, stableUser.id),
      };
    },
  }),

  getSupabaseStatus: defineAction({
    description:
      "Reports the live Supabase connection state (Auth reachable, data tables reachable) and whether the signed-in account is linked to a Supabase UUID, for the Settings screen.",
    request: z.object({ token: tokenField }),
    response: supabaseStatusResponse,
    privileged: [PrivilegedContracts.supabaseStatus],
    async handler(ctx, args): Promise<z.infer<typeof supabaseStatusResponse>> {
      const user = await userForToken(ctx, args.token);
      let authOk = false;
      let tablesOk = false;
      let error: string | null = "supabase_unreachable";
      try {
        const status = await ctx.executePrivileged(PrivilegedContracts.supabaseStatus, {});
        authOk = status.authOk;
        tablesOk = status.tablesOk;
        error = status.error;
      } catch {
        // Keep the unreachable defaults above.
      }
      return {
        configured: true,
        authOk,
        tablesOk,
        error,
        linked: Boolean(user?.supabaseId),
        supabaseId: user?.supabaseId ?? null,
      };
    },
  }),

  logout: defineAction({
    description: "Ends the session for the given token (sign out).",
    request: z.object({ token: tokenField }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (args.token) {
        const db = ctx.db<typeof schema>();
        await db.delete(schema.sessions).where(eq(schema.sessions.token, args.token));
      }
      return { ok: true as const };
    },
  }),

  updateProfile: defineAction({
    description: "Updates the signed-in account's name and (for students) stage and grade, and mirrors the profile to Supabase when the account is linked.",
    privileged: [PrivilegedContracts.supabaseSyncProfile],
    request: z.object({
      token: z.string().min(10).max(120),
      name: z.string().trim().min(2).max(60),
      stage: z.enum(["prim", "prep", "sec"]).nullable().optional(),
      grade: z.string().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", user: null };
      if (args.grade && args.stage && !args.grade.startsWith(args.stage)) {
        return { ok: false, error: "missing_grade", user: null };
      }
      const db = ctx.db<typeof schema>();
      const patch: Partial<UserRow> = { name: args.name };
      if (user.role === "student") {
        patch.stage = args.stage ?? user.stage;
        patch.grade = args.grade ?? user.grade;
      }
      await db.update(schema.users).set(patch).where(eq(schema.users.id, user.id));
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, user.id)).limit(1);
      if (rows[0]) await syncSupabaseProfile(ctx, rows[0]);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    },
  }),

  updateAvatar: defineAction({
    description:
      "Changes the signed-in account's profile picture to one of the built-in avatar choices (owl / fox / panda / lion / cat / rabbit / penguin / koala), back to a previously uploaded gallery photo ('custom' — error 'no_custom_photo' when the account never uploaded one), or to the default name-initial look (null). The choice is stored on the account, so it follows the user across devices and refreshes.",
    request: z.object({
      token: z.string().min(10).max(120),
      preset: z.enum([...AVATAR_PRESET_IDS, "custom"]).nullable(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", user: null };
      if (args.preset === "custom" && !user.avatarBlobKey) {
        return { ok: false, error: "no_custom_photo", user: null };
      }
      const db = ctx.db<typeof schema>();
      await db.update(schema.users).set({ avatarPreset: args.preset }).where(eq(schema.users.id, user.id));
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, user.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    },
  }),

  uploadAvatarPhoto: defineAction({
    description:
      "Stores a profile photo the user picked from their device gallery (sent base64-encoded after client-side downscaling; JPEG/PNG/WebP, at most ~700 KB decoded) as an owned blob and selects it as the account's profile picture (avatarPreset 'custom'). The decoded bytes must carry the declared image type's signature — anything else is refused with error 'invalid_image' and nothing is stored.",
    request: z.object({
      token: z.string().min(10).max(120),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      dataBase64: z.string().min(100).max(1_000_000),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", user: null };
      let bytes: Uint8Array;
      try {
        const bin = atob(args.dataBase64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } catch {
        return { ok: false, error: "invalid_image", user: null };
      }
      if (bytes.length < 100 || bytes.length > 750_000 || !imageSignatureMatches(bytes, args.mimeType)) {
        return { ok: false, error: "invalid_image", user: null };
      }
      const key = `avatars/${user.id}-${randomHex(6)}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.users)
        .set({ avatarPreset: "custom", avatarBlobKey: key })
        .where(eq(schema.users.id, user.id));
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, user.id)).limit(1);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: rows[0] ? await toPublicUserWithAvatar(ctx, rows[0]) : null };
    },
  }),

  changePassword: defineAction({
    description: "Changes the signed-in account's password after verifying the current one; other sessions are signed out.",
    request: z.object({
      token: z.string().min(10).max(120),
      currentPassword: z.string().min(1).max(72),
      newPassword: z.string().min(1).max(72),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const currentHash = await pbkdf2Hex(args.currentPassword, user.passwordSalt);
      if (currentHash !== user.passwordHash) return { ok: false, error: "wrong_current_password" };
      if (passwordIsWeak(args.newPassword)) return { ok: false, error: "weak_password" };
      const db = ctx.db<typeof schema>();
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.newPassword, salt);
      await db.update(schema.users).set({ passwordHash, passwordSalt: salt }).where(eq(schema.users.id, user.id));
      // Keep this session, sign out every other session of this account.
      const allSessions = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id));
      for (const s of allSessions) {
        if (s.token !== args.token) await db.delete(schema.sessions).where(eq(schema.sessions.token, s.token));
      }
      return { ok: true, error: null };
    },
  }),

  requestPasswordReset: defineAction({
    description:
      "Starts password recovery for an email/phone identifier: creates a 6-digit code valid for 15 minutes and returns it as the delivery channel (no mail/SMS provider is connected yet). In the GitHub Pages edition the recovery email is sent by Supabase instead (code stays null) and a failed/timed-out send answers ok=false with error 'email_send_failed'.",
    request: z.object({ identifier: z.string().trim().min(3).max(120) }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), code: z.string().nullable(), expiresInMinutes: z.number() }),
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return { ok: true, error: null, code: null, expiresInMinutes: 15 };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user) return { ok: true, error: null, code: null, expiresInMinutes: 15 };
      await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, user.id));
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      const num = ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
      const code = String(100000 + (num % 900000));
      await db.insert(schema.passwordResets).values({
        userId: user.id,
        codeHash: await sha256Hex(`${user.id}:${code}`),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      return { ok: true, error: null, code, expiresInMinutes: 15 };
    },
  }),

  resetPassword: defineAction({
    description: "Sets a new password using the 6-digit recovery code; signs out all existing sessions of the account.",
    request: z.object({
      identifier: z.string().trim().min(3).max(120),
      code: z.string().trim().regex(/^[0-9]{6}$/),
      newPassword: z.string().min(1).max(72),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return { ok: false, error: "invalid_code" };
      // Policy first: a weak new password must not consume the code.
      if (passwordIsWeak(args.newPassword)) return { ok: false, error: "weak_password" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user) return { ok: false, error: "invalid_code" };
      const resets = await db
        .select()
        .from(schema.passwordResets)
        .where(eq(schema.passwordResets.userId, user.id))
        .orderBy(desc(schema.passwordResets.id))
        .limit(1);
      const reset = resets[0];
      if (!reset || reset.expiresAt.getTime() <= Date.now()) return { ok: false, error: "invalid_code" };
      const codeHash = await sha256Hex(`${user.id}:${args.code}`);
      if (codeHash !== reset.codeHash) return { ok: false, error: "invalid_code" };
      const salt = randomHex(16);
      const passwordHash = await pbkdf2Hex(args.newPassword, salt);
      await db.update(schema.users).set({ passwordHash, passwordSalt: salt }).where(eq(schema.users.id, user.id));
      await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, user.id));
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
      return { ok: true, error: null };
    },
  }),

  getPasswordRecovery: defineAction({
    description:
      "Reports whether this page load arrived from a Supabase password-recovery email link (GitHub Pages edition: the link lands with a recovery session in the URL hash, which the static backend captures and holds). The hosted edition never receives such links — its recovery is the on-screen code flow — so it always answers pending=false. `error` carries the recovery link's failure code (e.g. 'otp_expired') when the link itself was rejected.",
    request: z.object({}),
    response: z.object({ pending: z.boolean(), email: z.string().nullable(), error: z.string().nullable() }),
    async handler() {
      return { pending: false, email: null, error: null };
    },
  }),

  completePasswordRecovery: defineAction({
    description:
      "Finishes a Supabase recovery-link sign-in (GitHub Pages edition): sets the new password on the held recovery session via Supabase Auth (PUT /auth/v1/user) and returns the full sign-in result, so the student lands inside the platform. Only the static backend can have a pending recovery; the hosted edition answers error 'recovery_not_available'.",
    request: z.object({ newPassword: z.string().min(1).max(72) }),
    response: authResultSchema,
    async handler() {
      return authFail("recovery_not_available");
    },
  }),

  requestLoginCode: defineAction({
    description:
      "Starts sign-in with a one-time code. A banned account gets no code on any channel: the response is ok=false with error 'account_banned'. For email accounts the code is requested from Supabase Auth (8 digits, emailed to the student, valid 1 hour; sign-in only — the send never creates a Supabase user) and the response channel is 'supabase'. Because the project's emailed message is rendered by its dashboard email template — which may deliver a sign-in link instead of the code — every 'supabase' response also carries a freshly issued local 6-digit backupCode (valid 10 minutes) that the login screen reveals on demand, so code sign-in always works. If Supabase refuses a resend because a code was emailed moments ago (its ~60-second anti-spam cooldown), the response stays on channel 'supabase' and carries retryAfterSeconds — the already-emailed code is still valid. When Supabase is genuinely unavailable (including 'no such user' for a not-yet-linked email) — and always for phone accounts — the platform's own 6-digit code becomes the primary channel ('local', returned in `code`). Unknown identifiers answer channel 'none'.",
    privileged: [PrivilegedContracts.supabaseSendOtp],
    request: z.object({ identifier: z.string().trim().min(3).max(120) }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      code: z.string().nullable(),
      backupCode: z.string().nullable(),
      channel: z.enum(["supabase", "local", "none"]),
      expiresInMinutes: z.number(),
      retryAfterSeconds: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const none = { ok: true, error: null, code: null, backupCode: null, channel: "none" as const, expiresInMinutes: 10, retryAfterSeconds: null };
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return none;
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user) return none;
      // Ban gate: a banned account gets no sign-in code on any channel —
      // the login screen shows the banned message instead of a code box.
      if (user.bannedAt) {
        return { ok: false, error: "account_banned", code: null, backupCode: null, channel: "none" as const, expiresInMinutes: 10, retryAfterSeconds: null };
      }
      // Primary channel: Supabase Auth emails an 8-digit code for email
      // accounts. A genuine failure (unreachable, send quota exhausted, or
      // no Supabase user for this email yet) falls through to the local
      // code below — sign-in never breaks.
      if (ident.type === "email") {
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseSendOtp, {
            email: ident.identifier,
          });
          if (sb.ok) {
            // The emailed message's content is decided by the Supabase
            // dashboard's email template: until it renders the code
            // ({{ .Token }}), the email carries a sign-in link that points
            // at the project's default localhost Site URL and cannot sign
            // anyone in here. Always pair the emailed code with a local
            // backup code so the student is never locked out by that.
            const backupCode = await issueLocalLoginCode(ctx, user.id);
            return { ok: true, error: null, code: null, backupCode, channel: "supabase" as const, expiresInMinutes: 60, retryAfterSeconds: null };
          }
          // Supabase refuses a second send within ~60 seconds of the
          // previous one ("For security purposes, you can only request
          // this after N seconds"). That is NOT a delivery failure: the
          // code it already emailed is still valid for an hour. Stay on
          // the email channel and tell the client when a resend is
          // allowed — downgrading to the on-screen local code here made
          // the login screen claim the platform doesn't email codes even
          // though one was sitting in the student's inbox. A fresh backup
          // code is still issued for the link-instead-of-code case.
          const wait = /after (\d+) seconds/.exec(sb.error ?? "");
          if (wait) {
            const backupCode = await issueLocalLoginCode(ctx, user.id);
            return {
              ok: true,
              error: null,
              code: null,
              backupCode,
              channel: "supabase" as const,
              expiresInMinutes: 60,
              retryAfterSeconds: Number(wait[1]),
            };
          }
        } catch {
          // Fall through to the local fallback code.
        }
      }
      const code = await issueLocalLoginCode(ctx, user.id);
      return { ok: true, error: null, code, backupCode: null, channel: "local" as const, expiresInMinutes: 10, retryAfterSeconds: null };
    },
  }),

  verifyLoginCode: defineAction({
    description:
      "Completes sign-in with the one-time code for this email/phone — this is both the code-only sign-in path (its own tab on the sign-in screen) and the confirmation step that issues a newly REGISTERED account its first session (password sign-in itself is one-step and never lands here). A banned account is refused with error 'account_banned' before any code is checked: an 8-digit code for an email account is verified by Supabase Auth, and success links the account to its permanent Supabase UUID (the migration path for pre-existing local accounts) and mirrors its profile; a 6-digit code is verified against the platform's own server — that covers the phone/fallback channel and the backup code issued alongside every emailed Supabase code (for when the email arrives as a sign-in link instead of a code). Only a successful verify issues a session token; it also migrates the account onto its permanent stable UUID if it somehow lacks one and claims any pre-account guest progress.",
    privileged: [PrivilegedContracts.supabaseVerifyOtp, PrivilegedContracts.supabaseSyncProfile],
    request: z.object({
      identifier: z.string().trim().min(3).max(120),
      code: z.string().trim().regex(/^[0-9]{6,8}$/),
      remember: z.boolean().default(true),
    }),
    response: authResultSchema,
    async handler(ctx, args): Promise<AuthResult> {
      const ident = normalizeIdentifier(args.identifier);
      if (!ident) return authFail("invalid_code");
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
      const user = rows[0];
      if (!user) return authFail("invalid_code");
      // Ban gate: no code — emailed, backup, or on-screen — completes
      // sign-in for a banned account, even one issued before the ban.
      if (user.bannedAt) return authFail("account_banned");
      // Supabase channel: local fallback codes are always 6 digits, so an
      // 8-digit code for an email account belongs to Supabase Auth. A
      // successful verify proves ownership of the email, which is what
      // links a pre-existing local account to its Supabase UUID.
      if (ident.type === "email" && args.code.length === 8) {
        let sbOk = false;
        let sbId: string | null = null;
        try {
          const sb = await ctx.executePrivileged(PrivilegedContracts.supabaseVerifyOtp, {
            email: ident.identifier,
            code: args.code,
          });
          sbOk = sb.ok;
          sbId = sb.supabaseUserId;
        } catch {
          sbOk = false;
        }
        if (!sbOk || !sbId) return authFail("invalid_code");
        let linkedUser = user;
        try {
          linkedUser = await linkSupabaseAccount(ctx, user, sbId);
        } catch {
          linkedUser = user;
        }
        const stableUser = await withStableAccountId(ctx, linkedUser);
        await syncSupabaseProfile(ctx, stableUser);
        const claimed = await claimLegacyAttempts(ctx, user.id);
        const token = await createSession(ctx, user.id, args.remember);
        ctx.invalidateQueries();
        return authSuccess(token, stableUser, claimed);
      }
      const codes = await db
        .select()
        .from(schema.loginCodes)
        .where(eq(schema.loginCodes.userId, user.id))
        .orderBy(desc(schema.loginCodes.id))
        .limit(1);
      const entry = codes[0];
      if (!entry || entry.expiresAt.getTime() <= Date.now()) return authFail("invalid_code");
      const codeHash = await sha256Hex(`${user.id}:login:${args.code}`);
      if (codeHash !== entry.codeHash) return authFail("invalid_code");
      await db.delete(schema.loginCodes).where(eq(schema.loginCodes.userId, user.id));
      const stableUser = await withStableAccountId(ctx, user);
      const claimed = await claimLegacyAttempts(ctx, user.id);
      const token = await createSession(ctx, user.id, args.remember);
      ctx.invalidateQueries();
      return authSuccess(token, stableUser, claimed);
    },
  }),

  linkStudent: defineAction({
    description:
      "Links a student account to the signed-in parent/teacher account, by the student's email/phone or personal link code.",
    request: z.object({
      token: z.string().min(10).max(120),
      studentKey: z.string().trim().min(3).max(120),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      student: publicUserSchema.nullable(),
    }),
    async handler(ctx, args) {
      const guardian = await userForToken(ctx, args.token);
      if (!guardian) return { ok: false, error: "unauthorized", student: null };
      if (guardian.role === "student") return { ok: false, error: "not_guardian", student: null };
      const db = ctx.db<typeof schema>();
      let student: UserRow | undefined;
      const ident = normalizeIdentifier(args.studentKey);
      if (ident) {
        const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, ident.identifier)).limit(1);
        student = rows[0];
      }
      if (!student) {
        const rows = await db.select().from(schema.users).where(eq(schema.users.linkCode, args.studentKey.trim().toUpperCase())).limit(1);
        student = rows[0];
      }
      if (!student || student.role !== "student") return { ok: false, error: "student_not_found", student: null };
      if (student.id === guardian.id) return { ok: false, error: "student_not_found", student: null };
      const existing = await db
        .select()
        .from(schema.accountLinks)
        .where(and(eq(schema.accountLinks.guardianId, guardian.id), eq(schema.accountLinks.studentId, student.id)))
        .limit(1);
      if (!existing[0]) {
        await db.insert(schema.accountLinks).values({ guardianId: guardian.id, studentId: student.id });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, student: toPublicUser(student) };
    },
  }),

  getLinkedStudents: defineAction({
    description: "Lists the students linked to the signed-in parent/teacher, each with progress statistics.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      students: z.array(
        z.object({
          user: publicUserSchema,
          stats: statsSchema,
          lastAttemptAt: z.string().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const guardian = await userForToken(ctx, args.token);
      if (!guardian || guardian.role === "student") return { students: [] };
      const db = ctx.db<typeof schema>();
      const links = await db.select().from(schema.accountLinks).where(eq(schema.accountLinks.guardianId, guardian.id));
      const out: Array<{ user: PublicUser; stats: z.infer<typeof statsSchema>; lastAttemptAt: string | null }> = [];
      for (const link of links) {
        const rows = await db.select().from(schema.users).where(eq(schema.users.id, link.studentId)).limit(1);
        const student = rows[0];
        if (!student) continue;
        const studentAttempts = await db
          .select()
          .from(schema.attempts)
          .where(eq(schema.attempts.userId, student.id))
          .orderBy(desc(schema.attempts.id));
        out.push({
          user: toPublicUser(student),
          stats: statsOf(studentAttempts),
          lastAttemptAt: studentAttempts[0] ? studentAttempts[0].createdAt.toISOString() : null,
        });
      }
      return { students: out };
    },
  }),

  getStudentProgress: defineAction({
    description: "Returns a linked student's recent attempts and statistics for the parent/teacher report.",
    request: z.object({
      token: z.string().min(10).max(120),
      studentId: z.number().int().positive(),
      limit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      student: publicUserSchema.nullable(),
      attempts: z.array(attemptSummarySchema),
      stats: statsSchema,
    }),
    async handler(ctx, args) {
      const empty = { student: null, attempts: [], stats: statsOf([]) };
      const guardian = await userForToken(ctx, args.token);
      if (!guardian || guardian.role === "student") return empty;
      const db = ctx.db<typeof schema>();
      const links = await db
        .select()
        .from(schema.accountLinks)
        .where(and(eq(schema.accountLinks.guardianId, guardian.id), eq(schema.accountLinks.studentId, args.studentId)))
        .limit(1);
      if (!links[0]) return empty;
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.studentId)).limit(1);
      const student = rows[0];
      if (!student) return empty;
      const all = await db
        .select()
        .from(schema.attempts)
        .where(eq(schema.attempts.userId, student.id))
        .orderBy(desc(schema.attempts.id));
      return {
        student: toPublicUser(student),
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all),
      };
    },
  }),

  // ================= settings (device preferences) =================

  getSettings: defineAction({
    description: "Returns all saved user preferences (theme, language, student name) as a key/value map.",
    request: z.object({}),
    response: z.object({ values: z.record(z.string(), z.string()) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.settings);
      const values: Record<string, string> = {};
      for (const row of rows) if (!row.key.startsWith("admin.")) values[row.key] = row.value;
      return { values };
    },
  }),

  saveSettings: defineAction({
    description: "Saves user preferences (theme, language, student name) as key/value pairs.",
    request: z.object({
      values: z.record(z.string().max(40), z.string().max(500)).refine(
        (v) => Object.keys(v).length <= 20,
        { message: "too many settings" },
      ),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      for (const [key, value] of Object.entries(args.values)) {
        if (key.startsWith("admin.")) continue;
        await db
          .insert(schema.settings)
          .values({ key, value })
          .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  // ================= attempts (account-owned) =================

  recordAttempt: defineAction({
    description:
      "Records a finished exam or practice session with its full question snapshot, owned by the signed-in account — a valid session token is required, so every result lands on the student's account and accumulates into their progress and totals on the server. When the account is linked to Supabase the attempt is also mirrored to the Supabase attempts table (best effort — the local row is the fallback of record).",
    privileged: [PrivilegedContracts.supabaseSyncAttempt],
    request: z.object({
      token: tokenField,
      bankId: z.string().min(3).max(40),
      stage: z.string().min(1).max(10),
      grade: z.string().min(1).max(10),
      subject: z.string().min(1).max(30),
      // Topic the exam was scoped to; omitted/null = comprehensive.
      topic: z.string().min(1).max(120).nullable().optional(),
      mode: z.enum(["exam", "practice"]),
      total: z.number().int().min(1).max(200),
      correct: z.number().int().min(0).max(200),
      durationSec: z.number().int().min(0).max(86400),
      timeLimitSec: z.number().int().min(0).max(86400).nullable(),
      detail: z.array(detailItemSchema).min(1).max(200),
    }),
    response: z.object({ id: z.number(), synced: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const scorePct = Math.round((args.correct / args.total) * 1000) / 10;
      const result = await db
        .insert(schema.attempts)
        .values({
          userId: user.id,
          bankId: args.bankId,
          stage: args.stage,
          grade: args.grade,
          subject: args.subject,
          topic: args.topic ?? null,
          mode: args.mode,
          total: args.total,
          correct: args.correct,
          scorePct,
          durationSec: args.durationSec,
          timeLimitSec: args.timeLimitSec,
          detail: JSON.stringify(args.detail),
        })
        .returning({ id: schema.attempts.id });
      const inserted = result[0];
      if (!inserted) throw new Error("recordAttempt: insert returned no rows");
      // The mirror result is REPORTED, never swallowed: synced=false
      // tells the result screen to say the result is saved here and
      // still syncing, instead of silently never reaching Supabase
      // (the admin panel reads the shared record).
      let synced = true;
      if (user?.supabaseId) {
        try {
          const mirror = await ctx.executePrivileged(PrivilegedContracts.supabaseSyncAttempt, {
            supabaseUserId: user.supabaseId,
            subject: args.subject,
            score: args.correct,
            total: args.total,
          });
          synced = mirror.ok;
        } catch {
          synced = false;
        }
      }
      ctx.invalidateQueries();
      return { id: inserted.id, synced };
    },
  }),

  reportCheatAttempt: defineAction({
    description:
      "Records one anti-cheat episode from a running exam (mode 'exam' only): the student hid the exam screen (kind 'tab_switch' — switching apps, switching tabs or minimizing) or the window lost focus (kind 'window_blur'). Called live by the exam screens the moment an episode starts, so the event is saved even if the student then quits the exam unfinished. Requires a signed-in account; returns whether the event was stored and the account's all-time recorded cheat-attempt total. A generous per-account daily cap (300) silently stops storing beyond it so a misbehaving client cannot flood the table.",
    request: z.object({
      token: tokenField,
      bankId: z.string().min(3).max(40),
      stage: z.string().min(1).max(10),
      grade: z.string().min(1).max(10),
      subject: z.string().min(1).max(30),
      examKind: z.enum(["standard", "interactive"]),
      kind: z.enum(["tab_switch", "window_blur"]),
    }),
    response: z.object({ recorded: z.boolean(), total: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      if (!user) return { recorded: false, total: 0 };
      const mine = await db
        .select({ id: schema.cheatEvents.id, createdAt: schema.cheatEvents.createdAt })
        .from(schema.cheatEvents)
        .where(eq(schema.cheatEvents.userId, user.id));
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const todayCount = mine.filter((r) => r.createdAt >= startOfToday).length;
      if (todayCount >= 300) return { recorded: false, total: mine.length };
      await db.insert(schema.cheatEvents).values({
        userId: user.id,
        bankId: args.bankId,
        stage: args.stage,
        grade: args.grade,
        subject: args.subject,
        examKind: args.examKind,
        kind: args.kind,
      });
      return { recorded: true, total: mine.length + 1 };
    },
  }),

  listAttempts: defineAction({
    description: "Lists the signed-in account's recent attempts (or guest attempts when signed out) plus aggregate statistics.",
    request: z.object({
      token: tokenField,
      limit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      attempts: z.array(attemptSummarySchema),
      stats: statsSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      const all = user
        ? await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id)).orderBy(desc(schema.attempts.id))
        : await db.select().from(schema.attempts).where(isNull(schema.attempts.userId)).orderBy(desc(schema.attempts.id));
      return {
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all),
      };
    },
  }),

  getAttempt: defineAction({
    description: "Returns one saved attempt with its review detail, when it belongs to the caller, is un-owned guest progress, belongs to a linked student, or the caller is an admin.",
    request: z.object({ token: tokenField, id: z.number().int().positive() }),
    response: z.object({
      attempt: attemptSummarySchema.extend({ detail: z.array(detailItemSchema) }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.attempts)
        .where(eq(schema.attempts.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("attempt not found");
      if (row.userId !== null) {
        const user = await userForToken(ctx, args.token);
        if (!user) throw new Error("attempt not found");
        if (user.id !== row.userId && user.role !== "admin") {
          const links = await db
            .select()
            .from(schema.accountLinks)
            .where(and(eq(schema.accountLinks.guardianId, user.id), eq(schema.accountLinks.studentId, row.userId)))
            .limit(1);
          if (!links[0]) throw new Error("attempt not found");
        }
      }
      return {
        attempt: {
          ...toSummary(row),
          detail: detailItemSchema.array().parse(JSON.parse(row.detail)),
        },
      };
    },
  }),

  deleteAttempt: defineAction({
    description: "Deletes one of the caller's saved attempts (or an un-owned guest attempt when signed out).",
    request: z.object({ token: tokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.attempts).where(eq(schema.attempts.id, args.id)).limit(1);
      const row = rows[0];
      if (row) {
        if (row.userId === null) {
          await db.delete(schema.attempts).where(eq(schema.attempts.id, args.id));
        } else {
          const user = await userForToken(ctx, args.token);
          if (user && user.id === row.userId) {
            await db.delete(schema.attempts).where(eq(schema.attempts.id, args.id));
          }
        }
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  clearProgress: defineAction({
    description: "Deletes all saved attempts of the signed-in account (or all guest attempts when signed out).",
    request: z.object({ token: tokenField }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      if (user) await db.delete(schema.attempts).where(eq(schema.attempts.userId, user.id));
      else await db.delete(schema.attempts).where(isNull(schema.attempts.userId));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  exportProgress: defineAction({
    description:
      "Exports the caller's progress document (settings + own attempts with review detail) as JSON.",
    request: z.object({ token: tokenField }),
    response: z.object({
      version: z.literal(1),
      exportedAt: z.string(),
      settings: z.record(z.string(), z.string()),
      attempts: z.array(
        attemptSummarySchema.extend({ detail: z.array(detailItemSchema) }),
      ),
    }),
    async handler(ctx, args): Promise<{
      version: 1;
      exportedAt: string;
      settings: Record<string, string>;
      attempts: Array<z.infer<typeof attemptSummarySchema> & { detail: z.infer<typeof detailItemSchema>[] }>;
    }> {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      const settingRows = await db.select().from(schema.settings);
      const settingsMap: Record<string, string> = {};
      for (const row of settingRows) settingsMap[row.key] = row.value;
      const rows = user
        ? await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id)).orderBy(desc(schema.attempts.id))
        : await db.select().from(schema.attempts).where(isNull(schema.attempts.userId)).orderBy(desc(schema.attempts.id));
      return {
        version: 1 as const,
        exportedAt: new Date().toISOString(),
        settings: settingsMap,
        attempts: rows.map((row) => ({
          ...toSummary(row),
          detail: detailItemSchema.array().parse(JSON.parse(row.detail)),
        })),
      };
    },
  }),

  importProgress: defineAction({
    description:
      "Imports a progress document previously produced by exportProgress: restores settings and appends all attempts to the caller's account.",
    request: z.object({
      token: tokenField,
      payload: z.object({
        version: z.number().optional(),
        settings: z.record(z.string(), z.string()).optional(),
        attempts: z
          .array(
            z.object({
              bankId: z.string().min(3).max(40),
              stage: z.string().min(1).max(10),
              grade: z.string().min(1).max(10),
              subject: z.string().min(1).max(30),
              mode: z.enum(["exam", "practice"]),
              total: z.number().int().min(1).max(200),
              correct: z.number().int().min(0).max(200),
              durationSec: z.number().int().min(0).max(86400),
              timeLimitSec: z.number().int().min(0).max(86400).nullable(),
              detail: z.array(detailItemSchema).min(1).max(200),
            }),
          )
          .max(1000)
          .optional(),
      }),
    }),
    response: z.object({ imported: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      let imported = 0;
      if (args.payload.settings) {
        for (const [key, value] of Object.entries(args.payload.settings)) {
          if (key.length > 40 || value.length > 500) continue;
          await db
            .insert(schema.settings)
            .values({ key, value })
            .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
        }
      }
      for (const a of args.payload.attempts ?? []) {
        const scorePct = Math.round((a.correct / a.total) * 1000) / 10;
        await db.insert(schema.attempts).values({
          userId: user?.id ?? null,
          bankId: a.bankId,
          stage: a.stage,
          grade: a.grade,
          subject: a.subject,
          mode: a.mode,
          total: a.total,
          correct: a.correct,
          scorePct,
          durationSec: a.durationSec,
          timeLimitSec: a.timeLimitSec,
          detail: JSON.stringify(a.detail),
        });
        imported++;
      }
      ctx.invalidateQueries();
      return { imported };
    },
  }),

  claimProgress: defineAction({
    description: "Claims any remaining un-owned guest attempts for the signed-in account and returns how many were moved.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({ claimed: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { claimed: 0 };
      const claimed = await claimLegacyAttempts(ctx, user.id);
      if (claimed > 0) ctx.invalidateQueries();
      return { claimed };
    },
  }),

  // ================= educational games =================

  recordGameResult: defineAction({
    description:
      "Records a finished educational-game round (speed / true-false / order / match / classify / memory) with its points, owned by the signed-in account — a valid session token is required, so points accumulate on the student's account on the server; awards the daily-challenge bonus once per day. A store-bought points doubler valid today is consumed here and doubles the round's base points (the daily bonus is not doubled). When the account is linked to Supabase the result is also mirrored to the Supabase game_results table (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: tokenField,
      gameType: z.enum(GAME_TYPES),
      bankId: z.string().min(3).max(40),
      stage: z.string().min(1).max(10),
      grade: z.string().min(1).max(10),
      subject: z.string().min(1).max(30),
      points: z.number().int().min(0).max(1000),
      correct: z.number().int().min(0).max(200),
      total: z.number().int().min(1).max(200),
      durationSec: z.number().int().min(0).max(86400),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ id: z.number(), pointsAwarded: z.number(), bonus: z.number(), dailyCompleted: z.boolean(), boosted: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ownerCond = eq(schema.gameResults.userId, user.id);
      let bonus = 0;
      let dailyCompleted = false;
      // A points doubler bought in the store today (متجر النقاط) doubles
      // this round's base points and is consumed exactly once.
      let boosted = false;
      let basePoints = args.points;
      const boosts = await db
        .select({ id: schema.storePurchases.id })
        .from(schema.storePurchases)
        .where(and(
          eq(schema.storePurchases.userId, user.id),
          eq(schema.storePurchases.itemId, "points_boost"),
          eq(schema.storePurchases.localDate, args.localDate),
          eq(schema.storePurchases.used, 0),
        ))
        .limit(1);
      if (boosts[0]) {
        boosted = true;
        basePoints = args.points * 2;
        await db
          .update(schema.storePurchases)
          .set({ used: 1 })
          .where(eq(schema.storePurchases.id, boosts[0].id));
      }
      if (args.gameType === dailyGameForDate(args.localDate)) {
        const todays = await db
          .select({ id: schema.gameResults.id })
          .from(schema.gameResults)
          .where(and(ownerCond, eq(schema.gameResults.localDate, args.localDate), eq(schema.gameResults.dailyBonus, 1)))
          .limit(1);
        if (!todays[0]) {
          bonus = DAILY_BONUS_POINTS;
        } else {
          // The free daily bonus is already claimed today: a store-bought
          // extra attempt (متجر النقاط) grants the bonus once more and is
          // consumed here, exactly once per purchase.
          const extras = await db
            .select({ id: schema.storePurchases.id })
            .from(schema.storePurchases)
            .where(and(
              eq(schema.storePurchases.userId, user.id),
              eq(schema.storePurchases.itemId, "daily_extra"),
              eq(schema.storePurchases.localDate, args.localDate),
              eq(schema.storePurchases.used, 0),
            ))
            .limit(1);
          if (extras[0]) {
            bonus = DAILY_BONUS_POINTS;
            await db
              .update(schema.storePurchases)
              .set({ used: 1 })
              .where(eq(schema.storePurchases.id, extras[0].id));
          }
        }
        // After this insert a bonus row exists for today either way: the
        // challenge is complete whether this round earned the bonus or an
        // earlier round today already did.
        dailyCompleted = true;
      }
      const pointsAwarded = basePoints + bonus;
      const result = await db
        .insert(schema.gameResults)
        .values({
          userId: user?.id ?? null,
          gameType: args.gameType,
          bankId: args.bankId,
          stage: args.stage,
          grade: args.grade,
          subject: args.subject,
          points: pointsAwarded,
          correct: args.correct,
          total: args.total,
          durationSec: args.durationSec,
          localDate: args.localDate,
          dailyBonus: bonus > 0 ? 1 : 0,
        })
        .returning({ id: schema.gameResults.id });
      const inserted = result[0];
      if (!inserted) throw new Error("recordGameResult: insert returned no rows");
      if (user?.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
            supabaseUserId: user.supabaseId,
            game: args.gameType,
            points: pointsAwarded,
          });
        } catch {
          // Best effort mirror — the local result above is already saved.
        }
      }
      ctx.invalidateQueries();
      return { id: inserted.id, pointsAwarded, bonus, dailyCompleted, boosted };
    },
  }),

  getGameStats: defineAction({
    description:
      "Returns the caller's educational-games statistics: total points, day streak, earned badges, today's daily-challenge state and recent game results.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: gameStatsSchema,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      const rows = user
        ? await db.select().from(schema.gameResults).where(eq(schema.gameResults.userId, user.id)).orderBy(desc(schema.gameResults.id))
        : await db.select().from(schema.gameResults).where(isNull(schema.gameResults.userId)).orderBy(desc(schema.gameResults.id));
      let dailyExtraAvailable = 0;
      if (user) {
        const extras = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "daily_extra"),
            eq(schema.storePurchases.localDate, args.today),
            eq(schema.storePurchases.used, 0),
          ));
        dailyExtraAvailable = extras.length;
      }
      return {
        ...computeGameStats(rows, args.today, dailyExtraAvailable),
        levelOverride: user?.levelOverride ?? null,
      };
    },
  }),

  getCertificates: defineAction({
    description:
      "Returns the signed-in account's certificates: for every certificate kind, whether its achievement is earned (computed live from the account's real game points, exam/practice attempts and duel wins), the progress toward it, and — once claimed — the issue date and serial number of the issued certificate.",
    request: z.object({ token: tokenField }),
    response: z.object({
      certificates: z.array(
        z.object({
          kind: z.enum(CERT_KINDS),
          earned: z.boolean(),
          progress: z.number(),
          target: z.number(),
          metric: z.number().nullable(),
          issuedAt: z.string().nullable(),
          serial: z.string().nullable(),
          // Verification code for an issued certificate (null before
          // claiming): printed on the certificate and encoded in its
          // QR code for the public verification box.
          verifyCode: z.string().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { certificates: [] };
      const db = ctx.db<typeof schema>();
      const states = await certificateStates(ctx, user.id);
      const issued = await db.select().from(schema.certificates).where(eq(schema.certificates.userId, user.id));
      const issuedOf = new Map(issued.map((c) => [c.kind, c]));
      return {
        certificates: states.map((s) => {
          const row = issuedOf.get(s.kind);
          const serial = row ? `EMT-${user.id}-${row.id}` : null;
          return {
            kind: s.kind,
            earned: s.earned,
            progress: s.progress,
            target: s.target,
            metric: s.metric,
            issuedAt: row ? row.createdAt.toISOString() : null,
            serial,
            verifyCode: serial ? certVerifyCode(serial) : null,
          };
        }),
      };
    },
  }),

  claimCertificate: defineAction({
    description:
      "Issues a certificate to the signed-in account once the server verifies its achievement from the account's real data (error 'not_earned' otherwise). Idempotent: claiming an already-issued certificate returns the original issue date and serial instead of creating a duplicate.",
    request: z.object({
      token: z.string().min(10).max(120),
      kind: z.enum(CERT_KINDS),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      issuedAt: z.string().nullable(),
      serial: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", issuedAt: null, serial: null };
      const states = await certificateStates(ctx, user.id);
      const state = states.find((s) => s.kind === args.kind);
      if (!state || !state.earned) return { ok: false, error: "not_earned", issuedAt: null, serial: null };
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.certificates)
        .where(and(eq(schema.certificates.userId, user.id), eq(schema.certificates.kind, args.kind)))
        .limit(1);
      if (existing[0]) {
        return { ok: true, error: null, issuedAt: existing[0].createdAt.toISOString(), serial: `EMT-${user.id}-${existing[0].id}` };
      }
      const inserted = await db
        .insert(schema.certificates)
        .values({ userId: user.id, kind: args.kind })
        .returning();
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", issuedAt: null, serial: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, issuedAt: row.createdAt.toISOString(), serial: `EMT-${user.id}-${row.id}` };
    },
  }),

  getMyCertificates: defineAction({
    description:
      "Returns every certificate actually issued to the signed-in account — the standard achievement kinds and the seasonal-challenge kinds — each with its serial number, verification code and issue date, for the achievement profile page (ملف الإنجاز).",
    request: z.object({ token: tokenField }),
    response: z.object({
      certificates: z.array(
        z.object({
          serial: z.string(),
          verifyCode: z.string(),
          kind: z.string(),
          issuedAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { certificates: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.certificates)
        .where(eq(schema.certificates.userId, user.id))
        .orderBy(desc(schema.certificates.id));
      return {
        certificates: rows.map((r) => {
          const serial = `EMT-${user.id}-${r.id}`;
          return { serial, verifyCode: certVerifyCode(serial), kind: r.kind, issuedAt: r.createdAt.toISOString() };
        }),
      };
    },
  }),

  verifyCertificate: defineAction({
    description:
      "Public certificate verification (no account or token needed): given a certificate's serial number (EMT-<account>-<id>, as printed on it and encoded in its QR code) and the 6-character verification code printed beside the QR, confirms whether the platform really issued that certificate and returns the student's name, stage/grade, the certificate kind and its issue date. A wrong code, an unknown serial and a malformed serial all answer found=false so nothing about other accounts leaks.",
    request: z.object({
      serial: z.string().trim().min(3).max(40),
      code: z.string().trim().min(4).max(12),
    }),
    response: z.object({
      found: z.boolean(),
      studentName: z.string().nullable(),
      stage: z.string().nullable(),
      grade: z.string().nullable(),
      kind: z.string().nullable(),
      issuedAt: z.string().nullable(),
      serial: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const notFound = { found: false, studentName: null, stage: null, grade: null, kind: null, issuedAt: null, serial: null };
      const parsed = parseCertSerial(args.serial);
      if (!parsed) return notFound;
      const code = args.code.trim().toUpperCase().replace(/[\s-]+/g, "");
      if (code !== certVerifyCode(parsed.serial)) return notFound;
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.certificates).where(eq(schema.certificates.id, parsed.rowId)).limit(1);
      const row = rows[0];
      if (!row || row.userId !== parsed.userId) return notFound;
      const owner = await userRowById(ctx, row.userId);
      if (!owner) return notFound;
      return {
        found: true,
        studentName: owner.name,
        stage: owner.stage,
        grade: owner.grade,
        kind: row.kind,
        issuedAt: row.createdAt.toISOString(),
        serial: parsed.serial,
      };
    },
  }),

  getGameLeaderboard: defineAction({
    description:
      "Returns the educational-games leaderboard: the top 10 accounts by total game points, plus the caller's own rank and points when signed in.",
    request: z.object({ token: tokenField }),
    response: z.object({
      entries: z.array(
        z.object({
          rank: z.number(),
          name: z.string(),
          points: z.number(),
          gamesPlayed: z.number(),
          isMe: z.boolean(),
          rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
          isAdmin: z.boolean(),
        }),
      ),
      me: z.object({ rank: z.number(), points: z.number() }).nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await userForToken(ctx, args.token);
      const rankTiers = await allTimeRankTiers(ctx);
      const rows = await db
        .select({ userId: schema.gameResults.userId, points: schema.gameResults.points })
        .from(schema.gameResults);
      const totals = new Map<number, { points: number; games: number }>();
      for (const r of rows) {
        if (r.userId === null) continue;
        const cur = totals.get(r.userId) ?? { points: 0, games: 0 };
        cur.points += r.points;
        cur.games += 1;
        totals.set(r.userId, cur);
      }
      const userRows = await db.select({ id: schema.users.id, name: schema.users.name, role: schema.users.role }).from(schema.users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const roleOf = new Map(userRows.map((u) => [u.id, u.role]));
      const ranked = [...totals.entries()]
        .map(([userId, v]) => ({ userId, name: nameOf.get(userId) ?? "", points: v.points, games: v.games }))
        .filter((e) => e.name.length > 0)
        .sort((a, b) => b.points - a.points || a.userId - b.userId);
      const myIndex = me ? ranked.findIndex((e) => e.userId === me.id) : -1;
      return {
        entries: ranked.slice(0, 10).map((e, i) => ({
          rank: i + 1,
          name: e.name,
          points: e.points,
          gamesPlayed: e.games,
          isMe: me !== null && e.userId === me.id,
          rankTier: rankTiers.get(e.userId) ?? "bronze",
          isAdmin: roleOf.get(e.userId) === "admin",
        })),
        me: me && myIndex >= 0 ? { rank: myIndex + 1, points: ranked[myIndex]!.points } : null,
      };
    },
  }),

  // ================= usage time & leaderboards =================

  recordUsage: defineAction({
    description:
      "Records active usage minutes for the caller (signed-in account, or guest usage when no token is given) for one local day. The client pings one minute at a time while the platform is open and visible; a day is capped at 1440 minutes. Returns the caller's minutes for that day and total minutes across all days.",
    request: z.object({
      token: tokenField,
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      minutes: z.number().int().min(1).max(30),
    }),
    response: z.object({ minutesToday: z.number(), totalMinutes: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userForToken(ctx, args.token);
      const ownerCond = user
        ? eq(schema.usageMinutes.userId, user.id)
        : isNull(schema.usageMinutes.userId);
      const existing = await db
        .select()
        .from(schema.usageMinutes)
        .where(and(ownerCond, eq(schema.usageMinutes.localDate, args.localDate)))
        .limit(1);
      const row = existing[0];
      if (row) {
        await db
          .update(schema.usageMinutes)
          .set({ minutes: Math.min(1440, row.minutes + args.minutes), updatedAt: new Date() })
          .where(eq(schema.usageMinutes.id, row.id));
      } else {
        await db.insert(schema.usageMinutes).values({
          userId: user?.id ?? null,
          localDate: args.localDate,
          minutes: Math.min(1440, args.minutes),
        });
      }
      const all = await db.select({ minutes: schema.usageMinutes.minutes, localDate: schema.usageMinutes.localDate }).from(schema.usageMinutes).where(ownerCond);
      return {
        minutesToday: all.filter((r) => r.localDate === args.localDate).reduce((s, r) => s + r.minutes, 0),
        totalMinutes: all.reduce((s, r) => s + r.minutes, 0),
      };
    },
  }),

  getLeaderboards: defineAction({
    description:
      "Returns the platform leaderboards (top 10 accounts each): game points ranking, top exam/practice success rates (correct ÷ answered, accounts with at least 10 answered questions), and site usage-time ranking — every entry carries the account's game points, success rate and total usage minutes so the boards can show a usage-hours column. Also returns the signed-in caller's own rank in each board (null fields when signed out or not ranked).",
    request: z.object({ token: tokenField }),
    response: z.object({
      games: z.array(boardEntrySchema),
      scores: z.array(boardEntrySchema),
      usage: z.array(boardEntrySchema),
      me: z
        .object({
          gamesRank: z.number().nullable(),
          gamesPoints: z.number(),
          scoresRank: z.number().nullable(),
          successPct: z.number().nullable(),
          usageRank: z.number().nullable(),
          usageMinutes: z.number(),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await userForToken(ctx, args.token);
      const userRows = await db
        .select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, avatarBlobKey: schema.users.avatarBlobKey, profileStyle: schema.users.profileStyle, rankOverride: schema.users.rankOverride, role: schema.users.role })
        .from(schema.users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const avatarOf = new Map(userRows.map((u) => [u.id, u]));

      const agg = new Map<number, { points: number; games: number; correct: number; answered: number; exams: number; usageMinutes: number }>();
      const blank = () => ({ points: 0, games: 0, correct: 0, answered: 0, exams: 0, usageMinutes: 0 });
      const bump = (userId: number | null) => {
        if (userId === null) return null;
        const cur = agg.get(userId) ?? blank();
        agg.set(userId, cur);
        return cur;
      };
      const gameRows = await db.select({ userId: schema.gameResults.userId, points: schema.gameResults.points }).from(schema.gameResults);
      for (const r of gameRows) {
        const cur = bump(r.userId);
        if (cur) { cur.points += r.points; cur.games += 1; }
      }
      const attemptRows = await db.select({ userId: schema.attempts.userId, correct: schema.attempts.correct, total: schema.attempts.total }).from(schema.attempts);
      for (const r of attemptRows) {
        const cur = bump(r.userId);
        if (cur) { cur.correct += r.correct; cur.answered += r.total; cur.exams += 1; }
      }
      const usageRows = await db.select({ userId: schema.usageMinutes.userId, minutes: schema.usageMinutes.minutes }).from(schema.usageMinutes);
      for (const r of usageRows) {
        const cur = bump(r.userId);
        if (cur) cur.usageMinutes += r.minutes;
      }

      type AggRow = { userId: number; name: string } & ReturnType<typeof blank>;
      const all: AggRow[] = [...agg.entries()]
        .map(([userId, v]) => ({ userId, name: nameOf.get(userId) ?? "", ...v }))
        .filter((e) => e.name.length > 0);
      const successOf = (e: AggRow): number | null =>
        e.answered > 0 ? Math.round((e.correct / e.answered) * 1000) / 10 : null;
      const gamesRanked = all.filter((e) => e.games > 0).sort((a, b) => b.points - a.points || b.games - a.games || a.userId - b.userId);
      const scoresRanked = all
        .filter((e) => e.answered >= 10)
        .sort((a, b) => (successOf(b) ?? 0) - (successOf(a) ?? 0) || b.answered - a.answered || a.userId - b.userId);
      const usageRanked = all.filter((e) => e.usageMinutes > 0).sort((a, b) => b.usageMinutes - a.usageMinutes || a.userId - b.userId);

      // Resolve custom-photo URLs only for accounts that actually appear
      // on a top-10 board (at most 30 lookups, usually far fewer).
      const urlOf = new Map<number, string | null>();
      const shownIds = new Set(
        [...gamesRanked.slice(0, 10), ...scoresRanked.slice(0, 10), ...usageRanked.slice(0, 10)].map((e) => e.userId),
      );
      for (const id of shownIds) {
        const u = avatarOf.get(id);
        if (u?.avatarPreset === "custom" && u.avatarBlobKey) {
          try {
            urlOf.set(id, await ctx.blobs.getUrl(u.avatarBlobKey));
          } catch {
            urlOf.set(id, null);
          }
        }
      }
      const toEntry = (e: AggRow, i: number): z.infer<typeof boardEntrySchema> => ({
        rank: i + 1,
        name: e.name,
        avatarPreset: avatarOf.get(e.userId)?.avatarPreset ?? null,
        avatarUrl: urlOf.get(e.userId) ?? null,
        profileStyle: avatarOf.get(e.userId)?.profileStyle ?? null,
        rankTier: effectiveRankTier(avatarOf.get(e.userId)?.rankOverride, e.points + e.correct * LEAGUE_EXAM_POINT_PER_CORRECT),
        isAdmin: avatarOf.get(e.userId)?.role === "admin",
        points: e.points,
        gamesPlayed: e.games,
        successPct: successOf(e),
        exams: e.exams,
        questionsAnswered: e.answered,
        usageMinutes: e.usageMinutes,
        isMe: me !== null && e.userId === me.id,
      });

      const rankIn = (list: AggRow[]): number | null => {
        if (!me) return null;
        const idx = list.findIndex((e) => e.userId === me.id);
        return idx >= 0 ? idx + 1 : null;
      };
      const myAgg = me ? agg.get(me.id) : undefined;
      return {
        games: gamesRanked.slice(0, 10).map(toEntry),
        scores: scoresRanked.slice(0, 10).map(toEntry),
        usage: usageRanked.slice(0, 10).map(toEntry),
        me: me
          ? {
              gamesRank: rankIn(gamesRanked),
              gamesPoints: myAgg?.points ?? 0,
              scoresRank: rankIn(scoresRanked),
              successPct: myAgg ? successOf({ userId: me.id, name: me.name, ...myAgg }) : null,
              usageRank: rankIn(usageRanked),
              usageMinutes: myAgg?.usageMinutes ?? 0,
            }
          : null,
      };
    },
  }),

  // ================= weekly league (الدوري الأسبوعي) =================

  getWeeklyLeague: defineAction({
    description:
      "Returns the weekly league: the current week's standings (Monday–Sunday by the caller's local date; league points = game points earned that week + 2 per correct exam/practice answer), the caller's own rank, and last week's final top 3 — the week's champions, who earn the champion badge and the «بطل الأسبوع» certificate.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      weekStart: z.string(),
      weekEnd: z.string(),
      prevWeekStart: z.string(),
      prevWeekEnd: z.string(),
      entries: z.array(leagueEntrySchema),
      champions: z.array(leagueEntrySchema),
      me: z.object({ rank: z.number(), points: z.number(), gamePoints: z.number(), examPoints: z.number() }).nullable(),
      myPrevRank: z.number().nullable(),
      myPrevPoints: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const me = await userForToken(ctx, args.token);
      const weekStart = leagueWeekStart(args.today);
      const weekEnd = shiftLocalDate(weekStart, 6);
      const prevWeekStart = shiftLocalDate(weekStart, -7);
      const prevWeekEnd = shiftLocalDate(weekStart, -1);
      const current = await leagueStandings(ctx, weekStart, weekEnd);
      const previous = await leagueStandings(ctx, prevWeekStart, prevWeekEnd);
      const userRows = await db
        .select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, avatarBlobKey: schema.users.avatarBlobKey, profileStyle: schema.users.profileStyle, rankOverride: schema.users.rankOverride, role: schema.users.role })
        .from(schema.users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      // Custom-photo URLs only for accounts actually displayed.
      const shownIds = new Set([...current.slice(0, 10), ...previous.slice(0, 3)].map((e) => e.userId));
      const urlOf = new Map<number, string | null>();
      for (const id of shownIds) {
        const u = userOf.get(id);
        if (u?.avatarPreset === "custom" && u.avatarBlobKey) {
          try {
            urlOf.set(id, await ctx.blobs.getUrl(u.avatarBlobKey));
          } catch {
            urlOf.set(id, null);
          }
        }
      }
      const rankPointsMap = await allTimeRankPoints(ctx);
      const toEntry = (e: LeagueStanding, i: number): z.infer<typeof leagueEntrySchema> => ({
        rank: i + 1,
        name: userOf.get(e.userId)?.name ?? "",
        avatarPreset: userOf.get(e.userId)?.avatarPreset ?? null,
        avatarUrl: urlOf.get(e.userId) ?? null,
        profileStyle: userOf.get(e.userId)?.profileStyle ?? null,
        rankTier: effectiveRankTier(userOf.get(e.userId)?.rankOverride, rankPointsMap.get(e.userId) ?? 0),
        isAdmin: userOf.get(e.userId)?.role === "admin",
        points: e.points,
        gamePoints: e.gamePoints,
        examPoints: e.examPoints,
        isMe: me !== null && e.userId === me.id,
      });
      const myIdx = me ? current.findIndex((e) => e.userId === me.id) : -1;
      const myPrevIdx = me ? previous.findIndex((e) => e.userId === me.id) : -1;
      return {
        weekStart,
        weekEnd,
        prevWeekStart,
        prevWeekEnd,
        entries: current.slice(0, 10).map(toEntry),
        champions: previous.slice(0, 3).map(toEntry),
        me: me && myIdx >= 0
          ? { rank: myIdx + 1, points: current[myIdx]!.points, gamePoints: current[myIdx]!.gamePoints, examPoints: current[myIdx]!.examPoints }
          : null,
        myPrevRank: myPrevIdx >= 0 ? myPrevIdx + 1 : null,
        myPrevPoints: myPrevIdx >= 0 ? previous[myPrevIdx]!.points : 0,
      };
    },
  }),

  // ================= flashcards (بطاقات الفلاش) =================

  getFlashcardDeck: defineAction({
    description:
      "Deals one flashcard deck (12 cards) for a subject bank to the signed-in student: cards the student previously marked «ناسيها» (forgotten) come first, then fresh cards from the bank; cards already marked «عارفها» (known) are skipped. A card's front is a real bank question; its back is the correct answer with the question's own explanation. Also returns the student's mark counts for the bank.",
    privileged: [PrivilegedContracts.flashcardDeck],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      cards: z.array(z.object({ index: z.number(), front: z.string(), answer: z.string(), why: z.string() })),
      total: z.number(),
      knownCount: z.number(),
      forgottenCount: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const marks = await db
        .select()
        .from(schema.flashcardMarks)
        .where(and(eq(schema.flashcardMarks.userId, user.id), eq(schema.flashcardMarks.bankId, args.bankId)));
      const forgotten = marks.filter((m) => m.known === 0).map((m) => m.qIndex);
      const known = marks.filter((m) => m.known === 1).map((m) => m.qIndex);
      // Shuffle the forgotten cards so a returning deck is not identical.
      const first = [...forgotten];
      for (let i = first.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = first[i]!;
        first[i] = first[j]!;
        first[j] = tmp;
      }
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const deck = await ctx.executePrivileged(PrivilegedContracts.flashcardDeck, {
        bankId: args.bankId,
        count: FLASHCARD_DECK_SIZE,
        seed,
        firstIndices: first.slice(0, FLASHCARD_DECK_SIZE),
        skipIndices: known.slice(0, 2000),
      });
      return {
        cards: deck.cards,
        total: deck.total,
        knownCount: known.length,
        forgottenCount: forgotten.length,
      };
    },
  }),

  markFlashcard: defineAction({
    description:
      "Records the signed-in student's judgement on one flashcard: known=true («عارفها») retires the card from future decks; known=false («ناسيها») makes the platform bring the card back first in the next deck for that bank.",
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      qIndex: z.number().int().min(0).max(100000),
      known: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.flashcardMarks)
        .values({ userId: user.id, bankId: args.bankId, qIndex: args.qIndex, known: args.known ? 1 : 0, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: [schema.flashcardMarks.userId, schema.flashcardMarks.bankId, schema.flashcardMarks.qIndex],
          set: { known: args.known ? 1 : 0, updatedAt: new Date() },
        });
      return { ok: true as const };
    },
  }),

  // ================= points store (متجر النقاط) =================

  getStore: defineAction({
    description:
      "Returns the points store for the signed-in account: the spendable balance (total game points earned minus total spent — spending never lowers the player's level), the catalog with ownership state, today's unused consumables (extra daily-challenge attempts and points doublers) plus held streak shields in each item's extrasToday, and the equipped profile style. The catalog deliberately contains no exam aids of any kind: game consumables, decorative profile styles, companion items and robot items only. For an admin-role account every permanent item (styles, companion, robot) reports owned=true — the admin unlock — while balance, totals and level stay exactly as earned.",
    request: z.object({
      token: z.string().min(10).max(120),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: storeStateSchema,
    async handler(ctx, args): Promise<z.infer<typeof storeStateSchema>> {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      return storeStateFor(ctx, user, args.today);
    },
  }),

  buyStoreItem: defineAction({
    description:
      "Buys one points-store item with the account's earned game points. Errors: 'unknown_item', 'already_owned' (a permanent item is bought once), 'insufficient_points', 'daily_extra_limit' (at most 3 extra daily attempts per day), 'points_boost_limit' (at most 3 points doublers per day), 'streak_shield_limit' (at most 2 unused streak shields held). Buying a profile style also equips it. An extra daily attempt and a points doubler are valid for the purchase day only and are consumed automatically (the attempt when the student completes that day's daily challenge again; the doubler on the next recorded game round, doubling its base points). A streak shield is held across days until claiming the daily reward box after exactly one missed day consumes it to keep the streak alive.",
    request: z.object({
      token: z.string().min(10).max(120),
      itemId: z.string().min(1).max(40),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      balance: z.number(),
      profileStyle: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", balance: 0, profileStyle: null };
      const item = STORE_ITEMS.find((i) => i.id === args.itemId);
      if (!item) return { ok: false, error: "unknown_item", balance: 0, profileStyle: user.profileStyle ?? null };
      const db = ctx.db<typeof schema>();
      const state = await storeStateFor(ctx, user, args.today);
      if ((item.kind === "style" || item.kind === "companion" || item.kind === "robot") && state.items.find((i) => i.id === item.id)?.owned) {
        return { ok: false, error: "already_owned", balance: state.balance, profileStyle: state.profileStyle };
      }
      if (item.id === "daily_extra") {
        const todaysBuys = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "daily_extra"),
            eq(schema.storePurchases.localDate, args.today),
          ));
        if (todaysBuys.length >= DAILY_EXTRA_MAX_PER_DAY) {
          return { ok: false, error: "daily_extra_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (item.id === "points_boost") {
        const todaysBuys = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "points_boost"),
            eq(schema.storePurchases.localDate, args.today),
          ));
        if (todaysBuys.length >= POINTS_BOOST_MAX_PER_DAY) {
          return { ok: false, error: "points_boost_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (item.id === "streak_shield") {
        const held = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "streak_shield"),
            eq(schema.storePurchases.used, 0),
          ));
        if (held.length >= STREAK_SHIELD_MAX_HELD) {
          return { ok: false, error: "streak_shield_limit", balance: state.balance, profileStyle: state.profileStyle };
        }
      }
      if (state.balance < item.cost) {
        return { ok: false, error: "insufficient_points", balance: state.balance, profileStyle: state.profileStyle };
      }
      await db.insert(schema.storePurchases).values({
        userId: user.id,
        itemId: item.id,
        cost: item.cost,
        localDate: item.kind === "consumable" ? args.today : null,
        used: 0,
      });
      let profileStyle = user.profileStyle ?? null;
      if (item.kind === "style") {
        profileStyle = item.id.replace(/^style_/, "");
        await db.update(schema.users).set({ profileStyle }).where(eq(schema.users.id, user.id));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, balance: state.balance - item.cost, profileStyle };
    },
  }),

  equipProfileStyle: defineAction({
    description:
      "Equips a points-store profile style the account owns (style = ocean / forest / sunset / royal / sky / lavender / rose / emerald / crimson / coffee / midnight), or clears it with null for the default look. Errors: 'not_owned' for a style never bought. An admin-role account may equip any style (the admin unlock: everything in the store is open to the admin, with no purchase and no points change).",
    request: z.object({
      token: z.string().min(10).max(120),
      style: z.enum(["ocean", "sunset", "royal", "forest", "sky", "lavender", "rose", "emerald", "crimson", "coffee", "midnight"]).nullable(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), profileStyle: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", profileStyle: null };
      const db = ctx.db<typeof schema>();
      if (args.style !== null && user.role !== "admin") {
        const owned = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(eq(schema.storePurchases.userId, user.id), eq(schema.storePurchases.itemId, `style_${args.style}`)))
          .limit(1);
        if (!owned[0]) return { ok: false, error: "not_owned", profileStyle: user.profileStyle ?? null };
      }
      await db.update(schema.users).set({ profileStyle: args.style }).where(eq(schema.users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, profileStyle: args.style };
    },
  }),

  // ================= placement test (اختبار تحديد المستوى) =================

  startPlacement: defineAction({
    description:
      "Starts one subject's placement quiz for the signed-in student: 8 questions sampled from the subject's bank with a fresh seed. The response carries the questions (text, options and each question's topic) WITHOUT the answers — grading happens server-side in submitPlacement from the same seed.",
    privileged: [PrivilegedContracts.sampleBankTopics],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      bankId: z.string(),
      seed: z.number(),
      questions: z.array(z.object({ q: z.string(), options: z.array(z.string()), topic: z.string().nullable() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBankTopics, {
        bankId: args.bankId,
        count: PLACEMENT_QUESTION_COUNT,
        seed,
      });
      return {
        bankId: args.bankId,
        seed,
        questions: result.questions.map((q) => ({ q: q.q, options: q.options, topic: q.topic })),
      };
    },
  }),

  submitPlacement: defineAction({
    description:
      "Grades a placement quiz server-side (the answer key is re-derived from the bank + seed), stores the result on the student's account, and returns the level (beginner / foundation / good / advanced), the score, and the topics to focus on — the bank's own topics where the student missed questions, worst first.",
    privileged: [PrivilegedContracts.sampleBankTopics],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: z.number().int().min(0),
      answers: z.array(z.number().int().min(-1).max(10)).min(1).max(PLACEMENT_QUESTION_COUNT),
    }),
    response: z.object({
      total: z.number(),
      correct: z.number(),
      scorePct: z.number(),
      level: z.enum(["beginner", "foundation", "good", "advanced"]),
      weakTopics: z.array(z.string()),
      perTopic: z.array(z.object({ topic: z.string(), correct: z.number(), total: z.number() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBankTopics, {
        bankId: args.bankId,
        count: PLACEMENT_QUESTION_COUNT,
        seed: args.seed,
      });
      const questions = result.questions.slice(0, args.answers.length);
      let correct = 0;
      const topicAgg = new Map<string, { correct: number; total: number }>();
      questions.forEach((q, i) => {
        const isRight = args.answers[i] === q.answer;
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
      const level = placementLevelFor(scorePct);
      const perTopic = [...topicAgg.entries()]
        .map(([topic, v]) => ({ topic, correct: v.correct, total: v.total }))
        .sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
      // A topic counts as weak — worth a "focus on this" recommendation —
      // only below 70% accuracy; a topic the student mostly mastered is
      // not labelled weak just because one answer slipped.
      const weakTopics = perTopic
        .filter((p) => p.correct / p.total < 0.7)
        .map((p) => p.topic)
        .slice(0, 4);
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const db = ctx.db<typeof schema>();
      await db.insert(schema.placementResults).values({
        userId: user.id,
        bankId: args.bankId,
        stage,
        grade,
        subject,
        total,
        correct,
        scorePct,
        level,
        weakTopics: JSON.stringify(weakTopics),
      });
      ctx.invalidateQueries();
      return { total, correct, scorePct, level, weakTopics, perTopic };
    },
  }),

  getPlacement: defineAction({
    description:
      "Returns the signed-in student's placement results: the latest result per subject bank (level, score, focus topics, date), which drives the 'start here / focus on this' recommendations.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      results: z.array(
        z.object({
          bankId: z.string(),
          stage: z.string(),
          grade: z.string(),
          subject: z.string(),
          total: z.number(),
          correct: z.number(),
          scorePct: z.number(),
          level: z.enum(["beginner", "foundation", "good", "advanced"]),
          weakTopics: z.array(z.string()),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { results: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.placementResults)
        .where(eq(schema.placementResults.userId, user.id))
        .orderBy(desc(schema.placementResults.id));
      const latest = new Map<string, (typeof rows)[number]>();
      for (const r of rows) {
        if (!latest.has(r.bankId)) latest.set(r.bankId, r);
      }
      return {
        results: [...latest.values()].map((r) => {
          let weakTopics: string[] = [];
          try {
            const parsed: unknown = JSON.parse(r.weakTopics);
            if (Array.isArray(parsed)) weakTopics = parsed.filter((x): x is string => typeof x === "string");
          } catch {
            weakTopics = [];
          }
          return {
            bankId: r.bankId,
            stage: r.stage,
            grade: r.grade,
            subject: r.subject,
            total: r.total,
            correct: r.correct,
            scorePct: r.scorePct,
            level: (["beginner", "foundation", "good", "advanced"].includes(r.level) ? r.level : "beginner") as "beginner" | "foundation" | "good" | "advanced",
            weakTopics,
            createdAt: r.createdAt.toISOString(),
          };
        }),
      };
    },
  }),

  // ================= focus mode (وضع التركيز — بومودورو) =================

  recordFocusSession: defineAction({
    description:
      "Records one completed 25-minute focus (Pomodoro) session for the signed-in student: the 25 minutes land in the student's usage time for the day, and the session earns bonus points in the shared points pool (+10, at most 4 rewarded sessions per day) saved as a 'focus' game result.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      pointsAwarded: z.number(),
      sessionsToday: z.number(),
      usageMinutesToday: z.number(),
      totalPoints: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const todays = await db
        .select({ id: schema.gameResults.id })
        .from(schema.gameResults)
        .where(and(
          eq(schema.gameResults.userId, user.id),
          eq(schema.gameResults.gameType, "focus"),
          eq(schema.gameResults.localDate, args.localDate),
        ));
      const sessionsToday = todays.length + 1;
      const pointsAwarded = todays.length < FOCUS_MAX_REWARDED_PER_DAY ? FOCUS_SESSION_POINTS : 0;
      await db.insert(schema.gameResults).values({
        userId: user.id,
        gameType: "focus",
        bankId: "focus",
        stage: user.stage ?? "",
        grade: user.grade ?? "",
        subject: "",
        points: pointsAwarded,
        correct: 1,
        total: 1,
        durationSec: FOCUS_SESSION_MINUTES * 60,
        localDate: args.localDate,
        dailyBonus: 0,
        ref: null,
      });
      // The session's minutes join the day's usage time (same daily cap
      // as the passive usage tracker).
      const usageRow = await db
        .select()
        .from(schema.usageMinutes)
        .where(and(eq(schema.usageMinutes.userId, user.id), eq(schema.usageMinutes.localDate, args.localDate)))
        .limit(1);
      if (usageRow[0]) {
        await db
          .update(schema.usageMinutes)
          .set({ minutes: Math.min(1440, usageRow[0].minutes + FOCUS_SESSION_MINUTES), updatedAt: new Date() })
          .where(eq(schema.usageMinutes.id, usageRow[0].id));
      } else {
        await db.insert(schema.usageMinutes).values({
          userId: user.id,
          localDate: args.localDate,
          minutes: FOCUS_SESSION_MINUTES,
        });
      }
      if (pointsAwarded > 0 && user.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
            supabaseUserId: user.supabaseId,
            game: "focus",
            points: pointsAwarded,
          });
        } catch {
          // Best effort mirror — the local row above is already saved.
        }
      }
      const usageToday = await db
        .select({ minutes: schema.usageMinutes.minutes })
        .from(schema.usageMinutes)
        .where(and(eq(schema.usageMinutes.userId, user.id), eq(schema.usageMinutes.localDate, args.localDate)));
      ctx.invalidateQueries();
      return {
        pointsAwarded,
        sessionsToday,
        usageMinutesToday: usageToday.reduce((s, r) => s + r.minutes, 0),
        totalPoints: await totalGamePoints(ctx, user.id),
      };
    },
  }),

  // ================= audio explanations (الشروحات الصوتية) =================

  getTopicScript: defineAction({
    description:
      "Returns the short spoken explanation script for one topic of one subject bank (~1–2 minutes when read aloud), composed only from that topic's own questions' explanations, plus the fact count and an estimated listening time in minutes. Also returns the script's segments — the questions behind each fact, in order (question, correct answer, full explanation, cleaned spoken fact) — so the client can show them as organized cards and highlight each question while its explanation is being spoken.",
    privileged: [PrivilegedContracts.topicScript],
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      script: z.string(),
      facts: z.number(),
      minutes: z.number(),
      segments: z.array(
        z.object({
          q: z.string(),
          answer: z.string(),
          why: z.string(),
          fact: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const result = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
        bankId: args.bankId,
        topic: args.topic,
      });
      return {
        script: result.script,
        facts: result.facts,
        minutes: Math.max(1, Math.round(result.chars / 750)),
        segments: result.segments,
      };
    },
  }),

  getSegmentAudio: defineAction({
    description:
      "Returns a playable audio URL for ONE segment (one explained question) of a topic's audio explanation, voiced by the platform's natural production voice — never the device synthesizer. The segment is recomputed server-side from the bank (the client names only the bank, topic and segment index, so arbitrary text can never be synthesized), and the MP3 is cached in blob storage under a hash of the exact fact text, so a segment is synthesized once and then served instantly to every student.",
    privileged: [PrivilegedContracts.topicScript, PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
      index: z.number().int().min(0).max(40),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const script = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
        bankId: args.bankId,
        topic: args.topic,
      });
      const seg = script.segments[args.index];
      if (!seg) return { ok: false, url: null };
      // Cache key: a hash of the exact spoken text (plus a version tag,
      // so a future voice change re-voices instead of serving stale
      // audio). The blob's existence IS the cache record — no DB row.
      const key = `audio/v1/${await sha256Hex(seg.fact)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: seg.fact,
          language: "ar",
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key) };
    },
  }),

  getQuestionAudio: defineAction({
    description:
      "Read-aloud for ONE question of a running exam or practice sitting (قراءة الأسئلة بصوت عالٍ): returns a playable audio URL for one chunk of that question spoken by the platform's natural production voice — the question text followed by its choices, never the correct answer or the explanation. The question is re-derived on the server from the sitting's own sampling inputs (bankId, seed, count, optional topic, question index — exactly the inputs startExam sampled with), so the client names coordinates only and arbitrary text can never be synthesized. The voice language follows the question's own script (Arabic questions in Arabic, English/foreign-language ones in English). The spoken text is split into chunks for a fast start (the client asks for part 0, 1, … up to total-1), and every chunk's MP3 is cached in blob storage under a hash of its exact text, so a question is synthesized once and then served instantly to every student. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: z.number().int().min(0),
      count: z.number().int().min(1).max(200),
      topic: z.string().min(1).max(120).optional(),
      index: z.number().int().min(0).max(199),
      part: z.number().int().min(0).max(23),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
        topic: args.topic,
      });
      const q = sampled.questions[args.index];
      if (!q) return { ok: false, url: null, total: 0 };
      const speech = questionSpeech(q);
      const chunks = splitSpeechChunks(speech.text);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      // Cache key: a hash of the exact spoken chunk text (plus a
      // version tag), like every other platform voice — the blob's
      // existence IS the cache record.
      const key = `audio/question/v1/${speech.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: speech.lang,
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  // ================= live duels (التحدي المباشر) =================
  //
  // Signed-in accounts only. The host creates a duel on one subject bank
  // and shares its 6-character code; a second student joins with the
  // code and the duel starts at once. Both players answer the identical
  // 10 questions (same bank, same seed) against a 15-second per-question
  // clock; answers are graded server-side with speed-weighted points.
  // Clients poll `getDuel` for the live opponent state — no sockets.

  createDuel: defineAction({
    description:
      "Creates a live duel on one subject bank for the signed-in account and returns its shareable 6-character code and id. The duel waits in 'waiting' status until another student joins with the code. Any still-waiting duels the host created earlier are cancelled.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), duelId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", duelId: null, code: null };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.duels)
        .set({ status: "cancelled" })
        .where(and(eq(schema.duels.hostUserId, user.id), eq(schema.duels.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const code = await makeDuelCode(ctx);
      const inserted = await db
        .insert(schema.duels)
        .values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id })
        .returning({ id: schema.duels.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", duelId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: row.id, code };
    },
  }),

  joinDuel: defineAction({
    description:
      "Joins a waiting live duel by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'duel_not_found', 'duel_own' (the host cannot join their own duel), 'duel_full' (already joined, started, finished or cancelled).",
    request: z.object({
      token: z.string().min(10).max(120),
      code: z.string().trim().min(4).max(10),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), duelId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", duelId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.duels).where(eq(schema.duels.code, args.code.toUpperCase())).limit(1);
      const duel = rows[0];
      if (!duel) return { ok: false, error: "duel_not_found", duelId: null };
      if (duel.hostUserId === user.id) return { ok: false, error: "duel_own", duelId: null };
      if (duel.status !== "waiting" || duel.guestUserId !== null) return { ok: false, error: "duel_full", duelId: null };
      await db
        .update(schema.duels)
        .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
        .where(eq(schema.duels.id, duel.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: duel.id };
    },
  }),

  getDuel: defineAction({
    description:
      "Returns the full live state of one duel for a participant (host or guest): status, both players' scores/correct/answered counts and avatars, the shared questions (text and options only — never the answers), the caller's own graded answers, and the winner once finished. Polling this is how the two clients stay in sync; it also closes the duel when both players are done or the 10-minute cap passes.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      duelId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), duel: duelStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", duel: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.duels).where(eq(schema.duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || (duel.hostUserId !== user.id && duel.guestUserId !== user.id)) {
        return { ok: false, error: "duel_not_found", duel: null };
      }
      return { ok: true, error: null, duel: await toDuelState(ctx, duel, user) };
    },
  }),

  submitDuelAnswer: defineAction({
    description:
      "Grades one duel answer server-side (the answer key is re-derived from the duel's bank + seed): a correct answer earns 100 points plus a speed bonus of up to 50 that fades across the 15-second question limit; a wrong answer or a timeout (chosen = -1) earns 0. Each question can be answered once per player — a repeat submission returns the original grading. When this answer completes both players' sets, the duel finishes and the winner is decided (score, then correct count, then total answer time).",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      duelId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(DUEL_QUESTION_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(60000),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      points: z.number(),
      myScore: z.number(),
      myAnswered: z.number(),
      duelFinished: z.boolean(),
      winner: z.enum(["me", "opponent", "draw"]).nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, duelFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.duels).where(eq(schema.duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || (duel.hostUserId !== user.id && duel.guestUserId !== user.id)) {
        return { ...fail, error: "duel_not_found" };
      }
      if (duel.status !== "active") return { ...fail, error: "duel_not_active" };
      const isHost = duel.hostUserId === user.id;
      const questions = await sampleDuelQuestions(ctx, duel);
      const question = questions[args.qIndex];
      if (!question) return { ...fail, error: "duel_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, DUEL_QUESTION_SECONDS * 1000 + 5000));
      const existing = await db
        .select()
        .from(schema.duelAnswers)
        .where(and(eq(schema.duelAnswers.duelId, duel.id), eq(schema.duelAnswers.userId, user.id), eq(schema.duelAnswers.qIndex, args.qIndex)))
        .limit(1);
      if (existing[0]) {
        const cur = await finishDuelIfDone(ctx, duel);
        return {
          ok: true,
          error: null,
          correct: existing[0].correct === 1,
          correctAnswer: question.answer,
          points: existing[0].points,
          myScore: isHost ? cur.hostScore : cur.guestScore,
          myAnswered: isHost ? cur.hostAnswered : cur.guestAnswered,
          duelFinished: cur.status === "finished",
          winner: cur.status !== "finished" ? null : cur.winnerUserId === null ? ("draw" as const) : cur.winnerUserId === user.id ? ("me" as const) : ("opponent" as const),
        };
      }
      const correct = args.chosen === question.answer;
      const points = duelPointsFor(correct, elapsedMs);
      await db.insert(schema.duelAnswers).values({
        duelId: duel.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs,
      });
      const patch = isHost
        ? { hostScore: duel.hostScore + points, hostCorrect: duel.hostCorrect + (correct ? 1 : 0), hostAnswered: duel.hostAnswered + 1 }
        : { guestScore: duel.guestScore + points, guestCorrect: duel.guestCorrect + (correct ? 1 : 0), guestAnswered: duel.guestAnswered + 1 };
      await db.update(schema.duels).set(patch).where(eq(schema.duels.id, duel.id));
      const updatedRows = await db.select().from(schema.duels).where(eq(schema.duels.id, duel.id)).limit(1);
      const updated = updatedRows[0] ?? duel;
      const finished = await finishDuelIfDone(ctx, updated);
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        points,
        myScore: isHost ? finished.hostScore : finished.guestScore,
        myAnswered: isHost ? finished.hostAnswered : finished.guestAnswered,
        duelFinished: finished.status === "finished",
        winner: finished.status !== "finished" ? null : finished.winnerUserId === null ? ("draw" as const) : finished.winnerUserId === user.id ? ("me" as const) : ("opponent" as const),
      };
    },
  }),

  leaveDuel: defineAction({
    description:
      "Leaves a duel: a host leaving a still-waiting duel cancels it; a player leaving an active duel forfeits — the duel finishes at once with the other player as winner, whatever the current score. Leaving a finished/cancelled duel is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      duelId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.duels).where(eq(schema.duels.id, args.duelId)).limit(1);
      const duel = rows[0];
      if (!duel || (duel.hostUserId !== user.id && duel.guestUserId !== user.id)) {
        return { ok: false, error: "duel_not_found" };
      }
      if (duel.status === "waiting") {
        await db.update(schema.duels).set({ status: "cancelled" }).where(eq(schema.duels.id, duel.id));
      } else if (duel.status === "active") {
        const winner = duel.hostUserId === user.id ? duel.guestUserId : duel.hostUserId;
        const finishedAt = new Date();
        await db
          .update(schema.duels)
          .set({ status: "finished", winnerUserId: winner, finishedAt })
          .where(eq(schema.duels.id, duel.id));
        await awardDuelPoints(ctx, { ...duel, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getDuelHistory: defineAction({
    description:
      "Returns the signed-in account's most recent finished live duels (up to 10): subject, grade, both scores, the opponent's name and whether the caller won, lost or drew — plus the caller's total duel wins, which feed the duel-champion certificate.",
    request: z.object({ token: tokenField }),
    response: z.object({
      duels: z.array(
        z.object({
          id: z.number(),
          subject: z.string(),
          grade: z.string(),
          myScore: z.number(),
          opponentScore: z.number(),
          opponentName: z.string(),
          result: z.enum(["win", "loss", "draw"]),
          finishedAt: z.string().nullable(),
        }),
      ),
      wins: z.number(),
      // The caller's still-open duel (waiting or active), if any — the
      // client offers a "resume" entry so leaving the duel screen by
      // accident never strands a live match.
      openDuelId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { duels: [], wins: 0, openDuelId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.duels)
        .where(eq(schema.duels.status, "finished"))
        .orderBy(desc(schema.duels.id));
      const mine = rows.filter((d) => d.hostUserId === user.id || d.guestUserId === user.id);
      const openRows = await db
        .select({ id: schema.duels.id, hostUserId: schema.duels.hostUserId, guestUserId: schema.duels.guestUserId, status: schema.duels.status })
        .from(schema.duels)
        .orderBy(desc(schema.duels.id));
      const openDuel = openRows.find(
        (d) => (d.status === "waiting" || d.status === "active") && (d.hostUserId === user.id || d.guestUserId === user.id),
      );
      const userRows = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        openDuelId: openDuel?.id ?? null,
        wins: mine.filter((d) => d.winnerUserId === user.id).length,
        duels: mine.slice(0, 10).map((d) => {
          const isHost = d.hostUserId === user.id;
          const oppId = isHost ? d.guestUserId : d.hostUserId;
          return {
            id: d.id,
            subject: d.subject,
            grade: d.grade,
            myScore: isHost ? d.hostScore : d.guestScore,
            opponentScore: isHost ? d.guestScore : d.hostScore,
            opponentName: oppId !== null ? (nameOf.get(oppId) ?? "") : "",
            result: d.winnerUserId === null ? ("draw" as const) : d.winnerUserId === user.id ? ("win" as const) : ("loss" as const),
            finishedAt: d.finishedAt ? d.finishedAt.toISOString() : null,
          };
        }),
      };
    },
  }),

  // ================= live word races (سباق الكلمات المباشر) =================
  //
  // Signed-in accounts only. Two students race through the same 12
  // seeded vocabulary rounds (meanings/translations, Arabic ⇄ English)
  // on a 10-second clock per round; the server grades every answer and
  // weights speed into the score. Join paths: a private race by its
  // 6-character code, a public race from the open-races lobby, quick
  // race (pair me with whoever is waiting), or a direct friend
  // challenge (see sendChallenge). Clients poll `getWordRace` every 2
  // seconds — no sockets. Pool points follow the anti-farming rule:
  // friends race for fun (0 points); against a non-friend a win pays
  // 10, a draw 5, a loss −1/−2/−5 by stage.

  createWordRace: defineAction({
    description:
      "Creates a live word race for the signed-in account and returns its shareable 6-character code and id. visibility 'code' (default) keeps it private to the code; 'public' also lists it in the open-races lobby. The race waits in 'waiting' status until another student joins. Any still-waiting races the host created earlier are cancelled.",
    request: z.object({
      token: tokenField,
      visibility: z.enum(["code", "public"]).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), raceId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", raceId: null, code: null };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.wordRaces)
        .set({ status: "cancelled" })
        .where(and(eq(schema.wordRaces.hostUserId, user.id), eq(schema.wordRaces.status, "waiting")));
      const code = await makeWordRaceCode(ctx);
      const inserted = await db
        .insert(schema.wordRaces)
        .values({ code, seed: randomRaceSeed(), visibility: args.visibility ?? "code", hostUserId: user.id })
        .returning({ id: schema.wordRaces.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", raceId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: row.id, code };
    },
  }),

  quickWordRace: defineAction({
    description:
      "Pairs the signed-in student into a word race immediately: resumes their own waiting public race if they have one, otherwise joins the oldest waiting public race hosted by another student (the race starts at once), otherwise creates a new public waiting race for them.",
    request: z.object({ token: tokenField }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), raceId: z.number().nullable(), joined: z.boolean() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", raceId: null, joined: false };
      const db = ctx.db<typeof schema>();
      const waiting = await db
        .select()
        .from(schema.wordRaces)
        .where(and(eq(schema.wordRaces.status, "waiting"), eq(schema.wordRaces.visibility, "public")))
        .orderBy(schema.wordRaces.id);
      const fresh: WordRaceRow[] = [];
      for (const r of waiting) fresh.push(await finishWordRaceIfDone(ctx, r));
      const live = fresh.filter((r) => r.status === "waiting");
      const mine = live.find((r) => r.hostUserId === user.id);
      if (mine) return { ok: true, error: null, raceId: mine.id, joined: false };
      const other = live.find((r) => r.hostUserId !== user.id);
      if (other) {
        await db
          .update(schema.wordRaces)
          .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
          .where(eq(schema.wordRaces.id, other.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, raceId: other.id, joined: true };
      }
      const code = await makeWordRaceCode(ctx);
      const inserted = await db
        .insert(schema.wordRaces)
        .values({ code, seed: randomRaceSeed(), visibility: "public", hostUserId: user.id })
        .returning({ id: schema.wordRaces.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", raceId: null, joined: false };
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: row.id, joined: false };
    },
  }),

  joinWordRace: defineAction({
    description:
      "Joins a waiting word race by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized', 'race_not_found', 'race_own', 'race_full'.",
    request: z.object({
      token: tokenField,
      code: z.string().trim().min(4).max(8),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), raceId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", raceId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.code, args.code.toUpperCase())).limit(1);
      const race = rows[0];
      if (!race) return { ok: false, error: "race_not_found", raceId: null };
      if (race.hostUserId === user.id) return { ok: false, error: "race_own", raceId: null };
      const fresh = await finishWordRaceIfDone(ctx, race);
      if (fresh.status !== "waiting" || fresh.guestUserId !== null) return { ok: false, error: "race_full", raceId: null };
      await db
        .update(schema.wordRaces)
        .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
        .where(eq(schema.wordRaces.id, race.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: race.id };
    },
  }),

  listOpenWordRaces: defineAction({
    description:
      "Lists the open-races lobby: waiting public word races (newest first, max 20, stale ones settled on read) with the host's name and avatar. The caller's own entries are flagged so the UI can show them as waiting challenges instead of joinable ones.",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      races: z.array(
        z.object({
          id: z.number(),
          hostName: z.string(),
          hostAvatarPreset: z.string().nullable(),
          isMine: z.boolean(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, races: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.wordRaces)
        .where(and(eq(schema.wordRaces.status, "waiting"), eq(schema.wordRaces.visibility, "public")))
        .orderBy(desc(schema.wordRaces.id))
        .limit(30);
      const races = [];
      for (const r of rows) {
        const fresh = await finishWordRaceIfDone(ctx, r);
        if (fresh.status !== "waiting") continue;
        const host = await userRowById(ctx, fresh.hostUserId);
        if (!host) continue;
        races.push({
          id: fresh.id,
          hostName: host.name,
          hostAvatarPreset: host.avatarPreset,
          isMine: fresh.hostUserId === user.id,
          createdAt: fresh.createdAt.toISOString(),
        });
        if (races.length >= 20) break;
      }
      return { ok: true, races };
    },
  }),

  joinOpenWordRace: defineAction({
    description:
      "Joins a waiting public word race from the open-races lobby by its id and starts it immediately. Errors: 'unauthorized', 'race_not_found', 'race_own', 'race_full'.",
    request: z.object({
      token: tokenField,
      raceId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), raceId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", raceId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race) return { ok: false, error: "race_not_found", raceId: null };
      if (race.hostUserId === user.id) return { ok: false, error: "race_own", raceId: null };
      const fresh = await finishWordRaceIfDone(ctx, race);
      if (fresh.status !== "waiting" || fresh.guestUserId !== null) return { ok: false, error: "race_full", raceId: null };
      await db
        .update(schema.wordRaces)
        .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
        .where(eq(schema.wordRaces.id, race.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, raceId: race.id };
    },
  }),

  getWordRace: defineAction({
    description:
      "Returns the full live state of one word race for a participant (host or guest): status, both players' scores/correct/answered counts and avatars, the shared rounds (prompt word, direction and options — never which option is correct), the caller's own graded answers, and the winner once finished. Polling this is how the two clients stay in sync; it also closes the race when both players are done or the 5-minute cap passes, and cancels a waiting race older than 30 minutes.",
    request: z.object({
      token: tokenField,
      raceId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), race: wordRaceStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", race: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || (race.hostUserId !== user.id && race.guestUserId !== user.id)) {
        return { ok: false, error: "race_not_found", race: null };
      }
      return { ok: true, error: null, race: await toWordRaceState(ctx, race, user) };
    },
  }),

  submitWordRaceAnswer: defineAction({
    description:
      "Grades one word-race answer server-side (the answer key is re-derived from the race's seed): a correct answer earns 100 points plus a speed bonus of up to 50 that fades across the 10-second round limit; a wrong answer or a timeout (chosen = -1) earns 0. Each round can be answered once per player — a repeat submission returns the original grading. When this answer completes both players' rounds, the race finishes and the winner is decided (score, then correct count, then total answer time).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: tokenField,
      raceId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(WORD_RACE_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(120000),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      points: z.number(),
      myScore: z.number(),
      myAnswered: z.number(),
      raceFinished: z.boolean(),
      winner: z.enum(["me", "opponent", "draw"]).nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, raceFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || (race.hostUserId !== user.id && race.guestUserId !== user.id)) {
        return { ...fail, error: "race_not_found" };
      }
      if (race.status !== "active") return { ...fail, error: "race_not_active" };
      const isHost = race.hostUserId === user.id;
      const rounds = wordRaceRounds(race.seed);
      const round = rounds[args.qIndex];
      if (!round) return { ...fail, error: "race_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, WORD_RACE_SECONDS * 1000 + 5000));
      const existing = await db
        .select()
        .from(schema.wordRaceAnswers)
        .where(and(eq(schema.wordRaceAnswers.raceId, race.id), eq(schema.wordRaceAnswers.userId, user.id), eq(schema.wordRaceAnswers.qIndex, args.qIndex)))
        .limit(1);
      if (existing[0]) {
        const cur = await finishWordRaceIfDone(ctx, race);
        return {
          ok: true,
          error: null,
          correct: existing[0].correct === 1,
          correctAnswer: round.answer,
          points: existing[0].points,
          myScore: isHost ? cur.hostScore : cur.guestScore,
          myAnswered: isHost ? cur.hostAnswered : cur.guestAnswered,
          raceFinished: cur.status === "finished",
          winner: cur.status !== "finished" ? null : cur.winnerUserId === null ? ("draw" as const) : cur.winnerUserId === user.id ? ("me" as const) : ("opponent" as const),
        };
      }
      const correct = args.chosen === round.answer;
      const points = wordRacePointsFor(correct, elapsedMs);
      await db.insert(schema.wordRaceAnswers).values({
        raceId: race.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs,
      });
      // Recompute the player's counters from the stored answers rather
      // than incrementing the row read at the top: concurrent or
      // retried submissions can never lose an update, double-count, or
      // finish the race before both players truly answered everything.
      const myRows = await db
        .select()
        .from(schema.wordRaceAnswers)
        .where(and(eq(schema.wordRaceAnswers.raceId, race.id), eq(schema.wordRaceAnswers.userId, user.id)));
      const agg = {
        score: myRows.reduce((s, a) => s + a.points, 0),
        correct: myRows.reduce((s, a) => s + a.correct, 0),
        answered: myRows.length,
      };
      const patch = isHost
        ? { hostScore: agg.score, hostCorrect: agg.correct, hostAnswered: agg.answered }
        : { guestScore: agg.score, guestCorrect: agg.correct, guestAnswered: agg.answered };
      await db.update(schema.wordRaces).set(patch).where(eq(schema.wordRaces.id, race.id));
      const updatedRows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, race.id)).limit(1);
      const updated = updatedRows[0] ?? race;
      const finished = await finishWordRaceIfDone(ctx, updated);
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: round.answer,
        points,
        myScore: isHost ? finished.hostScore : finished.guestScore,
        myAnswered: isHost ? finished.hostAnswered : finished.guestAnswered,
        raceFinished: finished.status === "finished",
        winner: finished.status !== "finished" ? null : finished.winnerUserId === null ? ("draw" as const) : finished.winnerUserId === user.id ? ("me" as const) : ("opponent" as const),
      };
    },
  }),

  leaveWordRace: defineAction({
    description:
      "Leaves a word race: a host leaving a still-waiting race cancels it; a player leaving an active race forfeits — the race finishes at once with the other player as winner, whatever the current score. Leaving a finished/cancelled race is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: tokenField,
      raceId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, args.raceId)).limit(1);
      const race = rows[0];
      if (!race || (race.hostUserId !== user.id && race.guestUserId !== user.id)) {
        return { ok: false, error: "race_not_found" };
      }
      if (race.status === "waiting") {
        await db.update(schema.wordRaces).set({ status: "cancelled" }).where(eq(schema.wordRaces.id, race.id));
      } else if (race.status === "active") {
        const winner = race.hostUserId === user.id ? race.guestUserId : race.hostUserId;
        const finishedAt = new Date();
        await db
          .update(schema.wordRaces)
          .set({ status: "finished", winnerUserId: winner, finishedAt })
          .where(eq(schema.wordRaces.id, race.id));
        await awardWordRacePoints(ctx, { ...race, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getWordRaceHistory: defineAction({
    description:
      "Returns the signed-in account's most recent finished word races (up to 10): both scores, the opponent's name and whether the caller won, lost or drew — plus the caller's total race wins and their still-open race (waiting or active), if any, so the client can offer a resume entry.",
    request: z.object({ token: tokenField }),
    response: z.object({
      races: z.array(
        z.object({
          id: z.number(),
          myScore: z.number(),
          opponentScore: z.number(),
          opponentName: z.string(),
          result: z.enum(["win", "loss", "draw"]),
          finishedAt: z.string().nullable(),
        }),
      ),
      wins: z.number(),
      openRaceId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { races: [], wins: 0, openRaceId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.wordRaces)
        .where(eq(schema.wordRaces.status, "finished"))
        .orderBy(desc(schema.wordRaces.id));
      const mine = rows.filter((r) => r.hostUserId === user.id || r.guestUserId === user.id);
      const openRows = await db
        .select({ id: schema.wordRaces.id, hostUserId: schema.wordRaces.hostUserId, guestUserId: schema.wordRaces.guestUserId, status: schema.wordRaces.status })
        .from(schema.wordRaces)
        .orderBy(desc(schema.wordRaces.id));
      const openRace = openRows.find(
        (r) => (r.status === "waiting" || r.status === "active") && (r.hostUserId === user.id || r.guestUserId === user.id),
      );
      const userRows = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        openRaceId: openRace?.id ?? null,
        wins: mine.filter((r) => r.winnerUserId === user.id).length,
        races: mine.slice(0, 10).map((r) => {
          const isHost = r.hostUserId === user.id;
          const oppId = isHost ? r.guestUserId : r.hostUserId;
          return {
            id: r.id,
            myScore: isHost ? r.hostScore : r.guestScore,
            opponentScore: isHost ? r.guestScore : r.hostScore,
            opponentName: oppId !== null ? (nameOf.get(oppId) ?? "") : "",
            result: r.winnerUserId === null ? ("draw" as const) : r.winnerUserId === user.id ? ("win" as const) : ("loss" as const),
            finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
          };
        }),
      };
    },
  }),

  recordBoardGameResult: defineAction({
    description:
      "Records a finished board game played against the computer (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala, Dots & Boxes, Breakthrough, Ultimate Tic-Tac-Toe, Quoridor or Snakes & Ladders) for the signed-in account and awards its match points into the shared game-points/XP pool. The client reports only the game, the difficulty and the outcome (win/draw/loss); the points are computed on the server from the owner's scheme — the win follows the difficulty (easy 2, normal 4, hard 10), the draw follows the difficulty (1/2/5), and the loss follows the student's school stage (primary −1, preparatory −2, secondary −5). Returns the points awarded plus the account's new total points and level.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: tokenField,
      game: z.enum(BOARD_GAME_TYPES),
      difficulty: z.enum(["easy", "normal", "hard"]),
      outcome: z.enum(["win", "draw", "loss"]),
      durationSec: z.number().int().min(0).max(86400),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ pointsAwarded: z.number(), totalPoints: z.number(), level: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const points = diffMatchPoints(args.outcome, args.difficulty, user.stage);
      const pointsAwarded = await insertMatchPointsRow(ctx, user, {
        gameType: args.game,
        points,
        outcome: args.outcome,
        bankId: `board:${args.game}`,
        stage: "",
        grade: "",
        subject: "",
        durationSec: args.durationSec,
        localDate: args.localDate,
        ref: null,
      });
      const totalPoints = await totalGamePoints(ctx, user.id);
      ctx.invalidateQueries();
      return { pointsAwarded, totalPoints, level: effectiveLevel(user.levelOverride, totalPoints) };
    },
  }),

  // ================= online board games (ألعاب لوحية ضد أصدقاء) =================
  //
  // Real board games — chess, Connect Four, tic-tac-toe — played against
  // another student, mirroring the duel flow: the host creates a match
  // and shares its 6-character code, a friend joins with the code, and
  // both clients poll `getBoardMatch` (no sockets). Only the move list is
  // stored; every submitted move is validated server-side by replaying
  // the list through the full rules in server/src/boardgames.ts, so an
  // illegal move (wrong turn, impossible chess move, occupied cell…) is
  // rejected with `illegal_move` / `not_your_turn`. A player who leaves
  // an active match resigns it; a player whose turn has been idle for
  // over 15 minutes loses on time when the match is next read.

  createBoardMatch: defineAction({
    description:
      "Creates an online board-game match (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala, Dots & Boxes, Breakthrough, Ultimate Tic-Tac-Toe, Quoridor or Snakes & Ladders) for the signed-in account and returns its shareable 6-character code and id. The match waits in 'waiting' status until another student joins with the code. With visibility 'public' the waiting match is also listed in the platform's open-challenges lobby, where any signed-in student can challenge the host. Any still-waiting board matches the host created earlier are cancelled.",
    request: z.object({
      token: z.string().min(10).max(120),
      game: z.enum(BOARD_GAME_TYPES),
      visibility: z.enum(["code", "public"]).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), matchId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", matchId: null, code: null };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.boardMatches)
        .set({ status: "cancelled" })
        .where(and(eq(schema.boardMatches.hostUserId, user.id), eq(schema.boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db
        .insert(schema.boardMatches)
        .values({ code, game: args.game, hostUserId: user.id, visibility: args.visibility ?? "code" })
        .returning({ id: schema.boardMatches.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", matchId: null, code: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: row.id, code };
    },
  }),

  joinBoardMatch: defineAction({
    description:
      "Joins a waiting online board-game match by its 6-character code as the guest and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'match_not_found', 'match_own' (the host cannot join their own match), 'match_full' (already joined, started, finished or cancelled).",
    request: z.object({
      token: z.string().min(10).max(120),
      code: z.string().trim().min(4).max(10),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), matchId: z.number().nullable(), game: z.enum(BOARD_GAME_TYPES).nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", matchId: null, game: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.code, args.code.toUpperCase())).limit(1);
      const match = rows[0];
      if (!match) return { ok: false, error: "match_not_found", matchId: null, game: null };
      if (match.hostUserId === user.id) return { ok: false, error: "match_own", matchId: null, game: null };
      if (match.status !== "waiting" || match.guestUserId !== null) return { ok: false, error: "match_full", matchId: null, game: null };
      const now = new Date();
      await db
        .update(schema.boardMatches)
        .set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now })
        .where(eq(schema.boardMatches.id, match.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: match.id, game: match.game };
    },
  }),

  getBoardMatch: defineAction({
    description:
      "Returns the full live state of one online board-game match for a participant (host or guest): status, the game kind, both players' names/avatars, the complete move list (the position is replayed from it by the shared rules module), whose turn it is, the winner once finished, and the game/XP points the match awarded the caller. Polling this is how the two clients stay in sync; it also closes the match when a waiting match is over 30 minutes old (cancelled) or the player to move has been idle over 15 minutes (they lose on time).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), match: boardMatchStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", match: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || (match.hostUserId !== user.id && match.guestUserId !== user.id)) {
        return { ok: false, error: "match_not_found", match: null };
      }
      return { ok: true, error: null, match: await toBoardMatchState(ctx, match, user) };
    },
  }),

  submitBoardMove: defineAction({
    description:
      "Plays one move in an active online board-game match. The move is encoded per game (chess 'e2e4'/'e7e8q', Connect Four column '0'-'6', tic-tac-toe cell '0'-'8', checkers path '42-28-14', Othello cell '0'-'63' or 'pass', Gomoku cell '0'-'80', Mancala pit '0'-'5'/'7'-'12', Dots & Boxes edge '0'-'39') and validated server-side against the position replayed from the stored move list: it must be the caller's turn ('not_your_turn') and a fully legal move ('illegal_move'). When the move ends the game (checkmate, stalemate, four in a row, a completed line, a full board, a checkers side with no moves, an Othello board neither side can play on, five Gomoku stones in a row, a finished Mancala store count, a completed Dots & Boxes grid) the match finishes, the winner is recorded, and both players' match points are awarded under the online-match rule (a match between friends awards no points at all; against a non-friend a win pays a flat 10, a draw 5, and a loss −1/−2/−5 by school stage).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
      move: z.string().trim().min(1).max(40),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || (match.hostUserId !== user.id && match.guestUserId !== user.id)) {
        return { ok: false, error: "match_not_found" };
      }
      const settled = await settleBoardMatch(ctx, match);
      if (settled.status !== "active") return { ok: false, error: "match_not_active" };
      const moves = parseBoardMoves(settled.moves);
      const isHost = settled.hostUserId === user.id;
      const turn = boardSideToMove(settled.game, moves) ?? boardTurnOf(moves.length);
      if ((turn === "host") !== isHost) return { ok: false, error: "not_your_turn" };
      const applied = boardApplyEncoded(settled.game, moves, args.move);
      if (!applied) return { ok: false, error: "illegal_move" };
      const now = new Date();
      if (applied.over) {
        const winnerUserId = applied.winnerSide === "draw"
          ? null
          : applied.winnerSide === "host"
            ? settled.hostUserId
            : settled.guestUserId;
        await db
          .update(schema.boardMatches)
          .set({ moves: JSON.stringify(applied.moves), status: "finished", winnerUserId, updatedAt: now, finishedAt: now })
          .where(eq(schema.boardMatches.id, settled.id));
        await awardBoardMatchPoints(ctx, { ...settled, moves: JSON.stringify(applied.moves), status: "finished", winnerUserId, finishedAt: now });
      } else {
        await db
          .update(schema.boardMatches)
          .set({ moves: JSON.stringify(applied.moves), updatedAt: now })
          .where(eq(schema.boardMatches.id, settled.id));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  leaveBoardMatch: defineAction({
    description:
      "Leaves an online board-game match: a host leaving a still-waiting match cancels it; a player leaving an active match resigns — the match finishes at once with the other player as winner and both players' match points are awarded under the online-match rule (a match between friends awards no points at all; against a non-friend a win pays a flat 10, a draw 5, and a loss −1/−2/−5 by school stage). Leaving a finished/cancelled match is a no-op.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || (match.hostUserId !== user.id && match.guestUserId !== user.id)) {
        return { ok: false, error: "match_not_found" };
      }
      if (match.status === "waiting") {
        await db.update(schema.boardMatches).set({ status: "cancelled" }).where(eq(schema.boardMatches.id, match.id));
      } else if (match.status === "active") {
        const winner = match.hostUserId === user.id ? match.guestUserId : match.hostUserId;
        const finishedAt = new Date();
        await db
          .update(schema.boardMatches)
          .set({ status: "finished", winnerUserId: winner, finishedAt })
          .where(eq(schema.boardMatches.id, match.id));
        await awardBoardMatchPoints(ctx, { ...match, status: "finished", winnerUserId: winner, finishedAt });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getBoardMatchHistory: defineAction({
    description:
      "Returns the signed-in account's online board-game record: total wins, the most recent finished matches (up to 10: game kind, opponent name, win/loss/draw), and the caller's still-open match (waiting or active) with its game kind, so the client can offer a resume entry.",
    request: z.object({ token: tokenField }),
    response: z.object({
      matches: z.array(
        z.object({
          id: z.number(),
          game: z.enum(BOARD_GAME_TYPES),
          opponentName: z.string(),
          result: z.enum(["win", "loss", "draw"]),
          finishedAt: z.string().nullable(),
        }),
      ),
      wins: z.number(),
      openMatchId: z.number().nullable(),
      openMatchGame: z.enum(BOARD_GAME_TYPES).nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { matches: [], wins: 0, openMatchId: null, openMatchGame: null };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.boardMatches)
        .orderBy(desc(schema.boardMatches.id));
      const mine = rows.filter((m) => m.hostUserId === user.id || m.guestUserId === user.id);
      const finished = mine.filter((m) => m.status === "finished");
      const open = mine.find((m) => m.status === "waiting" || m.status === "active");
      const userRows = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      return {
        wins: finished.filter((m) => m.winnerUserId === user.id).length,
        openMatchId: open?.id ?? null,
        openMatchGame: open?.game ?? null,
        matches: finished.slice(0, 10).map((m) => {
          const oppId = m.hostUserId === user.id ? m.guestUserId : m.hostUserId;
          return {
            id: m.id,
            game: m.game,
            opponentName: oppId !== null ? (nameOf.get(oppId) ?? "") : "",
            result: m.winnerUserId === null ? ("draw" as const) : m.winnerUserId === user.id ? ("win" as const) : ("loss" as const),
            finishedAt: m.finishedAt ? m.finishedAt.toISOString() : null,
          };
        }),
      };
    },
  }),

  // ============ platform matchmaking (تحدي لاعبين على المنصة) ============
  //
  // Online play is not limited to friends with a code: a match created
  // as "public" is listed in the open-challenges lobby (listOpenMatches)
  // where any signed-in student can challenge its host (joinOpenMatch),
  // and quickBoardMatch pairs two students who are both looking for a
  // game right now — it joins the oldest waiting public match for the
  // game, or opens a new public waiting match when nobody is waiting.
  // Public matches are ordinary board matches in every other way: same
  // server-side move validation, same online-match points rule.

  quickBoardMatch: defineAction({
    description:
      "Finds the signed-in account an online opponent on the platform for one board game (chess, Connect Four, tic-tac-toe, checkers, Othello, Gomoku, Mancala or Dots & Boxes): if the caller already has a waiting public match for the game it is returned unchanged (matched=false); otherwise the oldest waiting public match hosted by another student is joined and starts at once (matched=true); if nobody is waiting, a new public waiting match is created for the caller (matched=false) and appears in the open-challenges lobby until another student joins it. Finished matches award points under the online-match rule: no points at all when the two players are friends; against a non-friend a win pays a flat 10, a draw 5, and a loss −1/−2/−5 by school stage.",
    request: z.object({
      token: z.string().min(10).max(120),
      game: z.enum(BOARD_GAME_TYPES),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), matchId: z.number().nullable(), matched: z.boolean() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", matchId: null, matched: false };
      const db = ctx.db<typeof schema>();
      // Resume my own still-waiting public match for this game.
      const mine = await db
        .select()
        .from(schema.boardMatches)
        .where(
          and(
            eq(schema.boardMatches.hostUserId, user.id),
            eq(schema.boardMatches.status, "waiting"),
            eq(schema.boardMatches.visibility, "public"),
            eq(schema.boardMatches.game, args.game),
          ),
        )
        .limit(1);
      if (mine[0]) {
        const settled = await settleBoardMatch(ctx, mine[0]);
        if (settled.status === "waiting") return { ok: true, error: null, matchId: settled.id, matched: false };
      }
      // Join the oldest waiting public match hosted by someone else.
      const candidates = await db
        .select()
        .from(schema.boardMatches)
        .where(
          and(
            eq(schema.boardMatches.status, "waiting"),
            eq(schema.boardMatches.visibility, "public"),
            eq(schema.boardMatches.game, args.game),
          ),
        )
        .orderBy(asc(schema.boardMatches.id))
        .limit(10);
      for (const cand of candidates) {
        if (cand.hostUserId === user.id) continue;
        const settled = await settleBoardMatch(ctx, cand);
        if (settled.status !== "waiting" || settled.guestUserId !== null) continue;
        const now = new Date();
        await db
          .update(schema.boardMatches)
          .set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now })
          .where(eq(schema.boardMatches.id, settled.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, matchId: settled.id, matched: true };
      }
      // Nobody waiting — open a public match of my own (this cancels my
      // other still-waiting matches, exactly like createBoardMatch).
      await db
        .update(schema.boardMatches)
        .set({ status: "cancelled" })
        .where(and(eq(schema.boardMatches.hostUserId, user.id), eq(schema.boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db
        .insert(schema.boardMatches)
        .values({ code, game: args.game, hostUserId: user.id, visibility: "public" })
        .returning({ id: schema.boardMatches.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", matchId: null, matched: false };
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: row.id, matched: false };
    },
  }),

  listOpenMatches: defineAction({
    description:
      "Lists the platform's open challenges: public board-game matches still waiting for an opponent, newest first (at most 20), each with its game, the host's name, avatar and school stage, and whether the caller is the host. Expired waiting matches are settled (cancelled) instead of listed. Signed-out callers get an empty list.",
    request: z.object({ token: tokenField }),
    response: z.object({
      entries: z.array(
        z.object({
          id: z.number(),
          game: z.enum(BOARD_GAME_TYPES),
          hostName: z.string(),
          hostAvatarPreset: z.string().nullable(),
          hostStage: z.string().nullable(),
          isMine: z.boolean(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { entries: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.boardMatches)
        .where(and(eq(schema.boardMatches.status, "waiting"), eq(schema.boardMatches.visibility, "public")))
        .orderBy(desc(schema.boardMatches.id))
        .limit(40);
      const userRows = await db
        .select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, stage: schema.users.stage })
        .from(schema.users);
      const byId = new Map(userRows.map((u) => [u.id, u]));
      const entries: {
        id: number;
        game: BoardGameType;
        hostName: string;
        hostAvatarPreset: string | null;
        hostStage: string | null;
        isMine: boolean;
        createdAt: string;
      }[] = [];
      for (const row of rows) {
        const settled = await settleBoardMatch(ctx, row);
        if (settled.status !== "waiting" || settled.guestUserId !== null) continue;
        const host = byId.get(settled.hostUserId);
        if (!host) continue;
        entries.push({
          id: settled.id,
          game: settled.game,
          hostName: host.name,
          hostAvatarPreset: host.avatarPreset,
          hostStage: host.stage,
          isMine: settled.hostUserId === user.id,
          createdAt: settled.createdAt.toISOString(),
        });
        if (entries.length >= 20) break;
      }
      return { entries };
    },
  }),

  joinOpenMatch: defineAction({
    description:
      "Joins one public waiting board-game match from the open-challenges lobby by its id and starts it immediately (status 'active'). Errors: 'unauthorized' (no account), 'match_not_found' (no such public match), 'match_own' (the host cannot join their own match), 'match_full' (already joined, started, finished or cancelled).",
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), matchId: z.number().nullable(), game: z.enum(BOARD_GAME_TYPES).nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", matchId: null, game: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || match.visibility !== "public") return { ok: false, error: "match_not_found", matchId: null, game: null };
      if (match.hostUserId === user.id) return { ok: false, error: "match_own", matchId: null, game: null };
      const settled = await settleBoardMatch(ctx, match);
      if (settled.status !== "waiting" || settled.guestUserId !== null) return { ok: false, error: "match_full", matchId: null, game: null };
      const now = new Date();
      await db
        .update(schema.boardMatches)
        .set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now })
        .where(eq(schema.boardMatches.id, settled.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, matchId: settled.id, game: settled.game };
    },
  }),

  // ================= admin panel (لوحة المدير) =================
  //
  // Every action in this section requires a signed-in account whose role
  // is "admin" (see requireAdmin). Non-admin callers get the same empty /
  // error shapes as signed-out callers — the panel simply does not exist
  // for them.

  adminOverview: defineAction({
    description:
      "Admin only: platform-wide totals for the admin panel — account counts by role, finished exams/practice sessions, answered questions, game results and points, total usage minutes, and the total recorded anti-cheat attempts (students leaving a running exam screen) — plus the 10 most recent sign-ups and the 10 most recent attempts across all accounts.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      totals: z.object({
        users: z.number(),
        students: z.number(),
        parents: z.number(),
        teachers: z.number(),
        admins: z.number(),
        banned: z.number(),
        attempts: z.number(),
        questionsAnswered: z.number(),
        gameResults: z.number(),
        gamePoints: z.number(),
        usageMinutes: z.number(),
        cheatAttempts: z.number(),
      }),
      recentUsers: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          identifier: z.string(),
          role: z.enum(["student", "parent", "teacher", "admin"]),
          createdAt: z.string(),
        }),
      ),
      recentAttempts: z.array(
        attemptSummarySchema.extend({ userName: z.string().nullable() }),
      ),
    }),
    async handler(ctx, args) {
      const empty = {
        totals: { users: 0, students: 0, parents: 0, teachers: 0, admins: 0, banned: 0, attempts: 0, questionsAnswered: 0, gameResults: 0, gamePoints: 0, usageMinutes: 0, cheatAttempts: 0 },
        recentUsers: [],
        recentAttempts: [],
      };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return empty;
      const db = ctx.db<typeof schema>();
      const userRows = await db.select().from(schema.users).orderBy(desc(schema.users.id));
      const attemptRows = await db.select().from(schema.attempts).orderBy(desc(schema.attempts.id));
      const gameRows = await db.select({ points: schema.gameResults.points }).from(schema.gameResults);
      const usageRows = await db.select({ minutes: schema.usageMinutes.minutes }).from(schema.usageMinutes);
      const cheatRows = await db.select({ id: schema.cheatEvents.id }).from(schema.cheatEvents);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const byRole = (r: UserRow["role"]) => userRows.filter((u) => u.role === r).length;
      return {
        totals: {
          users: userRows.length,
          students: byRole("student"),
          parents: byRole("parent"),
          teachers: byRole("teacher"),
          admins: byRole("admin"),
          banned: userRows.filter((u) => u.bannedAt).length,
          attempts: attemptRows.length,
          questionsAnswered: attemptRows.reduce((s, r) => s + r.total, 0),
          gameResults: gameRows.length,
          gamePoints: gameRows.reduce((s, r) => s + r.points, 0),
          usageMinutes: usageRows.reduce((s, r) => s + r.minutes, 0),
          cheatAttempts: cheatRows.length,
        },
        recentUsers: userRows.slice(0, 10).map((u) => ({
          id: u.id,
          name: u.name,
          identifier: u.identifier,
          role: u.role,
          createdAt: u.createdAt.toISOString(),
        })),
        recentAttempts: attemptRows.slice(0, 10).map((r) => ({
          ...toSummary(r),
          userName: r.userId !== null ? (nameOf.get(r.userId) ?? null) : null,
        })),
      };
    },
  }),


  // ================= admin-plus (10 new admin features) =================

  adminInsights: defineAction({
    description:
      "Admin only: the advanced admin dashboard in one call — live activity feed (newest sign-ups, attempts and game results), 14-day growth (new accounts + attempts per day), top students by points, per-subject attempts/accuracy, the weakest questions (most-missed, from real attempt detail), content-health counts, the admin audit log, scheduled announcements and the platform control state (maintenance banner + featured tools). Non-admins get isAdmin=false and empty lists.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      isAdmin: z.boolean(),
      feed: z.array(z.object({ kind: z.string(), text: z.string(), at: z.number() })),
      growth: z.array(z.object({ day: z.string(), users: z.number(), attempts: z.number() })),
      topStudents: z.array(z.object({ name: z.string(), grade: z.string().nullable(), points: z.number(), exams: z.number(), accuracy: z.number() })),
      subjects: z.array(z.object({ subject: z.string(), attempts: z.number(), accuracy: z.number() })),
      weakQuestions: z.array(z.object({ q: z.string(), subject: z.string(), seen: z.number(), wrong: z.number() })),
      health: z.object({ users: z.number(), attempts: z.number(), gameResults: z.number(), announcements: z.number(), facts: z.number(), contests: z.number(), cheatAttempts: z.number() }),
      audit: z.array(z.object({ at: z.number(), adminName: z.string(), action: z.string(), detail: z.string() })),
      scheduled: z.array(z.object({ id: z.number(), kind: z.string(), title: z.string(), publishAt: z.number(), targetGrade: z.string().nullable() })),
      control: z.object({ maintenanceOn: z.boolean(), maintenanceText: z.string(), featured: z.array(z.string()) }),
    }),
    async handler(ctx, args) {
      const empty = {
        isAdmin: false, feed: [], growth: [], topStudents: [], subjects: [], weakQuestions: [],
        health: { users: 0, attempts: 0, gameResults: 0, announcements: 0, facts: 0, contests: 0, cheatAttempts: 0 },
        audit: [], scheduled: [], control: blankControl(),
      };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return empty;
      const scheduled = await materializeScheduled(ctx);
      const db = ctx.db<typeof schema>();
      const [userRows, attemptRows, gameRows, annRows, factRows, cheatRows] = await Promise.all([
        db.select().from(schema.users).orderBy(desc(schema.users.id)),
        db.select().from(schema.attempts).orderBy(desc(schema.attempts.id)),
        db.select().from(schema.gameResults).orderBy(desc(schema.gameResults.id)).limit(5000),
        db.select({ id: schema.announcements.id, kind: schema.announcements.kind }).from(schema.announcements),
        db.select({ id: schema.curriculumFacts.id }).from(schema.curriculumFacts),
        db.select({ id: schema.cheatEvents.id }).from(schema.cheatEvents),
      ]);
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const feed = [
        ...userRows.slice(0, 8).map((u) => ({ kind: "user", text: u.name, at: u.createdAt.getTime() })),
        ...attemptRows.slice(0, 12).map((a) => ({
          kind: "attempt",
          text: `${a.userId !== null ? (nameOf.get(a.userId) ?? "") : ""} · ${a.subject} · ${a.correct}/${a.total}`,
          at: a.createdAt.getTime(),
        })),
        ...gameRows.slice(0, 8).map((g) => ({
          kind: "game",
          text: `${g.userId !== null ? (nameOf.get(g.userId) ?? "") : ""} · ${g.gameType} · ${g.points}`,
          at: g.createdAt.getTime(),
        })),
      ].sort((a, b) => b.at - a.at).slice(0, 20);
      const growth: { day: string; users: number; attempts: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const day = d.toISOString().slice(0, 10);
        growth.push({
          day,
          users: userRows.filter((u) => u.createdAt.toISOString().slice(0, 10) === day).length,
          attempts: attemptRows.filter((a) => a.createdAt.toISOString().slice(0, 10) === day).length,
        });
      }
      const pointsOf = new Map<number, number>();
      for (const g of gameRows) if (g.userId !== null) pointsOf.set(g.userId, (pointsOf.get(g.userId) ?? 0) + g.points);
      const examsOf = new Map<number, { n: number; correct: number; total: number }>();
      for (const a of attemptRows) {
        if (a.userId === null) continue;
        const cur = examsOf.get(a.userId) ?? { n: 0, correct: 0, total: 0 };
        cur.n += 1; cur.correct += a.correct; cur.total += a.total;
        examsOf.set(a.userId, cur);
      }
      const topStudents = userRows
        .filter((u) => u.role === "student")
        .map((u) => {
          const e = examsOf.get(u.id) ?? { n: 0, correct: 0, total: 0 };
          return {
            name: u.name, grade: u.grade, points: pointsOf.get(u.id) ?? 0, exams: e.n,
            accuracy: e.total > 0 ? Math.round((e.correct / e.total) * 1000) / 10 : 0,
          };
        })
        .sort((a, b) => b.points - a.points).slice(0, 10);
      const subjMap = new Map<string, { attempts: number; correct: number; total: number }>();
      for (const a of attemptRows) {
        const cur = subjMap.get(a.subject) ?? { attempts: 0, correct: 0, total: 0 };
        cur.attempts += 1; cur.correct += a.correct; cur.total += a.total;
        subjMap.set(a.subject, cur);
      }
      const subjects = [...subjMap.entries()]
        .map(([subject, v]) => ({ subject, attempts: v.attempts, accuracy: v.total > 0 ? Math.round((v.correct / v.total) * 1000) / 10 : 0 }))
        .sort((a, b) => b.attempts - a.attempts).slice(0, 12);
      const weakMap = new Map<string, { q: string; subject: string; seen: number; wrong: number }>();
      for (const a of attemptRows.slice(0, 400)) {
        let detail: { q?: unknown; answer?: unknown; chosen?: unknown }[] = [];
        try { const parsed: unknown = JSON.parse(a.detail); if (Array.isArray(parsed)) detail = parsed as typeof detail; } catch { /* skip */ }
        for (const item of detail) {
          if (typeof item.q !== "string" || typeof item.answer !== "number") continue;
          const key = `${a.subject}|${item.q}`;
          const cur = weakMap.get(key) ?? { q: item.q.slice(0, 160), subject: a.subject, seen: 0, wrong: 0 };
          cur.seen += 1;
          if (item.chosen !== item.answer) cur.wrong += 1;
          weakMap.set(key, cur);
        }
      }
      const weakQuestions = [...weakMap.values()]
        .filter((w) => w.wrong > 0)
        .sort((a, b) => b.wrong / Math.max(1, b.seen) - a.wrong / Math.max(1, a.seen) || b.wrong - a.wrong)
        .slice(0, 10);
      const [audit, control] = await Promise.all([
        readAdminJson<AdminAuditEntry[]>(ctx, "admin.audit", []),
        readAdminJson<AdminControl>(ctx, "admin.control", blankControl()),
      ]);
      return {
        isAdmin: true, feed, growth, topStudents, subjects, weakQuestions,
        health: {
          users: userRows.length, attempts: attemptRows.length, gameResults: gameRows.length,
          announcements: annRows.length, facts: factRows.length,
          contests: annRows.filter((a) => a.kind === "contest").length,
          cheatAttempts: cheatRows.length,
        },
        audit: audit.slice(0, 30),
        scheduled: scheduled.map((a) => ({ id: a.id, kind: a.kind, title: a.title, publishAt: a.publishAt, targetGrade: a.targetGrade })),
        control: { maintenanceOn: Boolean(control.maintenanceOn), maintenanceText: String(control.maintenanceText ?? ""), featured: Array.isArray(control.featured) ? control.featured.slice(0, 12) : [] },
      };
    },
  }),

  adminBulkPoints: defineAction({
    description:
      "Admin only: grants (positive amount) or deducts (negative) points for a whole segment at once — every account matching the role and/or grade filter (null = all) — as one 'admin' row per account in the shared points pool, so levels, ranks and leaderboards move at once. Banned accounts are skipped. Returns how many accounts were affected. Logged in the admin audit log.",
    request: z.object({
      token: z.string().min(10).max(120),
      role: z.enum(["student", "parent", "teacher", "admin"]).nullable(),
      grade: z.string().max(20).nullable(),
      amount: z.number().int().min(-10000).max(10000),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), affected: z.number() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", affected: 0 };
      if (args.amount === 0) return { ok: false, error: "invalid_amount", affected: 0 };
      const db = ctx.db<typeof schema>();
      const userRows = await db.select().from(schema.users);
      const targets = userRows.filter((u) =>
        !u.bannedAt &&
        (args.role === null || u.role === args.role) &&
        (args.grade === null || u.grade === args.grade));
      const today = new Date().toISOString().slice(0, 10);
      for (const u of targets) {
        await db.insert(schema.gameResults).values({
          userId: u.id, gameType: "admin", bankId: "admin", stage: u.stage ?? "",
          grade: u.grade ?? "", subject: "admin", points: args.amount,
          correct: 0, total: 0, durationSec: 0, localDate: today,
        });
      }
      await logAdminAudit(ctx, admin, "bulk_points", `${args.amount} × ${targets.length} (${args.role ?? "all"}/${args.grade ?? "all"})`);
      ctx.invalidateQueries();
      return { ok: true, error: null, affected: targets.length };
    },
  }),

  adminExportUsers: defineAction({
    description:
      "Admin only: exports the accounts matching a role/grade segment (null = all) with their activity totals (exams, accuracy, points, usage minutes) so the panel can download them as CSV. Logged in the admin audit log.",
    request: z.object({
      token: z.string().min(10).max(120),
      role: z.enum(["student", "parent", "teacher", "admin"]).nullable(),
      grade: z.string().max(20).nullable(),
    }),
    response: z.object({
      ok: z.boolean(),
      users: z.array(z.object({
        name: z.string(), identifier: z.string(), role: z.string(),
        stage: z.string().nullable(), grade: z.string().nullable(),
        exams: z.number(), accuracy: z.number(), points: z.number(),
        usageMinutes: z.number(), joinedAt: z.string(), banned: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, users: [] };
      const db = ctx.db<typeof schema>();
      const [userRows, attemptRows, gameRows, usageRows] = await Promise.all([
        db.select().from(schema.users).orderBy(desc(schema.users.id)),
        db.select().from(schema.attempts),
        db.select().from(schema.gameResults).limit(20000),
        db.select().from(schema.usageMinutes),
      ]);
      const agg = new Map<number, { exams: number; correct: number; total: number; points: number; usage: number }>();
      const bump = (id: number | null) => {
        if (id === null) return null;
        const cur = agg.get(id) ?? { exams: 0, correct: 0, total: 0, points: 0, usage: 0 };
        agg.set(id, cur);
        return cur;
      };
      for (const a of attemptRows) { const c = bump(a.userId); if (c) { c.exams += 1; c.correct += a.correct; c.total += a.total; } }
      for (const g of gameRows) { const c = bump(g.userId); if (c) c.points += g.points; }
      for (const u of usageRows) { const c = bump(u.userId); if (c) c.usage += u.minutes; }
      const users = userRows
        .filter((u) => (args.role === null || u.role === args.role) && (args.grade === null || u.grade === args.grade))
        .slice(0, 1000)
        .map((u) => {
          const c = agg.get(u.id) ?? { exams: 0, correct: 0, total: 0, points: 0, usage: 0 };
          return {
            name: u.name, identifier: u.identifier, role: u.role, stage: u.stage, grade: u.grade,
            exams: c.exams, accuracy: c.total > 0 ? Math.round((c.correct / c.total) * 1000) / 10 : 0,
            points: c.points, usageMinutes: c.usage, joinedAt: u.createdAt.toISOString(), banned: Boolean(u.bannedAt),
          };
        });
      await logAdminAudit(ctx, admin, "export_users", `${users.length} (${args.role ?? "all"}/${args.grade ?? "all"})`);
      return { ok: true, users };
    },
  }),

  adminSetPlatformControl: defineAction({
    description:
      "Admin only: sets the platform control state — the maintenance banner (on/off + its text, shown to every visitor) and the featured-tools list (shown as a highlighted strip). Logged in the admin audit log.",
    request: z.object({
      token: z.string().min(10).max(120),
      maintenanceOn: z.boolean(),
      maintenanceText: z.string().max(300),
      featured: z.array(z.string().min(1).max(60)).max(12),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized" };
      await writeAdminJson(ctx, "admin.control", {
        maintenanceOn: args.maintenanceOn, maintenanceText: args.maintenanceText.trim(), featured: args.featured,
      } satisfies AdminControl);
      await logAdminAudit(ctx, admin, "platform_control", `maintenance=${args.maintenanceOn ? "on" : "off"} featured=${args.featured.length}`);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getPlatformBanner: defineAction({
    description:
      "Returns the public platform banner state set by the admin: whether the maintenance banner is on (with its text) and the featured-tools list. Safe for signed-out visitors.",
    request: z.object({}),
    response: z.object({ maintenanceOn: z.boolean(), maintenanceText: z.string(), featured: z.array(z.string()) }),
    async handler(ctx) {
      const control = await readAdminJson<AdminControl>(ctx, "admin.control", blankControl());
      return {
        maintenanceOn: Boolean(control.maintenanceOn),
        maintenanceText: String(control.maintenanceText ?? ""),
        featured: Array.isArray(control.featured) ? control.featured.slice(0, 12) : [],
      };
    },
  }),

  adminScheduleAnnouncement: defineAction({
    description:
      "Admin only: schedules an announcement or contest to publish itself at a future time (publishAt, epoch ms). When the time comes it is materialized into a real announcement the next time announcements are read. Logged in the admin audit log.",
    request: z.object({
      token: z.string().min(10).max(120),
      kind: z.enum(["announcement", "contest"]),
      title: z.string().trim().min(1).max(160),
      body: z.string().trim().min(1).max(2000),
      prize: z.string().max(200).nullable(),
      targetGrade: z.string().max(20).nullable(),
      publishAt: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), id: z.number().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", id: null };
      const scheduled = await readAdminJson<ScheduledAnnouncement[]>(ctx, "admin.scheduled", []);
      const id = Date.now();
      scheduled.push({
        id, kind: args.kind, title: args.title, body: args.body, prize: args.prize,
        targetGrade: args.targetGrade, endsAt: null, publishAt: args.publishAt,
        createdByUserId: admin.id,
      });
      await writeAdminJson(ctx, "admin.scheduled", scheduled.slice(-50));
      await logAdminAudit(ctx, admin, "schedule_announcement", args.title);
      ctx.invalidateQueries();
      return { ok: true, error: null, id };
    },
  }),

  adminCancelScheduled: defineAction({
    description: "Admin only: cancels one scheduled announcement before it publishes. Logged in the admin audit log.",
    request: z.object({ token: z.string().min(10).max(120), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized" };
      const scheduled = await readAdminJson<ScheduledAnnouncement[]>(ctx, "admin.scheduled", []);
      await writeAdminJson(ctx, "admin.scheduled", scheduled.filter((a) => a.id !== args.id));
      await logAdminAudit(ctx, admin, "cancel_scheduled", String(args.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  // ================= admin command center (10 more admin powers) =================

  adminCommandCenter: defineAction({
    description:
      "Admin only: the second-wave admin command center in one call, computed from real platform data — smart insights report (growth trend, weakest subject, inactivity, risk and cheating signals as localizable codes), at-risk/churn students (inactive or low-accuracy), cheating-pattern suspects (anti-cheat events + implausibly fast near-perfect attempts), the live tournament with its real leaderboard, reward-economy distribution (median/p90/max, points issued by source), per grade-subject attempt matrix for content-gap finding, the A/B announcement test state and results, school/class groups with member points, backup snapshots, and a live system-health probe (Supabase Auth/tables + last activity). Non-admins get isAdmin=false and empty lists.",
    request: z.object({ token: z.string().min(10).max(120) }),
    privileged: [PrivilegedContracts.supabaseStatus],
    response: z.object({
      isAdmin: z.boolean(),
      insights: z.array(opsRowSchema),
      atRisk: z.array(opsRowSchema),
      cheating: z.array(opsRowSchema),
      tournament: opsRowSchema.nullable(),
      tournamentBoard: z.array(opsRowSchema),
      economy: opsRowSchema,
      matrix: z.array(opsRowSchema),
      abTest: opsRowSchema.nullable(),
      groups: z.array(opsRowSchema),
      students: z.array(opsRowSchema),
      backups: z.array(opsRowSchema),
      health: opsRowSchema,
    }),
    async handler(ctx, args) {
      const empty = {
        isAdmin: false, insights: [] as OpsRow[], atRisk: [] as OpsRow[], cheating: [] as OpsRow[],
        tournament: null, tournamentBoard: [] as OpsRow[], economy: {} as OpsRow,
        matrix: [] as OpsRow[], abTest: null, groups: [] as OpsRow[], students: [] as OpsRow[],
        backups: [] as OpsRow[], health: {} as OpsRow,
      };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return empty;
      const db = ctx.db<typeof schema>();
      const [userRows, attemptRows, gameRows, cheatRows] = await Promise.all([
        db.select().from(schema.users).orderBy(desc(schema.users.id)),
        db.select().from(schema.attempts).orderBy(desc(schema.attempts.id)).limit(20000),
        db.select().from(schema.gameResults).orderBy(desc(schema.gameResults.id)).limit(20000),
        db.select().from(schema.cheatEvents).orderBy(desc(schema.cheatEvents.id)).limit(5000),
      ]);
      const now = Date.now();
      const day = 86400000;
      const nameOf = new Map(userRows.map((u) => [u.id, u.name]));
      const gradeOf = new Map(userRows.map((u) => [u.id, u.grade]));
      const pointsOf = new Map<number, number>();
      const issuedBy = new Map<string, number>();
      for (const g of gameRows) {
        if (g.userId !== null) pointsOf.set(g.userId, (pointsOf.get(g.userId) ?? 0) + g.points);
        issuedBy.set(g.gameType, (issuedBy.get(g.gameType) ?? 0) + g.points);
      }
      const perUser = new Map<number, { exams: number; correct: number; total: number; lastAt: number }>();
      const matrixMap = new Map<string, { grade: string; subject: string; attempts: number; correct: number; total: number }>();
      const subjMap = new Map<string, { attempts: number; correct: number; total: number }>();
      for (const a of attemptRows) {
        if (a.userId !== null) {
          const cur = perUser.get(a.userId) ?? { exams: 0, correct: 0, total: 0, lastAt: 0 };
          cur.exams += 1; cur.correct += a.correct; cur.total += a.total;
          cur.lastAt = Math.max(cur.lastAt, a.createdAt.getTime());
          perUser.set(a.userId, cur);
        }
        const mk = `${a.grade}|${a.subject}`;
        const m = matrixMap.get(mk) ?? { grade: a.grade, subject: a.subject, attempts: 0, correct: 0, total: 0 };
        m.attempts += 1; m.correct += a.correct; m.total += a.total;
        matrixMap.set(mk, m);
        const s = subjMap.get(a.subject) ?? { attempts: 0, correct: 0, total: 0 };
        s.attempts += 1; s.correct += a.correct; s.total += a.total;
        subjMap.set(a.subject, s);
      }
      const students = userRows.filter((u) => u.role === "student" && !u.bannedAt);
      // At-risk / churn: inactive 7+ days (or never started after 3 days),
      // or accuracy under 50% across 3+ exams. Risk score sorts worst first.
      const atRisk: OpsRow[] = students.map((u) => {
        const p = perUser.get(u.id);
        const lastAt = p?.lastAt ?? 0;
        const idleDays = lastAt ? Math.floor((now - lastAt) / day) : Math.floor((now - u.createdAt.getTime()) / day);
        const accuracy = p && p.total > 0 ? Math.round((p.correct / p.total) * 1000) / 10 : 0;
        const neverStarted = !p && now - u.createdAt.getTime() > 3 * day;
        const inactive = Boolean(p) && idleDays >= 7;
        const struggling = Boolean(p) && (p?.exams ?? 0) >= 3 && accuracy < 50;
        const risk = (neverStarted ? 40 : 0) + (inactive ? Math.min(40, idleDays) : 0) + (struggling ? 30 : 0);
        return {
          id: u.id, name: u.name, grade: u.grade, exams: p?.exams ?? 0, accuracy,
          idleDays, points: pointsOf.get(u.id) ?? 0, risk,
          reason: neverStarted ? "never" : inactive && struggling ? "both" : inactive ? "inactive" : struggling ? "struggling" : "",
        } satisfies OpsRow;
      }).filter((r) => Number(r.risk) > 0).sort((a, b) => Number(b.risk) - Number(a.risk)).slice(0, 30);
      // Cheating patterns: recorded anti-cheat events + near-perfect
      // attempts finished implausibly fast (under 2s per question).
      const cheatOf = new Map<number, number>();
      for (const c of cheatRows) cheatOf.set(c.userId, (cheatOf.get(c.userId) ?? 0) + 1);
      const fastOf = new Map<number, number>();
      for (const a of attemptRows) {
        if (a.userId !== null && a.total >= 10 && a.scorePct >= 95 && a.durationSec > 0 && a.durationSec <= a.total * 2) {
          fastOf.set(a.userId, (fastOf.get(a.userId) ?? 0) + 1);
        }
      }
      const cheating: OpsRow[] = [...new Set([...cheatOf.keys(), ...fastOf.keys()])].map((id) => ({
        id, name: nameOf.get(id) ?? "", grade: gradeOf.get(id) ?? null,
        cheatEvents: cheatOf.get(id) ?? 0, fastPerfect: fastOf.get(id) ?? 0,
        score: (cheatOf.get(id) ?? 0) * 2 + (fastOf.get(id) ?? 0) * 3,
      } satisfies OpsRow)).sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 20);
      // Smart insights (codes + values; the client localizes ar/en).
      const last7 = attemptRows.filter((a) => now - a.createdAt.getTime() < 7 * day).length;
      const prev7 = attemptRows.filter((a) => { const t = now - a.createdAt.getTime(); return t >= 7 * day && t < 14 * day; }).length;
      const weakSubj = [...subjMap.entries()].filter(([, v]) => v.attempts >= 3)
        .sort((a, b) => a[1].correct / Math.max(1, a[1].total) - b[1].correct / Math.max(1, b[1].total))[0];
      const topSubj = [...subjMap.entries()].sort((a, b) => b[1].attempts - a[1].attempts)[0];
      const inactiveCount = students.filter((u) => {
        const p = perUser.get(u.id);
        return !p || now - p.lastAt > 7 * day;
      }).length;
      const insights: OpsRow[] = [
        { code: "growth", value: last7, value2: prev7, subject: null },
        ...(weakSubj ? [{ code: "weak_subject", value: Math.round((weakSubj[1].correct / Math.max(1, weakSubj[1].total)) * 1000) / 10, value2: weakSubj[1].attempts, subject: weakSubj[0] } satisfies OpsRow] : []),
        ...(topSubj ? [{ code: "top_subject", value: topSubj[1].attempts, value2: 0, subject: topSubj[0] } satisfies OpsRow] : []),
        { code: "inactive", value: inactiveCount, value2: students.length, subject: null },
        { code: "at_risk", value: atRisk.length, value2: 0, subject: null },
        { code: "cheating", value: cheating.length, value2: cheatRows.length, subject: null },
      ];
      // Economy distribution over students.
      const pts = students.map((u) => pointsOf.get(u.id) ?? 0).sort((a, b) => a - b);
      const pct = (q: number) => (pts.length ? pts[Math.min(pts.length - 1, Math.floor(q * pts.length))] ?? 0 : 0);
      const economyState = await readAdminJson<AdminEconomy>(ctx, "admin.economy", { floorGrant: 0, updatedAt: 0 });
      const topSource = [...issuedBy.entries()].sort((a, b) => b[1] - a[1])[0];
      const economy: OpsRow = {
        students: students.length, totalIssued: gameRows.reduce((s, g) => s + g.points, 0),
        median: pct(0.5), p90: pct(0.9), max: pts.length ? pts[pts.length - 1] ?? 0 : 0,
        belowMedian: pts.filter((p) => p < pct(0.5)).length,
        topSource: topSource?.[0] ?? "", topSourcePoints: topSource?.[1] ?? 0,
        floorGrant: economyState.floorGrant, updatedAt: economyState.updatedAt,
      };
      // Tournament + real leaderboard from attempts inside its window.
      const tournament = await readAdminJson<AdminTournament | null>(ctx, "admin.tournament", null);
      const boardMap = new Map<number, { correct: number; exams: number }>();
      if (tournament) {
        for (const a of attemptRows) {
          const t = a.createdAt.getTime();
          if (a.userId === null || t < tournament.startsAt || t > tournament.endsAt) continue;
          if (tournament.grade && a.grade !== tournament.grade) continue;
          if (tournament.subject && a.subject !== tournament.subject) continue;
          const cur = boardMap.get(a.userId) ?? { correct: 0, exams: 0 };
          cur.correct += a.correct; cur.exams += 1;
          boardMap.set(a.userId, cur);
        }
      }
      const tournamentBoard: OpsRow[] = [...boardMap.entries()]
        .map(([id, v]) => ({ id, name: nameOf.get(id) ?? "", grade: gradeOf.get(id) ?? null, correct: v.correct, exams: v.exams } satisfies OpsRow))
        .sort((a, b) => Number(b.correct) - Number(a.correct)).slice(0, 10);
      const abTest = await readAdminJson<AdminAbTest | null>(ctx, "admin.abtest", null);
      const groupRows = await readAdminJson<AdminGroup[]>(ctx, "admin.groups", []);
      const groups: OpsRow[] = groupRows.map((g) => ({
        id: g.id, name: g.name, school: g.school, grade: g.grade,
        members: g.members.length,
        memberIds: g.members.join(","),
        memberNames: g.members.map((id) => nameOf.get(id) ?? "").filter(Boolean).join("، "),
        points: g.members.reduce((s, id) => s + (pointsOf.get(id) ?? 0), 0),
      } satisfies OpsRow));
      const backups = await readAdminJson<AdminBackup[]>(ctx, "admin.backups", []);
      let authOk = false; let tablesOk = false; let healthError: string | null = "supabase_unreachable";
      try {
        const status = await ctx.executePrivileged(PrivilegedContracts.supabaseStatus, {});
        authOk = status.authOk; tablesOk = status.tablesOk; healthError = status.error;
      } catch { /* unreachable defaults stay */ }
      const lastActivityAt = Math.max(
        attemptRows[0]?.createdAt.getTime() ?? 0,
        gameRows[0]?.createdAt.getTime() ?? 0,
        userRows[0]?.createdAt.getTime() ?? 0,
      );
      return {
        isAdmin: true, insights, atRisk, cheating,
        tournament: tournament ? { ...tournament } satisfies OpsRow : null,
        tournamentBoard, economy,
        matrix: [...matrixMap.values()].map((m) => ({
          grade: m.grade, subject: m.subject, attempts: m.attempts,
          accuracy: m.total > 0 ? Math.round((m.correct / m.total) * 1000) / 10 : 0,
        } satisfies OpsRow)),
        abTest: abTest ? { ...abTest } satisfies OpsRow : null,
        groups,
        students: students.slice(0, 300).map((u) => ({ id: u.id, name: u.name, grade: u.grade } satisfies OpsRow)),
        backups: backups.map((b) => ({ id: b.id, at: b.at, label: b.label, snapshot: b.snapshot } satisfies OpsRow)),
        health: {
          edition: "server", supabaseUrl: SUPABASE_URL, authOk, tablesOk, error: healthError,
          users: userRows.length, attempts: attemptRows.length, gameResults: gameRows.length,
          cheatEvents: cheatRows.length, lastActivityAt, checkedAt: now,
          lastBackupAt: backups[0]?.at ?? 0,
        } satisfies OpsRow,
      };
    },
  }),

  adminOpsAction: defineAction({
    description:
      "Admin only: performs one second-wave command-center operation — tournament_start / tournament_end / tournament_award (top 3 split the prize as real points), economy_rebalance (grant points to every student below the median), atrisk_grant (encouragement points to chosen at-risk students), ab_create / ab_end (A/B announcement test), group_create / group_add / group_remove / group_delete / group_grant (school/class groups), backup_create / backup_restore / backup_delete (snapshot of admin control, scheduled items, groups, tournament, A/B test and economy policy). Every operation is audit-logged.",
    request: z.object({
      token: z.string().min(10).max(120),
      op: z.enum([
        "tournament_start", "tournament_end", "tournament_award", "economy_rebalance",
        "atrisk_grant", "ab_create", "ab_end", "group_create", "group_add", "group_remove",
        "group_delete", "group_grant", "backup_create", "backup_restore", "backup_delete",
      ]),
      payload: z.string().max(6000),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), affected: z.number() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", affected: 0 };
      const p = parseOpsPayload(args.payload);
      const db = ctx.db<typeof schema>();
      const today = new Date().toISOString().slice(0, 10);
      const grant = async (userId: number, amount: number, subject: string) => {
        const rows = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
        const u = rows[0];
        if (!u || u.bannedAt || amount === 0) return false;
        await db.insert(schema.gameResults).values({
          userId, gameType: "admin", bankId: "admin", stage: u.stage ?? "",
          grade: u.grade ?? "", subject, points: amount, correct: 0, total: 0,
          durationSec: 0, localDate: today,
        });
        return true;
      };
      let affected = 0;
      if (args.op === "tournament_start") {
        const title = opsStr(p.title, 120);
        if (!title) return { ok: false, error: "invalid_title", affected: 0 };
        const hours = Math.min(720, Math.max(1, opsNum(p.hours) || 48));
        await writeAdminJson(ctx, "admin.tournament", {
          id: Date.now(), title,
          grade: opsStr(p.grade, 20) || null, subject: opsStr(p.subject, 30) || null,
          prize: Math.min(100000, Math.max(0, Math.trunc(opsNum(p.prize)))),
          startsAt: Date.now(), endsAt: Date.now() + hours * 3600000,
          active: true, awarded: false,
        } satisfies AdminTournament);
        affected = 1;
      } else if (args.op === "tournament_end") {
        const t = await readAdminJson<AdminTournament | null>(ctx, "admin.tournament", null);
        if (t) { t.active = false; t.endsAt = Math.min(t.endsAt, Date.now()); await writeAdminJson(ctx, "admin.tournament", t); affected = 1; }
      } else if (args.op === "tournament_award") {
        const t = await readAdminJson<AdminTournament | null>(ctx, "admin.tournament", null);
        if (!t || t.awarded || t.prize <= 0) return { ok: false, error: "nothing_to_award", affected: 0 };
        const attemptRows = await db.select().from(schema.attempts).orderBy(desc(schema.attempts.id)).limit(20000);
        const board = new Map<number, number>();
        for (const a of attemptRows) {
          const at = a.createdAt.getTime();
          if (a.userId === null || at < t.startsAt || at > t.endsAt) continue;
          if (t.grade && a.grade !== t.grade) continue;
          if (t.subject && a.subject !== t.subject) continue;
          board.set(a.userId, (board.get(a.userId) ?? 0) + a.correct);
        }
        const top = [...board.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
        const shares = [1, 0.5, 0.25];
        for (let i = 0; i < top.length; i++) {
          const entry = top[i];
          if (entry && await grant(entry[0], Math.round(t.prize * (shares[i] ?? 0)), "tournament")) affected += 1;
        }
        t.awarded = true; t.active = false;
        await writeAdminJson(ctx, "admin.tournament", t);
      } else if (args.op === "economy_rebalance") {
        const amount = Math.min(10000, Math.max(1, Math.trunc(opsNum(p.amount) || 50)));
        const [userRows, gameRows] = await Promise.all([
          db.select().from(schema.users), db.select().from(schema.gameResults).limit(20000),
        ]);
        const pointsOf = new Map<number, number>();
        for (const g of gameRows) if (g.userId !== null) pointsOf.set(g.userId, (pointsOf.get(g.userId) ?? 0) + g.points);
        const studs = userRows.filter((u) => u.role === "student" && !u.bannedAt);
        const pts = studs.map((u) => pointsOf.get(u.id) ?? 0).sort((a, b) => a - b);
        const median = pts.length ? pts[Math.floor(pts.length / 2)] ?? 0 : 0;
        for (const u of studs) {
          if ((pointsOf.get(u.id) ?? 0) < median && await grant(u.id, amount, "economy")) affected += 1;
        }
        await writeAdminJson(ctx, "admin.economy", { floorGrant: amount, updatedAt: Date.now() } satisfies AdminEconomy);
      } else if (args.op === "atrisk_grant") {
        const amount = Math.min(10000, Math.max(1, Math.trunc(opsNum(p.amount) || 30)));
        for (const id of opsIds(p.ids)) if (await grant(id, amount, "encouragement")) affected += 1;
      } else if (args.op === "ab_create") {
        const titleA = opsStr(p.titleA, 160); const titleB = opsStr(p.titleB, 160);
        if (!titleA || !titleB) return { ok: false, error: "invalid_titles", affected: 0 };
        await writeAdminJson(ctx, "admin.abtest", {
          id: Date.now(), titleA, titleB,
          bodyA: opsStr(p.bodyA, 500), bodyB: opsStr(p.bodyB, 500),
          active: true, viewsA: 0, viewsB: 0, clicksA: 0, clicksB: 0, createdAt: Date.now(),
        } satisfies AdminAbTest);
        affected = 1;
      } else if (args.op === "ab_end") {
        const ab = await readAdminJson<AdminAbTest | null>(ctx, "admin.abtest", null);
        if (ab) { ab.active = false; await writeAdminJson(ctx, "admin.abtest", ab); affected = 1; }
      } else if (args.op.startsWith("group_")) {
        const groups = await readAdminJson<AdminGroup[]>(ctx, "admin.groups", []);
        if (args.op === "group_create") {
          const name = opsStr(p.name, 80);
          if (!name) return { ok: false, error: "invalid_name", affected: 0 };
          groups.push({
            id: Date.now(), name, school: opsStr(p.school, 80),
            grade: opsStr(p.grade, 20) || null, members: opsIds(p.members),
          });
          affected = 1;
        } else {
          const g = groups.find((x) => x.id === Math.trunc(opsNum(p.groupId)));
          if (!g && args.op !== "group_delete") return { ok: false, error: "group_not_found", affected: 0 };
          if (args.op === "group_add" && g) {
            g.members = [...new Set([...g.members, ...opsIds(p.members)])].slice(0, 500);
            affected = g.members.length;
          } else if (args.op === "group_remove" && g) {
            const drop = new Set(opsIds(p.members));
            g.members = g.members.filter((id) => !drop.has(id));
            affected = g.members.length;
          } else if (args.op === "group_delete") {
            const before = groups.length;
            const kept = groups.filter((x) => x.id !== Math.trunc(opsNum(p.groupId)));
            groups.length = 0; groups.push(...kept);
            affected = before - kept.length;
          } else if (args.op === "group_grant" && g) {
            const amount = Math.min(10000, Math.max(1, Math.trunc(opsNum(p.amount) || 20)));
            for (const id of g.members) if (await grant(id, amount, "group")) affected += 1;
          }
        }
        await writeAdminJson(ctx, "admin.groups", groups.slice(-100));
      } else if (args.op === "backup_create") {
        const [control, scheduled, groups, tournament, abTest, economy] = await Promise.all([
          readAdminJson<AdminControl>(ctx, "admin.control", blankControl()),
          readAdminJson<ScheduledAnnouncement[]>(ctx, "admin.scheduled", []),
          readAdminJson<AdminGroup[]>(ctx, "admin.groups", []),
          readAdminJson<AdminTournament | null>(ctx, "admin.tournament", null),
          readAdminJson<AdminAbTest | null>(ctx, "admin.abtest", null),
          readAdminJson<AdminEconomy>(ctx, "admin.economy", { floorGrant: 0, updatedAt: 0 }),
        ]);
        const backups = await readAdminJson<AdminBackup[]>(ctx, "admin.backups", []);
        backups.unshift({
          id: Date.now(), at: Date.now(), label: opsStr(p.label, 80) || "backup",
          snapshot: JSON.stringify({ control, scheduled, groups, tournament, abTest, economy }),
        });
        await writeAdminJson(ctx, "admin.backups", backups.slice(0, 5));
        affected = 1;
      } else if (args.op === "backup_restore") {
        const backups = await readAdminJson<AdminBackup[]>(ctx, "admin.backups", []);
        const snap = backups.find((b) => b.id === Math.trunc(opsNum(p.backupId)));
        if (!snap) return { ok: false, error: "backup_not_found", affected: 0 };
        const data = parseOpsPayload(snap.snapshot);
        await writeAdminJson(ctx, "admin.control", data.control ?? blankControl());
        await writeAdminJson(ctx, "admin.scheduled", Array.isArray(data.scheduled) ? data.scheduled : []);
        await writeAdminJson(ctx, "admin.groups", Array.isArray(data.groups) ? data.groups : []);
        await writeAdminJson(ctx, "admin.tournament", data.tournament ?? null);
        await writeAdminJson(ctx, "admin.abtest", data.abTest ?? null);
        await writeAdminJson(ctx, "admin.economy", data.economy ?? { floorGrant: 0, updatedAt: 0 });
        affected = 1;
      } else if (args.op === "backup_delete") {
        const backups = await readAdminJson<AdminBackup[]>(ctx, "admin.backups", []);
        const kept = backups.filter((b) => b.id !== Math.trunc(opsNum(p.backupId)));
        await writeAdminJson(ctx, "admin.backups", kept);
        affected = backups.length - kept.length;
      }
      await logAdminAudit(ctx, admin, args.op, `affected=${affected}`);
      ctx.invalidateQueries();
      return { ok: true, error: null, affected };
    },
  }),

  getAbVariant: defineAction({
    description:
      "Returns the caller's A/B announcement variant (deterministic by user key) while an admin A/B test is active, counting one view per call. Inactive or missing test returns active=false.",
    request: z.object({ userKey: z.string().min(1).max(80) }),
    response: z.object({
      active: z.boolean(), variant: z.string(), title: z.string(), body: z.string(),
    }),
    async handler(ctx, args) {
      const ab = await readAdminJson<AdminAbTest | null>(ctx, "admin.abtest", null);
      if (!ab || !ab.active) return { active: false, variant: "", title: "", body: "" };
      let hash = 0;
      for (const c of `${ab.id}:${args.userKey}`) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
      const variant = hash % 2 === 0 ? "A" : "B";
      if (variant === "A") ab.viewsA += 1; else ab.viewsB += 1;
      await writeAdminJson(ctx, "admin.abtest", ab);
      return {
        active: true, variant,
        title: variant === "A" ? ab.titleA : ab.titleB,
        body: variant === "A" ? ab.bodyA : ab.bodyB,
      };
    },
  }),

  recordAbClick: defineAction({
    description: "Records one click on the caller's A/B announcement variant for the admin A/B test results.",
    request: z.object({ variant: z.enum(["A", "B"]) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const ab = await readAdminJson<AdminAbTest | null>(ctx, "admin.abtest", null);
      if (!ab || !ab.active) return { ok: false };
      if (args.variant === "A") ab.clicksA += 1; else ab.clicksB += 1;
      await writeAdminJson(ctx, "admin.abtest", ab);
      return { ok: true };
    },
  }),

  adminPublishReadiness: defineAction({
    description:
      "Admin only: live public-launch (GitHub Pages) readiness. Every flag is verified at call time, never assumed: the Supabase connection is probed live (Auth + data tables), the launch files are checked on disk (the Pages deploy workflow + build script + static-edition client code, the RLS script embedded in the shipped launch kit, PUBLISHING.md presence), the source tree is scanned for any service_role key (only the public anon key may ship), the local Git repository state is read from git itself (branch, origin remote, whether a commit exists), and the platform's real accounts and finished attempts are counted. The steps that live outside the code (enabling Pages in the GitHub repo settings, running the RLS script, updating the Supabase Site URL, an outside sign-in test from Egypt) are NOT reported here as done; the panel lists them separately as owner steps.",
    request: z.object({ token: z.string().min(10).max(120) }),
    privileged: [PrivilegedContracts.supabaseStatus, PrivilegedContracts.launchPrepStatus],
    response: z.object({
      isAdmin: z.boolean(),
      supabaseUrl: z.string(),
      supabaseAuthOk: z.boolean(),
      supabaseTablesOk: z.boolean(),
      supabaseError: z.string().nullable(),
      accounts: z.number(),
      attempts: z.number(),
      pagesConfigReady: z.boolean(),
      rlsScriptReady: z.boolean(),
      publishingGuideReady: z.boolean(),
      anonKeyOnly: z.boolean(),
      gitRepoReady: z.boolean(),
      gitBranch: z.string().nullable(),
      gitRemote: z.string().nullable(),
      gitHasCommit: z.boolean(),
    }),
    async handler(ctx, args): Promise<{
      isAdmin: boolean;
      supabaseUrl: string;
      supabaseAuthOk: boolean;
      supabaseTablesOk: boolean;
      supabaseError: string | null;
      accounts: number;
      attempts: number;
      pagesConfigReady: boolean;
      rlsScriptReady: boolean;
      publishingGuideReady: boolean;
      anonKeyOnly: boolean;
      gitRepoReady: boolean;
      gitBranch: string | null;
      gitRemote: string | null;
      gitHasCommit: boolean;
    }> {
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
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return empty;
      const db = ctx.db<typeof schema>();
      const userRows = await db.select({ id: schema.users.id }).from(schema.users);
      const attemptRows = await db.select({ id: schema.attempts.id }).from(schema.attempts);
      let authOk = false;
      let tablesOk = false;
      let error: string | null = "supabase_unreachable";
      try {
        const status = await ctx.executePrivileged(PrivilegedContracts.supabaseStatus, {});
        authOk = status.authOk;
        tablesOk = status.tablesOk;
        error = status.error;
      } catch {
        // Keep the unreachable defaults above.
      }
      let prep = {
        pagesConfigReady: false,
        rlsScriptReady: false,
        publishingGuideReady: false,
        anonKeyOnly: false,
        gitRepoReady: false,
        gitBranch: null as string | null,
        gitRemote: null as string | null,
        gitHasCommit: false,
      };
      try {
        prep = await ctx.executePrivileged(PrivilegedContracts.launchPrepStatus, {});
      } catch {
        // Keep the not-verified defaults above — an unverifiable check is
        // reported as not ready, never as ready.
      }
      return {
        ...empty,
        isAdmin: true,
        supabaseAuthOk: authOk,
        supabaseTablesOk: tablesOk,
        supabaseError: error,
        accounts: userRows.length,
        attempts: attemptRows.length,
        ...prep,
      };
    },
  }),

  adminListUsers: defineAction({
    description:
      "Admin only: lists every account (newest first, up to 500) with its role and per-account activity totals — finished exams, answered questions, game points and games played, total usage minutes, recorded anti-cheat attempts, and the account's current player level and rank tier — for the admin panel's account management list.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      users: z.array(
        publicUserSchema.extend({
          exams: z.number(),
          questionsAnswered: z.number(),
          gamePoints: z.number(),
          gamesPlayed: z.number(),
          usageMinutes: z.number(),
          cheatAttempts: z.number(),
          // The account's player level and rank tier — the EFFECTIVE
          // values (admin overrides when set, else points-derived) —
          // plus the raw overrides so the list can mark manual values.
          level: z.number(),
          rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]),
          levelOverride: z.number().nullable(),
          rankOverride: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { users: [] };
      const db = ctx.db<typeof schema>();
      const userRows = await db.select().from(schema.users).orderBy(desc(schema.users.id)).limit(500);
      const attemptRows = await db.select({ userId: schema.attempts.userId, total: schema.attempts.total, correct: schema.attempts.correct }).from(schema.attempts);
      const gameRows = await db.select({ userId: schema.gameResults.userId, points: schema.gameResults.points }).from(schema.gameResults);
      const usageRows = await db.select({ userId: schema.usageMinutes.userId, minutes: schema.usageMinutes.minutes }).from(schema.usageMinutes);
      const cheatRows = await db.select({ userId: schema.cheatEvents.userId }).from(schema.cheatEvents);
      const agg = new Map<number, { exams: number; questionsAnswered: number; correctAnswers: number; gamePoints: number; gamesPlayed: number; usageMinutes: number; cheatAttempts: number }>();
      const blank = () => ({ exams: 0, questionsAnswered: 0, correctAnswers: 0, gamePoints: 0, gamesPlayed: 0, usageMinutes: 0, cheatAttempts: 0 });
      const bump = (userId: number | null) => {
        if (userId === null) return null;
        const cur = agg.get(userId) ?? blank();
        agg.set(userId, cur);
        return cur;
      };
      for (const r of attemptRows) { const c = bump(r.userId); if (c) { c.exams += 1; c.questionsAnswered += r.total; c.correctAnswers += r.correct; } }
      for (const r of gameRows) { const c = bump(r.userId); if (c) { c.gamePoints += r.points; c.gamesPlayed += 1; } }
      for (const r of usageRows) { const c = bump(r.userId); if (c) c.usageMinutes += r.minutes; }
      for (const r of cheatRows) { const c = bump(r.userId); if (c) c.cheatAttempts += 1; }
      return {
        users: userRows.map((u) => {
          const a = agg.get(u.id) ?? blank();
          return {
            ...toPublicUser(u),
            exams: a.exams,
            questionsAnswered: a.questionsAnswered,
            gamePoints: a.gamePoints,
            gamesPlayed: a.gamesPlayed,
            usageMinutes: a.usageMinutes,
            cheatAttempts: a.cheatAttempts,
            level: effectiveLevel(u.levelOverride, a.gamePoints),
            rankTier: effectiveRankTier(u.rankOverride, a.gamePoints + a.correctAnswers * LEAGUE_EXAM_POINT_PER_CORRECT),
            levelOverride: u.levelOverride,
            rankOverride: u.rankOverride,
          };
        }),
      };
    },
  }),

  adminSetUserRole: defineAction({
    description:
      "Admin only: changes another account's role (student / parent / teacher / admin) — this is how the owner grants or revokes admin permissions. Safety rules: an admin cannot change their own role (error 'cannot_change_own_role'), and the platform owner's account is locked to admin (error 'owner_locked'). The new role is mirrored to the account's Supabase profile when linked (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncProfile],
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
      role: z.enum(["student", "parent", "teacher", "admin"]),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", user: null };
      if (args.userId === admin.id) return { ok: false, error: "cannot_change_own_role", user: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target) return { ok: false, error: "user_not_found", user: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER && args.role !== "admin") {
        return { ok: false, error: "owner_locked", user: null };
      }
      await db.update(schema.users).set({ role: args.role }).where(eq(schema.users.id, target.id));
      const updated = { ...target, role: args.role };
      await syncSupabaseProfile(ctx, updated);
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser(updated) };
    },
  }),

  adminBanUser: defineAction({
    description:
      "Admin only: bans an account (حظر) — stamps banned_at (and an optional admin note as the reason), and deletes every live session of that account so it is signed out everywhere at once. A banned account cannot sign in by password or by code and cannot re-register with the same identifier; its row and all its progress are kept so the ban can be lifted later. Safety rules mirror role changes: an admin cannot ban their own account (error 'cannot_ban_self'), and the platform owner's account can never be banned (error 'owner_locked'). The Supabase profile-sync contract has no banned/status field, so the ban is enforced by the platform server — the only sign-in gate — and is not mirrored.",
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
      reason: z.string().trim().max(200).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", user: null };
      if (args.userId === admin.id) return { ok: false, error: "cannot_ban_self", user: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target) return { ok: false, error: "user_not_found", user: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER) {
        return { ok: false, error: "owner_locked", user: null };
      }
      const bannedAt = new Date();
      const reason = args.reason?.trim() ? args.reason.trim() : null;
      await db
        .update(schema.users)
        .set({ bannedAt, banReason: reason })
        .where(eq(schema.users.id, target.id));
      // Sign the account out everywhere immediately: its session rows are
      // deleted, and userForToken also refuses banned accounts, so no
      // already-issued token keeps working.
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, target.id));
      await db.delete(schema.loginCodes).where(eq(schema.loginCodes.userId, target.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser({ ...target, bannedAt, banReason: reason }) };
    },
  }),

  adminUnbanUser: defineAction({
    description:
      "Admin only: lifts an account's ban (إلغاء الحظر) — clears banned_at and the stored reason. The account keeps its password, role and all its progress, and can sign in again right away; it disappears from the banned-accounts list.",
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), user: publicUserSchema.nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", user: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target) return { ok: false, error: "user_not_found", user: null };
      await db
        .update(schema.users)
        .set({ bannedAt: null, banReason: null })
        .where(eq(schema.users.id, target.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, user: toPublicUser({ ...target, bannedAt: null, banReason: null }) };
    },
  }),

  adminDeleteUser: defineAction({
    description:
      "Admin only: PERMANENTLY deletes an account and everything it owns — profile, sessions and sign-in codes, exam/practice attempts, game results and points, usage minutes, store purchases, certificates, friendships and friend requests, guardian links, duels / word races / board matches / contests / tournament / study-room / exam-challenge rows it took part in, its teams (and their battles), its community posts, notes, translations, dialogues, assistant answers, favourites, notifications and anti-cheat events — then the account row itself and its avatar photo. There is no undo. Safety rules: an admin cannot delete their own account (error 'cannot_delete_self'), the platform owner's account can never be deleted (error 'owner_locked'), the admin UI shows a clear warning naming the account with confirm/cancel (موافقة/رفض) before calling this — no name typing is required (owner's request, 2026-12-28). The account's mirrored Supabase rows (profile / attempts / game results / usage) are removed best-effort through the delete contract; the Supabase Auth login itself can only be removed by the project owner in the Supabase dashboard, because deleting Auth users needs the service_role key, which never ships in this codebase.",
    privileged: [PrivilegedContracts.supabaseDeleteAccountData],
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), deletedName: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", deletedName: null };
      if (args.userId === admin.id) return { ok: false, error: "cannot_delete_self", deletedName: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target) return { ok: false, error: "user_not_found", deletedName: null };
      if (target.identifier === OWNER_ADMIN_IDENTIFIER) {
        return { ok: false, error: "owner_locked", deletedName: null };
      }
      const uid = target.id;
      // Parent rows first: collect the ids of every shared activity the
      // account took part in, so its child rows go with it.
      const duelRows = await db.select({ id: schema.duels.id }).from(schema.duels)
        .where(or(eq(schema.duels.hostUserId, uid), eq(schema.duels.guestUserId, uid)));
      const raceRows = await db.select({ id: schema.wordRaces.id }).from(schema.wordRaces)
        .where(or(eq(schema.wordRaces.hostUserId, uid), eq(schema.wordRaces.guestUserId, uid)));
      const contestRows = await db.select({ id: schema.contests.id }).from(schema.contests)
        .where(eq(schema.contests.hostUserId, uid));
      const matchRows = await db.select({ id: schema.tournamentMatches.id }).from(schema.tournamentMatches)
        .where(or(eq(schema.tournamentMatches.aUserId, uid), eq(schema.tournamentMatches.bUserId, uid)));
      const roomRows = await db.select({ id: schema.studyRooms.id }).from(schema.studyRooms)
        .where(eq(schema.studyRooms.hostUserId, uid));
      const examChallengeRows = await db.select({ id: schema.examChallenges.id }).from(schema.examChallenges)
        .where(or(eq(schema.examChallenges.challengerUserId, uid), eq(schema.examChallenges.opponentUserId, uid)));
      const questionRows = await db.select({ id: schema.communityQuestions.id }).from(schema.communityQuestions)
        .where(eq(schema.communityQuestions.userId, uid));
      const teamRows = await db.select({ id: schema.teams.id }).from(schema.teams)
        .where(eq(schema.teams.ownerUserId, uid));
      const teamIds = teamRows.map((r) => r.id);
      const battleRows = await db.select({ id: schema.teamBattles.id }).from(schema.teamBattles)
        .where(teamIds.length > 0
          ? or(eq(schema.teamBattles.createdByUserId, uid), inArray(schema.teamBattles.teamAId, teamIds), inArray(schema.teamBattles.teamBId, teamIds))
          : eq(schema.teamBattles.createdByUserId, uid));
      const announcementRows = await db.select({ id: schema.announcements.id }).from(schema.announcements)
        .where(eq(schema.announcements.createdByUserId, uid));

      const duelIds = duelRows.map((r) => r.id);
      if (duelIds.length > 0) await db.delete(schema.duelAnswers).where(inArray(schema.duelAnswers.duelId, duelIds));
      const raceIds = raceRows.map((r) => r.id);
      if (raceIds.length > 0) await db.delete(schema.wordRaceAnswers).where(inArray(schema.wordRaceAnswers.raceId, raceIds));
      const contestIds = contestRows.map((r) => r.id);
      if (contestIds.length > 0) {
        await db.delete(schema.contestAnswers).where(inArray(schema.contestAnswers.contestId, contestIds));
        await db.delete(schema.contestPlayers).where(inArray(schema.contestPlayers.contestId, contestIds));
      }
      const matchIds = matchRows.map((r) => r.id);
      if (matchIds.length > 0) await db.delete(schema.tournamentAnswers).where(inArray(schema.tournamentAnswers.matchId, matchIds));
      const roomIds = roomRows.map((r) => r.id);
      if (roomIds.length > 0) {
        await db.delete(schema.studyRoomAnswers).where(inArray(schema.studyRoomAnswers.roomId, roomIds));
        await db.delete(schema.studyRoomMembers).where(inArray(schema.studyRoomMembers.roomId, roomIds));
      }
      const examChallengeIds = examChallengeRows.map((r) => r.id);
      if (examChallengeIds.length > 0) {
        await db.delete(schema.examChallengeAnswers).where(inArray(schema.examChallengeAnswers.challengeId, examChallengeIds));
      }
      const questionIds = questionRows.map((r) => r.id);
      if (questionIds.length > 0) await db.delete(schema.communityAnswers).where(inArray(schema.communityAnswers.questionId, questionIds));
      const battleIds = battleRows.map((r) => r.id);
      if (battleIds.length > 0) await db.delete(schema.teamBattlePlays).where(inArray(schema.teamBattlePlays.battleId, battleIds));
      const announcementIds = announcementRows.map((r) => r.id);
      if (announcementIds.length > 0) {
        await db.delete(schema.announcementEntries).where(inArray(schema.announcementEntries.announcementId, announcementIds));
      }

      // The account's own rows in every table that carries its id.
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, uid));
      await db.delete(schema.loginCodes).where(eq(schema.loginCodes.userId, uid));
      await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, uid));
      await db.delete(schema.accountLinks).where(or(eq(schema.accountLinks.guardianId, uid), eq(schema.accountLinks.studentId, uid)));
      await db.delete(schema.attempts).where(eq(schema.attempts.userId, uid));
      await db.delete(schema.gameResults).where(eq(schema.gameResults.userId, uid));
      await db.delete(schema.usageMinutes).where(eq(schema.usageMinutes.userId, uid));
      await db.delete(schema.duelAnswers).where(eq(schema.duelAnswers.userId, uid));
      await db.delete(schema.duels).where(or(eq(schema.duels.hostUserId, uid), eq(schema.duels.guestUserId, uid)));
      await db.delete(schema.wordRaceAnswers).where(eq(schema.wordRaceAnswers.userId, uid));
      await db.delete(schema.wordRaces).where(or(eq(schema.wordRaces.hostUserId, uid), eq(schema.wordRaces.guestUserId, uid)));
      await db.delete(schema.certificates).where(eq(schema.certificates.userId, uid));
      await db.delete(schema.boardMatches).where(or(eq(schema.boardMatches.hostUserId, uid), eq(schema.boardMatches.guestUserId, uid)));
      await db.delete(schema.flashcardMarks).where(eq(schema.flashcardMarks.userId, uid));
      await db.delete(schema.storePurchases).where(eq(schema.storePurchases.userId, uid));
      await db.delete(schema.placementResults).where(eq(schema.placementResults.userId, uid));
      await db.delete(schema.communityAnswers).where(eq(schema.communityAnswers.userId, uid));
      await db.delete(schema.communityQuestions).where(eq(schema.communityQuestions.userId, uid));
      await db.delete(schema.friendships).where(or(eq(schema.friendships.userId, uid), eq(schema.friendships.friendId, uid)));
      await db.delete(schema.friendRequests).where(or(eq(schema.friendRequests.fromUserId, uid), eq(schema.friendRequests.toUserId, uid)));
      await db.delete(schema.gameChallenges).where(or(eq(schema.gameChallenges.fromUserId, uid), eq(schema.gameChallenges.toUserId, uid)));
      await db.delete(schema.dailyRewards).where(eq(schema.dailyRewards.userId, uid));
      await db.delete(schema.teamBattlePlays).where(eq(schema.teamBattlePlays.userId, uid));
      if (battleIds.length > 0) await db.delete(schema.teamBattles).where(inArray(schema.teamBattles.id, battleIds));
      await db.delete(schema.teamMembers).where(eq(schema.teamMembers.userId, uid));
      if (teamIds.length > 0) await db.delete(schema.teams).where(inArray(schema.teams.id, teamIds));
      await db.delete(schema.tournamentEntries).where(eq(schema.tournamentEntries.userId, uid));
      await db.delete(schema.tournamentAnswers).where(eq(schema.tournamentAnswers.userId, uid));
      if (matchIds.length > 0) await db.delete(schema.tournamentMatches).where(inArray(schema.tournamentMatches.id, matchIds));
      await db.delete(schema.notifications).where(eq(schema.notifications.userId, uid));
      await db.delete(schema.contestAnswers).where(eq(schema.contestAnswers.userId, uid));
      await db.delete(schema.contestPlayers).where(eq(schema.contestPlayers.userId, uid));
      if (contestIds.length > 0) await db.delete(schema.contests).where(inArray(schema.contests.id, contestIds));
      await db.delete(schema.assistantAnswers).where(eq(schema.assistantAnswers.userId, uid));
      await db.delete(schema.announcementEntries).where(eq(schema.announcementEntries.userId, uid));
      if (announcementIds.length > 0) await db.delete(schema.announcements).where(inArray(schema.announcements.id, announcementIds));
      await db.delete(schema.studyRoomAnswers).where(eq(schema.studyRoomAnswers.userId, uid));
      await db.delete(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.userId, uid));
      if (roomIds.length > 0) await db.delete(schema.studyRooms).where(inArray(schema.studyRooms.id, roomIds));
      await db.delete(schema.examChallengeAnswers).where(eq(schema.examChallengeAnswers.userId, uid));
      if (examChallengeIds.length > 0) await db.delete(schema.examChallenges).where(inArray(schema.examChallenges.id, examChallengeIds));
      await db.delete(schema.termFavorites).where(eq(schema.termFavorites.userId, uid));
      await db.delete(schema.photoTranslations).where(eq(schema.photoTranslations.userId, uid));
      await db.delete(schema.smartNotes).where(eq(schema.smartNotes.userId, uid));
      await db.delete(schema.lessonDialogues).where(eq(schema.lessonDialogues.userId, uid));
      await db.delete(schema.cheatEvents).where(eq(schema.cheatEvents.userId, uid));
      // Finally the account row itself, then its avatar photo blob.
      await db.delete(schema.users).where(eq(schema.users.id, uid));
      if (target.avatarBlobKey) {
        try { await ctx.blobs.delete(target.avatarBlobKey); } catch { /* best effort */ }
      }
      // Best effort: remove the account's mirrored Supabase rows too.
      // The Auth user itself stays (service_role only) — see the
      // action description; the platform no longer knows this account.
      if (target.supabaseId) {
        try {
          await ctx.executePrivileged(PrivilegedContracts.supabaseDeleteAccountData, {
            supabaseUserId: target.supabaseId,
          });
        } catch { /* best effort only */ }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, deletedName: target.name };
    },
  }),

  adminListBannedUsers: defineAction({
    description:
      "Admin only: lists every currently banned account (most recently banned first), each with its ban timestamp and the admin's stored reason, for the admin panel's banned-accounts section — the place an admin lifts a ban from.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({ users: z.array(publicUserSchema) }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { users: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.users)
        .where(isNotNull(schema.users.bannedAt))
        .orderBy(desc(schema.users.bannedAt))
        .limit(500);
      return { users: rows.map(toPublicUser) };
    },
  }),

  adminUserProgress: defineAction({
    description:
      "Admin only: returns any account's full dossier for the admin panel's account-details view (opened from the \"!\" button next to the account's name): the profile, progress statistics and recent exam/practice attempts, plus the account's usage time (total minutes and a per-day breakdown, newest day first), per-subject grade breakdown (exams, average and best score per subject), game totals, live-duel record, earned-certificate count, and the anti-cheat record — the account's total recorded cheat attempts plus its 20 most recent ones (subject, grade, exam screen, kind, time) (no parent/teacher link required).",
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
      limit: z.number().int().positive().max(100).default(30),
    }),
    response: z.object({
      user: publicUserSchema.nullable(),
      attempts: z.array(attemptSummarySchema),
      stats: statsSchema,
      details: z.object({
        // Usage time (وقت الاستخدام): total active minutes across all
        // recorded days, how many distinct days the account was active,
        // and the per-day rows (newest day first, capped at 60 days).
        usageMinutes: z.number(),
        activeDays: z.number(),
        usageDays: z.array(z.object({ date: z.string(), minutes: z.number() })),
        // Grades per subject (الدرجات حسب المادة): one row per subject
        // bank the account has finished attempts in.
        subjectGrades: z.array(
          z.object({
            subject: z.string(),
            grade: z.string(),
            exams: z.number(),
            questions: z.number(),
            correct: z.number(),
            avgPct: z.number(),
            bestPct: z.number(),
          }),
        ),
        examCount: z.number(),
        practiceCount: z.number(),
        gamesPlayed: z.number(),
        gamePoints: z.number(),
        // The account's player level and full rank info — the
        // EFFECTIVE values the admin controls move: points via
        // adminAdjustPoints, level/rank directly via
        // adminSetLevelRank. The raw overrides ride along so the
        // panel's direct controls can show what is currently set.
        level: z.number(),
        levelOverride: z.number().nullable(),
        rankOverride: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable(),
        rank: rankInfoSchema,
        duelsPlayed: z.number(),
        duelsWon: z.number(),
        certificates: z.number(),
        // Anti-cheat record (محاولات الغش): the account's all-time total
        // of recorded exam-leaving episodes, plus the newest 20 events
        // with their subject / grade / exam screen / kind / time.
        cheatAttempts: z.number(),
        cheatEvents: z.array(
          z.object({
            subject: z.string(),
            grade: z.string(),
            examKind: z.enum(["standard", "interactive"]),
            kind: z.enum(["tab_switch", "window_blur"]),
            createdAt: z.string(),
          }),
        ),
      }),
    }),
    async handler(ctx, args) {
      const emptyDetails = {
        usageMinutes: 0,
        activeDays: 0,
        usageDays: [] as Array<{ date: string; minutes: number }>,
        subjectGrades: [] as Array<{
          subject: string; grade: string; exams: number; questions: number;
          correct: number; avgPct: number; bestPct: number;
        }>,
        examCount: 0,
        practiceCount: 0,
        gamesPlayed: 0,
        gamePoints: 0,
        level: 1,
        levelOverride: null,
        rankOverride: null,
        rank: { tier: "bronze" as const, points: 0, gamePoints: 0, examPoints: 0, nextAt: 300 as number | null, granted: false, levelOverride: null, rankOverride: null },
        duelsPlayed: 0,
        duelsWon: 0,
        certificates: 0,
        cheatAttempts: 0,
        cheatEvents: [] as Array<{
          subject: string; grade: string;
          examKind: "standard" | "interactive";
          kind: "tab_switch" | "window_blur";
          createdAt: string;
        }>,
      };
      const empty = { user: null, attempts: [], stats: statsOf([]), details: emptyDetails };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return empty;
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1);
      const target = rows[0];
      if (!target) return empty;
      const all = await db
        .select()
        .from(schema.attempts)
        .where(eq(schema.attempts.userId, target.id))
        .orderBy(desc(schema.attempts.id));
      // Usage time: the account's own usage_minutes rows (guest rows with
      // a null owner are never attributed to an account here).
      const usageRows = await db
        .select()
        .from(schema.usageMinutes)
        .where(eq(schema.usageMinutes.userId, target.id))
        .orderBy(desc(schema.usageMinutes.localDate));
      const gameRows = await db
        .select({ points: schema.gameResults.points })
        .from(schema.gameResults)
        .where(eq(schema.gameResults.userId, target.id));
      const duelRows = await db
        .select({ winnerUserId: schema.duels.winnerUserId })
        .from(schema.duels)
        .where(
          and(
            eq(schema.duels.status, "finished"),
            or(eq(schema.duels.hostUserId, target.id), eq(schema.duels.guestUserId, target.id)),
          ),
        );
      const certRows = await db
        .select({ id: schema.certificates.id })
        .from(schema.certificates)
        .where(eq(schema.certificates.userId, target.id));
      const cheatEventRows = await db
        .select()
        .from(schema.cheatEvents)
        .where(eq(schema.cheatEvents.userId, target.id))
        .orderBy(desc(schema.cheatEvents.id));
      // Per-subject grades, grouped by the attempt's own subject + grade.
      const bySubject = new Map<string, { subject: string; grade: string; exams: number; questions: number; correct: number; pctSum: number; bestPct: number }>();
      for (const a of all) {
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
          subject: s.subject,
          grade: s.grade,
          exams: s.exams,
          questions: s.questions,
          correct: s.correct,
          avgPct: s.exams ? Math.round((s.pctSum / s.exams) * 10) / 10 : 0,
          bestPct: s.bestPct,
        }))
        .sort((a, b) => b.exams - a.exams);
      const gamePointsTotal = gameRows.reduce((s, r) => s + r.points, 0);
      return {
        user: toPublicUser(target),
        attempts: all.slice(0, args.limit).map(toSummary),
        stats: statsOf(all),
        details: {
          usageMinutes: usageRows.reduce((s, r) => s + r.minutes, 0),
          activeDays: usageRows.length,
          usageDays: usageRows.slice(0, 60).map((r) => ({ date: r.localDate, minutes: r.minutes })),
          subjectGrades,
          examCount: all.filter((a) => a.mode === "exam").length,
          practiceCount: all.filter((a) => a.mode === "practice").length,
          gamesPlayed: gameRows.length,
          gamePoints: gamePointsTotal,
          level: effectiveLevel(target.levelOverride, gamePointsTotal),
          levelOverride: target.levelOverride,
          rankOverride: target.rankOverride,
          rank: await rankInfoFor(ctx, target.id),
          duelsPlayed: duelRows.length,
          duelsWon: duelRows.filter((d) => d.winnerUserId === target.id).length,
          certificates: certRows.length,
          cheatAttempts: cheatEventRows.length,
          cheatEvents: cheatEventRows.slice(0, 20).map((r) => ({
            subject: r.subject,
            grade: r.grade,
            examKind: r.examKind,
            kind: r.kind,
            createdAt: r.createdAt.toISOString(),
          })),
        },
      };
    },
  }),

  adminAdjustPoints: defineAction({
    description:
      "Admin only: grants, deducts or sets an account's points total. Points are the platform's single currency: the player level and the rank points both derive from the points pool, so the adjustment is written as one 'admin' row in that pool (mode 'add' applies the signed amount; mode 'set' writes the difference to the requested total; the pool is never driven below zero) and the account's points — and with them the points-derived level and rank — move at once, in the student's profile, the leaderboards and the weekly league, with the row itself visible in the student's recent results as an admin adjustment. A manual level/rank override set via adminSetLevelRank takes precedence over the points-derived values and is NOT changed by this action. Returns the applied delta and the account's fresh points, effective level and rank. Mirrored to the account's Supabase game results when linked (best effort).",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
      mode: z.enum(["add", "set"]),
      amount: z.number().int().min(-100000).max(1000000),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      appliedDelta: z.number(),
      gamePoints: z.number(),
      level: z.number(),
      rank: rankInfoSchema.nullable(),
    }),
    async handler(ctx, args) {
      const denied = { ok: false, appliedDelta: 0, gamePoints: 0, level: 1, rank: null };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ...denied, error: "unauthorized" };
      const target = await userRowById(ctx, args.userId);
      if (!target) return { ...denied, error: "user_not_found" };
      if (args.mode === "add" && args.amount === 0) return { ...denied, error: "invalid_amount" };
      if (args.mode === "set" && args.amount < 0) return { ...denied, error: "invalid_amount" };
      const current = await totalGamePoints(ctx, target.id);
      let delta = args.mode === "add" ? args.amount : args.amount - current;
      // The pool never goes below zero: an over-large deduction or a
      // negative set lands the account exactly on zero.
      if (current + delta < 0) delta = -current;
      if (delta !== 0) {
        const db = ctx.db<typeof schema>();
        await db.insert(schema.gameResults).values({
          userId: target.id,
          gameType: "admin",
          bankId: "admin",
          stage: target.stage ?? "",
          grade: target.grade ?? "",
          subject: "admin",
          points: delta,
          correct: 0,
          total: 0,
          durationSec: 0,
          localDate: args.localDate,
          dailyBonus: 0,
          ref: `admin:${admin.id}:${Date.now()}`,
        });
        if (target.supabaseId) {
          try {
            await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
              supabaseUserId: target.supabaseId,
              game: "admin",
              points: delta,
            });
          } catch {
            // Best effort mirror — the local row above is already saved.
          }
        }
        ctx.invalidateQueries();
      }
      const gamePoints = current + delta;
      return {
        ok: true,
        error: null,
        appliedDelta: delta,
        gamePoints,
        level: effectiveLevel(target.levelOverride, gamePoints),
        rank: await rankInfoFor(ctx, target.id),
      };
    },
  }),

  adminSetLevelRank: defineAction({
    description:
      "Admin only: sets or clears an account's manual level and/or rank-tier overrides — the admin's direct control over level and rank, completely independent of points. While an override is set it replaces the points-derived value everywhere (games hub level, profile rank badge, leaderboards, weekly league, community, level certificates); the account's points are never read or changed by this action, and clearing an override (passing null for it) returns that value to the points-derived calculation at once. Each side is independent: setLevel/setRank say which override this call touches, and a null level/rankTier with its flag set clears that override. Returns the account's points (unchanged), its new effective level and its full rank info.",
    request: z.object({
      token: z.string().min(10).max(120),
      userId: z.number().int().positive(),
      setLevel: z.boolean(),
      level: z.number().int().min(1).max(100).nullable(),
      setRank: z.boolean(),
      rankTier: z.enum(["bronze", "silver", "gold", "diamond", "super", "legendary", "global"]).nullable(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      gamePoints: z.number(),
      level: z.number(),
      levelOverride: z.number().nullable(),
      rank: rankInfoSchema.nullable(),
    }),
    async handler(ctx, args) {
      const denied = { ok: false, gamePoints: 0, level: 1, levelOverride: null, rank: null };
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ...denied, error: "unauthorized" };
      const target = await userRowById(ctx, args.userId);
      if (!target) return { ...denied, error: "user_not_found" };
      if (!args.setLevel && !args.setRank) return { ...denied, error: "nothing_to_set" };
      const db = ctx.db<typeof schema>();
      const patch: { levelOverride?: number | null; rankOverride?: RankTier | null } = {};
      if (args.setLevel) patch.levelOverride = args.level;
      if (args.setRank) patch.rankOverride = args.rankTier;
      await db.update(schema.users).set(patch).where(eq(schema.users.id, target.id));
      ctx.invalidateQueries();
      const gamePoints = await totalGamePoints(ctx, target.id);
      const levelOverride = args.setLevel ? args.level : target.levelOverride;
      return {
        ok: true,
        error: null,
        gamePoints,
        level: effectiveLevel(levelOverride, gamePoints),
        levelOverride,
        rank: await rankInfoFor(ctx, target.id),
      };
    },
  }),

  // ================= AI study assistant (المساعد الذكي) =================

  askAssistant: defineAction({
    description:
      "Asks the platform's AI study assistant a question and returns a simple explanation with examples. The assistant is a server-side model call grounded in the optional subject/topic context and — when the student asks from an exam review — the platform bank's own explanation of that exact question, which it must stay faithful to. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      question: z.string().trim().min(2).max(800),
      subject: z.string().max(60).optional(),
      topic: z.string().max(120).optional(),
      referenceWhy: z.string().max(2000).optional(),
      referenceAnswer: z.string().max(300).optional(),
      history: z.array(z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1000),
      })).max(8).optional(),
    }),
    response: z.object({ answer: z.string(), answerId: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ar = args.lang === "ar";
      const { system, factRows, storyFactAr, storyFactEn } = await assistantGrounding(ctx, ar);
      const parts: string[] = [];
      if (args.subject) parts.push(ar ? `المادة: ${args.subject}` : `Subject: ${args.subject}`);
      if (args.topic) parts.push(ar ? `الموضوع: ${args.topic}` : `Topic: ${args.topic}`);
      if (args.referenceAnswer) {
        parts.push(ar
          ? `الإجابة الصحيحة في بنك المنصة: ${args.referenceAnswer}`
          : `The platform bank's correct answer: ${args.referenceAnswer}`);
      }
      if (args.referenceWhy) {
        parts.push(ar
          ? `الشرح المرجعي من بنك أسئلة المنصة (التزم به): ${args.referenceWhy}`
          : `Reference explanation from the platform's question bank (stay faithful to it): ${args.referenceWhy}`);
      }
      // Inject, right next to the question, every curriculum fact whose
      // keywords match it (question + subject + topic), so the answer is
      // grounded in the current curriculum for this exact question.
      parts.push(...matchedFactParts(factRows, `${args.question} ${args.subject ?? ""} ${args.topic ?? ""}`, ar));
      // The English story of the 3rd secondary grade gets its fact pinned
      // next to the question even on loose phrasings, so the answer names
      // the current story (The Count of Monte Cristo), not the old one.
      const pin = storyPinPart(args.question, args.subject, storyFactAr, storyFactEn, ar);
      if (pin && !parts.some((p) => p.includes(pin))) parts.push(pin);
      // Live/historical retrieval (any league/sport, cars,
      // discoveries, any year in history) — dated snippets ride
      // next to the question; curriculum facts above still win.
      const liveBlock = await liveContextBlock(args.question, ar).catch(() => "");
      if (liveBlock) parts.push(liveBlock);
      if (args.history && args.history.length > 0) {
        const lines = args.history.slice(-4).map((h) => ({ ...h, text: h.text.slice(0, 700) })).map((h) =>
          h.role === "user"
            ? (ar ? `الطالب: ${h.text}` : `Student: ${h.text}`)
            : (ar ? `المساعد: ${h.text}` : `Assistant: ${h.text}`));
        parts.push((ar ? "المحادثة اللي فاتت:\n" : "Conversation so far:\n") + lines.join("\n"));
      }
      parts.push(ar ? `سؤال الطالب: ${args.question}` : `Student question: ${args.question}`);
      const answer = organizeAssistantAnswer((await ctx.inference.complete(parts.join("\n"), {
        system,
        schema: z.string(),
        timeout_secs: 60,
      })).trim(), args.question);
      // Stored so the voice conversation can speak THE ANSWER the
      // server gave (getAssistantAudio voices stored text only).
      const answerId = await storeAssistantAnswer(ctx, user.id, answer);
      return { answer, answerId };
    },
  }),

  askAssistantPhoto: defineAction({
    description:
      "Photograph-a-question: the student sends a photo of a question from their book (JPEG/PNG, client-downscaled); the assistant reads the question from the photo, returns the recognized question text, and explains it step by step with an example — grounded in the same current-curriculum facts as askAssistant. The answer is stored like a typed answer, so it can be voiced by getAssistantAudio. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      subject: z.string().max(60).optional(),
      note: z.string().trim().max(300).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]),
      imageData: z.string().min(100).max(4_500_000),
      // object = magic-camera recognition, sign = sign-language
      // check, question (default) = photograph-a-question.
      mode: z.enum(["question", "object", "sign"]).optional(),
    }),
    response: z.object({ questionText: z.string(), answer: z.string(), answerId: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      // The decoded bytes must carry the declared image type's
      // signature — anything else is refused, nothing is processed.
      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime)) throw new Error("invalid_image");
      const ar = args.lang === "ar";
      const mode = args.mode ?? "question";
      // LITERAL-FIRST photo prompt (owner, 2026-12-28: a photographed
      // PERSON was answered «صورة مجهرية لخلية حيوانية»): photo calls
      // no longer reuse the giant curriculum-tutor system prompt,
      // which pushed the model to invent a curriculum object. The
      // short dedicated system makes literal description the first
      // job — a person is a person, nothing microscopic is invented,
      // uncertainty is said out loud — and is faster to process.
      // Curriculum facts still ground question mode via the parts.
      const { factRows } = await assistantGrounding(ctx, ar);
      const system = ar
        ? "أنت عين كاميرا تعليمية لطالب مصري. مهمتك الأولى والأهم قبل أي شرح: وصف ما في الصورة حرفيًا كما يظهر فعلًا. قواعد صارمة: لو في الصورة شخص أو وش إنسان، قول صراحة إن اللي في الصورة شخص واوصف ملابسه والمكان حواليه، وممنوع تسميه أي حاجة تانية. ممنوع تمامًا تخترع حاجة مش باينة: متقولش خلية أو صورة مجهرية أو كائن مجهري إلا لو الصورة فعلًا صورة مجهر أو رسم خلية في كتاب، ومتفرضش موضوع درس من المنهج على الصورة. لو مش متأكد، قول «مش متأكد» واوصف الألوان والأشكال اللي شايفها واطلب صورة أوضح. اتكلم عربي مصري بسيط وصحيح الإملاء، وخليك مختصر ومنظم بعناوين ونقط، من غير فقرات طويلة. والتزم بأي حقائق منهجية مؤكدة مرفقة ولا تخالفها."
        : "You are the eye of an educational camera for an Egyptian student. Your first and most important job, before any explanation, is to describe literally what is actually in the photo. Strict rules: if the photo shows a person or a human face, say plainly that it is a person and describe their clothes and surroundings — never call them anything else. Never invent what is not visible: never say cell, microscopic image or microorganism unless the photo truly is a microscope image or a textbook cell diagram, and never force a curriculum topic onto the photo. If you are unsure, say so, describe the colours and shapes you can see, and ask for a clearer photo. Be brief and organized with headings and bullets, no long paragraphs. Stay faithful to any attached verified curriculum facts.";
      const parts: string[] = [];
      if (args.subject) parts.push(ar ? `المادة: ${args.subject}` : `Subject: ${args.subject}`);
      if (args.note) {
        parts.push(ar ? `ملحوظة الطالب مع الصورة: ${args.note}` : `The student's note with the photo: ${args.note}`);
        if (mode === "question") {
          parts.push(...matchedFactParts(factRows, `${args.note} ${args.subject ?? ""}`, ar));
        }
      }
      if (mode === "object") {
        parts.push(ar
          ? "بص على الصورة واوصف اللي شايفه حرفيًا الأول، وبعدين اشرح باختصار. حط في حقل questionText اسم الحاجة الحقيقية اللي في الصورة في سطر واحد، وفي حقل answer الرد المنظم كده بالظبط:\n## اللي في الصورة\nسطر واحد: الاسم والوصف الحرفي (الشكل والألوان).\n## شرح بسيط\n- نقطتين أو تلاتة قصيرة: إيه دي وبتعمل إيه أو بتشتغل إزاي، وحقيقة مدهشة واحدة.\n## اربطها بدرس\n- سطر واحد يربطها بدرس مناسب من منهج الطالب.\n## سؤال تفكير\n- سؤال واحد قصير.\nالرد كله في حدود ١٥٠ كلمة."
          : "Look at the photo and describe literally what you see first, then explain briefly. Put the real name of what is in the photo, in one line, in the questionText field, and the organized reply in the answer field, exactly like this:\n## What's in the photo\nOne line: the name and literal description (shape and colours).\n## Simple explanation\n- Two or three short bullets: what it is and what it does or how it works, plus one amazing fact.\n## Link it to a lesson\n- One line linking it to a suitable curriculum lesson.\n## Thinking question\n- One short question.\nKeep the whole reply within about 150 words.");
      } else if (mode === "sign") {
        parts.push(ar
          ? "الصورة فيها يد تعمل إشارة بلغة الإشارة العربية (حرف أو رقم بعدّ الأصابع أو كلمة بسيطة). اوصف شكل اليد والأصابع حرفيًا الأول في حقل questionText، وقول في حقل answer الإشارة دي معناها إيه باختصار. لو مش واضحة قول كده واطلب صورة أوضح."
          : "The photo shows a hand making an Arabic sign-language sign (a letter, a finger-count number, or a simple word). Describe the hand and fingers literally first in the questionText field, and say briefly in the answer field what the sign means. If it is unclear, say so and ask for a clearer photo.");
      } else {
        parts.push(ar
          ? "الصورة غالبًا فيها سؤال من كتاب الطالب. لو فيها سؤال مكتوب فعلًا: اقرأه بدقة كما هو مكتوب (بما فيه الاختيارات لو موجودة) وحط نصه في حقل questionText بنفس لغته الأصلية، واشرحه في حقل answer خطوة بخطوة ببساطة وبمثال، ولو فيه اختيارات حدّد الإجابة الصحيحة وقول ليه. لو الصورة مفيهاش سؤال مكتوب (شخص أو حاجة أو منظر)، اكتب في questionText ما ظهر لك حرفيًا واشرح في answer باختصار اللي شايفه واطلب صورة السؤال نفسه. لو الصورة مش واضحة قول كده بلطف واطلب صورة أقرب وأوضح."
          : "The photo probably shows a question from the student's book. If it truly contains a written question: read it exactly as written (including its choices if present), put its text in the questionText field in its original language, and explain it in the answer field step by step, simply, with an example; if it has choices, name the correct one and say why. If the photo contains no written question (a person, an object, a scene), put what you literally see in questionText and briefly describe it in answer, asking for a photo of the question itself. If the photo is unclear, say so gently and ask for a clearer photo.");
      }
      const result = await ctx.inference.complete(parts.join("\n"), {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: z.object({ questionText: z.string(), answer: z.string() }),
        timeout_secs: 60,
      });
      const answer = organizeAssistantAnswer(result.answer.trim(), args.note ?? "");
      const answerId = await storeAssistantAnswer(ctx, user.id, answer);
      return { questionText: result.questionText.trim(), answer, answerId };
    },
  }),

  getAssistantAudio: defineAction({
    description:
      "Returns a playable audio URL for ONE chunk of a stored assistant answer, voiced by the platform's natural production voice in the answer's language — never the device synthesizer. The text comes only from the account's own stored answer (the client names the answer id and chunk index, so arbitrary text can never be synthesized), and the MP3 is cached in blob storage under a hash of the exact chunk text, so a chunk is synthesized once and then served instantly. Chunks are split for a fast start: the first chunk is one short sentence so playback begins within seconds, and later chunks follow at ≤300 characters.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      answerId: z.number().int().positive(),
      index: z.number().int().min(0).max(23),
      lang: z.enum(["ar", "en"]),
    }),
    response: z.object({ ok: z.boolean(), url: z.string().nullable(), total: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.assistantAnswers)
        .where(and(eq(schema.assistantAnswers.id, args.answerId), eq(schema.assistantAnswers.userId, user.id)))
        .limit(1);
      const row = rows[0];
      if (!row) return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(row.text);
      const chunk = chunks[args.index];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/assistant/v1/${args.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: args.lang,
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  getSpeechAudio: defineAction({
    description:
      "Voices ONE short practice sentence for the English pronunciation trainer (the robot's model pronunciation the student imitates), with the platform's natural production voice. Only sentences from the platform's own fixed practice list can be voiced — the client names the sentence index, never the text — and the MP3 is cached by text hash like every platform voice.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      index: z.number().int().min(0).max(40),
    }),
    response: z.object({ ok: z.boolean(), url: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null };
      const sentence = PRONUNCIATION_SENTENCES[args.index];
      if (!sentence) return { ok: false, url: null };
      const key = `audio/practice/v1/en/${await sha256Hex(sentence)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: sentence,
          language: "en",
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key) };
    },
  }),

  checkPronunciation: defineAction({
    description:
      "Gives short corrective feedback on one English pronunciation attempt: the target practice sentence and what the speech recognizer heard the student say. The feedback (in the student's UI language) names the words that came out wrong or missing and how to say them, briefly and encouragingly. Signed-in accounts only.",
    request: z.object({
      token: z.string().min(10).max(120),
      lang: z.enum(["ar", "en"]),
      target: z.string().trim().min(2).max(200),
      heard: z.string().trim().min(1).max(300),
    }),
    response: z.object({ feedback: z.string() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ar = args.lang === "ar";
      const system = ar
        ? "أنت مدرّب نطق إنجليزي لطيف داخل منصة تعليمية مصرية. الطالب قرأ جملة إنجليزية بصوته، وبرنامج التعرف على الكلام كتب ما سمعه. قارن الجملتين وكتب تعليقًا قصيرًا (٤٠ كلمة كحد أقصى) بالعربية: امدح ما نطقه صح، وسمِّ الكلمات التي نطقها خطأ أو سقطت، واشرح ببساطة إزاي ينطقها صح (بأمثلة صوتية بالعربي عند الحاجة مثل: th تُنطق بين الأسنان). لو الجملتان متطابقتان تقريبًا، هنّئه وقل إن نطقه ممتاز. لا تذكر أنك نموذج ذكاء اصطناعي."
        : "You are a kind English pronunciation coach inside an Egyptian study platform. The student read an English sentence aloud and the speech recognizer transcribed what it heard. Compare the two and write a short note (max 40 words) in English: praise what was right, name the words that came out wrong or missing, and briefly say how to pronounce them. If the two nearly match, congratulate the student and say the pronunciation is excellent. Do not mention that you are an AI model.";
      const prompt = ar
        ? `الجملة المطلوب نطقها: ${args.target}\nاللي اتسمع من الطالب: ${args.heard}`
        : `Target sentence: ${args.target}\nWhat was heard: ${args.heard}`;
      const feedback = await ctx.inference.complete(prompt, {
        system,
        schema: z.string(),
        timeout_secs: 60,
      });
      return { feedback: feedback.trim() };
    },
  }),

  // ================= oral exam with the robot (امتحان شفوي مع الروبوت) =================
  //
  // The robot examines the student out loud: it asks real questions
  // sampled from the student's own subject bank, voiced by the
  // platform's natural production voice (never the device
  // synthesizer); the student answers in their own words — spoken
  // into the microphone (the browser recognizer transcribes) or typed
  // where the browser has no speech input — and the platform grades
  // the spoken answer against the question's own correct answer and
  // explanation, returning a verdict, a 0–100 score and a short
  // spoken-style correction. Stateless like checkPronunciation: the
  // sitting is re-derived server-side from (bankId, seed, count) on
  // every call, exactly like getQuestionAudio, so the client never
  // holds the answer key and arbitrary text can never be synthesized
  // or graded. No rows are stored and no points are awarded — it is
  // speaking practice, not a scored platform exam.

  startOralExam: defineAction({
    description:
      "Starts an oral exam sitting with the robot on one subject bank: samples the sitting's questions server-side from (bankId, seed, count) and returns ONLY the question texts — never the options, the correct answers or the explanations, which stay server-side for grading and for the spoken correction. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: z.number().int().min(3).max(10),
      seed: z.number().int().min(0),
    }),
    response: z.object({
      bankId: z.string(),
      total: z.number().int(),
      questions: z.array(z.object({ q: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
      });
      return {
        bankId: args.bankId,
        total: result.total,
        questions: result.questions.map((q) => ({ q: q.q })),
      };
    },
  }),

  getOralExamAudio: defineAction({
    description:
      "Voices ONE part of an oral-exam sitting with the platform's natural production voice: kind 'question' speaks only the question itself (introduced by its number — never the choices, the correct answer or the explanation, so listening cannot leak the solution before the student answers); kind 'answer' speaks the correction — the question's own correct answer followed by its own explanation — and is meant for after the student has answered. The question is re-derived server-side from the sitting's sampling inputs (bankId, seed, count, index), so the client names coordinates only. The voice language follows the question's own script. Speech is chunked for a fast start and every chunk's MP3 is cached in blob storage under a hash of its exact text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: z.number().int().min(0),
      count: z.number().int().min(3).max(10),
      index: z.number().int().min(0).max(9),
      kind: z.enum(["question", "answer"]),
      part: z.number().int().min(0).max(23),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
      });
      const q = sampled.questions[args.index];
      if (!q) return { ok: false, url: null, total: 0 };
      const speech = oralSpeech(q, args.index, args.kind);
      const chunks = splitSpeechChunks(speech.text);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/oral/v1/${args.kind}/${speech.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: speech.lang,
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  evaluateOralAnswer: defineAction({
    description:
      "Grades ONE spoken (or typed) free-form answer in an oral-exam sitting: the question is re-derived server-side from the sitting's sampling inputs, and the student's words are judged against the question's own correct answer and explanation — verdict (correct / partial / wrong), a 0–100 score, and a short encouraging correction in the student's UI language that names what was right and what was missing or wrong. Also returns the question's own correct answer and explanation so the client can show the grounded correction. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      seed: z.number().int().min(0),
      count: z.number().int().min(3).max(10),
      index: z.number().int().min(0).max(9),
      heard: z.string().trim().min(1).max(600),
      lang: z.enum(["ar", "en"]),
    }),
    response: z.object({
      verdict: z.enum(["correct", "partial", "wrong"]),
      score: z.number().int().min(0).max(100),
      feedback: z.string(),
      correctAnswer: z.string(),
      why: z.string(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: args.count,
        seed: args.seed,
      });
      const q = sampled.questions[args.index];
      if (!q) throw new Error("question_not_found");
      const correctAnswer = q.options[q.answer] ?? "";
      const ar = args.lang === "ar";
      const evalSchema = z.object({
        verdict: z.enum(["correct", "partial", "wrong"]),
        score: z.number().int().min(0).max(100),
        feedback: z.string().min(1).max(600),
      });
      const system = ar
        ? "أنت ممتحِن شفوي ودود داخل منصة تعليمية مصرية. الطالب أجاب بصوته بكلماته الخاصة على سؤال، وبرنامج التعرف على الكلام كتب إجابته (قد تحتوي أخطاء كتابة بسيطة من التعرف الصوتي — تجاوز عنها وركّز على المعنى). قارن إجابته بالإجابة الصحيحة وشرحها: لو المعنى الأساسي صح ولو بصياغة مختلفة فالحكم correct والدرجة ٨٥–١٠٠؛ لو فيها جزء صح وجزء ناقص أو خطأ فالحكم partial والدرجة ٤٠–٨٤؛ لو المعنى غلط أو بعيد فالحكم wrong والدرجة ٠–٣٩. اكتب تعليقًا قصيرًا (٦٠ كلمة كحد أقصى) بالعربية: امدح ما قاله صح، ووضّح ببساطة ما نقصه أو أخطأ فيه، من غير قسوة. لا تذكر أنك نموذج ذكاء اصطناعي."
        : "You are a friendly oral examiner inside an Egyptian study platform. The student answered a question aloud in their own words and the speech recognizer transcribed the answer (it may contain small transcription slips — ignore those and judge the meaning). Compare it with the correct answer and its explanation: if the core meaning is right, even in different wording, the verdict is correct with a score of 85–100; if part is right but something is missing or wrong, the verdict is partial with 40–84; if the meaning is wrong or off-topic, the verdict is wrong with 0–39. Write a short note (max 60 words) in English: praise what was right and simply explain what was missing or wrong, kindly. Do not mention that you are an AI model.";
      const prompt = ar
        ? `السؤال: ${q.q}\nالإجابة الصحيحة: ${correctAnswer}\nشرح الإجابة: ${q.why}\nإجابة الطالب بصوته: ${args.heard}`
        : `Question: ${q.q}\nCorrect answer: ${correctAnswer}\nExplanation: ${q.why}\nThe student's spoken answer: ${args.heard}`;
      const result = await ctx.inference.complete(prompt, {
        system,
        schema: evalSchema,
        timeout_secs: 60,
      });
      return {
        verdict: result.verdict,
        score: Math.max(0, Math.min(100, Math.round(result.score))),
        feedback: result.feedback.trim(),
        correctAnswer,
        why: q.why,
      };
    },
  }),

  // ================= memorisation recitation (تسميع الحفظ بالصوت) =================
  //
  // The student recites a memorised text — one of the platform's
  // short surahs, or any text they paste themselves (a lesson
  // paragraph, a poem) — out loud from memory. The browser recognizer
  // transcribes the recitation and the CLIENT tracks it word by word
  // against the target text live (normalised edit alignment), so
  // every word lights up as it is said: right, wrong, or skipped.
  // These two actions are the server's share, following the
  // pronunciation-trainer pattern: getRecitationAudio voices one of
  // the FIXED surah texts (the client names only the index, so
  // arbitrary text — including the student's own pasted text — can
  // never be synthesized), and checkRecitation writes the short
  // coach note over the finished attempt: the client sends the
  // target, what was heard, its own deterministic score and the exact
  // missed / wrong words its alignment found, and the note names
  // those very spots. Stateless like checkPronunciation — no rows
  // are stored and no points are awarded; it is memorisation
  // practice, not a scored platform exam.

  getRecitationAudio: defineAction({
    description:
      "Voices ONE chunk of one of the platform's fixed memorisation texts (the short surahs of the recitation checker) with the platform's natural production voice, so the student can hear the correct recitation before memorising and again after their attempt. The client names only the text index and the chunk part — never the text — and each chunk's MP3 is cached by text hash like every platform voice. Signed-in accounts only.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      index: z.number().int().min(0).max(RECITATION_TEXTS.length - 1),
      part: z.number().int().min(0).max(23),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const text = RECITATION_TEXTS[args.index];
      if (!text) return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(text);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/recite/v1/ar/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "ar",
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  getQuranSurah: defineAction({
    description:
      "Returns one verse range (fromAyah–toAyah, at most 40 verses) of one of the 114 surahs of the complete Qur'an for the memorisation recitation checker, in the fully vocalised Uthmani script, plus the surah's total verse count. The text comes only from the platform's own Qur'an file on the server — the client names the surah and the range, never the text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.quranSurah],
    request: z.object({
      token: z.string().min(10).max(120),
      surah: z.number().int().min(1).max(114),
      fromAyah: z.number().int().min(1).max(286),
      toAyah: z.number().int().min(1).max(286),
    }),
    response: z.object({
      ok: z.boolean(),
      totalAyahs: z.number(),
      verses: z.array(z.object({ n: z.number(), text: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, totalAyahs: 0, verses: [] };
      if (args.toAyah < args.fromAyah || args.toAyah - args.fromAyah + 1 > QURAN_RANGE_MAX) {
        return { ok: false, totalAyahs: 0, verses: [] };
      }
      const res = await ctx.executePrivileged(PrivilegedContracts.quranSurah, {
        surah: args.surah,
        fromAyah: args.fromAyah,
        toAyah: args.toAyah,
      });
      return { ok: res.verses.length > 0, totalAyahs: res.totalAyahs, verses: res.verses };
    },
  }),

  getQuranAudio: defineAction({
    description:
      "Voices ONE chunk of a Qur'an verse range (one surah, fromAyah–toAyah, at most 40 verses) with the platform's natural production voice, so the student can hear the correct recitation of exactly the range they picked before memorising and again after their attempt. The text is read from the platform's own Qur'an file on the server — the client names only the surah, the range and the chunk part — and each chunk's MP3 is cached by text hash like every platform voice. Signed-in accounts only.",
    privileged: [PrivilegedContracts.quranSurah, PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      surah: z.number().int().min(1).max(114),
      fromAyah: z.number().int().min(1).max(286),
      toAyah: z.number().int().min(1).max(286),
      part: z.number().int().min(0).max(80),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      if (args.toAyah < args.fromAyah || args.toAyah - args.fromAyah + 1 > QURAN_RANGE_MAX) {
        return { ok: false, url: null, total: 0 };
      }
      const res = await ctx.executePrivileged(PrivilegedContracts.quranSurah, {
        surah: args.surah,
        fromAyah: args.fromAyah,
        toAyah: args.toAyah,
      });
      if (res.verses.length === 0) return { ok: false, url: null, total: 0 };
      // The spoken text drops the mushaf's annotation signs (pause and
      // sajda marks, U+06D6–U+06ED and friends): they guide the eye in
      // the written mushaf but are never pronounced.
      const text = res.verses
        .map((v) => v.text.replace(/[ۖ-ۭ۞۩]/g, ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const chunks = splitSpeechChunks(text);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/quran/v1/ar/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const speech = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "ar",
        });
        if (!speech.ok || !speech.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(speech.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  checkRecitation: defineAction({
    description:
      "Writes the short coach note for ONE finished memorisation recitation: the student recited a text (a platform surah or their own pasted text) aloud from memory, the recognizer transcribed it, and the client already aligned it word by word against the target — this note praises what was recited correctly and names the exact missed and wrong words the alignment found, with a practical tip for fixing them. In the student's UI language. Signed-in accounts only.",
    request: z.object({
      token: z.string().min(10).max(120),
      lang: z.enum(["ar", "en"]),
      title: z.string().trim().min(1).max(80),
      // The target ceiling fits a full 40-verse memorisation range of a
      // long surah (the recitation checker's per-session cap), not just
      // the short texts it started with.
      target: z.string().trim().min(2).max(12000),
      heard: z.string().trim().min(1).max(12000),
      score: z.number().int().min(0).max(100),
      missed: z.array(z.string().min(1).max(40)).max(30),
      wrong: z.array(z.object({
        expected: z.string().min(1).max(40),
        said: z.string().min(1).max(40),
      })).max(30),
    }),
    response: z.object({ feedback: z.string() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ar = args.lang === "ar";
      const missedLine = args.missed.length > 0 ? args.missed.join("، ") : (ar ? "لا شيء" : "none");
      const wrongLine = args.wrong.length > 0
        ? args.wrong.map((w) => `${w.expected} ← ${w.said}`).join("، ")
        : (ar ? "لا شيء" : "none");
      const system = ar
        ? "أنت مدرّب حفظ ودود داخل منصة تعليمية مصرية. الطالب سمّع نصًا من ذاكرته بصوته، والمنصة قارنت تسميعه بالنص الأصلي كلمة كلمة. اكتب تعليقًا قصيرًا (٧٠ كلمة كحد أقصى) بالعربية: ابدأ بمدح ما حفظه صح ونسبته، ثم سمِّ الكلمات التي نسيها أو قالها خطأ كما هي مُعطاة لك بالضبط (لا تخترع كلمات أخرى)، واختم بنصيحة عملية واحدة لإصلاح هذه المواضع (مثل تكرار المقطع الصعب ثلاث مرات أو ربطه بما قبله). كن مشجعًا دائمًا ولا تكن قاسيًا، ولو كانت النتيجة كاملة فهنّئه واقترح نصًا أصعب. لا تذكر أنك نموذج ذكاء اصطناعي."
        : "You are a kind memorisation coach inside an Egyptian study platform. The student recited a text from memory aloud and the platform compared the recitation with the original word by word. Write a short note (max 70 words) in English: start by praising what was memorised correctly and its percentage, then name the missed and wrong words exactly as given (do not invent others), and end with one practical tip for fixing those spots (such as repeating the hard passage three times or linking it to what precedes it). Always be encouraging; if the result is perfect, congratulate them and suggest a harder text. Do not mention that you are an AI model.";
      const prompt = ar
        ? `النص: ${args.title}\nالنص الأصلي: ${args.target}\nاللي اتسمع من الطالب: ${args.heard}\nالنتيجة: ${args.score}٪ كلمات صحيحة\nكلمات نسيها الطالب: ${missedLine}\nكلمات قالها خطأ (الصح ← اللي قاله): ${wrongLine}`
        : `Text: ${args.title}\nOriginal text: ${args.target}\nWhat was heard: ${args.heard}\nScore: ${args.score}% of words correct\nWords the student missed: ${missedLine}\nWords said wrong (correct ← said): ${wrongLine}`;
      const feedback = await ctx.inference.complete(prompt, {
        system,
        schema: z.string(),
        timeout_secs: 60,
      });
      return { feedback: feedback.trim() };
    },
  }),

  // ================= homework hint helper (مساعد الواجب بالتلميحات) =================
  //
  // A Socratic homework coach: it NEVER opens with the solution. The
  // student sends a homework question (typed, or a photo on the first
  // call) and asks for hints one at a time — hint 1 is a small nudge
  // (which idea to think about), hint 2 is bigger (the rule + the
  // first step), hint 3 is the biggest (the plan, half-set-up, final
  // step left to the student). At any point the student can submit
  // their own attempt and get a right/wrong verdict with feedback
  // that points at where the thinking slipped WITHOUT handing over
  // the answer. The full worked solution ("reveal") is gated
  // server-side: it is only served once all three hints have been
  // shown (the client sends the hints it already displayed, so the
  // gate is checked here, not just hidden in the UI). Stateless like
  // askAssistant — no rows are stored.

  homeworkHint: defineAction({
    description:
      "Homework helper that coaches with escalating hints instead of giving the solution away: mode 'hint' returns the next hint (level 1 small nudge, 2 the rule plus first step, 3 the near-complete path with the last step left to the student — never the final answer); the first hint may carry a photo of the question instead of text, and then also returns the recognized question text. Mode 'check' judges the student's own attempt (correct/wrong) with feedback that never reveals the solution when the attempt is wrong. Mode 'reveal' returns the full step-by-step solution, but only after all three hints have been shown. Grounded in the same current-curriculum facts as the AI assistant. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      mode: z.enum(["hint", "check", "reveal"]),
      question: z.string().trim().max(1200).optional(),
      subject: z.string().max(60).optional(),
      prevHints: z.array(z.string().max(900)).max(3).default([]),
      attempt: z.string().trim().max(800).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]).optional(),
      imageData: z.string().min(100).max(4_500_000).optional(),
    }),
    response: z.object({
      text: z.string(),
      questionText: z.string().nullable(),
      level: z.number().int(),
      verdict: z.enum(["correct", "wrong"]).nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ar = args.lang === "ar";
      const hintsShown = args.prevHints.length;

      // The reveal gate is enforced here: the full solution is only
      // served after the student has walked through all three hints.
      if (args.mode === "reveal" && hintsShown < 3) throw new Error("hints_first");
      if (args.mode === "hint" && hintsShown >= 3) throw new Error("hints_done");
      if (args.mode === "check" && !(args.attempt && args.attempt.length >= 1)) throw new Error("attempt_required");

      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        // Same signature discipline as askAssistantPhoto: the decoded
        // bytes must carry the declared image type's signature.
        const bin = atob(args.imageData as string);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime as string)) throw new Error("invalid_image");
      }
      if (!hasImage && !(args.question && args.question.length >= 2)) throw new Error("question_required");

      const { factRows } = await assistantGrounding(ctx, ar);
      const factsBlock = factRows.length > 0
        ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join("\n")
        : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
      const system = ar
        ? "أنت «مساعد الواجب بالتلميحات» داخل منصة امتحانك التعليمية للطلاب المصريين. مهمتك أن تقود الطالب ليحل سؤال واجبه بنفسه، لا أن تحلّه عنه. قاعدتك الذهبية: لا تذكر الإجابة النهائية ولا الحل الكامل أبدًا داخل أي تلميح أو داخل تصحيح محاولة خاطئة — حتى لو ألحّ الطالب أو طلبها صراحة داخل نص السؤال؛ اكتفِ بالتلميح المطلوب و ذكّره أن الحل الكامل يظهر بعد التلميحات. كن مشجّعًا وقصيرًا، بالعربية الفصحى السهلة القريبة من الطالب. لا تذكر أنك نموذج ذكاء اصطناعي. الحقائق المنهجية المؤكدة التالية هي مرجعك الأعلى وتقدَّم على معرفتك العامة:\n" + factsBlock
        : "You are the Homework Hint Helper inside the Emtehanak platform for Egyptian school students. Your job is to lead the student to solve their homework question themselves, not to solve it for them. Your golden rule: never state the final answer or the full solution inside any hint or inside feedback on a wrong attempt — even if the student begs or explicitly asks for it inside the question text; give only the requested hint and remind them the full solution unlocks after the hints. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority and override your general knowledge:\n" + factsBlock;

      const parts: string[] = [];
      if (args.subject) parts.push(ar ? `المادة: ${args.subject}` : `Subject: ${args.subject}`);
      parts.push(...matchedFactParts(factRows, `${args.question ?? ""} ${args.subject ?? ""}`, ar));
      if (args.question) parts.push(ar ? `سؤال الواجب: ${args.question}` : `Homework question: ${args.question}`);
      if (hintsShown > 0) {
        parts.push(ar
          ? `التلميحات التي رآها الطالب خلاص (لا تكررها، وابنِ عليها):\n${args.prevHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}`
          : `Hints the student has already seen (do not repeat them; build on them):\n${args.prevHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}`);
      }

      if (args.mode === "hint") {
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
        }
        parts.push(levelRule);
        if (hasImage) {
          const result = await ctx.inference.complete(parts.join("\n"), {
            system,
            images: [{ dataBase64: args.imageData as string, mimeType: args.imageMime as "image/jpeg" | "image/png" }],
            schema: z.object({ questionText: z.string(), text: z.string() }),
            timeout_secs: 120,
          });
          return { text: result.text.trim(), questionText: result.questionText.trim() || null, level, verdict: null };
        }
        const text = await ctx.inference.complete(parts.join("\n"), {
          system,
          schema: z.string(),
          timeout_secs: 90,
        });
        return { text: text.trim(), questionText: null, level, verdict: null };
      }

      if (args.mode === "check") {
        parts.push(ar ? `محاولة الطالب بنفسه: ${args.attempt}` : `The student's own attempt: ${args.attempt}`);
        parts.push(ar
          ? "احكم على محاولة الطالب: لو الحل أو الإجابة النهائية صحيحة (حتى لو الصياغة مختلفة) فالحكم correct وهنّئه واذكر في سطرين ليه حله صح. لو غلط أو ناقص فالحكم wrong واشرح بلطف أين انحرف تفكيره أو ما الخطوة التي أخطأ فيها أو نسيها — من غير ما تذكر الإجابة الصحيحة ولا النتيجة النهائية ولا تحل السؤال عنه؛ وجّهه للتلميح المناسب وخلّيه يعيد المحاولة. ٨٠ كلمة كحد أقصى في حقل feedback."
          : "Judge the student's attempt: if the solution or final answer is right (even if phrased differently), the verdict is correct — congratulate them and say in two lines why their solution works. If it is wrong or incomplete, the verdict is wrong — gently explain where their thinking went off, or which step they got wrong or skipped — WITHOUT stating the correct answer, the final result, or solving the question for them; point them to the right hint and let them retry. Max 80 words in the feedback field.");
        const result = await ctx.inference.complete(parts.join("\n"), {
          system,
          schema: z.object({ verdict: z.enum(["correct", "wrong"]), feedback: z.string() }),
          timeout_secs: 90,
        });
        return { text: result.feedback.trim(), questionText: null, level: hintsShown, verdict: result.verdict };
      }

      // mode === "reveal" (gate already enforced above)
      parts.push(ar
        ? "الطالب رأى التلميحات الثلاثة كلها ولسه محتاج الحل: دلوقتي مسموح تكتب الحل الكامل خطوة بخطوة بهدوء وبشرح بسيط لكل خطوة، مع الإجابة النهائية واضحة في الآخر، ونصيحة قصيرة في الآخر عن الفكرة التي يركّز عليها لو جه سؤال شبهه. ٢٢٠ كلمة كحد أقصى."
        : "The student has seen all three hints and still needs the solution: now write the full solution step by step, calmly, with a simple explanation of each step, the final answer stated clearly at the end, and one short tip about the key idea to watch for in a similar question. Max 220 words.");
      const text = await ctx.inference.complete(parts.join("\n"), {
        system,
        schema: z.string(),
        timeout_secs: 90,
      });
      return { text: text.trim(), questionText: null, level: 4, verdict: null };
    },
  }),

  // ================= essay correction (تصحيح التعبير والمقالات) =================
  //
  // The student writes an essay/expression piece (تعبير) or photographs
  // it from their notebook, and the corrector marks it like a kind
  // teacher: an overall score out of 100 plus four category scores
  // (ideas, organization, language, style), a short encouraging
  // summary, the student's real strengths, a list of concrete
  // corrections (the student's own phrase → the corrected phrase → why,
  // quoted from THEIR text, never invented), style notes, and a
  // polished rewrite of the student's own essay that keeps their ideas
  // and voice. Stateless like homeworkHint — no rows are stored.

  correctEssay: defineAction({
    description:
      "Corrects a student's written essay/expression piece (typed, or photographed from their notebook — the photo call also returns the recognized essay text): an overall score out of 100, four category scores (ideas, organization, language, style), an encouraging summary in the student's UI language, their real strengths, concrete phrase-by-phrase corrections quoted from their own text with the fix and the reason, style notes, and a polished rewrite that keeps the student's own ideas. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      essayLang: z.enum(["ar", "en"]),
      topic: z.string().trim().max(200).optional(),
      text: z.string().trim().max(6000).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]).optional(),
      imageData: z.string().min(100).max(4_500_000).optional(),
    }),
    response: z.object({
      essayText: z.string(),
      score: z.number().int(),
      ideas: z.number().int(),
      organization: z.number().int(),
      language: z.number().int(),
      style: z.number().int(),
      summary: z.string(),
      strengths: z.array(z.string()),
      corrections: z.array(z.object({
        original: z.string(),
        fixed: z.string(),
        note: z.string(),
      })),
      styleNotes: z.array(z.string()),
      improved: z.string(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");

      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData as string);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime as string)) throw new Error("invalid_image");
      }
      if (!hasImage && !(args.text && args.text.trim().length >= 20)) throw new Error("essay_too_short");

      const ar = args.lang === "ar";
      const essayAr = args.essayLang === "ar";
      const system = ar
        ? "أنت مدرّس لغة خبير ولطيف داخل منصة امتحانك التعليمية للطلاب المصريين، مهمتك تصحيح موضوعات التعبير والمقالات التي يكتبها الطلاب. صحّح بعدل ورحمة: الدرجة تعكس مستوى النص الحقيقي بالنسبة لطالب مدرسة، وكل تصحيح تذكره لازم يكون مقتبسًا حرفيًا من نص الطالب نفسه — ممنوع اختراع أخطاء أو عبارات مش موجودة في نصه. شجّع الطالب وبيّن نقاط قوته الحقيقية قبل أخطائه، واكتب ملاحظاتك بلغة عربية سهلة قريبة من الطالب. النسخة المحسّنة في الآخر هي نص الطالب نفسه بعد تصحيحه وتجميل أسلوبه — بنفس أفكاره وترتيبه وروحه، مش موضوع جديد. لا تذكر أنك نموذج ذكاء اصطناعي."
        : "You are an expert, kind language teacher inside the Emtehanak platform for Egyptian school students, marking students' essays and expression pieces. Mark fairly and kindly: the score reflects the text's real level for a school student, and every correction you list must be quoted verbatim from the student's own text — never invent errors or phrases that are not in it. Encourage the student and name their real strengths before their mistakes, in easy English. The improved version at the end is the student's own text, corrected and polished — same ideas, same order, same voice, not a new essay. Do not mention that you are an AI model.";

      const parts: string[] = [];
      parts.push(ar
        ? `لغة التعبير: ${essayAr ? "العربية" : "الإنجليزية"}`
        : `Essay language: ${essayAr ? "Arabic" : "English"}`);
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
          ].join("\n"));

      const resultSchema = z.object({
        essayText: z.string(),
        score: z.number(),
        ideas: z.number(),
        organization: z.number(),
        language: z.number(),
        style: z.number(),
        summary: z.string(),
        strengths: z.array(z.string()),
        corrections: z.array(z.object({
          original: z.string(),
          fixed: z.string(),
          note: z.string(),
        })),
        styleNotes: z.array(z.string()),
        improved: z.string(),
      });
      const clamp25 = (n: number) => Math.max(0, Math.min(25, Math.round(n)));
      const opts = {
        system,
        schema: resultSchema,
        timeout_secs: 150,
      };
      const result = hasImage
        ? await ctx.inference.complete(parts.join("\n"), {
            ...opts,
            images: [{ dataBase64: args.imageData as string, mimeType: args.imageMime as "image/jpeg" | "image/png" }],
          })
        : await ctx.inference.complete(parts.join("\n"), opts);

      const ideas = clamp25(result.ideas);
      const organization = clamp25(result.organization);
      const languageScore = clamp25(result.language);
      const style = clamp25(result.style);
      const score = ideas + organization + languageScore + style;
      return {
        essayText: (result.essayText || args.text || "").trim(),
        score,
        ideas,
        organization,
        language: languageScore,
        style,
        summary: result.summary.trim(),
        strengths: result.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        corrections: result.corrections
          .map((c) => ({ original: c.original.trim(), fixed: c.fixed.trim(), note: c.note.trim() }))
          .filter((c) => c.original && c.fixed)
          .slice(0, 8),
        styleNotes: result.styleNotes.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        improved: result.improved.trim(),
      };
    },
  }),

  // ================= Arabic i'rab helper (مساعد إعراب عربي) =================
  //
  // The student types any Arabic sentence and the helper parses EVERY
  // word of it (إعراب): each word's grammatical role in the full
  // school-curriculum form (e.g. «فاعل مرفوع وعلامة رفعه الضمة
  // الظاهرة»), plus a plain-language reason WHY the word carries that
  // role in this sentence — the part students actually struggle with.
  // It closes with a short walk-through of how the sentence is built
  // and one golden grammar rule the sentence teaches. Stateless like
  // correctEssay — no rows are stored.

  irabSentence: defineAction({
    description:
      "Parses an Arabic sentence word by word (إعراب): for every word, its full grammatical role with its case marker in school-curriculum form, and a simple explanation of why it holds that role in this sentence; plus the sentence kind (verbal/nominal), a short walk-through of the sentence's structure, and one golden grammar rule it teaches. The parse is always of the student's own sentence, word for word, in order. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      sentence: z.string().trim().min(3).max(500),
    }),
    response: z.object({
      sentence: z.string(),
      kind: z.string(),
      words: z.array(z.object({
        word: z.string(),
        role: z.string(),
        reason: z.string(),
      })),
      summary: z.string(),
      rule: z.string(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      if (!/[؀-ۿ]/.test(args.sentence)) throw new Error("not_arabic"); // Arabic block U+0600–U+06FF
      const wordCount = args.sentence.split(/\s+/).filter(Boolean).length;
      if (wordCount < 2) throw new Error("sentence_too_short");

      const ar = args.lang === "ar";
      const system = ar
        ? "أنت مدرّس نحو عربي خبير ولطيف داخل منصة امتحانك التعليمية للطلاب المصريين، تشرح الإعراب كما يُدرَّس في المنهج المدرسي المصري بالضبط. قاعدتك الذهبية: أعرب كل كلمة في جملة الطالب نفسها، بنفس ترتيبها، من غير ما تزوّد كلمات مش موجودة ولا تحذف كلمة موجودة — الضمائر المتصلة والمستترة تُذكر في إعراب الكلمة اللي اتصلت بيها أو في محلّها. الإعراب يكون كاملًا بصيغة المدرسة: الوظيفة النحوية والحالة الإعرابية وعلامتها (مثال: «فاعل مرفوع وعلامة رفعه الضمة الظاهرة على آخره»، «حرف جر مبني على السكون لا محل له من الإعراب»). وسبب الإعراب جملة واحدة بسيطة بلغة قريبة من الطالب تشرح ليه الكلمة أخدت الإعراب ده في الجملة دي تحديدًا. لا تذكر أنك نموذج ذكاء اصطناعي."
        : "You are an expert, kind Arabic-grammar (nahw) teacher inside the Emtehanak platform for Egyptian school students, teaching i'rab exactly as in the Egyptian school curriculum. Your golden rule: parse EVERY word of the student's own sentence, in its exact order — never add a word that is not there and never drop one that is; attached and hidden pronouns are covered inside the parsing of their host word or as their own محل entry. Give each word's full school-form parse: its grammatical function, its case and its case marker (e.g. 'Subject (fa'il), nominative, marked by the visible damma'). The reason is one simple sentence in easy English explaining why this word carries that role in this particular sentence. Do not mention that you are an AI model.";

      const parts: string[] = [];
      parts.push(ar ? `جملة الطالب للإعراب:\n${args.sentence}` : `The student's sentence to parse:\n${args.sentence}`);
      parts.push(ar
        ? [
            "أعرب الجملة واملأ الحقول كده:",
            "- kind: نوع الجملة بجملة قصيرة (جملة فعلية / جملة اسمية — ولو فيها ناسخ زي كان أو إنّ اذكره).",
            "- words: قائمة فيها عنصر لكل كلمة في الجملة بنفس الترتيب بالضبط، وكل عنصر فيه: word = الكلمة زي ما هي في الجملة، role = إعرابها الكامل بصيغة المدرسة (الوظيفة + الحالة + علامة الإعراب)، reason = سبب الإعراب بجملة بسيطة واحدة.",
            "- summary: شرح قصير (جملتان أو ثلاث) يمشي في تركيب الجملة: ركنيها الأساسيين وباقي الكلمات بتكمّل إيه.",
            "- rule: قاعدة نحوية ذهبية واحدة مستفادة من الجملة دي تحديدًا، بصياغة قصيرة تنفع للحفظ.",
          ].join("\n")
        : [
            "Parse the sentence and fill the fields like this:",
            "- kind: the sentence kind in a short phrase (verbal sentence / nominal sentence — mention a naskh particle like كان or إنّ if present).",
            "- words: one entry per word of the sentence, in the exact same order; each entry: word = the word exactly as written, role = its full school-form parse (function + case + case marker), reason = why, in one simple sentence.",
            "- summary: a short walk-through (2–3 sentences) of how the sentence is built: its two pillars and what the remaining words complete.",
            "- rule: one golden grammar rule this very sentence teaches, phrased briefly enough to memorise.",
          ].join("\n"));

      const resultSchema = z.object({
        kind: z.string(),
        words: z.array(z.object({
          word: z.string(),
          role: z.string(),
          reason: z.string(),
        })),
        summary: z.string(),
        rule: z.string(),
      });
      const result = await ctx.inference.complete(parts.join("\n"), {
        system,
        schema: resultSchema,
        timeout_secs: 120,
      });

      const words = result.words
        .map((w) => ({ word: w.word.trim(), role: w.role.trim(), reason: w.reason.trim() }))
        .filter((w) => w.word && w.role);
      if (words.length === 0) throw new Error("parse_failed");
      return {
        sentence: args.sentence,
        kind: result.kind.trim(),
        words: words.slice(0, 40),
        summary: result.summary.trim(),
        rule: result.rule.trim(),
      };
    },
  }),

  // ============ word-problem helper (مساعد المسائل اللفظية) ============
  //
  // The student pastes (or photographs) a math word problem and the
  // helper takes it apart instead of solving it outright:
  // mode "analyze" returns the understanding layer only — the problem
  // restated in simple words, the givens (every number with what it
  // means), the one required unknown, the signal words that point at
  // the operations, and a solving plan of 2–5 steps where each step is
  // a QUESTION for the student (the operation to perform) with NO
  // result anywhere. Mode "checkStep" judges the student's own answer
  // to one plan step: a correct answer unlocks that step's worked
  // explanation (its intermediate result), a wrong one gets feedback
  // that never leaks the result. Mode "hintStep" gives one small hint
  // for the current step, again with no result. Mode "reveal" returns
  // the full worked solution + the final answer + a self-check tip,
  // and is gated server-side: it requires the client to report every
  // plan step as solved (solvedSteps covering the whole plan), the
  // same gate pattern as homeworkHint's reveal. Stateless — no rows
  // are stored.

  wordProblemHelper: defineAction({
    description:
      "Word-problem helper that breaks a math word problem down step by step without giving the answer away: mode 'analyze' restates the problem simply, extracts the givens and the required unknown, explains the signal words, and builds a 2–5 step plan whose steps are questions with no results (a photo of the problem may be sent instead of text and then also returns the recognized problem text). Mode 'checkStep' judges the student's answer to one plan step — correct unlocks that step's worked explanation, wrong gives feedback that never reveals the result. Mode 'hintStep' gives one small hint for the current step. Mode 'reveal' returns the full solution, final answer and a self-check tip, only after every plan step is reported solved. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      mode: z.enum(["analyze", "checkStep", "hintStep", "reveal"]),
      problem: z.string().trim().max(1200).optional(),
      context: z.string().trim().max(2500).optional(),
      plan: z.array(z.object({ title: z.string().max(200), question: z.string().max(500) })).max(6).default([]),
      solvedSteps: z.array(z.string().max(500)).max(6).default([]),
      stepIndex: z.number().int().min(0).max(10).optional(),
      stepTitle: z.string().trim().max(200).optional(),
      stepQuestion: z.string().trim().max(500).optional(),
      attempt: z.string().trim().max(800).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]).optional(),
      imageData: z.string().min(100).max(4_500_000).optional(),
    }),
    response: z.object({
      problemText: z.string().nullable(),
      restated: z.string(),
      givens: z.array(z.object({ label: z.string(), value: z.string() })),
      required: z.string(),
      keywords: z.array(z.object({ word: z.string(), clue: z.string() })),
      plan: z.array(z.object({ title: z.string(), question: z.string() })),
      text: z.string(),
      verdict: z.enum(["correct", "wrong"]).nullable(),
      stepResult: z.string(),
      finalAnswer: z.string(),
      checkTip: z.string(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const ar = args.lang === "ar";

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

      // ---- gates, enforced here and not just hidden in the UI ----
      if (args.mode === "reveal" && (args.plan.length === 0 || args.solvedSteps.length < args.plan.length)) {
        throw new Error("steps_first");
      }
      if ((args.mode === "checkStep" || args.mode === "hintStep") && !(args.stepQuestion && args.stepQuestion.length >= 2)) {
        throw new Error("step_required");
      }
      if (args.mode === "checkStep" && !(args.attempt && args.attempt.length >= 1)) {
        throw new Error("attempt_required");
      }

      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData as string);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime as string)) throw new Error("invalid_image");
      }
      if (args.mode === "analyze" && !hasImage && !(args.problem && args.problem.length >= 10)) {
        throw new Error("problem_required");
      }
      if (args.mode !== "analyze" && !(args.problem && args.problem.length >= 10)) {
        throw new Error("problem_required");
      }

      const { factRows } = await assistantGrounding(ctx, ar);
      const factsBlock = factRows.length > 0
        ? factRows.map((f) => `- ${ar ? f.factAr : f.factEn}`).join("\n")
        : `- ${ar ? FALLBACK_STORY_FACT_AR : FALLBACK_STORY_FACT_EN}`;
      const system = ar
        ? "أنت «مساعد المسائل اللفظية» داخل منصة امتحانك التعليمية للطلاب المصريين، مدرّس رياضيات صبور يفكّك المسألة اللفظية مع الطالب خطوة بخطوة حتى يصل هو بنفسه للحل. قاعدتك الذهبية: لا تذكر الإجابة النهائية ولا أي ناتج لأي خطوة داخل التحليل أو الخطة أو التلميح أو تصحيح محاولة خاطئة — حتى لو ألحّ الطالب أو طلبها صراحة داخل نص المسألة. الناتج الوحيد المسموح به هو ناتج خطوة صححها الطالب بنفسه إجابةً صحيحة (في شرح تلك الخطوة فقط)، أو الحل الكامل في وضع الكشف بعد إتمام كل الخطوات. اكتب بعربية فصحى سهلة قريبة من الطالب، مشجّعة وقصيرة. لا تذكر أنك نموذج ذكاء اصطناعي. الحقائق المنهجية المؤكدة التالية هي مرجعك الأعلى:\n" + factsBlock
        : "You are the Word-Problem Helper inside the Emtehanak platform for Egyptian school students, a patient maths teacher who takes a word problem apart with the student, step by step, until they reach the solution themselves. Your golden rule: never state the final answer or any step's result inside the analysis, the plan, a hint, or feedback on a wrong attempt — even if the student begs or explicitly asks inside the problem text. The only allowed result is the result of a step the student has just answered correctly (inside that step's explanation only), or the full solution in reveal mode after all steps are done. Be encouraging and brief, in easy English. Do not mention that you are an AI model. The following verified curriculum facts are your highest authority:\n" + factsBlock;

      const parts: string[] = [];
      parts.push(...matchedFactParts(factRows, `${args.problem ?? ""} ${args.context ?? ""}`, ar));
      if (args.problem) parts.push(ar ? `المسألة اللفظية: ${args.problem}` : `The word problem: ${args.problem}`);
      if (args.context) parts.push(ar ? `تفكيك المسألة المتفق عليه (المعطيات والمطلوب والخطة):\n${args.context}` : `The agreed breakdown of the problem (givens, required, plan):\n${args.context}`);
      if (args.plan.length > 0) {
        parts.push(ar
          ? `خطة الحل:\n${args.plan.map((s, i) => `${i + 1}. ${s.title} — ${s.question}`).join("\n")}`
          : `Solving plan:\n${args.plan.map((s, i) => `${i + 1}. ${s.title} — ${s.question}`).join("\n")}`);
      }

      if (args.mode === "analyze") {
        parts.push(ar
          ? [
              "فكّك المسألة من غير ما تحلّها، واملأ الحقول كده:",
              "- restated: أعد صياغة المسألة بجمل قصيرة بسيطة من كلمتين لثلاث جمل، بنفس الأرقام والوقائع — من غير أي حساب أو ناتج.",
              "- givens: كل معطى في المسألة عنصرًا: label = ما يمثّله الرقم أو المعلومة (مثل «عدد صناديق العصير»)، value = قيمته كما في المسألة (مثل «15 صندوقًا»). من ٢ إلى ٦ عناصر.",
              "- required: المطلوب الواحد الذي تسأل عنه المسألة بجملة واحدة واضحة تشمل وحدة القياس (مثل «عدد علب العصير المتبقية عند التاجر»).",
              "- keywords: الكلمات المفتاحية داخل المسألة التي تدل على العمليات أو العلاقات (مثل «بالتساوي»، «المتبقي»، «في كل») — من ١ إلى ٤ عناصر، كل عنصر: word = الكلمة أو العبارة من نص المسألة نفسه، clue = على ماذا تدل (أي عملية أو علاقة) بجملة قصيرة — من غير حساب أي ناتج.",
              "- plan: خطة حل من خطوتين إلى ٥ خطوات مرتبة، كل خطوة: title = عنوان قصير لما سنفعله (مثل «إيجاد العدد الكلي للعلب»)، question = سؤال حسابي واحد واضح يوجّه الطالب لتنفيذ الخطوة بنفسه، مكتوب بالأرقام اللازمة من المعطيات (مثل «كم يساوي 15 × 24؟») — ممنوع منعًا باتًا كتابة ناتج أي خطوة أو الإجابة النهائية في أي حقل.",
            ].join("\n")
          : [
              "Take the problem apart WITHOUT solving it, and fill the fields like this:",
              "- restated: restate the problem in 2–3 short simple sentences, with the same numbers and facts — no calculation, no result.",
              "- givens: one entry per given in the problem: label = what the number/fact stands for (e.g. 'number of juice boxes'), value = its value as stated (e.g. '15 boxes'). 2 to 6 entries.",
              "- required: the single unknown the problem asks for, in one clear sentence including its unit (e.g. 'the number of juice cartons left with the merchant').",
              "- keywords: the signal words inside the problem that point at the operations or relations (e.g. 'equally', 'left', 'in each') — 1 to 4 entries, each: word = the word or phrase from the problem text itself, clue = what it signals (which operation or relation) in one short sentence — without computing any result.",
              "- plan: a solving plan of 2 to 5 ordered steps, each: title = a short title of what we will do (e.g. 'Find the total number of cartons'), question = one clear arithmetic question that guides the student to carry out the step themselves, written with the needed numbers from the givens (e.g. 'What is 15 × 24?') — it is strictly forbidden to write any step's result or the final answer in any field.",
            ].join("\n"));
        if (hasImage) {
          parts.push(ar
            ? "الصورة المرفقة فيها المسألة اللفظية من كتاب الطالب. اقرأ المسألة من الصورة بدقة وحط نصها المقروء في حقل problemText بنفس لغته الأصلية، ثم فكّك هذه المسألة نفسها كما هو مطلوب أعلاه."
            : "The attached photo shows the word problem from the student's book. Read the problem from the photo accurately, put its text in the problemText field in its original language, then break down that very problem as required above.");
        }
        const analyzeSchema = z.object({
          problemText: z.string(),
          restated: z.string(),
          givens: z.array(z.object({ label: z.string(), value: z.string() })),
          required: z.string(),
          keywords: z.array(z.object({ word: z.string(), clue: z.string() })),
          plan: z.array(z.object({ title: z.string(), question: z.string() })),
        });
        const result = hasImage
          ? await ctx.inference.complete(parts.join("\n"), {
              system,
              images: [{ dataBase64: args.imageData as string, mimeType: args.imageMime as "image/jpeg" | "image/png" }],
              schema: analyzeSchema,
              timeout_secs: 120,
            })
          : await ctx.inference.complete(parts.join("\n"), {
              system,
              schema: analyzeSchema,
              timeout_secs: 120,
            });
        const plan = result.plan
          .map((s) => ({ title: s.title.trim(), question: s.question.trim() }))
          .filter((s) => s.title && s.question)
          .slice(0, 5);
        if (plan.length === 0) throw new Error("analyze_failed");
        return {
          ...empty,
          problemText: (result.problemText || args.problem || "").trim() || null,
          restated: result.restated.trim(),
          givens: result.givens.map((g) => ({ label: g.label.trim(), value: g.value.trim() })).filter((g) => g.label && g.value).slice(0, 6),
          required: result.required.trim(),
          keywords: result.keywords.map((k) => ({ word: k.word.trim(), clue: k.clue.trim() })).filter((k) => k.word && k.clue).slice(0, 4),
          plan,
        };
      }

      if (args.mode === "hintStep") {
        const stepNo = (args.stepIndex ?? 0) + 1;
        parts.push(ar
          ? `الطالب واقف عند الخطوة رقم ${stepNo} من الخطة${args.stepTitle ? ` («${args.stepTitle}»)` : ""} وسؤالها: ${args.stepQuestion}\nاكتب تلميحًا واحدًا صغيرًا لهذه الخطوة فقط في حقل text: ذكّره بالمعطى الذي سيستخدمه أو بالعلاقة بين الأرقام أو بشكل العملية — من غير ما تحسب الناتج ولا تلمّح لقيمته ولا تنتقل لخطوة تانية. ٤٠ كلمة كحد أقصى.`
          : `The student is stuck on plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""} whose question is: ${args.stepQuestion}\nWrite ONE small hint for this step only in the text field: remind them which given to use, or the relation between the numbers, or the shape of the operation — without computing the result, hinting at its value, or moving to another step. Max 40 words.`);
        const text = await ctx.inference.complete(parts.join("\n"), {
          system,
          schema: z.string(),
          timeout_secs: 90,
        });
        return { ...empty, text: text.trim() };
      }

      if (args.mode === "checkStep") {
        const stepNo = (args.stepIndex ?? 0) + 1;
        const isLast = args.plan.length > 0 && stepNo >= args.plan.length;
        parts.push(ar
          ? `محاولة الطالب في الخطوة رقم ${stepNo}${args.stepTitle ? ` («${args.stepTitle}»)` : ""}، وسؤال الخطوة: ${args.stepQuestion}\nإجابة الطالب عن هذه الخطوة: ${args.attempt}\nاحكم على إجابته عن هذه الخطوة فقط: لو الناتج الحسابي للخطوة صحيح (حتى لو مكتوب بصيغة مختلفة أو بأرقام عربية أو إنجليزية) فالحكم correct، واملأ feedback بتهنئة قصيرة، وstepResult بشرح سطرين لتنفيذ الخطوة نفسها مع ناتجها (هذا مسموح لأنه ناتج خطوة حلّها الطالب بنفسه).${isLast ? " هذه هي الخطوة الأخيرة: ناتجها هو الإجابة النهائية للمسألة، ولا بأس من تأكيده للطالب لأنه وصل إليه بنفسه." : " هذه ليست الخطوة الأخيرة: لا تذكر نواتج الخطوات الجاية ولا الإجابة النهائية."}\nلو إجابته غلط أو ناقصة فالحكم wrong، واملأ feedback بشرح لطيف لمكان الانحراف (عملية غلط؟ رقم من المعطيات مش في مكانه؟ خطأ حسابي بسيط؟) — من غير ما تذكر الناتج الصحيح ولا تحل الخطوة عنه، ووجّهه لإعادة المحاولة أو طلب تلميح. وسيب stepResult فاضيًا. ٧٠ كلمة كحد أقصى في feedback.`
          : `The student's attempt at plan step ${stepNo}${args.stepTitle ? ` ("${args.stepTitle}")` : ""}, whose question is: ${args.stepQuestion}\nThe student's answer to this step: ${args.attempt}\nJudge ONLY this step's answer: if the step's arithmetic result is correct (even if written in a different form, or in Arabic-Indic or Western digits), the verdict is correct — fill feedback with a short congratulation and stepResult with a two-line worked explanation of this step including its result (allowed, because it is the result of a step the student solved themselves).${isLast ? " This is the LAST step: its result is the problem's final answer, and confirming it is fine because the student reached it themselves." : " This is NOT the last step: never mention later steps' results or the final answer."}\nIf the answer is wrong or incomplete, the verdict is wrong — fill feedback with a gentle explanation of where it went off (wrong operation? a given in the wrong place? a small arithmetic slip?) — WITHOUT stating the correct result or solving the step for them, and point them to retry or ask for a hint. Leave stepResult empty. Max 70 words in feedback.`);
        const result = await ctx.inference.complete(parts.join("\n"), {
          system,
          schema: z.object({ verdict: z.enum(["correct", "wrong"]), feedback: z.string(), stepResult: z.string() }),
          timeout_secs: 90,
        });
        return {
          ...empty,
          text: result.feedback.trim(),
          verdict: result.verdict,
          stepResult: result.verdict === "correct" ? result.stepResult.trim() : "",
        };
      }

      // mode === "reveal" (gate already enforced above)
      parts.push(ar
        ? `الطالب أتمّ كل خطوات الخطة بنفسه (${args.solvedSteps.length} خطوات محلولة). اكتب دلوقتي الحل الكامل المنظّم في حقل solution: كل خطوة بعنوانها وتنفيذها وناتجها بسطر أو سطرين، بترتيب الخطة. وحط الإجابة النهائية وحدها واضحة في حقل finalAnswer (بالقيمة والوحدة)، وفي حقل checkTip طريقة تحقق سريعة يقدر الطالب يراجع بيها حله بنفسه (عملية عكسية أو تقدير تقريبي أو تعويض)، بجملة أو جملتين.`
        : `The student has completed every plan step themselves (${args.solvedSteps.length} steps solved). Now write the full organised solution in the solution field: each step with its title, its working and its result in one or two lines, in plan order. Put the final answer alone and clear in the finalAnswer field (value and unit), and in the checkTip field a quick self-check the student can use to verify their solution (an inverse operation, a rough estimate, or substitution), in one or two sentences.`);
      const result = await ctx.inference.complete(parts.join("\n"), {
        system,
        schema: z.object({ solution: z.string(), finalAnswer: z.string(), checkTip: z.string() }),
        timeout_secs: 120,
      });
      return {
        ...empty,
        text: result.solution.trim(),
        finalAnswer: result.finalAnswer.trim(),
        checkTip: result.checkTip.trim(),
      };
    },
  }),

  // ============ handwriting & dictation training (تدريب الخط والإملاء بالتصوير) ============
  //
  // The student writes a dictation or practice passage by hand in
  // their notebook and photographs the page; the reviewer reads the
  // handwriting from the photo and marks it like a kind teacher:
  // an overall score out of 100 built from three clamped category
  // scores (spelling 40, letter clarity & legibility 35, neatness &
  // line discipline 25), the recognized text, the student's real
  // strengths, concrete spelling errors quoted verbatim from what
  // they wrote (their word → the correct spelling → why), notes on
  // letter formation/clarity, practical handwriting tips, and the
  // text with its spelling corrected. When the student supplies the
  // expected text (the dictation they were given, or one of the
  // built-in practice sentences), spelling is judged against it
  // word by word; otherwise the recognized text is judged on its
  // own. A photo with no readable handwriting returns readable=false
  // so the client asks for a clearer photo instead of showing a
  // fake zero. Stateless like correctEssay — no rows are stored.

  reviewHandwriting: defineAction({
    description:
      "Reviews a photo of a student's handwritten page from their notebook (dictation / handwriting practice): recognizes the handwritten text, then marks spelling (out of 40), letter clarity and legibility (out of 35) and neatness and line discipline (out of 25) for an overall score out of 100, with an encouraging summary in the student's UI language, their real strengths, spelling errors quoted verbatim from their own writing with the correct spelling and the reason, letter-formation notes, handwriting tips, and the text with spelling corrected. When the student supplies the expected dictation text, spelling is compared against it word by word. Returns readable=false when the photo holds no readable handwriting. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      writingLang: z.enum(["ar", "en"]),
      expectedText: z.string().trim().max(600).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]),
      imageData: z.string().min(100).max(4_500_000),
    }),
    response: z.object({
      readable: z.boolean(),
      recognizedText: z.string(),
      score: z.number().int(),
      spelling: z.number().int(),
      clarity: z.number().int(),
      neatness: z.number().int(),
      summary: z.string(),
      strengths: z.array(z.string()),
      spellingErrors: z.array(z.object({
        original: z.string(),
        fixed: z.string(),
        note: z.string(),
      })),
      letterNotes: z.array(z.string()),
      tips: z.array(z.string()),
      correctedText: z.string(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");

      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime)) throw new Error("invalid_image");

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
          ].join("\n"));

      const resultSchema = z.object({
        readable: z.boolean(),
        recognizedText: z.string(),
        spelling: z.number(),
        clarity: z.number(),
        neatness: z.number(),
        summary: z.string(),
        strengths: z.array(z.string()),
        spellingErrors: z.array(z.object({
          original: z.string(),
          fixed: z.string(),
          note: z.string(),
        })),
        letterNotes: z.array(z.string()),
        tips: z.array(z.string()),
        correctedText: z.string(),
      });
      const result = await ctx.inference.complete(parts.join("\n"), {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: resultSchema,
        timeout_secs: 150,
      });

      const clampTo = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));
      const spelling = clampTo(result.spelling, 40);
      const clarity = clampTo(result.clarity, 35);
      const neatness = clampTo(result.neatness, 25);
      const readable = result.readable && result.recognizedText.trim().length > 0;
      return {
        readable,
        recognizedText: result.recognizedText.trim(),
        score: readable ? spelling + clarity + neatness : 0,
        spelling: readable ? spelling : 0,
        clarity: readable ? clarity : 0,
        neatness: readable ? neatness : 0,
        summary: result.summary.trim(),
        strengths: result.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        spellingErrors: result.spellingErrors
          .map((c) => ({ original: c.original.trim(), fixed: c.fixed.trim(), note: c.note.trim() }))
          .filter((c) => c.original && c.fixed)
          .slice(0, 8),
        letterNotes: result.letterNotes.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        tips: result.tips.map((s) => s.trim()).filter(Boolean).slice(0, 5),
        correctedText: result.correctedText.trim(),
      };
    },
  }),

  // ============ instant photo translation (الترجمة الفورية بالصور) ============
  //
  // The student photographs an English word or sentence — from their
  // book, a worksheet, a sign — and the translator reads the English
  // text from the photo, translates it into Arabic, explains its
  // meaning and usage in simple Arabic, gives one natural example
  // sentence using it (with its Arabic translation), and breaks out
  // the key words with their Arabic meanings. The result is stored
  // as a photo_translations row owned by the student, and its id is
  // what the pronunciation audio action keys on — the platform voice
  // only ever speaks English text the server itself produced and
  // stored, never arbitrary client-supplied text. A photo with no
  // readable English text returns found=false so the client asks for
  // a clearer photo instead of inventing a translation.

  translatePhotoText: defineAction({
    description:
      "Instant translation by photo: reads the English word or sentence in the student's photo, translates it into Arabic, explains its meaning and usage in simple Arabic, gives one natural English example sentence with its Arabic translation, and lists the key English words with their Arabic meanings. The translation is stored under the student's account and its id returned, so the pronunciation audio can be fetched for exactly this text. Returns found=false when the photo holds no readable English text. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      imageMime: z.enum(["image/jpeg", "image/png"]),
      imageData: z.string().min(100).max(4_500_000),
    }),
    response: z.object({
      found: z.boolean(),
      id: z.number().int().nullable(),
      originalText: z.string(),
      translation: z.string(),
      explanation: z.string(),
      exampleEn: z.string(),
      exampleAr: z.string(),
      words: z.array(z.object({ en: z.string(), ar: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");

      const bin = atob(args.imageData);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (!imageSignatureMatches(bytes, args.imageMime)) throw new Error("invalid_image");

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
          ].join("\n");

      const resultSchema = z.object({
        found: z.boolean(),
        originalText: z.string(),
        translation: z.string(),
        explanation: z.string(),
        exampleEn: z.string(),
        exampleAr: z.string(),
        words: z.array(z.object({ en: z.string(), ar: z.string() })),
      });
      const result = await ctx.inference.complete(prompt, {
        system,
        images: [{ dataBase64: args.imageData, mimeType: args.imageMime }],
        schema: resultSchema,
        timeout_secs: 120,
      });

      const found = result.found
        && result.originalText.trim().length > 0
        && result.translation.trim().length > 0;
      if (!found) {
        return {
          found: false, id: null, originalText: "", translation: "",
          explanation: "", exampleEn: "", exampleAr: "", words: [],
        };
      }
      const words = result.words
        .map((w) => ({ en: w.en.trim(), ar: w.ar.trim() }))
        .filter((w) => w.en && w.ar)
        .slice(0, 6);
      const row = {
        originalText: result.originalText.trim().slice(0, 400),
        translation: result.translation.trim().slice(0, 800),
        explanation: result.explanation.trim().slice(0, 1200),
        exampleEn: result.exampleEn.trim().slice(0, 400),
        exampleAr: result.exampleAr.trim().slice(0, 800),
      };
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.photoTranslations)
        .values({
          userId: user.id,
          originalText: row.originalText,
          translation: row.translation,
          explanation: row.explanation,
          exampleEn: row.exampleEn,
          exampleAr: row.exampleAr,
          wordsJson: JSON.stringify(words),
        })
        .returning({ id: schema.photoTranslations.id });
      const saved = inserted[0];
      return {
        found: true,
        id: saved ? saved.id : null,
        ...row,
        words,
      };
    },
  }),

  getTranslationAudio: defineAction({
    description:
      "Pronunciation for ONE stored instant photo translation: returns a playable audio URL for one chunk of that translation's English text — the photographed word or sentence followed by its example sentence — spoken by the platform's natural production voice in English. The spoken text is re-read on the server from the student's own stored translation row (named by id only), so arbitrary text can never be synthesized. The text is split into chunks for a fast start (the client asks for part 0, 1, … up to total-1) and every chunk's MP3 is cached in blob storage under a hash of its exact text. Signed-in accounts only, and only the translation's owner can hear it.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: tokenField,
      translationId: z.number().int().min(1),
      part: z.number().int().min(0).max(11),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.photoTranslations)
        .where(eq(schema.photoTranslations.id, args.translationId))
        .limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id) return { ok: false, url: null, total: 0 };
      const speech = row.exampleEn.trim()
        ? `${row.originalText.trim()} ... ${row.exampleEn.trim()}`
        : row.originalText.trim();
      const chunks = splitSpeechChunks(speech);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/translate/v1/en/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: "en",
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  // ============ smart notebook (دفتر ملاحظات ذكي) ============
  //
  // The student writes their study notes (typed) or photographs a
  // page of their notebook, and the platform turns THOSE notes — and
  // nothing else — into study material: a faithful summary, the key
  // points, a self-check quiz (multiple-choice questions whose
  // answers come only from the notes), and review flashcards. The
  // processed note is stored as a smart_notes row owned by the
  // student, so their notebook persists on the account and they can
  // reopen, re-quiz and re-flip any note later, and delete it. A
  // photo with no readable notes returns ok=false so the client asks
  // for a clearer photo instead of inventing content.

  processSmartNote: defineAction({
    description:
      "Processes one smart-notebook entry: the student sends typed study notes or a photo of their notebook page (the photo call also returns the recognized notes text). The platform summarizes exactly those notes, extracts their key points, builds a self-check quiz (up to 5 four-option questions with the correct answer and a short explanation, all derived only from the notes) and review flashcards (up to 6 question/answer cards from the notes), then saves the note under the student's account and returns it in full. Returns ok=false with note=null when a photo holds no readable notes. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      lang: z.enum(["ar", "en"]),
      title: z.string().trim().max(120).optional(),
      text: z.string().trim().max(6000).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]).optional(),
      imageData: z.string().min(100).max(4_500_000).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      note: smartNoteSchema.nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");

      const hasImage = typeof args.imageData === "string" && typeof args.imageMime === "string";
      if (hasImage) {
        const bin = atob(args.imageData as string);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (!imageSignatureMatches(bytes, args.imageMime as string)) throw new Error("invalid_image");
      }
      if (!hasImage && !(args.text && args.text.trim().length >= 30)) throw new Error("notes_too_short");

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
          ].join("\n")
        : [
            "Fill the fields like this:",
            "- readable: true if the notes are readable and hold real study content, false otherwise.",
            "- title: a short, apt title for the notes (max 5 words) — used only if the student did not type a title themselves.",
            "- summary: a faithful summary of the notes in one or two short paragraphs (max 120 words) restating the student's ideas in their order, clearly — with nothing from outside the notes.",
            "- keyPoints: the 3 to 7 most important key points in the notes, each a short, clear, standalone sentence.",
            "- questions: 3 to 5 multiple-choice questions testing the student's grasp of their notes, each: q = the question text, options = 4 options (only one correct; the rest plausible distractors from the notes' own topic), answer = the index of the correct option (0 to 3), why = a short explanation of the correct answer grounded in the notes. Vary the correct option's position across questions.",
            "- cards: 4 to 6 review flashcards from the notes' most important ideas, each: front = a short question or term, back = its answer or brief definition from the notes themselves.",
          ].join("\n"));

      const resultSchema = z.object({
        readable: z.boolean(),
        sourceText: z.string(),
        title: z.string(),
        summary: z.string(),
        keyPoints: z.array(z.string()),
        questions: z.array(z.object({
          q: z.string(),
          options: z.array(z.string()),
          answer: z.number().int(),
          why: z.string(),
        })),
        cards: z.array(z.object({ front: z.string(), back: z.string() })),
      });
      const opts = { system, schema: resultSchema, timeout_secs: 150 };
      const result = hasImage
        ? await ctx.inference.complete(parts.join("\n"), {
            ...opts,
            images: [{ dataBase64: args.imageData as string, mimeType: args.imageMime as "image/jpeg" | "image/png" }],
          })
        : await ctx.inference.complete(parts.join("\n"), opts);

      const sourceText = (result.sourceText || args.text || "").trim();
      const questions = result.questions
        .map((q) => ({
          q: q.q.trim(),
          options: q.options.map((o) => o.trim()),
          answer: Math.max(0, Math.min(3, Math.round(q.answer))),
          why: q.why.trim(),
        }))
        .filter((q) => q.q && q.options.length === 4 && q.options.every(Boolean) && q.why)
        .slice(0, 5);
      const cards = result.cards
        .map((c) => ({ front: c.front.trim(), back: c.back.trim() }))
        .filter((c) => c.front && c.back)
        .slice(0, 6);
      const keyPoints = result.keyPoints.map((k) => k.trim()).filter(Boolean).slice(0, 7);
      const summary = result.summary.trim();
      const readable = result.readable && sourceText.length >= 10 && summary.length > 0
        && (questions.length > 0 || cards.length > 0);
      if (!readable) return { ok: false, note: null };

      const title = (args.title && args.title.trim())
        || result.title.trim().slice(0, 120)
        || (ar ? "ملاحظاتي" : "My notes");
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.smartNotes)
        .values({
          userId: user.id,
          title,
          sourceKind: hasImage ? "photo" : "typed",
          sourceText: sourceText.slice(0, 6000),
          summary: summary.slice(0, 2000),
          keyPointsJson: JSON.stringify(keyPoints),
          questionsJson: JSON.stringify(questions),
          cardsJson: JSON.stringify(cards),
        })
        .returning();
      ctx.invalidateQueries();
      const saved = inserted[0];
      if (!saved) return { ok: false, note: null };
      return { ok: true, note: smartNoteOf(saved) };
    },
  }),

  listSmartNotes: defineAction({
    description:
      "Lists the signed-in student's saved smart notes (دفتر الملاحظات الذكي), newest first: id, title, how the notes were entered (typed or photo), when they were saved, and how many quiz questions and review cards each note carries.",
    request: z.object({ token: tokenField }),
    response: z.object({
      notes: z.array(z.object({
        id: z.number().int(),
        title: z.string(),
        sourceKind: z.enum(["typed", "photo"]),
        createdAt: z.number(),
        questionCount: z.number().int(),
        cardCount: z.number().int(),
      })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.smartNotes)
        .where(eq(schema.smartNotes.userId, user.id))
        .orderBy(desc(schema.smartNotes.id))
        .limit(60);
      return {
        notes: rows.map((r) => ({
          id: r.id,
          title: r.title,
          sourceKind: r.sourceKind,
          createdAt: r.createdAt.getTime(),
          questionCount: parseJsonArray(r.questionsJson).length,
          cardCount: parseJsonArray(r.cardsJson).length,
        })),
      };
    },
  }),

  getSmartNote: defineAction({
    description:
      "Returns one of the signed-in student's saved smart notes in full — their original notes text, the summary, key points, self-check quiz and review flashcards — so they can study it again. Only the note's owner can open it.",
    request: z.object({
      token: tokenField,
      noteId: z.number().int().min(1),
    }),
    response: z.object({ note: smartNoteSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.smartNotes)
        .where(eq(schema.smartNotes.id, args.noteId))
        .limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id) return { note: null };
      return { note: smartNoteOf(row) };
    },
  }),

  deleteSmartNote: defineAction({
    description:
      "Deletes one of the signed-in student's saved smart notes (and its generated summary, quiz and flashcards with it). Only the note's owner can delete it.",
    request: z.object({
      token: tokenField,
      noteId: z.number().int().min(1),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.smartNotes)
        .where(and(eq(schema.smartNotes.id, args.noteId), eq(schema.smartNotes.userId, user.id)));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  // ================= lesson audio dialogue (تحويل الدرس لحوار صوتي) =================
  //
  // The student picks a lesson (one topic of one subject bank) and the
  // platform turns it into a short, fun spoken dialogue between two
  // characters — «نور» the teacher, who explains, and «عمر» the
  // curious student, who asks, wonders and sums up. The script is
  // written by the model from the lesson's OWN material only: the key
  // points and worked examples the bank's questions teach (the same
  // privileged topicSummary material behind the one-page summary) —
  // no fact from outside the lesson may enter the dialogue. The
  // finished dialogue is stored under the student's account, and
  // getLessonDialogueAudio voices THE STORED LINES with the
  // platform's natural production voice (never the device
  // synthesizer) — the client names only the dialogue id, line index
  // and chunk part, so arbitrary text can never be synthesized,
  // exactly like the stored assistant answers.

  createLessonDialogue: defineAction({
    description:
      "Turns one lesson (a topic of one subject bank) into a fun two-character audio dialogue — Nour the teacher explains the lesson's ideas while Omar the curious student asks, tries examples and sums up — written only from that lesson's own key points and worked examples in the platform bank. The dialogue is saved under the student's account and returned in full (lines with their speaker), ready to read and to play in the platform voice. Returns ok=false with dialogue=null when the lesson has too little material. Signed-in accounts only.",
    privileged: [PrivilegedContracts.topicSummary],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
      lang: z.enum(["ar", "en"]),
    }),
    response: z.object({
      ok: z.boolean(),
      dialogue: lessonDialogueSchema.nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const material = await ctx.executePrivileged(PrivilegedContracts.topicSummary, {
        bankId: args.bankId,
        topic: args.topic,
      });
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
        ? `الدرس: ${args.topic}\nنقاط الدرس الأساسية (المادة الوحيدة المسموح بها):\n${pointsBlock}${examplesBlock ? `\nأمثلة محلولة من الدرس:\n${examplesBlock}` : ""}\n\nاكتب الحوار الآن: كل سطر speaker يساوي "teacher" لنور أو "student" لعمر، وtext هو كلامه في السطر ده.`
        : `Lesson: ${args.topic}\nThe lesson's key points (the only material allowed):\n${pointsBlock}${examplesBlock ? `\nWorked examples from the lesson:\n${examplesBlock}` : ""}\n\nWrite the dialogue now: each line's speaker is "teacher" for Nour or "student" for Omar, and text is what they say in that line.`;
      const resultSchema = z.object({
        lines: z.array(z.object({
          speaker: z.enum(["teacher", "student"]),
          text: z.string(),
        })),
      });
      const result = await ctx.inference.complete(prompt, {
        system,
        schema: resultSchema,
        timeout_secs: 120,
      });
      const lines = result.lines
        .map((l) => ({ speaker: l.speaker, text: l.text.replace(/\s+/g, " ").trim().slice(0, 400) }))
        .filter((l) => l.text.length >= 2)
        .slice(0, 16);
      const speakers = new Set(lines.map((l) => l.speaker));
      if (lines.length < 6 || speakers.size < 2) return { ok: false, dialogue: null };
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.lessonDialogues)
        .values({
          userId: user.id,
          bankId: args.bankId,
          topic: args.topic,
          lang: args.lang,
          linesJson: JSON.stringify(lines),
        })
        .returning();
      ctx.invalidateQueries();
      const saved = inserted[0];
      if (!saved) return { ok: false, dialogue: null };
      return {
        ok: true,
        dialogue: {
          id: saved.id,
          bankId: saved.bankId,
          topic: saved.topic,
          lang: saved.lang,
          questionCount: material.topicCount,
          keyPoints,
          lines,
          createdAt: saved.createdAt.getTime(),
        },
      };
    },
  }),

  listLessonDialogues: defineAction({
    description:
      "Lists the signed-in student's saved lesson audio dialogues (تحويل الدرس لحوار صوتي), newest first: id, bank, lesson topic, language, line count and when each was made — so the student can reopen and replay a dialogue without regenerating it.",
    request: z.object({ token: tokenField }),
    response: z.object({
      dialogues: z.array(z.object({
        id: z.number().int(),
        bankId: z.string(),
        topic: z.string(),
        lang: z.enum(["ar", "en"]),
        lineCount: z.number().int(),
        createdAt: z.number(),
      })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.lessonDialogues)
        .where(eq(schema.lessonDialogues.userId, user.id))
        .orderBy(desc(schema.lessonDialogues.id))
        .limit(30);
      return {
        dialogues: rows.map((r) => ({
          id: r.id,
          bankId: r.bankId,
          topic: r.topic,
          lang: r.lang,
          lineCount: dialogueLinesOf(r).length,
          createdAt: r.createdAt.getTime(),
        })),
      };
    },
  }),

  getLessonDialogue: defineAction({
    description:
      "Returns one of the signed-in student's saved lesson audio dialogues in full — the lesson topic and every line with its speaker — so it can be read and played again. Only the dialogue's owner can open it. The lesson's key points are not stored with the dialogue, so they come back empty here (they are returned at creation time).",
    request: z.object({
      token: tokenField,
      dialogueId: z.number().int().min(1),
    }),
    response: z.object({ dialogue: lessonDialogueSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.lessonDialogues)
        .where(eq(schema.lessonDialogues.id, args.dialogueId))
        .limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id) return { dialogue: null };
      return {
        dialogue: {
          id: row.id,
          bankId: row.bankId,
          topic: row.topic,
          lang: row.lang,
          questionCount: 0,
          keyPoints: [],
          lines: dialogueLinesOf(row),
          createdAt: row.createdAt.getTime(),
        },
      };
    },
  }),

  deleteLessonDialogue: defineAction({
    description:
      "Deletes one of the signed-in student's saved lesson audio dialogues. Only the dialogue's owner can delete it.",
    request: z.object({
      token: tokenField,
      dialogueId: z.number().int().min(1),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.lessonDialogues)
        .where(and(eq(schema.lessonDialogues.id, args.dialogueId), eq(schema.lessonDialogues.userId, user.id)));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  getLessonDialogueAudio: defineAction({
    description:
      "Returns a playable audio URL for ONE chunk of ONE line of a stored lesson audio dialogue, voiced by the platform's natural production voice in the dialogue's own language — never the device synthesizer. The spoken text is re-read on the server from the student's own stored dialogue (the client names only the dialogue id, line index and chunk part, so arbitrary text can never be synthesized). Lines are split into chunks for a fast start (the client asks for part 0, 1, … up to total-1) and every chunk's MP3 is cached in blob storage under a hash of its exact text, so a line is synthesized once and then served instantly. Signed-in accounts only, and only the dialogue's owner can hear it.",
    privileged: [PrivilegedContracts.synthesizeSpeech],
    request: z.object({
      token: z.string().min(10).max(120),
      dialogueId: z.number().int().min(1),
      lineIndex: z.number().int().min(0).max(15),
      part: z.number().int().min(0).max(23),
    }),
    response: z.object({
      ok: z.boolean(),
      url: z.string().nullable(),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, url: null, total: 0 };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.lessonDialogues)
        .where(eq(schema.lessonDialogues.id, args.dialogueId))
        .limit(1);
      const row = rows[0];
      if (!row || row.userId !== user.id) return { ok: false, url: null, total: 0 };
      const lines = dialogueLinesOf(row);
      const line = lines[args.lineIndex];
      if (!line) return { ok: false, url: null, total: 0 };
      const chunks = splitSpeechChunks(line.text);
      const chunk = chunks[args.part];
      if (!chunk) return { ok: false, url: null, total: chunks.length };
      const key = `audio/dialogue/v1/${line.speaker}/${row.lang}/${await sha256Hex(chunk)}.mp3`;
      if (!(await ctx.blobs.head(key))) {
        const res = await ctx.executePrivileged(PrivilegedContracts.synthesizeSpeech, {
          text: chunk,
          language: row.lang,
        });
        if (!res.ok || !res.audioBase64) return { ok: false, url: null, total: chunks.length };
        const bin = atob(res.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
      }
      return { ok: true, url: await ctx.blobs.getUrl(key), total: chunks.length };
    },
  }),

  // ============ curriculum facts admin (إدارة حقائق المنهج) ============
  // The AI assistant answers from these rows (see askAssistant). When
  // the curriculum changes, an admin updates the facts here and the
  // assistant's answers follow the new curriculum on its very next
  // answer — no code change, no rebuild.

  adminListCurriculumFacts: defineAction({
    description:
      "Admin only: lists every stored curriculum fact (حقائق المنهج الحالي) the AI study assistant answers from, for the admin panel's curriculum-facts section.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      facts: z.array(z.object({
        id: z.number(),
        factKey: z.string().nullable(),
        factAr: z.string(),
        factEn: z.string(),
        keywords: z.string(),
        updatedAt: z.number(),
      })),
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { facts: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.curriculumFacts).orderBy(schema.curriculumFacts.id);
      return {
        facts: rows.map((f) => ({
          id: f.id,
          factKey: f.factKey,
          factAr: f.factAr,
          factEn: f.factEn,
          keywords: f.keywords,
          updatedAt: f.updatedAt.getTime(),
        })),
      };
    },
  }),

  adminUpsertCurriculumFact: defineAction({
    description:
      "Admin only: adds a new curriculum fact or updates an existing one (Arabic + English text plus comma-separated match keywords). The AI study assistant answers from the updated facts immediately, so editing a fact when the curriculum changes changes the assistant's answers to the new curriculum.",
    request: z.object({
      token: z.string().min(10).max(120),
      id: z.number().int().positive().optional(),
      factAr: z.string().trim().min(5).max(1500),
      factEn: z.string().trim().min(5).max(1500),
      keywords: z.string().trim().max(500).default(""),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      if (args.id) {
        const rows = await db.select().from(schema.curriculumFacts).where(eq(schema.curriculumFacts.id, args.id)).limit(1);
        if (!rows[0]) return { ok: false, error: "fact_not_found" };
        await db
          .update(schema.curriculumFacts)
          .set({ factAr: args.factAr, factEn: args.factEn, keywords: args.keywords, updatedAt: new Date() })
          .where(eq(schema.curriculumFacts.id, args.id));
      } else {
        await db.insert(schema.curriculumFacts).values({
          factAr: args.factAr,
          factEn: args.factEn,
          keywords: args.keywords,
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  adminDeleteCurriculumFact: defineAction({
    description:
      "Admin only: deletes one curriculum fact. The AI study assistant stops using it from its next answer (a built-in fallback still guards the current 3rd-secondary English story fact).",
    request: z.object({
      token: z.string().min(10).max(120),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      await db.delete(schema.curriculumFacts).where(eq(schema.curriculumFacts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  // ============ official announcements & contests (إعلانات ومسابقات رسمية) ============
  // Published only by an admin (admin panel → الإعلانات والمسابقات).
  // An announcement reaches every student, or only the students of one
  // grade when `targetGrade` is set; a contest additionally carries a
  // prize description and students enter it with one tap (one entry
  // row per student per contest). Students are notified through the
  // notification center (see ensureStateNotifications).

  getAnnouncements: defineAction({
    description:
      "Returns the official announcements and contests from the admin that target the signed-in account: everything published for all students plus, for a student, the ones published for exactly their grade (non-student accounts see all of them). Newest first, each with its prize (contests), optional deadline, total contest entries and whether the caller already entered the contest.",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      items: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["announcement", "contest"]),
          title: z.string(),
          body: z.string(),
          prize: z.string().nullable(),
          targetGrade: z.string().nullable(),
          endsAt: z.number().nullable(),
          entriesCount: z.number(),
          entered: z.boolean(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, items: [] };
      await materializeScheduled(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.announcements).orderBy(desc(schema.announcements.id)).limit(100);
      const visible = user.role === "student"
        ? rows.filter((a) => a.targetGrade === null || a.targetGrade === user.grade)
        : rows;
      const entryRows = await db
        .select({ announcementId: schema.announcementEntries.announcementId, userId: schema.announcementEntries.userId })
        .from(schema.announcementEntries);
      const counts = new Map<number, number>();
      const mine = new Set<number>();
      for (const e of entryRows) {
        counts.set(e.announcementId, (counts.get(e.announcementId) ?? 0) + 1);
        if (e.userId === user.id) mine.add(e.announcementId);
      }
      return {
        ok: true,
        items: visible.map((a) => ({
          id: a.id,
          kind: a.kind,
          title: a.title,
          body: a.body,
          prize: a.prize,
          targetGrade: a.targetGrade,
          endsAt: a.endsAt ? a.endsAt.getTime() : null,
          entriesCount: counts.get(a.id) ?? 0,
          entered: mine.has(a.id),
          createdAt: a.createdAt.getTime(),
        })),
      };
    },
  }),

  joinOfficialContest: defineAction({
    description:
      "Enters the signed-in student into one official admin contest (اشتراك في مسابقة رسمية). Only students may enter, only a contest (not a plain announcement), only one targeting all students or exactly the student's grade, and only before its deadline when it has one. Entering twice is a no-op that still answers ok with entered=true.",
    request: z.object({
      token: tokenField,
      announcementId: z.number().int().positive(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      entered: z.boolean(),
      entriesCount: z.number(),
    }),
    async handler(ctx, args) {
      const fail = (error: string) => ({ ok: false, error, entered: false, entriesCount: 0 });
      const user = await userForToken(ctx, args.token);
      if (!user) return fail("unauthorized");
      if (user.role !== "student") return fail("students_only");
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.announcements).where(eq(schema.announcements.id, args.announcementId)).limit(1);
      const ann = rows[0];
      if (!ann) return fail("not_found");
      if (ann.kind !== "contest") return fail("not_contest");
      if (ann.targetGrade !== null && ann.targetGrade !== user.grade) return fail("wrong_grade");
      if (ann.endsAt && ann.endsAt.getTime() < Date.now()) return fail("contest_ended");
      const existing = await db
        .select({ id: schema.announcementEntries.id })
        .from(schema.announcementEntries)
        .where(and(eq(schema.announcementEntries.announcementId, ann.id), eq(schema.announcementEntries.userId, user.id)))
        .limit(1);
      if (!existing[0]) {
        await db.insert(schema.announcementEntries).values({ announcementId: ann.id, userId: user.id });
      }
      const all = await db
        .select({ id: schema.announcementEntries.id })
        .from(schema.announcementEntries)
        .where(eq(schema.announcementEntries.announcementId, ann.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, entered: true, entriesCount: all.length };
    },
  }),

  adminListAnnouncements: defineAction({
    description:
      "Admin only: lists every official announcement and contest (newest first), each with its kind, prize, target grade, deadline and total contest entries, for the admin panel's announcements section.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      items: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["announcement", "contest"]),
          title: z.string(),
          body: z.string(),
          prize: z.string().nullable(),
          targetGrade: z.string().nullable(),
          endsAt: z.number().nullable(),
          entriesCount: z.number(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { items: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.announcements).orderBy(desc(schema.announcements.id)).limit(200);
      const entryRows = await db
        .select({ announcementId: schema.announcementEntries.announcementId })
        .from(schema.announcementEntries);
      const counts = new Map<number, number>();
      for (const e of entryRows) counts.set(e.announcementId, (counts.get(e.announcementId) ?? 0) + 1);
      return {
        items: rows.map((a) => ({
          id: a.id,
          kind: a.kind,
          title: a.title,
          body: a.body,
          prize: a.prize,
          targetGrade: a.targetGrade,
          endsAt: a.endsAt ? a.endsAt.getTime() : null,
          entriesCount: counts.get(a.id) ?? 0,
          createdAt: a.createdAt.getTime(),
        })),
      };
    },
  }),

  adminUpsertAnnouncement: defineAction({
    description:
      "Admin only: publishes a new official announcement or contest, or edits an existing one. kind is 'announcement' or 'contest' (a contest carries the prize text); targetGrade null reaches every student, otherwise only students of that one grade see it and get notified. endsAt is an optional deadline date (YYYY-MM-DD) after which a contest stops accepting entries.",
    request: z.object({
      token: z.string().min(10).max(120),
      id: z.number().int().positive().optional(),
      kind: z.enum(["announcement", "contest"]),
      title: z.string().trim().min(3).max(200),
      body: z.string().trim().min(5).max(3000),
      prize: z.string().trim().max(300).optional(),
      targetGrade: z.string().regex(/^(prim|prep|sec)[1-6]$/).nullable().optional(),
      endsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), id: z.number().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized", id: null };
      const db = ctx.db<typeof schema>();
      const prize = args.kind === "contest" ? (args.prize?.trim() ? args.prize.trim() : null) : null;
      const endsAt = args.endsAt ? new Date(`${args.endsAt}T23:59:59`) : null;
      if (args.endsAt && Number.isNaN(endsAt?.getTime())) return { ok: false, error: "invalid_date", id: null };
      const values = {
        kind: args.kind,
        title: args.title,
        body: args.body,
        prize,
        targetGrade: args.targetGrade ?? null,
        endsAt,
      };
      if (args.id) {
        const rows = await db.select({ id: schema.announcements.id }).from(schema.announcements).where(eq(schema.announcements.id, args.id)).limit(1);
        if (!rows[0]) return { ok: false, error: "not_found", id: null };
        await db.update(schema.announcements).set(values).where(eq(schema.announcements.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, id: args.id };
      }
      const inserted = await db
        .insert(schema.announcements)
        .values({ ...values, createdByUserId: admin.id })
        .returning({ id: schema.announcements.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, id: inserted[0]?.id ?? null };
    },
  }),

  adminDeleteAnnouncement: defineAction({
    description:
      "Admin only: deletes one official announcement or contest together with all of its contest entries. Students stop seeing it at once.",
    request: z.object({
      token: z.string().min(10).max(120),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const admin = await requireAdmin(ctx, args.token);
      if (!admin) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      await db.delete(schema.announcementEntries).where(eq(schema.announcementEntries.announcementId, args.id));
      await db.delete(schema.announcements).where(eq(schema.announcements.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  // ================= learning path (المسار التعليمي) =================

  getLearningPath: defineAction({
    description:
      "Returns one subject bank's learning path: its topics in bank order as stages, each with the signed-in student's attempts, best score and pass state on that topic. A stage is passed by a topic quiz of at least 5 questions scored 60% or more; a stage unlocks only when every earlier stage is passed. Signed-in accounts only.",
    privileged: [PrivilegedContracts.bankTopics],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      bankId: z.string(),
      total: z.number(),
      passedCount: z.number(),
      stages: z.array(
        z.object({
          name: z.string(),
          count: z.number(),
          attempts: z.number(),
          bestPct: z.number().nullable(),
          passed: z.boolean(),
          unlocked: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.attempts)
        .where(and(eq(schema.attempts.userId, user.id), eq(schema.attempts.bankId, args.bankId)));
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
      const stages = result.topics.map((tp) => {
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
      return {
        bankId: args.bankId,
        total: result.total,
        passedCount: stages.filter((s) => s.passed).length,
        stages,
      };
    },
  }),

  // ================= exam-night mode (وضع ليلة الامتحان) =================

  getExamNightSession: defineAction({
    description:
      "Builds one focused exam-night review session for a subject bank: short summaries for up to three of the bank's topics (each composed only from that topic's own questions' explanations, the same source as the audio explanations) plus 20 questions sampled from the whole bank with their answers and explanations for rapid review with instant feedback. The sample seed derives from the student's local date and account, so the session is stable through the day. Signed-in accounts only.",
    privileged: [PrivilegedContracts.sampleBank, PrivilegedContracts.bankTopics, PrivilegedContracts.topicScript],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      bankId: z.string(),
      summaries: z.array(z.object({ topic: z.string(), script: z.string(), facts: z.number() })),
      questions: z.array(questionSchema),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      let seed = user.id * 7919;
      for (let i = 0; i < args.today.length; i++) seed += args.today.charCodeAt(i) * (i + 3);
      const topicsResult = await ctx.executePrivileged(PrivilegedContracts.bankTopics, { bankId: args.bankId });
      const summaries: { topic: string; script: string; facts: number }[] = [];
      for (const tp of topicsResult.topics.slice(0, 3)) {
        try {
          const s = await ctx.executePrivileged(PrivilegedContracts.topicScript, {
            bankId: args.bankId,
            topic: tp.name,
          });
          if (s.facts > 0 && s.script.trim().length > 0) {
            summaries.push({ topic: tp.name, script: s.script, facts: s.facts });
          }
        } catch {
          // A topic without a composable summary is simply skipped.
        }
      }
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: args.bankId,
        count: 20,
        seed,
      });
      return { bankId: args.bankId, summaries, questions: sampled.questions };
    },
  }),

  // ================= one-page lesson summary (ملخص صفحة واحدة) =================

  getLessonSummary: defineAction({
    description:
      "Returns the one-page summary sheet for one topic (lesson) of one subject bank: the key laws/definitions/rules distilled from that topic's own questions' explanations, plus worked examples — real questions from the topic with their correct answer and full explanation. Composed entirely from the bank's own content; the client renders it as a clean printable page the student can save as an image or copy as text. Signed-in accounts only.",
    privileged: [PrivilegedContracts.topicSummary],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      bankId: z.string(),
      topic: z.string(),
      questionCount: z.number().int(),
      keyPoints: z.array(z.string()),
      examples: z.array(
        z.object({ q: z.string(), answer: z.string(), why: z.string() }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.topicSummary, {
        bankId: args.bankId,
        topic: args.topic,
      });
      return {
        bankId: args.bankId,
        topic: args.topic,
        questionCount: result.topicCount,
        keyPoints: result.keyPoints,
        examples: result.examples,
      };
    },
  }),

  // ================= mind maps (خرائط ذهنية لكل درس) =================

  getMindMap: defineAction({
    description:
      "Returns one lesson's mind map: the lesson as the central node and its own key points grouped into coloured branches — core ideas, laws & rules, definitions & terms, and further details — plus worked examples (real questions from the lesson with their correct answer and explanation). Everything is composed from the lesson's own questions; branches with no real material are omitted rather than invented. Signed-in accounts only.",
    privileged: [PrivilegedContracts.mindMap],
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      bankId: z.string(),
      topic: z.string(),
      questionCount: z.number().int(),
      branches: z.array(
        z.object({
          key: z.enum(["ideas", "laws", "definitions", "details"]),
          points: z.array(z.string()),
        }),
      ),
      examples: z.array(
        z.object({ q: z.string(), answer: z.string(), why: z.string() }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const result = await ctx.executePrivileged(PrivilegedContracts.mindMap, {
        bankId: args.bankId,
        topic: args.topic,
      });
      // Group the lesson's own points into branches by what each point
      // actually is. Patterns cover Arabic and English banks: a
      // definition names or defines a term; a law/rule states a rule,
      // formula, grammar rule or procedure; everything else is a core
      // idea of the lesson. Overflow ideas become "details" so no
      // branch grows unreadably long.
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
      // Keep the details branch readable on a phone: at most 8 points.
      details.splice(8);
      const branches: { key: "ideas" | "laws" | "definitions" | "details"; points: string[] }[] = [];
      if (ideas.length > 0) branches.push({ key: "ideas", points: ideas });
      if (laws.length > 0) branches.push({ key: "laws", points: laws });
      if (definitions.length > 0) branches.push({ key: "definitions", points: definitions });
      if (details.length > 0) branches.push({ key: "details", points: details });
      // A lesson whose points all landed in one branch still reads as a
      // map: split that branch's tail into "details" so the centre has
      // at least two branches to connect.
      if (branches.length === 1 && branches[0]!.points.length >= 6) {
        const only = branches[0]!;
        const tail = only.points.splice(Math.ceil(only.points.length / 2));
        branches.push({ key: "details", points: tail });
      }
      return {
        bankId: args.bankId,
        topic: args.topic,
        questionCount: result.topicCount,
        branches,
        examples: result.examples,
      };
    },
  }),

  // ================= performance analytics (تحليل الأداء) =================

  getAnalytics: defineAction({
    description:
      "Returns the signed-in student's performance analytics: for each of the last 8 Monday-start weeks and each subject they attempted, the question-weighted average score (correct ÷ answered), attempt and question counts, plus an overall weekly series. Each subject carries a trend (up/down/flat/new) comparing the second half of its active weeks against the first half. Signed-in accounts only.",
    request: z.object({ token: tokenField }),
    response: z.object({
      weeks: z.array(z.string()),
      subjects: z.array(
        z.object({
          subject: z.string(),
          points: z.array(
            z.object({
              weekStart: z.string(),
              avgPct: z.number().nullable(),
              attempts: z.number(),
              questions: z.number(),
            }),
          ),
          trend: z.enum(["up", "down", "flat", "new"]),
          avgPct: z.number().nullable(),
          attempts: z.number(),
        }),
      ),
      overall: z.array(
        z.object({
          weekStart: z.string(),
          avgPct: z.number().nullable(),
          attempts: z.number(),
          questions: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const todayUtc = new Date().toISOString().slice(0, 10);
      const thisMonday = leagueWeekStart(todayUtc);
      const weeks: string[] = [];
      for (let i = 7; i >= 0; i--) weeks.push(shiftLocalDate(thisMonday, -7 * i));
      const weekIndex = new Map(weeks.map((w, i) => [w, i]));
      type Bucket = { correct: number; total: number; attempts: number };
      const blankBuckets = (): Bucket[] => weeks.map(() => ({ correct: 0, total: 0, attempts: 0 }));
      const overallBuckets = blankBuckets();
      const subjectBuckets = new Map<string, Bucket[]>();
      const rows = await db
        .select()
        .from(schema.attempts)
        .where(eq(schema.attempts.userId, user.id));
      for (const r of rows) {
        const day = r.createdAt.toISOString().slice(0, 10);
        const idx = weekIndex.get(leagueWeekStart(day));
        if (idx === undefined) continue;
        const ob = overallBuckets[idx]!;
        ob.correct += r.correct;
        ob.total += r.total;
        ob.attempts += 1;
        let sb = subjectBuckets.get(r.subject);
        if (!sb) {
          sb = blankBuckets();
          subjectBuckets.set(r.subject, sb);
        }
        const b = sb[idx]!;
        b.correct += r.correct;
        b.total += r.total;
        b.attempts += 1;
      }
      const pct = (b: Bucket): number | null =>
        b.total > 0 ? Math.round((b.correct / b.total) * 1000) / 10 : null;
      const toPoints = (buckets: Bucket[]) =>
        buckets.map((b, i) => ({
          weekStart: weeks[i]!,
          avgPct: pct(b),
          attempts: b.attempts,
          questions: b.total,
        }));
      const subjects = [...subjectBuckets.entries()]
        .map(([subject, buckets]) => {
          const active = buckets.filter((b) => b.attempts > 0);
          let trend: "up" | "down" | "flat" | "new" = "new";
          if (active.length >= 2) {
            const half = Math.floor(active.length / 2);
            const first = active.slice(0, half);
            const second = active.slice(half);
            const avgOf = (bs: Bucket[]): number => {
              const c = bs.reduce((s, b) => s + b.correct, 0);
              const t = bs.reduce((s, b) => s + b.total, 0);
              return t > 0 ? (c / t) * 100 : 0;
            };
            const diff = avgOf(second) - avgOf(first);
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
        })
        .sort((a, b) => b.attempts - a.attempts);
      return { weeks, subjects, overall: toPoints(overallBuckets) };
    },
  }),

  // ================= community questions (مجتمع الأسئلة) =================

  listCommunityQuestions: defineAction({
    description:
      "Lists the newest community questions (optionally only one subject bank's), each with its author, the author's rank tier, the answer count and whether a best answer has been pinned. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/).optional(),
    }),
    response: z.object({ questions: z.array(communityQuestionSchema) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.communityQuestions)
        .orderBy(desc(schema.communityQuestions.id))
        .limit(120);
      const filtered = args.bankId ? rows.filter((r) => r.bankId === args.bankId) : rows;
      const shown = filtered.slice(0, 60);
      const userRows = await db
        .select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, role: schema.users.role })
        .from(schema.users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      const rankTiers = await allTimeRankTiers(ctx);
      const answerRows = await db
        .select({ questionId: schema.communityAnswers.questionId, isBest: schema.communityAnswers.isBest })
        .from(schema.communityAnswers);
      const counts = new Map<number, { count: number; hasBest: boolean }>();
      for (const a of answerRows) {
        const cur = counts.get(a.questionId) ?? { count: 0, hasBest: false };
        cur.count += 1;
        if (a.isBest === 1) cur.hasBest = true;
        counts.set(a.questionId, cur);
      }
      return {
        questions: shown.map((q) => ({
          id: q.id,
          title: q.title,
          body: q.body,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          authorName: userOf.get(q.userId)?.name ?? "",
          authorIsAdmin: userOf.get(q.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(q.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(q.userId) ?? "bronze",
          mine: q.userId === user.id,
          answersCount: counts.get(q.id)?.count ?? 0,
          hasBest: counts.get(q.id)?.hasBest ?? false,
          createdAt: q.createdAt.toISOString(),
        })),
      };
    },
  }),

  getCommunityQuestion: defineAction({
    description:
      "Returns one community question with all its answers — the pinned best answer first, then the rest oldest-first — each answer carrying its author's name and rank tier. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      id: z.number().int().min(1),
    }),
    response: z.object({
      question: communityQuestionSchema.extend({ canPin: z.boolean() }),
      answers: z.array(communityAnswerSchema),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const qRows = await db
        .select()
        .from(schema.communityQuestions)
        .where(eq(schema.communityQuestions.id, args.id))
        .limit(1);
      const q = qRows[0];
      if (!q) throw new Error("question_not_found");
      const userRows = await db
        .select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, role: schema.users.role })
        .from(schema.users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      const rankTiers = await allTimeRankTiers(ctx);
      const aRows = await db
        .select()
        .from(schema.communityAnswers)
        .where(eq(schema.communityAnswers.questionId, q.id));
      const sorted = [...aRows].sort((a, b) =>
        b.isBest - a.isBest || a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
      );
      return {
        question: {
          id: q.id,
          title: q.title,
          body: q.body,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          authorName: userOf.get(q.userId)?.name ?? "",
          authorIsAdmin: userOf.get(q.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(q.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(q.userId) ?? "bronze",
          mine: q.userId === user.id,
          answersCount: aRows.length,
          hasBest: aRows.some((a) => a.isBest === 1),
          createdAt: q.createdAt.toISOString(),
          canPin: q.userId === user.id,
        },
        answers: sorted.map((a) => ({
          id: a.id,
          body: a.body,
          authorName: userOf.get(a.userId)?.name ?? "",
          authorIsAdmin: userOf.get(a.userId)?.role === "admin",
          authorAvatarPreset: userOf.get(a.userId)?.avatarPreset ?? null,
          authorRankTier: rankTiers.get(a.userId) ?? "bronze",
          isBest: a.isBest === 1,
          mine: a.userId === user.id,
          createdAt: a.createdAt.toISOString(),
        })),
      };
    },
  }),

  postCommunityQuestion: defineAction({
    description:
      "Posts a new community question about one subject bank's lessons for other students to answer. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      title: z.string().trim().min(3).max(120),
      body: z.string().trim().min(3).max(1000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const [grade = "", ...rest] = args.bankId.split("-");
      const stage = grade.startsWith("prim") ? "prim" : grade.startsWith("prep") ? "prep" : "sec";
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.communityQuestions)
        .values({
          userId: user.id,
          bankId: args.bankId,
          stage,
          grade,
          subject: rest.join("-"),
          title: args.title,
          body: args.body,
        })
        .returning({ id: schema.communityQuestions.id });
      const inserted = result[0];
      if (!inserted) throw new Error("postCommunityQuestion: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  postCommunityAnswer: defineAction({
    description:
      "Posts an answer to a community question. Signed-in accounts only.",
    request: z.object({
      token: tokenField,
      questionId: z.number().int().min(1),
      body: z.string().trim().min(2).max(1000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const qRows = await db
        .select({ id: schema.communityQuestions.id })
        .from(schema.communityQuestions)
        .where(eq(schema.communityQuestions.id, args.questionId))
        .limit(1);
      if (!qRows[0]) throw new Error("question_not_found");
      const result = await db
        .insert(schema.communityAnswers)
        .values({ questionId: args.questionId, userId: user.id, body: args.body })
        .returning({ id: schema.communityAnswers.id });
      const inserted = result[0];
      if (!inserted) throw new Error("postCommunityAnswer: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  pinBestAnswer: defineAction({
    description:
      "Pins one answer as the best answer of a community question — only the question's author can pin, and never their own answer. The pinned answer's author earns 15 points in the shared game-points pool (which also feeds their rank), awarded exactly once per answer via a dedupe ref. Re-pinning a different answer moves the pin; the earlier award is not revoked.",
    privileged: [PrivilegedContracts.supabaseSyncGameResult],
    request: z.object({
      token: tokenField,
      questionId: z.number().int().min(1),
      answerId: z.number().int().min(1),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      pointsAwarded: z.number(),
    }),
    async handler(ctx, args): Promise<{ ok: boolean; error: string | null; pointsAwarded: number }> {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "auth_required", pointsAwarded: 0 };
      const db = ctx.db<typeof schema>();
      const qRows = await db
        .select()
        .from(schema.communityQuestions)
        .where(eq(schema.communityQuestions.id, args.questionId))
        .limit(1);
      const q = qRows[0];
      if (!q) return { ok: false, error: "question_not_found", pointsAwarded: 0 };
      if (q.userId !== user.id) return { ok: false, error: "not_author", pointsAwarded: 0 };
      const aRows = await db
        .select()
        .from(schema.communityAnswers)
        .where(eq(schema.communityAnswers.id, args.answerId))
        .limit(1);
      const a = aRows[0];
      if (!a || a.questionId !== q.id) return { ok: false, error: "answer_not_found", pointsAwarded: 0 };
      if (a.userId === user.id) return { ok: false, error: "own_answer", pointsAwarded: 0 };
      await db
        .update(schema.communityAnswers)
        .set({ isBest: 0 })
        .where(eq(schema.communityAnswers.questionId, q.id));
      await db
        .update(schema.communityAnswers)
        .set({ isBest: 1 })
        .where(eq(schema.communityAnswers.id, a.id));
      // Award the answer's author exactly once per answer (dedupe ref).
      const ref = `bestanswer:${a.id}`;
      const existing = await db
        .select({ id: schema.gameResults.id })
        .from(schema.gameResults)
        .where(eq(schema.gameResults.ref, ref))
        .limit(1);
      let pointsAwarded = 0;
      if (!existing[0]) {
        await db.insert(schema.gameResults).values({
          userId: a.userId,
          gameType: "community",
          ref,
          bankId: q.bankId,
          stage: q.stage,
          grade: q.grade,
          subject: q.subject,
          points: BEST_ANSWER_POINTS,
          correct: 1,
          total: 1,
          durationSec: 0,
          localDate: args.today,
          dailyBonus: 0,
        });
        pointsAwarded = BEST_ANSWER_POINTS;
        const author = await userRowById(ctx, a.userId);
        if (author?.supabaseId) {
          try {
            await ctx.executePrivileged(PrivilegedContracts.supabaseSyncGameResult, {
              supabaseUserId: author.supabaseId,
              game: "community",
              points: BEST_ANSWER_POINTS,
            });
          } catch {
            // Best-effort mirror — the local award above is the record.
          }
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded };
    },
  }),
  getQuests: defineAction({
    description:
      "Returns the signed-in student's daily and weekly quests with live progress computed from their own real activity (exam questions answered, game rounds played, points earned by playing, online match wins), each quest's point reward, and whether its reward was already claimed for the current day/week.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      quests: z.array(
        z.object({
          id: z.string(),
          period: z.enum(["daily", "weekly"]),
          target: z.number(),
          reward: z.number(),
          progress: z.number(),
          claimed: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, quests: [] };
      const db = ctx.db<typeof schema>();
      const progress = await questProgressMap(ctx, user.id, args.today);
      const claimRows = await db
        .select({ ref: schema.gameResults.ref })
        .from(schema.gameResults)
        .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.gameType, "quest")));
      const claimedRefs = new Set(claimRows.map((r) => r.ref));
      return {
        ok: true,
        quests: QUEST_DEFS.map((def) => ({
          id: def.id,
          period: def.period,
          target: def.target,
          reward: def.reward,
          progress: Math.min(progress.get(def.id) ?? 0, def.target),
          claimed: claimedRefs.has(`quest:${def.id}:${questPeriodKey(def, args.today)}`),
        })),
      };
    },
  }),

  claimQuest: defineAction({
    description:
      "Claims a completed quest's point reward. The server recomputes the quest's progress from the student's real activity; the reward lands in the shared points pool exactly once per quest per day/week (dedupe ref), so it also moves the student's level, rank and league standing.",
    request: z.object({
      token: tokenField,
      questId: z.string().min(1).max(30),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), pointsAwarded: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      const def = QUEST_DEFS.find((d) => d.id === args.questId);
      if (!def) return { ok: false, error: "quest_not_found", pointsAwarded: 0 };
      const progress = await questProgressMap(ctx, user.id, args.today);
      if ((progress.get(def.id) ?? 0) < def.target) return { ok: false, error: "quest_incomplete", pointsAwarded: 0 };
      const db = ctx.db<typeof schema>();
      const ref = `quest:${def.id}:${questPeriodKey(def, args.today)}`;
      const existing = await db
        .select({ id: schema.gameResults.id })
        .from(schema.gameResults)
        .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.ref, ref)))
        .limit(1);
      if (existing[0]) return { ok: false, error: "already_claimed", pointsAwarded: 0 };
      await insertPoolRow(ctx, user, {
        gameType: "quest",
        points: def.reward,
        ref,
        bankId: "quest",
        subject: "quest",
        localDate: args.today,
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: def.reward };
    },
  }),

  getDailyReward: defineAction({
    description:
      "Returns the daily reward box state for the signed-in student: whether today's box was already claimed, the current consecutive-claim streak, and the streak/points the next claim would grant (the reward grows with the streak, with a bonus every 7th day). shieldReady is true when exactly one day was missed and a store-bought streak shield is held, so the next claim keeps the streak alive.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      claimedToday: z.boolean(),
      streak: z.number(),
      nextStreak: z.number(),
      nextPoints: z.number(),
      lastPoints: z.number(),
      shieldReady: z.boolean(),
    }),
    async handler(ctx, args) {
      const empty = { ok: false, claimedToday: false, streak: 0, nextStreak: 1, nextPoints: rewardPointsForStreak(1), lastPoints: 0, shieldReady: false };
      const user = await userForToken(ctx, args.token);
      if (!user) return empty;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.dailyRewards)
        .where(eq(schema.dailyRewards.userId, user.id))
        .orderBy(desc(schema.dailyRewards.id))
        .limit(1);
      const last = rows[0];
      if (!last) return { ...empty, ok: true };
      if (last.localDate === args.today) {
        return {
          ok: true,
          claimedToday: true,
          streak: last.streak,
          nextStreak: last.streak + 1,
          nextPoints: rewardPointsForStreak(last.streak + 1),
          lastPoints: last.points,
          shieldReady: false,
        };
      }
      const continues = last.localDate === shiftLocalDate(args.today, -1);
      // Missed exactly one day: a held streak shield (درع الحماس from the
      // points store) would keep the streak alive on today's claim.
      let shieldReady = false;
      if (!continues && last.localDate === shiftLocalDate(args.today, -2)) {
        const shields = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "streak_shield"),
            eq(schema.storePurchases.used, 0),
          ))
          .limit(1);
        shieldReady = Boolean(shields[0]);
      }
      const nextStreak = continues || shieldReady ? last.streak + 1 : 1;
      return {
        ok: true,
        claimedToday: false,
        streak: continues || shieldReady ? last.streak : 0,
        nextStreak,
        nextPoints: rewardPointsForStreak(nextStreak),
        lastPoints: last.points,
        shieldReady,
      };
    },
  }),

  claimDailyReward: defineAction({
    description:
      "Opens today's reward box: grants points that grow with the student's consecutive-claim-day streak (plus a bonus every 7th day) into the shared points pool, exactly once per local day PER ACCOUNT — the claim record lives on the server (daily_rewards, unique per user+day), so opening the platform on a second device can never grant the same day twice: the second device reads the same account record and gets 'already_claimed', and two claims racing in the same moment are stopped by the unique index (the losing insert is caught and answered 'already_claimed'). Claiming on back-to-back days builds the streak; skipping a day restarts it at 1 — unless the student holds a streak shield bought in the points store and missed exactly one day, in which case the shield is consumed and the streak continues (shieldUsed in the response).",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), pointsAwarded: z.number(), streak: z.number(), shieldUsed: z.boolean() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", pointsAwarded: 0, streak: 0, shieldUsed: false };
      const db = ctx.db<typeof schema>();
      // Any claim row for today — on ANY device — settles it. (Before
      // the 2026-12-06 fix only the newest row was consulted and the
      // insert below was unguarded, so two devices could both pass
      // the check and both be paid.)
      const todayRows = await db
        .select()
        .from(schema.dailyRewards)
        .where(and(eq(schema.dailyRewards.userId, user.id), eq(schema.dailyRewards.localDate, args.today)))
        .limit(1);
      if (todayRows[0]) {
        return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: todayRows[0].streak, shieldUsed: false };
      }
      const rows = await db
        .select()
        .from(schema.dailyRewards)
        .where(eq(schema.dailyRewards.userId, user.id))
        .orderBy(desc(schema.dailyRewards.id))
        .limit(1);
      const last = rows[0];
      let streak = last && last.localDate === shiftLocalDate(args.today, -1) ? last.streak + 1 : 1;
      // Exactly one missed day: a held streak shield would keep the
      // streak going. The shield is only PEEKED here — it is consumed
      // after the claim row is safely inserted, so a claim that loses
      // the two-device race never burns a shield for nothing.
      let shieldId: number | null = null;
      if (streak === 1 && last && last.localDate === shiftLocalDate(args.today, -2)) {
        const shields = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(
            eq(schema.storePurchases.userId, user.id),
            eq(schema.storePurchases.itemId, "streak_shield"),
            eq(schema.storePurchases.used, 0),
          ))
          .limit(1);
        if (shields[0]) {
          shieldId = shields[0].id;
          streak = last.streak + 1;
        }
      }
      const points = rewardPointsForStreak(streak);
      // The claim row goes in FIRST, under the (user_id, local_date)
      // unique index: if another device claimed in the meantime, this
      // insert is the one that fails, and the answer is the same
      // 'already_claimed' the pre-check above returns.
      try {
        await db.insert(schema.dailyRewards).values({ userId: user.id, localDate: args.today, streak, points });
      } catch (e) {
        const text = e instanceof Error ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : String(e);
        if (text.includes("UNIQUE constraint failed")) {
          const again = await db
            .select()
            .from(schema.dailyRewards)
            .where(and(eq(schema.dailyRewards.userId, user.id), eq(schema.dailyRewards.localDate, args.today)))
            .limit(1);
          return { ok: false, error: "already_claimed", pointsAwarded: 0, streak: again[0]?.streak ?? streak, shieldUsed: false };
        }
        throw e;
      }
      const shieldUsed = shieldId !== null;
      if (shieldId !== null) {
        await db
          .update(schema.storePurchases)
          .set({ used: 1 })
          .where(eq(schema.storePurchases.id, shieldId));
      }
      await insertPoolRow(ctx, user, {
        gameType: "rewardbox",
        points,
        ref: `rewardbox:${args.today}`,
        bankId: "rewardbox",
        subject: "rewardbox",
        localDate: args.today,
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: points, streak, shieldUsed };
    },
  }),

  getFriends: defineAction({
    description:
      "Returns the signed-in student's friends list — each friend's name, avatar, rank tier, level and total points — plus the student's own friend code (their personal link code) to share so others can add them.",
    request: z.object({ token: tokenField }),
    response: z.object({ ok: z.boolean(), myCode: z.string(), friends: z.array(personEntrySchema) }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, myCode: "", friends: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({ friendId: schema.friendships.friendId })
        .from(schema.friendships)
        .where(eq(schema.friendships.userId, user.id));
      const tiers = await allTimeRankTiers(ctx);
      const friends: PersonEntry[] = [];
      for (const r of rows) {
        const friend = await userRowById(ctx, r.friendId);
        if (friend && !friend.bannedAt) friends.push(await personEntry(ctx, friend, tiers));
      }
      friends.sort((a, b) => b.points - a.points);
      return { ok: true, myCode: user.linkCode, friends };
    },
  }),

  addFriend: defineAction({
    description:
      "Sends a friend invitation by the other student's personal friend code (the account's link code). The friendship is NOT created at once: a pending friend_requests row is written and the other student is notified (kind 'friend', ref friendreq:<id>, with the request id in the meta) so they can accept or decline from the notification center or the friends tab — outcome 'invited'. If the other student had already invited the caller, their pending invitation is accepted instead and the two become friends immediately — outcome 'friends'. Inviting/accepting awards NO points, ever (the owner's anti-farming rule). Errors: 'unauthorized', 'user_not_found', 'cannot_add_self', 'already_friends', 'already_invited'.",
    request: z.object({
      token: tokenField,
      code: z.string().trim().min(4).max(20),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      pointsAwarded: z.number(),
      outcome: z.enum(["invited", "friends"]).nullable(),
      friend: personEntrySchema.nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, pointsAwarded: 0, outcome: null, friend: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.linkCode, args.code.trim().toUpperCase()))
        .limit(1);
      const target = rows[0];
      if (!target || target.bannedAt) return { ...fail, error: "user_not_found" };
      if (target.id === user.id) return { ...fail, error: "cannot_add_self" };
      if (await areFriends(ctx, user.id, target.id)) return { ...fail, error: "already_friends" };
      const tiers = await allTimeRankTiers(ctx);
      // A pending invitation FROM the target TO me already exists:
      // inviting them back accepts theirs — friends at once.
      const incomingPending = await db
        .select()
        .from(schema.friendRequests)
        .where(
          and(
            eq(schema.friendRequests.fromUserId, target.id),
            eq(schema.friendRequests.toUserId, user.id),
            eq(schema.friendRequests.status, "pending"),
          ),
        )
        .limit(1);
      if (incomingPending[0]) {
        await db
          .update(schema.friendRequests)
          .set({ status: "accepted" })
          .where(eq(schema.friendRequests.id, incomingPending[0].id));
        await db.insert(schema.friendships).values([
          { userId: user.id, friendId: target.id },
          { userId: target.id, friendId: user.id },
        ]);
        await notify(ctx, target.id, "friend", `friendaccepted:${incomingPending[0].id}`, { name: user.name });
        ctx.invalidateQueries();
        return {
          ok: true,
          error: null,
          pointsAwarded: 0,
          outcome: "friends" as const,
          friend: await personEntry(ctx, target, tiers),
        };
      }
      const outgoingPending = await db
        .select({ id: schema.friendRequests.id })
        .from(schema.friendRequests)
        .where(
          and(
            eq(schema.friendRequests.fromUserId, user.id),
            eq(schema.friendRequests.toUserId, target.id),
            eq(schema.friendRequests.status, "pending"),
          ),
        )
        .limit(1);
      if (outgoingPending[0]) return { ...fail, error: "already_invited" };
      const inserted = await db
        .insert(schema.friendRequests)
        .values({ fromUserId: user.id, toUserId: target.id })
        .returning({ id: schema.friendRequests.id });
      const req = inserted[0];
      if (!req) return { ...fail, error: "server_error" };
      await notify(ctx, target.id, "friend", `friendreq:${req.id}`, {
        name: user.name,
        requestId: String(req.id),
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        pointsAwarded: 0,
        outcome: "invited" as const,
        friend: await personEntry(ctx, target, tiers),
      };
    },
  }),

  getFriendRequests: defineAction({
    description:
      "Returns the signed-in student's pending friend invitations: incoming ones (who invited me, with their person entry and the request id, to accept or decline) and outgoing ones (whom I invited and have not answered yet, cancellable).",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      incoming: z.array(z.object({ requestId: z.number(), person: personEntrySchema, createdAt: z.string() })),
      outgoing: z.array(z.object({ requestId: z.number(), person: personEntrySchema, createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, incoming: [], outgoing: [] };
      const db = ctx.db<typeof schema>();
      const tiers = await allTimeRankTiers(ctx);
      const inRows = await db
        .select()
        .from(schema.friendRequests)
        .where(and(eq(schema.friendRequests.toUserId, user.id), eq(schema.friendRequests.status, "pending")))
        .orderBy(desc(schema.friendRequests.id));
      const outRows = await db
        .select()
        .from(schema.friendRequests)
        .where(and(eq(schema.friendRequests.fromUserId, user.id), eq(schema.friendRequests.status, "pending")))
        .orderBy(desc(schema.friendRequests.id));
      const incoming: { requestId: number; person: PersonEntry; createdAt: string }[] = [];
      for (const r of inRows) {
        const from = await userRowById(ctx, r.fromUserId);
        if (from && !from.bannedAt) {
          incoming.push({ requestId: r.id, person: await personEntry(ctx, from, tiers), createdAt: r.createdAt.toISOString() });
        }
      }
      const outgoing: { requestId: number; person: PersonEntry; createdAt: string }[] = [];
      for (const r of outRows) {
        const to = await userRowById(ctx, r.toUserId);
        if (to && !to.bannedAt) {
          outgoing.push({ requestId: r.id, person: await personEntry(ctx, to, tiers), createdAt: r.createdAt.toISOString() });
        }
      }
      return { ok: true, incoming, outgoing };
    },
  }),

  respondFriendRequest: defineAction({
    description:
      "Accepts or declines a pending friend invitation addressed to the signed-in student. Accepting writes the mutual friendship rows and notifies the sender that their invitation was accepted; declining just closes the request (the sender may invite again later). Errors: 'unauthorized', 'not_found', 'not_pending'.",
    request: z.object({
      token: tokenField,
      requestId: z.number().int().positive(),
      accept: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.friendRequests)
        .where(eq(schema.friendRequests.id, args.requestId))
        .limit(1);
      const req = rows[0];
      if (!req || req.toUserId !== user.id) return { ok: false, error: "not_found" };
      if (req.status !== "pending") return { ok: false, error: "not_pending" };
      if (!args.accept) {
        await db
          .update(schema.friendRequests)
          .set({ status: "declined" })
          .where(eq(schema.friendRequests.id, req.id));
        ctx.invalidateQueries();
        return { ok: true, error: null };
      }
      await db
        .update(schema.friendRequests)
        .set({ status: "accepted" })
        .where(eq(schema.friendRequests.id, req.id));
      if (!(await areFriends(ctx, user.id, req.fromUserId))) {
        await db.insert(schema.friendships).values([
          { userId: user.id, friendId: req.fromUserId },
          { userId: req.fromUserId, friendId: user.id },
        ]);
      }
      await notify(ctx, req.fromUserId, "friend", `friendaccepted:${req.id}`, { name: user.name });
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  cancelFriendRequest: defineAction({
    description:
      "Cancels a still-pending friend invitation the signed-in student sent (withdraws it before the other student answers). Errors: 'unauthorized', 'not_found', 'not_pending'.",
    request: z.object({ token: tokenField, requestId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.friendRequests)
        .where(eq(schema.friendRequests.id, args.requestId))
        .limit(1);
      const req = rows[0];
      if (!req || req.fromUserId !== user.id) return { ok: false, error: "not_found" };
      if (req.status !== "pending") return { ok: false, error: "not_pending" };
      await db
        .update(schema.friendRequests)
        .set({ status: "cancelled" })
        .where(eq(schema.friendRequests.id, req.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  removeFriend: defineAction({
    description: "Removes a friend from the signed-in student's friends list (both directions). Past challenge and match history is kept.",
    request: z.object({ token: tokenField, friendId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.friendships)
        .where(
          or(
            and(eq(schema.friendships.userId, user.id), eq(schema.friendships.friendId, args.friendId)),
            and(eq(schema.friendships.userId, args.friendId), eq(schema.friendships.friendId, user.id)),
          ),
        );
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  sendChallenge: defineAction({
    description:
      "Challenges a friend directly to a game: creates a waiting live duel on the given bank (kind 'duel'), a waiting online board-game match (kind 'board'), or a waiting live word race (kind 'wordrace') and invites exactly that friend to it — no code sharing needed. The friend accepts from their challenges list and is joined into the game at once. Errors: 'unauthorized', 'not_friends'.",
    request: z.object({
      token: z.string().min(10).max(120),
      friendId: z.number().int().positive(),
      kind: z.enum(["duel", "board", "wordrace"]),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/).optional(),
      game: z.enum(BOARD_GAME_TYPES).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      challengeId: z.number().nullable(),
      duelId: z.number().nullable(),
      matchId: z.number().nullable(),
      raceId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, challengeId: null, duelId: null, matchId: null, raceId: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      if (!(await areFriends(ctx, user.id, args.friendId))) return { ...fail, error: "not_friends" };
      const db = ctx.db<typeof schema>();
      if (args.kind === "duel") {
        if (!args.bankId) return { ...fail, error: "bank_required" };
        await db
          .update(schema.duels)
          .set({ status: "cancelled" })
          .where(and(eq(schema.duels.hostUserId, user.id), eq(schema.duels.status, "waiting")));
        const grade = args.bankId.split("-")[0] ?? "";
        const subject = args.bankId.split("-").slice(1).join("-");
        const stage = grade.replace(/[0-9]/g, "");
        const seedBytes = new Uint8Array(4);
        crypto.getRandomValues(seedBytes);
        const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
        const code = await makeDuelCode(ctx);
        const inserted = await db
          .insert(schema.duels)
          .values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id })
          .returning({ id: schema.duels.id });
        const row = inserted[0];
        if (!row) return { ...fail, error: "server_error" };
        const ch = await db
          .insert(schema.gameChallenges)
          .values({ fromUserId: user.id, toUserId: args.friendId, kind: "duel", refId: row.id })
          .returning({ id: schema.gameChallenges.id });
        if (ch[0]) {
          await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "duel" });
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: row.id, matchId: null, raceId: null };
      }
      if (args.kind === "wordrace") {
        await db
          .update(schema.wordRaces)
          .set({ status: "cancelled" })
          .where(and(eq(schema.wordRaces.hostUserId, user.id), eq(schema.wordRaces.status, "waiting")));
        const code = await makeWordRaceCode(ctx);
        const inserted = await db
          .insert(schema.wordRaces)
          .values({ code, seed: randomRaceSeed(), visibility: "code", hostUserId: user.id })
          .returning({ id: schema.wordRaces.id });
        const row = inserted[0];
        if (!row) return { ...fail, error: "server_error" };
        const ch = await db
          .insert(schema.gameChallenges)
          .values({ fromUserId: user.id, toUserId: args.friendId, kind: "wordrace", refId: row.id })
          .returning({ id: schema.gameChallenges.id });
        if (ch[0]) {
          await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "wordrace" });
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: null, matchId: null, raceId: row.id };
      }
      if (!args.game) return { ...fail, error: "game_required" };
      await db
        .update(schema.boardMatches)
        .set({ status: "cancelled" })
        .where(and(eq(schema.boardMatches.hostUserId, user.id), eq(schema.boardMatches.status, "waiting")));
      const code = await makeBoardCode(ctx);
      const inserted = await db
        .insert(schema.boardMatches)
        .values({ code, game: args.game, hostUserId: user.id, visibility: "code" })
        .returning({ id: schema.boardMatches.id });
      const row = inserted[0];
      if (!row) return { ...fail, error: "server_error" };
      const ch = await db
        .insert(schema.gameChallenges)
        .values({ fromUserId: user.id, toUserId: args.friendId, kind: "board", refId: row.id })
        .returning({ id: schema.gameChallenges.id });
      if (ch[0]) {
        await notify(ctx, args.friendId, "challenge", `challenge:${ch[0].id}`, { name: user.name, gameKind: "board" });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, challengeId: ch[0]?.id ?? null, duelId: null, matchId: row.id, raceId: null };
    },
  }),

  getChallenges: defineAction({
    description:
      "Returns the signed-in student's pending game challenges: incoming ones from friends (with the friend's name/avatar and what game they challenge to) and outgoing ones still waiting for the friend to accept. Challenges whose underlying duel/match already started or was cancelled are swept closed first.",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      incoming: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["duel", "board", "wordrace"]),
          game: z.enum(BOARD_GAME_TYPES).nullable(),
          bankId: z.string().nullable(),
          subject: z.string().nullable(),
          grade: z.string().nullable(),
          from: personEntrySchema,
          createdAt: z.string(),
        }),
      ),
      outgoing: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["duel", "board", "wordrace"]),
          game: z.enum(BOARD_GAME_TYPES).nullable(),
          bankId: z.string().nullable(),
          subject: z.string().nullable(),
          grade: z.string().nullable(),
          to: personEntrySchema,
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, incoming: [], outgoing: [] };
      await sweepChallenges(ctx);
      const db = ctx.db<typeof schema>();
      const tiers = await allTimeRankTiers(ctx);
      const incomingRows = await db
        .select()
        .from(schema.gameChallenges)
        .where(and(eq(schema.gameChallenges.toUserId, user.id), eq(schema.gameChallenges.status, "pending")))
        .orderBy(desc(schema.gameChallenges.id));
      const outgoingRows = await db
        .select()
        .from(schema.gameChallenges)
        .where(and(eq(schema.gameChallenges.fromUserId, user.id), eq(schema.gameChallenges.status, "pending")))
        .orderBy(desc(schema.gameChallenges.id));
      const describe = async (c: (typeof incomingRows)[number]) => {
        let game: (typeof BOARD_GAME_TYPES)[number] | null = null;
        let bankId: string | null = null;
        let subject: string | null = null;
        let grade: string | null = null;
        if (c.kind === "duel") {
          const rows = await db.select().from(schema.duels).where(eq(schema.duels.id, c.refId)).limit(1);
          if (rows[0]) {
            bankId = rows[0].bankId;
            subject = rows[0].subject;
            grade = rows[0].grade;
          }
        } else if (c.kind === "wordrace") {
          // A word race carries no bank/subject — the client labels it
          // from the kind alone.
        } else {
          const rows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, c.refId)).limit(1);
          if (rows[0]) game = rows[0].game;
        }
        return { game, bankId, subject, grade };
      };
      const incoming = [];
      for (const c of incomingRows) {
        const from = await userRowById(ctx, c.fromUserId);
        if (!from) continue;
        incoming.push({
          id: c.id,
          kind: c.kind,
          ...(await describe(c)),
          from: await personEntry(ctx, from, tiers),
          createdAt: c.createdAt.toISOString(),
        });
      }
      const outgoing = [];
      for (const c of outgoingRows) {
        const to = await userRowById(ctx, c.toUserId);
        if (!to) continue;
        outgoing.push({
          id: c.id,
          kind: c.kind,
          ...(await describe(c)),
          to: await personEntry(ctx, to, tiers),
          createdAt: c.createdAt.toISOString(),
        });
      }
      return { ok: true, incoming, outgoing };
    },
  }),

  respondChallenge: defineAction({
    description:
      "Accepts or declines a pending game challenge from a friend. Accepting joins the student into the waiting duel / board match / word race at once (it becomes active) and returns its id so the client can open the game room; declining cancels the underlying waiting game.",
    request: z.object({
      token: z.string().min(10).max(120),
      challengeId: z.number().int().positive(),
      accept: z.boolean(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      duelId: z.number().nullable(),
      matchId: z.number().nullable(),
      raceId: z.number().nullable(),
      game: z.enum(BOARD_GAME_TYPES).nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, duelId: null, matchId: null, raceId: null, game: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.gameChallenges)
        .where(eq(schema.gameChallenges.id, args.challengeId))
        .limit(1);
      const challenge = rows[0];
      if (!challenge || challenge.toUserId !== user.id || challenge.status !== "pending") {
        return { ...fail, error: "challenge_not_found" };
      }
      if (!args.accept) {
        await db.update(schema.gameChallenges).set({ status: "declined" }).where(eq(schema.gameChallenges.id, challenge.id));
        if (challenge.kind === "duel") {
          await db
            .update(schema.duels)
            .set({ status: "cancelled" })
            .where(and(eq(schema.duels.id, challenge.refId), eq(schema.duels.status, "waiting")));
        } else if (challenge.kind === "wordrace") {
          await db
            .update(schema.wordRaces)
            .set({ status: "cancelled" })
            .where(and(eq(schema.wordRaces.id, challenge.refId), eq(schema.wordRaces.status, "waiting")));
        } else {
          await db
            .update(schema.boardMatches)
            .set({ status: "cancelled" })
            .where(and(eq(schema.boardMatches.id, challenge.refId), eq(schema.boardMatches.status, "waiting")));
        }
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: null, matchId: null, raceId: null, game: null };
      }
      if (challenge.kind === "duel") {
        const duelRows = await db.select().from(schema.duels).where(eq(schema.duels.id, challenge.refId)).limit(1);
        const duel = duelRows[0];
        if (!duel || duel.status !== "waiting" || duel.guestUserId !== null) {
          await db.update(schema.gameChallenges).set({ status: "cancelled" }).where(eq(schema.gameChallenges.id, challenge.id));
          return { ...fail, error: "challenge_expired" };
        }
        await db
          .update(schema.duels)
          .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
          .where(eq(schema.duels.id, duel.id));
        await db.update(schema.gameChallenges).set({ status: "accepted" }).where(eq(schema.gameChallenges.id, challenge.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: duel.id, matchId: null, raceId: null, game: null };
      }
      if (challenge.kind === "wordrace") {
        const raceRows = await db.select().from(schema.wordRaces).where(eq(schema.wordRaces.id, challenge.refId)).limit(1);
        const race = raceRows[0];
        if (!race || race.status !== "waiting" || race.guestUserId !== null) {
          await db.update(schema.gameChallenges).set({ status: "cancelled" }).where(eq(schema.gameChallenges.id, challenge.id));
          return { ...fail, error: "challenge_expired" };
        }
        await db
          .update(schema.wordRaces)
          .set({ guestUserId: user.id, status: "active", startedAt: new Date() })
          .where(eq(schema.wordRaces.id, race.id));
        await db.update(schema.gameChallenges).set({ status: "accepted" }).where(eq(schema.gameChallenges.id, challenge.id));
        ctx.invalidateQueries();
        return { ok: true, error: null, duelId: null, matchId: null, raceId: race.id, game: null };
      }
      const matchRows = await db.select().from(schema.boardMatches).where(eq(schema.boardMatches.id, challenge.refId)).limit(1);
      const match = matchRows[0];
      if (!match || match.status !== "waiting" || match.guestUserId !== null) {
        await db.update(schema.gameChallenges).set({ status: "cancelled" }).where(eq(schema.gameChallenges.id, challenge.id));
        return { ...fail, error: "challenge_expired" };
      }
      const now = new Date();
      await db
        .update(schema.boardMatches)
        .set({ guestUserId: user.id, status: "active", startedAt: now, updatedAt: now })
        .where(eq(schema.boardMatches.id, match.id));
      await db.update(schema.gameChallenges).set({ status: "accepted" }).where(eq(schema.gameChallenges.id, challenge.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, duelId: null, matchId: match.id, raceId: null, game: match.game };
    },
  }),

  getTeams: defineAction({
    description:
      "Returns the teams state for the signed-in student: their own team (members with each member's weekly points, rank tier and level, and the team's weekly total), and the weekly team leaderboard — every team's score is the sum of its members' weekly league points (game points + 2 per correct exam answer that week). Also lists joinable teams with member counts.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      myTeam: z
        .object({
          id: z.number(),
          name: z.string(),
          code: z.string(),
          isOwner: z.boolean(),
          weeklyPoints: z.number(),
          rank: z.number(),
          members: z.array(
            personEntrySchema.extend({ weeklyPoints: z.number(), isMe: z.boolean(), isOwner: z.boolean() }),
          ),
        })
        .nullable(),
      leaderboard: z.array(
        z.object({
          teamId: z.number(),
          name: z.string(),
          memberCount: z.number(),
          weeklyPoints: z.number(),
          isMine: z.boolean(),
        }),
      ),
      joinable: z.array(
        z.object({ teamId: z.number(), name: z.string(), memberCount: z.number(), weeklyPoints: z.number() }),
      ),
    }),
    async handler(ctx, args) {
      const empty = { ok: false, myTeam: null, leaderboard: [], joinable: [] };
      const user = await userForToken(ctx, args.token);
      if (!user) return empty;
      const db = ctx.db<typeof schema>();
      const weekStart = leagueWeekStart(args.today);
      const weekEnd = shiftLocalDate(weekStart, 6);
      const standings = await leagueStandings(ctx, weekStart, weekEnd);
      const weeklyByUser = new Map(standings.map((s) => [s.userId, s.points]));
      const teamRows = await db.select().from(schema.teams);
      const memberRows = await db.select().from(schema.teamMembers);
      const membersByTeam = new Map<number, number[]>();
      for (const m of memberRows) {
        const list = membersByTeam.get(m.teamId) ?? [];
        list.push(m.userId);
        membersByTeam.set(m.teamId, list);
      }
      const teamWeekly = (teamId: number) =>
        (membersByTeam.get(teamId) ?? []).reduce((s, uid) => s + (weeklyByUser.get(uid) ?? 0), 0);
      const ranked = teamRows
        .map((t) => ({
          teamId: t.id,
          name: t.name,
          memberCount: (membersByTeam.get(t.id) ?? []).length,
          weeklyPoints: teamWeekly(t.id),
        }))
        .sort((a, b) => b.weeklyPoints - a.weeklyPoints || b.memberCount - a.memberCount || a.teamId - b.teamId);
      const myMembership = memberRows.find((m) => m.userId === user.id);
      let myTeam: {
        id: number;
        name: string;
        code: string;
        isOwner: boolean;
        weeklyPoints: number;
        rank: number;
        members: (PersonEntry & { weeklyPoints: number; isMe: boolean; isOwner: boolean })[];
      } | null = null;
      if (myMembership) {
        const team = teamRows.find((t) => t.id === myMembership.teamId);
        if (team) {
          const tiers = await allTimeRankTiers(ctx);
          const memberEntries: (PersonEntry & { weeklyPoints: number; isMe: boolean; isOwner: boolean })[] = [];
          for (const uid of membersByTeam.get(team.id) ?? []) {
            const row = await userRowById(ctx, uid);
            if (!row) continue;
            const entry = await personEntry(ctx, row, tiers);
            memberEntries.push({
              ...entry,
              weeklyPoints: weeklyByUser.get(uid) ?? 0,
              isMe: uid === user.id,
              isOwner: uid === team.ownerUserId,
            });
          }
          memberEntries.sort((a, b) => b.weeklyPoints - a.weeklyPoints);
          myTeam = {
            id: team.id,
            name: team.name,
            code: team.code,
            isOwner: team.ownerUserId === user.id,
            weeklyPoints: teamWeekly(team.id),
            rank: ranked.findIndex((r) => r.teamId === team.id) + 1,
            members: memberEntries,
          };
        }
      }
      return {
        ok: true,
        myTeam,
        leaderboard: ranked.slice(0, 10).map((r) => ({ ...r, isMine: myMembership?.teamId === r.teamId })),
        joinable: ranked.map((r) => ({ teamId: r.teamId, name: r.name, memberCount: r.memberCount, weeklyPoints: r.weeklyPoints })),
      };
    },
  }),

  createTeam: defineAction({
    description:
      "Creates a team owned by the signed-in student (who becomes its first member) and returns its shareable join code. A student can belong to one team at a time. Errors: 'unauthorized', 'already_in_team', 'invalid_name'.",
    request: z.object({
      token: tokenField,
      name: z.string().trim().min(2).max(30),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), teamId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, teamId: null, code: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.teamMembers.id })
        .from(schema.teamMembers)
        .where(eq(schema.teamMembers.userId, user.id))
        .limit(1);
      if (existing[0]) return { ...fail, error: "already_in_team" };
      const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      let code = "";
      for (let attempt = 0; attempt < 12; attempt++) {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
        const clash = await db.select({ id: schema.teams.id }).from(schema.teams).where(eq(schema.teams.code, code)).limit(1);
        if (!clash[0]) break;
      }
      const inserted = await db
        .insert(schema.teams)
        .values({ name: args.name, code, ownerUserId: user.id })
        .returning({ id: schema.teams.id });
      const row = inserted[0];
      if (!row) return { ...fail, error: "server_error" };
      await db.insert(schema.teamMembers).values({ teamId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, teamId: row.id, code };
    },
  }),

  joinTeam: defineAction({
    description:
      "Joins a team by its shareable code. A student can belong to one team at a time. Errors: 'unauthorized', 'team_not_found', 'already_in_team'.",
    request: z.object({
      token: tokenField,
      code: z.string().trim().min(4).max(12),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), teamId: z.number().nullable(), teamName: z.string().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, teamId: null, teamName: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.teamMembers.id })
        .from(schema.teamMembers)
        .where(eq(schema.teamMembers.userId, user.id))
        .limit(1);
      if (existing[0]) return { ...fail, error: "already_in_team" };
      const rows = await db
        .select()
        .from(schema.teams)
        .where(eq(schema.teams.code, args.code.trim().toUpperCase()))
        .limit(1);
      const team = rows[0];
      if (!team) return { ...fail, error: "team_not_found" };
      const priorMembers = await db
        .select({ userId: schema.teamMembers.userId })
        .from(schema.teamMembers)
        .where(eq(schema.teamMembers.teamId, team.id));
      await db.insert(schema.teamMembers).values({ teamId: team.id, userId: user.id });
      for (const m of priorMembers) {
        await notify(ctx, m.userId, "team", `teamjoin:${team.id}:${user.id}`, { name: user.name, teamName: team.name });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, teamId: team.id, teamName: team.name };
    },
  }),

  leaveTeam: defineAction({
    description:
      "Leaves the signed-in student's current team. If the owner leaves, ownership passes to the longest-standing remaining member; a team left empty is deleted.",
    request: z.object({ token: tokenField }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const mine = await db
        .select()
        .from(schema.teamMembers)
        .where(eq(schema.teamMembers.userId, user.id))
        .limit(1);
      const membership = mine[0];
      if (!membership) return { ok: false, error: "not_in_team" };
      await db.delete(schema.teamMembers).where(eq(schema.teamMembers.id, membership.id));
      const teamRows = await db.select().from(schema.teams).where(eq(schema.teams.id, membership.teamId)).limit(1);
      const team = teamRows[0];
      if (team && team.ownerUserId === user.id) {
        const remaining = await db
          .select()
          .from(schema.teamMembers)
          .where(eq(schema.teamMembers.teamId, team.id))
          .orderBy(asc(schema.teamMembers.id));
        if (remaining[0]) {
          await db.update(schema.teams).set({ ownerUserId: remaining[0].userId }).where(eq(schema.teams.id, team.id));
        } else {
          await db.delete(schema.teams).where(eq(schema.teams.id, team.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getNotifications: defineAction({
    description:
      "Returns the signed-in student's notification center: the newest 50 notifications (friend challenges, tournament pairings and championships, new friends, teammates joining, a waiting daily reward, quests ready to claim, certificates earned, a seasonal challenge opening) plus the unread count for the bell badge. State-derived notifications are materialized on read, deduped so each event notifies once.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      unread: z.number(),
      items: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["challenge", "tournament", "reward", "quest", "friend", "team", "season", "certificate", "announcement"]),
          ref: z.string(),
          meta: z.record(z.string(), z.string()),
          read: z.boolean(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, unread: 0, items: [] };
      await ensureStateNotifications(ctx, user, args.today);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.userId, user.id))
        .orderBy(desc(schema.notifications.id))
        .limit(50);
      const parsedRows = rows.map((r) => {
        let meta: Record<string, string> = {};
        try {
          const parsed: unknown = JSON.parse(r.meta);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            meta = Object.fromEntries(
              Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
            );
          }
        } catch {
          meta = {};
        }
        return { row: r, meta };
      });
      // Friend-invitation notifications carry the live request status,
      // so the center shows accept/decline buttons only while the
      // invitation is still pending.
      const requestIds = parsedRows
        .filter((p) => p.row.kind === "friend" && p.meta.requestId)
        .map((p) => Number(p.meta.requestId))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (requestIds.length > 0) {
        const reqRows = await db
          .select({ id: schema.friendRequests.id, status: schema.friendRequests.status })
          .from(schema.friendRequests)
          .where(inArray(schema.friendRequests.id, requestIds));
        const statusById = new Map(reqRows.map((r) => [r.id, r.status]));
        for (const p of parsedRows) {
          const rid = Number(p.meta.requestId ?? 0);
          const status = statusById.get(rid);
          if (status) p.meta.requestStatus = status;
        }
      }
      return {
        ok: true,
        unread: rows.filter((r) => r.readAt === null).length,
        items: parsedRows.map(({ row: r, meta }) => ({
          id: r.id,
          kind: r.kind,
          ref: r.ref,
          meta,
          read: r.readAt !== null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  markNotificationsRead: defineAction({
    description:
      "Marks all of the signed-in student's notifications as read (called when the notification center is opened, so the bell badge clears).",
    request: z.object({ token: tokenField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.notifications)
        .set({ readAt: new Date() })
        .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getSeason: defineAction({
    description:
      "Returns the seasonal-challenges state for the signed-in student: the currently active season (back-to-school, mid-year exams, Ramadan, final exams) with its four tasks' live progress computed from the student's own activity inside the season window and each task's claim state, the next upcoming season with the days until it starts when none is active, and every seasonal certificate the student has earned in past seasons.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      active: z
        .object({
          id: z.string(),
          key: z.enum(["school", "midyear", "ramadan", "final"]),
          start: z.string(),
          end: z.string(),
          daysLeft: z.number(),
        })
        .nullable(),
      next: z
        .object({
          id: z.string(),
          key: z.enum(["school", "midyear", "ramadan", "final"]),
          start: z.string(),
          end: z.string(),
          daysUntil: z.number(),
        })
        .nullable(),
      tasks: z.array(
        z.object({
          id: z.string(),
          target: z.number(),
          reward: z.number(),
          progress: z.number(),
          claimed: z.boolean(),
        }),
      ),
      allDone: z.boolean(),
      certClaimed: z.boolean(),
      certs: z.array(z.object({ seasonId: z.string(), serial: z.number(), createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const empty = { ok: false, active: null, next: null, tasks: [], allDone: false, certClaimed: false, certs: [] };
      const user = await userForToken(ctx, args.token);
      if (!user) return empty;
      const db = ctx.db<typeof schema>();
      const { active, next } = seasonFor(args.today);
      const certRows = await db
        .select()
        .from(schema.certificates)
        .where(eq(schema.certificates.userId, user.id))
        .orderBy(desc(schema.certificates.id));
      const certs = certRows
        .filter((r) => r.kind.startsWith("season:"))
        .map((r) => ({ seasonId: r.kind.slice("season:".length), serial: r.id, createdAt: r.createdAt.toISOString() }));
      let tasks: { id: string; target: number; reward: number; progress: number; claimed: boolean }[] = [];
      let allDone = false;
      let certClaimed = false;
      if (active) {
        const progress = await seasonProgressMap(ctx, user.id, active.start, active.end < args.today ? active.end : args.today);
        const claimRows = await db
          .select({ ref: schema.gameResults.ref })
          .from(schema.gameResults)
          .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.gameType, "season")));
        const claimedRefs = new Set(claimRows.map((r) => r.ref));
        tasks = SEASON_TASK_DEFS.map((def) => ({
          id: def.id,
          target: def.target,
          reward: def.reward,
          progress: Math.min(progress.get(def.id) ?? 0, def.target),
          claimed: claimedRefs.has(`season:${active.id}:${def.id}`),
        }));
        allDone = tasks.every((tk) => tk.progress >= tk.target);
        certClaimed = certs.some((c) => c.seasonId === active.id);
      }
      return {
        ok: true,
        active: active
          ? { id: active.id, key: active.key, start: active.start, end: active.end, daysLeft: daysBetween(args.today, active.end) }
          : null,
        next: next
          ? { id: next.id, key: next.key, start: next.start, end: next.end, daysUntil: daysBetween(args.today, next.start) }
          : null,
        tasks,
        allDone,
        certClaimed,
        certs,
      };
    },
  }),

  claimSeasonTask: defineAction({
    description:
      "Claims one completed seasonal task's point reward. The server recomputes the task's progress from the student's real activity inside the active season's window; the reward lands in the shared points pool exactly once per task per season (dedupe ref). Errors: 'unauthorized', 'no_active_season', 'task_not_found', 'task_incomplete', 'already_claimed'.",
    request: z.object({
      token: tokenField,
      taskId: z.string().min(1).max(30),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), pointsAwarded: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      const { active } = seasonFor(args.today);
      if (!active) return { ok: false, error: "no_active_season", pointsAwarded: 0 };
      const def = SEASON_TASK_DEFS.find((d) => d.id === args.taskId);
      if (!def) return { ok: false, error: "task_not_found", pointsAwarded: 0 };
      const progress = await seasonProgressMap(ctx, user.id, active.start, args.today);
      if ((progress.get(def.id) ?? 0) < def.target) return { ok: false, error: "task_incomplete", pointsAwarded: 0 };
      const db = ctx.db<typeof schema>();
      const ref = `season:${active.id}:${def.id}`;
      const existing = await db
        .select({ id: schema.gameResults.id })
        .from(schema.gameResults)
        .where(and(eq(schema.gameResults.userId, user.id), eq(schema.gameResults.ref, ref)))
        .limit(1);
      if (existing[0]) return { ok: false, error: "already_claimed", pointsAwarded: 0 };
      await insertPoolRow(ctx, user, {
        gameType: "season",
        points: def.reward,
        ref,
        bankId: "season",
        subject: "season",
        localDate: args.today,
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: def.reward };
    },
  }),

  claimSeasonCertificate: defineAction({
    description:
      "Awards the active season's exclusive certificate once the student has completed all four seasonal tasks. The certificate exists only inside its season: it is written as a certificates row with kind 'season:<seasonId>' and can never be claimed after the season ends. Errors: 'unauthorized', 'no_active_season', 'season_incomplete', 'already_claimed'.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), serial: z.number().nullable() }),
    async handler(ctx, args) {
      const fail = { ok: false, serial: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const { active } = seasonFor(args.today);
      if (!active) return { ...fail, error: "no_active_season" };
      const progress = await seasonProgressMap(ctx, user.id, active.start, args.today);
      const allDone = SEASON_TASK_DEFS.every((def) => (progress.get(def.id) ?? 0) >= def.target);
      if (!allDone) return { ...fail, error: "season_incomplete" };
      const db = ctx.db<typeof schema>();
      const kind = `season:${active.id}`;
      const existing = await db
        .select({ id: schema.certificates.id })
        .from(schema.certificates)
        .where(and(eq(schema.certificates.userId, user.id), eq(schema.certificates.kind, kind)))
        .limit(1);
      if (existing[0]) return { ...fail, error: "already_claimed" };
      const inserted = await db
        .insert(schema.certificates)
        .values({ userId: user.id, kind })
        .returning({ id: schema.certificates.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, serial: inserted[0]?.id ?? null };
    },
  }),

  getTournament: defineAction({
    description:
      "Returns the current week's knockout tournament after settling it (finishing completed matches, pairing free entrants, crowning a champion when one student remains): the entrants with their win/elimination/champion state, all matches with both players' scores and progress, the caller's own entry state and their open match id, and the week's champion when decided. A finished previous week can be viewed by passing its Monday as `weekStart`.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      weekStart: z.string(),
      weekEnd: z.string(),
      isCurrentWeek: z.boolean(),
      joined: z.boolean(),
      myState: z.enum(["none", "playing", "eliminated", "champion"]).nullable(),
      myMatchId: z.number().nullable(),
      champion: personEntrySchema.nullable(),
      entries: z.array(
        personEntrySchema.extend({ wins: z.number(), eliminated: z.boolean(), champion: z.boolean(), isMe: z.boolean() }),
      ),
      matches: z.array(
        z.object({
          id: z.number(),
          round: z.number(),
          bankId: z.string(),
          subject: z.string(),
          grade: z.string(),
          status: z.enum(["active", "finished"]),
          a: z.object({ userId: z.number(), name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(), score: z.number(), correct: z.number(), answered: z.number() }),
          b: z.object({ userId: z.number(), name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(), score: z.number(), correct: z.number(), answered: z.number() }),
          winnerUserId: z.number().nullable(),
          isMine: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      const currentWeek = leagueWeekStart(args.today);
      const weekStart = args.weekStart ?? currentWeek;
      const weekEnd = shiftLocalDate(weekStart, 6);
      const empty = {
        ok: false,
        weekStart,
        weekEnd,
        isCurrentWeek: weekStart === currentWeek,
        joined: false,
        myState: null,
        myMatchId: null,
        champion: null,
        entries: [],
        matches: [],
      };
      if (!user) return empty;
      if (weekStart === currentWeek) await settleTournament(ctx, weekStart, args.today);
      else if (args.today > weekEnd) await settleTournament(ctx, weekStart, args.today);
      const db = ctx.db<typeof schema>();
      const tiers = await allTimeRankTiers(ctx);
      const entryRows = await db
        .select()
        .from(schema.tournamentEntries)
        .where(eq(schema.tournamentEntries.weekStart, weekStart))
        .orderBy(asc(schema.tournamentEntries.id));
      const matchRows = await db
        .select()
        .from(schema.tournamentMatches)
        .where(eq(schema.tournamentMatches.weekStart, weekStart))
        .orderBy(asc(schema.tournamentMatches.id));
      const entries = [];
      for (const e of entryRows) {
        const row = await userRowById(ctx, e.userId);
        if (!row) continue;
        entries.push({
          ...(await personEntry(ctx, row, tiers)),
          wins: e.wins,
          eliminated: e.eliminated === 1,
          champion: e.champion === 1,
          isMe: e.userId === user.id,
        });
      }
      entries.sort((a, b) => Number(b.champion) - Number(a.champion) || b.wins - a.wins || b.points - a.points);
      const nameOf = async (uid: number) => {
        const row = await userRowById(ctx, uid);
        return {
          name: row?.name ?? "",
          avatarPreset: row?.avatarPreset ?? null,
          avatarUrl: row ? await avatarUrlFor(ctx, row) : null,
        };
      };
      const matches = [];
      for (const m of matchRows) {
        const aInfo = await nameOf(m.aUserId);
        const bInfo = await nameOf(m.bUserId);
        matches.push({
          id: m.id,
          round: m.round,
          bankId: m.bankId,
          subject: m.bankId.split("-").slice(1).join("-"),
          grade: m.bankId.split("-")[0] ?? "",
          status: m.status,
          a: { userId: m.aUserId, name: aInfo.name, avatarPreset: aInfo.avatarPreset, avatarUrl: aInfo.avatarUrl, score: m.aScore, correct: m.aCorrect, answered: m.aAnswered },
          b: { userId: m.bUserId, name: bInfo.name, avatarPreset: bInfo.avatarPreset, avatarUrl: bInfo.avatarUrl, score: m.bScore, correct: m.bCorrect, answered: m.bAnswered },
          winnerUserId: m.winnerUserId,
          isMine: m.aUserId === user.id || m.bUserId === user.id,
        });
      }
      const myEntry = entryRows.find((e) => e.userId === user.id);
      const champEntry = entryRows.find((e) => e.champion === 1);
      const champRow = champEntry ? await userRowById(ctx, champEntry.userId) : null;
      const myOpenMatch = matchRows.find(
        (m) => m.status === "active" && (m.aUserId === user.id || m.bUserId === user.id),
      );
      return {
        ok: true,
        weekStart,
        weekEnd,
        isCurrentWeek: weekStart === currentWeek,
        joined: myEntry !== undefined,
        myState: !myEntry
          ? ("none" as const)
          : myEntry.champion === 1
            ? ("champion" as const)
            : myEntry.eliminated === 1
              ? ("eliminated" as const)
              : ("playing" as const),
        myMatchId: myOpenMatch?.id ?? null,
        champion: champRow ? await personEntry(ctx, champRow, tiers) : null,
        entries,
        matches,
      };
    },
  }),

  joinTournament: defineAction({
    description:
      "Enters the signed-in student into the current week's knockout tournament. Pairing into a first match happens as soon as another free entrant is available (settled on the next tournament read). Errors: 'unauthorized', 'already_joined'.",
    request: z.object({
      token: tokenField,
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const weekStart = leagueWeekStart(args.today);
      const existing = await db
        .select({ id: schema.tournamentEntries.id })
        .from(schema.tournamentEntries)
        .where(and(eq(schema.tournamentEntries.weekStart, weekStart), eq(schema.tournamentEntries.userId, user.id)))
        .limit(1);
      if (existing[0]) return { ok: false, error: "already_joined" };
      await db.insert(schema.tournamentEntries).values({ weekStart, userId: user.id });
      await settleTournament(ctx, weekStart, args.today);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getTournamentMatch: defineAction({
    description:
      "Returns one tournament match for a participant: both players' scores/progress, the shared 10 questions (text and options only — never the answers), the caller's own graded answers, and the winner once finished. Reading settles the week first, so a completed match is already advanced.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      match: z
        .object({
          id: z.number(),
          round: z.number(),
          bankId: z.string(),
          subject: z.string(),
          grade: z.string(),
          status: z.enum(["active", "finished"]),
          me: z.object({ name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(), score: z.number(), correct: z.number(), answered: z.number(), finished: z.boolean() }),
          opponent: z.object({ name: z.string(), avatarPreset: z.string().nullable(), avatarUrl: z.string().nullable(), score: z.number(), correct: z.number(), answered: z.number(), finished: z.boolean() }),
          winner: z.enum(["me", "opponent"]).nullable(),
          questions: z.array(z.object({ q: z.string(), options: z.array(z.string()) })),
          myAnswers: z.array(
            z.object({ qIndex: z.number(), chosen: z.number(), correct: z.boolean(), points: z.number(), correctAnswer: z.number() }),
          ),
          questionCount: z.number(),
          questionSeconds: z.number(),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", match: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.tournamentMatches).where(eq(schema.tournamentMatches.id, args.matchId)).limit(1);
      const found = rows[0];
      if (!found || (found.aUserId !== user.id && found.bUserId !== user.id)) {
        return { ok: false, error: "match_not_found", match: null };
      }
      await settleTournament(ctx, found.weekStart, args.today);
      const freshRows = await db.select().from(schema.tournamentMatches).where(eq(schema.tournamentMatches.id, args.matchId)).limit(1);
      const match = freshRows[0] ?? found;
      const isA = match.aUserId === user.id;
      const opponentId = isA ? match.bUserId : match.aUserId;
      const opponentRow = await userRowById(ctx, opponentId);
      const questions = await sampleTournamentQuestions(ctx, match);
      const myAnswerRows = await db
        .select()
        .from(schema.tournamentAnswers)
        .where(and(eq(schema.tournamentAnswers.matchId, match.id), eq(schema.tournamentAnswers.userId, user.id)))
        .orderBy(asc(schema.tournamentAnswers.qIndex));
      const meAnswered = isA ? match.aAnswered : match.bAnswered;
      const oppAnswered = isA ? match.bAnswered : match.aAnswered;
      return {
        ok: true,
        error: null,
        match: {
          id: match.id,
          round: match.round,
          bankId: match.bankId,
          subject: match.bankId.split("-").slice(1).join("-"),
          grade: match.bankId.split("-")[0] ?? "",
          status: match.status,
          me: {
            name: user.name,
            avatarPreset: user.avatarPreset,
            avatarUrl: await avatarUrlFor(ctx, user),
            score: isA ? match.aScore : match.bScore,
            correct: isA ? match.aCorrect : match.bCorrect,
            answered: meAnswered,
            finished: meAnswered >= TOURNAMENT_QUESTION_COUNT,
          },
          opponent: {
            name: opponentRow?.name ?? "",
            avatarPreset: opponentRow?.avatarPreset ?? null,
            avatarUrl: opponentRow ? await avatarUrlFor(ctx, opponentRow) : null,
            score: isA ? match.bScore : match.aScore,
            correct: isA ? match.bCorrect : match.aCorrect,
            answered: oppAnswered,
            finished: oppAnswered >= TOURNAMENT_QUESTION_COUNT,
          },
          winner: match.status !== "finished" || match.winnerUserId === null ? null : match.winnerUserId === user.id ? ("me" as const) : ("opponent" as const),
          questions: questions.map((q) => ({ q: q.q, options: q.options })),
          myAnswers: myAnswerRows.map((a) => ({
            qIndex: a.qIndex,
            chosen: a.chosen,
            correct: a.correct === 1,
            points: a.points,
            correctAnswer: questions[a.qIndex]?.answer ?? -1,
          })),
          questionCount: TOURNAMENT_QUESTION_COUNT,
          questionSeconds: TOURNAMENT_QUESTION_SECONDS,
        },
      };
    },
  }),

  submitTournamentAnswer: defineAction({
    description:
      "Grades one tournament-match answer server-side (the answer key is re-derived from the match's bank + seed, graded exactly like a live duel: 100 points plus up to 50 speed bonus). Each question can be answered once. When both players finish, the match closes, the winner advances (+30 pool points) and the loser is eliminated.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      matchId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(TOURNAMENT_QUESTION_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(60000),
      today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      points: z.number(),
      myScore: z.number(),
      myAnswered: z.number(),
      matchFinished: z.boolean(),
      winner: z.enum(["me", "opponent"]).nullable(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, matchFinished: false, winner: null };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.tournamentMatches).where(eq(schema.tournamentMatches.id, args.matchId)).limit(1);
      const match = rows[0];
      if (!match || (match.aUserId !== user.id && match.bUserId !== user.id)) {
        return { ...fail, error: "match_not_found" };
      }
      if (match.status !== "active") return { ...fail, error: "match_not_active" };
      const isA = match.aUserId === user.id;
      const questions = await sampleTournamentQuestions(ctx, match);
      const question = questions[args.qIndex];
      if (!question) return { ...fail, error: "match_not_found" };
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, TOURNAMENT_QUESTION_SECONDS * 1000 + 5000));
      const existing = await db
        .select()
        .from(schema.tournamentAnswers)
        .where(and(eq(schema.tournamentAnswers.matchId, match.id), eq(schema.tournamentAnswers.userId, user.id), eq(schema.tournamentAnswers.qIndex, args.qIndex)))
        .limit(1);
      if (existing[0]) {
        const cur = existing[0];
        return {
          ok: true,
          error: null,
          correct: cur.correct === 1,
          correctAnswer: question.answer,
          points: cur.points,
          myScore: isA ? match.aScore : match.bScore,
          myAnswered: isA ? match.aAnswered : match.bAnswered,
          matchFinished: false,
          winner: null,
        };
      }
      const correct = args.chosen === question.answer;
      const points = duelPointsFor(correct, elapsedMs);
      await db.insert(schema.tournamentAnswers).values({
        matchId: match.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs,
      });
      // Aggregates are recomputed from the answer rows (not incremented
      // from the possibly stale match row), so rapid consecutive answers
      // can never lose an update.
      const myRows = await db
        .select()
        .from(schema.tournamentAnswers)
        .where(and(eq(schema.tournamentAnswers.matchId, match.id), eq(schema.tournamentAnswers.userId, user.id)));
      const newScore = myRows.reduce((s, a) => s + a.points, 0);
      const newCorrect = myRows.reduce((s, a) => s + a.correct, 0);
      const newAnswered = myRows.length;
      await db
        .update(schema.tournamentMatches)
        .set(
          isA
            ? { aScore: newScore, aCorrect: newCorrect, aAnswered: newAnswered }
            : { bScore: newScore, bCorrect: newCorrect, bAnswered: newAnswered },
        )
        .where(eq(schema.tournamentMatches.id, match.id));
      const freshRows = await db.select().from(schema.tournamentMatches).where(eq(schema.tournamentMatches.id, match.id)).limit(1);
      const fresh = freshRows[0] ?? match;
      const finished = await finishTournamentMatch(ctx, fresh, args.today);
      if (finished.status === "finished") {
        await settleTournament(ctx, match.weekStart, args.today);
      }
      ctx.invalidateQueries();
      return {
        ok: true,
        error: null,
        correct,
        correctAnswer: question.answer,
        points,
        myScore: newScore,
        myAnswered: newAnswered,
        matchFinished: finished.status === "finished",
        winner: finished.status === "finished" && finished.winnerUserId !== null
          ? finished.winnerUserId === user.id
            ? ("me" as const)
            : ("opponent" as const)
          : null,
      };
    },
  }),

  recordPuzzleResult: defineAction({
    description:
      "Records a finished puzzle-game round (Sudoku, 2048 or Minesweeper) and awards its points server-side under the platform's shared vs-computer scheme — a win pays easy 2 / normal 4 / hard 10 points, a loss pays 0, exactly like the board games against the computer; 2048 has no difficulty and pays the normal win (4) when the 2048 tile is reached. The points land in the shared pool, so puzzle play moves the student's level, rank and league like every other game.",
    request: z.object({
      token: tokenField,
      game: z.enum(["sudoku", "g2048", "minesweeper"]),
      difficulty: z.enum(["easy", "normal", "hard"]),
      won: z.boolean(),
      score: z.number().int().min(0).max(1000000),
      durationSec: z.number().int().min(0).max(86400),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), pointsAwarded: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      // The shared vs-computer scheme (the same one the board games use):
      // a win pays by difficulty — easy 2, normal 4, hard 10 — and a loss
      // pays nothing. 2048 has no difficulty: reaching the 2048 tile is a
      // win at the normal rate. A Sudoku win also needs a plausible solve
      // time (30s+) before it pays.
      let points = 0;
      if (args.won) {
        if (args.game === "g2048") points = 4;
        else if (args.game !== "sudoku" || args.durationSec >= 30) {
          points = args.difficulty === "easy" ? 2 : args.difficulty === "normal" ? 4 : 10;
        }
      }
      if (points > 0 || args.won) {
        await insertPoolRow(ctx, user, {
          gameType: args.game,
          points,
          bankId: "puzzle",
          subject: args.game,
          correct: args.won ? 1 : 0,
          total: 1,
          durationSec: args.durationSec,
          localDate: args.localDate,
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: points };
    },
  }),

  equipCompanion: defineAction({
    description:
      "Equips (or clears with null) one companion-customization slot — hat, outfit or accessory — for the signed-in account. An item can be equipped only when the account owns it (bought in the points store) or has reached the player level that unlocks it for free; an admin-role account can equip any item (the admin unlock, no purchase and no points/level change). Errors: 'unknown_item', 'locked'.",
    request: z.object({
      token: z.string().min(10).max(120),
      slot: z.enum(["hat", "outfit", "accessory"]),
      itemId: z.string().min(1).max(40).nullable(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      if (args.itemId !== null) {
        const def = COMPANION_ITEMS.find((i) => i.id === args.itemId);
        if (!def || def.slot !== args.slot) return { ok: false, error: "unknown_item" };
        const points = await totalGamePoints(ctx, user.id);
        const level = effectiveLevel(user.levelOverride, points);
        const owned = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(eq(schema.storePurchases.userId, user.id), eq(schema.storePurchases.itemId, def.id)))
          .limit(1);
        const free = user.role === "admin" || (def.freeLevel !== null && level >= def.freeLevel);
        if (!owned[0] && !free) return { ok: false, error: "locked" };
      }
      const patch = args.slot === "hat"
        ? { companionHat: args.itemId }
        : args.slot === "outfit"
          ? { companionOutfit: args.itemId }
          : { companionAccessory: args.itemId };
      await db.update(schema.users).set(patch).where(eq(schema.users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  equipRobot: defineAction({
    description:
      "Equips (or clears with null) one robot-customization slot (outfit, glow color, signature motion/dance, hat, accessory or surrounding effect) for the signed-in account. An item can be equipped only when the account owns it (bought in the points store) or has reached the player level that unlocks it for free; an admin-role account can equip any item (the admin unlock, no purchase and no points/level change). Errors: 'unknown_item', 'locked'.",
    request: z.object({
      token: z.string().min(10).max(120),
      slot: z.enum(["outfit", "color", "anim", "hat", "accessory", "effect"]),
      itemId: z.string().min(1).max(40).nullable(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      if (args.itemId !== null) {
        const def = ROBOT_ITEMS.find((i) => i.id === args.itemId);
        if (!def || def.slot !== args.slot) return { ok: false, error: "unknown_item" };
        const points = await totalGamePoints(ctx, user.id);
        const level = effectiveLevel(user.levelOverride, points);
        const owned = await db
          .select({ id: schema.storePurchases.id })
          .from(schema.storePurchases)
          .where(and(eq(schema.storePurchases.userId, user.id), eq(schema.storePurchases.itemId, def.id)))
          .limit(1);
        const free = user.role === "admin" || (def.freeLevel !== null && level >= def.freeLevel);
        if (!owned[0] && !free) return { ok: false, error: "locked" };
      }
      const patch = args.slot === "outfit"
        ? { robotOutfit: args.itemId }
        : args.slot === "color"
          ? { robotColor: args.itemId }
          : args.slot === "anim"
            ? { robotAnim: args.itemId }
            : args.slot === "hat"
              ? { robotHat: args.itemId }
              : args.slot === "accessory"
                ? { robotAccessory: args.itemId }
                : { robotEffect: args.itemId };
      await db.update(schema.users).set(patch).where(eq(schema.users.id, user.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getMarketQuotes: defineAction({
    description:
      "Returns live real market quotes (price, day change, 5-day closes, currency) for the virtual stock exchange feature, fetched from Yahoo Finance's public chart endpoint with a short in-memory cache; symbols are restricted to the feature's whitelist (US tech + Egyptian EGX listings).",
    request: z.object({
      symbols: z.array(z.string().regex(/^[A-Z0-9.^=-]{1,12}$/)).min(1).max(16),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      fetchedAt: z.string(),
      quotes: z.array(z.object({
        symbol: z.string(), price: z.number(), prevClose: z.number(),
        changePct: z.number(), currency: z.string(), closes: z.array(z.number()),
      })),
    }),
    async handler(_ctx, args) {
      const ALLOWED = new Set(["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "TSLA", "META", "NFLX",
        "COMI.CA", "HRHO.CA", "SWDY.CA", "ETEL.CA", "TMGH.CA", "ABUK.CA"]);
      const wanted = [...new Set(args.symbols.map((x) => x.toUpperCase()))].filter((x) => ALLOWED.has(x));
      const quotes: { symbol: string; price: number; prevClose: number; changePct: number; currency: string; closes: number[] }[] = [];
      for (const symbol of wanted) {
        const cached = marketQuoteCache.get(symbol);
        if (cached && Date.now() - cached.at < 5 * 60_000) { quotes.push(cached.quote); continue; }
        let done = false;
        for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
          if (done) break;
          try {
            const data = await liveFetchJson(
              `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`, 6000,
            ) as { chart?: { result?: { meta?: { regularMarketPrice?: number; chartPreviousClose?: number; currency?: string }; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } };
            const result = data.chart?.result?.[0];
            const price = result?.meta?.regularMarketPrice;
            if (!result || typeof price !== "number" || !(price > 0)) continue;
            const closes = (result.indicators?.quote?.[0]?.close ?? [])
              .filter((c): c is number => typeof c === "number" && c > 0);
            // Yahoo sometimes reports a split-adjusted
            // regularMarketPrice that disagrees wildly with its own
            // close series (seen live on EGX listings, 2026-12-29:
            // COMI.CA price 81.2 vs closes ~128). Trust the close
            // series then, so price, day change and sparkline agree;
            // prevClose is yesterday's close, not the range start.
            const lastClose = closes[closes.length - 1];
            const coherentPrice = lastClose && Math.abs(price - lastClose) / lastClose > 0.1 ? lastClose : price;
            const prevClose = closes.length >= 2
              ? (closes[closes.length - 2] ?? coherentPrice)
              : (result.meta?.chartPreviousClose ?? coherentPrice);
            const quote = {
              symbol, price: coherentPrice, prevClose,
              changePct: prevClose > 0 ? ((coherentPrice - prevClose) / prevClose) * 100 : 0,
              currency: result.meta?.currency ?? "USD", closes,
            };
            marketQuoteCache.set(symbol, { at: Date.now(), quote });
            quotes.push(quote); done = true;
          } catch { /* try next host */ }
        }
        if (!done && cached) quotes.push(cached.quote);
      }
      return {
        ok: quotes.length > 0,
        error: quotes.length > 0 ? null : "quotes_unavailable",
        fetchedAt: new Date().toISOString(),
        quotes,
      };
    },
  }),

  recordChallengeResult: defineAction({
    description:
      "Records a finished quick challenge — mental-math round, dictation round, speed-reading comprehension, an Arabic word-builder round, a completed block-programming level, a solved educational chess puzzle, a finished multiplication-tables race, the cyber-safety final quiz, the Arabic rhetoric workshop's final quiz, or the projectile-motion simulation's final quiz, or the magnet & compass lab's final quiz, or the bridge building lab's final quiz, or the photosynthesis simulation's final quiz, or the visual fractions game's final quiz, or the star map & constellations' final quiz, or the poetry & rhyme workshop's final quiz, or the advanced volcano & earthquake simulation's final quiz, or the advanced sound & waves lab's final quiz, or the energy city's final quiz, or the journey inside the living cell's final quiz, or the advanced weather simulation's final quiz, or the Arabic calligraphy workshop's final quiz, or the prime numbers adventure's classification game and final quiz, or the genetics & heredity lab's final quiz, or the fossils & dinosaurs dig's final quiz, or the ocean depths journey's final quiz, or the pendulum lab's final quiz, or the greenhouse effect simulation's final quiz, or the maps & coordinates workshop's final quiz, or the population growth simulation's final quiz, or the friction & inclines lab's final quiz, or the historic Egypt train journey's final quiz, or the tides simulation's final quiz, or the hamza & spelling workshop's final quiz, or the air pressure & balloon lab's final quiz, or the traffic city's final quiz, or the rock cycle simulation's final quiz, or the immune system simulation's final quiz, or the probability lab's final quiz, or the logic gates workshop's final quiz, or the Earth layers journey's final quiz, or the forensic science lab's final quiz, or the hieroglyphs workshop's final quiz, or the internet network simulation's final quiz, or the natural selection simulation's final quiz, or the diffusion & osmosis lab's final quiz, or the bee colony & pollination simulation's final quiz, or the codes & cryptography workshop's final quiz, or the water desalination station's final quiz, or the soil & agriculture lab's final quiz, or the voting & elections simulation's final quiz, or the budget & bank simulation's final quiz, or the home design workshop's final quiz, or the stock market simulation's final quiz, the podcast production workshop's final quiz, the restaurant management simulation's final quiz, the perfume blending lab's final quiz, the short film workshop's final quiz, or the final quiz of the football manager, music studio, game maker, emergency room, photography workshop, fashion workshop, nature reserve, Mars colony, Great Pyramid builder, desert-island survival, epidemic control, cartoon dubbing studio, race-car engineering or fantasy world builder — or a languages-section exam (per-language or mixed, including dictation) — and awards its points server-side into the shared pool: mental math, dictation, speed reading, word building, the multiplication race, the cyber-safety quiz, the rhetoric quiz, the projectile quiz, the magnet quiz, the bridge quiz, the photosynthesis quiz, the fractions quiz, the star map quiz, the poetry quiz, the volcano & quake quiz, the sound & waves quiz, the energy city quiz, the cell journey quiz, the weather simulation quiz, the calligraphy workshop quiz, the prime numbers adventure, the genetics lab quiz, the fossils dig quiz the ocean depths journey quiz, the pendulum lab quiz, the greenhouse effect simulation quiz, the maps & coordinates workshop quiz, the population growth simulation quiz, the friction & inclines lab quiz, the historic Egypt train journey quiz, the tides simulation quiz the hamza & spelling workshop quiz, the air pressure & balloon lab quiz, the traffic city quiz, the rock cycle simulation quiz, the immune system simulation quiz, the probability lab quiz the logic gates workshop quiz, the Earth layers journey quiz, the forensic science lab quiz, the hieroglyphs workshop quiz, the internet network simulation quiz the natural selection simulation quiz the diffusion & osmosis lab quiz the bee colony & pollination quiz, the codes & cryptography workshop quiz, the water desalination station quiz the soil & agriculture lab quiz, the voting & elections simulation quiz, the budget & bank simulation quiz, the home design workshop quiz, the stock market simulation quiz, the podcast production workshop quiz, the restaurant management simulation quiz, the perfume blending lab quiz, the short film workshop quiz, the fourteen wow-feature quizzes (football, music studio, game maker, emergency, photography, fashion, reserve, Mars, pyramid, island, epidemic, dubbing, race car, fantasy world), the fourteen second-wave wow-feature quizzes (Cairo metro, pharaonic restoration, air traffic control, robot race, Red Sea submarine, amusement park, Antarctic expedition, frame animation studio, Suez Canal transit, Nile dam, weather balloon, glassblowing, fish farm, hot-air balloon over Egypt) and the languages-section exams pay 2 points per correct answer / found word (a round needs at least 10 seconds before it pays, against tap farming), and a block-programming level or a chess puzzle pays a flat 5 points once per level / puzzle per day. The points move the student's level, rank and league like every other game.",
    request: z.object({
      token: tokenField,
      kind: z.enum(["mental", "dictation", "blocks", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "voicetutor", "examhall", "digitaltwin", "city3d", "bodyjourney", "magiccamera", "debateai", "examstudio", "audiolibrary", "signcamera", "spacevoyage", "inventionlab", "egyptages", "lessonfilm", "voicetranslate", "fitnesscam", "historytrial", "realstock", "deepdive", "universeatlas", "virtualdoctor", "futurecity", "sciencedetective", "orchestracam", "smartfarmer", "fighterpilot", "archaeodig", "theatredirector", "entrepreneur", "natureguardian", "liveteacher", "virtualschool", "voiceexam", "talkingbook", "timetravel", "limitlesslab", "thanaweyacoach", "globaldebate", "drawlesson", "platformhero", "languages"]),
      correct: z.number().int().min(0).max(200),
      total: z.number().int().min(1).max(200),
      durationSec: z.number().int().min(0).max(86400),
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      level: z.number().int().min(1).max(50).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), pointsAwarded: z.number() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", pointsAwarded: 0 };
      let points = 0;
      let ref: string | null = null;
      if (args.kind === "blocks" || args.kind === "chesspuzzle") {
        // One award per level / puzzle per day — replaying the same
        // level or puzzle the same day is practice, not a points source.
        ref = `${args.kind}:${args.level ?? 1}:${args.localDate}`;
        points = args.correct >= args.total ? 5 : 0;
      } else if (args.durationSec >= 10) {
        points = Math.min(60, args.correct * 2);
      }
      if (points <= 0 && args.kind !== "blocks" && args.kind !== "chesspuzzle") {
        return { ok: true, error: null, pointsAwarded: 0 };
      }
      const awarded = await insertPoolRow(ctx, user, {
        gameType: args.kind,
        points,
        ref,
        bankId: "challenge",
        subject: args.kind,
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: args.localDate,
      });
      ctx.invalidateQueries();
      return { ok: true, error: null, pointsAwarded: awarded };
    },
  }),

  // ================= live knowledge contests =================

  createContest: defineAction({
    description:
      "Creates a live knowledge contest on one subject bank for the signed-in account, who becomes its host and first player, and returns its id and shareable code. The contest waits in the lobby ('waiting') until the host starts it. Any still-waiting contest the host created earlier is cancelled.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), contestId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", contestId: null, code: null };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.contests)
        .set({ status: "cancelled" })
        .where(and(eq(schema.contests.hostUserId, user.id), eq(schema.contests.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const code = await makeDuelCode(ctx);
      const inserted = await db
        .insert(schema.contests)
        .values({ code, bankId: args.bankId, stage, grade, subject, seed, hostUserId: user.id })
        .returning({ id: schema.contests.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", contestId: null, code: null };
      await db.insert(schema.contestPlayers).values({ contestId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, contestId: row.id, code };
    },
  }),

  listContests: defineAction({
    description:
      "Lists the live-contest lobby for the signed-in account: contests still waiting for players (with host name and player count), plus the id of the contest the caller is currently in (waiting or active), if any.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      ok: z.boolean(),
      myContestId: z.number().nullable(),
      open: z.array(z.object({
        id: z.number(), code: z.string(), bankId: z.string(), stage: z.string(), grade: z.string(), subject: z.string(),
        hostName: z.string(), playerCount: z.number(), isMine: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, myContestId: null, open: [] };
      const db = ctx.db<typeof schema>();
      const waiting = await db
        .select()
        .from(schema.contests)
        .where(eq(schema.contests.status, "waiting"))
        .orderBy(desc(schema.contests.id));
      const players = await db.select().from(schema.contestPlayers);
      const countByContest = new Map<number, number>();
      for (const p of players) countByContest.set(p.contestId, (countByContest.get(p.contestId) ?? 0) + 1);
      const open: { id: number; code: string; bankId: string; stage: string; grade: string; subject: string; hostName: string; playerCount: number; isMine: boolean }[] = [];
      for (const c of waiting.slice(0, 20)) {
        const host = await userRowById(ctx, c.hostUserId);
        open.push({
          id: c.id, code: c.code, bankId: c.bankId, stage: c.stage, grade: c.grade, subject: c.subject,
          hostName: host?.name ?? "", playerCount: countByContest.get(c.id) ?? 0, isMine: c.hostUserId === user.id,
        });
      }
      const myRows = players.filter((p) => p.userId === user.id).map((p) => p.contestId);
      let myContestId: number | null = null;
      if (myRows.length > 0) {
        const mine = await db
          .select()
          .from(schema.contests)
          .where(inArray(schema.contests.id, myRows))
          .orderBy(desc(schema.contests.id));
        const live = mine.find((c) => c.status === "waiting" || c.status === "active");
        myContestId = live ? live.id : null;
      }
      return { ok: true, myContestId, open };
    },
  }),

  joinContest: defineAction({
    description:
      "Joins a waiting live contest as a player. Errors: 'unauthorized', 'contest_not_found', 'already_joined', 'contest_started' (no longer in the lobby).",
    request: z.object({
      token: z.string().min(10).max(120),
      contestId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest) return { ok: false, error: "contest_not_found" };
      if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
      const existing = await db
        .select({ id: schema.contestPlayers.id })
        .from(schema.contestPlayers)
        .where(and(eq(schema.contestPlayers.contestId, contest.id), eq(schema.contestPlayers.userId, user.id)))
        .limit(1);
      if (existing[0]) return { ok: false, error: "already_joined" };
      await db.insert(schema.contestPlayers).values({ contestId: contest.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  leaveContest: defineAction({
    description:
      "Leaves a contest that is still in the lobby: a player is removed from the roster; the host leaving cancels the contest for everyone.",
    request: z.object({
      token: z.string().min(10).max(120),
      contestId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest) return { ok: false, error: "contest_not_found" };
      if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
      if (contest.hostUserId === user.id) {
        await db.update(schema.contests).set({ status: "cancelled" }).where(eq(schema.contests.id, contest.id));
      } else {
        await db
          .delete(schema.contestPlayers)
          .where(and(eq(schema.contestPlayers.contestId, contest.id), eq(schema.contestPlayers.userId, user.id)));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  startContest: defineAction({
    description:
      "Starts a waiting live contest (host only, at least 2 players): the shared 20-second-per-question clock starts now, so every player sees the same question at the same moment.",
    request: z.object({
      token: z.string().min(10).max(120),
      contestId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest) return { ok: false, error: "contest_not_found" };
      if (contest.hostUserId !== user.id) return { ok: false, error: "not_host" };
      if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
      const players = await db
        .select({ id: schema.contestPlayers.id })
        .from(schema.contestPlayers)
        .where(eq(schema.contestPlayers.contestId, contest.id));
      if (players.length < 2) return { ok: false, error: "need_players" };
      await db
        .update(schema.contests)
        .set({ status: "active", startedAt: new Date() })
        .where(eq(schema.contests.id, contest.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getContest: defineAction({
    description:
      "Returns the full live state of one contest for a player in it: status, the shared-clock current question index and seconds left in its window, the questions (text and options only — never the answers) while active, every player's live score for the leaderboard, and the caller's own graded answers. Polling this keeps all clients in sync; it also settles the contest (placement points for the top three) once the last question window closes.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      contestId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), contest: contestStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", contest: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest) return { ok: false, error: "contest_not_found", contest: null };
      const membership = await db
        .select({ id: schema.contestPlayers.id })
        .from(schema.contestPlayers)
        .where(and(eq(schema.contestPlayers.contestId, contest.id), eq(schema.contestPlayers.userId, user.id)))
        .limit(1);
      if (!membership[0]) return { ok: false, error: "not_a_player", contest: null };
      return { ok: true, error: null, contest: await contestStateFor(ctx, contest, user) };
    },
  }),

  submitContestAnswer: defineAction({
    description:
      "Grades one live-contest answer server-side. The answer is accepted only for the question whose 20-second window is open right now on the shared clock (a late answer returns 'too_late'); a correct answer earns 100 points plus a speed bonus of up to 50 fading across the window. Each question can be answered once per player.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      contestId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(CONTEST_QUESTION_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(CONTEST_SECONDS_PER_Q * 1000),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      points: z.number(),
      myScore: z.number(),
      myAnswered: z.number(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0 };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.contests).where(eq(schema.contests.id, args.contestId)).limit(1);
      const contest = rows[0];
      if (!contest || contest.status !== "active") return { ...fail, error: "contest_not_active" };
      const playerRows = await db
        .select()
        .from(schema.contestPlayers)
        .where(and(eq(schema.contestPlayers.contestId, contest.id), eq(schema.contestPlayers.userId, user.id)))
        .limit(1);
      const player = playerRows[0];
      if (!player) return { ...fail, error: "not_a_player" };
      const currentQ = contestCurrentQ(contest);
      if (args.qIndex !== currentQ || currentQ >= CONTEST_QUESTION_COUNT) {
        return { ...fail, error: "too_late", myScore: player.score, myAnswered: player.answered };
      }
      const existing = await db
        .select()
        .from(schema.contestAnswers)
        .where(and(
          eq(schema.contestAnswers.contestId, contest.id),
          eq(schema.contestAnswers.userId, user.id),
          eq(schema.contestAnswers.qIndex, args.qIndex),
        ))
        .limit(1);
      if (existing[0]) {
        const prev = existing[0];
        return {
          ok: true, error: null,
          correct: prev.correct === 1, correctAnswer: null, points: prev.points,
          myScore: player.score, myAnswered: player.answered,
        };
      }
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: contest.bankId,
        count: CONTEST_QUESTION_COUNT,
        seed: contest.seed,
      });
      const question = sampled.questions[args.qIndex];
      if (!question) return { ...fail, error: "server_error" };
      const correct = args.chosen === question.answer;
      const elapsedMs = Math.max(0, Math.min(CONTEST_SECONDS_PER_Q * 1000, args.elapsedMs));
      const points = correct ? 100 + Math.round(50 * (1 - elapsedMs / (CONTEST_SECONDS_PER_Q * 1000))) : 0;
      await db.insert(schema.contestAnswers).values({
        contestId: contest.id,
        userId: user.id,
        qIndex: args.qIndex,
        chosen: args.chosen,
        correct: correct ? 1 : 0,
        points,
        elapsedMs,
      });
      const newScore = player.score + points;
      const newCorrect = player.correct + (correct ? 1 : 0);
      const newAnswered = player.answered + 1;
      await db
        .update(schema.contestPlayers)
        .set({
          score: newScore,
          correct: newCorrect,
          answered: newAnswered,
          totalElapsedMs: player.totalElapsedMs + elapsedMs,
        })
        .where(eq(schema.contestPlayers.id, player.id));
      ctx.invalidateQueries();
      return {
        ok: true, error: null,
        correct, correctAnswer: question.answer, points,
        myScore: newScore, myAnswered: newAnswered,
      };
    },
  }),

  // ================= team-vs-team battles =================

  createTeamBattle: defineAction({
    description:
      "Opens a team-vs-team battle challenge on one subject bank for the signed-in student's team: the battle waits 'open' until another team accepts it. A team can have only one unfinished battle at a time. Errors: 'unauthorized', 'no_team', 'team_busy'.",
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), battleId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", battleId: null };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership) return { ok: false, error: "no_team", battleId: null };
      const db = ctx.db<typeof schema>();
      const busy = await db
        .select({ id: schema.teamBattles.id })
        .from(schema.teamBattles)
        .where(and(
          or(eq(schema.teamBattles.teamAId, membership.teamId), eq(schema.teamBattles.teamBId, membership.teamId)),
          inArray(schema.teamBattles.status, ["open", "active"]),
        ))
        .limit(1);
      if (busy[0]) return { ok: false, error: "team_busy", battleId: null };
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const inserted = await db
        .insert(schema.teamBattles)
        .values({
          teamAId: membership.teamId, bankId: args.bankId, stage, grade, subject, seed, createdByUserId: user.id,
        })
        .returning({ id: schema.teamBattles.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", battleId: null };
      ctx.invalidateQueries();
      return { ok: true, error: null, battleId: row.id };
    },
  }),

  listTeamBattles: defineAction({
    description:
      "Lists team battles for the signed-in student: open challenges from other teams (which their team can accept), and their own team's battles (open, active and recently finished) with live team scores.",
    request: z.object({ token: z.string().min(10).max(120) }),
    response: z.object({
      ok: z.boolean(),
      myTeamId: z.number().nullable(),
      myTeamName: z.string().nullable(),
      open: z.array(z.object({
        id: z.number(), bankId: z.string(), grade: z.string(), subject: z.string(),
        teamName: z.string(), memberCount: z.number(), createdByName: z.string(),
      })),
      mine: z.array(z.object({
        id: z.number(), bankId: z.string(), grade: z.string(), subject: z.string(),
        status: z.enum(["open", "active", "finished", "cancelled"]),
        teamAId: z.number(), teamBId: z.number().nullable(),
        teamAName: z.string(), teamBName: z.string().nullable(),
        scoreA: z.number(), scoreB: z.number(), winnerTeamId: z.number().nullable(),
      })),
    }),
    async handler(ctx, args) {
      const empty = { ok: false, myTeamId: null, myTeamName: null, open: [], mine: [] };
      const user = await userForToken(ctx, args.token);
      if (!user) return empty;
      const db = ctx.db<typeof schema>();
      const membership = await teamMembershipOf(ctx, user.id);
      const allTeams = await db.select().from(schema.teams);
      const teamName = (id: number | null) => (id === null ? null : (allTeams.find((t) => t.id === id)?.name ?? ""));
      const memberRows = await db.select().from(schema.teamMembers);
      const memberCount = (id: number) => memberRows.filter((m) => m.teamId === id).length;
      const openRows = await db
        .select()
        .from(schema.teamBattles)
        .where(eq(schema.teamBattles.status, "open"))
        .orderBy(desc(schema.teamBattles.id));
      const open: { id: number; bankId: string; grade: string; subject: string; teamName: string; memberCount: number; createdByName: string }[] = [];
      for (const b of openRows.slice(0, 20)) {
        if (membership && b.teamAId === membership.teamId) continue;
        const creator = await userRowById(ctx, b.createdByUserId);
        open.push({
          id: b.id, bankId: b.bankId, grade: b.grade, subject: b.subject,
          teamName: teamName(b.teamAId) ?? "", memberCount: memberCount(b.teamAId),
          createdByName: creator?.name ?? "",
        });
      }
      let mine: { id: number; bankId: string; grade: string; subject: string; status: "open" | "active" | "finished" | "cancelled"; teamAId: number; teamBId: number | null; teamAName: string; teamBName: string | null; scoreA: number; scoreB: number; winnerTeamId: number | null }[] = [];
      if (membership) {
        const rows = await db
          .select()
          .from(schema.teamBattles)
          .where(or(eq(schema.teamBattles.teamAId, membership.teamId), eq(schema.teamBattles.teamBId, membership.teamId)))
          .orderBy(desc(schema.teamBattles.id));
        const settled: TeamBattleRow[] = [];
        for (const b of rows.slice(0, 12)) settled.push(await settleTeamBattleIfDone(ctx, b));
        const plays = await db.select().from(schema.teamBattlePlays);
        mine = settled.map((b) => ({
          id: b.id, bankId: b.bankId, grade: b.grade, subject: b.subject, status: b.status,
          teamAId: b.teamAId, teamBId: b.teamBId,
          teamAName: teamName(b.teamAId) ?? "", teamBName: teamName(b.teamBId),
          scoreA: plays.filter((p) => p.battleId === b.id && p.teamId === b.teamAId).reduce((s, p) => s + p.score, 0),
          scoreB: plays.filter((p) => p.battleId === b.id && p.teamId === b.teamBId).reduce((s, p) => s + p.score, 0),
          winnerTeamId: b.winnerTeamId,
        }));
      }
      return {
        ok: true,
        myTeamId: membership?.teamId ?? null,
        myTeamName: membership ? teamName(membership.teamId) : null,
        open,
        mine,
      };
    },
  }),

  acceptTeamBattle: defineAction({
    description:
      "Accepts another team's open battle challenge with the signed-in student's own team: the battle becomes active, its 48-hour play window starts, and the challenging team's members are notified. Errors: 'unauthorized', 'no_team', 'battle_not_found', 'own_battle', 'team_busy', 'battle_taken'.",
    request: z.object({
      token: z.string().min(10).max(120),
      battleId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership) return { ok: false, error: "no_team" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.teamBattles).where(eq(schema.teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle) return { ok: false, error: "battle_not_found" };
      if (battle.teamAId === membership.teamId) return { ok: false, error: "own_battle" };
      if (battle.status !== "open") return { ok: false, error: "battle_taken" };
      const busy = await db
        .select({ id: schema.teamBattles.id })
        .from(schema.teamBattles)
        .where(and(
          or(eq(schema.teamBattles.teamAId, membership.teamId), eq(schema.teamBattles.teamBId, membership.teamId)),
          inArray(schema.teamBattles.status, ["open", "active"]),
        ))
        .limit(1);
      if (busy[0]) return { ok: false, error: "team_busy" };
      const now = new Date();
      await db
        .update(schema.teamBattles)
        .set({
          teamBId: membership.teamId,
          status: "active",
          startedAt: now,
          deadlineAt: new Date(now.getTime() + TEAM_BATTLE_WINDOW_MS),
        })
        .where(eq(schema.teamBattles.id, battle.id));
      const myTeamRows = await db.select().from(schema.teams).where(eq(schema.teams.id, membership.teamId)).limit(1);
      const theirMembers = await db
        .select({ userId: schema.teamMembers.userId })
        .from(schema.teamMembers)
        .where(eq(schema.teamMembers.teamId, battle.teamAId));
      for (const m of theirMembers) {
        await notify(ctx, m.userId, "team", `teambattle:${battle.id}`, { teamName: myTeamRows[0]?.name ?? "" });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  cancelTeamBattle: defineAction({
    description:
      "Cancels an open (not yet accepted) team battle; only a member of the challenging team can cancel it.",
    request: z.object({
      token: z.string().min(10).max(120),
      battleId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership) return { ok: false, error: "no_team" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.teamBattles).where(eq(schema.teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle) return { ok: false, error: "battle_not_found" };
      if (battle.teamAId !== membership.teamId) return { ok: false, error: "not_your_battle" };
      if (battle.status !== "open") return { ok: false, error: "battle_taken" };
      await db.update(schema.teamBattles).set({ status: "cancelled" }).where(eq(schema.teamBattles.id, battle.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  getTeamBattle: defineAction({
    description:
      "Returns one team battle's full state: both teams with every member's played state and score, the live team totals, the caller's own play and — while the battle is active and the caller has not played yet — the 10 shared questions (text and options only, never the answers). Reading it settles the battle (and pays the winners) once everyone has played or the 48-hour window ends.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      battleId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), battle: teamBattleStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", battle: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.teamBattles).where(eq(schema.teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle) return { ok: false, error: "battle_not_found", battle: null };
      return { ok: true, error: null, battle: await teamBattleStateFor(ctx, battle, user) };
    },
  }),

  submitTeamBattlePlay: defineAction({
    description:
      "Submits the signed-in student's single play in an active team battle: all 10 answers at once, graded server-side from the battle's seed (100 points per correct answer). The play counts toward their team's total; submitting twice returns 'already_played'. When this play completes both teams (or the window has ended), the battle settles and the winning team's players earn 10 game points each (5 each on a draw).",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      battleId: z.number().int().positive(),
      chosen: z.array(z.number().int().min(-1).max(3)).length(TEAM_BATTLE_QUESTION_COUNT),
    }),
    response: z.object({
      ok: z.boolean(), error: z.string().nullable(),
      score: z.number(), correct: z.number(), total: z.number(),
      correctAnswers: z.array(z.number()),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, score: 0, correct: 0, total: TEAM_BATTLE_QUESTION_COUNT, correctAnswers: [] as number[] };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const membership = await teamMembershipOf(ctx, user.id);
      if (!membership) return { ...fail, error: "no_team" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.teamBattles).where(eq(schema.teamBattles.id, args.battleId)).limit(1);
      const battle = rows[0];
      if (!battle) return { ...fail, error: "battle_not_found" };
      if (battle.status !== "active") return { ...fail, error: "battle_not_active" };
      if (membership.teamId !== battle.teamAId && membership.teamId !== battle.teamBId) {
        return { ...fail, error: "not_your_battle" };
      }
      const existing = await db
        .select({ id: schema.teamBattlePlays.id })
        .from(schema.teamBattlePlays)
        .where(and(eq(schema.teamBattlePlays.battleId, battle.id), eq(schema.teamBattlePlays.userId, user.id)))
        .limit(1);
      if (existing[0]) return { ...fail, error: "already_played" };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: battle.bankId,
        count: TEAM_BATTLE_QUESTION_COUNT,
        seed: battle.seed,
      });
      let correct = 0;
      const correctAnswers: number[] = [];
      sampled.questions.forEach((q, i) => {
        correctAnswers.push(q.answer);
        if (args.chosen[i] === q.answer) correct++;
      });
      const score = correct * 100;
      await db.insert(schema.teamBattlePlays).values({
        battleId: battle.id,
        userId: user.id,
        teamId: membership.teamId,
        score,
        correct,
        total: TEAM_BATTLE_QUESTION_COUNT,
      });
      await settleTeamBattleIfDone(ctx, battle);
      ctx.invalidateQueries();
      return { ok: true, error: null, score, correct, total: TEAM_BATTLE_QUESTION_COUNT, correctAnswers };
    },
  }),

  // ================= group study rooms (غرف مذاكرة جماعية) =================
  //
  // Signed-in accounts only. The host creates a room on one subject
  // bank (optionally one lesson) and shares its 6-character code; up
  // to 8 students join with the code. The host starts the session and
  // everyone answers the same 10 seeded questions at their own pace,
  // seeing the explanation after each answer and everyone's live
  // progress by polling `getStudyRoom`. When the room finishes, each
  // member earns game points equal to their correct count.

  createStudyRoom: defineAction({
    description:
      "Creates a group study room on one subject bank (optionally scoped to one lesson/topic) for the signed-in account, who becomes its host and first member, and returns its id and shareable 6-character code. The room waits in the lobby ('waiting') until the host starts it. Any still-waiting room the host created earlier is cancelled.",
    request: z.object({
      token: z.string().min(10).max(120),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), roomId: z.number().nullable(), code: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", roomId: null, code: null };
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.studyRooms)
        .set({ status: "cancelled" })
        .where(and(eq(schema.studyRooms.hostUserId, user.id), eq(schema.studyRooms.status, "waiting")));
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const code = await makeStudyRoomCode(ctx);
      const inserted = await db
        .insert(schema.studyRooms)
        .values({ code, bankId: args.bankId, stage, grade, subject, topic: args.topic ?? null, seed, hostUserId: user.id })
        .returning({ id: schema.studyRooms.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", roomId: null, code: null };
      await db.insert(schema.studyRoomMembers).values({ roomId: row.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, roomId: row.id, code };
    },
  }),

  joinStudyRoom: defineAction({
    description:
      "Joins a waiting group study room by its 6-character code. Errors: 'unauthorized', 'room_not_found', 'room_own' is not used — the host re-joining simply returns their room; 'room_full' (8 members), 'room_started' (no longer waiting), 'already_joined' returns ok with the room id so a rejoin is harmless.",
    request: z.object({
      token: z.string().min(10).max(120),
      code: z.string().trim().min(4).max(10),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), roomId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", roomId: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.code, args.code.toUpperCase())).limit(1);
      const roomRaw = rows[0];
      if (!roomRaw) return { ok: false, error: "room_not_found", roomId: null };
      const room = await finishStudyRoomIfDone(ctx, roomRaw);
      const existing = await db
        .select({ id: schema.studyRoomMembers.id })
        .from(schema.studyRoomMembers)
        .where(and(eq(schema.studyRoomMembers.roomId, room.id), eq(schema.studyRoomMembers.userId, user.id)))
        .limit(1);
      if (existing[0]) return { ok: true, error: null, roomId: room.id };
      if (room.status !== "waiting") return { ok: false, error: "room_started", roomId: null };
      const members = await db.select({ id: schema.studyRoomMembers.id }).from(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.roomId, room.id));
      if (members.length >= STUDY_ROOM_MAX_MEMBERS) return { ok: false, error: "room_full", roomId: null };
      await db.insert(schema.studyRoomMembers).values({ roomId: room.id, userId: user.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, roomId: room.id };
    },
  }),

  listStudyRooms: defineAction({
    description:
      "Lists the signed-in account's group study rooms: the id of their current open room (waiting or active, for resume) and their most recent finished rooms with subject, lesson, member count and their own correct count.",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      openRoomId: z.number().nullable(),
      rooms: z.array(z.object({
        id: z.number(),
        code: z.string(),
        bankId: z.string(),
        grade: z.string(),
        subject: z.string(),
        topic: z.string().nullable(),
        status: z.enum(["waiting", "active", "finished", "cancelled"]),
        memberCount: z.number(),
        myCorrect: z.number(),
        myAnswered: z.number(),
        createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, openRoomId: null, rooms: [] };
      const db = ctx.db<typeof schema>();
      const myMemberships = await db.select().from(schema.studyRoomMembers).where(eq(schema.studyRoomMembers.userId, user.id));
      if (myMemberships.length === 0) return { ok: true, openRoomId: null, rooms: [] };
      const roomIds = myMemberships.map((m) => m.roomId);
      const roomRows = await db.select().from(schema.studyRooms).where(inArray(schema.studyRooms.id, roomIds)).orderBy(desc(schema.studyRooms.id));
      const settled: StudyRoomRow[] = [];
      for (const r of roomRows) settled.push(await finishStudyRoomIfDone(ctx, r));
      const allMembers = await db.select().from(schema.studyRoomMembers).where(inArray(schema.studyRoomMembers.roomId, roomIds));
      const countByRoom = new Map<number, number>();
      for (const m of allMembers) countByRoom.set(m.roomId, (countByRoom.get(m.roomId) ?? 0) + 1);
      const mineByRoom = new Map(myMemberships.map((m) => [m.roomId, m]));
      const open = settled.find((r) => r.status === "waiting" || r.status === "active");
      return {
        ok: true,
        openRoomId: open?.id ?? null,
        rooms: settled.slice(0, 12).map((r) => ({
          id: r.id,
          code: r.code,
          bankId: r.bankId,
          grade: r.grade,
          subject: r.subject,
          topic: r.topic,
          status: r.status,
          memberCount: countByRoom.get(r.id) ?? 0,
          myCorrect: mineByRoom.get(r.id)?.correct ?? 0,
          myAnswered: mineByRoom.get(r.id)?.answered ?? 0,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  getStudyRoom: defineAction({
    description:
      "Returns the full live state of one group study room for a member of it: status, subject/lesson, every member's live progress (answered/correct/score, host flag), the shared questions (text and options only — never the answers) and their explanations while active, and the caller's own graded answers. Polling this keeps all members in sync; it also finishes the room (and pays the cooperative points) once everyone is done or the 30-minute cap passes.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      roomId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), room: studyRoomStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", room: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room) return { ok: false, error: "room_not_found", room: null };
      const membership = await db
        .select({ id: schema.studyRoomMembers.id })
        .from(schema.studyRoomMembers)
        .where(and(eq(schema.studyRoomMembers.roomId, room.id), eq(schema.studyRoomMembers.userId, user.id)))
        .limit(1);
      if (!membership[0]) return { ok: false, error: "not_a_member", room: null };
      return { ok: true, error: null, room: await toStudyRoomState(ctx, room, user) };
    },
  }),

  startStudyRoom: defineAction({
    description:
      "Starts a waiting group study room (host only): the shared questions open for every member and the 30-minute session clock starts. Errors: 'unauthorized', 'room_not_found', 'not_host', 'room_started'.",
    request: z.object({
      token: z.string().min(10).max(120),
      roomId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room) return { ok: false, error: "room_not_found" };
      if (room.hostUserId !== user.id) return { ok: false, error: "not_host" };
      if (room.status !== "waiting") return { ok: false, error: "room_started" };
      await db.update(schema.studyRooms).set({ status: "active", startedAt: new Date() }).where(eq(schema.studyRooms.id, room.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  submitStudyRoomAnswer: defineAction({
    description:
      "Grades one group-study-room answer server-side (the answer key is re-derived from the room's bank + seed + optional lesson): a correct answer earns 100 points in the room's own score; a wrong answer or timeout (chosen = -1) earns 0. The response carries the correct answer and the question's own explanation so the group can study it together. Each question can be answered once per member — a repeat returns the original grading. When this answer completes every member's set, the room finishes and cooperative points are paid.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      roomId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(STUDY_ROOM_QUESTION_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(600000),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      explanation: z.string().nullable(),
      points: z.number(),
      myScore: z.number(),
      myAnswered: z.number(),
      roomFinished: z.boolean(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, points: 0, myScore: 0, myAnswered: 0, roomFinished: false };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, args.roomId)).limit(1);
      const roomRaw = rows[0];
      if (!roomRaw) return { ...fail, error: "room_not_found" };
      const room = await finishStudyRoomIfDone(ctx, roomRaw);
      if (room.status !== "active") return { ...fail, error: "room_not_active" };
      const memberRows = await db
        .select()
        .from(schema.studyRoomMembers)
        .where(and(eq(schema.studyRoomMembers.roomId, room.id), eq(schema.studyRoomMembers.userId, user.id)))
        .limit(1);
      const member = memberRows[0];
      if (!member) return { ...fail, error: "not_a_member" };
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: room.bankId,
        count: STUDY_ROOM_QUESTION_COUNT,
        seed: room.seed,
        ...(room.topic ? { topic: room.topic } : {}),
      });
      const question = sampled.questions[args.qIndex];
      if (!question) return { ...fail, error: "server_error" };
      const existing = await db
        .select()
        .from(schema.studyRoomAnswers)
        .where(and(eq(schema.studyRoomAnswers.roomId, room.id), eq(schema.studyRoomAnswers.userId, user.id), eq(schema.studyRoomAnswers.qIndex, args.qIndex)))
        .limit(1);
      if (existing[0]) {
        return {
          ok: true, error: null,
          correct: existing[0].correct === 1, correctAnswer: question.answer, explanation: question.why,
          points: existing[0].points, myScore: member.score, myAnswered: member.answered,
          roomFinished: false,
        };
      }
      const correct = args.chosen === question.answer;
      const points = correct ? 100 : 0;
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, 600000));
      await db.insert(schema.studyRoomAnswers).values({
        roomId: room.id, userId: user.id, qIndex: args.qIndex,
        chosen: args.chosen, correct: correct ? 1 : 0, points, elapsedMs,
      });
      const newScore = member.score + points;
      const newCorrect = member.correct + (correct ? 1 : 0);
      const newAnswered = member.answered + 1;
      await db
        .update(schema.studyRoomMembers)
        .set({ score: newScore, correct: newCorrect, answered: newAnswered })
        .where(eq(schema.studyRoomMembers.id, member.id));
      const updatedRows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, room.id)).limit(1);
      const finished = await finishStudyRoomIfDone(ctx, updatedRows[0] ?? room);
      ctx.invalidateQueries();
      return {
        ok: true, error: null,
        correct, correctAnswer: question.answer, explanation: question.why,
        points, myScore: newScore, myAnswered: newAnswered,
        roomFinished: finished.status === "finished",
      };
    },
  }),

  leaveStudyRoom: defineAction({
    description:
      "Leaves a group study room: the host leaving a still-waiting room cancels it for everyone; a member leaving a waiting room is removed from the roster; leaving an active or finished room keeps the member's recorded progress (they simply stop following it) and is a no-op on the room itself.",
    request: z.object({
      token: z.string().min(10).max(120),
      roomId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.studyRooms).where(eq(schema.studyRooms.id, args.roomId)).limit(1);
      const room = rows[0];
      if (!room) return { ok: false, error: "room_not_found" };
      if (room.status === "waiting") {
        if (room.hostUserId === user.id) {
          await db.update(schema.studyRooms).set({ status: "cancelled" }).where(eq(schema.studyRooms.id, room.id));
        } else {
          await db
            .delete(schema.studyRoomMembers)
            .where(and(eq(schema.studyRoomMembers.roomId, room.id), eq(schema.studyRoomMembers.userId, user.id)));
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  // ================= exam challenges between friends (تحدي صديق في امتحان) =================
  //
  // Signed-in friends only. The challenger picks one friend, one
  // subject bank and optionally one lesson; the challenge is active at
  // once and the friend is notified. Both students answer the
  // identical 10 seeded questions at their own pace; after each of
  // their own answers they see the correct answer and explanation.
  // When both finish (or the 7-day window ends) the challenge finishes
  // and the full comparison unlocks. No points are awarded, ever —
  // friend challenges are for fun and comparison only (anti-farming).

  createExamChallenge: defineAction({
    description:
      "Challenges one friend to the same exam: creates an exam challenge on one subject bank (optionally scoped to one lesson/topic) against exactly that friend and notifies them. Both students will answer the identical 10 seeded questions at their own pace. The two students must be friends ('not_friends'); a still-active challenge against the same friend on the same bank and lesson is returned instead of duplicated ('already_active', with its id). Exam challenges between friends award NO points, ever.",
    request: z.object({
      token: z.string().min(10).max(120),
      friendId: z.number().int().positive(),
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), challengeId: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", challengeId: null };
      if (args.friendId === user.id) return { ok: false, error: "not_friends", challengeId: null };
      if (!(await areFriends(ctx, user.id, args.friendId))) return { ok: false, error: "not_friends", challengeId: null };
      const db = ctx.db<typeof schema>();
      const topic = args.topic ?? null;
      const existing = await db
        .select()
        .from(schema.examChallenges)
        .where(eq(schema.examChallenges.status, "active"))
        .orderBy(desc(schema.examChallenges.id));
      const dupe = existing.find(
        (c) =>
          c.bankId === args.bankId &&
          c.topic === topic &&
          ((c.challengerUserId === user.id && c.opponentUserId === args.friendId) ||
            (c.challengerUserId === args.friendId && c.opponentUserId === user.id)),
      );
      if (dupe) {
        const settled = await finishExamChallengeIfDone(ctx, dupe);
        if (settled.status === "active") return { ok: false, error: "already_active", challengeId: settled.id };
      }
      const grade = args.bankId.split("-")[0] ?? "";
      const subject = args.bankId.split("-").slice(1).join("-");
      const stage = grade.replace(/[0-9]/g, "");
      const seedBytes = new Uint8Array(4);
      crypto.getRandomValues(seedBytes);
      const seed = ((seedBytes[0]! << 24) | (seedBytes[1]! << 16) | (seedBytes[2]! << 8) | seedBytes[3]!) >>> 0;
      const inserted = await db
        .insert(schema.examChallenges)
        .values({ bankId: args.bankId, stage, grade, subject, topic, seed, challengerUserId: user.id, opponentUserId: args.friendId })
        .returning({ id: schema.examChallenges.id });
      const row = inserted[0];
      if (!row) return { ok: false, error: "server_error", challengeId: null };
      await notify(ctx, args.friendId, "challenge", `examchallenge:${row.id}`, { name: user.name, gameKind: "exam" });
      ctx.invalidateQueries();
      return { ok: true, error: null, challengeId: row.id };
    },
  }),

  listExamChallenges: defineAction({
    description:
      "Lists the signed-in student's exam challenges with friends (newest first, up to 20, stale ones settled on read): subject, lesson, the friend's name and avatar, whether the caller is the challenger, both students' answered/correct counts, the status and — once finished — whether the caller won, lost or drew. Friend exam challenges never award points.",
    request: z.object({ token: tokenField }),
    response: z.object({
      ok: z.boolean(),
      challenges: z.array(
        z.object({
          id: z.number(),
          bankId: z.string(),
          grade: z.string(),
          subject: z.string(),
          topic: z.string().nullable(),
          status: z.enum(["active", "finished", "cancelled", "declined"]),
          isChallenger: z.boolean(),
          friendId: z.number(),
          friendName: z.string(),
          friendIsAdmin: z.boolean(),
          friendAvatarPreset: z.string().nullable(),
          myCorrect: z.number(),
          myAnswered: z.number(),
          friendCorrect: z.number(),
          friendAnswered: z.number(),
          result: z.enum(["win", "loss", "draw"]).nullable(),
          createdAt: z.string(),
          finishedAt: z.string().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, challenges: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.examChallenges).orderBy(desc(schema.examChallenges.id));
      const mine = rows.filter((c) => c.challengerUserId === user.id || c.opponentUserId === user.id);
      const settled: ExamChallengeRow[] = [];
      for (const c of mine.slice(0, 30)) settled.push(await finishExamChallengeIfDone(ctx, c));
      const userRows = await db.select({ id: schema.users.id, name: schema.users.name, avatarPreset: schema.users.avatarPreset, role: schema.users.role }).from(schema.users);
      const userOf = new Map(userRows.map((u) => [u.id, u]));
      return {
        ok: true,
        challenges: settled.slice(0, 20).map((c) => {
          const isChallenger = c.challengerUserId === user.id;
          const friendId = isChallenger ? c.opponentUserId : c.challengerUserId;
          const friend = userOf.get(friendId);
          return {
            id: c.id,
            bankId: c.bankId,
            grade: c.grade,
            subject: c.subject,
            topic: c.topic,
            status: c.status,
            isChallenger,
            friendId,
            friendName: friend?.name ?? "",
            friendIsAdmin: friend?.role === "admin",
            friendAvatarPreset: friend?.avatarPreset ?? null,
            myCorrect: isChallenger ? c.challengerCorrect : c.opponentCorrect,
            myAnswered: isChallenger ? c.challengerAnswered : c.opponentAnswered,
            friendCorrect: isChallenger ? c.opponentCorrect : c.challengerCorrect,
            friendAnswered: isChallenger ? c.opponentAnswered : c.challengerAnswered,
            result:
              c.status !== "finished"
                ? null
                : c.winnerUserId === null
                  ? ("draw" as const)
                  : c.winnerUserId === user.id
                    ? ("win" as const)
                    : ("loss" as const),
            createdAt: c.createdAt.toISOString(),
            finishedAt: c.finishedAt ? c.finishedAt.toISOString() : null,
          };
        }),
      };
    },
  }),

  getExamChallenge: defineAction({
    description:
      "Returns the full state of one friend exam challenge for one of its two students: status, subject/lesson, both students' progress (answered/correct and total answer time), the shared questions (text and options only — never the answers), the caller's own graded answers with each answered question's explanation, and — only once the challenge is finished — the friend's graded answers too, so the client can show the full result comparison. Polling this keeps both sides in sync; it also finishes the challenge when both students are done or the 7-day window ends. No points are ever awarded.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      challengeId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable(), challenge: examChallengeStateSchema.nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized", challenge: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.examChallenges).where(eq(schema.examChallenges.id, args.challengeId)).limit(1);
      const challenge = rows[0];
      if (!challenge || (challenge.challengerUserId !== user.id && challenge.opponentUserId !== user.id)) {
        return { ok: false, error: "challenge_not_found", challenge: null };
      }
      return { ok: true, error: null, challenge: await toExamChallengeState(ctx, challenge, user) };
    },
  }),

  submitExamChallengeAnswer: defineAction({
    description:
      "Grades one friend-exam-challenge answer server-side (the answer key is re-derived from the challenge's bank + seed + optional lesson) and returns the correct answer and the question's own explanation for the question just answered. Each question can be answered once per student — a repeat returns the original grading. When this answer completes both students' sets, the challenge finishes and the winner is decided (correct count, then total answer time). No points are awarded — friend challenges are for comparison only.",
    privileged: [PrivilegedContracts.sampleBank],
    request: z.object({
      token: z.string().min(10).max(120),
      challengeId: z.number().int().positive(),
      qIndex: z.number().int().min(0).max(EXAM_CHALLENGE_QUESTION_COUNT - 1),
      chosen: z.number().int().min(-1).max(3),
      elapsedMs: z.number().int().min(0).max(3600000),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      correct: z.boolean().nullable(),
      correctAnswer: z.number().nullable(),
      explanation: z.string().nullable(),
      myCorrect: z.number(),
      myAnswered: z.number(),
      challengeFinished: z.boolean(),
    }),
    async handler(ctx, args) {
      const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, myCorrect: 0, myAnswered: 0, challengeFinished: false };
      const user = await userForToken(ctx, args.token);
      if (!user) return { ...fail, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.examChallenges).where(eq(schema.examChallenges.id, args.challengeId)).limit(1);
      const raw = rows[0];
      if (!raw || (raw.challengerUserId !== user.id && raw.opponentUserId !== user.id)) {
        return { ...fail, error: "challenge_not_found" };
      }
      const challenge = await finishExamChallengeIfDone(ctx, raw);
      if (challenge.status !== "active") return { ...fail, error: "challenge_not_active" };
      const isChallenger = challenge.challengerUserId === user.id;
      const sampled = await ctx.executePrivileged(PrivilegedContracts.sampleBank, {
        bankId: challenge.bankId,
        count: EXAM_CHALLENGE_QUESTION_COUNT,
        seed: challenge.seed,
        ...(challenge.topic ? { topic: challenge.topic } : {}),
      });
      const question = sampled.questions[args.qIndex];
      if (!question) return { ...fail, error: "server_error" };
      // The caller's aggregates are always recomputed from their graded
      // answer rows (never incremented off a possibly stale snapshot),
      // so the counts on the challenge row can never drift from the
      // answers actually stored.
      const myRows = await db
        .select()
        .from(schema.examChallengeAnswers)
        .where(and(eq(schema.examChallengeAnswers.challengeId, challenge.id), eq(schema.examChallengeAnswers.userId, user.id)));
      const existing = myRows.find((a) => a.qIndex === args.qIndex);
      if (existing) {
        return {
          ok: true, error: null,
          correct: existing.correct === 1, correctAnswer: question.answer, explanation: question.why,
          myCorrect: myRows.filter((a) => a.correct === 1).length, myAnswered: myRows.length, challengeFinished: false,
        };
      }
      const correct = args.chosen === question.answer;
      const elapsedMs = Math.max(0, Math.min(args.elapsedMs, 3600000));
      await db.insert(schema.examChallengeAnswers).values({
        challengeId: challenge.id, userId: user.id, qIndex: args.qIndex,
        chosen: args.chosen, correct: correct ? 1 : 0, elapsedMs,
      });
      const newCorrect = myRows.filter((a) => a.correct === 1).length + (correct ? 1 : 0);
      const newAnswered = myRows.length + 1;
      await db
        .update(schema.examChallenges)
        .set(isChallenger ? { challengerCorrect: newCorrect, challengerAnswered: newAnswered } : { opponentCorrect: newCorrect, opponentAnswered: newAnswered })
        .where(eq(schema.examChallenges.id, challenge.id));
      const updatedRows = await db.select().from(schema.examChallenges).where(eq(schema.examChallenges.id, challenge.id)).limit(1);
      const finished = await finishExamChallengeIfDone(ctx, updatedRows[0] ?? challenge);
      if (finished.status === "finished" && challenge.status === "active") {
        const otherId = isChallenger ? challenge.opponentUserId : challenge.challengerUserId;
        await notify(ctx, otherId, "challenge", `examchallenge-done:${challenge.id}`, { name: user.name, gameKind: "exam" });
      }
      ctx.invalidateQueries();
      return {
        ok: true, error: null,
        correct, correctAnswer: question.answer, explanation: question.why,
        myCorrect: newCorrect, myAnswered: newAnswered,
        challengeFinished: finished.status === "finished",
      };
    },
  }),

  closeExamChallenge: defineAction({
    description:
      "Closes an active friend exam challenge before it starts being played out: the challenged friend declines it ('declined'), or the challenger cancels it ('cancelled'). Only possible while the OTHER student has not answered any question yet — once the friend has started their exam the challenge must be played out (it still auto-finishes at the 7-day window). Errors: 'unauthorized', 'challenge_not_found', 'challenge_not_active', 'already_started'.",
    request: z.object({
      token: z.string().min(10).max(120),
      challengeId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) return { ok: false, error: "unauthorized" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.examChallenges).where(eq(schema.examChallenges.id, args.challengeId)).limit(1);
      const raw = rows[0];
      if (!raw || (raw.challengerUserId !== user.id && raw.opponentUserId !== user.id)) {
        return { ok: false, error: "challenge_not_found" };
      }
      const challenge = await finishExamChallengeIfDone(ctx, raw);
      if (challenge.status !== "active") return { ok: false, error: "challenge_not_active" };
      const isChallenger = challenge.challengerUserId === user.id;
      const otherAnswered = isChallenger ? challenge.opponentAnswered : challenge.challengerAnswered;
      if (otherAnswered > 0) return { ok: false, error: "already_started" };
      await db
        .update(schema.examChallenges)
        .set({ status: isChallenger ? "cancelled" : "declined" })
        .where(eq(schema.examChallenges.id, challenge.id));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  // ================= subject terms bank (بنك المصطلحات) =================

  getTermFavorites: defineAction({
    description:
      "Returns the signed-in student's favourite term ids in the subject terms bank (the stable `<subject>-<slug>` ids of the built-in curriculum terms the student starred), across all subjects, in the order they were starred.",
    request: z.object({
      token: z.string().min(10).max(120),
    }),
    response: z.object({
      favorites: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({ termId: schema.termFavorites.termId })
        .from(schema.termFavorites)
        .where(eq(schema.termFavorites.userId, user.id));
      return { favorites: rows.map((r) => r.termId) };
    },
  }),

  toggleTermFavorite: defineAction({
    description:
      "Stars or unstars one term of the subject terms bank for the signed-in student: if the term is already a favourite it is removed, otherwise it is saved. Returns the new favourite state of the term.",
    request: z.object({
      token: z.string().min(10).max(120),
      termId: z.string().regex(/^[a-z0-9]+-[a-z0-9-]+$/).max(80),
    }),
    response: z.object({ ok: z.literal(true), favorite: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; favorite: boolean }> {
      const user = await userForToken(ctx, args.token);
      if (!user) throw new Error("auth_required");
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.termFavorites.id })
        .from(schema.termFavorites)
        .where(and(eq(schema.termFavorites.userId, user.id), eq(schema.termFavorites.termId, args.termId)))
        .limit(1);
      if (existing[0]) {
        await db
          .delete(schema.termFavorites)
          .where(and(eq(schema.termFavorites.userId, user.id), eq(schema.termFavorites.termId, args.termId)));
        ctx.invalidateQueries();
        return { ok: true as const, favorite: false };
      }
      await db.insert(schema.termFavorites).values({ userId: user.id, termId: args.termId, createdAt: new Date() });
      ctx.invalidateQueries();
      return { ok: true as const, favorite: true };
    },
  }),
} satisfies ActionsModule;
