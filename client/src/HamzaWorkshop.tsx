// ورشة الهمزات والإملاء — the hamza & spelling workshop.
// (Feature #11 of the newly chosen features, 2026-12-07.)
//
// Three stations on the real orthography rules. (1) The seat lab
// (مختبر مقعد الهمزة): pick the hamza's position — initial, middle
// or final — and, for the middle, the hamza's own vowel and the
// vowel before it; the seat is computed live by the classical
// strongest-vowel rule (kasra > damma > fatha > sukun, seats
// ئ / ؤ / أ / ء) with a real example word for every combination,
// the alif-madd exceptions (قراءة on the line, تفاؤل on waw, قائل
// on nabra), the final-hamza rule (seat by the preceding vowel
// only) and the initial qat'/wasl rule lists with their examples.
// (2) The correction game (صحّح الهمزة): eight sentences per round
// drawn from a bank of sixteen, each with three spellings of the
// hamza word and the rule explained after every pick — إن شاء الله
// vs إنشاء, سُئل, بئر, قراءة, شاطئ, مؤمن, استخرج, امرأة and more.
// (3) Six learn cards (qat' vs wasl, the strongest-vowel rule, the
// final hamza, the madda آ, the madd exceptions, famous traps),
// six challenges and an 8-question final quiz paying real account
// points server-side through recordChallengeResult (kind "hamza",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «بطل الهمزات»
// (Hamza Champion) badge.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag,
  GraduationCap, Lightbulb, Moon, PenLine, Play, RotateCcw,
  SpellCheck, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The hamza rules engine.
// ------------------------------------------------------------------
type Vowel = "kasra" | "damma" | "fatha" | "sukun";
type Prev = Vowel | "alif";
type Seat = "ئ" | "ؤ" | "أ" | "ء";

const VOWEL_AR: Record<Vowel, string> = { kasra: "كسرة", damma: "ضمة", fatha: "فتحة", sukun: "سكون" };
const VOWEL_EN: Record<Vowel, string> = { kasra: "kasra", damma: "damma", fatha: "fatha", sukun: "sukun" };
const STRENGTH: Record<Vowel, number> = { kasra: 4, damma: 3, fatha: 2, sukun: 1 };
const SEAT_OF: Record<Vowel, Seat> = { kasra: "ئ", damma: "ؤ", fatha: "أ", sukun: "ء" };
const SEAT_NAME_AR: Record<Seat, string> = {
  "ئ": "على نبرة (ياء)", "ؤ": "على واو", "أ": "على ألف", "ء": "على السطر",
};
const SEAT_NAME_EN: Record<Seat, string> = {
  "ئ": "on a nabra (ya seat)", "ؤ": "on waw", "أ": "on alif", "ء": "on the line",
};

/** Real example word for every middle-hamza combination. */
const MIDDLE_EXAMPLES: Record<Vowel, Record<Prev, string | null>> = {
  kasra: { kasra: "مُخْطِئِين", damma: "سُئِل", fatha: "سَئِم", sukun: "أَسْئِلَة", alif: "قَائِل" },
  damma: { kasra: "يُبْطِئُ", damma: "شُؤُون", fatha: "رَؤُوف", sukun: "مَسْؤُول", alif: "تَفَاؤُل" },
  fatha: { kasra: "فِئَة", damma: "مُؤَدَّب", fatha: "سَأَل", sukun: "مَسْأَلَة", alif: "قِرَاءَة" },
  sukun: { kasra: "بِئْر", damma: "مُؤْمِن", fatha: "رَأْس", sukun: null, alif: null },
};

interface SeatResult { seat: Seat | null; whyAr: string; whyEn: string; example: string | null }

function middleSeat(hamza: Vowel, prev: Prev): SeatResult {
  const example = MIDDLE_EXAMPLES[hamza][prev];
  if (prev === "alif") {
    if (hamza === "sukun") {
      return {
        seat: null, example,
        whyAr: "الهمزة الساكنة لا تأتي بعد ألف مد في وسط الكلمة عادةً — جرّب حركة تانية للهمزة.",
        whyEn: "A sakinah hamza does not normally follow an alif madd in the middle of a word — try another hamza vowel.",
      };
    }
    const seat: Seat = hamza === "fatha" ? "ء" : SEAT_OF[hamza];
    return {
      seat, example,
      whyAr: hamza === "fatha"
        ? "بعد ألف المد الهمزة المفتوحة تُكتب على السطر: قراءة، تساءل — دي الاستثناء المشهور."
        : `بعد ألف المد بنبص لحركة الهمزة نفسها: ${VOWEL_AR[hamza]} تناسبها الهمزة ${SEAT_NAME_AR[seat]}.`,
      whyEn: hamza === "fatha"
        ? "After an alif madd, a fatha hamza sits on the line: قراءة، تساءل — the famous exception."
        : `After an alif madd we follow the hamza's own vowel: ${VOWEL_EN[hamza]} takes the hamza ${SEAT_NAME_EN[seat]}.`,
    };
  }
  if (hamza === "sukun" && prev === "sukun") {
    return {
      seat: null, example,
      whyAr: "لا تجتمع ساكنتان في كلمة عربية — لازم حرف منهم يتحرك. غيّر حركة من الحركتين.",
      whyEn: "Two sukuns never meet inside an Arabic word — one of them must take a vowel. Change one of the two.",
    };
  }
  const winner: Vowel = STRENGTH[hamza] >= STRENGTH[prev] ? hamza : prev;
  const seat = SEAT_OF[winner];
  const whoAr = winner === hamza && winner === prev
    ? `حركة الهمزة وحركة ما قبلها الاتنين ${VOWEL_AR[winner]}`
    : winner === hamza
      ? `حركة الهمزة (${VOWEL_AR[hamza]}) أقوى من حركة ما قبلها (${VOWEL_AR[prev]})`
      : `حركة ما قبل الهمزة (${VOWEL_AR[prev]}) أقوى من حركة الهمزة (${VOWEL_AR[hamza]})`;
  const whoEn = winner === hamza && winner === prev
    ? `Both the hamza and the letter before it carry ${VOWEL_EN[winner]}`
    : winner === hamza
      ? `The hamza's own ${VOWEL_EN[hamza]} is stronger than the ${VOWEL_EN[prev]} before it`
      : `The ${VOWEL_EN[prev]} before the hamza is stronger than the hamza's ${VOWEL_EN[hamza]}`;
  return {
    seat, example,
    whyAr: `${whoAr}، و${VOWEL_AR[winner]} يناسبها أن تُكتب الهمزة ${SEAT_NAME_AR[seat]}. ترتيب القوة: كسرة، ثم ضمة، ثم فتحة، ثم سكون.`,
    whyEn: `${whoEn}, and ${VOWEL_EN[winner]} takes the hamza ${SEAT_NAME_EN[seat]}. Strength order: kasra, then damma, then fatha, then sukun.`,
  };
}

