// ============================================================================
// المساعد الذكي داخل المتصفح — local AI + Gemini API (BYOK).
//
// Two assistant engines that run entirely in the student's browser, so
// the smart assistant works in the GitHub Pages edition (which has no
// platform server) and as a fallback in the hosted edition:
//
//  • LOCAL (المحلي): answers from the platform's OWN real content —
//    the bundled current-curriculum facts (curriculumFacts.ts) and a
//    live search of the student's grade question banks (the same
//    `voiceSearch` action the unified search uses: the platform server
//    in the hosted edition, the shipped bank files in the Pages
//    edition). It also solves simple arithmetic directly. It never
//    invents an explanation: every answer is built from a matched
//    fact, a matched bank question's own correct answer + explanation,
//    or a computed result — and when nothing matches it says so and
//    tells the student how to ask better.
//
//  • GEMINI (اختياري): the student pastes THEIR OWN Gemini API key in
//    the assistant settings. The key is stored ONLY in this browser's
//    localStorage, is never sent anywhere except Google's Gemini API
//    endpoint, and no key of any kind ships in the code. Gemini answers
//    are grounded: the curriculum facts and the top bank matches are
//    sent as context with the question. If the key is missing, invalid
//    or the call fails, the assistant falls back to the local engine
//    automatically and the answer is badged as local.
//
// The hosted edition's default stays the platform server assistant;
// the student's source choice (auto / server / local / Gemini) lives in
// the same localStorage settings.
// ============================================================================

import { api } from "./api";
import { isStaticEdition } from "./edition";
import { GRADE_SUBJECTS, subjectName, type Lang } from "./i18n";
import { CURRICULUM_FACTS, getEffectiveFacts } from "./curriculumFacts";

// ---------- settings (device-local only) ----------

export type AiSourcePref = "auto" | "server" | "local" | "gemini";

export interface AiSettings {
  source: AiSourcePref;
  geminiKey: string;
  geminiModel: string;
}

const SETTINGS_KEY = "emtehanak.ai.settings.v1";

export const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;

const DEFAULT_SETTINGS: AiSettings = {
  source: "auto",
  geminiKey: "",
  geminiModel: "gemini-2.5-flash",
};

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return {
      source: (["auto", "server", "local", "gemini"].includes(String(parsed.source))
        ? parsed.source
        : "auto") as AiSourcePref,
      geminiKey: typeof parsed.geminiKey === "string" ? parsed.geminiKey.trim() : "",
      geminiModel: (GEMINI_MODELS as readonly string[]).includes(String(parsed.geminiModel))
        ? String(parsed.geminiModel)
        : DEFAULT_SETTINGS.geminiModel,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveAiSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable — the choice simply won't persist */
  }
}

// ---------- shared shapes ----------

export type AiUsedSource = "server" | "local" | "gemini";

export interface AiAnswer {
  answer: string;
  /** Present only for platform-server answers (the platform voice reads those). */
  answerId?: number;
  source: AiUsedSource;
  /** For photo questions: the question text the engine read from the photo. */
  questionText?: string;
}

interface BankHit {
  bankId: string;
  q: string;
  options: string[];
  answer: number;
  why: string;
  topic: string | null;
}

export interface AskArgs {
  token: string;
  lang: Lang;
  question: string;
  grade: string;
  /** Subject id (e.g. "math") when the student picked one, else "". */
  subjectId: string;
  /** A ready subject label (e.g. from an exam-review seed) that wins over the id-derived one. */
  subjectLabel?: string;
  referenceWhy?: string;
  referenceAnswer?: string;
}

function subjectLabelOf(args: AskArgs): string {
  return args.subjectLabel ?? (args.subjectId ? subjectName(args.subjectId, args.lang) : "");
}

// ---------- text helpers ----------

/** Same folding the bank search uses, so fact keywords match loosely typed questions. */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanWhy(why: string): string {
  return why
    .replace(/\s+/g, " ")
    .replace(/\s*مصدر النطاق:.*$/, "")
    .trim();
}

/** Generic words inside the story facts' keyword phrases — never a match on their own. */
const FACT_GENERIC_TOKENS = new Set([
  "قصه", "الانجليزيه", "الانجليزي", "الصف", "الثانوي", "english", "story",
  "the", "and", "في", "حول", "ما", "هي", "من", "هو",
]);

