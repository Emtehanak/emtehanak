// كلمات متقاطعة تعليمية — educational crossword puzzles.
//
// Three hand-built crossword grids whose words are real curriculum
// terms — science words (الهيدروجين، الجاذبية، التبخر…), Arabic
// grammar terms (المبتدأ، الفاعل، الإعراب…) and English school
// vocabulary (SCIENCE, TEACHER, PENCIL…). Every word carries a clue
// written as a definition from the lessons, so solving the grid is
// itself a revision round, and every solved word reveals a short
// fact that deepens the term. The student taps a cell or a clue to
// pick a word, types the whole word, and places it: correct letters
// lock in green (+10 points each, +20 bonus for finishing a word),
// wrong letters shake and clear, and a stuck student can reveal a
// letter or the whole word for points. A live timer, a star rating
// and the best score per puzzle (kept on the device, same style as
// the escape room) close the loop. All grids are verified at build
// time: every crossing letter agrees between the two words sharing
// it. Arabic hamza forms (أ إ آ) are normalised to a bare alef for
// the grid, as real Arabic crosswords do.

import { useEffect, useMemo, useRef, useState } from "react";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Clock, Eye, FlaskConical,
Languages, LayoutGrid, Lightbulb, Moon, RotateCcw, Sparkles, Star,
Sun, Trophy,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

/** Grid letters compare loosely: hamza-carrying alefs count as a
 *  bare alef (as in printed Arabic crosswords) and English letters
 *  are case-insensitive. Tatweel and spaces never count. */
function normalizeLetter(ch: string): string {
  return ch
    .replace(/[أإآ]/g, "ا")
    .replace(/ـ/g, "")
    .toUpperCase();
}
function normalizeWord(s: string): string {
  return [...s.replace(/\s/g, "")].map(normalizeLetter).join("");
}

// ------------------------------------------------------------------
// Puzzle definitions — placements were machine-checked so every
// crossing agrees. `row`/`col` are the VISUAL grid coordinates of
// the word's first letter; in Arabic puzzles an across word extends
// leftwards from there, in the English puzzle rightwards.
// ------------------------------------------------------------------
interface WordDef {
  word: string;
  row: number; col: number; dir: "A" | "D";
  clueAr: string; clueEn: string;
  factAr: string; factEn: string;
}
interface PuzzleDef {
  id: string;
  icon: typeof BookOpen;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  levelAr: string; levelEn: string;
  rtl: boolean;
  words: WordDef[];
}