const FINAL_EXAMPLES: Record<Prev | "madd", { seat: Seat; example: string }> = {
  fatha: { seat: "أ", example: "نَبَأ — قَرَأ" },
  damma: { seat: "ؤ", example: "يَجْرُؤ — امْرُؤ" },
  kasra: { seat: "ئ", example: "شَاطِئ — قَارِئ" },
  sukun: { seat: "ء", example: "دِفْء — عِبْء" },
  alif: { seat: "ء", example: "سَمَاء — بِنَاء" },
  madd: { seat: "ء", example: "ضَوْء — بَرِيء" },
};

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface HamzaStore {
  positionsSeen: string[];
  seatsSeen: string[];
  fixTotal: number;
  fixBest: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-hamza-v1";
const EMPTY_STORE: HamzaStore = {
  positionsSeen: [], seatsSeen: [], fixTotal: 0, fixBest: 0, cardsRead: [], quizBest: 0,
};

function loadStore(): HamzaStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<HamzaStore>;
    const strArr = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      positionsSeen: strArr(p.positionsSeen),
      seatsSeen: strArr(p.seatsSeen),
      fixTotal: typeof p.fixTotal === "number" ? p.fixTotal : 0,
      fixBest: typeof p.fixBest === "number" ? p.fixBest : 0,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: HamzaStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: HamzaStore) => boolean; progress: (s: HamzaStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "positions", ar: "استكشف مواضع الهمزة الثلاثة في مختبر المقعد: أول الكلمة ووسطها وآخرها",
    en: "Explore all three hamza positions in the seat lab: initial, middle and final",
    done: (s) => s.positionsSeen.length >= 3, progress: (s) => `${Math.min(s.positionsSeen.length, 3)}/3`,
  },
  {
    id: "seats", ar: "اعمل المقاعد الأربعة كلها في المختبر: على نبرة، وعلى واو، وعلى ألف، وعلى السطر",
    en: "Produce all four seats in the lab: nabra, waw, alif and on the line",
    done: (s) => s.seatsSeen.length >= 4, progress: (s) => `${Math.min(s.seatsSeen.length, 4)}/4`,
  },
  {
    id: "fix-total", ar: "صحّح ١٦ همزة صحيحة في لعبة التصحيح (بتتجمع عبر الجولات)",
    en: "Correct 16 hamzas in the correction game (they add up across rounds)",
    done: (s) => s.fixTotal >= 16, progress: (s) => `${Math.min(s.fixTotal, 16)}/16`,
  },
  {
    id: "fix-best", ar: "هات ٧ من ٨ أو أكثر في جولة تصحيح واحدة",
    en: "Score 7 of 8 or more in a single correction round",
    done: (s) => s.fixBest >= 7, progress: (s) => `${Math.min(s.fixBest, 8)}/8`,
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي", en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the seat lab.
// ------------------------------------------------------------------
type Position = "initial" | "middle" | "final";

function ChipRow<T extends string>({ lang, labelAr, labelEn, options, value, onPick }: {
  lang: Lang;
  labelAr: string;
  labelEn: string;
  options: { id: T; ar: string; en: string }[];
  value: T;
  onPick: (v: T) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-sm font-bold text-dim">{L(lang, labelAr, labelEn)}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.id} type="button" onClick={() => onPick(o.id)} aria-pressed={value === o.id}
            className="min-h-11 rounded-full border-2 px-3.5 font-display text-sm font-bold"
            style={value === o.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--text)" }
              : { borderColor: "var(--border)", background: "var(--bg)", color: "var(--dim)" }}>
            {L(lang, o.ar, o.en)}
          </button>
        ))}
      </div>
    </div>
  );
}

