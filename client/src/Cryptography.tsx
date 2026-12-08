// ورشة الشفرات والتشفير — the codes & cryptography workshop.
// (Batch queue #11 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Secret writing, hands-on, from the pure model in
// cryptographyModel.ts: (1) the Caesar cipher bench in Arabic
// (28 letters) and English (26) — type a message, slide the key,
// watch every letter move, encrypt and decrypt; (2) frequency
// analysis — al-Kindi's break — letter-frequency bars of a cipher
// text, a brute-force list of every key, and an automated
// chi-squared detective that ranks the candidate decryptions;
// (3) secret messages to decode; (4) key strength — entropy bits,
// crack time at a billion guesses a second, and keyspace sizes
// from Caesar's 25 keys to AES-256. Six learn cards, six
// challenges and an 8-question final quiz paying real account
// points through recordChallengeResult (kind "cryptography",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «فاكّ الشفرات» badge.
// A typed practice key is analysed on the device only — it is
// never stored or sent anywhere.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BarChart3, BookOpen, Check, ChevronLeft, ChevronRight, Copy,
  Flag, GraduationCap, KeyRound, Languages, Lightbulb, Lock, Mail,
  Moon, RotateCcw, ShieldCheck, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  AES256_LOG10, alphabetOf, analyseKey, caesarDecrypt, caesarEncrypt,
  caesarKeyCount, expectedFreq, keyWeaknesses, letterCounts,
  log10Factorial, mostCommonLetter, rankShifts, strengthBand,
  type AlphabetId, type KeyWeakness,
} from "./cryptographyModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫").replace("-", "−") : s;
};
const fmtPct = (lang: Lang, pct: number, digits = 0) =>
  lang === "ar" ? `${fmtDec(lang, pct, digits)}٪` : `${pct.toFixed(digits)}%`;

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

// Human crack time from seconds (average, at a billion guesses/sec).
function fmtCrack(lang: Lang, seconds: number): string {
  if (seconds < 1) return L(lang, "أقل من ثانية", "under a second");
  if (seconds < 90) return L(lang, `نحو ${fmtNum(lang, Math.round(seconds))} ثانية`, `about ${Math.round(seconds)} seconds`);
  const minutes = seconds / 60;
  if (minutes < 90) return L(lang, `نحو ${fmtNum(lang, Math.round(minutes))} دقيقة`, `about ${Math.round(minutes)} minutes`);
  const hours = minutes / 60;
  if (hours < 48) return L(lang, `نحو ${fmtNum(lang, Math.round(hours))} ساعة`, `about ${Math.round(hours)} hours`);
  const days = hours / 24;
  if (days < 730) return L(lang, `نحو ${fmtNum(lang, Math.round(days))} يوم`, `about ${Math.round(days)} days`);
  const years = days / 365.25;
  if (years < 1e6) return L(lang, `نحو ${fmtNum(lang, Math.round(years))} سنة`, `about ${Math.round(years).toLocaleString()} years`);
  const exp = Math.floor(Math.log10(years));
  const mant = years / 10 ** exp;
  return L(lang,
    `نحو ${fmtDec(lang, mant)}×١٠^${fmtNum(lang, exp)} سنة`,
    `about ${mant.toFixed(1)}×10^${exp} years`);
}

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface CryptoStore {
  alphabetsUsed: string[]; // "ar" / "en" on the Caesar bench
  shiftsTried: number[];
  freqSolved: string[]; // "ar" / "en" frequency samples cracked
  secretBest: number;
  strongKey: boolean; // built a key of 60+ bits
  weakSeen: boolean; // saw a key under 28 bits fall instantly
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-cryptography-v1";
const EMPTY_STORE: CryptoStore = {
  alphabetsUsed: [], shiftsTried: [], freqSolved: [], secretBest: 0,
  strongKey: false, weakSeen: false, cardsRead: [], quizBest: 0,
};
function loadStore(): CryptoStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<CryptoStore>;
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return {
      alphabetsUsed: strs(p.alphabetsUsed),
      shiftsTried: nums(p.shiftsTried),
      freqSolved: strs(p.freqSolved),
      secretBest: num(p.secretBest),
      strongKey: p.strongKey === true,
      weakSeen: p.weakSeen === true,
      cardsRead: nums(p.cardsRead),
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: CryptoStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: CryptoStore) => boolean;
  progress: (s: CryptoStore) => string;
}
const caesarGoal = (s: CryptoStore) =>
  ["ar", "en"].filter((x) => s.alphabetsUsed.includes(x)).length +
  Math.min(s.shiftsTried.length, 3);