/** The secondary grade a normalized question names, if any. */
function gradeNamedIn(hay: string): "sec1" | "sec2" | "sec3" | null {
  if (/الثالث الثانوي|ثالثه ثانوي|تالته ثانوي|ثالث ثانوي|sec3/.test(hay)) return "sec3";
  if (/الثاني الثانوي|ثانيه ثانوي|تانيه ثانوي|ثاني ثانوي|sec2/.test(hay)) return "sec2";
  if (/الاول الثانوي|اولي ثانوي|اولي الثانوي|اول ثانوي|sec1/.test(hay)) return "sec1";
  return null;
}

function matchedFacts(question: string, subjectLabel: string, userGradeId?: string | null): typeof CURRICULUM_FACTS {
  const hay = normalize(`${question} ${subjectLabel}`);
  const storyContext = /قصه|روايه|story|novel/.test(hay);
  // The grade whose story is being asked about: named in the question,
  // else the signed-in student's own secondary grade.
  const storyGrade = gradeNamedIn(hay)
    ?? (userGradeId === "sec1" || userGradeId === "sec2" || userGradeId === "sec3" ? userGradeId : null);
  // The admin-editable fact list (Pages edition: the admin panel's
  // stored list on this device; bundled snapshot otherwise) — the
  // same "edits change answers immediately" rule as the server table.
  return getEffectiveFacts().filter((f) => {
    const kws = f.keywords.split(",").map((k) => normalize(k)).filter((k) => k.length >= 3);
    if (kws.some((k) => hay.includes(k))) return true;
    // Distinctive single tokens from the fact's own keywords (a title or
    // author name: monte, cristo, hemingway, fogg, الشيخ, البحر…) match
    // even when the student phrases the question differently.
    const tokens = new Set(
      kws.flatMap((k) => k.split(" ")).filter((w) => w.length >= 4 && !FACT_GENERIC_TOKENS.has(w)),
    );
    if ([...tokens].some((w) => hay.includes(w))) return true;
    // "What is the English story?" in a story context pins the fact of
    // the grade in question — the same pin the server assistant uses.
    if (storyContext && storyGrade && f.key === `${storyGrade}-english-story`) return true;
    return false;
  });
}

// ---------- simple arithmetic (computed, never guessed) ----------

const AR_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => AR_DIGITS[d] ?? d).replace(/٫/g, ".").replace(/،/g, ",");
}

/**
 * Solves a plain arithmetic expression found in the question
 * (e.g. "كام ناتج ١٢ × ٤؟" or "what is 20 ÷ 5?"). Only + − × ÷ over
 * numbers, evaluated with correct precedence by a tiny parser — no
 * eval, no guessing. Returns the worked steps + result, or null.
 */
function solveArithmetic(question: string, lang: Lang): string | null {
  const latin = toLatinDigits(question)
    .replace(/×|✕|\bx\b/gi, "*")
    .replace(/÷/g, "/")
    .replace(/−|–/g, "-");
  const m = /(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)(?:\s*([+\-*/])\s*(-?\d+(?:\.\d+)?))?/.exec(latin);
  if (!m) return null;
  const a = Number(m[1]);
  const op1 = m[2]!;
  const b = Number(m[3]);
  const op2 = m[4];
  const c = m[5] !== undefined ? Number(m[5]) : undefined;
  if (!Number.isFinite(a) || !Number.isFinite(b) || (c !== undefined && !Number.isFinite(c))) return null;
  const apply = (x: number, op: string, y: number): number | null => {
    if (op === "+") return x + y;
    if (op === "-") return x - y;
    if (op === "*") return x * y;
    if (op === "/") return y === 0 ? null : x / y;
    return null;
  };
  const fmt = (n: number): string => {
    const r = Math.round(n * 10000) / 10000;
    return lang === "ar" ? String(r).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]!) : String(r);
  };
  const sym = (op: string): string => (op === "*" ? "×" : op === "/" ? "÷" : op);
  let result: number | null;
  let steps: string;
  if (op2 && c !== undefined) {
    // Respect precedence: × and ÷ before + and −.
    if ((op2 === "*" || op2 === "/") && (op1 === "+" || op1 === "-")) {
      const tail = apply(b, op2, c);
      if (tail === null) return null;
      result = apply(a, op1, tail);
      steps = lang === "ar"
        ? `أولاً نضرب/نقسم: ${fmt(b)} ${sym(op2)} ${fmt(c)} = ${fmt(tail)}، ثم: ${fmt(a)} ${sym(op1)} ${fmt(tail)} = ${result !== null ? fmt(result) : "—"}`
        : `First multiply/divide: ${fmt(b)} ${sym(op2)} ${fmt(c)} = ${fmt(tail)}, then: ${fmt(a)} ${sym(op1)} ${fmt(tail)} = ${result !== null ? fmt(result) : "—"}`;
    } else {
      const head = apply(a, op1, b);
      if (head === null) return null;
      result = apply(head, op2, c);
      steps = lang === "ar"
        ? `نحسب من اليسار لليمين: ${fmt(a)} ${sym(op1)} ${fmt(b)} = ${fmt(head)}، ثم: ${fmt(head)} ${sym(op2)} ${fmt(c)} = ${result !== null ? fmt(result) : "—"}`
        : `Left to right: ${fmt(a)} ${sym(op1)} ${fmt(b)} = ${fmt(head)}, then: ${fmt(head)} ${sym(op2)} ${fmt(c)} = ${result !== null ? fmt(result) : "—"}`;
    }
  } else {
    result = apply(a, op1, b);
    steps = lang === "ar"
      ? `${fmt(a)} ${sym(op1)} ${fmt(b)} = ${result !== null ? fmt(result) : "—"}`
      : `${fmt(a)} ${sym(op1)} ${fmt(b)} = ${result !== null ? fmt(result) : "—"}`;
  }
  if (result === null || !Number.isFinite(result)) return null;
  return lang === "ar"
    ? `خلّينا نحسبها خطوة بخطوة:\n${steps}\nالناتج = ${fmt(result)}`
    : `Let's work it out step by step:\n${steps}\nThe result = ${fmt(result)}`;
}

