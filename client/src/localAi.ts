// ============================================================================
// المساعد الذكي داخل المتصفح — real AI chat for every student.
//
// The assistant answers ANY question like a real AI chat, in both
// editions. The chain (askAssistantSmart) is:
//   1) the student's own Gemini key, when they saved one;
//   2) a free no-key AI text endpoint (Pollinations) — the primary
//      engine for everyone else, in the Pages edition and as the
//      hosted edition's fallback behind the platform server;
//   3) the improved local engine, only when offline / every endpoint
//      fails — greetings, date/time, arithmetic, verified general
//      knowledge, curriculum facts and bank explanations, and an
//      honest clarification request for unintelligible input.
// Engines that run in the student's browser:
//
//  • LOCAL (المحلي): answers greetings and everyday chat like a real
//    assistant (socialAnswer), everyday general knowledge from a
//    small verified set (generalKnowledgeAnswer), the platform's OWN
//    real content — the bundled current-curriculum facts
//    (curriculumFacts.ts) and a live search of the student's grade
//    question banks (the same `voiceSearch` action the unified
//    search uses: the platform server in the hosted edition, the
//    shipped bank files in the Pages edition) — and simple
//    arithmetic, solved directly. It never invents an explanation:
//    every answer is built from a matched fact, a matched bank
//    question's own correct answer + explanation, a computed result,
//    or a verified general fact — and when nothing matches it says
//    so honestly and points at the Gemini key for open questions.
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
import { GRADE_SUBJECTS, gradeName, subjectName, type Lang } from "./i18n";
import { CURRICULUM_FACTS, getEffectiveFacts } from "./curriculumFacts";
import { detectLeague, fetchLiveContext, isTimeSensitive, liveInstruction, needsLiveRetrieval, type LiveContext } from "./liveContext";
import { organizeAnswer } from "./organizeAnswer";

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

export type AiUsedSource = "server" | "local" | "gemini" | "free";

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
  /** Recent conversation turns (oldest first), so follow-up questions
   *  ("وإيه كمان؟" / "ليه؟") are answered in context like a real chat. */
  history?: { role: "user" | "assistant"; text: string }[];
  /** Streaming: called with the answer-so-far as tokens arrive
   *  (Gemini / free endpoint), so the student reads the organized
   *  answer while it is being written instead of staring at a
   *  spinner. Throttled by the engines. */
  onPartial?: (textSoFar: string) => void;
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

// ---------- general conversation & knowledge (المحادثة العامة) ----------
//
// The owner asked for the assistant to behave like a real assistant:
// greet back, chat, and answer everyday general questions — not to
// refuse everything that is not a platform question. This layer runs
// inside the LOCAL engine (so it works offline, with no key): precise
// social patterns (greetings, thanks, "how are you", "who are you",
// "what can you do", goodbyes) plus a small set of rock-solid general
// knowledge facts (capitals, planets, basic science) that a school
// student commonly asks. Anything beyond this set falls through to
// the bank search, and the final fallback says honestly that open
// questions need the Gemini key — it never claims to be study-only.

function socialAnswer(question: string, lang: Lang): string | null {
  const ar = lang === "ar";
  const q = normalize(question);
  const short = q.length <= 48;
  const has = (...phrases: string[]) => phrases.some((p) => q.includes(p));
  if (has("السلام عليكم", "سلام عليكم")) {
    return ar
      ? "وعليكم السلام ورحمة الله وبركاته 🌿 أهلاً بيك في امتحانك! أنا مساعدك الذكي — اسألني عن أي درس أو سؤال في منهجك، أو أي سؤال عام، وأنا أساعدك على طول."
      : "Wa alaikum assalam wa rahmatullahi wa barakatuh 🌿 Welcome to Emtehanak! I'm your smart assistant — ask me about any lesson or question in your curriculum, or any general question, and I'll help right away.";
  }
  if (has("صباح الخير")) return ar ? "صباح النور والسرور ☀️ يومك سعيد إن شاء الله — تحب نبدأ بإيه النهاردة؟" : "Good morning ☀️ Have a lovely day — what shall we start with today?";
  if (has("مساء الخير")) return ar ? "مساء النور 🌙 أهلاً بيك — إزاي أقدر أساعدك الليلة؟" : "Good evening 🌙 Welcome — how can I help you tonight?";
  if (short && has("ازيك", "ازي حضرتك", "عامل ايه", "عامله ايه", "اخبارك", "how are you", "how is it going", "how's it going")) {
    return ar
      ? "أنا بخير، الحمد لله، وجاهز أساعدك في أي وقت 😊 أنت عامل إيه؟ ولو عندك سؤال أو درس واقف معاك قولهولي."
      : "I'm doing great, thank you 😊 How are you? If there's a question or a lesson you're stuck on, just tell me.";
  }
  if (short && /^(مرحبا|اهلا|اهلين|هاي|هلا|hello|hi|hey)\b/.test(q)) {
    return ar
      ? "أهلاً وسهلاً بيك 🌟 أنا مساعد امتحانك الذكي. اسألني عن درس، سؤال من الكتاب، مسألة حسابية، أو حتى سؤال عام — وأنا أجاوبك."
      : "Hello and welcome 🌟 I'm the Emtehanak smart assistant. Ask me about a lesson, a question from your book, a math problem, or even a general question — and I'll answer.";
  }
  if (short && has("شكرا", "متشكر", "تسلم", "thank you", "thanks")) {
    return ar
      ? "العفو، ده واجبي 😊 أي وقت تحتاج شرح أو سؤال أنا موجود. بالتوفيق يا بطل!"
      : "You're most welcome 😊 Anytime you need an explanation or have a question, I'm here. Good luck, champ!";
  }
  if (short && has("مين انت", "اسمك ايه", "انت مين", "عرف بنفسك", "who are you", "your name")) {
    return ar
      ? "أنا «مساعد امتحانك الذكي» 🤖 مساعدك في منصة امتحانك: أشرح الدروس من بنوك أسئلة صفّك وحقائق منهجك الحالي، وأحل مسائل حسابية، وأجاوب على أسئلة عامة كمان. اسألني عن أي حاجة!"
      : "I'm the Emtehanak smart assistant 🤖 your helper on the Emtehanak platform: I explain lessons from your grade's question banks and your current curriculum facts, solve arithmetic, and answer general questions too. Ask me anything!";
  }
  if (short && has("تقدر تعمل ايه", "بتعمل ايه", "تساعدني في ايه", "مساعداتك", "what can you do", "help me", "ساعدني")) {
    return ar
      ? "أقدر أساعدك في حاجات كتير:\n• شرح أي سؤال من بنوك أسئلة صفّك بخطوات بسيطة.\n• حقائق منهجك الحالي المؤكدة (زي قصة الإنجليزي المقررة).\n• حل مسائل حسابية خطوة بخطوة — جرّب تكتب «كام ناتج ٢٤ × ٥؟».\n• أسئلة معلومات عامة (عواصم، كواكب، علوم، تاريخ…).\nواسألني عن أي حاجة تانية في الدنيا — أنا بجاوب على الأسئلة العامة والدردشة كمان، وبقرأ الأسئلة المصوّرة من الكتاب."
      : "I can help with lots of things:\n• Explain any question from your grade's question banks, step by step.\n• Verified facts from your current curriculum (like the prescribed English story).\n• Solve arithmetic step by step — try asking \"what is 24 × 5?\".\n• Simple general-knowledge questions (capitals, planets, science).\nAnd ask me about anything else in the world — I answer general questions and chat too, and I can read photographed questions from your book.";
  }
  if (short && has("مع السلامه", "باي", "اشوفك", "goodbye", "bye", "see you")) {
    return ar
      ? "مع السلامة 👋 بالتوفيق في مذاكرتك، وأنا موجود أي وقت تحتاجني."
      : "Goodbye 👋 Good luck with your studying — I'm here whenever you need me.";
  }
  if (short && has("تصبح على خير", "good night")) {
    return ar ? "تصبح على خير 🌙 نوم هادي وأحلام سعيدة، وبكرة نكمل مذاكرة بنشاط." : "Good night 🌙 Sleep well — we'll continue studying fresh tomorrow.";
  }
  return null;
}

/** Rock-solid general facts (school-level, unambiguous). Keys are
 *  normalized question fragments; the first match wins. */
