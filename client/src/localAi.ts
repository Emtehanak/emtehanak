// ============================================================================
// المساعد الذكي داخل المتصفح — local AI + Gemini API (BYOK).
//
// Two assistant engines that run entirely in the student's browser, so
// the smart assistant works in the GitHub Pages edition (which has no
// platform server) and as a fallback in the hosted edition:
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
      ? "أقدر أساعدك في حاجات كتير:\n• شرح أي سؤال من بنوك أسئلة صفّك بخطوات بسيطة.\n• حقائق منهجك الحالي المؤكدة (زي قصة الإنجليزي المقررة).\n• حل مسائل حسابية خطوة بخطوة — جرّب تكتب «كام ناتج ٢٤ × ٥؟».\n• أسئلة معلومات عامة بسيطة (عواصم، كواكب، علوم).\nولو ضفت مفتاح Gemini من إعدادات المساعد، أقدر أجاوب على أسئلة أعمق وأقرأ الأسئلة المصوّرة."
      : "I can help with lots of things:\n• Explain any question from your grade's question banks, step by step.\n• Verified facts from your current curriculum (like the prescribed English story).\n• Solve arithmetic step by step — try asking \"what is 24 × 5?\".\n• Simple general-knowledge questions (capitals, planets, science).\nAnd if you add a Gemini key in the assistant settings, I can answer deeper questions and read photographed questions.";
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

  // 0) Social conversation first: a greeting must be greeted back
  //    (the owner's exact complaint — «السلام عليكم» was met with a
  //    refusal). Strict short-message patterns, so a study question
  //    that merely contains a polite word never lands here.
  const social = socialAnswer(args.question, args.lang);
  if (social) return { answer: social, source: "local" };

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

  // 3b) Everyday general knowledge (capitals, planets, basic
  //     science) — answered directly, like a general assistant.
  const general = generalKnowledgeAnswer(args.question, args.lang);
  if (general) return { answer: general, source: "local" };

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
    ? `سؤال حلو! أنا المساعد المحلي — بشتغل من غير إنترنت: أجاوب على التحيات والأسئلة العامة البسيطة، وأشرح من بنوك أسئلة صفّك وحقائق منهجك المحفوظة. سؤالك ده بالذات ملقيتلوش إجابة جاهزة عندي${subjectLabel ? ` في مادة ${subjectLabel}` : ""}.${topicHint}\nجرّب: لو سؤال دراسي، اختار المادة من فوق واكتب كلمات من عنوان الدرس أو من سؤال شفته في الكتاب. ولو سؤالك عام أو أعمق من كده، ضيف مفتاح Gemini من إعدادات المساعد وهجاوبك عليه فورًا.`
    : `Good question! I'm the local assistant — I work offline: I answer greetings and simple general questions, and explain from your grade's question banks and your stored curriculum facts. This particular question is one I don't have a ready answer for${subjectLabel ? ` in ${subjectLabel}` : ""}.${topicHint}\nTry: for a study question, pick the subject above and use words from the lesson title or a question in your book. For a general or deeper question, add a Gemini key in the assistant settings and I'll answer it right away.`;
  return { answer, source: "local" };
}

// ---------- Gemini (the student's own key, browser → Google only) ----------

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

function geminiSystem(lang: Lang): string {
  return lang === "ar"
    ? "أنت «مساعد امتحانك الذكي»، مساعد ودود ومعلّم صبور لطلاب مصر من الابتدائي للثانوي. أنت مساعد عام: ردّ على التحيات والمحادثات العادية والمعلومات العامة والأسئلة اليومية بشكل طبيعي (لو الطالب قال «السلام عليكم» ردّ «وعليكم السلام ورحمة الله وبركاته»)، وجاوب على أي سؤال عام من غير رفض. ولما السؤال يكون دراسيًا اشرح ببساطة بالعربية الفصحى السهلة، بخطوات قصيرة وبمثال واحد على الأقل، ولا تتجاوز ٢٢٠ كلمة في الشرح الدراسي. التزم تمامًا بـ«حقائق المنهج المؤكدة» و«محتوى بنك المنصة» المرفقين إن وُجدا، ولا تخالفهما أبدًا."
    : "You are the Emtehanak smart assistant, a friendly helper and patient tutor for Egyptian school students (primary to secondary). You are a general assistant too: answer greetings, everyday conversation, general knowledge and day-to-day questions naturally — never refuse a question for being off-topic. For study questions, explain simply and clearly in easy English, in short steps with at least one example, under 220 words for study explanations. Stay strictly faithful to any attached verified curriculum facts and platform bank content; never contradict them.";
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