// ---------- bank search grounding ----------

async function searchBanksFor(args: AskArgs): Promise<{ hits: BankHit[]; topics: { name: string; bankId: string }[] }> {
  const subjects = GRADE_SUBJECTS[args.grade] ?? [];
  const bankIds = args.subjectId
    ? [`${args.grade}-${args.subjectId}`]
    : subjects.map((s) => `${args.grade}-${s}`);
  if (bankIds.length === 0 || !args.token) return { hits: [], topics: [] };
  try {
    const res = await api.voiceSearch({ token: args.token, bankIds, query: args.question.slice(0, 200) });
    return {
      hits: res.questions as BankHit[],
      topics: res.topics.map((t) => ({ name: t.name, bankId: t.bankId })),
    };
  } catch {
    return { hits: [], topics: [] };
  }
}

// ---------- the LOCAL engine ----------

async function answerLocally(args: AskArgs): Promise<AiAnswer> {
  const ar = args.lang === "ar";
  const subjectLabel = subjectLabelOf(args);

  // 1) Exam-review seed: explain from the bank's own explanation of
  //    that exact question — the most faithful local answer possible.
  if (args.referenceWhy || args.referenceAnswer) {
    const parts: string[] = [];
    if (ar) {
      parts.push("السؤال ده من بنك أسئلة المنصة، وده شرح إجابته من البنك نفسه:");
      if (args.referenceAnswer) parts.push(`الإجابة الصحيحة: ${args.referenceAnswer}`);
      if (args.referenceWhy) parts.push(cleanWhy(args.referenceWhy));
      parts.push("لو عايز مثال تاني أو شرح أبسط، اسألني عن نقطة معينة في السؤال.");
    } else {
      parts.push("This question is from the platform's question bank — here is the bank's own explanation of it:");
      if (args.referenceAnswer) parts.push(`The correct answer: ${args.referenceAnswer}`);
      if (args.referenceWhy) parts.push(cleanWhy(args.referenceWhy));
      parts.push("Ask me about any specific part of it if you want a simpler take.");
    }
    return { answer: parts.join("\n"), source: "local" };
  }

  // 2) Current-curriculum facts (e.g. the prescribed English stories).
  const facts = matchedFacts(args.question, subjectLabel, args.grade);
  if (facts.length > 0) {
    const fact = facts[0]!;
    const head = ar
      ? "دي حقيقة مؤكدة من منهجك الحالي كما هي محفوظة في المنصة:"
      : "This is a verified fact from your current curriculum, as stored on the platform:";
    return { answer: `${head}\n${ar ? fact.factAr : fact.factEn}`, source: "local" };
  }

  // 3) Direct arithmetic.
  const math = solveArithmetic(args.question, args.lang);
  if (math) return { answer: math, source: "local" };

  // 4) Search the student's own grade banks for matching questions and
  //    explain from the best match's own answer + explanation, with a
  //    second match as a practice example.
  const { hits, topics } = await searchBanksFor(args);
  const best = hits[0];
  if (best) {
    const correct = best.options[best.answer] ?? "";
    const parts: string[] = [];
    if (ar) {
      parts.push(`لقيت في بنوك أسئلة صفّك سؤالاً قريبًا جدًا من سؤالك${best.topic ? ` (درس: ${best.topic})` : ""}:`);
      parts.push(`السؤال: ${best.q}`);
      parts.push(`الإجابة الصحيحة: ${correct}`);
      parts.push(`الشرح: ${cleanWhy(best.why)}`);
      const second = hits[1];
      if (second) {
        parts.push(`\nمثال تاني للتدريب من نفس الدرس:\nالسؤال: ${second.q}\nالإجابة الصحيحة: ${second.options[second.answer] ?? ""}\nالشرح: ${cleanWhy(second.why)}`);
      }
      parts.push("\nده شرح المساعد المحلي من بنوك المنصة نفسها — لو سؤالك عن نقطة مختلفة، حدّد المادة واكتب كلمات من الدرس نفسه.");
    } else {
      parts.push(`I found a very close question in your grade's banks${best.topic ? ` (lesson: ${best.topic})` : ""}:`);
      parts.push(`Question: ${best.q}`);
      parts.push(`The correct answer: ${correct}`);
      parts.push(`Explanation: ${cleanWhy(best.why)}`);
      const second = hits[1];
      if (second) {
        parts.push(`\nAnother practice example from the same lesson:\nQuestion: ${second.q}\nThe correct answer: ${second.options[second.answer] ?? ""}\nExplanation: ${cleanWhy(second.why)}`);
      }
      parts.push("\nThis is the local assistant answering from the platform's own banks — if your question is about something else, pick the subject and use words from the lesson itself.");
    }
    return { answer: parts.join("\n"), source: "local" };
  }

  // 5) Nothing matched — say so honestly and coach a better question.
  const topicHint = topics[0]
    ? ar
      ? `\nأقرب درس لسؤالك في بنوك صفّك: «${topics[0].name}» — جرّب تسأل عنه بكلمات منه.`
      : `\nThe closest lesson to your question in your grade's banks is "${topics[0].name}" — try asking with words from it.`
    : "";
  const answer = ar
    ? `أنا المساعد المحلي: بشتغل من غير إنترنت وبجاوب من بنوك أسئلة صفّك وحقائق المنهج المحفوظة في المنصة. سؤالك ده ملقيتلوش مقابل واضح في بنوك صفّك${subjectLabel ? ` لمادة ${subjectLabel}` : ""}.${topicHint}\nجرّب: اختار المادة من فوق، واكتب كلمات من عنوان الدرس أو من سؤال شفته في الكتاب. ولو عندك مفتاح Gemini تقدر تضيفه من إعدادات المساعد عشان أسئلة أعمق.`
    : `I'm the local assistant: I work offline and answer from your grade's question banks and the curriculum facts stored on the platform. I couldn't find a clear match for this question in your grade's banks${subjectLabel ? ` for ${subjectLabel}` : ""}.${topicHint}\nTry: pick the subject above and use words from the lesson title or from a question in your book. If you have a Gemini key, you can add it in the assistant settings for deeper questions.`;
  return { answer, source: "local" };
}