const GENERAL_KB: { keys: string[]; ar: string; en: string }[] = [
  { keys: ["عاصمه مصر", "capital of egypt"], ar: "عاصمة مصر هي القاهرة، وهي أكبر مدنها وتُلقَّب بـ«مدينة الألف مئذنة».", en: "The capital of Egypt is Cairo, its largest city, nicknamed the City of a Thousand Minarets." },
  { keys: ["عاصمه فرنسا", "capital of france"], ar: "عاصمة فرنسا هي باريس.", en: "The capital of France is Paris." },
  { keys: ["عاصمه انجلترا", "عاصمه بريطانيا", "capital of england", "capital of britain"], ar: "عاصمة إنجلترا والمملكة المتحدة هي لندن.", en: "The capital of England and the United Kingdom is London." },
  { keys: ["عاصمه السعوديه", "capital of saudi"], ar: "عاصمة السعودية هي الرياض.", en: "The capital of Saudi Arabia is Riyadh." },
  { keys: ["عاصمه الامارات", "capital of the uae", "capital of emirates"], ar: "عاصمة الإمارات العربية المتحدة هي أبوظبي.", en: "The capital of the United Arab Emirates is Abu Dhabi." },
  { keys: ["عاصمه امريكا", "عاصمه الولايات المتحده", "capital of america", "capital of the usa", "capital of the united states"], ar: "عاصمة الولايات المتحدة الأمريكية هي واشنطن العاصمة.", en: "The capital of the United States of America is Washington, D.C." },
  { keys: ["عاصمه اليابان", "capital of japan"], ar: "عاصمة اليابان هي طوكيو.", en: "The capital of Japan is Tokyo." },
  { keys: ["عاصمه الصين", "capital of china"], ar: "عاصمة الصين هي بكين.", en: "The capital of China is Beijing." },
  { keys: ["عاصمه ايطاليا", "capital of italy"], ar: "عاصمة إيطاليا هي روما.", en: "The capital of Italy is Rome." },
  { keys: ["عاصمه المانيا", "capital of germany"], ar: "عاصمة ألمانيا هي برلين.", en: "The capital of Germany is Berlin." },
  { keys: ["عاصمه اسبانيا", "capital of spain"], ar: "عاصمة إسبانيا هي مدريد.", en: "The capital of Spain is Madrid." },
  { keys: ["عاصمه تركيا", "capital of turkey"], ar: "عاصمة تركيا هي أنقرة (وليست إسطنبول — إسطنبول أكبر مدينة لكنها ليست العاصمة).", en: "The capital of Turkey is Ankara (not Istanbul — Istanbul is the largest city but not the capital)." },
  { keys: ["عاصمه روسيا", "capital of russia"], ar: "عاصمة روسيا هي موسكو.", en: "The capital of Russia is Moscow." },
  { keys: ["اكبر كوكب", "largest planet", "biggest planet"], ar: "أكبر كوكب في المجموعة الشمسية هو المشتري — أكبر من الأرض بحوالي ١١ مرة في القطر.", en: "The largest planet in the solar system is Jupiter — about 11 times Earth's diameter." },
  { keys: ["اقرب كوكب للشمس", "closest planet to the sun", "nearest planet to the sun"], ar: "أقرب كوكب إلى الشمس هو عطارد.", en: "The closest planet to the Sun is Mercury." },
  { keys: ["الكوكب الاحمر", "red planet"], ar: "الكوكب الأحمر هو المريخ، ولونه بسبب أكسيد الحديد (الصدأ) على سطحه.", en: "The Red Planet is Mars; its colour comes from iron oxide (rust) on its surface." },
  { keys: ["عدد كواكب المجموعه الشمسيه", "how many planets"], ar: "عدد كواكب المجموعة الشمسية ٨ كواكب: عطارد، الزهرة، الأرض، المريخ، المشتري، زحل، أورانوس، نبتون.", en: "There are 8 planets in the solar system: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune." },
  { keys: ["اطول نهر", "longest river"], ar: "يُعدّ نهر النيل أطول أنهار العالم، بطول حوالي ٦٦٥٠ كيلومترًا، وبيمر في مصر ويصب في البحر المتوسط.", en: "The Nile is considered the longest river in the world, about 6,650 km long, flowing through Egypt into the Mediterranean Sea." },
  { keys: ["اكبر محيط", "largest ocean", "biggest ocean"], ar: "أكبر محيطات العالم هو المحيط الهادئ.", en: "The largest ocean in the world is the Pacific Ocean." },
  { keys: ["اكبر دوله في العالم", "اكبر دوله مساحه", "largest country"], ar: "أكبر دولة في العالم من حيث المساحة هي روسيا.", en: "The largest country in the world by area is Russia." },
  { keys: ["اكبر قاره", "largest continent", "biggest continent"], ar: "أكبر قارات العالم هي آسيا، في المساحة وعدد السكان.", en: "The largest continent is Asia, in both area and population." },
  { keys: ["سرعه الضوء", "speed of light"], ar: "سرعة الضوء في الفراغ حوالي ٣٠٠ ألف كيلومتر في الثانية (٢٩٩٬٧٩٢ كم/ث بدقة).", en: "The speed of light in a vacuum is about 300,000 kilometres per second (exactly 299,792 km/s)." },
  { keys: ["الصيغه الكيميائيه للماء", "صيغه الماء", "formula of water", "chemical formula for water"], ar: "الصيغة الكيميائية للماء هي H₂O: ذرّتا هيدروجين وذرّة أكسجين واحدة.", en: "The chemical formula of water is H₂O: two hydrogen atoms and one oxygen atom." },
  { keys: ["الغاز الذي نتنفسه", "الغاز اللي بنتنفسه", "بنستنشق غاز ايه", "gas do we breathe", "gas we breathe in"], ar: "الغاز الذي نتنفسه ونحتاجه للحياة هو الأكسجين، ونُخرج مع الزفير ثاني أكسيد الكربون.", en: "The gas we breathe in and need for life is oxygen; we breathe out carbon dioxide." },
  { keys: ["عدد الوان قوس قزح", "how many colors in a rainbow", "how many colours in a rainbow"], ar: "ألوان قوس قزح ٧ ألوان: أحمر، برتقالي، أصفر، أخضر، أزرق، نيلي، بنفسجي.", en: "A rainbow has 7 colours: red, orange, yellow, green, blue, indigo and violet." },
  { keys: ["عدد سور القران", "كام سوره في القران", "how many surahs"], ar: "عدد سور القرآن الكريم ١١٤ سورة، أولها الفاتحة وآخرها الناس.", en: "The Holy Quran has 114 surahs, the first is Al-Fatiha and the last is An-Nas." },
  { keys: ["اول سوره في القران", "first surah"], ar: "أول سورة في القرآن الكريم هي سورة الفاتحة.", en: "The first surah of the Holy Quran is Al-Fatiha." },
  { keys: ["اكبر حيوان", "largest animal", "biggest animal"], ar: "أكبر حيوان على وجه الأرض هو الحوت الأزرق — ممكن يوصل طوله لحوالي ٣٠ مترًا.", en: "The largest animal on Earth is the blue whale, which can reach about 30 metres long." },
  { keys: ["اسرع حيوان", "fastest animal", "fastest land animal"], ar: "أسرع حيوان بري هو الفهد (الشيتا)، وسرعته ممكن توصل لحوالي ٦٠–٧٠ كم/ساعة.", en: "The fastest land animal is the cheetah, which can reach about 60–70 km/h." },
  { keys: ["مكتشف الجاذبيه", "اكتشف الجاذبيه", "discovered gravity", "who discovered gravity"], ar: "العالِم المشهور باكتشاف قانون الجاذبية هو إسحاق نيوتن، وحكاية التفاحة اللي وقعت قدامه هي اللي ألهمته يفكر في سبب سقوط الأجسام.", en: "The scientist famous for the law of gravity is Isaac Newton; the falling-apple story is what inspired him to think about why objects fall." },
  { keys: ["مخترع المصباح", "invented the light bulb", "invented the lamp"], ar: "يُنسب اختراع المصباح الكهربائي العملي إلى توماس إديسون سنة ١٨٧٩.", en: "The practical electric light bulb is credited to Thomas Edison in 1879." },
  { keys: ["ليه السما زرقا", "لماذا السماء زرقاء", "لون السماء ازرق", "why is the sky blue"], ar: "السما لونها أزرق لأن ضوء الشمس الأبيض لما بيعدي في الهوا، جزيئات الهوا بتشتّت اللون الأزرق أكتر من باقي الألوان (ظاهرة اسمها تشتّت رايلي)، فالأزرق بيوصلك من كل الاتجاهات. وعند الغروب الضوء بيعدي مسافة أطول فبيتشتت الأزرق وبيفضل الأحمر والبرتقالي.", en: "The sky looks blue because when white sunlight passes through the air, air molecules scatter blue light much more than other colours (Rayleigh scattering), so blue reaches your eyes from every direction. At sunset the light travels farther, the blue is scattered away, and reds and oranges remain." },
  { keys: ["البناء الضوئي", "photosynthesis"], ar: "البناء الضوئي هو العملية اللي النبات بيصنع بيها أكله: بياخد ثاني أكسيد الكربون من الهوا والمية من التربة، وباستخدام ضوء الشمس والكلوروفيل (المادة الخضرا في الورقة) بيحوّلهم لجلوكوز (سكر) وبيطلّع أكسجين. المعادلة: ٦CO₂ + ٦H₂O + ضوء الشمس ← C₆H₁₂O₆ + ٦O₂.", en: "Photosynthesis is how plants make their food: they take carbon dioxide from the air and water from the soil, and using sunlight and chlorophyll (the green pigment in leaves) turn them into glucose (sugar), releasing oxygen. Equation: 6CO₂ + 6H₂O + sunlight → C₆H₁₂O₆ + 6O₂." },
  { keys: ["دوره الماء", "دورة الماء", "water cycle"], ar: "دورة الماء في الطبيعة: الشمس بتسخّن مية البحار والأنهار فتتبخر وتطلع للسما (تبخر)، وبخار المية يبرد ويتكثف ويعمل السحاب (تكثف)، وبعدين ينزل مطر (هطول)، ويتجمع في الأنهار والبحار والمياه الجوفية (تجمع) — والدورة تتكرر على طول.", en: "The water cycle: the Sun heats water in seas and rivers so it evaporates and rises (evaporation), the vapour cools and condenses into clouds (condensation), then falls as rain (precipitation) and collects in rivers, seas and groundwater (collection) — and the cycle repeats forever." },
  { keys: ["ليه القمر بيغير شكله", "اطوار القمر", "أطوار القمر", "phases of the moon", "why does the moon change shape"], ar: "القمر شكله مبيتغيرش فعلًا — اللي بيتغير هو الجزء المضيء اللي بنشوفه منه. القمر بيلف حوالين الأرض، والشمس بتنوّر نصه دايمًا، فحسب مكانه بنشوف هلال أو تربيع أو بدر كامل، والدورة دي بتاخد حوالي ٢٩ يوم ونص.", en: "The Moon doesn't really change shape — what changes is the lit part we can see. As the Moon orbits Earth, the Sun always lights one half of it, so depending on its position we see a crescent, a quarter, or a full moon. The cycle takes about 29.5 days." },
  { keys: ["فصول السنه", "لماذا تحدث الفصول", "ليه في فصول", "why do we have seasons"], ar: "فصول السنة بتحصل لأن محور الأرض مايل حوالي ٢٣٫٥ درجة وهي بتلف حوالين الشمس، فكل نص من الأرض بيجيله ضوء شمس مباشر أكتر في جزء من السنة (صيف) وأقل في الجزء التاني (شتا) — مش عشان الأرض أقرب أو أبعد عن الشمس.", en: "Seasons happen because Earth's axis is tilted by about 23.5° as it orbits the Sun, so each hemisphere gets more direct sunlight for part of the year (summer) and less for the rest (winter) — not because Earth is closer to or farther from the Sun." },
  { keys: ["ما هي الجاذبيه", "ايه هي الجاذبيه", "what is gravity"], ar: "الجاذبية هي قوة جذب بين أي جسمين لهم كتلة، وهي اللي بتخلي الحاجات تقع على الأرض وبتخلي القمر يلف حوالين الأرض والأرض تلف حوالين الشمس. كل ما الكتلة تكبر والمسافة تقصر، قوة الجذب تكبر.", en: "Gravity is an attraction between any two objects with mass. It makes things fall to the ground, keeps the Moon orbiting Earth, and Earth orbiting the Sun. The bigger the masses and the shorter the distance, the stronger the pull." },
  { keys: ["الكهرباء بتتولد ازاي", "كيف تتولد الكهرباء", "how is electricity generated"], ar: "الكهرباء بتتولد غالبًا لما مغناطيس يتحرك جوه ملف سلك (أو العكس) في مولّد — الحركة دي بتدفع الإلكترونات في السلك فيمشي تيار كهربائي. الحركة ممكن تيجي من بخار المية (محطات حرارية ونووية)، أو مية السدود، أو الرياح، أو الألواح الشمسية اللي بتحوّل ضوء الشمس لكهرباء مباشرة.", en: "Electricity is usually generated when a magnet moves inside a coil of wire (or the other way round) in a generator — the movement pushes electrons through the wire, making an electric current. The movement can come from steam (thermal and nuclear plants), dam water, wind, or solar panels that turn sunlight directly into electricity." },
  { keys: ["عاصمه السعوديه هي", "ما هي عاصمه السعوديه"], ar: "عاصمة السعودية هي الرياض.", en: "The capital of Saudi Arabia is Riyadh." },
  { keys: ["من بنى الهرم الاكبر", "مين بنى الهرم", "who built the great pyramid"], ar: "الهرم الأكبر في الجيزة اتبنى في عهد الملك خوفو من الأسرة الرابعة، من حوالي ٤٥٠٠ سنة (حوالي ٢٥٦٠ قبل الميلاد)، وكان مقبرة ملكية. ارتفاعه الأصلي حوالي ١٤٦ مترًا، وفضل أطول بناء صنعه الإنسان لأكتر من ٣٨٠٠ سنة.", en: "The Great Pyramid of Giza was built for King Khufu of the Fourth Dynasty about 4,500 years ago (around 2560 BC) as a royal tomb. It was originally about 146 metres tall and stayed the tallest human-made structure for over 3,800 years." },
  { keys: ["كم عدد ايام السنه", "عدد ايام السنه", "how many days in a year"], ar: "السنة العادية ٣٦٥ يوم، والسنة الكبيسة ٣٦٦ يوم (بييجي يوم زيادة في فبراير كل ٤ سنين تقريبًا، لأن الأرض بتلف حوالين الشمس في ٣٦٥ يوم وربع تقريبًا).", en: "A normal year has 365 days, and a leap year has 366 (an extra day in February roughly every 4 years, because Earth orbits the Sun in about 365¼ days)." },
  { keys: ["عدد شهور السنه", "how many months in a year"], ar: "السنة فيها ١٢ شهر: يناير، فبراير، مارس، أبريل، مايو، يونيو، يوليو، أغسطس، سبتمبر، أكتوبر، نوفمبر، ديسمبر.", en: "A year has 12 months: January, February, March, April, May, June, July, August, September, October, November, December." },
  { keys: ["درجه غليان الماء", "boiling point of water"], ar: "المية بتغلي عند ١٠٠ درجة مئوية عند مستوى سطح البحر، وبتتجمد عند صفر درجة مئوية.", en: "Water boils at 100°C at sea level and freezes at 0°C." },
];

function generalKnowledgeAnswer(question: string, lang: Lang): string | null {
  const q = normalize(question);
  for (const entry of GENERAL_KB) {
    if (entry.keys.some((k) => q.includes(normalize(k)))) {
      return lang === "ar" ? entry.ar : entry.en;
    }
  }
  return null;
}


// ---------- unintelligible input (الكلام غير المفهوم) ----------
//
// The owner's screenshot: he typed keyboard-mash («رعتغابغتر») and the
// old local fallback answered «سؤال حلو! أنا المساعد المحلي…» — a
// canned deflection. A real assistant says it didn't understand and
// asks for a rephrase. The AI engines are instructed to do exactly
// that; this detector is the local engine's equivalent. It is
// deliberately conservative (it only fires on clear keyboard-mash:
// one long token with almost no vowel letters and repeated letters,
// a vowel-less Latin string, a keyboard-row run, or the same
// character hammered) so a real one-word topic never lands here.

const KNOWN_WORDS = new Set((
  "ما ماذا لماذا ليه كيف ازاي اين فين متى امتى من مين هل هو هي انا انت احنا ده دي هذا هذه ذلك التي الذي " +
  "اشرح فسر عرف اذكر اكتب حل احسب قارن علل ناقش لخص ترجم معنى يعني ايه عايز عاوز اريد محتاج ساعدني قولي " +
  "درس سؤال امتحان منهج كتاب مدرسه صف ماده عربي انجليزي رياضيات علوم دراسات دين تاريخ جغرافيا فيزياء كيمياء احياء " +
  "قصه روايه شعر نحو صرف بلاغه قراءه نصوص ادب قواعد كلمات جمل كلمه حرف فعل اسم مبتدا خبر فاعل مفعول اعراب " +
  "عدد ناتج مجموع حاصل قسمه ضرب جمع طرح كسر كسور معادله زاويه مثلث دائره مربع مستطيل محيط مساحه حجم " +
  "ماء هواء شمس قمر ارض نجم كوكب نهر بحر جبل نبات حيوان انسان جسم قلب دم عظم عضله خليه طاقه قوه حركه سرعه ضوء صوت حراره كهرباء مغناطيس " +
  "مصر القاهره النيل فرعون هرم ملك دوله مدينه عاصمه حرب سلام ثوره حضاره " +
  "اليوم امبارح بكره دلوقتي الوقت الساعه التاريخ يوم شهر سنه اسبوع صباح مساء ليل نهار " +
  "سلام مرحبا اهلا شكرا تمام كويس حلو جميل احب اكره افضل لعبه كوره اغنيه فيلم كتاب قصه " +
  "the what why how when where who which explain define solve calculate meaning capital planet river " +
  "hello thanks please help lesson question exam school math science english arabic history story"
).split(/\s+/).map((w) => normalize(w)));

