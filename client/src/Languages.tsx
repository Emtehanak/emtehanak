// تعليم اللغات — the languages section (Batch 1 foundation,
// 2026-12-08; vocabulary keeps expanding in following batches).
//
// Eleven famous languages (English, French, German, Spanish,
// Italian, Portuguese, Russian, Turkish, Chinese, Korean, Hindi —
// Japanese deliberately excluded by the owner), each with: a full
// script chart with Arabic pronunciation, numbers, a searchable
// dictionary across 931 categories plus a per-language
// supplementary bulk dictionary (Batch 51 QUALITY-FIRST,
// 2026-12-10: Batch 50 semantically revalidated with strict
// direct-pair evidence; unreliable rows removed/replaced and no
// reliable +10,000 additions remained in any language, so exact
// unique totals are en 104920, fr 104608, de 106126, es 104231,
// it 103757, pt 102828, ru 106386, tr 100484, zh 104384,
// ko 104303, hi 84701; entries equal unique headwords exactly in
// every language, 806 phrases and 204 grammar points per
// language) (every word with Arabic meaning,
// transliteration, Arabic pronunciation, an example sentence and a
// listen button in that language's own neural voice), useful
// phrases, grammar points, writing instruction with a
// finger-tracing canvas, listening practice, and exams — a
// per-language exam (letters, vocabulary, listening, phrases and
// a dictation/writing part) plus a mixed all-languages exam, both
// paying real account points through recordChallengeResult
// (kind "languages", 2 points per correct answer). Progress and
// per-language badges persist on the device.
//
// Dictionaries download ONCE per language on first open and are
// saved on the device (Cache Storage / IndexedDB, see
// languages/index.ts): later opens are instant and dictionary
// search works offline. Opening this section downloads nothing;
// «تنزيل كل اللغات» and clear-cache live on the home cards page.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Apple, Armchair, Award, Baby, Banknote, BarChart3, Backpack, Banana, Bath, Beef, Bird, BookOpen,
Briefcase, Bug, Building, Bus, CakeSlice, Calculator, Calendar, Car, Cat, Check,
ChevronLeft, ChevronRight, Citrus, ClipboardList, Clock, Cloud, CloudRain, Code,
Coffee, Crown, Dog, DoorOpen, Droplet, Ear, Egg, Eye, File, Fish, Flame, Flower2,
Footprints, Glasses, Globe, GraduationCap, Grape, Hammer, Hand, Hash, Heart,
HeartPulse, Hotel, House, Key, Lamp, Landmark, Languages as LanguagesIcon,
Map as MapIcon, MapPin,
Milk, Moon, Mountain, NotebookPen, Palette, Pen, PenLine, Pencil,
PersonStanding, Plane,
Rabbit, RotateCcw, School, Search, Shield, Ship, Shirt, ShoppingBag,
Shapes, Smartphone, Smile, Snail,
Snowflake, Soup, Sparkles, Squirrel, Star, Stethoscope, Store, Sun, Ticket,
TrainFront, TreePine, Trophy, Type, Umbrella, Users, UtensilsCrossed,
Volume2, Watch, Waves, Wheat, Wind, Wrench, X, Zap,
CheckCircle2, Download, Trash2, WifiOff,
type LucideIcon,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import { neuralSynthesize } from "./neuralTts";
import {
CATEGORIES, DICT_INFO, LANGUAGE_METAS, LANGUAGES, PHRASE_MEANINGS,
SHARED_DOWNLOAD_BYTES, allLanguagesLoaded, clearDictCache, dictCacheStatus,
isLanguageLoaded, loadAllLanguages, loadLanguage, loadedLanguage, parseEntry,
vocabOf, type DictCacheStatus, type DictProgress, type LanguageData,
type LanguageMeta, type VocabEntry,
} from "./languages/index";
import {
MILLION_WORD, NUMBER_LANDMARKS, NUMBER_NOTES, ORDINALS, numberWord, numbersRange,
type NumberWord,
} from "./languages/numbers";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) =>
  lang === "ar" ? arDigits(String(n)) : String(n);
/** Approximate megabytes for download sizes (one decimal). */
const fmtMB = (lang: Lang, bytes: number) => {
  const mb = (bytes / 1_000_000).toFixed(1);
  return lang === "ar" ? `${arDigits(mb)} ميجا` : `${mb} MB`;
};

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
function sample<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

// ------------------------------------------------------------------
// Visual cues: one drawn icon per vocabulary meaning / category.
// ------------------------------------------------------------------
const ICONS: Record<string, LucideIcon> = {
  hand: Hand, heart: Heart, check: Check, x: X, sparkles: Sparkles, sun: Sun,
  moon: Moon, trophy: Trophy, calendar: Calendar, users: Users, baby: Baby,
  eye: Eye, ear: Ear, footprints: Footprints, smile: Smile, apple: Apple,
  droplet: Droplet, wheat: Wheat, soup: Soup, beef: Beef, fish: Fish,
  bird: Bird, egg: Egg, milk: Milk, pizza: CakeSlice, banana: Banana,
  citrus: Citrus, coffee: Coffee, cake: CakeSlice, grape: Grape,
  palette: Palette, cat: Cat, dog: Dog, rabbit: Rabbit, squirrel: Squirrel,
  snail: Snail, bug: Bug, home: House, door: DoorOpen, armchair: Armchair,
  bed: House, utensils: UtensilsCrossed, bath: Bath, key: Key, flower: Flower2,
  building: Building, lamp: Lamp, clock: Clock, book: BookOpen, pen: Pen,
  pencil: Pencil, school: School, graduation: GraduationCap, help: Search,
  notebook: NotebookPen, clipboard: ClipboardList, type: Type,
  languages: LanguagesIcon, briefcase: Briefcase, stethoscope: Stethoscope,
  wrench: Wrench, car: Car, shield: Shield, hammer: Hammer, plane: Plane,
  map: MapIcon, train: TrainFront, bus: Bus, ship: Ship, hotel: Hotel,
  ticket: Ticket, waves: Waves, mountain: Mountain, landmark: Landmark,
  store: Store, star: Star, rain: CloudRain, snow: Snowflake, wind: Wind,
  cloud: Cloud, tree: TreePine, flame: Flame, globe: Globe, shirt: Shirt,
  crown: Crown, backpack: Backpack, glasses: Glasses, watch: Watch, zap: Zap,
  umbrella: Umbrella, hash: Hash, body: PersonStanding,
  "map-pin": MapPin, "heart-pulse": HeartPulse, smartphone: Smartphone,
  "shopping-bag": ShoppingBag, banknote: Banknote, calculator: Calculator,
  chart: BarChart3, code: Code, file: File, shapes: Shapes,
};

// ------------------------------------------------------------------
// Persistent progress + badges.
// ------------------------------------------------------------------
interface LangStore {
  best: Record<string, number>;
  exams: Record<string, number>;
  mixedBest: number;
  traced: string[];
  dictation: number;
}
const STORE_KEY = "emtehanak-languages-v1";
const EMPTY_STORE: LangStore = { best: {}, exams: {}, mixedBest: 0, traced: [], dictation: 0 };
function loadStore(): LangStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<LangStore>;
    const rec = (v: unknown): Record<string, number> =>
      v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([, n]) => typeof n === "number") as [string, number][],
          )
        : {};
    return {
      best: rec(p.best), exams: rec(p.exams),
      mixedBest: typeof p.mixedBest === "number" ? p.mixedBest : 0,
      traced: Array.isArray(p.traced) ? p.traced.filter((x): x is string => typeof x === "string") : [],
      dictation: typeof p.dictation === "number" ? p.dictation : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function badgeOf(best: number | undefined): { ar: string; en: string; color: string } | null {
  if (best === undefined) return null;
  if (best >= 90) return { ar: "شارة ذهبية", en: "Gold badge", color: "#d97706" };
  if (best >= 75) return { ar: "شارة فضية", en: "Silver badge", color: "#64748b" };
  if (best >= 50) return { ar: "شارة برونزية", en: "Bronze badge", color: "#b45309" };
  return null;
}

// ------------------------------------------------------------------
// Audio: every letter/word/phrase speaks in its own language's
// neural voice through the platform chain (neuralTts). A failure is
// reported honestly — never substituted with another language's
// voice or the device synthesizer.
// ------------------------------------------------------------------
function useSpeaker() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const speak = useCallback(async (key: string, text: string, tts: LanguageData["tts"]) => {
    setFailed(false);
    setSpeakingKey(key);
    try {
      const url = await neuralSynthesize(text, tts);
      if (!url) {
        setFailed(true);
        setSpeakingKey(null);
        return;
      }
      audioRef.current?.pause();
      const el = new Audio(url);
      audioRef.current = el;
      el.onended = () => setSpeakingKey((k) => (k === key ? null : k));
      el.onerror = () => { setFailed(true); setSpeakingKey(null); };
      await el.play();
    } catch {
      setFailed(true);
      setSpeakingKey(null);
    }
  }, []);
  const stop = useCallback(() => {
    audioRef.current?.pause();
    setSpeakingKey(null);
  }, []);
  return { speak, stop, speakingKey, failed };
}

function SpeakButton({ k, text, data, speaker, label, big }: {
  k: string; text: string; data: LanguageData;
  speaker: ReturnType<typeof useSpeaker>; label: string; big?: boolean;
}) {
  const active = speaker.speakingKey === k;
  return (
    <button type="button" aria-label={label}
      onClick={(e) => { e.stopPropagation(); void speaker.speak(k, text, data.tts); }}
      className={`flex shrink-0 items-center justify-center rounded-full transition-colors ${
        big ? "h-12 w-12" : "h-9 w-9"
      } ${active ? "anim-combo" : ""}`}
      style={{
        background: active ? "var(--accent)" : "var(--accent-soft)",
        color: active ? "var(--on-accent, #fff)" : "var(--accent)",
      }}>
      <Volume2 className={big ? "h-6 w-6" : "h-4.5 w-4.5"} />
    </button>
  );
}