// ---------- Gemini (the student's own key, browser → Google only) ----------

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

function geminiSystem(lang: Lang): string {
  return lang === "ar"
    ? "أنت «مساعد امتحانك الذكي»، معلّم صبور لطلاب مصر من الابتدائي للثانوي. اشرح ببساطة بالعربية الفصحى السهلة، بخطوات قصيرة وبمثال واحد على الأقل، ولا تتجاوز ٢٢٠ كلمة. التزم تمامًا بـ«حقائق المنهج المؤكدة» و«محتوى بنك المنصة» المرفقين إن وُجدا، ولا تخالفهما أبدًا. أجب عن السؤال التعليمي فقط."
    : "You are the Emtehanak smart study assistant, a patient tutor for Egyptian school students (primary to secondary). Explain simply and clearly in easy English, in short steps with at least one example, under 220 words. Stay strictly faithful to any attached verified curriculum facts and platform bank content; never contradict them. Answer only the study question.";
}

function groundingText(args: AskArgs, hits: BankHit[]): string {
  const ar = args.lang === "ar";
  const parts: string[] = [];
  const facts = matchedFacts(args.question, subjectLabelOf(args), args.grade);
  for (const f of facts) {
    parts.push(ar ? `حقيقة منهجية مؤكدة: ${f.factAr}` : `Verified curriculum fact: ${f.factEn}`);
  }
  if (args.referenceAnswer) {
    parts.push(ar ? `الإجابة الصحيحة في بنك المنصة: ${args.referenceAnswer}` : `The platform bank's correct answer: ${args.referenceAnswer}`);
  }
  if (args.referenceWhy) {
    parts.push(ar ? `الشرح المرجعي من بنك المنصة: ${args.referenceWhy}` : `Reference explanation from the platform bank: ${args.referenceWhy}`);
  }
  for (const h of hits.slice(0, 3)) {
    parts.push(
      ar
        ? `سؤال مشابه من بنك المنصة: ${h.q} — الإجابة الصحيحة: ${h.options[h.answer] ?? ""} — الشرح: ${cleanWhy(h.why)}`
        : `Similar platform-bank question: ${h.q} — correct answer: ${h.options[h.answer] ?? ""} — explanation: ${cleanWhy(h.why)}`,
    );
  }
  return parts.join("\n");
}