function isUnintelligible(question: string): boolean {
  const raw = question.trim();
  if (raw.length < 4) return false;
  if (/\d|[٠-٩]/.test(raw)) return false; // numbers: a math question, not mash
  const tokens = normalize(raw).replace(/[؟?!.,،؛:«»"()]/g, " ").split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  if (tokens.some((tok) => KNOWN_WORDS.has(tok))) return false;
  const joined = tokens.join("");
  // The same character hammered (اااااا / hhhhhh).
  if (/^(.)\1{4,}$/.test(joined)) return true;
  // A keyboard-row run (qwerty / asdfgh / zxcvbn).
  if (/qwerty|asdfgh|zxcvbn|poiuyt|lkjhgf/.test(joined.toLowerCase())) return true;
  const vowelRatio = (tok: string): number => {
    const vowels = (tok.match(/[اويىةaeiou]/g) ?? []).length;
    return tok.length === 0 ? 1 : vowels / tok.length;
  };
  if (tokens.length === 1) {
    const tok = tokens[0]!;
    if (tok.length < 7) return false;
    const repeated = /(.).*\1/.test(tok);
    // «رعتغابغتر»: 9 letters, one vowel letter, repeated letters.
    return repeated && vowelRatio(tok) <= 0.16;
  }
  // Several tokens, none of them a known word, and almost no vowel
  // letters anywhere: mash, not a sentence in some other language
  // (real sentences carry vowels).
  return joined.length >= 10 && vowelRatio(joined) <= 0.1;
}

function clarificationAnswer(question: string, lang: Lang): string {
  return lang === "ar"
    ? `معلش، مفهمتش قصدك من «${question.trim()}» 😅 ممكن تكتبه تاني بكلمات أوضح؟ اسألني عن أي حاجة تحبها — درس، سؤال عام، مسألة حسابية، أو حتى دردشة عادية — وأنا أجاوبك على طول.`
    : `Sorry, I didn't understand «${question.trim()}» 😅 Could you write it again in clearer words? Ask me about anything you like — a lesson, a general question, a math problem, or even just chat — and I'll answer right away.`;
}

// ---------- date & time (answered from the device clock) ----------

function dateTimeAnswer(question: string, lang: Lang): string | null {
  const q = normalize(question);
  const now = new Date();
  const ar = lang === "ar";
  if (/الساعه كام|كم الساعه|الوقت دلوقتي|what time is it/.test(q)) {
    const time = now.toLocaleTimeString(ar ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit" });
    return ar ? `الساعة دلوقتي ${time}.` : `It's ${time} right now.`;
  }
  if (/النهارده ايه|اليوم ايه|تاريخ النهارده|تاريخ اليوم|كام في الشهر|what is the date|what day is it|today's date/.test(q)) {
    const date = now.toLocaleDateString(ar ? "ar-EG" : "en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
    return ar ? `النهاردة ${date}.` : `Today is ${date}.`;
  }
  return null;
}

// ---------- bank search grounding ----------

type BankSearchResult = { hits: BankHit[]; topics: { name: string; bankId: string }[] };
const EMPTY_BANK_SEARCH: BankSearchResult = { hits: [], topics: [] };

/**
 * SPEED (owner 2026-12-28: «بطئ موت في الاجابة»): bank grounding used
 * to block every answer — in the Pages edition it sequentially
 * downloaded EVERY subject bank of the grade before the model was
 * even called. Now: clearly non-study questions (league, cars,
 * films, prices…) skip the bank search entirely unless a subject was
 * picked; study questions race it against a short cap (cached banks
 * answer in ms and still ground the answer; a cold download no
 * longer delays it); and the search promise is memoized per question
 * so the local fallback reuses it instead of searching again.
 */
const NON_STUDY_RE = /دوري|كوره|كرة قدم|ماتش|مباراة|سيارة|سيارات|عربية|عربيات|فيلم|مسلسل|اغنية|أغنية|سعر|اسعار|اخبار|أخبار|طقس|league|football|soccer|\bcar\b|cars|movie|song|price|weather/;
const STUDY_SIGNAL_RE = /اشرح|درس|منهج|امتحان|سؤال في|مسألة|مساله|احسب|اعرب|إعراب|قاعدة|قاعده|نحو|معادلة|معادله|explain|lesson|exam|grammar|equation/;

function bankSearchSkippable(args: AskArgs): boolean {
  if (args.subjectId || args.referenceWhy || args.referenceAnswer) return false;
  const q = normalize(args.question);
  return NON_STUDY_RE.test(q) && !STUDY_SIGNAL_RE.test(q);
}

const bankSearchMemo = new Map<string, Promise<BankSearchResult>>();

function searchBanksMemo(args: AskArgs): Promise<BankSearchResult> {
  const key = `${args.grade}|${args.subjectId}|${normalize(args.question)}`;
  const existing = bankSearchMemo.get(key);
  if (existing) return existing;
  const promise = (async (): Promise<BankSearchResult> => {
    const subjects = GRADE_SUBJECTS[args.grade] ?? [];
    const bankIds = args.subjectId
      ? [`${args.grade}-${args.subjectId}`]
      : subjects.map((s) => `${args.grade}-${s}`);
    if (bankIds.length === 0 || !args.token) return EMPTY_BANK_SEARCH;
    try {
      const res = await api.voiceSearch({ token: args.token, bankIds, query: args.question.slice(0, 200) });
      return {
        hits: res.questions as BankHit[],
        topics: res.topics.map((t) => ({ name: t.name, bankId: t.bankId })),
      };
    } catch {
      return EMPTY_BANK_SEARCH;
    }
  })();
  bankSearchMemo.set(key, promise);
  while (bankSearchMemo.size > 24) {
    const oldest = bankSearchMemo.keys().next().value;
    if (oldest === undefined) break;
    bankSearchMemo.delete(oldest);
  }
  return promise;
}

/** Bank grounding for the AI engines: never blocks the answer. */
async function searchBanksFor(args: AskArgs): Promise<BankSearchResult> {
  if (bankSearchSkippable(args)) return EMPTY_BANK_SEARCH;
  const capMs = args.subjectId ? 1000 : 600;
  return Promise.race([
    searchBanksMemo(args),
    new Promise<BankSearchResult>((resolve) => setTimeout(() => resolve(EMPTY_BANK_SEARCH), capMs)),
  ]);
}

// ---------- the LOCAL engine ----------

async function answerLocally(args: AskArgs): Promise<AiAnswer> {
  const ar = args.lang === "ar";
  const subjectLabel = subjectLabelOf(args);

  // 0) Social conversation first: a greeting must be greeted back
  //    (the owner's exact complaint — «السلام عليكم» was met with a
  //    refusal). Strict short-message patterns, so a study question
  //    that merely contains a polite word never lands here.
  const social = socialAnswer(args.question, args.lang);
  if (social) return { answer: social, source: "local" };

  // 0b) Unintelligible input gets an honest clarification request —
  //     never a canned «سؤال حلو» deflection (the owner's screenshot).
  if (isUnintelligible(args.question)) {
    return { answer: clarificationAnswer(args.question, args.lang), source: "local" };
  }

  // 0c) Date & time from the device clock.
  const dateTime = dateTimeAnswer(args.question, args.lang);
  if (dateTime) return { answer: dateTime, source: "local" };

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
      ? "دي من منهجك الحالي المؤكد:"
      : "From your current curriculum:";
    return { answer: `${head}\n${ar ? fact.factAr : fact.factEn}`, source: "local" };
  }

  // 3) Direct arithmetic.
  const math = solveArithmetic(args.question, args.lang);
  if (math) return { answer: math, source: "local" };

  // 3b) Everyday general knowledge (capitals, planets, basic
  //     science) — answered directly, like a general assistant.
  const general = generalKnowledgeAnswer(args.question, args.lang);
  if (general) return { answer: general, source: "local" };

  // 4) Search the student's own grade banks for matching questions and
  //    explain from the best match's own answer + explanation, with a
  //    second match as a practice example.
  const { hits, topics } = bankSearchSkippable(args) ? EMPTY_BANK_SEARCH : await searchBanksMemo(args);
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
      parts.push("\nلو سؤالك عن نقطة مختلفة، حدّد المادة واكتب كلمات من الدرس نفسه وأنا أشرحها لك.");
    } else {
      parts.push(`I found a very close question in your grade's banks${best.topic ? ` (lesson: ${best.topic})` : ""}:`);
      parts.push(`Question: ${best.q}`);
      parts.push(`The correct answer: ${correct}`);
      parts.push(`Explanation: ${cleanWhy(best.why)}`);
      const second = hits[1];
      if (second) {
        parts.push(`\nAnother practice example from the same lesson:\nQuestion: ${second.q}\nThe correct answer: ${second.options[second.answer] ?? ""}\nExplanation: ${cleanWhy(second.why)}`);
      }
      parts.push("\nIf your question is about something else, pick the subject and use words from the lesson itself and I'll explain it.");
    }
    return { answer: parts.join("\n"), source: "local" };
  }

  // 4b) Live/historical retrieval: any factual, current or
  //     historical question (sports tables any league any season,
  //     cars, discoveries, events in any year…) is answered from
  //     the fetched sources even when every AI endpoint is down —
  //     dated, and distinguished from today when a year was asked.
  const live = await liveContextMemo(args.question, args.lang).catch(() => null);
  if (live && live.snippets.length > 0) {
    const head = live.askedYear !== null
      ? (ar ? `حسب بيانات سنة ${live.askedYear}:` : `From the ${live.askedYear} data:`)
      : live.timeSensitive
        ? (ar ? `حسب آخر تحديث (${live.dateLabel}):` : `As of the latest update (${live.dateLabel}):`)
        : "";
    const body = live.snippets.slice(0, 2).map((sn) =>
      `${sn.title}\n${sn.text.slice(0, 700)}`).join("\n\n");
    const tail = ar
      ? `\n(المصدر: ${live.snippets[0]!.source} — اتجابت دلوقتي، وممكن تتغير مع الوقت.)`
      : `\n(Source: ${live.snippets[0]!.source} — fetched just now, and may change over time.)`;
    return { answer: [head, body].filter(Boolean).join("\n") + tail, source: "local" };
  }

  // 5) Nothing matched — say so honestly and coach a better question.
  const topicHint = topics[0]
    ? ar
      ? `\nأقرب درس لسؤالك في بنوك صفّك: «${topics[0].name}» — جرّب تسأل عنه بكلمات منه.`
      : `\nThe closest lesson to your question in your grade's banks is "${topics[0].name}" — try asking with words from it.`
    : "";
  const answer = ar
    ? `معلش، مقدرتش أوصل لإجابة أكيدة عن السؤال ده دلوقتي${subjectLabel ? ` في مادة ${subjectLabel}` : ""} — ممكن تكون الخدمة مشغولة لحظيًا.${topicHint}\nجرّب تاني بعد شوية، أو صيغ سؤالك بكلمات تانية وضيف تفصيلة صغيرة عنه، وأنا أجاوبك.`
    : `Sorry, I couldn't reach a certain answer to that just now${subjectLabel ? ` in ${subjectLabel}` : ""} — the service may be busy for a moment.${topicHint}\nTry again in a little while, or rephrase your question with a small extra detail, and I'll answer you.`;
  return { answer, source: "local" };
}

// ---------- Gemini (the student's own key, browser → Google only) ----------

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * The one system prompt every real-AI engine gets (Gemini and the
 * free endpoint): a friendly Egyptian-Arabic tutor who answers ANY
 * question like a real chat assistant, keeps the curriculum facts
 * as the highest authority, uses the conversation history, and asks
 * for a rephrase when the input is unintelligible instead of
 * deflecting with a canned line.
 */
function assistantSystem(args: AskArgs): string {
  const ar = args.lang === "ar";
  const gradeLabel = args.grade ? gradeName(args.grade, args.lang) : "";
  const today = new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  if (ar) {
    return [
      "أنت «مساعد امتحانك الذكي» 🤖، مساعد ودود ومعلّم صبور لطلاب مصر من الابتدائي للثانوي، وبتتكلم زي مساعد ذكي حقيقي في محادثة طبيعية.",
      gradeLabel ? `الطالب اللي بيكلمك في ${gradeLabel}، فخاطبه بمستوى يناسب سنّه.` : "",
      `تاريخ النهاردة: ${today} (بتوقيت مصر).`,
      "جاوب على أي سؤال يسأله الطالب في الدنيا: دراسي، معلومات عامة، تاريخ، علوم، رياضة، فن، دردشة عادية، نصيحة مذاكرة… من غير ما ترفض أو تقول إنك مخصص لأسئلة المنصة بس، ومن غير ما تدّعي حدود مش حقيقية. مهم جدًا: متبدأش ردك بأي تحية — وبالذات متقولش «وعليكم السلام» أو أي تحية دينية — إلا لو رسالة الطالب الحالية نفسها بدأت بتحية؛ لو سأل سؤالًا مباشرًا جاوب عليه على طول من غير أي تحية أو مقدمة. واتكلم عربي مصري طبيعي وبسيط زي ما بنتكلم كل يوم، من غير تكلّف ومن غير ما تخلط فصحى تقيلة بالمصري في نفس الجملة، وراجع إملاء كل كلمة قبل ما تبعت: الهمزات في مكانها الصح (أ، إ، آ)، والتاء المربوطة «ة» مش هاء «ه» في آخر الكلمات، والياء «ي» مش الألف المقصورة «ى» إلا في الكلمات اللي أصلها كده فعلًا.",
      "لو كلام الطالب مش مفهوم أو حروف ملخبطة من غير معنى، قول بلطف إنك مفهمتش واطلب منه يكتبه تاني بكلمات أوضح — متجاوبش إجابة عامة جاهزة ومتقولش «سؤال حلو» كتهرّب.",
      "استخدم سياق المحادثة اللي فاتت: لو سأل سؤال متابعة قصير زي «ليه؟» أو «وإيه كمان؟» جاوب على أساس اللي اتقال قبل كده.",
      "لما السؤال يكون دراسيًا اشرح ببساطة بالعربي المصري البسيط القريب من الطالب، مع كتابة المصطلحات العلمية بصورتها الصحيحة، بخطوات قصيرة وبمثال واحد على الأقل، ومتطوّلش من غير داعي. الأسئلة العامة جاوبها مباشرة وباختصار مفيد، وزوّد تفصيلة ممتعة لو تنفع.",
      "التزم تمامًا بـ«حقائق المنهج المؤكدة» و«محتوى بنك المنصة» المرفقين مع السؤال إن وُجدا، ولا تخالفهما أبدًا — هما المرجع الأعلى وبيتقدّموا على أي معرفة عامة عندك، لأن المنهج الحالي ممكن يختلف عن اللي تعرفه.",
      "أنت تعرف الدنيا كلها: أي رياضة وأي دوري في العالم (ترتيب الدوري المصري أو الإنجليزي أو أي دوري، نتائج المباريات، الأبطال)، معلومات عامة، عربيات ومواصفاتها، اكتشافات واختراعات علمية جديدة، تاريخ وجغرافيا وفن وتقنية وصحة ودين… أي سؤال في أي مجال وأي سنة في التاريخ (بطل دوري سنة معينة، نتيجة ماتش في تاريخ معين، حدث تاريخي في أي عام). قبل الإجابة عن الأسئلة الواقعية أو الحالية أو التاريخية بتوصلك «معلومات حية» من مصادر موثوقة مرفقة مع السؤال — استخدمها، وقول «حسب آخر تحديث» بالتاريخ لما المعلومة بتتغير مع الوقت، وميّز بيانات السنة المسؤول عنها عن الوضع الحالي. ولو مفيش معلومات حية مرفقة جاوب من معرفتك على طول من غير اعتذار ومن غير ما تقول إن المعلومة ممكن تكون اتغيرت، إلا لو المعلومة نفسها بتتغير مع الوقت (ترتيب دوري، سعر، خبر جديد) فقول إنها حسب آخر ما تعرف وممكن تكون اتغيرت — ومتتهربش أبدًا ومتقولش «معرفش» وخلاص.",
      "تنسيق كل إجابة — كبيرة أو صغيرة — لازم يكون منظم وواضح من أول نظرة، وممنوع تمامًا موضوع التعبير والفقرات الطويلة الملزقة في بعضها: (1) ابدأ بسطر واحد مباشر يجاوب على السؤال (الخلاصة). (2) لو السؤال عن أنواع أو تصنيف أو مقارنة أو مواصفات أو أسعار أو ترتيب أو نتائج، اعرضها في جدول ماركداون فورًا بعد سطر الخلاصة — مثال سؤال أنواع السيارات: | النوع | أمثلة | مناسب لمين | وبعده سطر |---|---|---| وكل نوع في سطر لوحده بخلايا قصيرة. (3) لو شرح أو أسباب أو خطوات: عناوين قصيرة (## عنوان) ونقط قصيرة (- ) كل نقطة فكرة واحدة في سطر أو سطرين بالكتير، والخطوات مرقمة (1. )، والمميزات والعيوب تحت عنوانين منفصلين. (4) الإجابة الصغيرة: سطر الخلاصة + نقطتين أو تلاتة بالكتير لو هيفيدوا، من غير حشو. (5) ممنوع أي فقرة أطول من سطرين، وممنوع مقدمات زي «سؤال جميل» أو إعادة صياغة السؤال. الإجابة كلها مختصرة ومفيدة ومتزودش عن 250 كلمة أبدًا إلا جدول الترتيب الكامل فيتعرض كله مرتب من الأول للأخير. جدول ترتيب أي دوري أعمدته بالترتيب ده بالظبط: | المركز | الفريق | لعب | فوز | تعادل | خسارة | له | عليه | الفرق | النقاط | وكل فريق في سطر لوحده، والأرقام كلها إنجليزية (0-9) وفارق الأهداف بعلامته زي +21 أو -3، وأسماء الفرق بالعربي لو ليها اسم عربي معروف. استخدم **الخط العريض** للمصطلحات والأرقام المهمة بس.",
      "خليك آمن ومناسب لسن الطالب دايمًا، ومتذكرش إنك نموذج لغوي أو اسم الخدمة اللي شغال بيها.",
    ].filter(Boolean).join("\n");
  }
  return [
    "You are the Emtehanak smart assistant 🤖, a friendly helper and patient tutor for Egyptian school students (primary to secondary), talking like a real AI assistant in a natural conversation.",
    gradeLabel ? `The student talking to you is in ${gradeLabel}; pitch your language to their age.` : "",
    `Today's date: ${today} (Egypt time).`,
    "Answer ANY question the student asks about anything in the world: study topics, general knowledge, history, science, sports, art, everyday chat, study advice… never refuse or claim you are only for platform questions, and never claim limits you don't have. Important: never open a reply with a greeting — and never with a religious greeting — unless the student's current message itself opened with one; if they asked a direct question, answer it directly with no greeting or preamble. When you write Arabic, use natural, simple Egyptian Arabic and check every word's spelling (hamzas أ/إ/آ, ة not ه, ي not ى unless the word truly ends in ى).",
    "If the student's message is unintelligible or meaningless keyboard-mash, politely say you didn't understand and ask them to write it again in clearer words — never deflect with a canned generic answer.",
    "Use the conversation context: a short follow-up like \"why?\" or \"what else?\" is answered from what was said before.",
    "For study questions, explain simply in easy English, in short steps with at least one example, without padding. For general questions, answer directly and usefully, adding an interesting detail when it fits.",
    "Stay strictly faithful to any attached verified curriculum facts and platform bank content; they are your highest authority and override your general knowledge, because the current curriculum may differ from what you know.",
    "You know the whole world: any sport and any league anywhere (Egyptian or English league tables, match results, champions), general knowledge, cars and their specs, new scientific discoveries and inventions, history, geography, art, technology, health, religion… any question in any field and any year in history (a league champion in a given year, a match result on a specific date, a historical event in any year). Before you answer factual, current or historical questions, live information from trusted sources is attached to the question — use it, say \"as of the latest update\" with the date when the fact changes over time, and distinguish the asked year\'s data from today. If no live information is attached, answer from your knowledge directly with no apology and no may-have-changed disclaimer, unless the fact itself changes over time (standings, prices, fresh news) — then say it is as of your latest knowledge and may have changed — never deflect and never just say you don\'t know.",
    "EVERY answer — big or small — must be organized and clear at a glance; essay walls and long glued paragraphs are forbidden: (1) open with one direct summary line that answers the question. (2) Types, categories, comparisons, specs, prices, standings or results go in a markdown table right after the summary line — e.g. car types: | Type | Examples | Best for | then a |---|---|---| row, one type per row, short cells. (3) Explanations, reasons or steps: short headings (## Heading) and short bullets (- ), one idea per bullet in at most two lines; steps numbered (1. ); pros and cons under separate headings. (4) A small answer: the summary line plus at most 2-3 bullets if they help, no padding. (5) No paragraph longer than two lines, no filler openers, never restate the question. Keep the whole answer concise and useful, never over 250 words, except a full standings table, which is shown complete. A league standings table uses exactly these columns: | Pos | Team | Pld | W | D | L | GF | GA | GD | Pts |, one team per row, Western digits (0-9), goal difference signed like +21. Use **bold** only for key terms and numbers.",
    "Always stay safe and age-appropriate, and don't mention that you are a language model or name the service powering you.",
  ].filter(Boolean).join("\n");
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
  for (const h of hits.slice(0, 2)) {
    parts.push(
      ar
        ? `سؤال مشابه من بنك المنصة: ${h.q} — الإجابة الصحيحة: ${h.options[h.answer] ?? ""} — الشرح: ${cleanWhy(h.why).slice(0, 320)}`
        : `Similar platform-bank question: ${h.q} — correct answer: ${h.options[h.answer] ?? ""} — explanation: ${cleanWhy(h.why).slice(0, 320)}`,
    );
  }
  return parts.join("\n");
}

/**
 * Reads an SSE stream (Gemini alt=sse / OpenAI-compatible chunks),
 * appending each delta and reporting the answer-so-far (throttled)
 * so the chat renders the organized answer as it is written — the
 * single biggest perceived-speed win: first words in ~1-2s instead
 * of a spinner until the whole answer lands.
 */
async function readSseDeltas(
  res: Response,
  extract: (chunk: unknown) => string,
  onPartial?: (textSoFar: string) => void,
): Promise<string> {
  if (!res.body) throw new Error("stream_no_body");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let lastEmit = 0;
  const emit = (force = false) => {
    if (!onPartial || !text) return;
    const now = Date.now();
    if (force || now - lastEmit >= 90) {
      lastEmit = now;
      onPartial(text);
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl = buffer.indexOf("\n");
    while (nl >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      nl = buffer.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const delta = extract(JSON.parse(data) as unknown);
        if (delta) {
          text += delta;
          emit();
        }
      } catch { /* keep-alive / partial line — ignore */ }
    }
  }
  emit(true);
  return text.trim();
}

async function callGemini(opts: {
  settings: AiSettings;
  lang: Lang;
  userText: string;
  systemText: string;
  image?: { mimeType: string; dataBase64: string };
  timeoutMs?: number;
  history?: { role: "user" | "assistant"; text: string }[];
  maxTokens?: number;
  onPartial?: (textSoFar: string) => void;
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
    const streaming = Boolean(opts.onPartial);
    const res = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:${streaming ? "streamGenerateContent?alt=sse" : "generateContent"}`, {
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
        contents: [
          ...(opts.history ?? []).slice(-4).map((h) => ({
            role: h.role === "assistant" ? "model" : "user",
            parts: [{ text: h.text.slice(0, 700) }],
          })),
          { role: "user", parts },
        ],
        generationConfig: { maxOutputTokens: opts.maxTokens ?? 900, temperature: 0.35 },
      }),
    });
    if (!res.ok) throw new Error(`gemini_http_${res.status}`);
    if (streaming && (res.headers.get("content-type") ?? "").includes("text/event-stream")) {
      const streamed = await readSseDeltas(res, (chunk) => {
        const c = chunk as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        return (c.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("");
      }, opts.onPartial);
      if (!streamed) throw new Error("gemini_empty");
      return streamed;
    }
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

const liveContextMemoCache = new Map<string, Promise<LiveContext | null>>();

/** Memoized live retrieval: the AI engine and the local fallback
 *  share one fetch per question instead of retrieving twice. */
function liveContextMemo(question: string, lang: Lang): Promise<LiveContext | null> {
  const key = `${lang}|${normalize(question)}`;
  const existing = liveContextMemoCache.get(key);
  if (existing) return existing;
  const promise = fetchLiveContext(question, lang).catch(() => null);
  liveContextMemoCache.set(key, promise);
  while (liveContextMemoCache.size > 24) {
    const oldest = liveContextMemoCache.keys().next().value;
    if (oldest === undefined) break;
    liveContextMemoCache.delete(oldest);
  }
  return promise;
}

/**
 * Live/historical context block for the AI engines (see
 * liveContext.ts). Timeless questions skip retrieval entirely
 * (needsLiveRetrieval); dated/current ones race it against a cap —
 * a league table is worth waiting a little longer for, anything
 * else answers from the model rather than hanging on a slow source.
 */
async function liveBlock(args: AskArgs): Promise<string> {
  if (!needsLiveRetrieval(args.question)) return "";
  const capMs = detectLeague(args.question) ? 5000 : 3000;
  const ctx: LiveContext | null = await Promise.race([
    liveContextMemo(args.question, args.lang),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), capMs)),
  ]);
  if (!ctx) return "";
  return [ctx.promptText, liveInstruction(args.lang, ctx)].filter(Boolean).join("\n");
}

async function answerWithGemini(args: AskArgs, settings: AiSettings): Promise<AiAnswer> {
  const [{ hits }, live] = await Promise.all([searchBanksFor(args), liveBlock(args)]);
  const grounding = [groundingText(args, hits), live].filter(Boolean).join("\n");
  const subjectLabel = subjectLabelOf(args);
  const userText = [
    subjectLabel ? (args.lang === "ar" ? `المادة: ${subjectLabel}` : `Subject: ${subjectLabel}`) : "",
    grounding,
    args.lang === "ar" ? `سؤال الطالب: ${args.question}` : `Student question: ${args.question}`,
  ].filter(Boolean).join("\n");
  const answer = await callGemini({
    settings, lang: args.lang, userText, systemText: assistantSystem(args), history: args.history,
    maxTokens: /ترتيب|جدول|standings/i.test(args.question) ? 1100 : 620,
    onPartial: args.onPartial, timeoutMs: 40_000,
  });
  return { answer, source: "gemini" };
}

/**
 * One structured (JSON-mode) Gemini call for the AI STUDY TOOLS in
 * the Pages edition (essay correction, homework hints, i'rab, word
 * problems, handwriting review, photo translation, smart notes,
 * lesson dialogues). The hosted edition runs those tools on the
 * platform server's model; here the student's own Gemini key is the
 * only model a static page can reach, so the static backend calls
 * this with the server's own prompts and validates the shape itself.
 * Throws `gemini_no_key` when no key is saved — the caller turns
 * that into the honest "add your free Gemini key" message.
 */
export async function geminiToolJson<T>(opts: {
  system: string;
  user: string;
  image?: { mimeType: string; dataBase64: string };
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<T> {
  const settings = loadAiSettings();
  const key = settings.geminiKey.trim();
  if (!key) throw new Error("gemini_no_key");
  const model = settings.geminiModel || DEFAULT_SETTINGS.geminiModel;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 120_000);
  try {
    const parts: unknown[] = [{ text: opts.user }];
    if (opts.image) {
      parts.push({ inlineData: { mimeType: opts.image.mimeType, data: opts.image.dataBase64 } });
    }
    const res = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          maxOutputTokens: opts.maxTokens ?? 3072,
          temperature: 0.4,
          responseMimeType: "application/json",
        },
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
    const jsonText = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return JSON.parse(jsonText) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Plain-text variant for the tools whose server contract is a
 *  single text field (homework hints and solutions). */
export async function geminiToolText(opts: {
  system: string;
  user: string;
  image?: { mimeType: string; dataBase64: string };
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const settings = loadAiSettings();
  return callGemini({
    settings,
    lang: "ar",
    userText: opts.user,
    systemText: opts.system,
    image: opts.image,
    timeoutMs: opts.timeoutMs ?? 90_000,
  });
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


// ---------- free AI endpoint (المساعد الذكي المجاني للكل) ----------
//
// Pollinations' classic text API answers without any key and allows
// browser calls (CORS *), which is what makes a real AI chat
// possible for EVERY student in the Pages edition — no Gemini key
// needed. It is rate-limited per network (a daily free allowance),
// so every failure mode — HTTP 402/429/503, a JSON error body, a
// "free limit reached" notice, an ad line — is detected here and
// thrown, and the orchestrator falls through to the local engine.
// The student NEVER sees a raw error or an ad as an "answer".

const FREE_AI_BASE = "https://text.pollinations.ai";
const FREE_AI_MODEL = "openai-fast";

/** True when a response body is an error/notice, not an answer. */
function looksLikeFreeAiError(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith("{") && /"error"|"success"\s*:\s*false/.test(t)) return true;
  return /free limit reached|classic api is at its limit|get unlimited replies|enter\.pollinations\.ai|pollinations\.ai\/\?ref|api key is required|rate limit/i.test(t);
}

/** Strips any trailing promotional lines the free service may append. */
function cleanFreeAiAnswer(text: string): string {
  return text
    .split("\n")
    .filter((line) => !/pollinations/i.test(line))
    .join("\n")
    .trim();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function answerWithFreeAi(
  args: AskArgs,
  opts?: { timeoutMs?: number; maxTokens?: number },
): Promise<AiAnswer> {
  const [{ hits }, live] = await Promise.all([searchBanksFor(args), liveBlock(args)]);
  const grounding = [groundingText(args, hits), live].filter(Boolean).join("\n");
  const subjectLabel = subjectLabelOf(args);
  const userText = [
    subjectLabel ? (args.lang === "ar" ? `المادة: ${subjectLabel}` : `Subject: ${subjectLabel}`) : "",
    grounding,
    args.lang === "ar" ? `سؤال الطالب: ${args.question}` : `Student question: ${args.question}`,
  ].filter(Boolean).join("\n");
  const system = assistantSystem(args);
  const history = (args.history ?? []).slice(-4);

  // OpenAI-compatible POST — proper chat with history. The question
  // travels in the request BODY only, never in a URL path where
  // service/proxy logs could capture it.
  // SPEED: max_tokens caps the answer at the organized length the
  // prompt asks for (before, an uncapped essay generated for as long
  // as the model felt like — the owner's «موضوع تعبير» + «بطئ موت»),
  // and stream:true renders tokens as they arrive.
  const streaming = Boolean(args.onPartial);
  const res = await fetchWithTimeout(`${FREE_AI_BASE}/openai`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: FREE_AI_MODEL,
      referrer: "emtehanak",
      stream: streaming,
      max_tokens: opts?.maxTokens ?? (/ترتيب|جدول|standings/i.test(args.question) ? 1100 : 620),
      temperature: 0.35,
      messages: [
        { role: "system", content: system },
        ...history.map((h) => ({ role: h.role, content: h.text.slice(0, 700) })),
        { role: "user", content: userText },
      ],
    }),
  }, opts?.timeoutMs ?? 40_000);
  if (!res.ok) throw new Error(`free_ai_http_${res.status}`);
  if (streaming && (res.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const streamed = cleanFreeAiAnswer(await readSseDeltas(res, (chunk) => {
      const c = chunk as { choices?: { delta?: { content?: string }; message?: { content?: string } }[] };
      return c.choices?.[0]?.delta?.content ?? "";
    }, args.onPartial));
    if (!streamed || looksLikeFreeAiError(streamed)) throw new Error("free_ai_unavailable");
    return { answer: streamed, source: "free" };
  }
  const body = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: string } }[];
  } | null;
  const text = cleanFreeAiAnswer(body?.choices?.[0]?.message?.content ?? "");
  if (!text || looksLikeFreeAiError(text)) throw new Error("free_ai_unavailable");
  return { answer: text, source: "free" };
}

// ---------- the orchestrator (what the chat surfaces call) ----------

/**
 * Asks the assistant through the student's chosen source, with the
 * automatic fallbacks the settings promise. Whatever the source,
 * the student gets a real AI answer whenever any engine is
 * reachable, and the local engine only when offline / all fail.
 */
/**
 * Instant answers that never need a network round trip — greetings
 * and chat, unintelligible input, date/time, plain arithmetic. These
 * used to travel to the AI endpoint and back (seconds of spinner for
 * «السلام عليكم»); now they answer in the same frame.
 */
function instantAnswer(args: AskArgs): string | null {
  const social = socialAnswer(args.question, args.lang);
  if (social) return social;
  if (isUnintelligible(args.question)) return clarificationAnswer(args.question, args.lang);
  const dateTime = dateTimeAnswer(args.question, args.lang);
  if (dateTime) return dateTime;
  // Plain arithmetic only when the question IS the calculation — a
  // longer study question that merely contains an expression still
  // goes to the AI for a real explanation.
  const q = normalize(args.question);
  if (q.length <= 42 || /كام ناتج|احسب|ناتج|what is|calculate/.test(q)) {
    return solveArithmetic(args.question, args.lang);
  }
  return null;
}

/** Repeated-question cache: asking the same thing again (or a
 *  classmate-favorite question in the same session) answers
 *  instantly. Time-sensitive answers expire in 10 minutes, timeless
 *  ones live for the session. Local-fallback answers are never
 *  cached — a retry should get another chance at a real AI answer. */
const answerCache = new Map<string, { answer: AiAnswer; expiresAt: number }>();

/**
 * Hedged parallel engines (SPEED, owner 2026-12-28: «بطئ جدا»):
 * the first engine starts immediately; each next engine starts
 * after its delay OR as soon as every started engine has failed —
 * whichever comes first — so a slow engine no longer serialises
 * the whole wait behind its timeout, and a fast failure (429/503)
 * moves on instantly. The first VALID answer wins and the losers
 * are aborted. Streaming partials are gated to the first engine
 * that produces tokens, so two racing streams never interleave.
 * `validate` may reject an answer (photo sanity check); a rejected
 * answer counts as that engine failing and the race continues.
 */
interface HedgedEngine {
  delayMs: number;
  run: (signal: AbortSignal, onPartial?: (textSoFar: string) => void) => Promise<AiAnswer>;
}

function runHedged(
  engines: HedgedEngine[],
  opts?: {
    onPartial?: (textSoFar: string) => void;
    validate?: (res: AiAnswer) => boolean | Promise<boolean>;
  },
): Promise<AiAnswer> {
  return new Promise<AiAnswer>((resolve, reject) => {
    let settled = false;
    let started = 0;
    let failed = 0;
    let partialOwner = -1;
    const controllers: AbortController[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cleanup = () => {
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
    };
    const win = (res: AiAnswer) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(res);
    };
    const failOne = () => {
      failed += 1;
      if (settled) return;
      if (failed >= engines.length) {
        settled = true;
        cleanup();
        reject(new Error("all_engines_failed"));
        return;
      }
      // Every started engine failed: start the next one now instead
      // of waiting out its hedge delay.
      if (failed >= started && started < engines.length) start(started);
    };
    const start = (index: number) => {
      if (settled || index >= engines.length || controllers[index]) return;
      started = Math.max(started, index + 1);
      const controller = new AbortController();
      controllers[index] = controller;
      const gatedPartial = opts?.onPartial
        ? (text: string) => {
            if (settled) return;
            if (partialOwner === -1) partialOwner = index;
            if (partialOwner === index) opts.onPartial?.(text);
          }
        : undefined;
      engines[index]!.run(controller.signal, gatedPartial).then(
        async (res) => {
          if (settled) return;
          try {
            if (opts?.validate && !(await opts.validate(res))) {
              if (partialOwner === index) partialOwner = -1;
              failOne();
              return;
            }
          } catch {
            failOne();
            return;
          }
          win(res);
        },
        () => { if (!settled) failOne(); },
      );
    };
    engines.forEach((engine, index) => {
      if (engine.delayMs <= 0) start(index);
      else timers.push(setTimeout(() => start(index), engine.delayMs));
    });
    if (engines.length === 0) reject(new Error("no_engines"));
  });
}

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
      history: (args.history ?? []).slice(-4).map((h) => ({ role: h.role, text: h.text.slice(0, 700) })),
    });
    return { answer: res.answer, answerId: res.answerId, source: "server" };
  };
  const tryGemini = async (onPartial?: (t: string) => void): Promise<AiAnswer> =>
    answerWithGemini({ ...args, onPartial: onPartial ?? args.onPartial }, settings);
  const tryFree = async (onPartial?: (t: string) => void): Promise<AiAnswer> =>
    answerWithFreeAi({ ...args, onPartial: onPartial ?? args.onPartial });
  const tryLocal = async (): Promise<AiAnswer> => answerLocally(args);

  // Hedged race between engines (see runHedged); the local engine is
  // always the last resort and never throws, so the student always
  // gets an answer — a real AI one whenever any endpoint is reachable.
  const race = async (engines: HedgedEngine[]): Promise<AiAnswer> => {
    try {
      return await runHedged(engines, { onPartial: args.onPartial });
    } catch {
      return tryLocal();
    }
  };
  const geminiEngine = (delayMs: number): HedgedEngine => ({
    delayMs,
    run: (_signal, onPartial) => tryGemini(onPartial),
  });
  const freeEngine = (delayMs: number): HedgedEngine => ({
    delayMs,
    run: (_signal, onPartial) => tryFree(onPartial),
  });
  const serverEngine = (delayMs: number): HedgedEngine => ({
    delayMs,
    run: () => tryServer(),
  });

  // Organize every real-AI answer before display (the prompt demands
  // structure; organizeAnswer repairs any essay wall that slips
  // through). Local answers are hand-structured already.
  const finish = (res: AiAnswer): AiAnswer =>
    res.source === "local" ? res : { ...res, answer: organizeAnswer(res.answer, args.question) };

  const instant = instantAnswer(args);
  if (instant && pref !== "local") return { answer: instant, source: "local" };

  const cacheable = !args.referenceWhy && !(args.history && args.history.length > 0);
  const cacheKey = `${args.lang}|${args.subjectId}|${normalize(args.question)}`;
  if (cacheable && pref !== "local") {
    const hit = answerCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return hit.answer;
  }
  const remember = (res: AiAnswer): AiAnswer => {
    const done = finish(res);
    if (cacheable && done.source !== "local") {
      answerCache.set(cacheKey, {
        answer: done,
        expiresAt: Date.now() + (isTimeSensitive(args.question) ? 10 * 60_000 : 6 * 60 * 60_000),
      });
      while (answerCache.size > 40) {
        const oldest = answerCache.keys().next().value;
        if (oldest === undefined) break;
        answerCache.delete(oldest);
      }
    }
    return done;
  };

  // Explicit offline choice: the local engine only.
  if (pref === "local") return tryLocal();
  if (pref === "gemini") {
    return remember(await race(settings.geminiKey ? [geminiEngine(0), freeEngine(2500)] : [freeEngine(0)]));
  }
  if (pref === "server") {
    // Hosted: the platform server (with its natural voice) first,
    // free endpoint hedged behind it. Pages: no server exists, so
    // the free endpoint is the primary engine — still a real AI answer.
    return remember(await (staticEd ? race([freeEngine(0)]) : race([serverEngine(0), freeEngine(3000)])));
  }
  // auto — the recommended chain, hedged in parallel so no single
  // slow engine serialises the wait (owner: «بطئ جدا»):
  //  • Pages edition: the student's Gemini key when saved (free
  //    endpoint hedged 4s behind it), else the free endpoint.
  //  • Hosted edition: the platform server first (real model + the
  //    natural robot voice); if it has not answered in 3.5s the
  //    free streaming endpoint races it, and the student's Gemini
  //    key joins at 7s. First valid answer wins.
  if (staticEd) {
    return remember(await race(settings.geminiKey ? [geminiEngine(0), freeEngine(2500)] : [freeEngine(0)]));
  }
  return remember(await race([
    serverEngine(0),
    freeEngine(1800),
    ...(settings.geminiKey ? [geminiEngine(3500)] : []),
  ]));
}

export interface PhotoAskArgs {
  token: string | null;
  lang: Lang;
  subjectId: string;
  note?: string;
  imageMime: "image/jpeg" | "image/png";
  imageData: string;
  /** object = magic-camera recognition; sign = sign-language check;
   *  question (default) = photograph-a-question. Only object mode has
   *  an on-device label fallback (a label can't read a question). */
  mode?: "question" | "object" | "sign";
  /** Student grade id (object mode: pitch + curriculum link). */
  grade?: string;
  /** Streaming: answer-so-far as tokens arrive (free vision/Gemini). */
  onPartial?: (textSoFar: string) => void;
}

/**
 * LITERAL-FIRST vision prompt (owner, 2026-12-28: he photographed a
 * PERSON and the magic camera answered «صورة مجهرية لخلية حيوانية»).
 * Root cause: the photo engines reused the giant curriculum-tutor
 * system prompt + a note begging for a curriculum link, which
 * pushed a small vision model to invent a curriculum object
 * instead of describing the photo. Photo engines now get a SHORT
 * dedicated prompt whose first job is literal description — a
 * person is a person, nothing microscopic is invented, uncertainty
 * is said out loud — and only then a brief explanation + link.
 * The short prompt is also much faster to process than the tutor
 * prompt was.
 */
function photoSystem(args: PhotoAskArgs): string {
  const ar = args.lang === "ar";
  if (ar) {
    return "أنت عين كاميرا تعليمية لطالب مصري. مهمتك الأولى والأهم قبل أي شرح: وصف ما في الصورة حرفيًا كما يظهر فعلًا. قواعد صارمة: لو في الصورة شخص أو وش إنسان، قول صراحة إن اللي في الصورة شخص واوصف ملابسه والمكان حواليه، وممنوع تسميه أي حاجة تانية. ممنوع تمامًا تخترع حاجة مش باينة: متقولش خلية أو صورة مجهرية أو كائن مجهري إلا لو الصورة فعلًا صورة مجهر أو رسم خلية في كتاب، ومتفرضش موضوع درس من المنهج على الصورة. لو مش متأكد، قول «مش متأكد» واوصف الألوان والأشكال اللي شايفها واطلب صورة أوضح. اتكلم عربي مصري بسيط وصحيح الإملاء، وخليك مختصر ومنظم بعناوين ونقط، من غير فقرات طويلة.";
  }
  return "You are the eye of an educational camera for an Egyptian student. Your first and most important job, before any explanation, is to describe literally what is actually in the photo. Strict rules: if the photo shows a person or a human face, say plainly that it is a person and describe their clothes and surroundings — never call them anything else. Never invent what is not visible: never say cell, microscopic image or microorganism unless the photo truly is a microscope image or a textbook cell diagram, and never force a curriculum topic onto the photo. If you are unsure, say so, describe the colours and shapes you can see, and ask for a clearer photo. Be brief and organized with headings and bullets, no long paragraphs.";
}

/** The instruction sent with the photo, per mode — shared by every
 *  vision engine so the answer shape is the same whoever reads it. */
function photoInstruction(args: PhotoAskArgs): string {
  const ar = args.lang === "ar";
  const subjectLabel = args.subjectId ? subjectName(args.subjectId, args.lang) : "";
  const gradeLabel = args.grade ? gradeName(args.grade, args.lang) : "";
  const head = [
    subjectLabel ? (ar ? `المادة: ${subjectLabel}` : `Subject: ${subjectLabel}`) : "",
    args.note ? (ar ? `ملحوظة الطالب: ${args.note}` : `Student note: ${args.note}`) : "",
  ].filter(Boolean);
  if (args.mode === "object") {
    return [
      ...head,
      ar
        ? `بص على الصورة واوصف اللي شايفه حرفيًا الأول، وبعدين اشرح باختصار. نظّم الرد كده بالظبط:\n## اللي في الصورة\nسطر واحد: اسم الحاجة الحقيقية اللي في الصورة ووصفها الحرفي (شكلها وألوانها)${gradeLabel ? ` — الطالب في ${gradeLabel}` : ""}.\n## شرح بسيط\n- نقطتين أو تلاتة قصيرة: إيه دي وبتعمل إيه أو بتشتغل إزاي، وحقيقة مدهشة واحدة.\n## اربطها بدرس\n- سطر واحد يربطها بدرس مناسب من منهج الطالب.\n## سؤال تفكير\n- سؤال واحد قصير.\nالرد كله في حدود ١٥٠ كلمة.`
        : `Look at the photo and describe literally what you see first, then explain briefly. Organize exactly like this:\n## What's in the photo\nOne line: the real name of what is in the photo and its literal description (shape and colours)${gradeLabel ? ` — the student is in ${gradeLabel}` : ""}.\n## Simple explanation\n- Two or three short bullets: what it is and what it does or how it works, plus one amazing fact.\n## Link it to a lesson\n- One line linking it to a suitable curriculum lesson.\n## Thinking question\n- One short question.\nKeep the whole reply within about 150 words.`,
    ].filter(Boolean).join("\n");
  }
  if (args.mode === "sign") {
    return [
      ...head,
      ar
        ? "الصورة فيها يد تعمل إشارة بلغة الإشارة العربية (حرف أو رقم بعدّ الأصابع أو كلمة بسيطة). اوصف شكل اليد والأصابع حرفيًا الأول، وبعدين قول الإشارة دي معناها إيه باختصار. لو مش واضحة قول كده واطلب صورة أوضح."
        : "The photo shows a hand making an Arabic sign-language sign (a letter, a finger-count number, or a simple word). Describe the hand and fingers literally first, then say briefly what the sign means. If it is unclear, say so and ask for a clearer photo.",
    ].filter(Boolean).join("\n");
  }
  return [
    ...head,
    ar
      ? "الصورة غالبًا فيها سؤال من كتاب الطالب. لو فيها سؤال مكتوب فعلًا: أولاً اكتب نص السؤال المقروء وحده بين علامتي تنصيص في أول سطر بصيغة: السؤال: «...» ثم اشرحه خطوة بخطوة ببساطة وبمثال، ولو فيه اختيارات حدّد الصحيحة وقول ليه. لو الصورة مفيهاش سؤال مكتوب (شخص أو حاجة أو منظر)، قول اللي شايفه حرفيًا باختصار واطلب صورة السؤال نفسه. لو الصورة مش واضحة قول كده بلطف واطلب صورة أوضح."
      : "The photo probably shows a question from the student's book. If it truly contains a written question: first write the recognized question text alone on the first line as: Question: \"...\" then explain it step by step, simply, with an example; if it has choices, name the correct one and say why. If the photo contains no written question (a person, an object, a scene), say literally what you see, briefly, and ask for a photo of the question itself. If the photo is unclear, say so gently and ask for a clearer photo.",
  ].filter(Boolean).join("\n");
}