const CHALLENGES: ChallengeDef[] = [
  {
    id: "caesar",
    ar: "شفّر بشفرة قيصر بالعربي والإنجليزي، وجرّب ٣ مفاتيح إزاحة مختلفة",
    en: "Use the Caesar cipher in Arabic and English, and try 3 different shift keys",
    done: (s) => caesarGoal(s) >= 5,
    progress: (s) => `${caesarGoal(s)}/5`,
  },
  {
    id: "frequency",
    ar: "اكسر رسالتي تحليل التكرار: العربية والإنجليزية",
    en: "Crack both frequency-analysis messages: the Arabic and the English",
    done: (s) => ["ar", "en"].every((x) => s.freqSolved.includes(x)),
    progress: (s) =>
      `${["ar", "en"].filter((x) => s.freqSolved.includes(x)).length}/2`,
  },
  {
    id: "secret",
    ar: "فكّ ٣ رسائل سرية على الأقل من ٤",
    en: "Decode at least 3 of the 4 secret messages",
    done: (s) => s.secretBest >= 3,
    progress: (s) => `${Math.min(s.secretBest, 4)}/4`,
  },
  {
    id: "key",
    ar: "شاهد مفتاحًا ضعيفًا يسقط في أقل من ثانية، وابنِ مفتاحًا من ٦٠ بت أو أكثر",
    en: "Watch a weak key fall in under a second, and build a key of 60 bits or more",
    done: (s) => s.weakSeen && s.strongKey,
    progress: (s) => `${(s.weakSeen ? 1 : 0) + (s.strongKey ? 1 : 0)}/2`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({ icon, title, children }: {
  icon: React.ReactNode; title: string; children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ToggleRow<T extends string>({ lang, value, options, onChange, label }: {
  lang: Lang;
  value: T;
  options: { id: T; ar: string; en: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="mt-3 flex gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className="min-h-11 flex-1 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
          style={{
            borderColor: value === o.id ? "var(--accent)" : "var(--border)",
            background: value === o.id ? "var(--accent-soft)" : "var(--bg)",
          }}>
          {L(lang, o.ar, o.en)}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the Caesar bench (Arabic + English).
// ------------------------------------------------------------------
function CaesarStation({ lang, onUse }: {
  lang: Lang; onUse: (alpha: AlphabetId, shift: number) => void;
}) {
  const [alphaId, setAlphaId] = useState<AlphabetId>(lang === "ar" ? "ar" : "en");
  const [mode, setMode] = useState<"enc" | "dec">("enc");
  const [shift, setShift] = useState(3);
  const [text, setText] = useState(lang === "ar" ? "العلم نور" : "Knowledge is light");
  const [copied, setCopied] = useState(false);
  const alpha = alphabetOf(alphaId);
  const maxShift = alpha.length - 1;
  const effShift = Math.min(shift, maxShift);
  const output = mode === "enc"
    ? caesarEncrypt(text, effShift, alphaId)
    : caesarDecrypt(text, effShift, alphaId);

  const note = (a: AlphabetId, s: number) => onUse(a, s);
  const changeAlpha = (a: AlphabetId) => {
    setAlphaId(a);
    setText(a === "ar" ? "العلم نور" : "Knowledge is light");
    note(a, Math.min(shift, alphabetOf(a).length - 1));
  };

  return (
    <StationShell icon={<Lock className="h-5 w-5" />}
      title={L(lang, "منضدة شفرة قيصر", "The Caesar Cipher Bench")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "قبل ألفي سنة كان يوليوس قيصر يزيح كل حرف في رسائله ٣ خطوات في الأبجدية، فلا يقرأها إلا من يعرف المفتاح. اكتب رسالتك، حرّك مفتاح الإزاحة، وشاهد كل حرف ينزلق — بالعربي (٢٨ حرفًا) أو الإنجليزي (٢٦ حرفًا). المسافات والأرقام وعلامات الترقيم تمرّ كما هي.",
          "Two thousand years ago Julius Caesar shifted every letter of his messages 3 steps along the alphabet, so only someone who knew the key could read them. Type your message, move the shift key, and watch every letter slide — in Arabic (28 letters) or English (26). Spaces, digits and punctuation pass through unchanged.")}
      </p>
      <ToggleRow lang={lang} value={alphaId} onChange={changeAlpha}
        label={L(lang, "الأبجدية", "Alphabet")}
        options={[
          { id: "ar", ar: "الأبجدية العربية", en: "Arabic alphabet" },
          { id: "en", ar: "الأبجدية الإنجليزية", en: "English alphabet" },
        ]} />
      <ToggleRow lang={lang} value={mode}
        onChange={(m) => { setMode(m); note(alphaId, effShift); }}
        label={L(lang, "تشفير أم فك", "Encrypt or decrypt")}
        options={[
          { id: "enc", ar: "تشفير", en: "Encrypt" },
          { id: "dec", ar: "فك التشفير", en: "Decrypt" },
        ]} />
      <label className="mt-4 block text-sm font-bold text-ink" htmlFor="caesar-shift">
        {L(lang,
          `مفتاح الإزاحة: ${fmtNum(lang, effShift)}`,
          `Shift key: ${effShift}`)}
        <span className="font-normal text-dim">
          {L(lang,
            ` — من ${fmtNum(lang, caesarKeyCount(alphaId))} مفتاحًا ممكنًا فقط`,
            ` — of only ${caesarKeyCount(alphaId)} possible keys`)}
        </span>
      </label>
      <input id="caesar-shift" type="range" min={1} max={maxShift} step={1}
        value={effShift} aria-label={L(lang, "مفتاح الإزاحة", "Shift key")}
        onChange={(e) => { const v = Number(e.target.value); setShift(v); note(alphaId, v); }}
        className="mt-1 w-full accent-[var(--accent)]" />
      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="caesar-input">
        {mode === "enc"
          ? L(lang, "رسالتك الأصلية", "Your plain message")
          : L(lang, "الرسالة المشفّرة", "The cipher message")}
      </label>
      <textarea id="caesar-input" rows={2} value={text} dir="auto"
        onChange={(e) => { setText(e.target.value); note(alphaId, effShift); }}
        className="mt-1 w-full rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-base text-ink" />
      <div className="mt-3 rounded-2xl p-3.5" style={{ background: "var(--accent-soft)" }}>
        <p className="text-xs font-bold text-dim">
          {mode === "enc"
            ? L(lang, "النص المشفّر — ابعته لصاحبك مع المفتاح", "Cipher text — send it to a friend with the key")
            : L(lang, "النص الأصلي بعد الفك", "Plain text after decrypting")}
        </p>
        <p dir="auto" className="mt-1 break-words font-display text-lg font-black leading-relaxed text-ink" role="status">
          {output || "…"}
        </p>
        <button type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(output).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }).catch(() => undefined);
          }}
          className="mt-2 flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          {copied ? <Check className="h-4 w-4" style={{ color: "var(--good)" }} /> : <Copy className="h-4 w-4" />}
          {copied ? L(lang, "اتنسخ!", "Copied!") : L(lang, "انسخ النتيجة", "Copy the result")}
        </button>
      </div>
      <p className="mt-3 text-xs font-bold text-dim">
        {L(lang, "خريطة الحروف بهذا المفتاح:", "The letter map with this key:")}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5" dir={alphaId === "ar" ? "rtl" : "ltr"}>
        {[...alpha].map((ch) => (
          <span key={ch}
            className="flex items-center gap-1 rounded-lg border border-line bg-bg px-1.5 py-1 font-display text-sm font-bold text-ink">
            {ch}
            <span className="text-dim" aria-hidden="true">{alphaId === "ar" ? "←" : "→"}</span>
            <span className="text-accent">{caesarEncrypt(ch, effShift, alphaId)}</span>
          </span>
        ))}
      </div>
      {alphaId === "en" && effShift === 13 && (
        <p className="pop-in mt-3 rounded-2xl p-3 text-sm leading-relaxed text-ink" role="status"
          style={{ background: "var(--gold-soft)" }}>
          {L(lang,
            "ده ROT13 الشهير: إزاحة ١٣ في أبجدية من ٢٦ حرفًا تعني أن التشفير نفسه هو فك التشفير — طبّقه مرتين ترجع الرسالة الأصلية.",
            "This is the famous ROT13: a shift of 13 in a 26-letter alphabet means encrypting is decrypting — apply it twice and the original message returns.")}
        </p>
      )}
      {alphaId === "ar" && (
        <p className="mt-3 text-xs leading-relaxed text-dim">
          {L(lang,
            "ملحوظة: الهمزات والتاء المربوطة والألف المقصورة تُطوى على حرفها الأساسي قبل الإزاحة (أ إ آ ← ا، ة ← ه، ى ← ي) عشان تفضل داخل الأبجدية الـ٢٨.",
            "Note: Arabic hamza forms, taa marbuta and alif maqsura are folded onto their base letter before shifting (أ إ آ → ا, ة → ه, ى → ي) so every letter stays inside the 28-letter alphabet.")}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — frequency analysis: al-Kindi's break.
// ------------------------------------------------------------------
const FREQ_SAMPLES: Record<AlphabetId, { plain: string; key: number }> = {
  ar: {
    plain: "العلم نور يهدي الانسان الى طريق الحق والمعرفة فمن جد وجد ومن زرع حصد والقراءة غذاء العقل والروح وبها تتقدم الامم وترتقي الشعوب الى اعلى مراتب الحضارة والرقي في كل زمان ومكان من العالم",
    key: 11,
  },
  en: {
    plain: "the quick brown fox jumps over the lazy dog and then runs through the green forest toward the river where the water is cold and clear and the birds sing in the tall trees every morning of the long summer",
    key: 7,
  },
};

function FrequencyStation({ lang, solved, onSolve }: {
  lang: Lang; solved: string[]; onSolve: (a: AlphabetId) => void;
}) {
  const [alphaId, setAlphaId] = useState<AlphabetId>(lang === "ar" ? "ar" : "en");
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  const [showDetective, setShowDetective] = useState(false);
  const sample = FREQ_SAMPLES[alphaId];
  const cipher = useMemo(
    () => caesarEncrypt(sample.plain, sample.key, alphaId),
    [sample, alphaId]);
  const counts = useMemo(() => letterCounts(cipher, alphaId), [cipher, alphaId]);
  const top = useMemo(
    () => [...counts].filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, 8),
    [counts]);
  const maxPct = top[0]?.pct ?? 1;
  const cipherTop = mostCommonLetter(cipher, alphaId);
  const plainTopLetter = alphaId === "ar" ? "ا" : "e";
  const ranked = useMemo(() => rankShifts(cipher, alphaId), [cipher, alphaId]);
  const myPick = picked[alphaId] ?? null;
  const isSolved = solved.includes(alphaId);
  const expected = expectedFreq(alphaId);

  const pick = (key: number) => {
    setPicked((p) => ({ ...p, [alphaId]: key }));
    if (key === sample.key) onSolve(alphaId);
  };

  return (
    <StationShell icon={<BarChart3 className="h-5 w-5" />}
      title={L(lang, "تحليل التكرار: كسر الكندي", "Frequency Analysis: Al-Kindi's Break")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "في القرن التاسع اكتشف العالم العربي الكندي أن الحروف ليست متساوية: حرف «ا» وحده نحو ١٢٫٥٪ من أي نص عربي طويل، وحرف E نحو ١٢٫٧٪ من الإنجليزي. شفرة قيصر تنقل هذا البصمة كما هي مزاحةً — فأكثر حرف في النص المشفّر غالبًا هو «ا» أو E متنكرًا. ادرس الأعمدة، ثم جرّب كل المفاتيح واختر الفك الذي يُقرأ.",
          "In the 9th century the Arab scholar al-Kindi noticed letters are not equal: ا alone is about 12.5% of any long Arabic text, and E about 12.7% of English. A Caesar shift moves that fingerprint intact — so the commonest cipher letter is usually ا or E in disguise. Study the bars, then try every key and pick the decryption that reads as language.")}
      </p>
      <ToggleRow lang={lang} value={alphaId}
        onChange={(a) => { setAlphaId(a); setShowDetective(false); }}
        label={L(lang, "لغة الرسالة", "Message language")}
        options={[
          { id: "ar", ar: "رسالة عربية", en: "Arabic message" },
          { id: "en", ar: "رسالة إنجليزية", en: "English message" },
        ]} />
      <div className="mt-3 rounded-2xl border border-line bg-bg p-3.5">
        <p className="text-xs font-bold text-dim">
          {L(lang, "النص المشفّر المجهول المفتاح:", "The cipher text with unknown key:")}
        </p>
        <p dir="auto" className="mt-1 break-words font-display text-base font-bold leading-relaxed text-ink">
          {cipher}
        </p>
      </div>
      <p className="mt-3 text-xs font-bold text-dim">
        {L(lang, "أكثر ٨ حروف تكرارًا في النص المشفّر:", "The 8 most frequent letters in the cipher text:")}
      </p>
      <div className="mt-1.5 flex flex-col gap-1.5">
        {top.map((r) => (
          <div key={r.letter} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-center font-display text-base font-black text-ink">{r.letter}</span>
            <div className="h-4 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-4 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, (r.pct / maxPct) * 100)}%`,
                  background: cipherTop && r.letter === cipherTop.letter ? "var(--gold)" : "var(--accent)",
                }} />
            </div>
            <span className="w-14 shrink-0 text-sm font-bold text-dim">
              {fmtPct(lang, r.pct, 1)}
            </span>
          </div>
        ))}
      </div>
      {cipherTop && (
        <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
          {L(lang,
            `أكثر حرف هنا هو «${cipherTop.letter}» بنسبة ${fmtPct(lang, cipherTop.pct, 1)} — قريب من نسبة «${plainTopLetter}» الطبيعية (${fmtPct(lang, expected[plainTopLetter] ?? 0, 1)}). لو كان فعلًا «${plainTopLetter}» متنكرًا، فالمفتاح هو المسافة بينهما في الأبجدية.`,
            `The commonest letter here is “${cipherTop.letter}” at ${cipherTop.pct.toFixed(1)}% — close to the natural share of “${plainTopLetter}” (${(expected[plainTopLetter] ?? 0).toFixed(1)}%). If it really is “${plainTopLetter}” in disguise, the key is the distance between them in the alphabet.`)}
        </p>
      )}
      <p className="mt-3 text-xs font-bold text-dim">
        {L(lang,
          `القوة الغاشمة: جرّب المفاتيح الـ${fmtNum(lang, caesarKeyCount(alphaId))} كلها واضغط الفك الذي يُقرأ كلامًا حقيقيًا:`,
          `Brute force: try all ${caesarKeyCount(alphaId)} keys and tap the decryption that reads as real language:`)}
      </p>
      <div className="mt-1.5 flex flex-col gap-1.5">
        {Array.from({ length: caesarKeyCount(alphaId) }, (_, i) => i + 1).map((key) => {
          const plain = caesarDecrypt(cipher, key, alphaId);
          const isPick = myPick === key;
          const isRight = key === sample.key;
          return (
            <button key={key} type="button" onClick={() => pick(key)}
              aria-label={L(lang, `جرّب المفتاح ${fmtNum(lang, key)}`, `Try key ${key}`)}
              className="flex min-h-11 items-center gap-2 rounded-xl border-2 px-3 text-start"
              style={{
                borderColor: isPick ? (isRight ? "var(--good)" : "var(--bad)") : "var(--border)",
                background: isPick ? (isRight ? "var(--good-soft)" : "var(--bad-soft)") : "var(--bg)",
              }}>
              <span className="shrink-0 rounded-lg px-2 py-0.5 font-display text-sm font-black text-ink"
                style={{ background: "var(--surface-2)" }}>
                {fmtNum(lang, key)}
              </span>
              <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
                {plain}
              </span>
              {isPick && isRight && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              {isPick && !isRight && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
            </button>
          );
        })}
      </div>
      {myPick !== null && (
        <p className="pop-in mt-2 text-sm font-bold leading-relaxed text-ink" role="status">
          {myPick === sample.key
            ? L(lang,
                `كسرتها! المفتاح كان ${fmtNum(lang, sample.key)} — وهكذا سقطت شفرة قيصر أمام تحليل التكرار منذ ألف سنة.`,
                `Cracked it! The key was ${sample.key} — that is how the Caesar cipher fell to frequency analysis a thousand years ago.`)
            : L(lang,
                "لسه كلام مش مفهوم — جرّب مفتاحًا تاني، وبص على أكثر حرف تكرارًا.",
                "Still gibberish — try another key, and look at the most frequent letter.")}
        </p>
      )}
      {isSolved && myPick === null && (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" role="status" style={{ color: "var(--good)" }}>
          <Check className="h-4 w-4" />
          {L(lang, "الرسالة دي كسرتها قبل كده.", "You have already cracked this message.")}
        </p>
      )}
      <button type="button" aria-expanded={showDetective}
        onClick={() => setShowDetective((v) => !v)}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line bg-bg px-4 font-display text-sm font-bold text-ink">
        <BarChart3 className="h-4 w-4 text-accent" />
        {L(lang, "المحقق الآلي: ترتيب المفاتيح بمربع كاي", "The automated detective: rank keys by chi-squared")}
      </button>
      {showDetective && (
        <div className="pop-in mt-2 rounded-2xl border border-line bg-bg p-3.5">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "الكمبيوتر يقارن تكرارات كل فك مرشّح بتكرارات اللغة الطبيعية (اختبار مربع كاي — الأصغر هو الأقرب للغة الحقيقية). أفضل ٣ مفاتيح:",
              "The computer compares each candidate decryption's letter frequencies with the language's natural frequencies (the chi-squared test — smaller means closer to real language). The top 3 keys:")}
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {ranked.slice(0, 3).map((c, i) => (
              <li key={c.key} className="flex items-center gap-2 text-sm font-bold text-ink">
                <span className="shrink-0 rounded-lg px-2 py-0.5 font-display font-black"
                  style={{ background: i === 0 ? "var(--gold-soft)" : "var(--surface-2)" }}>
                  {L(lang, `مفتاح ${fmtNum(lang, c.key)}`, `Key ${c.key}`)}
                </span>
                <span className="text-dim">
                  {L(lang, `مربع كاي ${fmtNum(lang, Math.round(c.chi))}`, `chi-squared ${Math.round(c.chi)}`)}
                </span>
                <span dir="auto" className="min-w-0 flex-1 truncate">{c.plain}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-dim">
            {L(lang,
              "لاحظ الفجوة الضخمة بين الأول والثاني — بصمة اللغة لا تخطئ في نص طويل.",
              "Notice the huge gap between first and second — the language fingerprint does not miss on a long text.")}
          </p>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — secret messages to decode.
// ------------------------------------------------------------------
interface SecretRound {
  alpha: AlphabetId; plain: string; key: number;
  hintAr: string; hintEn: string;
}
const SECRET_ROUNDS: SecretRound[] = [
  {
    alpha: "ar", plain: "الكنز تحت الشجره الكبيره", key: 5,
    hintAr: "من صديقك: المفتاح إزاحة ٥", hintEn: "From your friend: the key is shift 5",
  },
  {
    alpha: "en", plain: "meet me at the library", key: 3,
    hintAr: "قيصر نفسه: إزاحة ٣", hintEn: "Caesar himself: shift 3",
  },
  {
    alpha: "ar", plain: "المفتاح في الدرج الاول", key: 9,
    hintAr: "المفتاح إزاحة ٩", hintEn: "The key is shift 9",
  },
  {
    alpha: "en", plain: "the eagle has landed", key: 13,
    hintAr: "ROT13 الشهير", hintEn: "The famous ROT13",
  },
];

function SecretStation({ lang, onScore }: {
  lang: Lang; onScore: (score: number) => void;
}) {
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const done = started && idx >= SECRET_ROUNDS.length;
  const round = SECRET_ROUNDS[idx];

  const makeOptions = (r: SecretRound): string[] => {
    const cipher = caesarEncrypt(r.plain, r.key, r.alpha);
    const size = alphabetOf(r.alpha).length;
    const wrong1 = caesarDecrypt(cipher, (r.key + 2) % size || 1, r.alpha);
    const wrong2 = caesarDecrypt(cipher, (r.key + size - 3) % size || 1, r.alpha);
    return shuffle([r.plain, wrong1, wrong2]);
  };
  const start = () => {
    setIdx(0); setPicked(null); setScore(0);
    const first = SECRET_ROUNDS[0] as SecretRound;
    setOptions(makeOptions(first));
    setStarted(true);
  };
  const pick = (opt: string) => {
    if (picked !== null || !round) return;
    setPicked(opt);
    const ok = opt === round.plain;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    window.setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      const next = SECRET_ROUNDS[nextIdx];
      if (next) setOptions(makeOptions(next));
      else onScore(nextScore);
    }, 1100);
  };

  return (
    <StationShell icon={<Mail className="h-5 w-5" />}
      title={L(lang, "الرسائل السرية", "Secret Messages")}>
      {!started && (
        <div className="pop-in mt-2 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٤ رسائل مشفّرة وصلتك — عربي وإنجليزي — ومع كل واحدة تلميح المفتاح. فكّها بذهنك أو جرّب على المنضدة فوق، واختر المعنى الصحيح.",
              "4 cipher messages have arrived — Arabic and English — each with its key hint. Decode them in your head or on the bench above, and choose the true meaning.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Mail className="h-5 w-5" /> {L(lang, "افتح الرسائل", "Open the messages")}
          </button>
        </div>
      )}
      {started && !done && round && (
        <div className="pop-in mt-2" key={idx}>
          <p className="text-sm font-bold text-dim">
            {fmtNum(lang, idx + 1)}/{fmtNum(lang, SECRET_ROUNDS.length)} · {L(lang, round.hintAr, round.hintEn)}
          </p>
          <p dir="auto" className="mt-2 break-words rounded-2xl border border-line bg-bg p-3.5 text-center font-display text-xl font-black leading-relaxed text-ink">
            {caesarEncrypt(round.plain, round.key, round.alpha)}
          </p>
          <div className="mt-3 grid gap-2">
            {options.map((opt) => {
              const isAnswer = opt === round.plain;
              const isPicked = picked === opt;
              return (
                <button key={opt} type="button" onClick={() => pick(opt)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{opt}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {done && (
        <div className="pop-in mt-2 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink" role="status">
            {L(lang,
              `فككت ${fmtNum(lang, score)} من ${fmtNum(lang, SECRET_ROUNDS.length)} رسائل`,
              `You decoded ${score} of ${SECRET_ROUNDS.length} messages`)}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "رسائل جديدة", "New messages")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — key strength: entropy, crack time, keyspace sizes.
// ------------------------------------------------------------------
const WEAKNESS_TEXT: Record<KeyWeakness, { ar: string; en: string }> = {
  short: { ar: "قصير جدًا — أقل من ٨ رموز", en: "Too short — under 8 symbols" },
  oneClass: { ar: "نوع رموز واحد فقط — نوّع: حروف كبيرة وصغيرة وأرقام ورموز", en: "Only one symbol class — mix upper, lower, digits and symbols" },
  run: { ar: "فيه تسلسل مشهور (1234 أو abcd) — أول ما يجرّبه المهاجم", en: "Contains a famous run (1234 or abcd) — the first thing an attacker tries" },
  repeat: { ar: "حرف واحد مكرر — تخمينه فوري", en: "One repeated character — guessed instantly" },
  common: { ar: "فيه كلمة مشهورة من قوائم كلمات المرور المسربة", en: "Contains a famous word from leaked-password lists" },
};
const BAND_TEXT = [
  { ar: "ضعيف جدًا", en: "Very weak" },
  { ar: "ضعيف", en: "Weak" },
  { ar: "متوسط", en: "Fair" },
  { ar: "قوي", en: "Strong" },
  { ar: "قوي جدًا", en: "Very strong" },
];

function KeyStation({ lang, onStrong, onWeak }: {
  lang: Lang; onStrong: () => void; onWeak: () => void;
}) {
  const [key, setKey] = useState("");
  const a = useMemo(() => analyseKey(key), [key]);
  const weaknesses = useMemo(() => keyWeaknesses(key), [key]);
  const band = strengthBand(a.bits);
  useEffect(() => {
    if (key.length > 0 && a.bits >= 60) onStrong();
    if (key.length > 0 && a.bits < 28) onWeak();
  }, [key, a.bits, onStrong, onWeak]);

  const spaces: { ar: string; en: string; log10: number; mine?: boolean }[] = [
    { ar: "شفرة قيصر (إنجليزي)", en: "Caesar cipher (English)", log10: Math.log10(25) },
    { ar: "رقم سري من ٤ أرقام", en: "4-digit PIN", log10: 4 },
    { ar: "شفرة الاستبدال ٢٦!", en: "Substitution cipher 26!", log10: log10Factorial(26) },
    ...(key.length > 0
      ? [{ ar: "مفتاحك التجريبي", en: "Your practice key", log10: a.keyspaceLog10, mine: true }]
      : []),
    { ar: "AES-256 الحديث", en: "Modern AES-256", log10: AES256_LOG10 },
  ];

  return (
    <StationShell icon={<KeyRound className="h-5 w-5" />}
      title={L(lang, "مختبر قوة المفتاح", "The Key Strength Lab")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "قوة أي مفتاح هي عدد الاحتمالات التي يجب على المهاجم تجربتها. كل رمز إضافي يضرب الاحتمالات في حجم مجموعة الرموز — لهذا الطول أهم من التعقيد. جرّب مفتاحًا تدريبيًا (لا تكتب كلمة مرورك الحقيقية أبدًا — التحليل يتم على جهازك فقط ولا يُحفظ ولا يُرسل).",
          "A key's strength is how many possibilities an attacker must try. Every extra symbol multiplies the possibilities by the symbol-pool size — which is why length beats complexity. Try a practice key (never type your real password — the analysis happens on your device only and is never stored or sent).")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {["1234", "password", "Tr7!kQ9#mZ2&xP"].map((preset) => (
          <button key={preset} type="button" onClick={() => setKey(preset)}
            className="min-h-10 rounded-xl border border-line bg-bg px-3 font-display text-sm font-bold text-ink">
            {preset}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="key-input">
        {L(lang, "مفتاحك التجريبي", "Your practice key")}
      </label>
      <input id="key-input" type="text" value={key} dir="auto" autoComplete="off"
        onChange={(e) => setKey(e.target.value)}
        placeholder={L(lang, "اكتب هنا…", "Type here…")}
        className="mt-1 min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 text-base text-ink" />
      {key.length > 0 && (
        <div className="pop-in mt-3">
          <div className="flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-2.5 flex-1 rounded-full"
                style={{
                  background: i <= band
                    ? band <= 1 ? "var(--bad)" : band === 2 ? "var(--gold)" : "var(--good)"
                    : "var(--surface-2)",
                }} />
            ))}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink" role="status">
            <span className="font-display font-black">{L(lang, BAND_TEXT[band]?.ar ?? "", BAND_TEXT[band]?.en ?? "")}</span>
            {L(lang,
              ` — ${fmtNum(lang, a.length)} رمزًا من مجموعة ${fmtNum(lang, a.pool)} رمزًا = ${fmtDec(lang, a.bits)} بت إنتروبيا. مهاجم يجرّب مليار تخمين في الثانية يحتاج في المتوسط ${fmtCrack(lang, a.crackSeconds)} لكسره.`,
              ` — ${a.length} symbols from a pool of ${a.pool} = ${a.bits.toFixed(1)} bits of entropy. An attacker trying a billion guesses a second needs on average ${fmtCrack(lang, a.crackSeconds)} to crack it.`)}
          </p>
          {weaknesses.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {weaknesses.map((w) => (
                <li key={w} className="flex items-start gap-1.5 text-sm font-bold" style={{ color: "var(--bad)" }}>
                  <X className="mt-0.5 h-4 w-4 shrink-0" />
                  {L(lang, WEAKNESS_TEXT[w].ar, WEAKNESS_TEXT[w].en)}
                </li>
              ))}
            </ul>
          )}
          {a.bits >= 60 && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" role="status" style={{ color: "var(--good)" }}>
              <ShieldCheck className="h-4 w-4" />
              {L(lang, "مفتاح من ٦٠ بت أو أكثر — أحسنت!", "A key of 60 bits or more — well done!")}
            </p>
          )}
        </div>
      )}
      <p className="mt-4 text-xs font-bold text-dim">
        {L(lang,
          "أحجام فضاءات المفاتيح (المقياس لوغاريتمي — كل خطوة ×١٠):",
          "Keyspace sizes (logarithmic scale — each step is ×10):")}
      </p>
      <div className="mt-1.5 flex flex-col gap-1.5">
        {spaces.map((s) => (
          <div key={s.en} className="flex items-center gap-2">
            <span className="w-32 shrink-0 text-xs font-bold text-ink">{L(lang, s.ar, s.en)}</span>
            <div className="h-4 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-4 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(2, (s.log10 / AES256_LOG10) * 100)}%`,
                  background: s.mine ? "var(--gold)" : "var(--accent)",
                }} />
            </div>
            <span className="w-20 shrink-0 text-xs font-bold text-dim" dir="ltr">
              {s.log10 < 2
                ? fmtNum(lang, Math.round(10 ** s.log10))
                : `10^${fmtNum(lang, Math.round(s.log10))}`}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          "شفرة الاستبدال تبدو عملاقة (٢٦! مفتاحًا) لكن تحليل التكرار يكسرها رغم ذلك — كبر فضاء المفاتيح وحده لا يكفي، بل يلزم أن تختفي بصمة اللغة أيضًا، وهذا ما يفعله التشفير الحديث.",
          "The substitution cipher looks gigantic (26! keys) yet frequency analysis still breaks it — a huge keyspace alone is not enough; the language fingerprint must vanish too, which is what modern encryption does.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "قيصر ورسائل الحرب", en: "Caesar and his war messages",
    bodyAr: "يروي المؤرخ سويتونيوس أن يوليوس قيصر كان يزيح حروف رسائله السرية ٣ خطوات، فتبدو كلمات بلا معنى. ابن أخيه أوغسطس استخدم إزاحة ١. الشفرة ضعيفة اليوم لأن مفاتيحها ٢٥ فقط في الإنجليزية (٢٧ في العربية) — تجربتها كلها تستغرق ثواني، كما فعلت بنفسك في محطة التكرار.",
    bodyEn: "The historian Suetonius tells us Julius Caesar shifted the letters of his secret messages by 3, so they looked like nonsense. His nephew Augustus used a shift of 1. The cipher is weak today because it has only 25 English keys (27 in Arabic) — trying them all takes seconds, as you did yourself in the frequency station.",
  },
  {
    ar: "الكندي وولادة كسر الشفرات", en: "Al-Kindi and the birth of codebreaking",
    bodyAr: "يعقوب بن إسحاق الكندي، في بغداد القرن التاسع، كتب أقدم رسالة معروفة في فك الشفرات واخترع تحليل التكرار: عدّ الحروف في النص المشفّر وقارنها بتكرارات اللغة الطبيعية. بقيت طريقته سلاح كسر الشفرات الأول نحو ألف سنة، وما زالت أول ما يتعلمه دارسو التشفير.",
    bodyEn: "Yaqub ibn Ishaq al-Kindi, in 9th-century Baghdad, wrote the oldest known treatise on deciphering and invented frequency analysis: count the cipher letters and compare them with the language's natural frequencies. His method stayed the number-one codebreaking weapon for about a thousand years, and is still the first thing cryptography students learn.",
  },
  {
    ar: "شفرة الاستبدال و٢٦! مفتاحًا", en: "Substitution and its 26! keys",
    bodyAr: "لو خلطت الأبجدية كلها عشوائيًا (كل حرف يقابله حرف آخر ثابت) فعدد المفاتيح ٢٦! أي نحو ٤×١٠^٢٦ — مستحيل تجربتها كلها. ومع ذلك يكسرها تحليل التكرار في دقائق لأن بصمة اللغة (E الأكثر، ثم T ثم A) تنتقل كما هي. الدرس: الأمان ليس عدد المفاتيح فقط.",
    bodyEn: "Shuffle the whole alphabet at random (each letter always maps to one other) and the keys number 26! — about 4×10^26, far too many to try. Yet frequency analysis breaks it in minutes because the language fingerprint (E commonest, then T, then A) carries over intact. The lesson: security is not just the number of keys.",
  },
  {
    ar: "فيجنير: الشفرة التي لا تُكسر", en: "Vigenère: the indecipherable cipher",
    bodyAr: "في القرن السادس عشر جاءت شفرة فيجنير بكلمة مفتاحية: كل حرف يُزاح بمقدار مختلف حسب حرف الكلمة المفتاحية، فلا يعود الحرف الواحد مشفّرًا بنفس الشكل كل مرة وتختفي بصمة التكرار. لُقبت «الشفرة التي لا تُكسر» وبقيت صامدة ٣٠٠ سنة حتى كسرها باباج وكاسيسكي في القرن التاسع عشر.",
    bodyEn: "In the 16th century the Vigenère cipher used a keyword: each letter shifts by a different amount depending on the keyword letter, so the same letter no longer encrypts the same way every time and the frequency fingerprint disappears. Nicknamed “the indecipherable cipher”, it stood for 300 years until Babbage and Kasiski broke it in the 19th century.",
  },
  {
    ar: "إنيجما وبلتشلي بارك", en: "Enigma and Bletchley Park",
    bodyAr: "في الحرب العالمية الثانية شفّرت ألمانيا رسائلها بآلة إنيجما ذات الدوارات، بمفاتيح تتغير مع كل حرف وفضاء مفاتيح فلكي. في بلتشلي بارك ببريطانيا قاد آلان تورينج فريقًا بنى آلات لكسرها، ويُقدَّر أن عملهم قصّر الحرب بسنتين وأنقذ ملايين الأرواح — وكان سرًا حتى السبعينيات.",
    bodyEn: "In the Second World War Germany encrypted its messages with the rotor Enigma machine, its key changing with every letter and an astronomical keyspace. At Bletchley Park in Britain, Alan Turing led a team that built machines to break it; their work is estimated to have shortened the war by two years and saved millions of lives — and stayed secret until the 1970s.",
  },
  {
    ar: "التشفير الحديث والمفتاح العام", en: "Modern encryption and the public key",
    bodyAr: "اليوم يحمي AES-256 ملفاتك بمفتاح من ٢٥٦ بت (نحو ١٠^٧٧ احتمالًا — أكثر من ذرات الكون المرئي تقريبًا)، وتختفي بصمة اللغة تمامًا. والأعجب التشفير بالمفتاح العام: مفتاح تنشره للعالم يقفل الرسائل، ومفتاح سري عندك وحدك يفتحها — به يعمل قفل HTTPS في متصفحك وبه تتكلم مع بنكك بأمان.",
    bodyEn: "Today AES-256 guards your files with a 256-bit key (about 10^77 possibilities — roughly more than the atoms in the visible universe), and the language fingerprint vanishes completely. Stranger still is public-key encryption: a key you publish to the world locks messages, and a secret key only you hold opens them — that is how the HTTPS padlock in your browser works, and how you talk to your bank safely.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang; read: number[]; onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <StationShell icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line bg-bg">
              <button type="button" aria-expanded={isOpen}
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 text-start font-display text-sm font-bold text-ink">
                <span className="flex-1">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                  {L(lang, card.bodyAr, card.bodyEn)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Final quiz — computed from the model where possible.
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, correct: QuizOption, wrong: QuizOption[]) => {
    const options = shuffle([correct, ...wrong]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(correct) });
  };
  // Computed: English Caesar encode.
  const catCipher = caesarEncrypt("CAT", 3, "en");
  add(
    "شفّر كلمة CAT بإزاحة قيصر ٣. النتيجة؟",
    "Encrypt the word CAT with a Caesar shift of 3. The result?",
    { ar: catCipher, en: catCipher },
    [
      { ar: caesarEncrypt("CAT", 2, "en"), en: caesarEncrypt("CAT", 2, "en") },
      { ar: caesarEncrypt("CAT", 5, "en"), en: caesarEncrypt("CAT", 5, "en") },
      { ar: caesarDecrypt("CAT", 3, "en"), en: caesarDecrypt("CAT", 3, "en") },
    ],
  );
  // Computed: Arabic Caesar encode.
  const qamarCipher = caesarEncrypt("قمر", 4, "ar");
  add(
    "شفّر كلمة «قمر» بإزاحة ٤ في الأبجدية العربية. النتيجة؟",
    "Encrypt the Arabic word قمر (moon) with a shift of 4. The result?",
    { ar: qamarCipher, en: qamarCipher },
    [
      { ar: caesarEncrypt("قمر", 3, "ar"), en: caesarEncrypt("قمر", 3, "ar") },
      { ar: caesarEncrypt("قمر", 6, "ar"), en: caesarEncrypt("قمر", 6, "ar") },
      { ar: caesarDecrypt("قمر", 4, "ar"), en: caesarDecrypt("قمر", 4, "ar") },
    ],
  );
  // Computed: decode KHOOR.
  const khoorPlain = caesarDecrypt("KHOOR", 3, "en");
  add(
    "وصلتك رسالة KHOOR والمفتاح إزاحة ٣. معناها؟",
    "You receive KHOOR and the key is shift 3. It means?",
    { ar: khoorPlain, en: khoorPlain },
    [
      { ar: "WORLD", en: "WORLD" },
      { ar: caesarEncrypt("KHOOR", 3, "en"), en: caesarEncrypt("KHOOR", 3, "en") },
      { ar: "GOODBYE", en: "GOODBYE" },
    ],
  );
  // Computed: Caesar key counts.
  add(
    `كم مفتاحًا مفيدًا لشفرة قيصر في الأبجدية العربية (٢٨ حرفًا)؟`,
    "How many useful Caesar keys are there in the 28-letter Arabic alphabet?",
    { ar: fmtNum("ar", caesarKeyCount("ar")), en: String(caesarKeyCount("ar")) },
    [
      { ar: "٢٨", en: "28" },
      { ar: "٢٥", en: "25" },
      { ar: "٧٨٤", en: "784" },
    ],
  );
  add(
    "ما أكثر حرف تكرارًا في النصوص الإنجليزية الطويلة؟",
    "What is the most frequent letter in long English texts?",
    { ar: "E بنحو ١٢٫٧٪", en: "E, at about 12.7%" },
    [
      { ar: "A بنحو ٢٥٪", en: "A, at about 25%" },
      { ar: "Z بنحو ١٠٪", en: "Z, at about 10%" },
      { ar: "كل الحروف متساوية", en: "All letters are equal" },
    ],
  );
  // Computed: PIN keyspace and entropy.
  const pin = analyseKey("1234");
  add(
    "رقم سري من ٤ أرقام: كم احتمالًا يجب على المهاجم تجربته في أسوأ حال؟",
    "A 4-digit PIN: how many possibilities must an attacker try in the worst case?",
    { ar: fmtNum("ar", 10 ** 4), en: (10 ** 4).toLocaleString() },
    [
      { ar: "٤٠", en: "40" },
      { ar: "٤٠٠", en: "400" },
      { ar: "مليون", en: "A million" },
    ],
  );
  add(
    `إنتروبيا الرقم السري الرباعي تقارب؟`,
    "The entropy of a 4-digit PIN is about?",
    { ar: `${fmtDec("ar", pin.bits)} بت`, en: `${pin.bits.toFixed(1)} bits` },
    [
      { ar: "٤ بت", en: "4 bits" },
      { ar: "٤٠ بت", en: "40 bits" },
      { ar: "١٢٨ بت", en: "128 bits" },
    ],
  );
  add(
    "طبّقت ROT13 على رسالة مرتين. ماذا يحدث؟",
    "You apply ROT13 to a message twice. What happens?",
    {
      ar: "ترجع الرسالة الأصلية تمامًا",
      en: "The original message returns exactly",
    },
    [
      { ar: "تتضاعف الإزاحة إلى ٢٦ وتبقى مشفّرة", en: "The shift doubles to 26 and it stays encrypted" },
      { ar: "تنعكس الحروف", en: "The letters reverse" },
      { ar: "تضيع الرسالة", en: "The message is lost" },
    ],
  );
  add(
    "من اخترع تحليل التكرار لكسر الشفرات؟",
    "Who invented frequency analysis for breaking ciphers?",
    { ar: "الكندي في بغداد القرن التاسع", en: "Al-Kindi in 9th-century Baghdad" },
    [
      { ar: "يوليوس قيصر", en: "Julius Caesar" },
      { ar: "آلان تورينج", en: "Alan Turing" },
      { ar: "ليوناردو دافنشي", en: "Leonardo da Vinci" },
    ],
  );
  add(
    "لماذا تنكسر شفرة الاستبدال رغم أن مفاتيحها ٢٦!؟",
    "Why does the substitution cipher break despite its 26! keys?",
    {
      ar: "بصمة تكرار الحروف تنتقل كما هي فيكشفها تحليل التكرار",
      en: "The letter-frequency fingerprint carries over, so frequency analysis reveals it",
    },
    [
      { ar: "لأن مفاتيحها قليلة فعلًا", en: "Because its keys are really few" },
      { ar: "لأنها لا تستخدم مفتاحًا", en: "Because it uses no key" },
      { ar: "لأن الحروف تنعكس", en: "Because the letters reverse" },
    ],
  );
  return shuffle(qs).slice(0, 8);
}

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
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
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "cryptography",
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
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
    window.setTimeout(() => {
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
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن شفرة قيصر وتحليل التكرار وقوة المفاتيح — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the Caesar cipher, frequency analysis and key strength — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <KeyRound className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.textAr, q.textEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt.en}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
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
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function CryptographyScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<CryptoStore>(() => loadStore());
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: CryptoStore) => CryptoStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };
  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <KeyRound className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الشفرات والتشفير", "Codes & Cryptography Workshop")}</span>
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
            {L(lang,
              "من رسائل قيصر الحربية إلى قفل متصفحك: شفّر بالعربي والإنجليزي، واكسر الشفرات بتحليل التكرار كما فعل الكندي قبل ألف سنة، وفكّ الرسائل السرية، وقِس قوة مفتاحك بالبتات ووقت الكسر. ادخل الورشة واكسب شارة «فاكّ الشفرات».",
              "From Caesar's war messages to your browser's padlock: encrypt in Arabic and English, break ciphers with frequency analysis as al-Kindi did a thousand years ago, decode secret messages, and measure your key's strength in bits and crack time. Enter the workshop and earn the “Code Breaker” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang,
                "شارة «فاكّ الشفرات» — خلّصت التحديات الستة كلها!",
                "The “Code Breaker” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> {L(lang, "شفرة قيصر", "Caesar cipher")}</span>
            <span className="flex items-center gap-1"><BarChart3 className="h-3.5 w-3.5" /> {L(lang, "تحليل التكرار", "Frequency analysis")}</span>
            <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {L(lang, "الرسائل السرية", "Secret messages")}</span>
            <span className="flex items-center gap-1"><KeyRound className="h-3.5 w-3.5" /> {L(lang, "قوة المفتاح", "Key strength")}</span>
            <span className="flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {L(lang, "عربي وإنجليزي", "Arabic & English")}</span>
          </p>
        </section>

        <CaesarStation lang={lang}
          onUse={(alpha, shift) => update((s) => {
            const alphabetsUsed = s.alphabetsUsed.includes(alpha)
              ? s.alphabetsUsed : [...s.alphabetsUsed, alpha];
            const shiftsTried = s.shiftsTried.includes(shift)
              ? s.shiftsTried : [...s.shiftsTried, shift];
            return alphabetsUsed === s.alphabetsUsed && shiftsTried === s.shiftsTried
              ? s : { ...s, alphabetsUsed, shiftsTried };
          })} />
        <FrequencyStation lang={lang} solved={store.freqSolved}
          onSolve={(a) => update((s) =>
            s.freqSolved.includes(a) ? s : { ...s, freqSolved: [...s.freqSolved, a] })} />
        <SecretStation lang={lang}
          onScore={(sc) => update((s) => ({ ...s, secretBest: Math.max(s.secretBest, sc) }))} />
        <KeyStation lang={lang}
          onStrong={() => update((s) => (s.strongKey ? s : { ...s, strongKey: true }))}
          onWeak={() => update((s) => (s.weakSeen ? s : { ...s, weakSeen: true }))} />
        <LearnCards lang={lang} read={store.cardsRead}
          onRead={(i) => update((s) =>
            s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] })} />
        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {fmtStr(lang, c.progress(store))}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "أقدم رسالة في فك الشفرات كتبها الكندي في بغداد قبل نحو ١٢٠٠ سنة — تحليل التكرار الذي جرّبته بنفسك اليوم وُلد هنا، في العالم العربي.",
                "The oldest treatise on deciphering was written by al-Kindi in Baghdad about 1,200 years ago — the frequency analysis you tried yourself today was born here, in the Arab world.")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