async function callGemini(opts: {
  settings: AiSettings;
  lang: Lang;
  userText: string;
  systemText: string;
  image?: { mimeType: string; dataBase64: string };
  timeoutMs?: number;
}): Promise<string> {
  const key = opts.settings.geminiKey.trim();
  if (!key) throw new Error("gemini_no_key");
  const model = opts.settings.geminiModel || DEFAULT_SETTINGS.geminiModel;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 45_000);
  try {
    const parts: unknown[] = [{ text: opts.userText }];
    if (opts.image) {
      parts.push({ inlineData: { mimeType: opts.image.mimeType, data: opts.image.dataBase64 } });
    }
    const res = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        // The key travels ONLY in this header, only to Google's API —
        // never in a URL, never to the platform.
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.systemText }] },
        contents: [{ role: "user", parts }],
        generationConfig: { maxOutputTokens: 900, temperature: 0.4 },
      }),
    });
    if (!res.ok) throw new Error(`gemini_http_${res.status}`);
    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (body.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) throw new Error("gemini_empty");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function answerWithGemini(args: AskArgs, settings: AiSettings): Promise<AiAnswer> {
  const { hits } = await searchBanksFor(args);
  const grounding = groundingText(args, hits);
  const subjectLabel = subjectLabelOf(args);
  const userText = [
    subjectLabel ? (args.lang === "ar" ? `المادة: ${subjectLabel}` : `Subject: ${subjectLabel}`) : "",
    grounding,
    args.lang === "ar" ? `سؤال الطالب: ${args.question}` : `Student question: ${args.question}`,
  ].filter(Boolean).join("\n");
  const answer = await callGemini({ settings, lang: args.lang, userText, systemText: geminiSystem(args.lang) });
  return { answer, source: "gemini" };
}

/** One tiny call to check a key the student pasted (used by the settings panel). */
export async function testGeminiKey(settings: AiSettings): Promise<{ ok: boolean; error: string | null }> {
  try {
    const text = await callGemini({
      settings,
      lang: "en",
      userText: "Reply with exactly: OK",
      systemText: "You are a connectivity test. Reply with exactly: OK",
      timeoutMs: 20_000,
    });
    return { ok: text.length > 0, error: null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "gemini_failed" };
  }
}

// ---------- the orchestrator (what the chat surfaces call) ----------

/**
 * Asks the assistant through the student's chosen source, with the
 * automatic fallbacks the settings promise:
 *  • hosted edition, auto/server → platform server, then local;
 *  • Pages edition, auto → Gemini when a key exists, else local;
 *  • gemini → Gemini, then local on any failure;
 *  • local → the local engine only.
 */
export async function askAssistantSmart(args: AskArgs): Promise<AiAnswer> {
  const settings = loadAiSettings();
  const staticEd = isStaticEdition();
  const pref = settings.source;

  const tryServer = async (): Promise<AiAnswer> => {
    const res = await api.askAssistant({
      token: args.token,
      lang: args.lang,
      question: args.question,
      subject: subjectLabelOf(args) || undefined,
      referenceWhy: args.referenceWhy,
      referenceAnswer: args.referenceAnswer,
    });
    return { answer: res.answer, answerId: res.answerId, source: "server" };
  };
  const tryGemini = async (): Promise<AiAnswer> => answerWithGemini(args, settings);
  const tryLocal = async (): Promise<AiAnswer> => answerLocally(args);

  if (pref === "local") return tryLocal();
  if (pref === "gemini") {
    try {
      return await tryGemini();
    } catch {
      return tryLocal();
    }
  }
  if (pref === "server") {
    if (staticEd) return tryLocal();
    try {
      return await tryServer();
    } catch {
      return tryLocal();
    }
  }
  // auto
  if (!staticEd) {
    try {
      return await tryServer();
    } catch {
      return tryLocal();
    }
  }
  if (settings.geminiKey) {
    try {
      return await tryGemini();
    } catch {
      return tryLocal();
    }
  }
  return tryLocal();
}