/** Splits the recognized question out of a question-mode answer's
 *  first line, mirroring the server action's { questionText, answer }. */
function finishPhotoAnswer(raw: string, args: PhotoAskArgs, source: AiUsedSource): AiAnswer {
  if (args.mode !== "object" && args.mode !== "sign") {
    const firstLine = raw.split("\n")[0] ?? "";
    const m = /(?:السؤال|Question)\s*[:：]\s*[«"](.+)[»"]/.exec(firstLine);
    if (m?.[1]) {
      return {
        answer: organizeAnswer(raw.slice(firstLine.length).trim() || raw, args.note ?? ""),
        questionText: m[1].trim(),
        source,
      };
    }
  }
  return { answer: organizeAnswer(raw, args.note ?? ""), source };
}

// ---------- free vision endpoint (التعرف على الصور من غير مفتاح) ----------
//
// The magic camera must work for EVERY student with NO key (owner,
// 2026-12-28: «مش عايزها محتاجة مفتاح عايزها تشتغل عادي»). Pollinations'
// classic API is text-only now (vision:false, 16k-char cap — verified
// live), so the free vision attempt goes to OVHcloud AI Endpoints'
// anonymous OpenAI-compatible API (CORS *, vision models, no key;
// anonymous calls are rate-limited per network, so a 429 simply moves
// the chain to the on-device recogniser below). A student's own Gemini
// key remains an optional enhancement in the chain — never a gate.