function SeatDisplay({ lang, result }: { lang: Lang; result: SeatResult }) {
  return (
    <div className="pop-in mt-4 rounded-2xl border border-line p-4 text-center" style={{ background: "var(--bg)" }} role="status">
      {result.seat ? (
        <>
          <p className="font-display text-6xl font-black leading-none text-accent" dir="rtl">{result.seat}</p>
          <p className="mt-2 font-display text-base font-bold text-ink">
            {L(lang, `الهمزة تُكتب ${SEAT_NAME_AR[result.seat]}`, `The hamza is written ${SEAT_NAME_EN[result.seat]}`)}
          </p>
          {result.example && (
            <p className="mt-1 text-sm text-dim">
              {L(lang, "مثال: ", "Example: ")}
              <span dir="rtl" className="font-display text-lg font-bold text-ink">{result.example}</span>
            </p>
          )}
        </>
      ) : (
        <p className="font-display text-base font-bold text-ink">{L(lang, "تركيبة لا تأتي في العربية", "A combination Arabic never uses")}</p>
      )}
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-dim">{L(lang, result.whyAr, result.whyEn)}</p>
    </div>
  );
}

const QAT_RULES: { ar: string; en: string; ex: string }[] = [
  { ar: "كل الأسماء ما عدا أسماء الوصل العشرة تقريبًا", en: "All nouns except the handful of wasl nouns", ex: "أحمد — أستاذ — إيمان" },
  { ar: "ماضي الفعل الرباعي وأمره ومصدره", en: "The four-letter verb: past, imperative and masdar", ex: "أكرمَ — أكرِمْ — إكرام" },
  { ar: "مضارع المتكلم (أنا)", en: "The first-person present tense", ex: "أكتبُ — أقرأُ" },
  { ar: "الحروف كلها ما عدا «ال» التعريف", en: "All particles except the definite article ال", ex: "إنَّ — أنْ — إلى — أوْ — أمْ" },
];

const WASL_RULES: { ar: string; en: string; ex: string }[] = [
  { ar: "«ال» التعريف", en: "The definite article ال", ex: "الكتاب — الشمس" },
  { ar: "أمر الفعل الثلاثي", en: "The imperative of the three-letter verb", ex: "اكتبْ — اقرأْ — اجلسْ" },
  { ar: "ماضي الخماسي والسداسي وأمرهما ومصدرهما", en: "Five- and six-letter verbs: past, imperative, masdar", ex: "انطلقَ — استخرجَ — استماع" },
  { ar: "أسماء مشهورة محفوظة", en: "A memorised set of nouns", ex: "اسم — ابن — ابنة — امرؤ — امرأة — اثنان — اثنتان" },
];