export interface PhotoAskArgs {
  token: string;
  lang: Lang;
  subjectId: string;
  note?: string;
  imageMime: "image/jpeg" | "image/png";
  imageData: string;
}

/**
 * Photograph-a-question through the chosen source. The platform server
 * (hosted edition) reads photos itself; in the Pages edition only
 * Gemini (with the student's own key) can read a photo — the local
 * engine is text-only, and this throws `photo_needs_gemini` so the UI
 * can say exactly that instead of pretending.
 */
export async function askAssistantPhotoSmart(args: PhotoAskArgs): Promise<AiAnswer> {
  const settings = loadAiSettings();
  const staticEd = isStaticEdition();
  const pref = settings.source;
  const ar = args.lang === "ar";

  const tryGeminiPhoto = async (): Promise<AiAnswer> => {
    const subjectLabel = args.subjectId ? subjectName(args.subjectId, args.lang) : "";
    const userText = [
      subjectLabel ? (ar ? `المادة: ${subjectLabel}` : `Subject: ${subjectLabel}`) : "",
      args.note ? (ar ? `ملحوظة الطالب: ${args.note}` : `Student note: ${args.note}`) : "",
      ar
        ? "الصورة فيها سؤال من كتاب الطالب. أولاً اكتب نص السؤال المقروء وحده بين علامتي تنصيص في أول سطر بصيغة: السؤال: «...» ثم اشرحه خطوة بخطوة ببساطة وبمثال، ولو فيه اختيارات حدّد الصحيحة وقول ليه. لو الصورة مش واضحة قول كده بلطف واطلب صورة أوضح."
        : "The photo shows a question from the student's book. First write the recognized question text alone on the first line as: Question: \"...\" then explain it step by step, simply, with an example; if it has choices, name the correct one and say why. If the photo is unclear, say so gently and ask for a clearer photo.",
    ].filter(Boolean).join("\n");
    const raw = await callGemini({
      settings,
      lang: args.lang,
      userText,
      systemText: geminiSystem(args.lang),
      image: { mimeType: args.imageMime, dataBase64: args.imageData },
      timeoutMs: 60_000,
    });
    // Split the recognized question out of the first line, mirroring
    // the server action's { questionText, answer } shape.
    const firstLine = raw.split("\n")[0] ?? "";
    const m = /(?:السؤال|Question)\s*[:：]\s*[«"](.+)[»"]/.exec(firstLine);
    if (m) {
      return {
        answer: raw.slice(firstLine.length).trim() || raw,
        questionText: m[1]!.trim(),
        source: "gemini",
      };
    }
    return { answer: raw, source: "gemini" };
  };

  const tryServerPhoto = async (): Promise<AiAnswer> => {
    const res = await api.askAssistantPhoto({
      token: args.token,
      lang: args.lang,
      subject: args.subjectId ? subjectName(args.subjectId, args.lang) : undefined,
      note: args.note,
      imageMime: args.imageMime,
      imageData: args.imageData,
    });
    return { answer: res.answer, answerId: res.answerId, questionText: res.questionText, source: "server" };
  };

  if (pref === "local") throw new Error("photo_needs_gemini");
  if (pref === "gemini") {
    try {
      return await tryGeminiPhoto();
    } catch (e) {
      if (!staticEd) return tryServerPhoto();
      throw e;
    }
  }
  if (staticEd) {
    if (settings.geminiKey) {
      try {
        return await tryGeminiPhoto();
      } catch {
        throw new Error("photo_needs_gemini");
      }
    }
    throw new Error("photo_needs_gemini");
  }
  // Hosted edition, auto/server: the platform server reads the photo.
  try {
    return await tryServerPhoto();
  } catch (e) {
    if (settings.geminiKey) {
      try {
        return await tryGeminiPhoto();
      } catch {
        /* fall through to the server's error */
      }
    }
    throw e;
  }
}