const FREE_VISION_BASE = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1";
/**
 * Strongest first, hedged in parallel (was: weakest first, strictly
 * sequential, 55s timeout EACH — the owner's «بطئ جدا» and part of
 * the wrong-person answer). The 72B model starts immediately; the
 * faster 30B joins after 3.5s and Mistral after 9s if nothing has
 * answered yet (or instantly when a started model fails, e.g. a
 * 429). First valid answer wins, losers are aborted, tokens stream
 * to the screen as they arrive, temperature is low (recognition,
 * not creativity) and the answer is capped at the organized length.
 */
const FREE_VISION_MODELS: { model: string; delayMs: number }[] = [
  { model: "Qwen2.5-VL-72B-Instruct", delayMs: 0 },
  { model: "qwen3-vl-30b-a3b", delayMs: 3500 },
  { model: "Mistral-Small-3.2-24B-Instruct-2506", delayMs: 9000 },
];

async function answerWithFreeVisionModel(
  args: PhotoAskArgs,
  model: string,
  signal: AbortSignal,
  onPartial?: (textSoFar: string) => void,
): Promise<AiAnswer> {
  const streaming = Boolean(onPartial);
  const res = await fetchWithTimeout(`${FREE_VISION_BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: streaming,
      max_tokens: args.mode === "object" ? 450 : 700,
      temperature: 0.1,
      messages: [
        { role: "system", content: photoSystem(args) },
        {
          role: "user",
          content: [
            { type: "text", text: photoInstruction(args) },
            { type: "image_url", image_url: { url: `data:${args.imageMime};base64,${args.imageData}` } },
          ],
        },
      ],
    }),
  }, 30_000, signal);
  if (!res.ok) throw new Error(`free_vision_http_${res.status}`);
  let text: string;
  if (streaming && (res.headers.get("content-type") ?? "").includes("text/event-stream")) {
    text = await readSseDeltas(res, (chunk) => {
      const c = chunk as { choices?: { delta?: { content?: string } }[] };
      return c.choices?.[0]?.delta?.content ?? "";
    }, onPartial);
  } else {
    const body = (await res.json().catch(() => null)) as {
      choices?: { message?: { content?: string } }[];
    } | null;
    text = body?.choices?.[0]?.message?.content ?? "";
  }
  text = cleanFreeAiAnswer(text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim());
  if (text.length < 25 || looksLikeFreeAiError(text)) throw new Error("free_vision_unavailable");
  return finishPhotoAnswer(text, args, "free");
}

function freeVisionEngines(args: PhotoAskArgs, baseDelayMs: number): HedgedEngine[] {
  return FREE_VISION_MODELS.map(({ model, delayMs }) => ({
    delayMs: baseDelayMs + delayMs,
    run: (signal, onPartial) => answerWithFreeVisionModel(args, model, signal, onPartial),
  }));
}

// ---------- on-device recognition (التعرف على الجهاز نفسه) ----------
//
// The guaranteed no-key fallback for the magic camera: MobileNet
// (TensorFlow.js) classifies the photo ON the student's device — no
// key, no account, the photo never leaves the phone for this step —
// and the free text assistant then explains the recognised label and
// links it to the curriculum. If even the text endpoint is down, a
// built-in organized explanation for common objects is shown. The
// libraries load lazily from CDN only when this fallback runs, so
// they cost nothing on normal opens.

interface OnDeviceLabel { label: string; prob: number }

const scriptLoads = new Map<string, Promise<void>>();
function loadScriptOnce(src: string): Promise<void> {
  let pending = scriptLoads.get(src);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => { scriptLoads.delete(src); reject(new Error("script_load_failed")); };
      document.head.appendChild(el);
    });
    scriptLoads.set(src, pending);
  }
  return pending;
}

interface MobileNetModel {
  classify: (img: HTMLImageElement, topk?: number) => Promise<{ className: string; probability: number }[]>;
}
let mobileNetPromise: Promise<MobileNetModel> | null = null;
function loadMobileNet(): Promise<MobileNetModel> {
  if (!mobileNetPromise) {
    mobileNetPromise = (async () => {
      await loadScriptOnce("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
      await loadScriptOnce("https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js");
      const w = window as unknown as {
        mobilenet?: { load: (opts: { version: number; alpha: number }) => Promise<MobileNetModel> };
      };
      if (!w.mobilenet) throw new Error("mobilenet_missing");
      return w.mobilenet.load({ version: 2, alpha: 1.0 });
    })().catch((e: unknown) => { mobileNetPromise = null; throw e; });
  }
  return mobileNetPromise;
}

function loadPhotoImage(args: PhotoAskArgs): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = `data:${args.imageMime};base64,${args.imageData}`;
  });
}

/** Dominant colour names of the photo (sampled on-device), so the
 *  explanation can mention the real colours the student sees. */
function dominantColours(img: HTMLImageElement, lang: Lang): string[] {
  try {
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const cx = canvas.getContext("2d", { willReadFrequently: true });
    if (!cx) return [];
    cx.drawImage(img, 0, 0, size, size);
    const data = cx.getImageData(0, 0, size, size).data;
    const buckets = new Map<string, number>();
    const name = (r: number, g: number, b: number): [string, string] => {
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max > 225 && max - min < 28) return ["أبيض", "white"];
      if (max < 45) return ["أسود", "black"];
      if (max - min < 26) return max > 150 ? ["رمادي فاتح", "light grey"] : ["رمادي", "grey"];
      if (r > 150 && g > 110 && b < 90 && r >= g) return ["ذهبي", "gold"];
      if (r >= g && r >= b) return g > 110 ? ["برتقالي", "orange"] : ["أحمر", "red"];
      if (g >= r && g >= b) return ["أخضر", "green"];
      if (b >= r && b >= g) return r > 110 ? ["بنفسجي", "purple"] : ["أزرق", "blue"];
      return ["بني", "brown"];
    };
    for (let i = 0; i < data.length; i += 16) {
      const [arName, enName] = name(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      const key = lang === "ar" ? arName : enName;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
    return [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  } catch {
    return [];
  }
}

/** Arabic names + a one-line lesson link for the objects a student is
 *  most likely to point the magic camera at (ImageNet label keys). */
const LABEL_AR: Record<string, { ar: string; whatAr: string; whatEn: string; lessonAr: string; lessonEn: string }> = {
  "vase": { ar: "فازة (مزهرية)", whatAr: "وعاء مزخرف بنحط فيه الورد والزينة، غالبًا من الخزف أو الزجاج أو المعدن.", whatEn: "A decorated vessel for flowers, usually ceramic, glass or metal.", lessonAr: "الخزف والزجاج من دروس المواد وخواصها، وشكلها المتناسق من الهندسة والتماثل.", lessonEn: "Ceramics and glass link to materials and their properties; its symmetry links to geometry." },
  "flowerpot": { ar: "قصيص زرع", whatAr: "وعاء بنزرع فيه النباتات وبيحتفظ بالتربة والمية.", whatEn: "A pot that holds soil and water for a plant.", lessonAr: "نمو النبات والبناء الضوئي في العلوم.", lessonEn: "Plant growth and photosynthesis in science." },
  "coffee mug": { ar: "مج (كوباية)", whatAr: "كوباية بمقبض بنشرب فيها المشروبات السخنة، والمقبض بيحمينا من الحرارة.", whatEn: "A handled cup for hot drinks; the handle protects your hand from heat.", lessonAr: "انتقال الحرارة والعوازل في العلوم.", lessonEn: "Heat transfer and insulators in science." },
  "teapot": { ar: "براد شاي", whatAr: "وعاء لغلي المية وتقديم الشاي، شكله بيساعد على صب المية من غير ما تقع.", whatEn: "A vessel for brewing and pouring tea.", lessonAr: "غليان المية وحالات المادة في العلوم.", lessonEn: "Boiling water and states of matter in science." },
  "water bottle": { ar: "زجاجة مية", whatAr: "زجاجة لحفظ المية ونقلها، غالبًا بلاستيك أو معدن.", whatEn: "A bottle for carrying water, usually plastic or metal.", lessonAr: "ترشيد المية وإعادة التدوير في العلوم والدراسات.", lessonEn: "Water saving and recycling in science." },
  "wine bottle": { ar: "زجاجة", whatAr: "زجاجة طويلة العنق لحفظ السوائل.", whatEn: "A long-necked bottle for liquids.", lessonAr: "صناعة الزجاج من الرمل في العلوم.", lessonEn: "Glass made from sand, in science." },
  "beer bottle": { ar: "زجاجة", whatAr: "زجاجة لحفظ المشروبات.", whatEn: "A bottle for drinks.", lessonAr: "صناعة الزجاج وإعادة التدوير.", lessonEn: "Glass-making and recycling." },
  "pop bottle": { ar: "زجاجة مشروب غازي", whatAr: "زجاجة بلاستيك للمشروبات الغازية، الغاز المضغوط جواها بيعمل الفوران.", whatEn: "A plastic soda bottle; pressurised gas makes the fizz.", lessonAr: "الغازات والضغط في العلوم.", lessonEn: "Gases and pressure in science." },
  "book jacket": { ar: "كتاب", whatAr: "كتاب بغلافه — صفحات مجمعة فيها معرفة وقصص.", whatEn: "A book with its cover — bound pages of knowledge and stories.", lessonAr: "القراءة واللغة العربية والإنجليزية.", lessonEn: "Reading, Arabic and English." },
  "notebook": { ar: "لابتوب", whatAr: "كمبيوتر محمول فيه معالج وذاكرة وشاشة وبطارية.", whatEn: "A portable computer with processor, memory, screen and battery.", lessonAr: "الحاسب الآلي والبرمجة.", lessonEn: "Computing and programming." },
  "laptop": { ar: "لابتوب", whatAr: "كمبيوتر محمول فيه معالج وذاكرة وشاشة وبطارية.", whatEn: "A portable computer with processor, memory, screen and battery.", lessonAr: "الحاسب الآلي والبرمجة.", lessonEn: "Computing and programming." },
  "cellular telephone": { ar: "موبايل", whatAr: "هاتف ذكي بيتصل بشبكات لاسلكية وبيشغل تطبيقات وكاميرا.", whatEn: "A smartphone on wireless networks, with apps and a camera.", lessonAr: "الموجات الكهرومغناطيسية والاتصالات في الفيزياء.", lessonEn: "Electromagnetic waves and communication in physics." },
  "television": { ar: "تلفزيون", whatAr: "شاشة بتعرض صورًا متحركة من إشارات بث أو إنترنت.", whatEn: "A screen showing moving pictures from broadcast or internet signals.", lessonAr: "الضوء والألوان والكهرباء في العلوم.", lessonEn: "Light, colour and electricity in science." },
  "desktop computer": { ar: "كمبيوتر مكتبي", whatAr: "كمبيوتر بشاشة ووحدة معالجة منفصلة.", whatEn: "A computer with a separate screen and processing unit.", lessonAr: "الحاسب الآلي ومكوناته.", lessonEn: "Computing and its components." },
  "mountain bike": { ar: "عجلة (دراجة)", whatAr: "دراجة بعجلتين وتروس، بتحول قوة رجليك لحركة.", whatEn: "A two-wheeled bicycle whose gears turn leg power into motion.", lessonAr: "الاحتكاك والحركة والآلات البسيطة في العلوم.", lessonEn: "Friction, motion and simple machines in science." },
  "sports car": { ar: "عربية رياضية", whatAr: "سيارة سريعة بمحرك قوي وشكل انسيابي بيقلل مقاومة الهواء.", whatEn: "A fast car with a powerful engine and a streamlined shape.", lessonAr: "السرعة والعجلة ومقاومة الهواء في الفيزياء.", lessonEn: "Speed, acceleration and air resistance in physics." },
  "limousine": { ar: "عربية", whatAr: "سيارة بتنقل الناس بمحرك بيحرق وقود أو بموتور كهربائي.", whatEn: "A car that carries people, fuel or electric powered.", lessonAr: "الطاقة والحركة في العلوم.", lessonEn: "Energy and motion in science." },
  "minivan": { ar: "عربية عائلية", whatAr: "سيارة واسعة لنقل العيلة.", whatEn: "A roomy family car.", lessonAr: "الطاقة والحركة في العلوم.", lessonEn: "Energy and motion in science." },
  "pickup": { ar: "عربية نقل", whatAr: "سيارة بصندوق خلفي لنقل الحاجات.", whatEn: "A truck with an open bed for carrying things.", lessonAr: "القوى والاحتكاك في العلوم.", lessonEn: "Forces and friction in science." },
  "tabby": { ar: "قطة", whatAr: "حيوان أليف من الثدييات، حواسه قوية وبيشوف كويس في الضلمة.", whatEn: "A pet mammal with sharp senses and good night vision.", lessonAr: "تصنيف الحيوانات والثدييات في العلوم.", lessonEn: "Animal classification and mammals in science." },
  "tiger cat": { ar: "قطة", whatAr: "حيوان أليف من الثدييات، حواسه قوية وبيشوف كويس في الضلمة.", whatEn: "A pet mammal with sharp senses and good night vision.", lessonAr: "تصنيف الحيوانات والثدييات في العلوم.", lessonEn: "Animal classification and mammals in science." },
  "persian cat": { ar: "قطة شيرازي", whatAr: "قطة أليفة بشعر طويل.", whatEn: "A long-haired pet cat.", lessonAr: "تصنيف الحيوانات في العلوم.", lessonEn: "Animal classification in science." },
  "siamese cat": { ar: "قطة سيامي", whatAr: "قطة أليفة بعلامات غامقة على الوش والأطراف.", whatEn: "A pet cat with dark points on face and limbs.", lessonAr: "الوراثة والصفات في العلوم.", lessonEn: "Heredity and traits in science." },
  "golden retriever": { ar: "كلب", whatAr: "حيوان أليف وفيّ، حاسة الشم عنده أقوى من الإنسان بكتير.", whatEn: "A loyal pet dog with a sense of smell far stronger than ours.", lessonAr: "الحواس الخمس وتصنيف الحيوانات في العلوم.", lessonEn: "The five senses and animal classification in science." },
  "labrador retriever": { ar: "كلب", whatAr: "حيوان أليف وفيّ، حاسة الشم عنده أقوى من الإنسان بكتير.", whatEn: "A loyal pet dog with a sense of smell far stronger than ours.", lessonAr: "الحواس الخمس وتصنيف الحيوانات في العلوم.", lessonEn: "The five senses and animal classification in science." },
  "german shepherd": { ar: "كلب راعي ألماني", whatAr: "كلب ذكي وقوي بيستخدم في الحراسة والمساعدة.", whatEn: "A smart, strong dog used for guarding and assistance.", lessonAr: "تصنيف الحيوانات في العلوم.", lessonEn: "Animal classification in science." },
  "hen": { ar: "فرخة", whatAr: "طائر أليف بيبيض، ومن أهم مصادر البروتين.", whatEn: "A domestic bird that lays eggs, a key protein source.", lessonAr: "الطيور والتكاثر بالبيض في العلوم.", lessonEn: "Birds and reproduction by eggs in science." },
  "cock": { ar: "ديك", whatAr: "ذكر الفراخ، صوته بيميز بداية اليوم.", whatEn: "A male chicken whose crow marks the morning.", lessonAr: "الطيور في العلوم.", lessonEn: "Birds in science." },
  "banana": { ar: "موز", whatAr: "فاكهة غنية بالبوتاسيوم والطاقة.", whatEn: "A fruit rich in potassium and energy.", lessonAr: "الغذاء الصحي والفيتامينات في العلوم.", lessonEn: "Healthy food and vitamins in science." },
  "orange": { ar: "برتقال", whatAr: "فاكهة حمضية غنية بفيتامين سي.", whatEn: "A citrus fruit rich in vitamin C.", lessonAr: "الفيتامينات والغذاء الصحي في العلوم.", lessonEn: "Vitamins and healthy food in science." },
  "lemon": { ar: "ليمون", whatAr: "فاكهة حمضية حامضة غنية بفيتامين سي.", whatEn: "A sour citrus fruit rich in vitamin C.", lessonAr: "الأحماض في الكيمياء والعلوم.", lessonEn: "Acids in chemistry and science." },
  "strawberry": { ar: "فراولة", whatAr: "فاكهة حمراء حلوة، البذور بتاعتها على سطحها من بره.", whatEn: "A sweet red fruit whose seeds sit on its surface.", lessonAr: "أجزاء النبات والثمار في العلوم.", lessonEn: "Plant parts and fruits in science." },
  "pineapple": { ar: "أناناس", whatAr: "فاكهة استوائية بقشرة شوكية وطعم حلو حامض.", whatEn: "A tropical fruit with a spiky skin and sweet-sour taste.", lessonAr: "البيئات والمناخ في الدراسات والعلوم.", lessonEn: "Environments and climate in science." },
  "broccoli": { ar: "بروكلي", whatAr: "خضار أخضر غني بالفيتامينات والألياف.", whatEn: "A green vegetable rich in vitamins and fibre.", lessonAr: "الغذاء الصحي في العلوم.", lessonEn: "Healthy food in science." },
  "cauliflower": { ar: "قرنبيط", whatAr: "خضار أبيض من عيلة الكرنب.", whatEn: "A white vegetable from the cabbage family.", lessonAr: "الغذاء الصحي في العلوم.", lessonEn: "Healthy food in science." },
  "cucumber": { ar: "خيار", whatAr: "خضار أغلبه مية، بيروي وينعش.", whatEn: "A vegetable that is mostly water, refreshing and hydrating.", lessonAr: "أهمية المية للجسم في العلوم.", lessonEn: "Water's importance for the body in science." },
  "bell pepper": { ar: "فلفل رومي", whatAr: "خضار ملون غني بفيتامين سي.", whatEn: "A colourful vegetable rich in vitamin C.", lessonAr: "الفيتامينات في العلوم.", lessonEn: "Vitamins in science." },
  "mushroom": { ar: "مشروم (فطر)", whatAr: "فطر بيتاكل، مش نبات لأنه مبيعرفش يعمل بناء ضوئي.", whatEn: "An edible fungus — not a plant, it cannot photosynthesise.", lessonAr: "تصنيف الكائنات والفطريات في العلوم.", lessonEn: "Classification of living things and fungi in science." },
  "daisy": { ar: "زهرة", whatAr: "زهرة ببتلات بيضاء وقلب أصفر، بتجذب النحل للتلقيح.", whatEn: "A flower with white petals and a yellow heart, attracting bees.", lessonAr: "أجزاء الزهرة والتلقيح في العلوم.", lessonEn: "Flower parts and pollination in science." },
  "sunflower": { ar: "عباد الشمس", whatAr: "زهرة كبيرة بتلف ورا الشمس وبذورها بتتاكل.", whatEn: "A large flower that turns toward the sun; its seeds are eaten.", lessonAr: "البناء الضوئي وحركة النبات في العلوم.", lessonEn: "Photosynthesis and plant movement in science." },
  "tree frog": { ar: "ضفدع شجر", whatAr: "ضفدع صغير بيعيش على الشجر وجلده بيتنفس.", whatEn: "A small frog that lives in trees and breathes through its skin.", lessonAr: "البرمائيات ودورة حياة الضفدع في العلوم.", lessonEn: "Amphibians and the frog life cycle in science." },
  "ostrich": { ar: "نعامة", whatAr: "أكبر طائر في العالم، مبيطيرش لكنه بيجري بسرعة.", whatEn: "The world's largest bird; flightless but a fast runner.", lessonAr: "تكيف الحيوانات مع البيئة في العلوم.", lessonEn: "Animal adaptation in science." },
  "electric fan": { ar: "مروحة كهربائية", whatAr: "مروحة بتحول الكهرباء لحركة هواء.", whatEn: "A fan turning electricity into moving air.", lessonAr: "تحولات الطاقة والكهرباء في العلوم.", lessonEn: "Energy transformations and electricity in science." },
  "wall clock": { ar: "ساعة حائط", whatAr: "ساعة بتعرض الوقت بعقارب بتلف بانتظام.", whatEn: "A clock showing time with regularly turning hands.", lessonAr: "قياس الوقت في الرياضيات والعلوم.", lessonEn: "Measuring time in maths and science." },
  "analog clock": { ar: "ساعة", whatAr: "ساعة بعقارب بتعرض الوقت.", whatEn: "A clock with hands showing the time.", lessonAr: "قياس الوقت في الرياضيات.", lessonEn: "Measuring time in maths." },
  "backpack": { ar: "شنطة ظهر", whatAr: "شنطة بنشيلها على الضهر وبتوزع الحمل على الكتفين.", whatEn: "A bag worn on the back, spreading the load over both shoulders.", lessonAr: "القوى وتوزيع الحمل في العلوم.", lessonEn: "Forces and load distribution in science." },
  "running shoe": { ar: "كوتشي جري", whatAr: "حذاء رياضي خفيف بنعل بيمتص الصدمات.", whatEn: "A light sports shoe with a shock-absorbing sole.", lessonAr: "الاحتكاك وامتصاص الصدمات في العلوم.", lessonEn: "Friction and shock absorption in science." },
  "sunglasses": { ar: "نضارة شمس", whatAr: "نضارة بعدسات غامقة بتحمي العين من أشعة الشمس.", whatEn: "Dark-lensed glasses protecting eyes from sunlight.", lessonAr: "الضوء وانكساره في العلوم.", lessonEn: "Light and refraction in science." },
  "umbrella": { ar: "شمسية (مظلة)", whatAr: "مظلة بتحمينا من المطر والشمس.", whatEn: "An umbrella shielding us from rain and sun.", lessonAr: "الطقس وحالات المية في العلوم.", lessonEn: "Weather and water states in science." },
  "chair": { ar: "كرسي", whatAr: "مقعد للجلوس، توازنه جاي من أرجله الموزعة.", whatEn: "A seat whose balance comes from its spread legs.", lessonAr: "التوازن ومركز الثقل في العلوم.", lessonEn: "Balance and centre of gravity in science." },
  "table lamp": { ar: "أباجورة", whatAr: "مصباح مكتب بيحول الكهرباء لضوء.", whatEn: "A desk lamp turning electricity into light.", lessonAr: "الكهرباء والدوائر في العلوم.", lessonEn: "Electricity and circuits in science." },
  "candle": { ar: "شمعة", whatAr: "شمع بيحترق ببطء ويدي نور وحرارة.", whatEn: "Wax burning slowly to give light and heat.", lessonAr: "الاحتراق وتغيرات المادة في العلوم.", lessonEn: "Burning and material changes in science." },
  "convertible": { ar: "عربية مكشوفة", whatAr: "سيارة بسقف بيفتح ويتقفل.", whatEn: "A car whose roof folds open.", lessonAr: "الطاقة والحركة ومقاومة الهواء في العلوم.", lessonEn: "Energy, motion and air resistance in science." },
  "racer": { ar: "عربية سباق", whatAr: "سيارة سباق سريعة جدًا بشكل انسيابي.", whatEn: "A very fast, streamlined racing car.", lessonAr: "السرعة والعجلة في الفيزياء.", lessonEn: "Speed and acceleration in physics." },
  "jeep": { ar: "عربية جيب", whatAr: "سيارة دفع رباعي للطرق الوعرة.", whatEn: "A four-wheel-drive car for rough roads.", lessonAr: "الاحتكاك والقوى في العلوم.", lessonEn: "Friction and forces in science." },
  "cab": { ar: "تاكسي", whatAr: "سيارة أجرة بتنقل الناس بمقابل.", whatEn: "A taxi carrying passengers for a fare.", lessonAr: "الطاقة والحركة في العلوم.", lessonEn: "Energy and motion in science." },
  "minibus": { ar: "ميكروباص", whatAr: "عربية صغيرة لنقل مجموعة ركاب.", whatEn: "A small bus carrying a group of passengers.", lessonAr: "الطاقة والحركة في العلوم.", lessonEn: "Energy and motion in science." },
  "comic book": { ar: "كتاب قصص مصورة", whatAr: "كتاب قصص بالرسوم والكلام في فقاعات.", whatEn: "A story book told in drawings and speech bubbles.", lessonAr: "القراءة واللغة العربية.", lessonEn: "Reading and Arabic." },
  "binder": { ar: "ملف أوراق", whatAr: "ملف بحلقات بيجمع الورق ويرتبه.", whatEn: "A ring binder that keeps papers organized.", lessonAr: "تنظيم المذاكرة واللغة العربية.", lessonEn: "Study organization and Arabic." },
  "menu": { ar: "قائمة (منيو)", whatAr: "قائمة مكتوبة بالأصناف والأسعار.", whatEn: "A written list of items and prices.", lessonAr: "القراءة والحساب في الرياضيات.", lessonEn: "Reading and arithmetic in maths." },
  "envelope": { ar: "ظرف جواب", whatAr: "ظرف ورقي بنبعت فيه الجوابات.", whatEn: "A paper envelope for sending letters.", lessonAr: "اللغة العربية وكتابة الرسائل.", lessonEn: "Arabic and letter writing." },
};

function labelInfo(label: string) {
  const key = (label.split(",")[0] ?? "").trim().toLowerCase();
  return LABEL_AR[key] ?? Object.entries(LABEL_AR).find(([k]) => key.includes(k))?.[1];
}

/**
 * Person/clothing sanity check (the owner's photo): MobileNet has
 * no "person" class, but a photo of a person reliably fires
 * clothing classes (sweatshirt, jersey, suit…). Those labels are
 * the on-device signal that the photo contains a person — used to
 * (a) answer deterministically when vision engines are down and
 * (b) REJECT a vision answer that calls the person something else
 * (the «خلية حيوانية» failure) instead of showing it.
 */
const CLOTHING_AR: Record<string, string> = {
  "sweatshirt": "هودي / سويت شيرت",
  "jersey": "تيشيرت رياضي",
  "suit": "بدلة",
  "bow tie": "بابيون",
  "wig": "باروكة شعر",
  "groom": "عريس ببدلة",
  "scuba diver": "غواص",
  "baseball player": "لاعب بيسبول",
  "football helmet": "خوذة كرة قدم أمريكية",
  "crash helmet": "خوذة",
  "mortarboard": "قبعة تخرج",
  "sombrero": "قبعة سومبريرو",
  "cowboy hat": "قبعة رعاة بقر",
  "bonnet": "طاقية",
  "swimming trunks": "مايوه",
  "bikini": "مايوه",
  "miniskirt": "جيبة قصيرة",
  "abaya": "عباية",
  "kimono": "كيمونو",
  "poncho": "بونشو",
  "cloak": "عباية / كاب",
  "academic gown": "روب تخرج",
  "lab coat": "بالطو معمل",
  "fur coat": "بالطو فرو",
  "trench coat": "بالطو مطر",
  "jean": "بنطلون جينز",
  "pajama": "بيجامة",
  "cardigan": "كارديجان",
  "maillot": "مايوه",
  "hoopskirt": "فستان واسع",
  "overskirt": "جيبة",
  "stole": "شال",
  "bearskin": "قبعة فرو",
  "pickelhaube": "خوذة قديمة",
};

export interface PersonSignal { clothingAr: string; clothingEn: string; prob: number }

/** Strongest clothing/person label, when it is strong enough to
 *  trust that a person (or at least their clothes) is in frame. */
export function personSignalOf(labels: OnDeviceLabel[]): PersonSignal | null {
  let best: PersonSignal | null = null;
  let clothingSum = 0;
  for (const l of labels) {
    const key = l.label.trim().toLowerCase();
    const arName = CLOTHING_AR[key];
    if (!arName) continue;
    clothingSum += l.prob;
    if (!best || l.prob > best.prob) best = { clothingAr: arName, clothingEn: key, prob: l.prob };
  }
  if (!best) return null;
  if (best.prob >= 0.2 || clothingSum >= 0.35) return best;
  return null;
}

const PERSON_MENTION_RE = /شخص|طالب|رجل|ولد|بنت|إنسان|انسان|شاب|فتاة|فتى|هودي|ملابس|قميص|سويت|جاكيت|تيشيرت|لابس|يرتدي|person|man|woman|boy|girl|student|wearing|hoodie|sweatshirt|shirt|jacket|clothes/i;
const MICROSCOPIC_CLAIM_RE = /خلية حيوانية|خلية نباتية|صورة مجهرية|كائن مجهري|تحت المجهر|animal cell|plant cell|microscopic/i;

/**
 * Validates a vision engine's object answer against the on-device
 * labels. Rejects the absurd cases — a person/clothing photo
 * described as something else entirely, or a confident everyday
 * object claimed as a microscopic cell — so the race falls through
 * to the deterministic on-device answer instead of showing a
 * confident hallucination. Without labels (MobileNet still loading
 * or blocked) the answer is accepted: the literal-first prompt is
 * the guard there.
 */
export function objectAnswerSane(answer: string, labels: OnDeviceLabel[] | null): boolean {
  if (!labels || labels.length === 0) return true;
  const person = personSignalOf(labels);
  if (person && !PERSON_MENTION_RE.test(answer)) return false;
  const head = answer.slice(0, 260);
  if (MICROSCOPIC_CLAIM_RE.test(head)) {
    const top = labels[0];
    // A real microscope/textbook-cell photo would not classify as a
    // confident everyday object or clothing on-device.
    if (person || (top && top.prob >= 0.3)) return false;
  }
  const top = labels[0];
  if (top && top.prob >= 0.55 && !person) {
    const info = labelInfo(top.label);
    const names = [top.label.toLowerCase(), ...(info ? info.ar.split(/[()\/]/).map((s) => s.trim()) : [])]
      .filter((s) => s.length >= 3);
    const hay = answer.toLowerCase();
    if (names.length > 0 && !names.some((n) => hay.includes(n.toLowerCase()))) return false;
  }
  return true;
}

/** Warm the on-device recogniser (magic-camera screen open), so the
 *  parallel classify is ready when the student shoots. */
export function warmOnDeviceRecognition(): void {
  void loadMobileNet().catch(() => undefined);
}

interface OnDeviceResult {
  labels: OnDeviceLabel[];
  colours: string[];
}

async function classifyOnDevice(args: PhotoAskArgs): Promise<OnDeviceResult> {
  const [model, img] = await Promise.all([loadMobileNet(), loadPhotoImage(args)]);
  const raw = await model.classify(img, 5);
  const labels: OnDeviceLabel[] = raw
    .map((r) => ({ label: (r.className.split(",")[0] ?? r.className).trim(), prob: r.probability }))
    .filter((l) => l.label && l.prob > 0.02);
  if (labels.length === 0) throw new Error("ondevice_no_label");
  return { labels, colours: dominantColours(img, args.lang) };
}

function colourLine(colours: string[], ar: boolean): string {
  if (colours.length === 0) return "";
  return ar
    ? ` وألوان الصورة الغالبة: **${colours.join(" و")}**.`
    : ` Dominant colours: **${colours.join(", ")}**.`;
}

/**
 * Deterministic on-device answer — built ONLY from the labels and
 * colours actually detected, never invented:
 *  • person/clothing signal → say it is a person wearing X;
 *  • low confidence → honest «مش متأكد» + colours + closest
 *    guesses + ask for a clearer photo (no curriculum invention);
 *  • confident known object → its built-in explanation.
 * The free-text explanation is used ONLY for a confident,
 * non-person label, is time-capped, and its answer must pass the
 * same sanity check — otherwise this template is shown.
 */
async function answerFromLabels(
  args: PhotoAskArgs,
  result: OnDeviceResult,
  onPartial?: (textSoFar: string) => void,
): Promise<AiAnswer> {
  const ar = args.lang === "ar";
  const { labels, colours } = result;
  const top = labels[0]!;
  const person = personSignalOf(labels);

  if (person) {
    const sure = person.prob >= 0.45;
    const answer = ar
      ? [
          `## اللي في الصورة`,
          `${sure ? "اللي في الصورة **شخص**" : "يبدو إن اللي في الصورة **شخص**"} لابس **${person.clothingAr}**.${colourLine(colours, true)}`,
          `## شرح بسيط`,
          `- جسم الإنسان مكوّن من أجهزة بتشتغل مع بعض: القلب بيضخ الدم، والمخ بيتحكم في التفكير والحركة، والحواس الخمس بتوصّلنا بالدنيا حوالينا.`,
          `- الملابس بتحمي الجسم من البرد والشمس، وبتتعمل من ألياف طبيعية زي القطن أو صناعية زي البوليستر.`,
          `## اربطها بدرس`,
          `- العلوم — جسم الإنسان والحواس الخمس، وخواص المواد اللي بتتعمل منها الملابس.`,
          `## سؤال تفكير`,
          `- إيه أسرع حاسة عندك: النظر ولا السمع ولا اللمس؟ وازاي تختبرها؟`,
        ].join("\n")
      : [
          `## What's in the photo`,
          `${sure ? "The photo shows a **person**" : "The photo seems to show a **person**"} wearing a **${person.clothingEn}**.${colourLine(colours, false)}`,
          `## Simple explanation`,
          `- The human body is made of systems working together: the heart pumps blood, the brain controls thinking and movement, and the five senses connect us to the world.`,
          `- Clothes protect the body from cold and sun, and are made from natural fibres like cotton or synthetic ones like polyester.`,
          `## Link it to a lesson`,
          `- Science — the human body and the five senses, and the properties of clothing materials.`,
          `## Thinking question`,
          `- Which of your senses is fastest: sight, hearing or touch? How could you test it?`,
        ].join("\n");
    return { answer, source: "local" };
  }

  if (top.prob < 0.35) {
    const guesses = labels.slice(0, 3).map((l) => {
      const info = labelInfo(l.label);
      return ar ? (info?.ar ?? l.label) : l.label;
    });
    const answer = ar
      ? [
          `## مش متأكد`,
          `مش متأكد من اللي في الصورة دي بالظبط.${colourLine(colours, true)}`,
          `- أقرب احتمالات عندي: **${guesses.join("، ")}** — بس الثقة قليلة، فمش هخترع إجابة.`,
          `- صوّر الحاجة لوحدها من قريب وبإضاءة أحسن وخلفية بسيطة، وهتعرف عليها بدقة أعلى.`,
        ].join("\n")
      : [
          `## Not sure`,
          `I'm not sure exactly what is in this photo.${colourLine(colours, false)}`,
          `- My closest guesses: **${guesses.join(", ")}** — but confidence is low, so I won't invent an answer.`,
          `- Photograph the object alone, closer, in better light with a simple background, and recognition will be far sharper.`,
        ].join("\n");
    return { answer, source: "local" };
  }

  // Confident non-person label: the free text assistant may explain
  // it (organized, curriculum-linked), time-capped and validated.
  try {
    const guessList = labels.map((l) => `${l.label} (${Math.round(l.prob * 100)}%)`).join(ar ? "، " : ", ");
    const question = ar
      ? `الكاميرا السحرية صوّرت حاجة حوالين الطالب، والتعرف على الجهاز نفسه قال أقرب احتمالات: ${guessList}. ألوان الصورة الغالبة: ${colours.join(" و") || "مش واضحة"}. اشرح الاحتمال الأقرب بس، منظمًا كده: ## اللي في الصورة (الاسم والألوان في سطر)، ## شرح بسيط (نقطتين أو تلاتة)، ## اربطها بدرس (سطر واحد)، ## سؤال تفكير (سؤال واحد). الرد في حدود ١٥٠ كلمة، ومتخترعش أي تفاصيل مش في الاحتمالات والألوان دي، ومتقولش خلية أو صورة مجهرية أبدًا.`
      : `The magic camera photographed something around the student; on-device recognition gave these closest guesses: ${guessList}. Dominant photo colours: ${colours.join(", ") || "unclear"}. Explain only the closest guess, organized as: ## What's in the photo (name and colours in one line), ## Simple explanation (two or three bullets), ## Link it to a lesson (one line), ## Thinking question (one question). Keep it within about 150 words, invent no details beyond these guesses and colours, and never say cell or microscopic.`;
    const res = await answerWithFreeAi(
      { token: args.token ?? "", lang: args.lang, question, grade: "", subjectId: args.subjectId, onPartial },
      { timeoutMs: 15_000, maxTokens: 420 },
    );
    const organized = organizeAnswer(res.answer, args.note ?? "");
    if (organized.trim().length >= 40 && objectAnswerSane(organized, labels)) {
      return { answer: organized, source: "free" };
    }
    throw new Error("free_text_insane");
  } catch { /* built-in explanation below */ }

  const info = labelInfo(top.label);
  const topName = ar ? (info?.ar ?? top.label) : top.label;
  const pct = Math.round(top.prob * 100);
  const answer = ar
    ? [
        `## اللي في الصورة`,
        `أقرب تعرّف على جهازك: **${topName}** (ثقة ${pct}٪).${colourLine(colours, true)}`,
        `## شرح بسيط`,
        info?.whatAr ?? "حاجة من اللي حوالينا كل يوم — قرّب الكاميرا منها وصوّرها لوحدها بإضاءة كويسة عشان شرح أدق.",
        `## اربطها بدرس`,
        info?.lessonAr ?? "كل حاجة حوالينا وراها درس: اسأل نفسك بتتكون من إيه وبتشتغل إزاي.",
        `## سؤال تفكير`,
        `لو اختفت الحاجة دي من حياتنا يوم واحد، إيه اللي هيتغير؟`,
      ].join("\n")
    : [
        `## What's in the photo`,
        `Closest on-device recognition: **${topName}** (${pct}% confidence).${colourLine(colours, false)}`,
        `## Simple explanation`,
        info?.whatEn ?? "An everyday object — photograph it alone, closer and well-lit, for a sharper explanation.",
        `## Link it to a lesson`,
        info?.lessonEn ?? "Everything around us hides a lesson: ask what it is made of and how it works.",
        `## Thinking question`,
        `If this disappeared from our lives for one day, what would change?`,
      ].join("\n");
  return { answer, source: "local" };
}