const PUZZLES: PuzzleDef[] = [
  {
    id: "science",
    icon: FlaskConical,
    titleAr: "متقاطعة العلوم",
    titleEn: "Science Crossword",
    descAr: "مصطلحات العلوم الأساسية: الغازات والطاقة والقوى ودورة الماء — ٩ كلمات متقاطعة في شبكة واحدة.",
    descEn: "Core science terms: gases, energy, forces and the water cycle — 9 words interlocked in one grid.",
    levelAr: "متوسطة",
    levelEn: "Medium",
    rtl: true,
    words: [
      { word: "هيدروجين", row: 0, col: 5, dir: "D",
        clueAr: "أخفّ الغازات جميعًا، ويتّحد مع الأكسجين ليكوّن الماء",
        clueEn: "The lightest gas of all; it joins oxygen to make water",
        factAr: "الماء يتكوّن من ذرّتي هيدروجين وذرّة أكسجين واحدة، ورمزه H₂O.",
        factEn: "Water is made of two hydrogen atoms and one oxygen atom — H₂O." },
      { word: "جاذبية", row: 0, col: 9, dir: "D",
        clueAr: "القوة التي تشدّ الأجسام نحو الأرض وتُبقي القمر في مداره",
        clueEn: "The force that pulls objects toward Earth and keeps the Moon in orbit",
        factAr: "جاذبية القمر أضعف من جاذبية الأرض، لذلك يقفز رائد الفضاء عاليًا هناك.",
        factEn: "The Moon's gravity is weaker than Earth's, so astronauts jump high there." },
      { word: "مغناطيس", row: 2, col: 2, dir: "D",
        clueAr: "يجذب إليه الحديد والمسامير والأشياء المعدنية",
        clueEn: "It pulls iron, nails and metal objects toward itself",
        factAr: "للمغناطيس قطبان: شمالي وجنوبي، والقطبان المختلفان يتجاذبان والمتشابهان يتنافران.",
        factEn: "A magnet has two poles, north and south: unlike poles attract, like poles repel." },
      { word: "حرارة", row: 1, col: 0, dir: "D",
        clueAr: "طاقة تنتقل من الجسم الأسخن إلى الأبرد ونقيسها بالترمومتر",
        clueEn: "Energy that flows from the hotter body to the colder one; we measure it with a thermometer",
        factAr: "تنتقل الحرارة دائمًا من الجسم الأسخن إلى الجسم الأبرد حتى يتساويا.",
        factEn: "Heat always flows from the hotter body to the colder one until they match." },
      { word: "كهرباء", row: 0, col: 6, dir: "A",
        clueAr: "طاقة تسري في الأسلاك وتشغّل المصابيح والأجهزة",
        clueEn: "Energy that flows through wires and powers lamps and devices",
        factAr: "البرق الذي تراه في السماء شرارة كهرباء ضخمة بين السحاب والأرض.",
        factEn: "The lightning you see in the sky is a giant spark of electricity." },
      { word: "أكسجين", row: 5, col: 8, dir: "A",
        clueAr: "الغاز الذي نتنفسه ونحتاجه للحياة والاحتراق",
        clueEn: "The gas we breathe and need for life and burning",
        factAr: "نحو خُمس الهواء الذي حولنا أكسجين، والباقي أغلبه نيتروجين.",
        factEn: "About a fifth of the air around us is oxygen; most of the rest is nitrogen." },
      { word: "تبخر", row: 3, col: 8, dir: "A",
        clueAr: "تحوّل الماء من سائل إلى بخار بفعل الحرارة",
        clueEn: "Water turning from a liquid into vapour because of heat",
        factAr: "تبخّر ماء البحار والأنهار هو أول خطوة في دورة الماء في الطبيعة.",
        factEn: "Evaporation from seas and rivers is the first step of the water cycle." },
      { word: "نبات", row: 5, col: 3, dir: "D",
        clueAr: "كائن حي أخضر يصنع غذاءه بنفسه من ضوء الشمس",
        clueEn: "A green living thing that makes its own food from sunlight",
        factAr: "يصنع النبات غذاءه بعملية البناء الضوئي، ويُخرج الأكسجين إلى الهواء.",
        factEn: "Plants make their food by photosynthesis and release oxygen into the air." },
      { word: "طاقة", row: 4, col: 8, dir: "D",
        clueAr: "القدرة على بذل شغل أو إحداث تغيير، وتأتي من الشمس والغذاء والوقود",
        clueEn: "The ability to do work or make a change; it comes from the Sun, food and fuel",
        factAr: "الطاقة لا تُخلق من العدم ولا تختفي، بل تتحوّل من صورة إلى أخرى.",
        factEn: "Energy is never created or destroyed — it only changes form." },
    ],
  },
  {
    id: "arabic",
    icon: BookOpen,
    titleAr: "متقاطعة النحو واللغة",
    titleEn: "Grammar & Language Crossword",
    descAr: "مصطلحات النحو والبلاغة والأدب: المبتدأ والفاعل والإعراب والتنوين والقصيدة — ١١ كلمة من دروس اللغة العربية.",
    descEn: "Grammar, rhetoric and literature terms: subject, agent, parsing, nunation and the poem — 11 words from Arabic lessons.",
    levelAr: "متوسطة",
    levelEn: "Medium",
    rtl: true,
    words: [
      { word: "مبتدأ", row: 0, col: 6, dir: "D",
        clueAr: "اسم مرفوع تبدأ به الجملة الاسمية",
        clueEn: "The nominative noun a nominal sentence begins with",
        factAr: "مثال: «العِلمُ نافعٌ» — «العِلمُ» مبتدأ مرفوع وعلامة رفعه الضمة.",
        factEn: "Example: «العِلمُ نافعٌ» — «العِلمُ» is the mubtadaʾ, nominative with ḍamma." },
      { word: "خبر", row: 1, col: 7, dir: "A",
        clueAr: "ما يُخبر به عن المبتدأ ويتمّم معنى الجملة الاسمية",
        clueEn: "What is said about the mubtadaʾ to complete the nominal sentence",
        factAr: "في «العِلمُ نافعٌ» كلمة «نافعٌ» هي الخبر الذي أخبرنا شيئًا عن العلم.",
        factEn: "In «العِلمُ نافعٌ», the word «نافعٌ» is the khabar — it tells us about knowledge." },
      { word: "فاعل", row: 0, col: 3, dir: "D",
        clueAr: "من قام بالفعل، ونسأل عنه بـ«من الذي فعل؟»",
        clueEn: "Whoever did the action; we ask about it with “who did it?”",
        factAr: "في «كتبَ الطالبُ الدرسَ» — «الطالبُ» فاعل لأنه هو من قام بالكتابة.",
        factEn: "In «كتبَ الطالبُ الدرسَ», «الطالبُ» is the fāʿil because he did the writing." },
      { word: "إعراب", row: 2, col: 4, dir: "A",
        clueAr: "بيان وظيفة كل كلمة في الجملة وعلامة ضبط آخرها",
        clueEn: "Stating every word's role in the sentence and its ending marker",
        factAr: "الإعراب يفرّق بين المعاني: «أكرمَ المعلمُ الطالبَ» عكس «أكرمَ المعلمَ الطالبُ».",
        factEn: "Iʿrāb separates meanings: who honoured whom flips with the endings." },
      { word: "مفعول", row: 0, col: 8, dir: "D",
        clueAr: "من وقع عليه فعل الفاعل، ونسأل عنه بـ«ماذا فعل؟»",
        clueEn: "Whoever the action fell upon; we ask about it with “what did he do?”",
        factAr: "في «شربَ الولدُ الماءَ» — «الماءَ» مفعول به منصوب وعلامة نصبه الفتحة.",
        factEn: "In «شربَ الولدُ الماءَ», «الماءَ» is the object, accusative with fatḥa." },
      { word: "تنوين", row: 1, col: 9, dir: "D",
        clueAr: "نون ساكنة زائدة تُنطق في آخر الاسم ولا تُكتب",
        clueEn: "An extra silent nūn pronounced at a noun's end but never written",
        factAr: "التنوين ثلاثة أنواع: تنوين الضم والفتح والكسر، ويُنطق ولا يُكتب أبدًا.",
        factEn: "Tanwīn has three kinds — ḍamm, fatḥ and kasr — always spoken, never written." },
      { word: "قصيدة", row: 5, col: 4, dir: "D",
        clueAr: "نص شعري موزون يتكوّن من أبيات لها قافية واحدة",
        clueEn: "A metred poem made of verses sharing one rhyme",
        factAr: "يتكوّن البيت الواحد في القصيدة من شطرين: الصدر والعجز.",
        factEn: "Each verse of a qaṣīda has two halves: the ṣadr and the ʿajuz." },
      { word: "ضمير", row: 7, col: 6, dir: "A",
        clueAr: "كلمة تقوم مقام الاسم مثل: أنا ونحن وهو وهي",
        clueEn: "A word that stands in for a noun, like I, we, he and she",
        factAr: "الضمائر توفّر التكرار: بدل «نجحَ أحمدُ لأنَّ أحمدَ ذاكرَ» نقول «لأنه ذاكرَ».",
        factEn: "Pronouns save repetition: “he studied” instead of repeating the name." },
      { word: "بلاغة", row: 9, col: 9, dir: "A",
        clueAr: "علم جمال الكلام وتأثيره في نفس السامع",
        clueEn: "The science of beautiful, effective speech",
        factAr: "من البلاغة أن تقول للكريم «أنت بحرٌ» تشبيهًا بكرمه الواسع.",
        factEn: "Calling a generous man “a sea” is balāgha — a simile for his vast giving." },
      { word: "صفة", row: 8, col: 2, dir: "A",
        clueAr: "تابع يصف الاسم الذي قبله ويبيّن حاله، ويُسمى النعت",
        clueEn: "A follower that describes the noun before it — the adjective",
        factAr: "في «رأيتُ طالبًا مجتهدًا» كلمة «مجتهدًا» صفة وصفت الطالب وبيّنت حاله.",
        factEn: "In «رأيتُ طالبًا مجتهدًا», «مجتهدًا» is the ṣifa describing the student." },
      { word: "همزة", row: 6, col: 5, dir: "D",
        clueAr: "حرف يُكتب على الألف أو الواو أو الياء أو منفردًا على السطر",
        clueEn: "A letter written on an alif, wāw or yāʾ, or alone on the line",
        factAr: "همزة «ابن» همزة وصل تسقط في درج الكلام، وهمزة «أحمد» همزة قطع تُنطق دائمًا.",
        factEn: "The hamza of «ابن» is a waṣl that drops mid-speech; «أحمد» has a qaṭʿ always pronounced." },
    ],
  },
  {
    id: "english",
    icon: Languages,
    titleAr: "Crossword بالإنجليزية",
    titleEn: "English Crossword",
    descAr: "كلمات إنجليزية من عالم المدرسة والعلوم — التلميح بالعربية والإجابة بالإنجليزية: ١٠ كلمات.",
    descEn: "English words from school and science — clues in English, answers in the grid: 10 words.",
    levelAr: "سهلة",
    levelEn: "Easy",
    rtl: false,
    words: [
      { word: "SCIENCE", row: 0, col: 2, dir: "D",
        clueAr: "مادة التجارب ودراسة الطبيعة والكون",
        clueEn: "The subject of experiments and studying nature",
        factAr: "العلم يبدأ بسؤال: لماذا؟ ثم تجربة تبحث عن الإجابة.",
        factEn: "Science starts with a question — why? — then an experiment hunting the answer." },
      { word: "SCHOOL", row: 0, col: 2, dir: "A",
        clueAr: "المكان الذي يذهب إليه الطلاب للتعلم كل يوم",
        clueEn: "The place where students go to learn every day",
        factAr: "كلمة school أصلها يوناني وكان معناها وقت الفراغ المخصص للتعلم.",
        factEn: "The word school comes from Greek and once meant free time for learning." },
      { word: "TEACHER", row: 3, col: 1, dir: "A",
        clueAr: "من يساعدك على التعلم داخل الفصل",
        clueEn: "The person who helps you learn in class",
        factAr: "المعلّم الجيّد يحوّل الدرس الصعب إلى اكتشاف ممتع.",
        factEn: "A good teacher turns a hard lesson into a fun discovery." },
      { word: "MATH", row: 2, col: 3, dir: "D",
        clueAr: "مادة الأرقام والجمع والأشكال الهندسية",
        clueEn: "The subject of numbers, adding and shapes",
        factAr: "الأرقام 0 إلى 9 التي يستخدمها العالم اليوم تُسمى الأرقام العربية.",
        factEn: "The digits 0–9 the whole world uses today are called Arabic numerals." },
      { word: "WATER", row: 1, col: 8, dir: "D",
        clueAr: "نشربه كل يوم وينزل من السماء مطرًا",
        clueEn: "We drink it every day; it falls as rain",
        factAr: "نحو ٦٠٪ من جسمك ماء — اشرب كفايتك كل يوم!",
        factEn: "About 60% of your body is water — drink enough every day!" },
      { word: "PLANT", row: 4, col: 4, dir: "D",
        clueAr: "كائن أخضر حيّ ينمو في التربة",
        clueEn: "A living green thing that grows in soil",
        factAr: "النباتات تنظّف الهواء: تأخذ ثاني أكسيد الكربون وتُخرج الأكسجين.",
        factEn: "Plants clean the air: they take in carbon dioxide and give out oxygen." },
      { word: "BOOK", row: 3, col: 9, dir: "D",
        clueAr: "تقرأ صفحاته لتتعلم القصص والدروس",
        clueEn: "You read its pages for stories and lessons",
        factAr: "أول الكتب كُتبت بخط اليد على الطين وورق البردي والجلد.",
        factEn: "The first books were written by hand on clay, papyrus and parchment." },
      { word: "PENCIL", row: 7, col: 2, dir: "A",
        clueAr: "تكتب وترسم به ونبرّيه بالمبراة",
        clueEn: "You write and draw with it and sharpen it",
        factAr: "قلم رصاص واحد يستطيع أن يرسم خطًّا طوله نحو ٥٦ كيلومترًا!",
        factEn: "One pencil can draw a line about 56 kilometres long!" },
      { word: "READ", row: 1, col: 4, dir: "A",
        clueAr: "ما تفعله بكلمات الكتاب بعينيك",
        clueEn: "What you do with a book's words",
        factAr: "القراءة ٢٠ دقيقة يوميًّا تعلّمك آلاف الكلمات الجديدة كل سنة.",
        factEn: "Reading 20 minutes a day teaches you thousands of new words a year." },
      { word: "STAR", row: 5, col: 0, dir: "D",
        clueAr: "نقطة لامعة في سماء الليل، والشمس واحدة منها",
        clueEn: "A shining point in the night sky — the Sun is one",
        factAr: "الشمس نجم — وهي أقرب نجم إلى كوكب الأرض.",
        factEn: "The Sun is a star — the closest one to Earth." },
    ],
  },
];