function SeatLab({ lang, onPosition, onSeat }: {
  lang: Lang;
  onPosition: (p: Position) => void;
  onSeat: (seat: Seat) => void;
}) {
  const [position, setPosition] = useState<Position>("middle");
  const [hamzaVowel, setHamzaVowel] = useState<Vowel>("kasra");
  const [prev, setPrev] = useState<Prev>("damma");
  const [finalPrev, setFinalPrev] = useState<Prev | "madd">("kasra");

  const pickPosition = (p: Position) => { setPosition(p); onPosition(p); };

  const middle = middleSeat(hamzaVowel, prev);
  const fin = FINAL_EXAMPLES[finalPrev];
  const finalResult: SeatResult = {
    seat: fin.seat,
    example: fin.example,
    whyAr: finalPrev === "sukun" || finalPrev === "alif" || finalPrev === "madd"
      ? "الهمزة المتطرفة بعد سكون أو مد تُكتب على السطر، لأن ما قبلها لا حركة له تناسبها."
      : `الهمزة المتطرفة لا تُنظر حركتها هي، بل حركة ما قبلها فقط: ما قبلها ${VOWEL_AR[finalPrev as Vowel]}، فتُكتب ${SEAT_NAME_AR[fin.seat]}.`,
    whyEn: finalPrev === "sukun" || finalPrev === "alif" || finalPrev === "madd"
      ? "A final hamza after sukun or a madd letter sits on the line — there is no vowel before it to match."
      : `For a final hamza only the preceding vowel counts, never its own: the letter before carries ${VOWEL_EN[finalPrev as Vowel]}, so it is written ${SEAT_NAME_EN[fin.seat]}.`,
  };

  const vowelOptions: { id: Vowel; ar: string; en: string }[] = [
    { id: "kasra", ar: "كسرة ِ", en: "kasra ِ" },
    { id: "damma", ar: "ضمة ُ", en: "damma ُ" },
    { id: "fatha", ar: "فتحة َ", en: "fatha َ" },
    { id: "sukun", ar: "ساكنة ْ", en: "sakinah ْ" },
  ];
  const prevOptions: { id: Prev; ar: string; en: string }[] = [
    ...vowelOptions.map((o) => ({ ...o, ar: o.ar.replace("ساكنة", "سكون") })),
    { id: "alif" as Prev, ar: "ألف مد ا", en: "alif madd ا" },
  ];

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <SpellCheck className="h-5 w-5 text-accent" />
        {L(lang, "مختبر مقعد الهمزة", "The Hamza Seat Lab")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "الهمزة ضيفة خفيفة: بتقعد على حرف يناسب أقوى حركة حواليها. اختار موضعها وحركاتها وشوف مقعدها بيتحسب قدامك بالقاعدة الحقيقية.",
          "The hamza is a light guest: it sits on the letter that suits the strongest vowel around it. Pick its position and vowels and watch its seat computed by the real rule.")}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-1.5" role="tablist" aria-label={L(lang, "موضع الهمزة", "Hamza position")}>
        {([
          { id: "initial" as Position, ar: "أول الكلمة", en: "Initial" },
          { id: "middle" as Position, ar: "وسط الكلمة", en: "Middle" },
          { id: "final" as Position, ar: "آخر الكلمة", en: "Final" },
        ]).map((o) => (
          <button key={o.id} type="button" role="tab" aria-selected={position === o.id}
            onClick={() => pickPosition(o.id)}
            className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold"
            style={position === o.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--text)" }
              : { borderColor: "var(--border)", background: "var(--bg)", color: "var(--dim)" }}>
            {L(lang, o.ar, o.en)}
          </button>
        ))}
      </div>

      {position === "middle" && (
        <div className="pop-in" key="middle">
          <ChipRow lang={lang} labelAr="حركة الهمزة نفسها" labelEn="The hamza's own vowel"
            options={vowelOptions} value={hamzaVowel}
            onPick={(v) => { setHamzaVowel(v); const r = middleSeat(v, prev); if (r.seat) onSeat(r.seat); }} />
          <ChipRow lang={lang} labelAr="حركة الحرف اللي قبلها" labelEn="The vowel of the letter before it"
            options={prevOptions} value={prev}
            onPick={(v) => { setPrev(v); const r = middleSeat(hamzaVowel, v); if (r.seat) onSeat(r.seat); }} />
          <SeatDisplay lang={lang} result={middle} />
        </div>
      )}

      {position === "final" && (
        <div className="pop-in" key="final">
          <ChipRow lang={lang} labelAr="حركة الحرف اللي قبل الهمزة" labelEn="The vowel of the letter before the hamza"
            options={[...prevOptions, { id: "madd" as Prev | "madd", ar: "واو أو ياء مد", en: "waw / ya madd" }]}
            value={finalPrev}
            onPick={(v) => { setFinalPrev(v); onSeat(FINAL_EXAMPLES[v].seat); }} />
          <SeatDisplay lang={lang} result={finalResult} />
        </div>
      )}

      {position === "initial" && (
        <div className="pop-in mt-4 grid gap-3" key="initial">
          <div className="rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
            <p className="font-display text-base font-bold text-ink">
              <span dir="rtl" className="text-accent">أَ إ</span>{" "}
              {L(lang, "همزة القطع — تُنطق وتُكتب دائمًا", "Hamzat al-qat' — always pronounced and written")}
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {QAT_RULES.map((r, i) => (
                <li key={i} className="text-sm leading-relaxed text-dim">
                  {L(lang, r.ar, r.en)}:{" "}
                  <span dir="rtl" className="font-display font-bold text-ink">{r.ex}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
            <p className="font-display text-base font-bold text-ink">
              <span dir="rtl" className="text-accent">ا</span>{" "}
              {L(lang, "همزة الوصل — تُكتب ألفًا بلا همزة، وتُنطق في أول الكلام بس", "Hamzat al-wasl — written as a plain alif, pronounced only at the start of speech")}
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {WASL_RULES.map((r, i) => (
                <li key={i} className="text-sm leading-relaxed text-dim">
                  {L(lang, r.ar, r.en)}:{" "}
                  <span dir="rtl" className="font-display font-bold text-ink">{r.ex}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-sm leading-relaxed text-dim">
              {L(lang, "اختبار سريع: حط واو قبل الكلمة وانطق — لو الهمزة اختفت تبقى وصل (واستخرج)، ولو فضلت مسموعة تبقى قطع (وأكرم).",
                "Quick test: put a waw before the word and say it — if the hamza vanishes it is wasl (واستخرج); if you still hear it, it is qat' (وأكرم).")}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the correction game (صحّح الهمزة).
// ------------------------------------------------------------------
interface FixItem {
  sentenceAr: string; // contains ___ for the blank
  correct: string;
  wrongs: [string, string];
  whyAr: string;
  whyEn: string;
}

const FIX_BANK: FixItem[] = [
  {
    sentenceAr: "___ الله ننجح في الامتحان.", correct: "إن شاء", wrongs: ["إنشاء", "انشاء"],
    whyAr: "«إن» حرف شرط همزته قطع، و«شاء» فعل — أما «إنشاء» فمعناها البناء والتأسيس!",
    whyEn: "إن is a conditional particle with qat', and شاء is a verb — إنشاء means construction!",
  },
  {
    sentenceAr: "___ الطالبُ عن الدرس فأجاب.", correct: "سُئِل", wrongs: ["سُؤِل", "سَأِل"],
    whyAr: "الهمزة مكسورة وما قبلها مضموم، والكسرة أقوى من الضمة فتُكتب على نبرة: سُئِل.",
    whyEn: "The hamza carries kasra after a damma; kasra is stronger, so it sits on a nabra: سُئِل.",
  },
  {
    sentenceAr: "حفر الفلاح ___ عميقة في الحقل.", correct: "بئرًا", wrongs: ["بؤرًا", "بأرًا"],
    whyAr: "الهمزة ساكنة وما قبلها مكسور، فالكسرة تناسب النبرة: بِئْر.",
    whyEn: "A sakinah hamza after kasra takes the nabra seat: بِئْر.",
  },
  {
    sentenceAr: "___ مفيدة تُغذي العقل.", correct: "قراءةٌ", wrongs: ["قرائةٌ", "قرأءةٌ"],
    whyAr: "همزة مفتوحة بعد ألف مد تُكتب على السطر: قراءة، تساءل.",
    whyEn: "A fatha hamza after alif madd sits on the line: قراءة، تساءل.",
  },
  {
    sentenceAr: "جلسنا على ___ البحر وقت الغروب.", correct: "شاطئ", wrongs: ["شاطء", "شاطؤ"],
    whyAr: "همزة متطرفة ما قبلها مكسور (طِ) فتُكتب على نبرة: شاطئ.",
    whyEn: "A final hamza after kasra sits on a nabra: شاطئ.",
  },
  {
    sentenceAr: "___ صافية والنجوم لامعة.", correct: "سماءٌ", wrongs: ["سمائٌ", "سماؤٌ"],
    whyAr: "همزة متطرفة بعد ألف مد تُكتب على السطر: سماء، بناء.",
    whyEn: "A final hamza after alif madd sits on the line: سماء، بناء.",
  },
  {
    sentenceAr: "وصلنا إلى ___ الجبل قبل الظهر.", correct: "رأس", wrongs: ["رائس", "رءس"],
    whyAr: "همزة ساكنة ما قبلها مفتوح، فالفتحة تناسب الألف: رَأْس.",
    whyEn: "A sakinah hamza after fatha takes the alif seat: رَأْس.",
  },
  {
    sentenceAr: "الرجل ___ صادق في وعده.", correct: "المؤمن", wrongs: ["المئمن", "المأمن"],
    whyAr: "همزة ساكنة ما قبلها مضموم، فالضمة تناسب الواو: مُؤْمِن.",
    whyEn: "A sakinah hamza after damma takes the waw seat: مُؤْمِن.",
  },
  {
    sentenceAr: "___ قليلة غلبت فئة كثيرة بإذن الله.", correct: "فئةٌ", wrongs: ["فؤةٌ", "فأةٌ"],
    whyAr: "الهمزة مفتوحة وما قبلها مكسور، والكسرة أقوى من الفتحة فتُكتب على نبرة: فِئَة.",
    whyEn: "Fatha hamza after kasra: kasra wins, nabra seat: فِئَة.",
  },
  {
    sentenceAr: "___ المعلمُ الطلابَ المتفوقين.", correct: "أكرمَ", wrongs: ["اكرمَ", "إكرمَ"],
    whyAr: "ماضي الفعل الرباعي همزته قطع مفتوحة: أكرمَ، وأمره أكرِمْ ومصدره إكرام.",
    whyEn: "The four-letter verb's past takes qat' with fatha: أكرمَ.",
  },
  {
    sentenceAr: "___ العمالُ الماءَ من البئر.", correct: "استخرج", wrongs: ["أستخرج", "إستخرج"],
    whyAr: "ماضي الفعل السداسي همزته وصل تُكتب ألفًا بلا همزة: استخرج، استمع.",
    whyEn: "The six-letter verb's past takes wasl, a plain alif: استخرج.",
  },
  {
    sentenceAr: "ذهبنا ___ المدرسة مبكرين.", correct: "إلى", wrongs: ["الى", "ألى"],
    whyAr: "«إلى» حرف جر همزته قطع مكسورة، والحروف كلها قطع ما عدا «ال».",
    whyEn: "إلى is a preposition with qat' kasra; all particles are qat' except ال.",
  },
  {
    sentenceAr: "هذا ___ جميل يستحق التأمل.", correct: "شيءٌ", wrongs: ["شيئٌ", "شيؤٌ"],
    whyAr: "همزة متطرفة قبلها ياء ساكنة (مد) فتُكتب على السطر: شيء، بريء.",
    whyEn: "A final hamza after a sakinah ya sits on the line: شيء.",
  },
  {
    sentenceAr: "الشجاع ___ على قول الحق.", correct: "يجرؤ", wrongs: ["يجرئ", "يجرأ"],
    whyAr: "همزة متطرفة ما قبلها مضموم (رُ) فتُكتب على واو: يجرؤ.",
    whyEn: "A final hamza after damma sits on waw: يجرؤ.",
  },
  {
    sentenceAr: "جاءنا ___ عظيم من المدينة.", correct: "نبأٌ", wrongs: ["نبئٌ", "نبءٌ"],
    whyAr: "همزة متطرفة ما قبلها مفتوح (بَ) فتُكتب على ألف: نبأ، قرأ.",
    whyEn: "A final hamza after fatha sits on alif: نبأ.",
  },
  {
    sentenceAr: "___ فاضلة تُربي أبناءها على الخلق.", correct: "امرأةٌ", wrongs: ["أمرأةٌ", "إمرأةٌ"],
    whyAr: "«امرأة» من أسماء همزة الوصل المحفوظة: اسم، ابن، امرؤ، امرأة، اثنان.",
    whyEn: "امرأة is one of the memorised wasl nouns: اسم، ابن، امرؤ، امرأة، اثنان.",
  },
];

function FixGame({ lang, onRound }: { lang: Lang; onRound: (correct: number) => void }) {
  const [started, setStarted] = useState(false);
  const [items, setItems] = useState<{ item: FixItem; options: string[]; answer: number }[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const done = started && idx >= items.length;
  const cur = items[idx];

  const start = () => {
    const round = shuffle(FIX_BANK).slice(0, 8).map((item) => {
      const options = shuffle([item.correct, ...item.wrongs]);
      return { item, options, answer: options.indexOf(item.correct) };
    });
    setItems(round);
    setIdx(0); setPicked(null); setScore(0);
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !cur) return;
    setPicked(i);
    if (i === cur.answer) setScore((s) => s + 1);
  };

  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= items.length) onRound(score);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <PenLine className="h-5 w-5 text-accent" />
        {L(lang, "لعبة صحّح الهمزة", "Fix the Hamza")}
        {started && !done && (
          <span className="ms-auto text-sm font-bold text-dim">
            {fmtNum(lang, idx + 1)}/{fmtNum(lang, items.length)} · {L(lang, "صح", "correct")} {fmtNum(lang, score)}
          </span>
        )}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ جمل في كل جولة من بنك ١٦ جملة، وكل جملة فيها كلمة همزتها محتاجة تصحيح — اختار الكتابة الصحيحة واقرأ سببها. أشهر غلطة في الدنيا مستنياك: إن شاء الله ولا إنشاء الله؟",
              "8 sentences per round from a bank of 16, each with one hamza word to fix — pick the correct spelling and read why. The world's most famous trap awaits: إن شاء الله or إنشاء الله?")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ جولة التصحيح", "Start a correction round")}
          </button>
        </div>
      )}

      {started && !done && cur && (
        <div className="pop-in mt-3" key={idx}>
          <p dir="rtl" className="text-center font-display text-xl font-bold leading-relaxed text-ink">
            {picked !== null
              ? cur.item.sentenceAr.replace("___", cur.item.correct)
              : cur.item.sentenceAr}
          </p>
          <div className="mt-3 grid gap-2">
            {cur.options.map((opt, i) => {
              const isAnswer = i === cur.answer;
              const isPicked = picked === i;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 font-display text-lg font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="rtl" className="inline-block">{opt}</span>
                  {picked !== null && isAnswer && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl p-3 text-sm leading-relaxed text-ink" style={{ background: "var(--accent-soft)" }} role="status">
                {picked === cur.answer
                  ? L(lang, "أحسنت! ", "Well done! ")
                  : L(lang, `الصحيحة «${cur.item.correct}». `, `The correct spelling is «${cur.item.correct}». `)}
                {L(lang, cur.item.whyAr, cur.item.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= items.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "الجملة اللي بعدها", "Next sentence")}
              </button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `صحّحت ${fmtNum(lang, score)} من ${fmtNum(lang, items.length)}`, `You fixed ${score} of ${items.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim">
            {score >= 7
              ? L(lang, "ممتاز! الهمزة بقت صاحبتك.", "Excellent! The hamza is your friend now.")
              : L(lang, "كل جولة بتقرّبك من الإتقان — العب جولة تانية.", "Every round brings mastery closer — play another.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "جولة جديدة", "New round")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "همزة القطع وهمزة الوصل", en: "Qat' and wasl",
    bodyAr: "همزة القطع تُنطق وتُكتب دائمًا (أحمد، أكرمَ، إنَّ، إلى)، وهمزة الوصل تُكتب ألفًا بلا همزة وتُنطق في أول الكلام فقط وتسقط في وسطه (الكتاب، اكتبْ، استخرج، اسم، ابن). الاختبار السريع: ضع واوًا قبل الكلمة وانطقها — «واستخرج» اختفت الهمزة فهي وصل، و«وأكرم» بقيت مسموعة فهي قطع.",
    bodyEn: "Qat' is always pronounced and written (أحمد، أكرمَ، إنَّ، إلى); wasl is written as a plain alif, pronounced only at the start of speech and dropped mid-sentence (الكتاب، اكتبْ، استخرج، اسم، ابن). Quick test: prefix a waw and say it — in واستخرج the hamza vanishes (wasl), in وأكرم you still hear it (qat').",
  },
  {
    ar: "قاعدة أقوى الحركتين (الهمزة المتوسطة)", en: "The strongest-vowel rule (middle hamza)",
    bodyAr: "الهمزة في وسط الكلمة تقعد على حرف يناسب أقوى حركتين: حركتها هي وحركة الحرف قبلها. ترتيب القوة: الكسرة أقوى الحركات وتناسبها النبرة (ئ)، ثم الضمة وتناسبها الواو (ؤ)، ثم الفتحة وتناسبها الألف (أ)، ثم السكون ويناسبه السطر (ء). سُئِل: كسرة الهمزة غلبت ضمة ما قبلها. مُؤْمِن: ضمة ما قبلها غلبت سكونها. جرّبها بنفسك في مختبر المقعد فوق.",
    bodyEn: "A middle hamza sits on the letter suiting the stronger of two vowels: its own and the preceding letter's. Strength order: kasra strongest, taking the nabra (ئ); then damma, taking waw (ؤ); then fatha, taking alif (أ); then sukun, taking the line (ء). In سُئِل the hamza's kasra beats the damma before it; in مُؤْمِن the preceding damma beats its sukun. Try it in the seat lab above.",
  },
  {
    ar: "الهمزة المتطرفة (آخر الكلمة)", en: "The final hamza",
    bodyAr: "الهمزة في آخر الكلمة لا تُنظر حركتها هي أبدًا، بل حركة ما قبلها فقط: بعد فتحة على ألف (نبأ، قرأ)، وبعد ضمة على واو (يجرؤ)، وبعد كسرة على نبرة (شاطئ، قارئ)، وبعد سكون أو مد على السطر (دفء، سماء، ضوء، شيء). عشان كده «يقرأ» و«قارئ» همزتهما مختلفة رغم إنهما من جذر واحد.",
    bodyEn: "A final hamza ignores its own vowel and follows only the preceding one: after fatha on alif (نبأ، قرأ), after damma on waw (يجرؤ), after kasra on nabra (شاطئ، قارئ), after sukun or madd on the line (دفء، سماء، ضوء، شيء). That is why يقرأ and قارئ spell their hamzas differently from the same root.",
  },
  {
    ar: "المدّة (آ)", en: "The madda (آ)",
    bodyAr: "إذا اجتمعت همزة مفتوحة وبعدها ألف مد في كلمة واحدة كُتبتا مدّة واحدة فوق الألف: أأمن ← آمن، أأخذ ← آخذ، قرآن، مرآة، مآذن. المدّة تختصر همزة وألفًا في رسم واحد، ونطقها ألف ممدودة بصوت الهمزة في أولها.",
    bodyEn: "When a fatha hamza is followed by an alif madd in one word, the two are written as a single madda over the alif: أأمن ← آمن، أأخذ ← آخذ، قرآن، مرآة، مآذن. The madda packs a hamza plus alif into one sign, pronounced as a long alif with the hamza at its start.",
  },
  {
    ar: "استثناءات المد: قراءة وتفاؤل وهيئة", en: "Madd exceptions: قراءة، تفاؤل، هيئة",
    bodyAr: "بعد ألف المد: الهمزة المفتوحة على السطر (قراءة، تساءل، عباءة)، والمضمومة على واو (تفاؤل، تشاؤم)، والمكسورة على نبرة (قائل، سائل). وبعد واو المد أو يائه تُكتب الهمزة على السطر غالبًا (مروءة، بريء)، إلا إذا فُتحت بعد ياء ساكنة فعلى نبرة (هيئة). والهمزة المفتوحة بعد واو ساكنة في مثل «توأم» على ألف لأن الفتحة أقوى من السكون.",
    bodyEn: "After alif madd: fatha hamza on the line (قراءة، تساءل، عباءة), damma hamza on waw (تفاؤل، تشاؤم), kasra hamza on nabra (قائل، سائل). After waw or ya madd the hamza usually sits on the line (مروءة، بريء), except a fatha hamza after a sakinah ya, which takes the nabra (هيئة). And in توأم the fatha beats the sukun, so alif.",
  },
  {
    ar: "أخطاء مشهورة لازم تتجنبها", en: "Famous traps to avoid",
    bodyAr: "«إن شاء الله» لا «إنشاء الله» (إنشاء معناها بناء). «لكنَّ» بلا ألف بعد اللام في الكتابة المشهورة. تنوين النصب على الهمزة المتطرفة: بعد ألف لا تُزاد ألف (مساءً، بناءً)، وقبلها ألف التنوين على السطر (شيئًا، جزءًا). و«أنتِ» للمؤنثة بالكسرة لا «أنتي»، و«هذه» لا «هاذه». واسم «عمرو» تُزاد فيه واو في الرفع والجر (جاء عمروٌ) وتسقط في النصب (رأيت عمرًا) تفرقةً عن «عُمَر».",
    bodyEn: "إن شاء الله, never إنشاء الله (إنشاء means construction). لكنَّ is written without an alif after the lam. Accusative tanwin on a final hamza: no extra alif after an alif (مساءً، بناءً), but the tanwin alif appears on the line otherwise (شيئًا، جزءًا). أنتِ for a female, not أنتي; هذه, not هاذه. And عمرو keeps its waw in nominative/genitive (جاء عمروٌ) but drops it in accusative (رأيت عمرًا) to tell it from عُمَر.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/{fmtNum(lang, 6)}</span>
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={i} className="rounded-2xl border border-line">
              <button type="button"
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}>
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">{L(lang, card.bodyAr, card.bodyEn)}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — the final quiz (8 questions from a pool of 10).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const pool: QuizQ[] = [];
  const add = (textAr: string, textEn: string, right: QuizOption, wrongs: QuizOption[]) => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    pool.push({ textAr, textEn, options, answer: options.indexOf(right) });
  };
  const w = (s: string): QuizOption => ({ ar: s, en: s });

  add("ليه همزة «سُئِل» مكتوبة على نبرة؟", "Why is the hamza in سُئِل written on a nabra?",
    { ar: "لأن الهمزة مكسورة والكسرة أقوى من ضمة ما قبلها", en: "The hamza carries kasra, stronger than the damma before it" },
    [
      { ar: "لأن ما قبلها مضموم والضمة تناسب النبرة", en: "The letter before is damma, which suits the nabra" },
      { ar: "لأنها همزة وصل", en: "Because it is hamzat al-wasl" },
      { ar: "لأنها في آخر الكلمة", en: "Because it ends the word" },
    ]);
  add("أي كلمة همزتها همزة وصل؟", "Which word has hamzat al-wasl?",
    w("استمع"), [w("أكرم"), w("إنَّ"), w("أحمد")]);
  add("ليه همزة «شاطئ» على نبرة رغم إنها آخر الكلمة؟", "Why does شاطئ take a nabra at the end of the word?",
    { ar: "لأن الحرف قبلها مكسور، والمتطرفة تتبع ما قبلها", en: "The letter before it carries kasra, and a final hamza follows what precedes it" },
    [
      { ar: "لأن الهمزة نفسها مكسورة دائمًا", en: "Because the hamza itself is always kasra" },
      { ar: "لأنها بعد ألف مد", en: "Because it follows an alif madd" },
      { ar: "لأنها همزة قطع", en: "Because it is hamzat al-qat'" },
    ]);
  add("الكتابة الصحيحة هي…", "The correct spelling is…",
    w("إن شاء الله"), [w("إنشاء الله"), w("انشاء الله"), w("إن شاء اللة")]);
  add("كلمة «آمن» أصل رسمها…", "The word آمن was originally written…",
    { ar: "أأمن: همزة مفتوحة بعدها ألف مد فصارتا مدّة", en: "أأمن: a fatha hamza plus alif madd merged into a madda" },
    [
      { ar: "أمن بهمزة وصل", en: "أمن with hamzat al-wasl" },
      { ar: "إامن بهمزة مكسورة", en: "إامن with a kasra hamza" },
      { ar: "عآمن بالعين", en: "عآمن with an ayn" },
    ]);
  add("ليه همزة «مُؤْمِن» على واو؟", "Why is the hamza in مُؤْمِن on waw?",
    { ar: "لأنها ساكنة وما قبلها مضموم، والضمة تناسب الواو", en: "It is sakinah after damma, and damma suits waw" },
    [
      { ar: "لأنها مفتوحة وما قبلها مكسور", en: "It is fatha after kasra" },
      { ar: "لأنها بعد ألف مد", en: "It follows an alif madd" },
      { ar: "لأنها همزة متطرفة", en: "It is a final hamza" },
    ]);
  add("ليه همزة «قراءة» على السطر؟", "Why does قراءة put its hamza on the line?",
    { ar: "لأنها مفتوحة بعد ألف مد", en: "It is a fatha hamza after an alif madd" },
    [
      { ar: "لأنها ساكنة بعد كسرة", en: "It is sakinah after kasra" },
      { ar: "لأنها همزة وصل", en: "It is hamzat al-wasl" },
      { ar: "لأن ما قبلها مضموم", en: "The letter before it is damma" },
    ]);
  add("ترتيب قوة الحركات من الأقوى للأضعف…", "The vowel strength order, strongest first, is…",
    { ar: "كسرة، ضمة، فتحة، سكون", en: "kasra, damma, fatha, sukun" },
    [
      { ar: "فتحة، ضمة، كسرة، سكون", en: "fatha, damma, kasra, sukun" },
      { ar: "ضمة، كسرة، سكون، فتحة", en: "damma, kasra, sukun, fatha" },
      { ar: "سكون، فتحة، ضمة، كسرة", en: "sukun, fatha, damma, kasra" },
    ]);
  add("أي كلمة مكتوبة صح؟", "Which word is spelled correctly?",
    w("امرأة"), [w("أمرأة"), w("إمرأة"), w("امرءة")]);
  add("همزة «يجرؤ» على واو لأن…", "The hamza in يجرؤ sits on waw because…",
    { ar: "ما قبلها مضموم وهي متطرفة تتبع ما قبلها", en: "The letter before it is damma and a final hamza follows what precedes it" },
    [
      { ar: "الهمزة نفسها مضمومة دائمًا", en: "The hamza itself is always damma" },
      { ar: "ما قبلها مكسور", en: "The letter before it is kasra" },
      { ar: "هي بعد واو مد", en: "It follows a waw madd" },
    ]);

  return shuffle(pool).slice(0, 8);
}

function FinalQuiz({ lang, token, onScore }: { lang: Lang; token: string | null; onScore: (score: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= questions.length;
  const q = questions[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "hamza", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      if (nextIdx >= questions.length) {
        onScore(nextScore);
        if (token) {
          const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
          recordM.mutate({ correct: nextScore, total: questions.length, durationSec: dur });
        }
      }
    }, 900);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <GraduationCap className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "Final quiz")}
        {started && !done && <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}</span>}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ أسئلة عن القطع والوصل وأقوى الحركتين والهمزة المتطرفة والمدّة وأشهر الأخطاء — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on qat' and wasl, the strongest-vowel rule, the final hamza, the madda and the famous traps — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">{L(lang, q.textAr, q.textEn)}</p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`, `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function HamzaWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<HamzaStore>(() => loadStore());

  const update = (fn: (s: HamzaStore) => HamzaStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <SpellCheck className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الهمزات والإملاء", "Hamza & Spelling Workshop")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "الهمزة أكتر حرف بيتلخبط فيه الطلاب في الإملاء، لكن قواعدها أبسط مما تبدو: في أول الكلمة قطع أو وصل، وفي وسطها أقوى الحركتين، وفي آخرها حركة ما قبلها. جرّب مختبر المقعد، والعب لعبة التصحيح، وخلّص التحديات الستة واكسب شارة «بطل الهمزات».",
              "The hamza is the letter students stumble over most in dictation, but its rules are simpler than they look: qat' or wasl at the start, the strongest vowel in the middle, the preceding vowel at the end. Try the seat lab, play the correction game, and finish the six challenges for the “Hamza Champion” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «بطل الهمزات» — خلّصت التحديات الستة كلها!", "The “Hamza Champion” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <SeatLab lang={lang}
          onPosition={(p) => update((s) => (s.positionsSeen.includes(p) ? s : { ...s, positionsSeen: [...s.positionsSeen, p] }))}
          onSeat={(seat) => update((s) => (s.seatsSeen.includes(seat) ? s : { ...s, seatsSeen: [...s.seatsSeen, seat] }))} />
        <FixGame lang={lang}
          onRound={(correct) => update((s) => ({
            ...s,
            fixTotal: s.fixTotal + correct,
            fixBest: Math.max(s.fixBest, correct),
          }))} />
        <LearnCards lang={lang} read={store.cardsRead} onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token} onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id} className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: done ? "var(--good-soft)" : "var(--surface-2)", color: done ? "var(--good)" : "var(--dim)" }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">{fmtStr(lang, c.progress(store))}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "الهمزة في الأصل كانت تُكتب ألفًا فقط، والخليل بن أحمد الفراهيدي هو اللي وضع علامتها الصغيرة (ء) المأخوذة من رأس حرف العين — عشان كده شكلها يشبه عينًا صغيرة.",
              "The hamza was originally written as a plain alif; al-Khalil ibn Ahmad al-Farahidi devised its small sign (ء), taken from the head of the letter ayn — which is why it looks like a tiny eye.")}
          </p>
        </section>
      </div>
    </main>
  );
}