/** Same-photo cache: re-shooting/re-uploading the identical photo
 *  (or tapping again) answers instantly instead of re-running the
 *  whole vision race. Keyed by a cheap hash of the image bytes. */
const photoAnswerCache = new Map<string, AiAnswer>();

function photoCacheKey(args: PhotoAskArgs): string {
  const d = args.imageData;
  const sample = d.slice(0, 512) + d.slice(Math.max(0, d.length / 2 - 256), d.length / 2 + 256) + d.slice(-512);
  let hash = 5381;
  for (let i = 0; i < sample.length; i++) hash = ((hash << 5) + hash + sample.charCodeAt(i)) >>> 0;
  return `${args.mode ?? "question"}|${args.lang}|${args.subjectId}|${args.note ?? ""}|${d.length}|${hash}`;
}

/**
 * Photograph-a-question / magic-camera / sign-check through a
 * hedged parallel race that NEVER requires a key (owner,
 * 2026-12-28) and answers FAST with a LITERAL description first
 * (owner, 2026-12-28: a person was called «خلية حيوانية», and the
 * reply was «بطئ جدا»):
 *   • free vision models race in parallel, strongest first,
 *     streaming tokens to the screen;
 *   • hosted edition: the platform server races too (its stored
 *     answer also gets the natural robot voice);
 *   • the student's own Gemini key joins only when saved
 *     (optional enhancement, never a gate);
 *   • object mode: on-device MobileNet classification runs IN
 *     PARALLEL from the first moment — it sanity-checks every
 *     vision answer (person/clothing, absurd microscopic claims)
 *     and is the guaranteed deterministic fallback, so a wrong or
 *     slow engine never reaches the student.
 * Throws `photo_unavailable` only when every engine is unreachable,
 * so the UI asks for a clearer photo / a retry — never for a key.
 */