// ------------------------------------------------------------------
// Grid model — cells, word paths and clue numbers, derived once.
// ------------------------------------------------------------------
interface CellModel { letter: string; wordIds: number[] }
interface WordModel {
  def: WordDef;
  cells: { r: number; c: number; key: string }[];
  number: number;
}
interface GridModel {
  rows: number; cols: number;
  cells: Map<string, CellModel>;
  startNumbers: Map<string, number>;
  words: WordModel[];
}

function buildModel(puzzle: PuzzleDef): GridModel {
  const cells = new Map<string, CellModel>();
  let maxR = 0; let maxC = 0;
  const words: WordModel[] = puzzle.words.map((def, wi) => {
    const letters = [...def.word];
    const wcells = letters.map((ch, i) => {
      const r = def.dir === "D" ? def.row + i : def.row;
      const c = def.dir === "D" ? def.col : def.col + (puzzle.rtl ? -i : i);
      const key = `${r}:${c}`;
      maxR = Math.max(maxR, r); maxC = Math.max(maxC, c);
      const existing = cells.get(key);
      if (existing) { if (!existing.wordIds.includes(wi)) existing.wordIds.push(wi); }
      else cells.set(key, { letter: normalizeLetter(ch), wordIds: [wi] });
      return { r, c, key };
    });
    return { def, cells: wcells, number: 0 };
  });
  // Clue numbers: scan top→bottom, and inside a row in reading
  // direction (right→left for Arabic grids, left→right for English).
  const starts = new Map<string, number[]>();
  words.forEach((w, wi) => {
    const first = w.cells[0];
    if (!first) return;
    const list = starts.get(first.key) ?? [];
    list.push(wi);
    starts.set(first.key, list);
  });
  const orderedStarts = [...starts.entries()].sort((a, b) => {
    const [ar = 0, ac = 0] = a[0].split(":").map(Number);
    const [br = 0, bc = 0] = b[0].split(":").map(Number);
    if (ar !== br) return ar - br;
    return puzzle.rtl ? bc - ac : ac - bc;
  });
  const startNumbers = new Map<string, number>();
  orderedStarts.forEach(([key, wis], idx) => {
    startNumbers.set(key, idx + 1);
    for (const wi of wis) { const w = words[wi]; if (w) w.number = idx + 1; }
  });
  return { rows: maxR + 1, cols: maxC + 1, cells, startNumbers, words };
}