// ------------------------------------------------------------------
// Tracing canvas: write the letter/word with finger or mouse over a
// faint guide, then get a measured coverage score.
// ------------------------------------------------------------------
function TracingCanvas({ guide, fontFamily, lang, onScored }: {
  guide: string; fontFamily: string; lang: Lang;
  onScored?: (pct: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const SIZE = 480;

  useEffect(() => { setScore(null); clear(); }, [guide]);

  const pos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SIZE,
    };
  };
  const clear = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, SIZE, SIZE);
    setScore(null);
  };
  const evaluate = () => {
    const ink = canvasRef.current;
    if (!ink) return;
    const guideCanvas = document.createElement("canvas");
    guideCanvas.width = SIZE; guideCanvas.height = SIZE;
    const g = guideCanvas.getContext("2d");
    const ictx = ink.getContext("2d");
    if (!g || !ictx) return;
    const fontSize = guide.length <= 2 ? SIZE * 0.72 : guide.length <= 5 ? SIZE * 0.42 : SIZE * 0.26;
    g.font = `700 ${fontSize}px ${fontFamily}`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#000";
    g.fillText(guide, SIZE / 2, SIZE / 2 + fontSize * 0.04);
    const gd = g.getImageData(0, 0, SIZE, SIZE).data;
    const id = ictx.getImageData(0, 0, SIZE, SIZE).data;
    const CELL = 12, N = SIZE / CELL;
    let guideCells = 0, covered = 0, outside = 0, inkCells = 0;
    for (let cy = 0; cy < N; cy++) {
      for (let cx = 0; cx < N; cx++) {
        let hasGuide = false, hasInk = false;
        for (let y = 0; y < CELL && !(hasGuide && hasInk); y += 3) {
          for (let x = 0; x < CELL; x += 3) {
            const idx = ((cy * CELL + y) * SIZE + (cx * CELL + x)) * 4 + 3;
            if ((gd[idx] ?? 0) > 40) hasGuide = true;
            if ((id[idx] ?? 0) > 40) hasInk = true;
          }
        }
        if (hasGuide) guideCells++;
        if (hasInk) inkCells++;
        if (hasGuide && hasInk) covered++;
        if (hasInk && !hasGuide) outside++;
      }
    }
    if (guideCells === 0 || inkCells === 0) { setScore(0); return; }
    const coverage = covered / guideCells;
    const stray = outside / Math.max(1, inkCells);
    const pct = Math.max(0, Math.min(100, Math.round(coverage * 100 - stray * 35)));
    setScore(pct);
    onScored?.(pct);
  };

  return (
    <div>
      <div className="relative mx-auto w-full max-w-80 overflow-hidden rounded-3xl border border-line bg-surface"
        style={{ aspectRatio: "1 / 1" }}>
        <div aria-hidden className="absolute inset-0 flex items-center justify-center select-none"
          style={{
            fontFamily, fontWeight: 700, color: "var(--border)",
            fontSize: guide.length <= 2 ? "11rem" : guide.length <= 5 ? "6rem" : "3.4rem",
            lineHeight: 1,
          }}>
          {guide}
        </div>
        <canvas ref={canvasRef} width={SIZE} height={SIZE}
          aria-label={L(lang, `لوحة تتبع كتابة ${guide}`, `Tracing board for ${guide}`)}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={(e) => {
            drawing.current = true;
            last.current = pos(e);
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !last.current) return;
            const ctx = canvasRef.current?.getContext("2d");
            if (!ctx) return;
            const p = pos(e);
            ctx.strokeStyle = "#0e6b5c";
            ctx.lineWidth = 17;
            ctx.lineCap = "round"; ctx.lineJoin = "round";
            ctx.beginPath();
            ctx.moveTo(last.current.x, last.current.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            last.current = p;
          }}
          onPointerUp={() => { drawing.current = false; last.current = null; }}
          onPointerCancel={() => { drawing.current = false; last.current = null; }}
        />
      </div>
      <div className="mt-3 flex items-center justify-center gap-2">
        <button type="button" onClick={evaluate}
          className="rounded-full px-5 py-2.5 font-display text-sm font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "قيّم كتابتي", "Grade my writing")}
        </button>
        <button type="button" onClick={clear}
          className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "امسح", "Clear")}
        </button>
        {score !== null && (
          <span className="pop-in rounded-full px-3.5 py-2 font-display text-sm font-black"
            style={{
              background: score >= 60 ? "var(--good-soft)" : "var(--gold-soft)",
              color: score >= 60 ? "var(--good)" : "var(--gold)",
            }} role="status">
            {fmtNum(lang, score)}٪ {score >= 85
              ? L(lang, "ممتاز!", "Excellent!")
              : score >= 60 ? L(lang, "أحسنت!", "Well done!")
              : L(lang, "حاول تاني", "Try again")}
          </span>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Exams: per-language (letters, vocabulary, listening, phrases,
// dictation/writing) and a mixed all-languages exam.
// ------------------------------------------------------------------
interface ExamQ {
  kind: "letter" | "vocab" | "listen" | "phrase" | "dictation" | "identify";
  data: LanguageData;
  promptAr: string;
  promptEn: string;
  big?: string;
  speakText?: string;
  options?: string[];
  answer: string;
  explainAr: string;
  explainEn: string;
}

function optionsOf(answer: string, pool: string[], n = 4): string[] {
  const others = sample([...new Set(pool.filter((p) => p !== answer))], n - 1);
  return shuffle([answer, ...others]);
}

/** Meaning options for a word question. Real homonyms exist in the
 *  dictionary (fr la langue = language/tongue, tr ateş = fire/fever),
 *  so distractors exclude every meaning of the same written word —
 *  a question must never carry two correct answers. */
function meaningOptions(w: VocabEntry, vocab: VocabEntry[]): string[] {
  return optionsOf(
    w.meaningAr,
    vocab.filter((v) => v.word !== w.word).map((v) => v.meaningAr),
  );
}

function buildLanguageExam(data: LanguageData): ExamQ[] {
  const vocab = vocabOf(data);
  const qs: ExamQ[] = [];
  const letters = data.script.flatMap((s) => s.items).filter((it) => it[0] !== "" && it[0].length <= 3);
  for (const it of sample(letters, 3)) {
    qs.push({
      kind: "letter", data,
      promptAr: "ما نطق هذا الحرف / الرمز؟", promptEn: "How is this letter/symbol pronounced?",
      big: it[0], speakText: it[3] ?? it[0],
      options: optionsOf(it[2], letters.map((x) => x[2])),
      answer: it[2],
      explainAr: `${it[0]} يُنطق «${it[2]}» (${it[1]})${it[3] ? ` — مثال: ${it[3]} = ${it[4] ?? ""}` : ""}`,
      explainEn: `${it[0]} sounds like ${it[1]}${it[3] ? ` — e.g. ${it[3]} = ${it[4] ?? ""}` : ""}`,
    });
  }
  const words = sample(vocab, 12);
  words.slice(0, 2).forEach((w) => qs.push({
    kind: "vocab", data,
    promptAr: "ما معنى هذه الكلمة؟", promptEn: "What does this word mean?",
    big: w.word, speakText: w.word,
    options: meaningOptions(w, vocab),
    answer: w.meaningAr,
    explainAr: `${w.word} (${w.translit} — ${w.arPron}) = ${w.meaningAr}. مثال: ${w.example}`,
    explainEn: `${w.word} (${w.translit}) = ${w.meaningEn}. Example: ${w.example}`,
  }));
  words.slice(2, 4).forEach((w) => qs.push({
    kind: "vocab", data,
    promptAr: `كيف نقول «${w.meaningAr}» بـ${data.nameAr}؟`,
    promptEn: `How do you say “${w.meaningEn}” in ${data.nameEn}?`,
    options: optionsOf(w.word, vocab.map((v) => v.word)),
    answer: w.word, speakText: w.word,
    explainAr: `${w.meaningAr} = ${w.word} (${w.arPron})`,
    explainEn: `${w.meaningEn} = ${w.word} (${w.translit})`,
  }));
  words.slice(4, 7).forEach((w) => qs.push({
    kind: "listen", data,
    promptAr: "اسمع الكلمة واختر معناها", promptEn: "Listen and choose the meaning",
    speakText: w.word,
    options: meaningOptions(w, vocab),
    answer: w.meaningAr,
    explainAr: `الكلمة هي ${w.word} (${w.arPron}) = ${w.meaningAr}`,
    explainEn: `The word is ${w.word} (${w.translit}) = ${w.meaningEn}`,
  }));
  const phraseIdx = sample(PHRASE_MEANINGS.map((_, i) => i), 2);
  for (const i of phraseIdx) {
    const phrase = parseEntry(data.phrases[i] ?? "");
    const meaning = PHRASE_MEANINGS[i]!;
    qs.push({
      kind: "phrase", data,
      promptAr: "ما معنى هذه العبارة؟", promptEn: "What does this phrase mean?",
      big: phrase.word, speakText: phrase.word,
      options: optionsOf(meaning.ar, PHRASE_MEANINGS.map((p) => p.ar)),
      answer: meaning.ar,
      explainAr: `${phrase.word} = ${meaning.ar} (${phrase.arPron})`,
      explainEn: `${phrase.word} = ${meaning.en}`,
    });
  }
  words.slice(7, 9).forEach((w) => qs.push({
    kind: "dictation", data,
    promptAr: `إملاء: اسمع الكلمة واكتبها (معناها: ${w.meaningAr})`,
    promptEn: `Dictation: listen and write the word (it means: ${w.meaningEn})`,
    speakText: w.word,
    answer: w.word,
    explainAr: `الكلمة هي ${w.word} (${w.arPron}) = ${w.meaningAr}`,
    explainEn: `The word is ${w.word} (${w.translit}) = ${w.meaningEn}`,
  }));
  // Numbers: digit -> word and listen -> digit (complete 0-100 +
  // thousands, from the numbers generator).
  const numA = [13, 17, 21, 42, 58, 73, 86, 99][Math.floor(Math.random() * 8)]!;
  const numB = [120, 345, 678, 1000, 2026, 5000][Math.floor(Math.random() * 6)]!;
  const wordA = numberWord(data.id, numA);
  const wordB = numberWord(data.id, numB);
  qs.push({
    kind: "vocab", data,
    promptAr: `كيف نقول ${numA} بـ${data.nameAr}؟`,
    promptEn: `How do you say ${numA} in ${data.nameEn}?`,
    options: optionsOf(wordA.word,
      [numA + 1, numA - 1, numA + 10, numA + 2].map((v) => numberWord(data.id, v).word)),
    answer: wordA.word, speakText: wordA.word,
    explainAr: `${numA} = ${wordA.word} (${wordA.arPron})`,
    explainEn: `${numA} = ${wordA.word}`,
  });
  qs.push({
    kind: "listen", data,
    promptAr: "اسمع الرقم واختر قيمته", promptEn: "Listen and pick the number",
    speakText: wordB.word,
    options: optionsOf(String(numB),
      [numB + 10, numB - 100, numB + 1000, numB + 1].map(String)),
    answer: String(numB),
    explainAr: `الرقم هو ${numB} = ${wordB.word} (${wordB.arPron})`,
    explainEn: `The number is ${numB} = ${wordB.word}`,
  });
  return shuffle(qs);
}

function buildMixedExam(): ExamQ[] {
  const qs: ExamQ[] = [];
  const langs = sample(LANGUAGES, LANGUAGES.length);
  langs.slice(0, 5).forEach((data) => {
    const w = sample(vocabOf(data), 1)[0]!;
    qs.push({
      kind: "identify", data,
      promptAr: "هذه الكلمة من أي لغة؟", promptEn: "Which language is this word from?",
      big: w.word, speakText: w.word,
      options: optionsOf(data.nameAr, LANGUAGES.map((l) => l.nameAr)),
      answer: data.nameAr,
      explainAr: `${w.word} كلمة ${data.nameAr} ومعناها ${w.meaningAr}`,
      explainEn: `${w.word} is ${data.nameEn} for ${w.meaningEn}`,
    });
  });
  langs.slice(5, 9).forEach((data) => {
    const vocab = vocabOf(data);
    const w = sample(vocab, 1)[0]!;
    qs.push({
      kind: "vocab", data,
      promptAr: `ما معنى هذه الكلمة الـ${data.nameAr}؟`,
      promptEn: `What does this ${data.nameEn} word mean?`,
      big: w.word, speakText: w.word,
      options: meaningOptions(w, vocab),
      answer: w.meaningAr,
      explainAr: `${w.word} (${w.arPron}) = ${w.meaningAr}`,
      explainEn: `${w.word} (${w.translit}) = ${w.meaningEn}`,
    });
  });
  langs.slice(9, 11).concat(langs.slice(0, 2)).forEach((data) => {
    const vocab = vocabOf(data);
    const w = sample(vocab, 1)[0]!;
    qs.push({
      kind: "listen", data,
      promptAr: `اسمع الكلمة الـ${data.nameAr} واختر معناها`,
      promptEn: `Listen to the ${data.nameEn} word and choose its meaning`,
      speakText: w.word,
      options: meaningOptions(w, vocab),
      answer: w.meaningAr,
      explainAr: `الكلمة هي ${w.word} (${w.arPron}) = ${w.meaningAr}`,
      explainEn: `The word is ${w.word} (${w.translit}) = ${w.meaningEn}`,
    });
  });
  langs.slice(2, 4).forEach((data) => {
    const w = sample(vocabOf(data), 1)[0]!;
    qs.push({
      kind: "dictation", data,
      promptAr: `إملاء ${data.nameAr}: اسمع واكتب (معناها: ${w.meaningAr})`,
      promptEn: `${data.nameEn} dictation: listen and write (means: ${w.meaningEn})`,
      speakText: w.word,
      answer: w.word,
      explainAr: `الكلمة هي ${w.word} (${w.arPron}) = ${w.meaningAr}`,
      explainEn: `The word is ${w.word} (${w.translit}) = ${w.meaningEn}`,
    });
  });
  return shuffle(qs);
}

const normalizeAnswer = (s: string) =>
  s.trim().toLowerCase().replace(/\s+/g, " ")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[।.!?؟،,]/g, "");

/** Dictation input: build the word from letter tiles (works for
 *  every script without a foreign keyboard) or type it. */
function DictationInput({ data, answer, lang, onSubmit }: {
  data: LanguageData; answer: string; lang: Lang;
  onSubmit: (value: string) => void;
}) {
  const [built, setBuilt] = useState("");
  const [typed, setTyped] = useState("");
  const [mode, setMode] = useState<"tiles" | "type">("tiles");
  const tiles = useMemo(() => {
    const chars = [...answer];
    const pool = vocabOf(data).flatMap((v) => [...v.word])
      .filter((c) => c.trim() !== "" && !chars.includes(c));
    return shuffle([...chars, ...sample([...new Set(pool)], 5)]);
  }, [data, answer]);
  useEffect(() => { setBuilt(""); setTyped(""); }, [answer]);

  return (
    <div>
      <div className="mb-3 flex justify-center gap-2" role="tablist"
        aria-label={L(lang, "طريقة الكتابة", "Writing mode")}>
        {(["tiles", "type"] as const).map((md) => (
          <button key={md} type="button" role="tab" aria-selected={mode === md}
            onClick={() => setMode(md)}
            className="rounded-full px-4 py-2 text-sm font-bold"
            style={{
              background: mode === md ? "var(--accent)" : "var(--surface-2)",
              color: mode === md ? "var(--on-accent, #fff)" : "var(--dim)",
            }}>
            {md === "tiles" ? L(lang, "تركيب الحروف", "Letter tiles") : L(lang, "كتابة بلوحة المفاتيح", "Type it")}
          </button>
        ))}
      </div>
      {mode === "tiles" ? (
        <>
          <div dir="ltr" className="mb-3 flex min-h-14 items-center justify-center rounded-2xl border-2 border-dashed border-line px-3 py-2 text-center font-display text-2xl font-black text-ink"
            style={{ fontFamily: data.fontFamily }} aria-live="polite">
            {built || <span className="text-sm font-bold text-dim">{L(lang, "اضغط الحروف بالترتيب", "Tap the letters in order")}</span>}
          </div>
          <div dir="ltr" className="flex flex-wrap justify-center gap-1.5">
            {tiles.map((c, i) => (
              <button key={`${c}-${i}`} type="button"
                aria-label={L(lang, `حرف ${c}`, `Letter ${c}`)}
                onClick={() => setBuilt((b) => b + c)}
                className="flex h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface px-2 font-display text-lg font-black text-ink"
                style={{ fontFamily: data.fontFamily }}>
                {c === " " ? "␣" : c}
              </button>
            ))}
          </div>
          <div className="mt-3 flex justify-center gap-2">
            <button type="button" onClick={() => setBuilt((b) => [...b].slice(0, -1).join(""))}
              className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
              {L(lang, "حذف حرف", "Delete letter")}
            </button>
            <button type="button" disabled={!built} onClick={() => onSubmit(built)}
              className="rounded-full px-5 py-2 font-display text-sm font-black disabled:opacity-40"
              style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
              {L(lang, "تأكيد الإجابة", "Check answer")}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <input value={typed} onChange={(e) => setTyped(e.target.value)}
            aria-label={L(lang, "اكتب الكلمة هنا", "Type the word here")}
            placeholder={L(lang, "اكتب الكلمة هنا…", "Type the word here…")}
            dir="ltr"
            className="w-full max-w-sm rounded-2xl border border-line bg-surface px-4 py-3 text-center font-display text-xl font-bold text-ink"
            style={{ fontFamily: data.fontFamily }} />
          <button type="button" disabled={!typed.trim()} onClick={() => onSubmit(typed)}
            className="rounded-full px-5 py-2 font-display text-sm font-black disabled:opacity-40"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            {L(lang, "تأكيد الإجابة", "Check answer")}
          </button>
        </div>
      )}
    </div>
  );
}

function ExamRunner({ lang, token, title, build, onDone, speaker }: {
  lang: Lang; token: string | null; title: string;
  build: () => ExamQ[];
  onDone: (pct: number) => void;
  speaker: ReturnType<typeof useSpeaker>;
}) {
  const queryClient = useQueryClient();
  const [questions, setQuestions] = useState<ExamQ[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedAt = useRef(0);
  const recorded = useRef(false);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "", kind: "languages",
        correct: args.correct, total: args.total,
        durationSec: args.durationSec, localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(build());
    setIdx(0); setPicked(null); setCorrect(0); setAwarded(null);
    startedAt.current = Date.now();
    recorded.current = false;
  };

  const q = questions?.[idx];
  const finished = questions !== null && idx >= questions.length;

  useEffect(() => {
    if (!finished || recorded.current || !questions) return;
    recorded.current = true;
    const pct = Math.round((correct / questions.length) * 100);
    onDone(pct);
    recordM.mutate({
      correct, total: questions.length,
      durationSec: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!questions) {
    return (
      <div className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
        <Trophy className="mx-auto h-10 w-10 text-accent" />
        <h3 className="mt-2 font-display text-lg font-black text-ink">{title}</h3>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-dim">
          {L(lang,
            "امتحان حقيقي: حروف وكلمات واستماع وعبارات وإملاء كتابي. كل إجابة صحيحة بنقطتين حقيقيتين على حسابك.",
            "A real exam: letters, vocabulary, listening, phrases and written dictation. Every correct answer pays 2 real account points.")}
        </p>
        <button type="button" onClick={start}
          className="mt-4 rounded-full px-6 py-3 font-display text-base font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "ابدأ الامتحان", "Start the exam")}
        </button>
      </div>
    );
  }

  if (finished) {
    const pct = Math.round((correct / questions.length) * 100);
    const badge = badgeOf(pct);
    return (
      <div className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
        <Award className="mx-auto h-12 w-12" style={{ color: badge?.color ?? "var(--accent)" }} />
        <h3 className="mt-2 font-display text-xl font-black text-ink">
          {L(lang, "نتيجتك", "Your score")}: {fmtNum(lang, correct)}/{fmtNum(lang, questions.length)} ({fmtNum(lang, pct)}٪)
        </h3>
        {badge && (
          <p className="mt-1 font-display text-sm font-black" style={{ color: badge.color }}>
            {L(lang, badge.ar, badge.en)}
          </p>
        )}
        <p className="mt-2 text-sm font-bold text-dim" role="status">
          {awarded === null
            ? L(lang, "جارٍ إضافة النقاط…", "Adding your points…")
            : awarded > 0
              ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة على حسابك!`, `You earned ${awarded} account points!`)
              : L(lang, "لم تُضف نقاط هذه المرة — أكمل الامتحان في أكثر من ١٠ ثوانٍ لتكسب النقاط.",
                  "No points this time — take more than 10 seconds to earn them.")}
        </p>
        <button type="button" onClick={start}
          className="mt-4 rounded-full px-6 py-3 font-display text-base font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "امتحان جديد", "New exam")}
        </button>
      </div>
    );
  }

  if (!q) return null;
  const isRight = picked !== null && normalizeAnswer(picked) === normalizeAnswer(q.answer);
  const answer = (value: string) => {
    if (picked !== null) return;
    setPicked(value);
    if (normalizeAnswer(value) === normalizeAnswer(q.answer)) setCorrect((c) => c + 1);
  };

  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs font-black text-dim">
          {L(lang, "سؤال", "Question")} {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </span>
        <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
          <div className="h-2.5 rounded-full transition-all duration-300"
            style={{ width: `${(idx / questions.length) * 100}%`, background: "var(--accent)" }} />
        </div>
        <span className="text-xs font-black text-dim">
          {fmtNum(lang, correct)} {L(lang, "صح", "correct")}
        </span>
      </div>
      <p className="text-center font-display text-base font-black text-ink">
        {L(lang, q.promptAr, q.promptEn)}
      </p>
      {q.big && (
        <p dir="ltr" className="mt-2 text-center font-display text-4xl font-black text-ink"
          style={{ fontFamily: q.data.fontFamily }}>
          {q.big}
        </p>
      )}
      {q.speakText && (
        <div className="mt-3 flex justify-center">
          <SpeakButton big k={`exam-${idx}`} text={q.speakText} data={q.data} speaker={speaker}
            label={L(lang, "اسمع", "Listen")} />
        </div>
      )}
      <div className="mt-4">
        {q.kind === "dictation" && picked === null ? (
          <DictationInput data={q.data} answer={q.answer} lang={lang} onSubmit={answer} />
        ) : q.options ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {q.options.map((opt) => {
              const state = picked === null ? "idle"
                : normalizeAnswer(opt) === normalizeAnswer(q.answer) ? "right"
                : opt === picked ? "wrong" : "dim";
              return (
                <button key={opt} type="button" disabled={picked !== null}
                  onClick={() => answer(opt)}
                  className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-start font-display text-base font-bold"
                  style={{
                    borderColor: state === "right" ? "var(--good)" : state === "wrong" ? "var(--bad)" : "var(--border)",
                    background: state === "right" ? "var(--good-soft)" : state === "wrong" ? "var(--bad-soft)" : "var(--surface)",
                    color: "var(--text)", opacity: state === "dim" ? 0.55 : 1,
                    fontFamily: q.data.fontFamily,
                  }}>
                  <span>{opt}</span>
                  {state === "right" && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                  {state === "wrong" && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {picked !== null && (
        <div className="pop-in mt-4 rounded-2xl p-3.5" role="status"
          style={{ background: isRight ? "var(--good-soft)" : "var(--bad-soft)" }}>
          <p className="font-display text-sm font-black text-ink">
            {isRight ? L(lang, "إجابة صحيحة!", "Correct!") : L(lang, "إجابة خاطئة", "Not quite")}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-ink">
            {L(lang, q.explainAr, q.explainEn)}
          </p>
          <button type="button"
            onClick={() => { setPicked(null); setIdx((i) => i + 1); }}
            className="mt-3 rounded-full px-5 py-2.5 font-display text-sm font-black"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            {idx + 1 >= questions.length
              ? L(lang, "عرض النتيجة", "See result")
              : L(lang, "السؤال التالي", "Next question")}
          </button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Numbers tab (2026-12-27): EVERY number 0-100 individually, the
// hundreds/thousands/millions pattern, an explorer for any number
// 0-999,999 with place-value decomposition, ordinals 1-10, counting
// aloud, and a 10-question numbers quiz paying real points.
// ------------------------------------------------------------------
function NumberCard({ lang, data, speaker, n, label }: {
  lang: Lang; data: LanguageData; speaker: ReturnType<typeof useSpeaker>;
  n: NumberWord; label?: string;
}) {
  return (
    <button type="button"
      aria-label={L(lang, `اسمع الرقم ${n.value}: ${n.word}`, `Hear number ${n.value}: ${n.word}`)}
      onClick={() => void speaker.speak(`num-${n.value}`, n.word, data.tts)}
      className="flex items-center gap-2.5 rounded-2xl border border-line px-3 py-2.5 text-start"
      style={{
        background: speaker.speakingKey === `num-${n.value}`
          ? "var(--accent-soft)" : "var(--surface)",
      }}>
      <span className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full px-1.5 font-display text-sm font-black"
        style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
        {label ?? fmtNum(lang, n.value)}
      </span>
      <span className="min-w-0 flex-1">
        <span dir="ltr" className="block truncate text-start font-display text-base font-black text-ink"
          style={{ fontFamily: data.fontFamily }}>{n.word}</span>
        <span className="block truncate text-xs font-bold text-dim">
          {n.translit ? <><span dir="ltr">{n.translit}</span> · </> : null}{n.arPron}
          {n.native && (
            <> · {L(lang, "بالكوري الأصلي", "native")}:{" "}
              <span dir="ltr" style={{ fontFamily: data.fontFamily }}>{n.native.word}</span>{" "}
              ({n.native.arPron})</>
          )}
        </span>
      </span>
      <Volume2 className="h-4 w-4 shrink-0 text-accent" />
    </button>
  );
}

interface NumQuizQ {
  value: number;
  mode: "hear" | "digit" | "word";
  options: string[];
  answer: string;
}
function buildNumbersQuiz(data: LanguageData): NumQuizQ[] {
  const ranges: [number, number][] = [
    [0, 20], [0, 20], [11, 30], [21, 60], [21, 100],
    [51, 100], [100, 900], [101, 999], [1000, 9999], [10000, 999999],
  ];
  const modes: NumQuizQ["mode"][] = [
    "hear", "digit", "word", "digit", "hear", "word", "digit", "hear", "word", "digit",
  ];
  return ranges.map(([lo, hi], i) => {
    const value = lo + Math.floor(Math.random() * (hi - lo + 1));
    const mode = modes[i]!;
    const word = numberWord(data.id, value).word;
    const distract = new Set<number>();
    while (distract.size < 3) {
      const delta = [1, -1, 2, -2, 10, -10, 100, -100][Math.floor(Math.random() * 8)]!;
      const cand = value + delta * (value >= 10000 ? 100 : value >= 1000 ? 10 : 1);
      if (cand >= 0 && cand !== value && cand <= 999999) distract.add(cand);
    }
    const values = shuffle([value, ...distract]);
    return mode === "digit"
      ? { value, mode, answer: word, options: values.map((v) => numberWord(data.id, v).word) }
      : { value, mode, answer: String(value), options: values.map(String) };
  });
}

function NumbersQuiz({ lang, data, speaker, token }: {
  lang: Lang; data: LanguageData; speaker: ReturnType<typeof useSpeaker>;
  token: string | null;
}) {
  const queryClient = useQueryClient();
  const [questions, setQuestions] = useState<NumQuizQ[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedAt = useRef(0);
  const recorded = useRef(false);
  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "", kind: "languages",
        correct: args.correct, total: args.total,
        durationSec: args.durationSec, localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });
  const start = () => {
    setQuestions(buildNumbersQuiz(data));
    setIdx(0); setPicked(null); setCorrect(0); setAwarded(null);
    startedAt.current = Date.now();
    recorded.current = false;
  };
  const q = questions?.[idx];
  const finished = questions !== null && idx >= questions.length;
  useEffect(() => {
    if (!finished || recorded.current || !questions) return;
    recorded.current = true;
    recordM.mutate({
      correct, total: questions.length,
      durationSec: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!questions) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
        <Hash className="mx-auto h-10 w-10 text-accent" />
        <h2 className="mt-2 font-display text-lg font-black text-ink">
          {L(lang, "تحدي الأرقام", "Numbers Challenge")}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-dim">
          {L(lang,
            "١٠ أسئلة بتكبر معاك: من ٠ لحد مئات الآلاف — اسمع الرقم واختاره، أو شوف الرقم واختار كلمته. كل إجابة صحيحة بنقطتين حقيقيتين.",
            "10 questions that grow with you: from 0 to hundreds of thousands — hear a number and pick it, or see a digit and pick its word. Every correct answer pays 2 real points.")}
        </p>
        <button type="button" onClick={start}
          className="mt-4 rounded-full px-6 py-3 font-display text-base font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "ابدأ تحدي الأرقام", "Start the numbers challenge")}
        </button>
      </section>
    );
  }
  if (finished) {
    return (
      <section className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
        <Award className="mx-auto h-12 w-12 text-accent" />
        <h2 className="mt-2 font-display text-xl font-black text-ink">
          {L(lang, "نتيجتك في الأرقام", "Your numbers score")}:{" "}
          {fmtNum(lang, correct)}/{fmtNum(lang, questions.length)}
        </h2>
        <p className="mt-2 text-sm font-bold text-dim" role="status">
          {awarded === null
            ? L(lang, "جارٍ إضافة النقاط…", "Adding your points…")
            : awarded > 0
              ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة على حسابك!`, `You earned ${awarded} account points!`)
              : L(lang, "لم تُضف نقاط هذه المرة — أكمل التحدي في أكثر من ١٠ ثوانٍ لتكسب النقاط.",
                  "No points this time — take more than 10 seconds to earn them.")}
        </p>
        <button type="button" onClick={start}
          className="mt-4 rounded-full px-6 py-3 font-display text-base font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "تحدٍّ جديد", "New challenge")}
        </button>
      </section>
    );
  }
  if (!q) return null;
  const nw = numberWord(data.id, q.value);
  const isRight = picked !== null && picked === q.answer;
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs font-black text-dim">
          {L(lang, "سؤال", "Question")} {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </span>
        <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
          <div className="h-2.5 rounded-full transition-all duration-300"
            style={{ width: `${(idx / questions.length) * 100}%`, background: "var(--accent)" }} />
        </div>
        <span className="text-xs font-black text-dim">
          {fmtNum(lang, correct)} {L(lang, "صح", "correct")}
        </span>
      </div>
      <p className="text-center font-display text-base font-black text-ink">
        {q.mode === "hear"
          ? L(lang, "اسمع الرقم واختر قيمته", "Listen and pick the number")
          : q.mode === "digit"
            ? L(lang, `كيف نقول ${fmtNum(lang, q.value)} بـ${data.nameAr}؟`,
                `How do you say ${q.value} in ${data.nameEn}?`)
            : L(lang, "ما قيمة هذا الرقم؟", "What number is this?")}
      </p>
      {q.mode === "word" && (
        <p dir="ltr" className="mt-2 text-center font-display text-3xl font-black text-ink"
          style={{ fontFamily: data.fontFamily }}>{nw.word}</p>
      )}
      {(q.mode === "hear" || picked !== null) && (
        <div className="mt-3 flex justify-center">
          <SpeakButton big k={`numquiz-${idx}`} text={nw.word} data={data} speaker={speaker}
            label={L(lang, "اسمع الرقم", "Hear the number")} />
        </div>
      )}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {q.options.map((opt) => {
          const state = picked === null ? "idle"
            : opt === q.answer ? "right" : opt === picked ? "wrong" : "dim";
          return (
            <button key={opt} type="button" disabled={picked !== null}
              onClick={() => {
                setPicked(opt);
                if (opt === q.answer) setCorrect((c) => c + 1);
              }}
              className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-start font-display text-base font-bold"
              style={{
                borderColor: state === "right" ? "var(--good)" : state === "wrong" ? "var(--bad)" : "var(--border)",
                background: state === "right" ? "var(--good-soft)" : state === "wrong" ? "var(--bad-soft)" : "var(--surface)",
                color: "var(--text)", opacity: state === "dim" ? 0.55 : 1,
                fontFamily: data.fontFamily,
              }}>
              <span dir="ltr">{q.mode === "digit" ? opt : fmtNum(lang, Number(opt))}</span>
              {state === "right" && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
              {state === "wrong" && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="pop-in mt-4 rounded-2xl p-3.5" role="status"
          style={{ background: isRight ? "var(--good-soft)" : "var(--bad-soft)" }}>
          <p className="font-display text-sm font-black text-ink">
            {isRight ? L(lang, "إجابة صحيحة!", "Correct!") : L(lang, "إجابة خاطئة", "Not quite")}
            {" — "}{fmtNum(lang, q.value)} ={" "}
            <span dir="ltr" style={{ fontFamily: data.fontFamily }}>{nw.word}</span>{" "}
            ({nw.arPron})
          </p>
          <button type="button"
            onClick={() => { setPicked(null); setIdx((i) => i + 1); }}
            className="mt-3 rounded-full px-5 py-2.5 font-display text-sm font-black"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            {idx + 1 >= questions.length
              ? L(lang, "عرض النتيجة", "See result")
              : L(lang, "السؤال التالي", "Next question")}
          </button>
        </div>
      )}
    </section>
  );
}

type NumRange = "all" | "0-20" | "21-50" | "51-100" | "big" | "ordinal";
function NumbersTab({ lang, data, speaker, token }: {
  lang: Lang; data: LanguageData; speaker: ReturnType<typeof useSpeaker>;
  token: string | null;
}) {
  const [range, setRange] = useState<NumRange>("all");
  const [typed, setTyped] = useState("42");
  const parsed = Math.max(0, Math.min(999999,
    Math.floor(Number(typed.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))) || 0)));
  const explored = numberWord(data.id, parsed);
  const places = [100000, 10000, 1000, 100, 10, 1]
    .map((place) => Math.floor(parsed / place) % 10 * place)
    .filter((v) => v > 0);
  const note = NUMBER_NOTES[data.id];
  const ranges: { id: NumRange; ar: string; en: string }[] = [
    { id: "all", ar: "٠ – ١٠٠ كلها", en: "All 0-100" },
    { id: "0-20", ar: "٠ – ٢٠", en: "0-20" },
    { id: "21-50", ar: "٢١ – ٥٠", en: "21-50" },
    { id: "51-100", ar: "٥١ – ١٠٠", en: "51-100" },
    { id: "big", ar: "المئات والآلاف", en: "Hundreds & thousands" },
    { id: "ordinal", ar: "الترتيبية", en: "Ordinals" },
  ];
  const grid: NumberWord[] =
    range === "all" ? numbersRange(data.id, 0, 100)
    : range === "0-20" ? numbersRange(data.id, 0, 20)
    : range === "21-50" ? numbersRange(data.id, 21, 50)
    : range === "51-100" ? numbersRange(data.id, 51, 100)
    : range === "big" ? NUMBER_LANDMARKS.map((v) => numberWord(data.id, v))
    : [];
  const million = MILLION_WORD[data.id];

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
          <Hash className="h-5 w-5 text-accent" />
          {L(lang, `الأرقام بـ${data.nameAr} — كاملة من ٠ إلى ١٠٠`, `Numbers in ${data.nameEn} — complete, 0 to 100`)}
        </h2>
        {note && (
          <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, note.ar, note.en)}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button"
            onClick={() => void speaker.speak("count-20",
              numbersRange(data.id, 0, 20).map((n) => n.word).join(", "), data.tts)}
            className="flex items-center gap-1.5 rounded-full px-4 py-2.5 font-display text-sm font-black"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            <Volume2 className="h-4 w-4" />
            {L(lang, "عدّ معي من ٠ إلى ٢٠", "Count with me 0-20")}
          </button>
          <button type="button"
            onClick={() => void speaker.speak("count-100",
              numbersRange(data.id, 0, 100).map((n) => n.word).join(", "), data.tts)}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 font-display text-sm font-black text-ink">
            <Volume2 className="h-4 w-4 text-accent" />
            {L(lang, "العدّ كاملًا حتى ١٠٠", "Full count to 100")}
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm"
        aria-label={L(lang, "مستكشف الأرقام", "Number explorer")}>
        <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
          <Search className="h-5 w-5 text-accent" />
          {L(lang, "مستكشف الأرقام — اكتب أي رقم", "Number explorer — type any number")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang,
            "من ٠ إلى ٩٩٩٩٩٩: اكتب الرقم وشوفه مكتوبًا بالحروف مع نطقه بالعربي واسمعه بصوت اللغة.",
            "From 0 to 999,999: type a number and see it written out with its Arabic pronunciation, and hear it in the language's voice.")}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" aria-label={L(lang, "إنقاص الرقم", "Decrease the number")}
            onClick={() => setTyped(String(Math.max(0, parsed - 1)))}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-xl font-black text-ink">
            −
          </button>
          <input value={typed} inputMode="numeric" dir="ltr"
            aria-label={L(lang, "اكتب رقمًا من ٠ إلى ٩٩٩٩٩٩", "Type a number from 0 to 999999")}
            onChange={(e) => setTyped(e.target.value.replace(/[^0-9٠-٩]/g, "").slice(0, 6))}
            className="min-h-12 w-full min-w-0 rounded-2xl border border-line bg-surface px-4 text-center font-display text-2xl font-black text-ink outline-none" />
          <button type="button" aria-label={L(lang, "زيادة الرقم", "Increase the number")}
            onClick={() => setTyped(String(Math.min(999999, parsed + 1)))}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-xl font-black text-ink">
            +
          </button>
          <button type="button" aria-label={L(lang, "رقم عشوائي", "Random number")}
            onClick={() => setTyped(String(Math.floor(Math.random() * 1000000)))}
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-full px-4 font-display text-sm font-black"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <Sparkles className="h-4 w-4" />
            {L(lang, "عشوائي", "Random")}
          </button>
        </div>
        <div className="pop-in mt-3 rounded-2xl p-4 text-center" style={{ background: "var(--surface-2)" }}
          role="status" aria-live="polite">
          <p className="font-display text-sm font-black text-dim">{fmtNum(lang, parsed)}</p>
          <p dir="ltr" className="mt-1 font-display text-3xl font-black leading-snug text-ink"
            style={{ fontFamily: data.fontFamily }}>{explored.word}</p>
          <p className="mt-1 text-sm font-bold text-dim">
            {explored.translit && <><span dir="ltr">{explored.translit}</span> · </>}
            {explored.arPron}
          </p>
          {explored.native && (
            <p className="mt-1 text-sm font-bold text-dim">
              {L(lang, "وبالكوري الأصلي (لعدّ الأشياء)", "Native Korean (for counting things)")}:{" "}
              <span dir="ltr" className="font-display font-black text-ink"
                style={{ fontFamily: data.fontFamily }}>{explored.native.word}</span>{" "}
              ({explored.native.arPron})
            </p>
          )}
          <div className="mt-3 flex justify-center">
            <SpeakButton big k={`explore-${parsed}`} text={explored.word} data={data}
              speaker={speaker} label={L(lang, `اسمع الرقم ${parsed}`, `Hear number ${parsed}`)} />
          </div>
          {places.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-xs font-black text-dim">
                {L(lang, "تفكيكه بالمنازل:", "Place values:")}
              </span>
              {places.map((v) => (
                <button key={v} type="button"
                  aria-label={L(lang, `اسمع ${v}`, `Hear ${v}`)}
                  onClick={() => void speaker.speak(`place-${v}`, numberWord(data.id, v).word, data.tts)}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-black text-ink">
                  {fmtNum(lang, v)} ={" "}
                  <span dir="ltr" style={{ fontFamily: data.fontFamily }}>
                    {numberWord(data.id, v).word}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
        aria-label={L(lang, "نطاقات الأرقام", "Number ranges")}>
        {ranges.map((r) => (
          <button key={r.id} type="button" onClick={() => setRange(r.id)}
            aria-pressed={range === r.id}
            className="shrink-0 rounded-full px-3.5 py-2 font-display text-sm font-black"
            style={{
              background: range === r.id ? "var(--accent)" : "var(--surface-2)",
              color: range === r.id ? "var(--on-accent, #fff)" : "var(--dim)",
            }}>
            {L(lang, r.ar, r.en)}
          </button>
        ))}
      </nav>

      {range === "ordinal" ? (
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="font-display text-base font-black text-ink">
            {L(lang, "الأعداد الترتيبية: الأول، الثاني…", "Ordinal numbers: first, second…")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(ORDINALS[data.id] ?? []).map(([word, arPron], i) => (
              <NumberCard key={word} lang={lang} data={data} speaker={speaker}
                n={{ value: i + 1, word, arPron }}
                label={`${fmtNum(lang, i + 1)}${lang === "ar" ? "" : ["st", "nd", "rd"][i] ?? "th"}`} />
            ))}
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {grid.map((n) => (
              <NumberCard key={n.value} lang={lang} data={data} speaker={speaker} n={n} />
            ))}
            {range === "big" && million && (
              <NumberCard lang={lang} data={data} speaker={speaker}
                n={{ value: 1000000, word: million.word, arPron: million.arPron }}
                label={fmtNum(lang, 1000000)} />
            )}
          </div>
          {range === "big" && (
            <p className="mt-3 text-sm leading-relaxed text-dim">
              {L(lang,
                "أي رقم بين دول؟ اكتبه في المستكشف فوق — بيتركّب من نفس القطع: مئات + عشرات + آحاد، وآلاف فوقها.",
                "Any number in between? Type it in the explorer above — it is built from the same pieces: hundreds + tens + units, with thousands on top.")}
            </p>
          )}
        </section>
      )}

      <NumbersQuiz lang={lang} data={data} speaker={speaker} token={token} />
    </div>
  );
}

// ------------------------------------------------------------------
// Main screen.
// ------------------------------------------------------------------
type Tab = "letters" | "numbers" | "vocab" | "phrases" | "grammar" | "writing" | "listening" | "exam";

export function LanguagesScreen({ lang, theme, onToggleTheme, token, onClose, initialView }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
  initialView?: "home" | "mixed";
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const speaker = useSpeaker();
  const [store, setStore] = useState<LangStore>(() => loadStore());
  const [selected, setSelected] = useState<LanguageData | null>(null);
  const [tab, setTab] = useState<Tab>("letters");
  const [mixedOpen, setMixedOpen] = useState(initialView === "mixed");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("greetings");
  const [traceGlyph, setTraceGlyph] = useState<string | null>(null);
  const [listenSeed, setListenSeed] = useState(0);
  const [listenPicked, setListenPicked] = useState<string | null>(null);
  const [listenScore, setListenScore] = useState({ right: 0, total: 0 });
  const [dictSeed, setDictSeed] = useState(0);
  const [dictResult, setDictResult] = useState<boolean | null>(null);
  // Local dictionary cache state: which languages are saved on
  // this device, and any in-flight first-time download.
  const [cacheStatus, setCacheStatus] = useState<Record<string, DictCacheStatus>>({});
  const [downloading, setDownloading] = useState<
    { id: string; progress: DictProgress | null } | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [storageNote, setStorageNote] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const refreshCacheStatus = useCallback(() => {
    dictCacheStatus().then(setCacheStatus).catch(() => { /* status is best-effort */ });
  }, []);
  useEffect(() => { refreshCacheStatus(); }, [refreshCacheStatus]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, [selected, mixedOpen]);

  const update = (fn: (s: LangStore) => LangStore) => {
    setStore((prev) => {
      const next = fn(prev);
      try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* full/blocked */ }
      return next;
    });
  };

  const totalWords = LANGUAGE_METAS.reduce((n, m) => n + (DICT_INFO[m.id]?.vocab ?? 0), 0);
  const totalUnique = LANGUAGE_METAS.reduce((n, m) => n + (DICT_INFO[m.id]?.uniqueHeadwords ?? 0), 0);
  const examsDone = Object.keys(store.best).length;
  const cachedCount = LANGUAGE_METAS.filter((m) => cacheStatus[m.id]?.cached).length;
  const totalDownloadBytes =
    LANGUAGE_METAS.reduce((n, m) => n + (DICT_INFO[m.id]?.downloadBytes ?? 0), 0)
    + SHARED_DOWNLOAD_BYTES;

  const enterLanguage = (data: LanguageData) => {
    setSelected(data);
    setTab("letters");
    setSearch("");
    setCategory("greetings");
    setTraceGlyph(null);
    setListenPicked(null);
    setDictResult(null);
    speaker.stop();
  };

  /** Open a language: instant from the device cache/memory when it
   *  was downloaded before; otherwise download it once (progress
   *  screen) and save it on the device for every later open. */
  const openLanguage = (meta: LanguageMeta) => {
    setDownloadError(null);
    setStorageNote(null);
    const ready = loadedLanguage(meta.id);
    if (ready) { enterLanguage(ready); return; }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setDownloading({ id: meta.id, progress: null });
    loadLanguage(meta.id, (progress) => {
      setDownloading((d) => (d && d.id === meta.id ? { id: meta.id, progress } : d));
    }, ctrl.signal)
      .then((res) => {
        setDownloading(null);
        refreshCacheStatus();
        if (!res.stored) {
          setStorageNote(L(lang,
            "اشتغل القاموس، لكن الجهاز رفض حفظه (مساحة ممتلئة أو تخزين محظور) — سيُحمّل مرة أخرى في الزيارة القادمة.",
            "The dictionary works, but the device refused to save it (full storage or blocked) — it will download again next visit."));
        }
        enterLanguage(res.data);
      })
      .catch((e: unknown) => {
        setDownloading(null);
        refreshCacheStatus();
        if ((e as { name?: string })?.name === "AbortError") return;
        setDownloadError(meta.id);
      });
  };

  /** «تنزيل كل اللغات»: sequential, cancellable, explicit only. */
  const downloadAll = () => {
    setDownloadError(null);
    setStorageNote(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setDownloading({ id: "all", progress: null });
    loadAllLanguages((progress) => {
      setDownloading((d) => (d && d.id === "all" ? { id: "all", progress } : d));
    }, ctrl.signal)
      .then((results) => {
        setDownloading(null);
        refreshCacheStatus();
        if (results.some((r) => !r.stored)) {
          setStorageNote(L(lang,
            "بعض القواميس لم تُحفظ على الجهاز (مساحة ممتلئة أو تخزين محظور) — ستُحمّل مرة أخرى عند الحاجة.",
            "Some dictionaries could not be saved on the device (full storage or blocked) — they will download again when needed."));
        }
      })
      .catch((e: unknown) => {
        setDownloading(null);
        refreshCacheStatus();
        if ((e as { name?: string })?.name === "AbortError") return;
        setDownloadError("all");
      });
  };

  const cancelDownload = () => { abortRef.current?.abort(); };

  const clearCache = () => {
    setClearing(true);
    clearDictCache()
      .then(() => {
        setConfirmClear(false);
        setSelected(null);
        refreshCacheStatus();
      })
      .catch(() => { /* indicators refresh below either way */ })
      .finally(() => { setClearing(false); refreshCacheStatus(); });
  };

  const header = (title: string, onBack: () => void) => (
    <header className="flex items-center gap-2 py-3">
      <button type="button" onClick={onBack} aria-label={t(lang, "back")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
        <BackIcon className="h-5 w-5" />
      </button>
      <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
        <LanguagesIcon className="h-5 w-5 shrink-0 text-accent" />
        <span className="truncate">{title}</span>
      </h1>
      <button type="button" onClick={onToggleTheme}
        aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
        {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </header>
  );

  const audioNote = speaker.failed && (
    <p className="rounded-2xl p-3 text-sm font-bold text-ink" role="alert"
      style={{ background: "var(--gold-soft)" }}>
      {L(lang,
        "الصوت غير متاح الآن لهذه اللغة — تحقق من الاتصال وحاول مرة أخرى. لن تسمع نطقًا بلغة أخرى بدلًا منها.",
        "Audio is unavailable for this language right now — check your connection and try again. You will never hear another language's voice instead.")}
    </p>
  );

  // First-time download progress (per language, or download-all).
  // Cached languages never see this screen: they open instantly
  // from the device, online or offline.
  if (downloading) {
    const prog = downloading.progress;
    const meta = LANGUAGE_METAS.find((m) => m.id === (prog?.langId ?? downloading.id));
    const pct = prog && prog.totalBytes > 0
      ? Math.min(100, Math.round((prog.loadedBytes / prog.totalBytes) * 100))
      : 0;
    const approxBytes = meta
      ? (DICT_INFO[meta.id]?.downloadBytes ?? 0) + SHARED_DOWNLOAD_BYTES
      : totalDownloadBytes;
    const fromDevice = prog?.phase === "cache";
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        {header(L(lang, "تعليم اللغات", "Learn Languages"), cancelDownload)}
        <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm"
          role="status" aria-live="polite">
          <Download className="mx-auto h-10 w-10 text-accent" />
          <h2 className="mt-2 font-display text-lg font-black text-ink">
            {downloading.id === "all"
              ? L(lang, "جارٍ تنزيل كل اللغات…", "Downloading all languages…")
              : fromDevice
                ? L(lang, `جارٍ فتح قاموس ${meta?.nameAr ?? ""} من جهازك…`,
                    `Opening the ${meta?.nameEn ?? ""} dictionary from your device…`)
                : L(lang, `جارٍ تنزيل قاموس ${meta?.nameAr ?? ""}…`,
                    `Downloading the ${meta?.nameEn ?? ""} dictionary…`)}
          </h2>
          {downloading.id === "all" && prog && meta && (
            <p className="mt-1 text-sm font-bold text-dim">
              {L(lang, meta.nameAr, meta.nameEn)} · {fmtNum(lang, prog.langIndex + 1)}/{fmtNum(lang, prog.langCount)}
            </p>
          )}
          <div className="mx-auto mt-4 h-3.5 w-full max-w-md overflow-hidden rounded-full"
            style={{ background: "var(--surface-2)" }}
            role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
            aria-label={L(lang, "تقدم التنزيل", "Download progress")}>
            <div className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(pct, 2)}%`, background: "var(--accent)" }} />
          </div>
          <p className="mt-2 font-display text-base font-black text-ink">
            {fmtNum(lang, pct)}٪
            {!fromDevice && prog?.phase !== "parse" && (
              <span className="text-sm font-bold text-dim">
                {" "}· {fmtMB(lang, (pct / 100) * approxBytes)} / {fmtMB(lang, approxBytes)}
              </span>
            )}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-dim">
            {prog?.phase === "parse"
              ? L(lang, "جارٍ تجهيز القاموس…", "Preparing the dictionary…")
              : fromDevice
                ? L(lang, "القاموس محفوظ على جهازك، فلا حاجة للاتصال.",
                    "The dictionary is saved on your device, so no connection is needed.")
                : L(lang,
                    "التنزيل يحدث مرة واحدة فقط: بعدها يُحفظ القاموس على جهازك ويفتح فورًا كل مرة، ويعمل البحث فيه حتى بدون نت.",
                    "This download happens only once: afterwards the dictionary is saved on your device, opens instantly every time, and search works even offline.")}
          </p>
          <button type="button" onClick={cancelDownload}
            className="mt-4 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-bold text-ink">
            {L(lang, "إلغاء التنزيل", "Cancel download")}
          </button>
        </section>
      </main>
    );
  }

  const downloadErrorNote = downloadError && (
    <section className="rounded-3xl border border-line p-4 shadow-sm" role="alert"
      style={{ background: "var(--gold-soft)" }}>
      <p className="flex items-start gap-2 text-sm font-bold leading-relaxed text-ink">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0" />
        {L(lang,
          "تعذر تنزيل القاموس — تحقق من الاتصال وحاول مرة أخرى. القواميس المحمّلة على جهازك من قبل تعمل بدون نت.",
          "Could not download the dictionary — check your connection and try again. Dictionaries already saved on your device work offline.")}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button"
          onClick={() => {
            const id = downloadError;
            setDownloadError(null);
            if (id === "all") downloadAll();
            else {
              const meta = LANGUAGE_METAS.find((m) => m.id === id);
              if (meta) openLanguage(meta);
            }
          }}
          className="rounded-full px-5 py-2.5 font-display text-sm font-black"
          style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
          {L(lang, "حاول مرة أخرى", "Try again")}
        </button>
        <button type="button" onClick={() => setDownloadError(null)}
          className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
          {L(lang, "إغلاق", "Dismiss")}
        </button>
      </div>
    </section>
  );

  // ---------------- mixed exam page ----------------
  if (mixedOpen) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        {header(L(lang, "امتحان اللغات المختلط", "Mixed Languages Exam"), () => setMixedOpen(false))}
        <div className="flex flex-col gap-4">
          {audioNote}
          {downloadErrorNote}
          {allLanguagesLoaded() ? (
            <ExamRunner lang={lang} token={token} speaker={speaker}
              title={L(lang, "امتحان كل اللغات", "All-Languages Exam")}
              build={buildMixedExam}
              onDone={(pct) => update((s) => ({ ...s, mixedBest: Math.max(s.mixedBest, pct) }))} />
          ) : (
            <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
              <Trophy className="mx-auto h-10 w-10 text-accent" />
              <h2 className="mt-2 font-display text-lg font-black text-ink">
                {L(lang, "امتحان كل اللغات", "All-Languages Exam")}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-dim">
                {L(lang,
                  `هذا الامتحان يسأل من اللغات الإحدى عشرة كلها، فيحتاج قواميسها على جهازك (${fmtNum(lang, cachedCount)}/${fmtNum(lang, LANGUAGE_METAS.length)} محمّلة الآن). التنزيل مرة واحدة فقط، وبعدها يعمل الامتحان والبحث بدون نت.`,
                  `This exam asks from all eleven languages, so it needs their dictionaries on your device (${cachedCount}/${LANGUAGE_METAS.length} downloaded now). It downloads once; afterwards the exam and search work offline.`)}
              </p>
              <button type="button" onClick={downloadAll}
                className="mt-4 inline-flex items-center gap-2 rounded-full px-6 py-3 font-display text-base font-black"
                style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                <Download className="h-5 w-5" />
                {L(lang, `تنزيل كل اللغات (${fmtMB(lang, totalDownloadBytes)})`,
                  `Download all languages (${fmtMB(lang, totalDownloadBytes)})`)}
              </button>
            </section>
          )}
        </div>
      </main>
    );
  }

  // ---------------- home: language cards ----------------
  if (!selected) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        {header(L(lang, "تعليم اللغات", "Learn Languages"), onClose)}
        <div className="flex flex-col gap-4">
          <section className="interior-hero world-hero min-h-56">
            <div className="hero-aurora absolute inset-0" aria-hidden="true" />
            <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(200,170,255,.4)" }} aria-hidden="true" />
            {[16, 48, 80].map((x, i) => (
              <span key={x} className="hero-sparkle" style={{ width: 5, height: 5, top: `${16 + i * 28}%`, insetInlineStart: `${x}%`, animationDelay: `${i * 0.5}s` }} aria-hidden="true" />
            ))}
            <div className="relative p-5">
            <div className="flex items-start gap-3">
              <span className="icon-medallion h-12 w-12 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><LanguagesIcon className="h-6 w-6" /></span>
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-white/90">
              {L(lang,
                `إحدى عشرة لغة عالمية بحروفها وكلماتها ونطقها الحقيقي: ${fmtNum(lang, totalWords)} مدخلًا (${fmtNum(lang, totalUnique)} كلمة فريدة بدون تكرار) في قاموس قابل للبحث، كل كلمة بمعناها ونطقها المكتوب ومثال وزر سماع بصوت اللغة نفسها، والأرقام كاملة من ٠ إلى ١٠٠ مع مستكشف لأي رقم حتى ٩٩٩٩٩٩ وتحدي أرقام، وتدريب كتابة بالتتبع بالإصبع وامتحانات بنقاط حقيقية.`,
                `Eleven world languages with their scripts, words and real pronunciation: ${totalWords} entries (${totalUnique} unique headwords, no duplicates) in a searchable dictionary, every word with meaning, written pronunciation, an example and a listen button in the language's own voice, plus finger-tracing writing practice and exams paying real points.`)}
            </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, LANGUAGE_METAS.length)} {L(lang, "لغة", "languages")}</span>
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, totalUnique)} {L(lang, "كلمة فريدة", "unique words")}</span>
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{L(lang, "نطق حقيقي وكتابة وامتحانات", "Real voice, writing & exams")}</span>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Trophy className="h-4 w-4 shrink-0" />
              <div className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,.28)" }}>
                <div className="progress-shine h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${(examsDone / LANGUAGE_METAS.length) * 100}%`, background: "linear-gradient(90deg,#ffd678,var(--gold))" }} />
              </div>
              <span className="text-sm font-black">
                {fmtNum(lang, examsDone)}/{fmtNum(lang, LANGUAGE_METAS.length)} {L(lang, "لغة امتُحنت", "languages examined")}
              </span>
            </div>
            {examsDone >= 6 && (
              <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-white"
                style={{ background: "linear-gradient(135deg, rgba(243,201,92,.95), var(--gold))", textShadow: "0 1px 6px rgba(0,0,0,.25)" }} role="status">
                <Award className="h-5 w-5 shrink-0" />
                {examsDone >= LANGUAGE_METAS.length
                  ? L(lang, "شارة «سفير اللغات» — امتحنت في اللغات الإحدى عشرة كلها!", "The “Languages Ambassador” badge — you examined in all eleven languages!")
                  : L(lang, "شارة «رحّالة اللغات» — امتحنت في ست لغات أو أكثر!", "The “Languages Traveller” badge — six or more languages examined!")}
              </p>
            )}
            </div>
          </section>

          {downloadErrorNote}
          {storageNote && (
            <p className="rounded-2xl p-3 text-sm font-bold text-ink" role="alert"
              style={{ background: "var(--gold-soft)" }}>
              {storageNote}
            </p>
          )}

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm"
            aria-label={L(lang, "القواميس على الجهاز", "Dictionaries on this device")}>
            <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" />
              {L(lang,
                `القواميس المحمّلة على جهازك: ${fmtNum(lang, cachedCount)} من ${fmtNum(lang, LANGUAGE_METAS.length)}`,
                `Dictionaries saved on your device: ${cachedCount} of ${LANGUAGE_METAS.length}`)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-dim">
              {L(lang,
                "كل لغة تُنزّل مرة واحدة فقط عند أول فتح لها، ثم تُحفظ على الجهاز وتفتح فورًا كل مرة ويعمل البحث فيها بدون نت. لن يُنزّل شيء تلقائيًا.",
                "Each language downloads only once, the first time you open it, then stays saved on the device: instant opens and offline search. Nothing downloads automatically.")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {cachedCount < LANGUAGE_METAS.length && (
                <button type="button" onClick={downloadAll}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 font-display text-sm font-black"
                  style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                  <Download className="h-4 w-4" />
                  {L(lang, `تنزيل كل اللغات (${fmtMB(lang, totalDownloadBytes)})`,
                    `Download all languages (${fmtMB(lang, totalDownloadBytes)})`)}
                </button>
              )}
              {cachedCount > 0 && !confirmClear && (
                <button type="button" onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                  <Trash2 className="h-4 w-4" />
                  {L(lang, "مسح القواميس المحمّلة", "Clear downloaded dictionaries")}
                </button>
              )}
              {confirmClear && (
                <>
                  <span className="w-full text-sm font-bold text-ink" role="alert">
                    {L(lang,
                      "سيُمسح كل قاموس محمّل من الجهاز، وستحتاج اللغات للتنزيل من جديد عند فتحها. متأكد؟",
                      "Every downloaded dictionary will be removed from the device and languages will download again when opened. Are you sure?")}
                  </span>
                  <button type="button" onClick={clearCache} disabled={clearing}
                    className="rounded-full px-4 py-2.5 font-display text-sm font-black disabled:opacity-50"
                    style={{ background: "var(--bad)", color: "#fff" }}>
                    {clearing
                      ? L(lang, "جارٍ المسح…", "Clearing…")
                      : L(lang, "نعم، امسحها", "Yes, clear them")}
                  </button>
                  <button type="button" onClick={() => setConfirmClear(false)} disabled={clearing}
                    className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                    {L(lang, "إلغاء", "Cancel")}
                  </button>
                </>
              )}
            </div>
          </section>

          <button type="button" onClick={() => setMixedOpen(true)}
            className="flex items-center gap-3 rounded-3xl p-4 text-start shadow-sm"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            <Trophy className="h-9 w-9 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base font-black">
                {L(lang, "امتحان اللغات المختلط", "Mixed Languages Exam")}
              </span>
              <span className="block text-sm opacity-90">
                {L(lang, "أسئلة من كل اللغات: تعرّف وكلمات واستماع وإملاء",
                  "Questions from every language: identify, vocabulary, listening, dictation")}
                {store.mixedBest > 0 && ` — ${L(lang, "أفضل نتيجة", "best")} ${fmtNum(lang, store.mixedBest)}٪`}
              </span>
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            {LANGUAGE_METAS.map((data) => {
              const info = DICT_INFO[data.id];
              const counts = {
                uniqueHeadwords: info?.uniqueHeadwords ?? 0,
                vocab: info?.vocab ?? 0,
                scriptItems: data.script.reduce(
                  (n, sec) => n + sec.items.filter((it) => it[0] !== "").length, 0),
              };
              const cached = cacheStatus[data.id]?.cached ?? isLanguageLoaded(data.id);
              const best = store.best[data.id];
              const badge = badgeOf(best);
              return (
                <button key={data.id} type="button" onClick={() => openLanguage(data)}
                  aria-label={L(lang, `تعلّم ${data.nameAr}`, `Learn ${data.nameEn}`)}
                  className="overflow-hidden rounded-3xl border border-line bg-surface text-start shadow-sm">
                  <span className="relative block h-16" style={{ background: data.flagCss }} aria-hidden>
                    <span className="absolute bottom-1.5 start-2.5 rounded-full bg-black/45 px-2.5 py-0.5 font-display text-xs font-black text-white"
                      style={{ fontFamily: data.fontFamily }}>
                      {data.greeting}
                    </span>
                  </span>
                  <span className="block p-3">
                    <span className="flex items-baseline justify-between gap-1">
                      <span className="font-display text-base font-black text-ink">
                        {L(lang, data.nameAr, data.nameEn)}
                      </span>
                      <span className="text-xs font-bold text-dim" style={{ fontFamily: data.fontFamily }}>
                        {data.nativeName}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs font-bold text-dim">
                      {L(lang, data.scriptAr, data.scriptEn)}
                    </span>
                    <span className="mt-1.5 block text-xs font-bold text-dim">
                      {fmtNum(lang, counts.uniqueHeadwords)} {L(lang, "كلمة فريدة", "unique words")} · {fmtNum(lang, counts.vocab)} {L(lang, "مدخل", "entries")} · {fmtNum(lang, counts.scriptItems)} {L(lang, "حرف/رمز", "letters")}
                    </span>
                    <span className="mt-1.5 flex items-center gap-1 text-xs font-black"
                      style={{ color: cached ? "var(--good)" : "var(--dim)" }}>
                      {cached ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          {L(lang, "محمّل على الجهاز ✓", "Saved on device ✓")}
                          {" · "}{fmtMB(lang, info?.downloadBytes ?? 0)}
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          {L(lang, "يُحمّل أول مرة فقط", "Downloads once, first open")}
                          {" · "}{fmtMB(lang, (info?.downloadBytes ?? 0) + (cachedCount > 0 ? 0 : SHARED_DOWNLOAD_BYTES))}
                        </>
                      )}
                    </span>
                    {best !== undefined ? (
                      <span className="mt-1.5 flex items-center gap-1 text-xs font-black"
                        style={{ color: badge?.color ?? "var(--dim)" }}>
                        <Award className="h-3.5 w-3.5" />
                        {L(lang, "أفضل امتحان", "Best exam")} {fmtNum(lang, best)}٪
                        {badge ? ` · ${L(lang, badge.ar, badge.en)}` : ""}
                      </span>
                    ) : (
                      <span className="mt-1.5 block text-xs font-bold text-dim">
                        {L(lang, "لم تمتحن بعد", "No exam yet")}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  // ---------------- one language ----------------
  const data = selected;
  const needsVocab = tab === "vocab" || tab === "writing" || tab === "listening" || tab === "exam";
  const vocab = needsVocab ? vocabOf(data) : [];
  const dictInfo = DICT_INFO[data.id];
  const counts = {
    uniqueHeadwords: dictInfo?.uniqueHeadwords ?? 0,
    vocab: dictInfo?.vocab ?? 0,
    extra: dictInfo?.extra ?? data.extra.length,
    numbers: 101,
    phrases: data.phrases.length,
  };
  const tabs: { id: Tab; ar: string; en: string; icon: LucideIcon }[] = [
    { id: "letters", ar: "الحروف", en: "Letters", icon: Type },
    { id: "numbers", ar: "الأرقام", en: "Numbers", icon: Hash },
    { id: "vocab", ar: "الكلمات", en: "Dictionary", icon: BookOpen },
    { id: "phrases", ar: "العبارات", en: "Phrases", icon: LanguagesIcon },
    { id: "grammar", ar: "القواعد", en: "Grammar", icon: ClipboardList },
    { id: "writing", ar: "الكتابة", en: "Writing", icon: PenLine },
    { id: "listening", ar: "الاستماع", en: "Listening", icon: Ear },
    { id: "exam", ar: "الامتحان", en: "Exam", icon: Trophy },
  ];

  const searchNorm = search.trim().toLowerCase();
  const visibleVocab = tab !== "vocab" ? [] : searchNorm
    ? vocab.filter((v) =>
        v.word.toLowerCase().includes(searchNorm) ||
        v.translit.toLowerCase().includes(searchNorm) ||
        v.meaningAr.includes(search.trim()) ||
        v.meaningEn.toLowerCase().includes(searchNorm))
    : vocab.filter((v) => v.categoryId === category);

  // Only rendered on the listening tab, where vocab is built.
  const listenWord = vocab[(listenSeed * 37 + 11) % Math.max(1, vocab.length)]!;
  // Options must stay put while the student chooses — derived
  // deterministically from the seed, never reshuffled by an
  // unrelated re-render.
  const listenOptions = (() => {
    if (!vocab.length) return [];
    const pool = [...new Set(vocab.map((v) => v.meaningAr).filter((m) => m !== listenWord.meaningAr))];
    const start = (listenSeed * 29 + 5) % pool.length;
    const opts = [0, 1, 2].map((i) => pool[(start + i * 47) % pool.length]!);
    opts.splice(listenSeed % 4, 0, listenWord.meaningAr);
    return opts;
  })();
  // Only rendered on the writing tab, where vocab is built.
  const dictWord = vocab[(dictSeed * 53 + 7) % Math.max(1, vocab.length)]!;
  // Traceable glyphs: "A a" charts trace the capital, single
  // letters/characters trace as themselves; long sound labels
  // (digraphs longer than 2) stay in the chart only.
  const traceItems = [...new Set(
    data.script.flatMap((s) => s.items)
      .map((it) => (it[0] ?? "").split(" ")[0] ?? "")
      .filter((g) => g !== "" && g.length <= 2),
  )];
  const activeTrace = traceGlyph ?? traceItems[0] ?? data.greeting;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      {header(
        `${L(lang, data.nameAr, data.nameEn)} · ${data.nativeName}`,
        () => { setSelected(null); speaker.stop(); },
      )}
      <div className="flex flex-col gap-4">
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
          <div className="relative h-20" style={{ background: data.flagCss }} aria-hidden>
            <span className="absolute bottom-2 start-3 rounded-full bg-black/45 px-3 py-1 font-display text-sm font-black text-white"
              style={{ fontFamily: data.fontFamily }}>
              {data.greeting}
            </span>
          </div>
          <div className="p-4">
            <p className="text-sm leading-relaxed text-dim">
              {L(lang,
                `${data.scriptAr} · ${fmtNum(lang, counts.uniqueHeadwords)} كلمة فريدة (${fmtNum(lang, counts.vocab)} مدخلًا) في ${fmtNum(lang, CATEGORIES.length)} فئة وقاموس إضافي فيه ${fmtNum(lang, counts.extra)} كلمة · الأرقام كاملة من ٠ إلى ١٠٠ ومستكشف حتى ٩٩٩٩٩٩ · ${fmtNum(lang, counts.phrases)} عبارة. اضغط أي حرف أو كلمة أو عبارة لتسمعها بصوت ${data.nameAr} الحقيقي.`,
                `${data.scriptEn} · ${counts.uniqueHeadwords} unique words (${counts.vocab} entries) in ${CATEGORIES.length} categories plus a supplementary dictionary of ${counts.extra} words · complete numbers 0-100 plus an explorer to 999,999 · ${counts.phrases} phrases. Tap any letter, word or phrase to hear it in a real ${data.nameEn} voice.`)}
            </p>
          </div>
        </section>

        <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" aria-label={L(lang, "أقسام اللغة", "Language sections")}>
          {tabs.map(({ id, ar, en, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm font-black"
              style={{
                background: tab === id ? "var(--accent)" : "var(--surface-2)",
                color: tab === id ? "var(--on-accent, #fff)" : "var(--dim)",
              }}>
              <Icon className="h-4 w-4" /> {L(lang, ar, en)}
            </button>
          ))}
        </nav>

        {audioNote}
        {storageNote && (
          <p className="rounded-2xl p-3 text-sm font-bold text-ink" role="alert"
            style={{ background: "var(--gold-soft)" }}>
            {storageNote}
          </p>
        )}

        {tab === "letters" && (
          <div className="flex flex-col gap-4">
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
                <PenLine className="h-5 w-5 text-accent" />
                {L(lang, "طريقة الكتابة", "How to write it")}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-dim">
                {L(lang, data.writingAr, data.writingEn)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button"
                  onClick={() => void speaker.speak("alphabet-all",
                    (data.script[0]?.items ?? []).filter((it) => it[0] !== "")
                      .map((it) => (it[0] ?? "").split(" ")[0]).join(", "),
                    data.tts)}
                  className="flex items-center gap-1.5 rounded-full px-4 py-2.5 font-display text-sm font-black"
                  style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                  <Volume2 className="h-4 w-4" />
                  {L(lang, "اسمع الحروف كلها ورا بعض", "Hear the whole alphabet")}
                </button>
                <button type="button" onClick={() => setTab("writing")}
                  className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 font-display text-sm font-black text-ink">
                  <PenLine className="h-4 w-4 text-accent" />
                  {L(lang, "تدرّب على كتابتها بإصبعك", "Trace them with your finger")}
                </button>
              </div>
            </section>
            {data.script.map((section) => (
              <section key={section.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <h2 className="font-display text-base font-black text-ink">
                  {L(lang, section.titleAr, section.titleEn)}
                </h2>
                {(section.noteAr || section.noteEn) && (
                  <p className="mt-1 text-sm leading-relaxed text-dim">
                    {L(lang, section.noteAr ?? "", section.noteEn ?? "")}
                  </p>
                )}
                <div className="mt-3 grid gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${section.cols ?? 5}, minmax(0,1fr))` }}>
                  {section.items.map((it, i) => it[0] === "" ? (
                    <span key={i} aria-hidden className="rounded-2xl" style={{ background: "var(--surface-2)", opacity: 0.35 }} />
                  ) : (
                    <button key={`${it[0]}-${i}`} type="button"
                      aria-label={L(lang, `اسمع ${it[0]}`, `Hear ${it[0]}`)}
                      onClick={() => void speaker.speak(`letter-${section.titleEn}-${i}`, it[3] ?? it[0], data.tts)}
                      className="flex flex-col items-center gap-0.5 rounded-2xl border border-line px-1 py-2.5"
                      style={{
                        background: speaker.speakingKey === `letter-${section.titleEn}-${i}`
                          ? "var(--accent-soft)" : "var(--surface)",
                      }}>
                      <span dir="ltr" className="font-display text-2xl font-black leading-tight text-ink"
                        style={{ fontFamily: data.fontFamily }}>{it[0]}</span>
                      <span dir="ltr" className="text-[11px] font-bold leading-tight text-dim">{it[1]}</span>
                      <span className="text-[11px] font-bold leading-tight text-accent">{it[2]}</span>
                      {it[3] && (
                        <span dir="ltr" className="text-[11px] leading-tight text-dim"
                          style={{ fontFamily: data.fontFamily }}>
                          {it[3]}{it[4] ? ` · ${it[4]}` : ""}
                        </span>
                      )}
                      {it[5] !== undefined && (
                        <span className="text-[10px] font-bold text-dim">
                          {fmtNum(lang, it[5])} {L(lang, "خطوط", "strokes")}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "numbers" && (
          <NumbersTab lang={lang} data={data} speaker={speaker} token={token} />
        )}

        {tab === "vocab" && (
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1">
              <Search className="h-5 w-5 shrink-0 text-dim" />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                aria-label={L(lang, "ابحث في القاموس", "Search the dictionary")}
                placeholder={L(lang, "ابحث بالعربية أو بالكلمة أو بنطقها…", "Search by meaning, word or pronunciation…")}
                className="min-h-11 w-full bg-transparent text-base font-bold text-ink outline-none" />
              {search && (
                <button type="button" aria-label={L(lang, "مسح البحث", "Clear search")}
                  onClick={() => setSearch("")} className="shrink-0 text-dim">
                  <X className="h-5 w-5" />
                </button>
              )}
            </label>
            {!searchNorm && (
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
                <button type="button" onClick={() => setCategory("extra")}
                  aria-pressed={category === "extra"}
                  className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-black"
                  style={{
                    background: category === "extra" ? "var(--accent)" : "var(--surface-2)",
                    color: category === "extra" ? "var(--on-accent, #fff)" : "var(--dim)",
                  }}>
                  <BookOpen className="h-4 w-4" />
                  {L(lang, "قاموس إضافي", "Supplementary dictionary")} ({fmtNum(lang, counts.extra)})
                </button>
                {CATEGORIES.map((cat) => {
                  const Icon = ICONS[cat.icon] ?? BookOpen;
                  return (
                    <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
                      aria-pressed={category === cat.id}
                      className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-black"
                      style={{
                        background: category === cat.id ? "var(--accent)" : "var(--surface-2)",
                        color: category === cat.id ? "var(--on-accent, #fff)" : "var(--dim)",
                      }}>
                      <Icon className="h-4 w-4" />
                      {L(lang, cat.ar, cat.en)} ({fmtNum(lang, cat.meanings.length)})
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-xs font-bold text-dim" role="status">
              {fmtNum(lang, visibleVocab.length)} {L(lang, "كلمة", "words")}
              {searchNorm ? L(lang, " في نتائج البحث", " in search results") : ""}
              {visibleVocab.length > 200
                ? L(lang, ` — يظهر أول ${fmtNum(lang, 200)}، ابحث لتضييق النتائج`,
                    " — showing the first 200, search to narrow the results")
                : ""}
            </p>
            {visibleVocab.length === 0 ? (
              <p className="rounded-3xl border border-line bg-surface p-5 text-center text-sm font-bold text-dim">
                {L(lang, "لا توجد كلمة مطابقة في قاموس هذه الدفعة بعد — جرّب كلمة أخرى.",
                  "No matching word in this batch's dictionary yet — try another word.")}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {visibleVocab.slice(0, 200).map((w: VocabEntry, i: number) => {
                  const Icon = w.icon ? ICONS[w.icon] : undefined;
                  return (
                    <li key={`${w.categoryId}-${w.word}-${i}`}
                      className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                      <div className="flex items-start gap-3">
                        {w.hex ? (
                          <span aria-hidden className="mt-1 h-10 w-10 shrink-0 rounded-full border border-line"
                            style={{ background: w.hex }} />
                        ) : Icon ? (
                          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                            <Icon className="h-5 w-5" />
                          </span>
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p dir="ltr" className="text-start font-display text-xl font-black leading-snug text-ink"
                            style={{ fontFamily: data.fontFamily }}>{w.word}</p>
                          <p className="text-sm font-bold text-dim">
                            <span dir="ltr">{w.translit}</span> · {w.arPron} ·{" "}
                            <span className="text-accent">{L(lang, w.meaningAr, w.meaningEn)}</span>
                          </p>
                        </div>
                        <SpeakButton k={`word-${w.categoryId}-${i}`} text={w.word} data={data}
                          speaker={speaker}
                          label={L(lang, `اسمع نطق ${w.word}`, `Hear ${w.word}`)} />
                      </div>
                      <div className="mt-2 flex items-center gap-2 rounded-2xl px-3 py-2"
                        style={{ background: "var(--surface-2)" }}>
                        <div className="min-w-0 flex-1">
                          <p dir="ltr" className="text-start text-sm font-bold text-ink"
                            style={{ fontFamily: data.fontFamily }}>{w.example}</p>
                          <p className="text-xs font-bold text-dim">{w.exampleAr}</p>
                        </div>
                        <SpeakButton k={`ex-${w.categoryId}-${i}`} text={w.example} data={data}
                          speaker={speaker}
                          label={L(lang, "اسمع المثال", "Hear the example")} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {tab === "phrases" && (
          <ul className="flex flex-col gap-2">
            {data.phrases.map((raw, i) => {
              const p = parseEntry(raw);
              const meaning = PHRASE_MEANINGS[i]!;
              return (
                <li key={raw} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                  <div className="min-w-0 flex-1">
                    <p dir="ltr" className="text-start font-display text-lg font-black leading-snug text-ink"
                      style={{ fontFamily: data.fontFamily }}>{p.word}</p>
                    <p className="text-sm font-bold text-dim">
                      <span dir="ltr">{p.translit}</span> · {p.arPron}
                    </p>
                    <p className="text-sm font-black text-accent">
                      {L(lang, meaning.ar, meaning.en)}
                    </p>
                  </div>
                  <SpeakButton big k={`phrase-${i}`} text={p.word} data={data} speaker={speaker}
                    label={L(lang, `اسمع: ${meaning.ar}`, `Hear: ${meaning.en}`)} />
                </li>
              );
            })}
          </ul>
        )}

        {tab === "grammar" && (
          <div className="flex flex-col gap-3">
            {data.grammar.map((g) => (
              <section key={g.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <h2 className="font-display text-base font-black text-ink">
                  {L(lang, g.titleAr, g.titleEn)}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-dim">
                  {L(lang, g.bodyAr, g.bodyEn)}
                </p>
                <div className="mt-2.5 flex items-center gap-2 rounded-2xl px-3 py-2"
                  style={{ background: "var(--surface-2)" }}>
                  <div className="min-w-0 flex-1">
                    <p dir="ltr" className="text-start font-display text-base font-black text-ink"
                      style={{ fontFamily: data.fontFamily }}>{g.example}</p>
                    <p className="text-xs font-bold text-dim">{g.exampleAr}</p>
                  </div>
                  <SpeakButton k={`gram-${g.titleEn}`} text={g.example} data={data} speaker={speaker}
                    label={L(lang, "اسمع المثال", "Hear the example")} />
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "writing" && (
          <div className="flex flex-col gap-4">
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
                <PenLine className="h-5 w-5 text-accent" />
                {L(lang, "تتبّع الحروف بإصبعك", "Trace the letters")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-dim">
                {L(lang, data.writingAr, data.writingEn)}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5" dir="ltr">
                {traceItems.map((glyph) => (
                  <button key={glyph} type="button"
                    aria-pressed={activeTrace === glyph}
                    aria-label={L(lang, `تدرّب على كتابة ${glyph}`, `Practise writing ${glyph}`)}
                    onClick={() => setTraceGlyph(glyph)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border font-display text-lg font-black"
                    style={{
                      fontFamily: data.fontFamily,
                      borderColor: activeTrace === glyph ? "var(--accent)" : "var(--border)",
                      background: activeTrace === glyph ? "var(--accent-soft)" : "var(--surface)",
                      color: "var(--text)",
                    }}>
                    {glyph}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <TracingCanvas guide={activeTrace} fontFamily={data.fontFamily} lang={lang}
                  onScored={(pct) => {
                    if (pct >= 60) {
                      const key = `${data.id}:${activeTrace}`;
                      update((s) => s.traced.includes(key) ? s : { ...s, traced: [...s.traced, key] });
                    }
                  }} />
              </div>
              <p className="mt-2 text-center text-xs font-bold text-dim">
                {L(lang,
                  `أتقنت كتابة ${fmtNum(lang, store.traced.filter((x) => x.startsWith(`${data.id}:`)).length)} حرفًا في هذه اللغة`,
                  `You mastered writing ${store.traced.filter((x) => x.startsWith(`${data.id}:`)).length} letters in this language`)}
              </p>
            </section>

            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
                <Ear className="h-5 w-5 text-accent" />
                {L(lang, "إملاء الكلمات", "Word dictation")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-dim">
                {L(lang,
                  `اسمع الكلمة واكتبها بتركيب الحروف أو بلوحة المفاتيح. معناها: ${dictWord.meaningAr}.`,
                  `Listen and write the word with letter tiles or the keyboard. It means: ${dictWord.meaningEn}.`)}
              </p>
              <div className="my-3 flex justify-center">
                <SpeakButton big k={`dict-${dictSeed}`} text={dictWord.word} data={data}
                  speaker={speaker} label={L(lang, "اسمع الكلمة", "Hear the word")} />
              </div>
              {dictResult === null ? (
                <DictationInput data={data} answer={dictWord.word} lang={lang}
                  onSubmit={(value) => {
                    const ok = normalizeAnswer(value) === normalizeAnswer(dictWord.word);
                    setDictResult(ok);
                    if (ok) update((s) => ({ ...s, dictation: s.dictation + 1 }));
                  }} />
              ) : (
                <div className="pop-in rounded-2xl p-3.5 text-center" role="status"
                  style={{ background: dictResult ? "var(--good-soft)" : "var(--bad-soft)" }}>
                  <p className="font-display text-sm font-black text-ink">
                    {dictResult
                      ? L(lang, "صح! كتبتها صح.", "Correct! You wrote it right.")
                      : L(lang, `الكلمة الصحيحة: ${dictWord.word} (${dictWord.arPron})`,
                          `The correct word: ${dictWord.word} (${dictWord.translit})`)}
                  </p>
                  <button type="button"
                    onClick={() => { setDictResult(null); setDictSeed((s) => s + 1); }}
                    className="mt-3 rounded-full px-5 py-2.5 font-display text-sm font-black"
                    style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                    {L(lang, "كلمة جديدة", "New word")}
                  </button>
                </div>
              )}
              <p className="mt-2 text-center text-xs font-bold text-dim">
                {L(lang,
                  `كلمات إملاء صحيحة حتى الآن: ${fmtNum(lang, store.dictation)}`,
                  `Correct dictation words so far: ${store.dictation}`)}
              </p>
            </section>
          </div>
        )}

        {tab === "listening" && (
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
              <Ear className="h-5 w-5 text-accent" />
              {L(lang, "تدريب الاستماع", "Listening practice")}
            </h2>
            <p className="mt-1 text-sm font-bold text-dim">
              {L(lang,
                `نتيجتك: ${fmtNum(lang, listenScore.right)}/${fmtNum(lang, listenScore.total)}`,
                `Your score: ${listenScore.right}/${listenScore.total}`)}
            </p>
            <div className="my-4 flex justify-center">
              <SpeakButton big k={`listen-${listenSeed}`} text={listenWord.word} data={data}
                speaker={speaker} label={L(lang, "اسمع الكلمة", "Hear the word")} />
            </div>
            <p className="text-center font-display text-base font-black text-ink">
              {L(lang, "ما معنى الكلمة التي سمعتها؟", "What does the word you heard mean?")}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {listenOptions.map((opt) => {
                const state = listenPicked === null ? "idle"
                  : opt === listenWord.meaningAr ? "right"
                  : opt === listenPicked ? "wrong" : "dim";
                return (
                  <button key={opt} type="button" disabled={listenPicked !== null}
                    onClick={() => {
                      setListenPicked(opt);
                      setListenScore((s) => ({
                        right: s.right + (opt === listenWord.meaningAr ? 1 : 0),
                        total: s.total + 1,
                      }));
                    }}
                    className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-start font-display text-base font-bold"
                    style={{
                      borderColor: state === "right" ? "var(--good)" : state === "wrong" ? "var(--bad)" : "var(--border)",
                      background: state === "right" ? "var(--good-soft)" : state === "wrong" ? "var(--bad-soft)" : "var(--surface)",
                      color: "var(--text)", opacity: state === "dim" ? 0.55 : 1,
                    }}>
                    <span>{opt}</span>
                    {state === "right" && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                    {state === "wrong" && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                  </button>
                );
              })}
            </div>
            {listenPicked !== null && (
              <div className="pop-in mt-4 text-center">
                <p className="text-sm font-bold text-ink">
                  <span dir="ltr" style={{ fontFamily: data.fontFamily }} className="font-display font-black">
                    {listenWord.word}
                  </span>{" "}
                  ({listenWord.arPron}) = {listenWord.meaningAr}
                </p>
                <button type="button"
                  onClick={() => { setListenPicked(null); setListenSeed((s) => s + 1); }}
                  className="mt-3 rounded-full px-5 py-2.5 font-display text-sm font-black"
                  style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                  {L(lang, "كلمة جديدة", "New word")}
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "exam" && (
          <ExamRunner lang={lang} token={token} speaker={speaker}
            title={L(lang, `امتحان ${data.nameAr}`, `${data.nameEn} Exam`)}
            build={() => buildLanguageExam(data)}
            onDone={(pct) => update((s) => ({
              ...s,
              best: { ...s.best, [data.id]: Math.max(s.best[data.id] ?? 0, pct) },
              exams: { ...s.exams, [data.id]: (s.exams[data.id] ?? 0) + 1 },
            }))} />
        )}
      </div>
    </main>
  );
}
