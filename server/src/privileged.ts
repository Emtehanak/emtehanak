// Privileged host handlers: read the converted question banks from disk.
//
// The 88 banks (176,000 questions, ~58MB of JSON) live in `server/data/` as
// one file per subject, converted at build time from the user's original
// standalone platform. They are read lazily — one file per exam start — and
// sampled on the host so the client only ever receives the questions it
// asked for. Action code imports only the contract descriptors (from
// `@space/privileged`); the implementations below run on the host.

import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SITE_URL, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config";
import { NUMERIC_FALLBACK, TOPIC_RULES } from "./topic-rules";

export const PrivilegedContracts = definePrivilegedContracts({
  sampleBank: {
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: z.number().int().min(1).max(200),
      seed: z.number().int().min(0),
      // Optional topic scope: when set, only questions belonging to that
      // topic (see `questionTopic`) are sampled. Omitted = comprehensive
      // sampling over the whole bank.
      topic: z.string().min(1).max(120).optional(),
    }),
    response: z.object({
      total: z.number().int(),
      questions: z.array(
        z.object({
          q: z.string(),
          options: z.array(z.string()),
          answer: z.number().int(),
          why: z.string(),
          ref: z.string().optional(),
          unit: z.string().optional(),
          track: z.string().optional(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  bankUnits: {
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      total: z.number().int(),
      units: z.array(
        z.object({
          name: z.string(),
          count: z.number().int(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  bankTopics: {
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
    }),
    response: z.object({
      total: z.number().int(),
      // The bank's topics: the bank's own labels where it carries them
      // (unit field, cited book chapter/unit/theme, prep3 training and tag
      // labels), otherwise per-bank keyword rules over the question and
      // its own explanation (see `questionTopic`). A topic's count covers
      // only the questions confidently assigned to it; every bank also
      // supports a comprehensive exam over all its questions.
      topics: z.array(
        z.object({
          name: z.string(),
          count: z.number().int(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  searchBanks: {
    // Unified search over a set of banks (one grade's subjects): matches
    // a free-text query — typed or transcribed from the student's voice —
    // against the banks' lesson (topic) names and their question texts.
    // Matching is normalized for Arabic (diacritics, tatweel and letter
    // variants ignored), so a spoken «الكسور» finds the lesson even when
    // the bank spells it with different letter forms. Results are scored
    // and capped; the client navigates straight to a picked lesson or
    // question.
    request: z.object({
      bankIds: z.array(z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/)).min(1).max(16),
      query: z.string().min(2).max(200),
    }),
    response: z.object({
      topics: z.array(
        z.object({
          bankId: z.string(),
          name: z.string(),
          count: z.number().int(),
          // Match strength (100 = the spoken/typed text is exactly the
          // lesson name); the client uses a lone exact hit to navigate
          // straight to the lesson.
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
    timeoutMs: 30000,
  },
  sampleBankTopics: {
    // Like sampleBank, but every question also carries its derived topic
    // name (null when no topic confidently owns it). Used by the
    // placement test, which is graded server-side from the same seed and
    // reports the topics the student missed.
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: z.number().int().min(1).max(200),
      seed: z.number().int().min(0),
    }),
    response: z.object({
      total: z.number().int(),
      questions: z.array(
        z.object({
          q: z.string(),
          options: z.array(z.string()),
          answer: z.number().int(),
          why: z.string(),
          topic: z.string().nullable(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  flashcardDeck: {
    // Builds one flashcard deck for a bank: the caller's forgotten cards
    // first (their stable bank indices, in the given order), then fresh
    // cards sampled with the seed, skipping indices the student already
    // marked as known. A card's front is the question itself; its back is
    // the correct answer plus the question's own explanation.
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      count: z.number().int().min(1).max(60),
      seed: z.number().int().min(0),
      firstIndices: z.array(z.number().int().min(0)).max(60),
      skipIndices: z.array(z.number().int().min(0)).max(2000),
    }),
    response: z.object({
      total: z.number().int(),
      cards: z.array(
        z.object({
          index: z.number().int(),
          front: z.string(),
          answer: z.string(),
          why: z.string(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  topicScript: {
    // Composes the short spoken explanation (شرح صوتي, ~1–2 minutes) for
    // one topic of one bank, stitched ONLY from that topic's own
    // questions' explanations — the platform invents no lesson content.
    // Each segment's fact is then voiced by `synthesizeSpeech` below
    // (a real platform voice, never the device synthesizer).
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      script: z.string(),
      facts: z.number().int(),
      chars: z.number().int(),
      // The questions behind the script's facts, in script order: the
      // client shows them as organized cards (question, correct answer,
      // full explanation) and highlights each one while its fact is
      // being spoken, so the student reads along with the narration.
      segments: z.array(
        z.object({
          q: z.string(),
          answer: z.string(),
          why: z.string(),
          fact: z.string(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  topicSummary: {
    // Builds the one-page lesson summary (ملخص صفحة واحدة) for one topic
    // of one bank, composed ONLY from that topic's own questions: the
    // key points are the cleaned explanations of questions spread across
    // the whole topic (the laws / definitions / rules those questions
    // teach), and the worked examples are real questions from the topic
    // with their correct answer and full explanation. The platform
    // invents no lesson content — everything on the sheet traces back
    // to a question in the bank.
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      // How many of the bank's questions belong to this topic.
      topicCount: z.number().int(),
      keyPoints: z.array(z.string()),
      examples: z.array(
        z.object({
          q: z.string(),
          answer: z.string(),
          why: z.string(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  mindMap: {
    // Builds the raw material for one lesson's mind map (خريطة ذهنية)
    // from that topic's own questions ONLY: a wider set of cleaned key
    // points (laws / definitions / rules / facts the questions teach)
    // plus worked examples — real questions with their correct answer
    // and full explanation. The action layer groups the points into
    // coloured branches; the platform invents no lesson content.
    request: z.object({
      bankId: z.string().regex(/^(prim|prep|sec)[1-6]-[a-z0-9]+$/),
      topic: z.string().min(1).max(120),
    }),
    response: z.object({
      topicCount: z.number().int(),
      keyPoints: z.array(z.string()),
      examples: z.array(
        z.object({
          q: z.string(),
          answer: z.string(),
          why: z.string(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  quranSurah: {
    // Returns one verse range of one surah from the platform's complete
    // Qur'an file (server/data/quran.json — all 114 surahs, 6,236 verses,
    // fully vocalised Uthmani text; see DATA-PLAN.md for provenance).
    // The recitation checker (تسميع الحفظ) fetches ONLY the range the
    // student picked (at most 40 verses), so even the longest surahs
    // are served without shipping the whole Qur'an to the client.
    request: z.object({
      surah: z.number().int().min(1).max(114),
      fromAyah: z.number().int().min(1).max(286),
      toAyah: z.number().int().min(1).max(286),
    }),
    response: z.object({
      totalAyahs: z.number().int(),
      verses: z.array(
        z.object({
          n: z.number().int(),
          text: z.string(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  synthesizeSpeech: {
    // Voices ONE explanation fact (a few sentences) with the platform's
    // production speech tool, returning the MP3 bytes as base64. This
    // replaces the device speech synthesizer for the audio explanations:
    // on the students' phones the device Arabic voice IS the robotic
    // Google voice, which is exactly what the owner asked to get away
    // from ("عايزه أكثر واقعية، مش زي مساعد جوجل"). `language` picks
    // the spoken language: "ar" for the Arabic explanations and the
    // assistant's Arabic replies, "en" for its English replies and the
    // pronunciation-practice model sentences (same production voice —
    // verified speaking English).
    // Best-effort like the Supabase handlers: { ok: false, error }
    // instead of throwing, so the client can show a retry state.
    request: z.object({ text: z.string().min(1).max(700), language: z.enum(["ar", "en"]).default("ar") }),
    response: z.object({
      ok: z.boolean(),
      audioBase64: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 120000,
  },
  // ---- Supabase (public anon key only — never the service_role key) ----
  // Every handler is best-effort: it reports { ok: false, error } instead of
  // throwing, so the platform's own server stays the always-available
  // fallback whenever Supabase is unreachable or rejects the call.
  // The four Auth contracts get a 50s ceiling: sbFetch allows an Auth
  // call two 20s attempts plus a 1s pause (~41s worst case), and the
  // executor's timeout must outlast that instead of killing a sign-in
  // or code send that was about to succeed (the old 20s ceiling sat
  // under the project's real ~11s OTP-send time once any retry or
  // queueing was added).
  supabaseSendOtp: {
    request: z.object({ email: z.string().email().max(120) }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    timeoutMs: 50000,
  },
  supabaseVerifyOtp: {
    request: z.object({ email: z.string().email().max(120), code: z.string().regex(/^[0-9]{8}$/) }),
    response: z.object({
      ok: z.boolean(),
      supabaseUserId: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 50000,
  },
  supabaseSignUp: {
    request: z.object({
      email: z.string().email().max(120),
      password: z.string().min(6).max(72),
    }),
    response: z.object({
      ok: z.boolean(),
      supabaseUserId: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 50000,
  },
  supabasePasswordSignIn: {
    request: z.object({
      email: z.string().email().max(120),
      password: z.string().min(1).max(72),
    }),
    response: z.object({
      ok: z.boolean(),
      supabaseUserId: z.string().nullable(),
      error: z.string().nullable(),
    }),
    timeoutMs: 50000,
  },
  supabaseSyncProfile: {
    request: z.object({
      supabaseUserId: z.string().uuid(),
      email: z.string().email().max(120),
      fullName: z.string().max(60),
      role: z.enum(["student", "parent", "teacher", "admin"]),
      stage: z.string().max(10).nullable(),
      grade: z.string().max(10).nullable(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    timeoutMs: 20000,
  },
  supabaseSyncAttempt: {
    request: z.object({
      supabaseUserId: z.string().uuid(),
      subject: z.string().max(30),
      score: z.number().int().min(0).max(200),
      total: z.number().int().min(1).max(200),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    timeoutMs: 20000,
  },
  supabaseSyncGameResult: {
    request: z.object({
      supabaseUserId: z.string().uuid(),
      game: z.enum(["speed", "truefalse", "order", "match", "classify", "memory", "chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes", "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks"]),
      // Match results can be negative (a loss deducts points), unlike
      // question-game rounds which never go below zero.
      points: z.number().int().min(-2000).max(2000),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    timeoutMs: 20000,
  },
  supabaseDeleteAccountData: {
    // Best-effort removal of an account's mirrored rows (attempts,
    // game results, usage minutes, then the profile row itself) when
    // an admin permanently deletes the account on the platform server.
    // Runs with the public anon key, so it only takes effect while the
    // project's current permissive policies stand; after the RLS
    // tightening the deletes are refused and reported in `error` —
    // the platform server stays the sign-in gate either way, so the
    // account is gone from the platform regardless. The Supabase Auth
    // user itself can only be removed with the service_role key,
    // which never ships in this codebase.
    request: z.object({
      supabaseUserId: z.string().uuid(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    timeoutMs: 30000,
  },
  supabaseStatus: {
    request: z.object({}),
    response: z.object({
      authOk: z.boolean(),
      tablesOk: z.boolean(),
      error: z.string().nullable(),
    }),
    // Two sequential probes (Auth health, then a tables read): the
    // ceiling must cover both sbFetch budgets back to back.
    timeoutMs: 60000,
  },
  launchPrepStatus: {
    // REAL on-disk verification of the public-launch preparation — nothing
    // here is assumed: each flag is computed from the actual files and the
    // actual local Git repository at call time.
    request: z.object({}),
    response: z.object({
      pagesConfigReady: z.boolean(),
      rlsScriptReady: z.boolean(),
      publishingGuideReady: z.boolean(),
      anonKeyOnly: z.boolean(),
      gitRepoReady: z.boolean(),
      gitBranch: z.string().nullable(),
      gitRemote: z.string().nullable(),
      gitHasCommit: z.boolean(),
    }),
    timeoutMs: 20000,
  },
});

type BankQuestion = {
  q: string;
  options: string[];
  answer: number;
  why: string;
  ref?: string;
  unit?: string;
  track?: string;
};

let dataDirCache: string | null = null;

function resolveDataDir(): string {
  if (dataDirCache) return dataDirCache;
  const bases: string[] = [];
  const envDir = process.env.HATCH_SPACE_DIR;
  if (envDir) bases.push(envDir);
  bases.push(process.cwd());
  // This module is bundled under server/dist (or run from server/src):
  // the space root is one or two levels up.
  bases.push(join(import.meta.dir, "..", ".."));
  bases.push(join(import.meta.dir, ".."));
  bases.push(import.meta.dir);
  for (const base of bases) {
    for (const rel of [["server", "data"], ["data"]]) {
      const candidate = join(base, ...rel);
      if (existsSync(join(candidate, "prim1-math.json"))) {
        dataDirCache = candidate;
        return candidate;
      }
    }
  }
  throw new Error("question bank data directory not found");
}

let spaceRootCache: string | null = null;

// The artifact's project root (the folder that holds render.yaml,
// PUBLISHING.md and supabase/). Resolved by probing the same candidate
// bases as resolveDataDir, but anchored on the launch files / .git.
function resolveSpaceRoot(): string | null {
  if (spaceRootCache) return spaceRootCache;
  const bases: string[] = [];
  const envDir = process.env.HATCH_SPACE_DIR;
  if (envDir) bases.push(envDir);
  bases.push(process.cwd());
  bases.push(join(import.meta.dir, "..", ".."));
  bases.push(join(import.meta.dir, ".."));
  bases.push(import.meta.dir);
  for (const base of bases) {
    if (
      existsSync(join(base, "render.yaml")) ||
      existsSync(join(base, "PUBLISHING.md")) ||
      existsSync(join(base, ".git"))
    ) {
      spaceRootCache = base;
      return base;
    }
  }
  return null;
}

function runGit(root: string, gitArgs: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      "git",
      ["-C", root, ...gitArgs],
      { timeout: 8000, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err) resolve(null);
        else resolve(String(stdout).trim());
      },
    );
  });
}

// Decode the payload of a JWT without verifying the signature — used only
// to read the `role` claim of Supabase keys found in the source tree.
function jwtRole(token: string): string | null {
  const parts = token.split(".");
  const payload = parts[1];
  if (!payload) return null;
  try {
    const json = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    if (parsed && typeof parsed === "object" && "role" in parsed) {
      const role = (parsed as { role: unknown }).role;
      return typeof role === "string" ? role : null;
    }
    return null;
  } catch {
    return null;
  }
}

const bankCache = new Map<string, BankQuestion[]>();

// ---------- unified search normalization ----------
//
// Speech recognition and student typing rarely reproduce a bank's exact
// spelling: Arabic diacritics and tatweel come and go, ة/ه and ى/ي swap,
// and hamza forms vary. Search therefore compares a folded form of both
// sides: case folded, diacritics/tatweel stripped, إ/أ/آ → ا, ة → ه,
// ى → ي, ؤ → و, ئ → ي, and anything that is not a letter, digit or space
// dropped.
function normalizeSearchText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "") // Arabic vowel marks / tanwin / superscript alef
    .replace(/\u0640/g, "") // tatweel
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchTokens(norm: string): string[] {
  return norm.split(" ").filter((w) => w.length >= 2);
}

/** Fraction of the query's tokens that appear inside `haystack`. */
function tokenOverlap(queryTokens: string[], haystack: string): number {
  if (queryTokens.length === 0) return 0;
  let hit = 0;
  for (const tok of queryTokens) if (haystack.includes(tok)) hit += 1;
  return hit / queryTokens.length;
}

async function loadBank(bankId: string): Promise<BankQuestion[]> {
  const cached = bankCache.get(bankId);
  if (cached) return cached;
  const raw = await readFile(join(resolveDataDir(), `${bankId}.json`), "utf8");
  const parsed = JSON.parse(raw) as BankQuestion[];
  bankCache.set(bankId, parsed);
  return parsed;
}

// ---------- the complete Qur'an (القرآن الكريم كاملًا) ----------
//
// server/data/quran.json holds all 114 surahs with every verse in the
// fully vocalised Uthmani script (6,236 verses). Loaded once and kept
// in memory; the recitation checker asks for one range at a time.

type QuranFile = { number: number; ayahs: string[] }[];

let quranCache: QuranFile | null = null;

async function loadQuran(): Promise<QuranFile> {
  if (quranCache) return quranCache;
  const raw = await readFile(join(resolveDataDir(), "quran.json"), "utf8");
  const parsed = JSON.parse(raw) as QuranFile;
  quranCache = parsed;
  return parsed;
}

// ---------- topics (تنظيم بنوك الأسئلة في موضوعات) ----------
//
// Every bank's 1,000 questions are organized into topics so a student can
// sit a quiz on one topic or a comprehensive exam over the whole bank
// (the setup screen always offers the comprehensive scope first). A
// question's topic is derived only from the bank's own data, in layers:
//
//  Layer A — the bank's own labels, taken verbatim:
//   1. the `unit` field the bank itself carries (16 banks ship unit
//      metadata, every question tagged);
//   2. for prim1-math and sec1-math, the ministry book chapter their
//      explanations cite for nearly every question («الفصل …»);
//   3. prim1-science: the book citation in the explanation — the theme
//      label inside «الكتاب (…)», else the cited axis («المحور …»);
//   4. prim1-religion: the cited «الوحدة …» unit, else the book citation's
//      named section;
//   5. prim1-english: the "Unit N" its explanations cite;
//   6. prep3-arabic: the «[تدريب مؤلف على …]» head its explanations carry;
//   7. prep3-english: the leading "(tag)" label on the question stem,
//      normalized (unit-review tags → "Unit N", review tags grouped).
//
//  Layer B — per-bank keyword rules (server/src/topic-rules.ts) over the
//  question text + its own explanation, for the banks that carry no
//  labels: the banks' questions are fully interleaved (no thematic
//  blocks), so each question is matched against its bank's ordered rule
//  list — first match wins. Matching ignores Arabic diacritics/tatweel
//  and letter case. The rules were tuned per bank family (math, science,
//  religion, Arabic, social studies, English, French) for precision:
//  a question with no confident match gets NO topic — it still appears
//  in comprehensive exams, just not in any topic quiz. Topic counts are
//  therefore exact counts of confidently-classified questions, and every
//  bank keeps its full 1,000 questions in the comprehensive scope.
//
//  A last fallback for the 8 math banks: a stem that is purely a numeric
//  expression (digits and operators only) is arithmetic by construction
//  and joins that bank's numbers topic.
const CHAPTER_ORDINALS = [
  "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
  "السادس", "السابع", "الثامن", "التاسع", "العاشر",
] as const;
const CHAPTER_RE = new RegExp(`الفصل\\s+(${CHAPTER_ORDINALS.join("|")})`);
const CHAPTER_BANKS = new Set(["prim1-math", "sec1-math"]);

const UNIT_ORDINALS_F = [
  "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة",
  "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة",
] as const;
const UNIT_RE = new RegExp(`الوحدة\\s+(${UNIT_ORDINALS_F.join("|")})`);
const AXIS_RE = new RegExp(`المحور\\s+(${CHAPTER_ORDINALS.join("|")})`);
const BOOK_LABEL_RE = /^\s*الكتاب\s*\(([^)]{2,80})\)/;
const MULTI_AXIS_LABEL_RE = /^المحور\s+\S+\s+و/;
const PRIM1_EN_UNIT_RE = /Unit\s+(\d+)/;
const PREP3_AR_TRAINING_RE = /\[تدريب مؤلف على ([^\]]{4,300})\]/;
const PREP3_EN_TAG_RE = /^\s*\(([^()]{2,45})\)/;
const PREP3_EN_TAG_UNIT_RE = /\bU(\d)\b/;
const PREP3_EN_REVIEW_TAGS = new Set([
  "Review 1, mixed grammar", "Review 2, mixed grammar",
  "Review 1, functions", "Review 2, functions",
  "Review 1, dialog", "Review 1, listening",
]);

function topicLayerA(bankId: string, q: BankQuestion): string | null {
  if (q.unit && q.unit.trim()) return q.unit.trim();
  if (CHAPTER_BANKS.has(bankId)) {
    const m = CHAPTER_RE.exec(q.why);
    return m ? `الفصل ${m[1]}` : null;
  }
  if (bankId === "prim1-science") {
    const m = BOOK_LABEL_RE.exec(q.why);
    if (m) {
      const label = m[1]!.trim();
      // A label naming two axes at once («المحور الثاني والثالث») is not a
      // theme — fall through and file it under its first axis.
      if (!(MULTI_AXIS_LABEL_RE.test(label) && !label.includes("،"))) return label;
    }
    const a = AXIS_RE.exec(q.why.slice(0, 60));
    return a ? `المحور ${a[1]}` : null;
  }
  if (bankId === "prim1-religion") {
    const u = UNIT_RE.exec(q.why.slice(0, 80));
    if (u) return `الوحدة ${u[1]}`;
    const m = BOOK_LABEL_RE.exec(q.why);
    if (m) {
      const label = m[1]!.trim();
      if (!label.startsWith("الوحدة")) return label;
    }
    return null;
  }
  if (bankId === "prim1-english") {
    const m = PRIM1_EN_UNIT_RE.exec(q.why);
    return m ? `Unit ${m[1]}` : null;
  }
  if (bankId === "prep3-arabic") {
    const m = PREP3_AR_TRAINING_RE.exec(q.why);
    if (m) {
      const head = m[1]!.split("؛")[0]!.trim().replace(/\s+/g, " ");
      if (head.length >= 3 && head.length <= 90) return head;
    }
    return null;
  }
  if (bankId === "prep3-english") {
    const m = PREP3_EN_TAG_RE.exec(q.q);
    if (m) {
      const tag = m[1]!.trim();
      const low = tag.toLowerCase();
      const mu = PREP3_EN_TAG_UNIT_RE.exec(tag);
      if (
        mu &&
        (low.includes("review") || low.includes("vocab") ||
          low.includes("functions") || low.startsWith("u"))
      ) {
        return `Unit ${mu[1]}`;
      }
      if (tag.startsWith("School Garden")) return "The School Garden";
      if (tag.startsWith("Writing")) return "Writing";
      if (PREP3_EN_REVIEW_TAGS.has(tag)) return "Reviews & Mixed Skills";
      return tag;
    }
    return null;
  }
  return null;
}

// Arabic diacritics (U+064B–U+065F), superscript alef, tatweel, and the
// bidi/format marks some banks wrap around Latin segments — stripped from
// both the text and the patterns so matching is purely about wording.
const MARKS_RE = /[ً-ٰٟـ‎‏‪-‮⁦-⁩﻿]/g;
function stripMarks(s: string): string {
  return s.replace(MARKS_RE, "");
}

type CompiledTopicRule = { name: string; res: RegExp[] };
const compiledTopicRules = new Map<string, CompiledTopicRule[]>();

function topicRulesFor(bankId: string): CompiledTopicRule[] {
  let rules = compiledTopicRules.get(bankId);
  if (rules) return rules;
  rules = (TOPIC_RULES[bankId] ?? []).map(([name, patterns]) => ({
    name,
    res: patterns.map((p) => new RegExp(stripMarks(p), "i")),
  }));
  compiledTopicRules.set(bankId, rules);
  return rules;
}

const NUMERIC_Q_RE = /^[\s\d٠-٩.,،+\-−×÷/=()٪%_….]*[؟?]?$/;
const HAS_DIGIT_RE = /[\d٠-٩]/;
const HAS_OP_RE = /[×÷/=+\-−]/;

function questionTopic(bankId: string, q: BankQuestion): string | null {
  const labelled = topicLayerA(bankId, q);
  if (labelled) return labelled;
  const rules = topicRulesFor(bankId);
  if (rules.length > 0) {
    const text = stripMarks(`${q.q} ${q.why}`);
    for (const rule of rules) {
      for (const re of rule.res) {
        if (re.test(text)) return rule.name;
      }
    }
  }
  const fallback = NUMERIC_FALLBACK[bankId];
  if (fallback) {
    const stem = q.q.trim();
    if (NUMERIC_Q_RE.test(stem) && HAS_DIGIT_RE.test(stem) && HAS_OP_RE.test(stem)) {
      return fallback;
    }
  }
  return null;
}

/** Deterministic PRNG so a seed always reproduces the same sample. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Supabase HTTP helpers (anon public key only) ----------

type SbResult = { status: number; body: unknown };

/** Budgets for Supabase calls from the platform server. Auth calls are
 *  SLOW against this project in practice — measured directly against
 *  the live project (2026-12-04): ~8s for a password grant and ~11s
 *  for an OTP email send, because the send goes out through the SMTP
 *  provider before GoTrue answers. The old flat 8s abort therefore cut
 *  EVERY emailed-code send off mid-flight (and half the password
 *  grants), so the hosted edition reported Supabase "unreachable" and
 *  silently fell back to on-screen codes while the owner waited for an
 *  email that was never going to arrive. Auth calls now get a 20s
 *  per-attempt budget plus ONE retry on a network-level failure (a
 *  dropped connection: fetch rejects with no response at all). Our own
 *  timeout abort is NOT retried — the request already had its full
 *  budget — and an HTTP response, even an error one, is an answer and
 *  is returned, never retried. (A retried OTP send whose first attempt
 *  did reach GoTrue lands on Supabase's ~60s resend cooldown, which
 *  the callers already read as "code already sent".) Data calls get
 *  15s and no retry: they are best-effort mirrors. */
const SB_AUTH_ATTEMPT_MS = 20000;
const SB_DATA_MS = 15000;

async function sbFetch(path: string, init: RequestInit): Promise<SbResult> {
  const isAuth = path.startsWith("/auth/");
  const budget = isAuth ? SB_AUTH_ATTEMPT_MS : SB_DATA_MS;
  const maxAttempts = isAuth ? 2 : 1;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, 1000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), budget);
    try {
      const res = await fetch(`${SUPABASE_URL}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          ...(init.headers ?? {}),
        },
      });
      const text = await res.text();
      let body: unknown = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = text;
      }
      return { status: res.status, body };
    } catch (e) {
      lastError = e;
      if (e instanceof DOMException && e.name === "AbortError") throw e;
    } finally {
      clearTimeout(timer);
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

function sbUserId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const rec = body as Record<string, unknown>;
  // /verify and /token return { user: { id, ... } }; /signup returns the
  // user object directly ({ id, ... }).
  const user = (rec.user && typeof rec.user === "object" ? rec.user : rec) as Record<string, unknown>;
  return typeof user.id === "string" && user.id.length > 0 ? user.id : null;
}

export const PrivilegedHandlers = definePrivilegedHandlers(PrivilegedContracts, {
  quranSurah: async (args) => {
    const quran = await loadQuran();
    const surah = quran.find((s) => s.number === args.surah) ?? quran[args.surah - 1];
    if (!surah) return { totalAyahs: 0, verses: [] };
    const total = surah.ayahs.length;
    const from = Math.max(1, Math.min(args.fromAyah, total));
    const to = Math.max(from, Math.min(args.toAyah, total));
    const verses: { n: number; text: string }[] = [];
    for (let n = from; n <= to; n++) {
      const text = surah.ayahs[n - 1];
      if (typeof text === "string") verses.push({ n, text });
    }
    return { totalAyahs: total, verses };
  },
  sampleBank: async (args) => {
    const bank = await loadBank(args.bankId);
    // Topic scope: sample only from that topic's questions. An unknown
    // topic yields an empty pool (and an empty sample) rather than
    // silently widening to the whole bank.
    const pool = args.topic
      ? bank.filter((q) => questionTopic(args.bankId, q) === args.topic)
      : bank;
    const rand = mulberry32(args.seed);
    const indices = pool.map((_, i) => i);
    // Fisher–Yates shuffle with the seeded PRNG.
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = tmp;
    }
    const picked = indices.slice(0, Math.min(args.count, pool.length));
    return {
      total: bank.length,
      questions: picked.map((i) => pool[i]!),
    };
  },
  bankTopics: async (args) => {
    const bank = await loadBank(args.bankId);
    const counts = new Map<string, number>();
    for (const q of bank) {
      const topic = questionTopic(args.bankId, q);
      if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
    // Display order: chapter banks read in chapter order (الأول، الثاني،
    // …) and prim1-english in unit order; keyword-rule banks follow their
    // rule order (the curriculum order the rules were written in); label
    // banks (unit field, book citations, prep3 tags) keep their
    // first-appearance order from the bank itself.
    const topics = [...counts.entries()].map(([name, count]) => ({ name, count }));
    if (CHAPTER_BANKS.has(args.bankId)) {
      topics.sort((a, b) => {
        const ia = CHAPTER_ORDINALS.findIndex((o) => a.name === `الفصل ${o}`);
        const ib = CHAPTER_ORDINALS.findIndex((o) => b.name === `الفصل ${o}`);
        return ia - ib;
      });
    } else if (args.bankId === "prim1-english") {
      topics.sort((a, b) => {
        const na = /^Unit (\d+)$/.exec(a.name);
        const nb = /^Unit (\d+)$/.exec(b.name);
        return (na ? Number(na[1]) : 999) - (nb ? Number(nb[1]) : 999);
      });
    } else if (TOPIC_RULES[args.bankId] && args.bankId !== "prep3-english") {
      const rank = new Map<string, number>();
      TOPIC_RULES[args.bankId]!.forEach(([name], i) => {
        if (!rank.has(name)) rank.set(name, i);
      });
      topics.sort((a, b) => (rank.get(a.name) ?? 999) - (rank.get(b.name) ?? 999));
    }
    return { total: bank.length, topics };
  },
  searchBanks: async (args) => {
    const queryNorm = normalizeSearchText(args.query);
    const queryTokens = searchTokens(queryNorm);
    type TopicHit = { bankId: string; name: string; count: number; score: number };
    type QuestionHit = {
      bankId: string; q: string; options: string[]; answer: number;
      why: string; topic: string | null; score: number;
    };
    const topicHits: TopicHit[] = [];
    const questionHits: QuestionHit[] = [];
    for (const bankId of args.bankIds) {
      const bank = await loadBank(bankId);
      // One pass per bank: topic counts (for lesson matches) and the
      // question scan share the same topic derivation.
      const counts = new Map<string, number>();
      const topicsOf: (string | null)[] = new Array(bank.length);
      for (let i = 0; i < bank.length; i++) {
        const topic = questionTopic(bankId, bank[i]!);
        topicsOf[i] = topic;
        if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
      for (const [name, count] of counts) {
        const nameNorm = normalizeSearchText(name);
        let score = 0;
        if (nameNorm === queryNorm) score = 100;
        else if (queryNorm.length >= 3 && nameNorm.includes(queryNorm)) score = 92;
        else if (nameNorm.length >= 3 && queryNorm.includes(nameNorm)) score = 88;
        else {
          const overlap = tokenOverlap(queryTokens, nameNorm);
          if (overlap >= 0.5 && overlap > 0) score = Math.round(60 + overlap * 25);
        }
        if (score > 0) topicHits.push({ bankId, name, count, score });
      }
      for (let i = 0; i < bank.length; i++) {
        const item = bank[i]!;
        const qNorm = normalizeSearchText(item.q);
        let score = 0;
        if (queryNorm.length >= 3 && qNorm.includes(queryNorm)) {
          score = 95;
        } else {
          const overlap = tokenOverlap(queryTokens, `${qNorm} ${normalizeSearchText(item.why)}`);
          // A spoken question fragment must match most of its words;
          // a single-word query must appear in the question itself.
          if (queryTokens.length === 1) {
            if (qNorm.includes(queryTokens[0]!)) score = 70;
          } else if (overlap >= 0.6) {
            score = Math.round(50 + overlap * 35);
          }
        }
        if (score > 0) {
          questionHits.push({
            bankId, q: item.q, options: item.options, answer: item.answer,
            why: item.why, topic: topicsOf[i] ?? null, score,
          });
        }
      }
    }
    topicHits.sort((a, b) => b.score - a.score || b.count - a.count);
    questionHits.sort((a, b) => b.score - a.score);
    return {
      topics: topicHits.slice(0, 10).map(({ bankId, name, count, score }) => ({ bankId, name, count, score })),
      questions: questionHits.slice(0, 8).map(({ bankId, q, options, answer, why, topic }) => ({
        bankId, q, options, answer, why, topic,
      })),
    };
  },
  bankUnits: async (args) => {
    const bank = await loadBank(args.bankId);
    const counts = new Map<string, number>();
    for (const q of bank) {
      if (q.unit && q.unit.trim()) counts.set(q.unit, (counts.get(q.unit) ?? 0) + 1);
    }
    const units = [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    return { total: bank.length, units };
  },

  sampleBankTopics: async (args) => {
    const bank = await loadBank(args.bankId);
    const rand = mulberry32(args.seed);
    const indices = bank.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = tmp;
    }
    const picked = indices.slice(0, Math.min(args.count, bank.length));
    return {
      total: bank.length,
      questions: picked.map((i) => {
        const q = bank[i]!;
        return {
          q: q.q,
          options: q.options,
          answer: q.answer,
          why: q.why,
          topic: questionTopic(args.bankId, q),
        };
      }),
    };
  },
  flashcardDeck: async (args) => {
    const bank = await loadBank(args.bankId);
    const skip = new Set(args.skipIndices);
    const seen = new Set<number>();
    const picked: number[] = [];
    for (const idx of args.firstIndices) {
      if (idx >= 0 && idx < bank.length && !seen.has(idx) && picked.length < args.count) {
        seen.add(idx);
        picked.push(idx);
      }
    }
    if (picked.length < args.count) {
      const rand = mulberry32(args.seed);
      const rest = bank.map((_, i) => i).filter((i) => !seen.has(i) && !skip.has(i));
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = rest[i]!;
        rest[i] = rest[j]!;
        rest[j] = tmp;
      }
      for (const idx of rest) {
        if (picked.length >= args.count) break;
        picked.push(idx);
      }
    }
    // If the student has already marked nearly everything known, top the
    // deck up with known cards rather than returning a stub deck.
    if (picked.length < args.count) {
      for (let i = 0; i < bank.length && picked.length < args.count; i++) {
        if (!seen.has(i) && !picked.includes(i)) picked.push(i);
      }
    }
    return {
      total: bank.length,
      cards: picked.map((i) => {
        const q = bank[i]!;
        return { index: i, front: q.q, answer: q.options[q.answer] ?? "", why: q.why };
      }),
    };
  },
  topicScript: async (args) => {
    const bank = await loadBank(args.bankId);
    const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
    // Clean one explanation into a speakable fact: drop the standard
    // "the correct answer is «…»:" frame the corpus prepends to short
    // explanations, collapse whitespace, and require real substance.
    const clean = (why: string): string => {
      let s = why.replace(/\s+/g, " ").trim();
      s = s.replace(/^الإجابة الصحيحة هي\s*«[^»]{1,80}»\s*[:：]?\s*/, "");
      s = s.replace(/^الإجابة الصحيحة هي\s*[^:：]{1,80}[:：]\s*/, "");
      // Drop the book-citation head some banks prefix explanations with
      // («الكتاب (الفصل الأول): …») — spoken fourteen times in a row it
      // is pure noise; the fact itself is unchanged.
      s = s.replace(/^الكتاب\s*\([^)]{1,80}\)\s*[:：]?\s*/, "");
      return s.trim();
    };
    const facts: { q: string; answer: string; why: string; fact: string }[] = [];
    const seenHeads = new Set<string>();
    // Walk the pool evenly (a stride through it) so the script spans the
    // whole topic instead of its first few questions.
    const stride = Math.max(1, Math.floor(pool.length / 24));
    for (let i = 0; i < pool.length && facts.length < 14; i += stride) {
      const q = pool[i]!;
      const fact = clean(q.why);
      if (fact.length < 45) continue;
      const head = fact.slice(0, 48);
      if (seenHeads.has(head)) continue;
      seenHeads.add(head);
      facts.push({ q: q.q, answer: q.options[q.answer] ?? "", why: q.why, fact });
    }
    // ~1–2 minutes of Arabic speech ≈ 750–1,150 characters of facts.
    const chosen: typeof facts = [];
    let chars = 0;
    for (const f of facts) {
      if (chosen.length > 0 && chars + f.fact.length > 1150) break;
      chosen.push(f);
      chars += f.fact.length;
    }
    const script = chosen
      .map((f) => (/[.!؟?]$/.test(f.fact) ? f.fact : `${f.fact}.`))
      .join(" ");
    return { script, facts: chosen.length, chars: script.length, segments: chosen };
  },
  topicSummary: async (args) => {
    const bank = await loadBank(args.bankId);
    const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
    // Same cleaning as the spoken topic script: drop the standard
    // "the correct answer is «…»:" frame and the book-citation head so
    // what remains is the fact itself (law / definition / rule).
    const clean = (why: string): string => {
      let s = why.replace(/\s+/g, " ").trim();
      s = s.replace(/^الإجابة الصحيحة هي\s*«[^»]{1,80}»\s*[:：]?\s*/, "");
      s = s.replace(/^الإجابة الصحيحة هي\s*[^:：]{1,80}[:：]\s*/, "");
      s = s.replace(/^الكتاب\s*\([^)]{1,80}\)\s*[:：]?\s*/, "");
      // Drop the source-scope tail some banks append to every
      // explanation («مصدر النطاق: كتاب … التطبيق مؤلف وليس سؤال وزارة
      // منقولًا.») — on a printed sheet it is pure repetition; the
      // fact itself is unchanged.
      s = s.replace(/\s*مصدر النطاق:.*$/, "");
      return s.trim();
    };
    // Keep a printed point on one page: cap its length at a sentence
    // boundary when one falls near the cap.
    const capPoint = (s: string): string => {
      if (s.length <= 340) return s;
      const cut = s.slice(0, 340);
      const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"));
      return end > 160 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : 340)}…`;
    };
    // Key points: walk the pool evenly so the sheet spans the whole
    // topic, keep substantive distinct facts, up to 12 — one page.
    const keyPoints: string[] = [];
    const seenHeads = new Set<string>();
    const stride = Math.max(1, Math.floor(pool.length / 36));
    for (let i = 0; i < pool.length && keyPoints.length < 12; i += stride) {
      const fact = clean(pool[i]!.why);
      if (fact.length < 40) continue;
      const head = fact.slice(0, 48);
      if (seenHeads.has(head)) continue;
      seenHeads.add(head);
      keyPoints.push(capPoint(fact));
    }
    // Worked examples: real questions from the topic with a substantive
    // explanation, spread across the pool, up to 4. A question already
    // used as a key-point source can still serve as an example — the
    // sheet shows its full question + answer + explanation there.
    const examples: { q: string; answer: string; why: string }[] = [];
    const seenQ = new Set<string>();
    const exStride = Math.max(1, Math.floor(pool.length / 8));
    for (let i = 0; i < pool.length && examples.length < 4; i += exStride) {
      const q = pool[i]!;
      if (q.q.length > 260 || q.why.replace(/\s+/g, " ").trim().length < 50) continue;
      const head = q.q.slice(0, 60);
      if (seenQ.has(head)) continue;
      seenQ.add(head);
      const why = q.why.replace(/\s+/g, " ").replace(/\s*مصدر النطاق:.*$/, "").trim();
      examples.push({
        q: q.q,
        answer: q.options[q.answer] ?? "",
        why: why.length > 700 ? `${why.slice(0, 700)}…` : why,
      });
    }
    return { topicCount: pool.length, keyPoints, examples };
  },

  mindMap: async (args) => {
    const bank = await loadBank(args.bankId);
    const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
    const clean = (why: string): string => {
      let s = why.replace(/\s+/g, " ").trim();
      s = s.replace(/^الإجابة الصحيحة هي\s*«[^»]{1,80}»\s*[:：]?\s*/, "");
      s = s.replace(/^الإجابة الصحيحة هي\s*[^:：]{1,80}[:：]\s*/, "");
      s = s.replace(/^الكتاب\s*\([^)]{1,80}\)\s*[:：]?\s*/, "");
      s = s.replace(/\s*مصدر النطاق:.*$/, "");
      return s.trim();
    };
    const capPoint = (s: string): string => {
      if (s.length <= 320) return s;
      const cut = s.slice(0, 320);
      const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"));
      return end > 150 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : 320)}…`;
    };
    // Quality gate for Arabic-language subjects (Arabic / religion):
    // their banks include reading-passage questions whose short
    // explanations carry foreign fragments (e.g. a passage about a
    // scientist mentioning "Femtosecond") that keyword rules can file
    // under a grammar topic. Such a fragment is not a fact of the
    // lesson, so a point containing a long Latin word never enters an
    // Arabic / religion map. (Science and math banks keep their Latin
    // terms — there they are legitimate lesson content.)
    const arabicSubject = /-(arabic|religion)$/.test(args.bankId);
    const usable = (fact: string): boolean =>
      fact.length >= 35 && !(arabicSubject && /[A-Za-z]{5,}/.test(fact));
    // Wider net than the one-page summary: up to 18 points spread evenly
    // across the whole topic, so the map's branches have real material.
    const keyPoints: string[] = [];
    const seenHeads = new Set<string>();
    const stride = Math.max(1, Math.floor(pool.length / 54));
    for (let i = 0; i < pool.length && keyPoints.length < 18; i += stride) {
      const fact = clean(pool[i]!.why);
      if (!usable(fact)) continue;
      const head = fact.slice(0, 48);
      if (seenHeads.has(head)) continue;
      seenHeads.add(head);
      keyPoints.push(capPoint(fact));
    }
    // If the stride pass found too few (small topic), top up in order.
    if (keyPoints.length < 6) {
      for (const item of pool) {
        if (keyPoints.length >= 12) break;
        const fact = clean(item.why);
        if (!usable(fact)) continue;
        const head = fact.slice(0, 48);
        if (seenHeads.has(head)) continue;
        seenHeads.add(head);
        keyPoints.push(capPoint(fact));
      }
    }
    const examples: { q: string; answer: string; why: string }[] = [];
    const seenQ = new Set<string>();
    const exStride = Math.max(1, Math.floor(pool.length / 10));
    for (let i = 0; i < pool.length && examples.length < 5; i += exStride) {
      const q = pool[i]!;
      if (q.q.length > 260 || q.why.replace(/\s+/g, " ").trim().length < 45) continue;
      const head = q.q.slice(0, 60);
      if (seenQ.has(head)) continue;
      seenQ.add(head);
      const why = q.why.replace(/\s+/g, " ").replace(/\s*مصدر النطاق:.*$/, "").trim();
      examples.push({
        q: q.q,
        answer: q.options[q.answer] ?? "",
        why: why.length > 650 ? `${why.slice(0, 650)}…` : why,
      });
    }
    return { topicCount: pool.length, keyPoints, examples };
  },

  synthesizeSpeech: async (args) => {
    // The platform's production narration voice (Helio) speaking Arabic
    // or English. The id is an internal detail — it never appears in
    // the UI.
    const VOICE_ID = "avocado_v2:MAI_03";
    const bin = existsSync("/opt/hatch/bin/tts") ? "/opt/hatch/bin/tts" : "tts";
    let dir: string | null = null;
    try {
      dir = await mkdtemp(join(tmpdir(), "emtehanak-tts-"));
      const out = join(dir, "segment.mp3");
      await new Promise<void>((resolve, reject) => {
        const child = execFile(
          bin,
          [
            "speak",
            "--text-stdin",
            "--language", args.language ?? "ar",
            "--voice", VOICE_ID,
            "--format", "mp3",
            "--output", out,
          ],
          { timeout: 110_000, maxBuffer: 1024 * 1024 },
          (err) => (err ? reject(err) : resolve()),
        );
        child.stdin?.end(args.text);
      });
      const bytes = await readFile(out);
      if (bytes.length === 0) return { ok: false, audioBase64: null, error: "empty_audio" };
      return { ok: true, audioBase64: bytes.toString("base64"), error: null };
    } catch (e) {
      return {
        ok: false,
        audioBase64: null,
        error: e instanceof Error ? e.message.slice(0, 160) : "tts_failed",
      };
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },

  supabaseSendOtp: async (args) => {
    try {
      const res = await sbFetch("/auth/v1/otp", {
        method: "POST",
        // Sign-in only: never create a Supabase user here. Account creation
        // belongs to registration (supabaseSignUp); letting a sign-in code
        // request silently create passwordless users produced accounts the
        // platform had never linked, and the emailed message for them was
        // Supabase's sign-in LINK template — a link that redirects to the
        // project's default http://localhost:3000 Site URL and can never
        // complete a sign-in on this platform. (Both field spellings are
        // sent; GoTrue honors one of them and ignores unknown fields.)
        body: JSON.stringify({ email: args.email, create_user: false, shouldCreateUser: false }),
      });
      if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  supabaseVerifyOtp: async (args) => {
    try {
      const res = await sbFetch("/auth/v1/verify", {
        method: "POST",
        body: JSON.stringify({ email: args.email, token: args.code, type: "email" }),
      });
      const id = sbUserId(res.body);
      if (res.status >= 200 && res.status < 300 && id) {
        return { ok: true, supabaseUserId: id, error: null };
      }
      return { ok: false, supabaseUserId: null, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, supabaseUserId: null, error: "supabase_unreachable" };
    }
  },

  supabaseSignUp: async (args) => {
    try {
      const res = await sbFetch(`/auth/v1/signup?redirect_to=${encodeURIComponent(SITE_URL)}`, {
        method: "POST",
        // The redirect_to query parameter (the mechanism the
        // official client uses) aims the "Confirm your email" LINK
        // this call triggers at the real public site (see SITE_URL
        // in supabase-config.ts): the project's Site URL setting
        // pointed at localhost, so the link in that email opened an
        // error page — the owner's registration complaint
        // (2026-12-05). Nothing in the platform depends on that
        // link (the emailed code verifies the account), but it must
        // never again land on a dead address. NOTE: GoTrue only
        // honors redirect targets present in the project's Redirect
        // URLs allow list (dashboard step in PUBLISHING.md, step 8).
        body: JSON.stringify({ email: args.email, password: args.password }),
      });
      const id = sbUserId(res.body);
      // When the email already exists in Supabase Auth, GoTrue answers with
      // an obfuscated user whose identities list is empty; only link a
      // freshly created account here (linking an existing one happens at
      // OTP verify / password sign-in, where ownership is proven).
      let fresh = false;
      if (res.body && typeof res.body === "object") {
        const identities = (res.body as Record<string, unknown>).identities;
        fresh = Array.isArray(identities) && identities.length > 0;
      }
      if (res.status >= 200 && res.status < 300 && id && fresh) {
        return { ok: true, supabaseUserId: id, error: null };
      }
      return { ok: false, supabaseUserId: null, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, supabaseUserId: null, error: "supabase_unreachable" };
    }
  },

  supabasePasswordSignIn: async (args) => {
    try {
      const res = await sbFetch("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email: args.email, password: args.password }),
      });
      const id = sbUserId(res.body);
      if (res.status >= 200 && res.status < 300 && id) {
        return { ok: true, supabaseUserId: id, error: null };
      }
      return { ok: false, supabaseUserId: null, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, supabaseUserId: null, error: "supabase_unreachable" };
    }
  },

  supabaseSyncProfile: async (args) => {
    try {
      const res = await sbFetch("/rest/v1/profiles", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          id: args.supabaseUserId,
          email: args.email,
          full_name: args.fullName,
          role: args.role,
          stage: args.stage,
          grade: args.grade,
        }),
      });
      if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  supabaseSyncAttempt: async (args) => {
    try {
      const res = await sbFetch("/rest/v1/attempts", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          user_id: args.supabaseUserId,
          subject: args.subject,
          score: args.score,
          total: args.total,
        }),
      });
      if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  supabaseSyncGameResult: async (args) => {
    try {
      const res = await sbFetch("/rest/v1/game_results", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          user_id: args.supabaseUserId,
          game: args.game,
          points: args.points,
        }),
      });
      if (res.status >= 200 && res.status < 300) return { ok: true, error: null };
      return { ok: false, error: sbErrorText(res.body, res.status) };
    } catch {
      return { ok: false, error: "supabase_unreachable" };
    }
  },

  supabaseDeleteAccountData: async (args) => {
    const uid = args.supabaseUserId;
    const targets: Array<[string, string]> = [
      ["attempts", "user_id"],
      ["game_results", "user_id"],
      ["usage_minutes", "user_id"],
      ["profiles", "id"],
    ];
    let firstError: string | null = null;
    for (const [table, column] of targets) {
      try {
        const res = await sbFetch(`/rest/v1/${table}?${column}=eq.${uid}`, {
          method: "DELETE",
          headers: { Prefer: "return=minimal" },
        });
        if ((res.status < 200 || res.status >= 300) && firstError === null) {
          firstError = sbErrorText(res.body, res.status);
        }
      } catch {
        if (firstError === null) firstError = "supabase_unreachable";
      }
    }
    return { ok: firstError === null, error: firstError };
  },

  supabaseStatus: async () => {
    let authOk = false;
    let tablesOk = false;
    let error: string | null = null;
    try {
      const health = await sbFetch("/auth/v1/health", { method: "GET" });
      authOk = health.status >= 200 && health.status < 300;
      if (!authOk) error = sbErrorText(health.body, health.status);
    } catch {
      error = "supabase_unreachable";
    }
    if (authOk) {
      try {
        const probe = await sbFetch("/rest/v1/profiles?select=id&limit=1", { method: "GET" });
        tablesOk = probe.status >= 200 && probe.status < 300;
        if (!tablesOk) error = sbErrorText(probe.body, probe.status);
      } catch {
        error = "supabase_unreachable";
      }
    }
    return { authOk, tablesOk, error };
  },

  launchPrepStatus: async () => {
    const notReady = {
      pagesConfigReady: false,
      rlsScriptReady: false,
      publishingGuideReady: false,
      anonKeyOnly: false,
      gitRepoReady: false,
      gitBranch: null as string | null,
      gitRemote: null as string | null,
      gitHasCommit: false,
    };
    const root = resolveSpaceRoot();
    if (!root) return notReady;

    // GitHub Pages launch path (the owner's final decision — no other
    // host): the deploy workflow must exist and actually build + deploy
    // the static site, the Pages build script must be present, and the
    // static-edition client code (Supabase backend + static banks +
    // public Supabase config) must be in the tree.
    let pagesConfigReady = false;
    try {
      const workflow = await readFile(join(root, ".github", "workflows", "pages.yml"), "utf8");
      pagesConfigReady =
        workflow.includes("actions/deploy-pages") &&
        workflow.includes("pages/build-pages.sh") &&
        existsSync(join(root, "pages", "build-pages.sh")) &&
        existsSync(join(root, "client", "src", "staticBackend.ts")) &&
        existsSync(join(root, "client", "src", "staticBanks.ts")) &&
        existsSync(join(root, "client", "src", "supabasePublic.ts"));
    } catch {
      pagesConfigReady = false;
    }

    // RLS script + launch guide: BOTH texts are embedded verbatim in the
    // shipped client module client/src/publishKit.ts (the admin panel
    // renders them with copy buttons), so readiness is verified against
    // that shipped module first; the side files (supabase/tighten-rls.sql
    // and PUBLISHING.md) count as a fallback source of the same texts.
    let kitText = "";
    try {
      kitText = await readFile(join(root, "client", "src", "publishKit.ts"), "utf8");
    } catch {
      kitText = "";
    }
    let rlsScriptReady =
      kitText.includes("PUBLISH_RLS_SQL") &&
      kitText.includes("auth.uid()") &&
      /create\s+policy/i.test(kitText);
    if (!rlsScriptReady) {
      try {
        const sql = await readFile(join(root, "supabase", "tighten-rls.sql"), "utf8");
        rlsScriptReady = sql.includes("auth.uid()") && /create\s+policy/i.test(sql);
      } catch {
        rlsScriptReady = false;
      }
    }

    const publishingGuideReady =
      (kitText.includes("PUBLISH_GUIDE_MD") && kitText.length > 4000) ||
      existsSync(join(root, "PUBLISHING.md"));

    // anonKeyOnly: scan every source file under server/src and client/src
    // for JWT-shaped tokens; decode each one's role claim. Ready only if
    // the configured key is role "anon" AND no service_role key appears
    // anywhere in the scanned sources.
    let anonKeyOnly = jwtRole(SUPABASE_ANON_KEY) === "anon";
    if (anonKeyOnly) {
      const jwtPattern = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
      const scanDir = async (dir: string): Promise<boolean> => {
        let entries;
        try {
          entries = await readdir(dir, { withFileTypes: true });
        } catch {
          return true;
        }
        for (const entry of entries) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) {
            if (!(await scanDir(full))) return false;
          } else if (/\.(ts|tsx|js|mjs|json|html)$/.test(entry.name)) {
            let text: string;
            try {
              text = await readFile(full, "utf8");
            } catch {
              continue;
            }
            for (const match of text.matchAll(jwtPattern)) {
              if (jwtRole(match[0]) === "service_role") return false;
            }
          }
        }
        return true;
      };
      anonKeyOnly =
        (await scanDir(join(root, "server", "src"))) &&
        (await scanDir(join(root, "client", "src")));
    }

    // Local Git repository: real state via the git CLI — branch, origin
    // remote, and whether at least one commit exists. (Whether the remote
    // has received a push is NOT knowable from here and is never claimed.)
    let gitRepoReady = false;
    let gitBranch: string | null = null;
    let gitRemote: string | null = null;
    let gitHasCommit = false;
    if (existsSync(join(root, ".git"))) {
      gitBranch = await runGit(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
      gitRemote = await runGit(root, ["remote", "get-url", "origin"]);
      const head = await runGit(root, ["rev-parse", "--verify", "HEAD"]);
      gitHasCommit = head !== null && head.length >= 7;
      gitRepoReady = gitBranch !== null && gitHasCommit;
    }

    return {
      pagesConfigReady,
      rlsScriptReady,
      publishingGuideReady,
      anonKeyOnly,
      gitRepoReady,
      gitBranch,
      gitRemote,
      gitHasCommit,
    };
  },
});