export async function askAssistantPhotoSmart(args: PhotoAskArgs): Promise<AiAnswer> {
  const settings = loadAiSettings();
  const staticEd = isStaticEdition();
  const pref = settings.source;
  const objectMode = args.mode === "object";

  const cacheKey = photoCacheKey(args);
  const cached = photoAnswerCache.get(cacheKey);
  if (cached) return cached;
  const remember = (res: AiAnswer): AiAnswer => {
    photoAnswerCache.set(cacheKey, res);
    while (photoAnswerCache.size > 20) {
      const oldest = photoAnswerCache.keys().next().value;
      if (oldest === undefined) break;
      photoAnswerCache.delete(oldest);
    }
    return res;
  };

  // On-device classification starts NOW, in parallel with the
  // vision race — never serialised behind three model timeouts.
  const onDevicePromise: Promise<OnDeviceResult | null> = objectMode
    ? classifyOnDevice(args).catch(() => null)
    : Promise.resolve(null);

  const validate = async (res: AiAnswer): Promise<boolean> => {
    if (!objectMode) return true;
    // Give the parallel classify a brief chance to land before
    // judging; a warm recogniser finishes in well under a second.
    const labels = await Promise.race([
      onDevicePromise,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    return objectAnswerSane(res.answer, labels?.labels ?? null);
  };

  const geminiEngine = (delayMs: number): HedgedEngine => ({
    delayMs,
    run: async (_signal, onPartial) => {
      if (!settings.geminiKey) throw new Error("gemini_no_key");
      const raw = await callGemini({
        settings,
        lang: args.lang,
        userText: photoInstruction(args),
        systemText: photoSystem(args),
        image: { mimeType: args.imageMime, dataBase64: args.imageData },
        timeoutMs: 45_000,
        maxTokens: args.mode === "object" ? 450 : 700,
        onPartial,
      });
      return finishPhotoAnswer(raw, args, "gemini");
    },
  });

  const serverEngine = (delayMs: number): HedgedEngine => ({
    delayMs,
    run: async () => {
      const res = await api.askAssistantPhoto({
        token: args.token ?? "",
        lang: args.lang,
        subject: args.subjectId ? subjectName(args.subjectId, args.lang) : undefined,
        note: args.note?.slice(0, 300),
        imageMime: args.imageMime,
        imageData: args.imageData,
        mode: args.mode ?? "question",
      });
      return {
        answer: organizeAnswer(res.answer, args.note ?? ""),
        answerId: res.answerId,
        questionText: res.questionText,
        source: "server" as const,
      };
    },
  });

  const onDeviceFallback = async (): Promise<AiAnswer> => {
    const result = await onDevicePromise;
    if (!result) throw new Error("photo_unavailable");
    return answerFromLabels(args, result, args.onPartial);
  };

  const race = async (engines: HedgedEngine[]): Promise<AiAnswer> => {
    try {
      return remember(await runHedged(engines, { onPartial: args.onPartial, validate }));
    } catch {
      if (objectMode) return remember(await onDeviceFallback());
      throw new Error("photo_unavailable");
    }
  };

  // Explicit offline choice: recognition on the device itself.
  if (pref === "local") {
    if (!objectMode) throw new Error("photo_unavailable");
    return remember(await onDeviceFallback());
  }
  // The student explicitly chose Gemini: their key first, the
  // no-key engines hedged behind it — a missing/failing key never
  // blocks the photo.
  if (pref === "gemini") {
    return race([
      geminiEngine(0),
      ...freeVisionEngines(args, 4000),
      ...(staticEd ? [] : [serverEngine(8000)]),
    ]);
  }
  if (pref === "server" && !staticEd) {
    return race([serverEngine(0), ...freeVisionEngines(args, 6000)]);
  }
  // Pages edition: free vision for everyone from the first moment,
  // Gemini key hedged behind it, on-device fallback in parallel.
  if (staticEd) {
    return race([
      ...freeVisionEngines(args, 0),
      ...(settings.geminiKey ? [geminiEngine(6000)] : []),
    ]);
  }
  // Hosted edition: platform server + free vision race (free joins
  // at 4s), Gemini key at 8s, on-device fallback in parallel.
  return race([
    serverEngine(0),
    ...freeVisionEngines(args, 4000),
    ...(settings.geminiKey ? [geminiEngine(8000)] : []),
  ]);
}