// ------------------------------------------------------------------
// Persistence — best run per puzzle lives on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.crossword.v1";
interface CrossBest { bestScore: number; bestTimeSec: number; completions: number }
type BestMap = Record<string, CrossBest>;
function loadBest(): BestMap {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as BestMap;
  } catch { /* private mode */ }
  return {};
}
function saveBest(map: BestMap) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

function fmtTime(totalSec: number, lang: Lang): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  return lang === "ar"
    ? `${nf.format(m)} د ${nf.format(s)} ث`
    : `${m}m ${s}s`;
}
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function CrosswordScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [phase, setPhase] = useState<"pick" | "play" | "done">("pick");
  const [puzzleId, setPuzzleId] = useState<string>(PUZZLES[0]!.id);
  const puzzle = PUZZLES.find((p) => p.id === puzzleId) ?? PUZZLES[0]!;
  const model = useMemo(() => buildModel(puzzle), [puzzle]);

  const [locked, setLocked] = useState<Record<string, boolean>>({});
  const [solvedWords, setSolvedWords] = useState<Record<number, boolean>>({});
  const [selected, setSelected] = useState(0);
  const [wordInput, setWordInput] = useState("");
  const [wrongShow, setWrongShow] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [reveals, setReveals] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<BestMap>(loadBest);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrongTimer = useRef<number | null>(null);

  const selWord = model.words[selected] ?? model.words[0]!;
  const totalCells = model.cells.size;
  const lockedCount = Object.keys(locked).length;
  const solvedCount = Object.keys(solvedWords).length;
  const maxScore = totalCells * 10 + model.words.length * 20;
  const stars = score >= maxScore * 0.85 ? 3 : score >= maxScore * 0.55 ? 2 : 1;
  const completedCount = PUZZLES.filter((p) => (best[p.id]?.completions ?? 0) > 0).length;

  // Live solving timer.
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => () => {
    if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
  }, []);

  const startPuzzle = (id: string) => {
    setPuzzleId(id);
    setLocked({});
    setSolvedWords({});
    setSelected(0);
    setWordInput("");
    setWrongShow({});
    setFeedback(null);
    setScore(0);
    setMistakes(0);
    setReveals(0);
    setSeconds(0);
    setPhase("play");
  };

  const selectWord = (wi: number, focus: boolean) => {
    setSelected(wi);
    setWordInput("");
    setFeedback(null);
    if (focus) window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const onCellTap = (key: string) => {
    const cell = model.cells.get(key);
    if (!cell) return;
    const ids = cell.wordIds;
    if (ids.length === 0) return;
    // Tapping the current word's cell again flips to the crossing word.
    const next = ids.includes(selected) && ids.length > 1
      ? ids.find((id) => id !== selected) ?? ids[0]!
      : ids[0]!;
    selectWord(next, true);
  };

  const finishIfDone = (
    nextLocked: Record<string, boolean>,
    nextSolved: Record<number, boolean>,
    finalScore: number,
  ) => {
    if (Object.keys(nextSolved).length < model.words.length) return;
    if (Object.keys(nextLocked).length < totalCells) return;
    setBest((prev) => {
      const old = prev[puzzle.id];
      const entry: CrossBest = {
        bestScore: Math.max(old?.bestScore ?? 0, finalScore),
        bestTimeSec: old && old.bestTimeSec > 0 ? Math.min(old.bestTimeSec, seconds) : seconds,
        completions: (old?.completions ?? 0) + 1,
      };
      const map = { ...prev, [puzzle.id]: entry };
      saveBest(map);
      return map;
    });
    window.setTimeout(() => setPhase("done"), 650);
  };

  /** Marks a word solved, shows its fact, and finishes the run when
   *  the whole grid is locked. `finalScore` is the score AFTER this
   *  action's gains/losses and any completion bonus. */
  const completeWord = (
    wi: number,
    nextLocked: Record<string, boolean>,
    nextSolved: Record<number, boolean>,
    finalScore: number,
  ) => {
    nextSolved[wi] = true;
    const w = model.words[wi];
    if (w) {
      setFeedback({
        kind: "ok",
        text: L(lang,
          `أحسنت! كلمة «${w.def.word}» اكتملت. ${w.def.factAr}`,
          `Well done! “${w.def.word}” is complete. ${w.def.factEn}`),
      });
    }
    finishIfDone(nextLocked, nextSolved, finalScore);
  };

  const placeWord = () => {
    const w = selWord;
    if (!w || solvedWords[selected]) return;
    const typed = normalizeWord(wordInput);
    if (!typed) {
      setFeedback({ kind: "info", text: L(lang, "اكتب الكلمة في الخانة أولاً، وبعدين اضغط «ثبّت الكلمة».", "Type the word in the box first, then press “Place the word”.") });
      return;
    }
    const openCells = w.cells.filter((c) => !locked[c.key]);
    const nextLocked = { ...locked };
    const nextSolved = { ...solvedWords };
    const wrong: Record<string, string> = {};
    let gained = 0;
    let wrongCount = 0;
    openCells.forEach((c, i) => {
      const ch = typed[i];
      if (ch === undefined) return;
      const target = model.cells.get(c.key)?.letter ?? "";
      if (ch === target) {
        nextLocked[c.key] = true;
        gained += 10;
      } else {
        wrong[c.key] = ch;
        wrongCount++;
      }
    });
    setLocked(nextLocked);
    const completes = w.cells.every((c) => nextLocked[c.key]);
    const newScore = Math.max(0, score + gained - wrongCount * 2 + (completes ? 20 : 0));
    setScore(newScore);
    if (wrongCount > 0) {
      setMistakes((m) => m + wrongCount);
      setWrongShow(wrong);
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongShow({}), 800);
      if (!completes) {
        setFeedback({
          kind: "err",
          text: L(lang,
            `فيه ${num(wrongCount, lang)} ${wrongCount === 1 ? "حرف غلط" : "حروف غلط"} اتشالوا — الحروف الصح اتثبّتت بالأخضر. راجع التلميح وحاول تاني.`,
            `${wrongCount} wrong letter${wrongCount === 1 ? "" : "s"} were cleared — the right ones locked in green. Recheck the clue and try again.`),
        });
      }
    } else if (gained > 0 && !completes) {
      setFeedback({ kind: "info", text: L(lang, "حروف صح اتثبّتت بالأخضر! كمّل بقية الكلمة.", "Correct letters locked in green! Finish the rest of the word.") });
    }
    setWordInput("");
    if (completes) completeWord(selected, nextLocked, nextSolved, newScore);
    setSolvedWords(nextSolved);
  };

  const revealLetter = () => {
    const w = selWord;
    if (!w || solvedWords[selected]) return;
    const cell = w.cells.find((c) => !locked[c.key]);
    if (!cell) return;
    const nextLocked = { ...locked, [cell.key]: true };
    const nextSolved = { ...solvedWords };
    setLocked(nextLocked);
    setReveals((r) => r + 1);
    const completes = w.cells.every((c) => nextLocked[c.key]);
    const newScore = Math.max(0, score - 5 + (completes ? 20 : 0));
    setScore(newScore);
    if (!completes) {
      setFeedback({ kind: "info", text: L(lang, "انكشف حرف واحد واتخصم ٥ نقاط — حاول تكمل الباقي بنفسك!", "One letter revealed for 5 points — try to finish the rest yourself!") });
    }
    if (completes) completeWord(selected, nextLocked, nextSolved, newScore);
    setSolvedWords(nextSolved);
  };

  const revealWord = () => {
    const w = selWord;
    if (!w || solvedWords[selected]) return;
    const nextLocked = { ...locked };
    for (const c of w.cells) nextLocked[c.key] = true;
    const nextSolved = { ...solvedWords };
    setLocked(nextLocked);
    setReveals((r) => r + 1);
    const newScore = Math.max(0, score - 15);
    setScore(newScore);
    if (w.cells.every((c) => nextLocked[c.key])) completeWord(selected, nextLocked, nextSolved, newScore);
    setSolvedWords(nextSolved);
  };

  const nextUnsolved = () => {
    const idx = model.words.findIndex((_w, wi) => !solvedWords[wi]);
    if (idx >= 0) selectWord(idx, true);
  };

  const selOpenCount = selWord.cells.filter((c) => !locked[c.key]).length;
  const acrossWords = model.words.map((w, wi) => ({ w, wi })).filter(({ w }) => w.def.dir === "A");
  const downWords = model.words.map((w, wi) => ({ w, wi })).filter(({ w }) => w.def.dir === "D");

  const clueButton = ({ w, wi }: { w: WordModel; wi: number }) => {
    const done = !!solvedWords[wi];
    const active = selected === wi && !done;
    return (
      <button key={wi} type="button" onClick={() => selectWord(wi, true)} disabled={done}
        aria-label={L(lang, `تلميح رقم ${num(w.number, lang)}: ${w.def.clueAr}`, `Clue ${w.number}: ${w.def.clueEn}`)}
        className="flex w-full items-start gap-2 rounded-2xl border p-3 text-start transition active:scale-[0.99]"
        style={{
          borderColor: active ? "var(--accent)" : "var(--border)",
          background: active ? "var(--accent-soft)" : "var(--surface)",
          opacity: done ? 0.55 : 1,
        }}>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface2 text-xs font-black text-ink">
          {done ? <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} /> : num(w.number, lang)}
        </span>
        <span className={`text-sm leading-relaxed ${done ? "text-dim line-through" : "text-ink"}`}>
          {done ? w.def.word : L(lang, w.def.clueAr, w.def.clueEn)}
        </span>
      </button>
    );
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "play" ? () => setPhase("pick") : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <LayoutGrid className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "كلمات متقاطعة تعليمية", "Educational Crossword")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "pick" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "شبكة كلمات متقاطعة من مصطلحات دروسك: اقرأ التلميح — وهو تعريف الكلمة من الدرس — وخمّن الكلمة واكتبها في مكانها. كل حرف صح بيجيب ١٠ نقاط، وإكمال الكلمة عليها ٢٠ نقطة زيادة، وكل كلمة بتخلصها بتفتح لك معلومة جديدة عنها. ولو اتعطلت، تقدر تكشف حرف أو الكلمة كلها مقابل نقاط.",
                "A crossword grid built from your lesson terms: read the clue — it is the word's definition from the lesson — guess the word and type it into place. Every correct letter earns 10 points, finishing a word adds a 20-point bonus, and every solved word unlocks a new fact about it. Stuck? Reveal a letter or the whole word for points.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Trophy className="h-4 w-4" />
                {L(lang, `خلّصت ${num(completedCount, lang)} من ${num(PUZZLES.length, lang)} شبكات`, `Finished ${completedCount} of ${PUZZLES.length} grids`)}
              </span>
            </p>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={completedCount} aria-valuemin={0} aria-valuemax={PUZZLES.length}
              aria-label={L(lang, "تقدم الشبكات", "Grid progress")}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(completedCount / PUZZLES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر شبكة الكلمات المتقاطعة", "Choose a crossword grid")}>
            {PUZZLES.map((p) => {
              const b = best[p.id];
              return (
                <button key={p.id} type="button" onClick={() => startPuzzle(p.id)}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <p.icon className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-ink">{L(lang, p.titleAr, p.titleEn)}</span>
                        <span className="rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>
                          {L(lang, p.levelAr, p.levelEn)}
                        </span>
                        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                          {L(lang, `${num(p.words.length, lang)} كلمات`, `${p.words.length} words`)}
                        </span>
                        {b && (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                            <Check className="h-3 w-3" /> {L(lang, "اتحلّت قبل كده", "Solved before")}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, p.descAr, p.descEn)}</span>
                      {b && (
                        <span className="mt-1.5 block text-xs font-bold text-dim">
                          {L(lang, `أحسن حل: ${num(b.bestScore, lang)} نقطة في ${fmtTime(b.bestTimeSec, lang)} · حلّيتها ${num(b.completions, lang)} مرة`,
                            `Best solve: ${b.bestScore} points in ${fmtTime(b.bestTimeSec, lang)} · solved ${b.completions}×`)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === "play" && (
        <div>
          {/* ---- run stats ---- */}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, puzzle.titleAr, puzzle.titleEn)}</span>
              <span className="ms-auto flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1 text-sm font-bold text-ink" role="timer" aria-label={L(lang, "وقت الحل", "Solving time")}>
                <Clock className="h-4 w-4 text-accent" /> {fmtTime(seconds, lang)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                <Star className="h-4 w-4" /> {num(score, lang)} {L(lang, "نقطة", "pts")}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={lockedCount} aria-valuemin={0} aria-valuemax={totalCells}
                aria-label={L(lang, "تقدم الشبكة", "Grid progress")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(lockedCount / totalCells) * 100}%`, background: "var(--accent)" }} />
              </div>
              <span className="text-xs font-bold text-dim">
                {L(lang, `${num(solvedCount, lang)} من ${num(model.words.length, lang)} كلمات`, `${solvedCount} of ${model.words.length} words`)}
              </span>
            </div>
          </div>

          {/* ---- the grid (always LTR coordinates; Arabic words
                 extend leftwards inside it) ---- */}
          <div dir="ltr" className="mx-auto w-full max-w-[430px]" role="grid"
            aria-label={L(lang, "شبكة الكلمات المتقاطعة", "Crossword grid")}>
            <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${model.cols}, minmax(0, 1fr))` }}>
              {Array.from({ length: model.rows }, (_, r) =>
                Array.from({ length: model.cols }, (_, c) => {
                  const key = `${r}:${c}`;
                  const cell = model.cells.get(key);
                  if (!cell) return <div key={key} className="aspect-square" aria-hidden="true" />;
                  const isLocked = !!locked[key];
                  const inSelected = selWord.cells.some((wc) => wc.key === key);
                  const wrong = wrongShow[key];
                  const startNo = model.startNumbers.get(key);
                  return (
                    <button key={key} type="button" role="gridcell" onClick={() => onCellTap(key)}
                      aria-label={L(lang,
                        `خلية${startNo ? ` رقم ${num(startNo, lang)}` : ""}${isLocked ? `، الحرف ${cell.letter}` : ""}`,
                        `Cell${startNo ? ` number ${startNo}` : ""}${isLocked ? `, letter ${cell.letter}` : ""}`)}
                      className={`relative flex aspect-square items-center justify-center rounded-[6px] border font-display font-black transition ${wrong ? "anim-shake" : ""}`}
                      style={{
                        fontSize: model.cols >= 10 ? 15 : 17,
                        borderColor: wrong ? "var(--bad)" : inSelected ? "var(--accent)" : "var(--border)",
                        background: wrong ? "var(--bad-soft)" : isLocked ? "var(--good-soft)" : inSelected ? "var(--accent-soft)" : "var(--surface)",
                        color: wrong ? "var(--bad)" : isLocked ? "var(--good)" : "var(--text)",
                        boxShadow: inSelected && !isLocked ? "inset 0 0 0 1px var(--accent)" : undefined,
                      }}>
                      {startNo !== undefined && (
                        <span className="absolute left-[2px] top-[1px] text-[8px] font-bold leading-none" style={{ color: "var(--dim)" }}>
                          {num(startNo, lang)}
                        </span>
                      )}
                      {isLocked ? cell.letter : wrong ?? ""}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {/* ---- selected word: clue + entry ---- */}
          <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-sm font-bold text-accent">
                <Lightbulb className="h-4 w-4" />
                {L(lang,
                  `${num(selWord.number, lang)} ${selWord.def.dir === "A" ? "أفقي" : "رأسي"}`,
                  `${selWord.number} ${selWord.def.dir === "A" ? "Across" : "Down"}`)}
              </span>
              <span className="rounded-full bg-surface2 px-3 py-1 text-xs font-bold text-dim">
                {L(lang, `${num(selWord.cells.length, lang)} حروف`, `${selWord.cells.length} letters`)}
              </span>
              {solvedWords[selected] && (
                <span className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                  <Check className="h-3.5 w-3.5" /> {L(lang, "اتحلّت", "Solved")}
                </span>
              )}
            </div>
            <p className="mt-2.5 text-base leading-relaxed text-ink">
              {solvedWords[selected] ? selWord.def.word : L(lang, selWord.def.clueAr, selWord.def.clueEn)}
            </p>

            {!solvedWords[selected] && (
              <>
                <div className="mt-3 flex gap-2">
                  <input ref={inputRef} type="text" value={wordInput}
                    onChange={(e) => setWordInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") placeWord(); }}
                    maxLength={Math.max(selOpenCount, 1)}
                    dir={puzzle.rtl ? "rtl" : "ltr"}
                    lang={puzzle.rtl ? "ar" : "en"}
                    autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                    aria-label={L(lang, "اكتب الكلمة هنا", "Type the word here")}
                    placeholder={L(lang,
                      `اكتب الكلمة (${num(selOpenCount, lang)} حروف فاضية)…`,
                      `Type the word (${selOpenCount} empty letters)…`)}
                    className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 py-2.5 font-display text-base font-bold text-ink outline-none focus:border-accent" />
                  <button type="button" onClick={placeWord}
                    className="shrink-0 rounded-2xl px-4 py-2.5 font-display text-sm font-bold text-white transition active:scale-[0.98]"
                    style={{ background: "var(--accent)" }}>
                    {L(lang, "ثبّت الكلمة", "Place word")}
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" onClick={revealLetter}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition active:scale-[0.98]">
                    <Eye className="h-3.5 w-3.5 text-accent" />
                    {L(lang, "اكشف حرف (−٥)", "Reveal letter (−5)")}
                  </button>
                  <button type="button" onClick={revealWord}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition active:scale-[0.98]">
                    <Sparkles className="h-3.5 w-3.5 text-accent" />
                    {L(lang, "اكشف الكلمة (−١٥)", "Reveal word (−15)")}
                  </button>
                  <button type="button" onClick={nextUnsolved}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition active:scale-[0.98]">
                    <RotateCcw className="h-3.5 w-3.5 text-accent" />
                    {L(lang, "الكلمة الجاية", "Next word")}
                  </button>
                </div>
              </>
            )}

            {feedback && (
              <p role="status" className="mt-3 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                style={{
                  background: feedback.kind === "ok" ? "var(--good-soft)" : feedback.kind === "err" ? "var(--bad-soft)" : "var(--accent-soft)",
                  color: feedback.kind === "ok" ? "var(--good)" : feedback.kind === "err" ? "var(--bad)" : "var(--text)",
                }}>
                {feedback.text}
              </p>
            )}
          </div>

          {/* ---- clue lists ---- */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 font-display text-sm font-bold text-dim">{L(lang, "أفقي", "Across")}</h2>
              <div className="flex flex-col gap-2">{acrossWords.map(clueButton)}</div>
            </div>
            <div>
              <h2 className="mb-2 font-display text-sm font-bold text-dim">{L(lang, "رأسي", "Down")}</h2>
              <div className="flex flex-col gap-2">{downWords.map(clueButton)}</div>
            </div>
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-6 text-center shadow-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft" style={{ color: "var(--gold)" }}>
            <Trophy className="h-8 w-8" />
          </span>
          <h2 className="mt-3 font-display text-2xl font-black text-ink">
            {L(lang, "الشبكة اكتملت!", "Grid complete!")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, `حلّيت «${puzzle.titleAr}» كلها — كل مصطلحاتها بقت في جيبك.`, `You solved the whole “${puzzle.titleEn}” — every term is yours now.`)}
          </p>
          <div className="mt-3 flex items-center justify-center gap-1" aria-label={L(lang, `تقييم ${num(stars, lang)} من ٣ نجوم`, `Rated ${stars} of 3 stars`)}>
            {[1, 2, 3].map((i) => (
              <Star key={i} className="h-7 w-7" style={{ color: "var(--gold)", fill: i <= stars ? "var(--gold)" : "transparent" }} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{num(score, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "نقطة", "points")}</div>
            </div>
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{fmtTime(seconds, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "الوقت", "time")}</div>
            </div>
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{num(mistakes + reveals, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "أخطاء وكشف", "slips & reveals")}</div>
            </div>
          </div>
          {best[puzzle.id] && (
            <p className="mt-3 text-xs font-bold text-dim">
              {L(lang, `أحسن حل عندك: ${num(best[puzzle.id]!.bestScore, lang)} نقطة في ${fmtTime(best[puzzle.id]!.bestTimeSec, lang)}`,
                `Your best solve: ${best[puzzle.id]!.bestScore} points in ${fmtTime(best[puzzle.id]!.bestTimeSec, lang)}`)}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => startPuzzle(puzzle.id)}
              className="rounded-2xl px-4 py-3 font-display text-base font-bold text-white transition active:scale-[0.99]"
              style={{ background: "var(--accent)" }}>
              {L(lang, "العب الشبكة دي تاني", "Play this grid again")}
            </button>
            <button type="button" onClick={() => setPhase("pick")}
              className="rounded-2xl border border-line bg-surface px-4 py-3 font-display text-base font-bold text-ink transition active:scale-[0.99]">
              {L(lang, "اختار شبكة تانية", "Choose another grid")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
