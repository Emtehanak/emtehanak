// Interactive mixed exam (امتحان تفاعلي مختلط): an exam whose items are
// not only multiple choice. From the same bank sample `startExam`
// returns, the screen derives — live, from the bank's own content —
// ordering items (a question's four numeric options arranged from
// smallest to largest — by dragging the row handle, or the up/down
// buttons), matching items (four questions matched to their correct
// answers — by dragging an answer chip onto its question, or tap
// question → tap answer), picture questions (primary-grade questions
// whose concept has an illustration, presented picture-first) and
// tap-on-the-picture items (a fixed set over the platform's own
// illustrations: tap the sun / the triangle / the flower…). Every item
// is graded into the ordinary attempt-detail shape, so the result is
// recorded through the existing `recordAttempt` action and reviews
// exactly like a normal exam in Progress.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Clock, GripVertical, Hand, ListOrdered,
Loader2, Moon, MousePointerClick, Rows3, ShieldAlert, Sun, Trophy, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { useAntiCheatGuard } from "./antiCheat";
import { ReadQuestionButton } from "./ReadQuestion";
import {
gradeName, subjectName, t, type DictKey, type Lang, type StageId,
} from "./i18n";
import illusShapes from "./assets/illus/illus-shapes.webp";
import illusAnimals from "./assets/illus/illus-animals.webp";
import illusPlant from "./assets/illus/illus-plant.webp";
import illusSolar from "./assets/illus/illus-solar.webp";
import illusCounting from "./assets/illus/illus-counting.webp";
import illusWater from "./assets/illus/illus-water.webp";

type Question = ApiResponse<typeof api, "startExam">["questions"][number];
type DetailItem = Question & { chosen: number | null };
type Mode = "exam" | "practice";

export interface IxResult {
  bankId: string;
  stage: StageId;
  grade: string;
  subject: string;
  topic: string | null;
  mode: Mode;
  detail: DetailItem[];
  correct: number;
  durationSec: number;
  timedOut: boolean;
  // Anti-cheat episodes recorded during this exam sitting (0 in practice
  // mode, which is never guarded).
  cheatCount: number;
}

// ---------- illustration matcher (same concept rules as the exam UI) ----------

function illusFor(q: Question, grade: string, lang: Lang): { src: string; alt: string } | null {
  if (!grade.startsWith("prim")) return null;
  const s = q.q;
  if (/شمس|قمر|كوكب|نجم|فضاء|المجموعة الشمسية|\bsun\b|\bmoon\b|planet|star/i.test(s))
    return { src: illusSolar, alt: t(lang, "illusSolar") };
  if (/مثلث|مربع|دائرة|مستطيل|مكعب|هرم|شكل هندسي|triangle|circle|square|rectangle/i.test(s))
    return { src: illusShapes, alt: t(lang, "illusShapes") };
  if (/حيوان|أسد|أرنب|قطة|كلب|طائر|سمكة|فيل|بقرة|حصان|animal|lion|rabbit|\bcat\b|\bdog\b|bird|fish|elephant/i.test(s))
    return { src: illusAnimals, alt: t(lang, "illusAnimals") };
  if (/نبات|شجرة|زهرة|ورقة|جذر|بذرة|plant|flower|leaf|tree|seed/i.test(s))
    return { src: illusPlant, alt: t(lang, "illusPlant") };
  if (/تفاح|بالون|برتقال|موز|فراولة|عنب|apple|balloon|orange|banana/i.test(s) && !/\d|صورة/.test(s))
    return { src: illusCounting, alt: t(lang, "illusCounting") };
  if (/ماء|مطر|بحر|نهر|سحاب|غيوم|water|rain|\bsea\b|river|cloud/i.test(s))
    return { src: illusWater, alt: t(lang, "illusWater") };
  return null;
}

// ---------- tap-on-the-picture items ----------
// Regions are fractions of the illustration's own box; the container
// uses the image's real aspect ratio, so a tap maps 1:1 onto them.

interface HotspotRegion { labelKey: DictKey; promptKey: DictKey; x: number; y: number; w: number; h: number }
interface HotspotDef { id: string; src: string; aspect: string; regions: HotspotRegion[] }

const HOTSPOT_DEFS: Record<string, HotspotDef> = {
  solar: {
    id: "solar", src: illusSolar, aspect: "3/2",
    regions: [
      { labelKey: "ixLblSun", promptKey: "ixTapSun", x: 0.33, y: 0.14, w: 0.38, h: 0.60 },
      { labelKey: "ixLblEarth", promptKey: "ixTapEarth", x: 0.47, y: 0.73, w: 0.17, h: 0.24 },
      { labelKey: "ixLblMars", promptKey: "ixTapMars", x: 0.69, y: 0.17, w: 0.15, h: 0.21 },
      { labelKey: "ixLblSaturn", promptKey: "ixTapSaturn", x: 0.04, y: 0.39, w: 0.27, h: 0.24 },
    ],
  },
  water: {
    id: "water", src: illusWater, aspect: "3/2",
    regions: [
      { labelKey: "ixLblSun", promptKey: "ixTapSun", x: 0.41, y: 0.01, w: 0.18, h: 0.24 },
      { labelKey: "ixLblCloud", promptKey: "ixTapCloud", x: 0.06, y: 0.12, w: 0.30, h: 0.20 },
      { labelKey: "ixLblRain", promptKey: "ixTapRain", x: 0.09, y: 0.31, w: 0.24, h: 0.20 },
      { labelKey: "ixLblRiver", promptKey: "ixTapRiver", x: 0.32, y: 0.55, w: 0.30, h: 0.30 },
    ],
  },
  plant: {
    id: "plant", src: illusPlant, aspect: "3/1",
    regions: [
      { labelKey: "ixLblSeed", promptKey: "ixTapSeed", x: 0.06, y: 0.58, w: 0.17, h: 0.40 },
      { labelKey: "ixLblSun", promptKey: "ixTapSun", x: 0.48, y: 0.02, w: 0.17, h: 0.36 },
      { labelKey: "ixLblFlower", promptKey: "ixTapFlower", x: 0.84, y: 0.26, w: 0.12, h: 0.20 },
      { labelKey: "ixLblWateringCan", promptKey: "ixTapWateringCan", x: 0.82, y: 0.04, w: 0.18, h: 0.28 },
    ],
  },
  shapes: {
    id: "shapes", src: illusShapes, aspect: "3/2",
    regions: [
      { labelKey: "ixLblTriangle", promptKey: "ixTapTriangle", x: 0.04, y: 0.08, w: 0.27, h: 0.40 },
      { labelKey: "ixLblCircle", promptKey: "ixTapCircle", x: 0.34, y: 0.08, w: 0.26, h: 0.39 },
      { labelKey: "ixLblSquare", promptKey: "ixTapSquare", x: 0.66, y: 0.09, w: 0.28, h: 0.39 },
      { labelKey: "ixLblRectangle", promptKey: "ixTapRectangle", x: 0.05, y: 0.58, w: 0.29, h: 0.30 },
      { labelKey: "ixLblStar", promptKey: "ixTapStar", x: 0.67, y: 0.51, w: 0.28, h: 0.38 },
    ],
  },
};

// ---------- item model ----------

type IxItem =
  | { kind: "mcq"; q: Question }
  | { kind: "image"; q: Question; illus: { src: string; alt: string } }
  | { kind: "order"; source: Question; values: string[]; sortedIdx: number[] }
  | { kind: "match"; pairs: Question[]; choices: string[] }
  | { kind: "hotspot"; def: HotspotDef; target: number };

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Parses an option as a plain number (Western or Arabic-Indic digits,
 *  decimals and simple fractions); null when it is anything else. */
function parseNum(raw: string): number | null {
  const s = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/[٬\s]/g, "")
    .trim();
  const frac = /^(-?\d+)\/(-?\d+)$/.exec(s);
  if (frac) {
    const den = Number(frac[2]);
    return den === 0 ? null : Number(frac[1]) / den;
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

function buildItems(questions: Question[], count: number, grade: string, subject: string, lang: Lang, seed: number): IxItem[] {
  const rand = mulberry(seed);
  const items: IxItem[] = [];
  let entries = 0;
  const used = new Set<number>();
  const pool = questions.map((q, i) => ({ q, i }));

  // 1) tap-on-the-picture items (primary grades only): science draws
  // from the solar / water / plant scenes, maths from the shapes scene.
  if (grade.startsWith("prim")) {
    const defIds = subject === "math" ? ["shapes"] : subject === "science" ? ["solar", "water", "plant"] : [];
    const defs = shuffled(defIds.map((id) => HOTSPOT_DEFS[id]!).filter(Boolean), rand);
    for (const def of defs.slice(0, 2)) {
      if (entries >= count) break;
      const target = Math.floor(rand() * def.regions.length);
      items.push({ kind: "hotspot", def, target });
      entries += 1;
    }
  }

  // 2) matching groups of four questions (each group = 4 entries).
  const maxGroups = Math.max(1, Math.floor(count / 16));
  let groups = 0;
  while (groups < maxGroups && entries + 4 <= count) {
    const avail = pool.filter((p) => !used.has(p.i));
    if (avail.length < 4) break;
    const group = avail.slice(0, 4);
    const answers = group.map((p) => p.q.options[p.q.answer] ?? "");
    if (new Set(answers).size !== 4 || answers.some((a) => !a)) break;
    group.forEach((p) => used.add(p.i));
    items.push({ kind: "match", pairs: group.map((p) => p.q), choices: shuffled(answers, rand) });
    entries += 4;
    groups++;
  }

  // 3) ordering items from questions whose four options are numbers.
  const maxOrders = Math.max(1, Math.ceil(count / 5));
  let orders = 0;
  for (const p of pool) {
    if (orders >= maxOrders || entries >= count) break;
    if (used.has(p.i)) continue;
    const nums = p.q.options.map(parseNum);
    if (nums.some((n) => n === null) || new Set(nums).size !== 4) continue;
    const sortedIdx = [0, 1, 2, 3].sort((a, b) => (nums[a]! - nums[b]!));
    used.add(p.i);
    items.push({ kind: "order", source: p.q, values: p.q.options, sortedIdx });
    entries += 1;
    orders++;
  }

  // 4) fill the rest: picture questions where an illustration matches,
  // plain multiple choice otherwise.
  for (const p of pool) {
    if (entries >= count) break;
    if (used.has(p.i)) continue;
    used.add(p.i);
    const illus = illusFor(p.q, grade, lang);
    items.push(illus ? { kind: "image", q: p.q, illus } : { kind: "mcq", q: p.q });
    entries += 1;
  }
  return items;
}

// ---------- per-item answer state ----------

interface ItemState {
  chosen: number | null;          // mcq / image
  order: number[];                // order: current arrangement of value indices
  assign: (number | null)[];      // match: per pair, index into choices
  hot: number | null;             // hotspot: chosen region index
  marker: { x: number; y: number } | null;
  locked: boolean;                // practice mode: confirmed & graded
}

function initialState(item: IxItem, rand: () => number): ItemState {
  return {
    chosen: null,
    order: item.kind === "order" ? shuffled([0, 1, 2, 3], rand) : [],
    assign: item.kind === "match" ? item.pairs.map(() => null) : [],
    hot: null,
    marker: null,
    locked: false,
  };
}

/** Grades one item into attempt-detail entries (MCQ-shaped). */
function gradeItem(item: IxItem, st: ItemState, lang: Lang, rand: () => number): DetailItem[] {
  if (item.kind === "mcq" || item.kind === "image") {
    return [{ ...item.q, chosen: st.chosen }];
  }
  if (item.kind === "hotspot") {
    const region = item.def.regions[item.target]!;
    return [{
      q: t(lang, region.promptKey),
      options: item.def.regions.map((r) => t(lang, r.labelKey)),
      answer: item.target,
      why: t(lang, "ixHotspotWhy"),
      chosen: st.hot,
    }];
  }
  if (item.kind === "order") {
    const correctSeq = item.sortedIdx.map((i) => item.values[i]!);
    const studentSeq = st.order.map((i) => item.values[i]!);
    const correctStr = correctSeq.join(" ، ");
    const candidates = [correctStr];
    const reversed = [...correctSeq].reverse().join(" ، ");
    if (!candidates.includes(reversed)) candidates.push(reversed);
    const swapped = [...correctSeq];
    [swapped[0], swapped[1]] = [swapped[1]!, swapped[0]!];
    const swappedStr = swapped.join(" ، ");
    if (!candidates.includes(swappedStr)) candidates.push(swappedStr);
    const rotated = [...correctSeq.slice(1), correctSeq[0]!].join(" ، ");
    if (!candidates.includes(rotated)) candidates.push(rotated);
    while (candidates.length < 4) candidates.push(candidates[1] ?? correctStr);
    const options = shuffled(candidates.slice(0, 4), rand);
    const answer = options.indexOf(correctStr);
    const studentStr = studentSeq.join(" ، ");
    const found = options.indexOf(studentStr);
    const chosen = found >= 0 ? found : (answer + 1) % 4;
    return [{
      q: `${t(lang, "ixOrderPromptAsc")}: ${shuffled(item.values, rand).join(" ، ")}`,
      options,
      answer,
      why: `${t(lang, "ixOrderWhy")} ${item.source.why}`,
      chosen: st.order.length ? chosen : null,
    }];
  }
  // match: one detail entry per pair — the question, the four answer
  // texts as options, and the text the student matched to it.
  return item.pairs.map((q, i) => ({
    ...q,
    options: item.choices,
    answer: item.choices.indexOf(q.options[q.answer] ?? ""),
    chosen: st.assign[i] ?? null,
  }));
}

function itemIsCorrect(item: IxItem, st: ItemState): boolean[] {
  if (item.kind === "mcq" || item.kind === "image") return [st.chosen === item.q.answer];
  if (item.kind === "hotspot") return [st.hot === item.target];
  if (item.kind === "order") return [st.order.every((v, i) => v === item.sortedIdx[i])];
  return item.pairs.map((q, i) => {
    const want = item.choices.indexOf(q.options[q.answer] ?? "");
    return st.assign[i] === want;
  });
}

function itemAnswered(item: IxItem, st: ItemState): boolean {
  if (item.kind === "mcq" || item.kind === "image") return st.chosen !== null;
  if (item.kind === "hotspot") return st.hot !== null;
  if (item.kind === "order") return true; // an arrangement always exists
  return st.assign.every((a) => a !== null);
}

// ---------- screen ----------

export function InteractiveExamScreen({ lang, theme, onToggleTheme, token, bankId, stage, grade, subject, topic, mode, count, minutes, onQuit, onComplete }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  bankId: string;
  stage: StageId;
  grade: string;
  subject: string;
  topic: string | null;
  mode: Mode;
  count: number;
  minutes: number;
  onQuit: () => void;
  onComplete: (result: IxResult) => void;
}) {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 2_000_000_000));
  // The exact count startExam samples with — the read-aloud button
  // passes it back so the server re-derives the identical sample.
  const fetchCount = Math.min(200, count + 12);
  const [idx, setIdx] = useState(0);
  const [states, setStates] = useState<ItemState[] | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(minutes > 0 ? minutes * 60 : null);
  const startedAtRef = useRef(Date.now());
  const finishedRef = useRef(false);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const NextIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  const startM = useMutation({
    mutationFn: async () => await api.startExam({
      token: token ?? undefined,
      bankId,
      count: fetchCount,
      seed,
      topic: topic ?? undefined,
    }),
    onSuccess: (data) => setQuestions(data.questions),
    onError: () => setLoadError(true),
  });

  useEffect(() => { startM.mutate(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(
    () => (questions ? buildItems(questions, count, grade, subject, lang, seed) : null),
    [questions, count, grade, subject, lang, seed],
  );

  useEffect(() => {
    if (items && !states) {
      const rand = mulberry(seed ^ 0x9e3779b9);
      setStates(items.map((it) => initialState(it, rand)));
    }
  }, [items, states, seed]);

  const recordM = useMutation({
    mutationFn: async (args: Parameters<typeof api.recordAttempt>[0]) => await api.recordAttempt(args),
  });

  // Anti-cheat: leaving the screen during a real exam is reported to the
  // server the moment it happens (fire-and-forget — a failed report must
  // never interrupt the exam, so errors are swallowed on purpose).
  const reportCheatM = useMutation({
    mutationFn: async (args: Parameters<typeof api.reportCheatAttempt>[0]) => await api.reportCheatAttempt(args),
    onError: () => { /* best effort: the exam continues regardless */ },
  });
  const guard = useAntiCheatGuard(mode === "exam" && items !== null, (kind) => {
    if (token) {
      reportCheatM.mutate({ token, bankId, stage, grade, subject, examKind: "interactive", kind });
    }
  });

  const finish = (timedOut: boolean) => {
    if (finishedRef.current || !items || !states) return;
    finishedRef.current = true;
    const rand = mulberry(seed ^ 0x51ab);
    const detail: DetailItem[] = [];
    items.forEach((item, i) => { detail.push(...gradeItem(item, states[i]!, lang, rand)); });
    const correct = detail.filter((d) => d.chosen === d.answer).length;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    recordM.mutate({
      token: token ?? undefined,
      bankId, stage, grade, subject,
      topic: topic ?? null,
      mode,
      total: detail.length,
      correct,
      durationSec,
      timeLimitSec: minutes > 0 ? minutes * 60 : null,
      detail,
    });
    onComplete({ bankId, stage, grade, subject, topic, mode, detail, correct, durationSec, timedOut, cheatCount: guard.count });
  };

  // countdown
  useEffect(() => {
    if (minutes <= 0) return;
    const iv = window.setInterval(() => {
      const left = Math.max(0, Math.round((startedAtRef.current + minutes * 60_000 - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) { window.clearInterval(iv); finish(true); }
    }, 500);
    return () => window.clearInterval(iv);
  }, [minutes, items, states]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchState = (i: number, patch: Partial<ItemState>) => {
    setStates((prev) => (prev ? prev.map((s, j) => (j === i ? { ...s, ...patch } : s)) : prev));
  };

  const header = (
    <header className="flex items-center gap-2 py-3">
      <button type="button" onClick={() => (confirmQuit ? onQuit() : setConfirmQuit(true))}
        aria-label={t(lang, "back")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
        <BackIcon className="h-5 w-5" />
      </button>
      <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
        <ListOrdered className="h-5 w-5 shrink-0 text-accent" />
        <span className="truncate">{t(lang, "ixTitle")} · {subjectName(subject, lang)}</span>
      </h1>
      {secondsLeft !== null && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface2 px-2.5 py-1 text-sm font-bold" dir="ltr">
          <Clock className="h-4 w-4" />
          {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
        </span>
      )}
      <button type="button" onClick={onToggleTheme}
        aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
        {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </header>
  );

  if (loadError) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        {header}
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm font-bold" style={{ color: "var(--bad)" }}>
          {t(lang, "loadError")}
        </p>
        <button type="button" onClick={onQuit} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-bold text-white">
          {t(lang, "back")}
        </button>
      </main>
    );
  }

  if (!items || !states) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-dim">
          <Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "loadingQuestions")}
        </p>
      </main>
    );
  }

  const item = items[idx]!;
  const st = states[idx]!;
  const practice = mode === "practice";
  const locked = practice && st.locked;
  const correctFlags = locked ? itemIsCorrect(item, st) : null;
  const answeredCount = items.filter((it, i) => itemAnswered(it, states[i]!)).length;

  const kindMeta = {
    mcq: { icon: Rows3, label: t(lang, "ixKindMcq") },
    image: { icon: MousePointerClick, label: t(lang, "ixKindImage") },
    order: { icon: ListOrdered, label: t(lang, "ixKindOrder") },
    match: { icon: Hand, label: t(lang, "ixKindMatch") },
    hotspot: { icon: MousePointerClick, label: t(lang, "ixKindHotspot") },
  }[item.kind];
  const KindIcon = kindMeta.icon;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      {header}
      {confirmQuit && (
        <p className="mb-3 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          {t(lang, "ixQuitConfirm")}
          <button type="button" onClick={onQuit} className="shrink-0 rounded-lg bg-white/60 px-2.5 py-1 text-xs font-bold">
            {t(lang, "back")}
          </button>
        </p>
      )}
      {/* Anti-cheat status (exam mode only): quiet notice while clean,
          a red count once leaving the screen has been recorded. */}
      {mode === "exam" && (
        <p className="mb-3 flex items-center gap-1.5 text-xs font-bold"
          style={{ color: guard.count > 0 ? "var(--bad)" : "var(--dim)" }} role="status">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {guard.count > 0
            ? t(lang, "cheatCountChip", { n: guard.count })
            : t(lang, "antiCheatActive")}
        </p>
      )}
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-dim">
        <span>{t(lang, "ixItemOf", { a: idx + 1, b: items.length })}</span>
        <span>{gradeName(grade, lang)}{topic ? ` · ${topic}` : ""}</span>
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={idx + 1} aria-valuemax={items.length}>
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((idx + 1) / items.length) * 100}%` }} />
      </div>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
          <KindIcon className="h-3.5 w-3.5" /> {kindMeta.label}
        </p>

        {(item.kind === "mcq" || item.kind === "image") && (
          <div>
            {item.kind === "image" && (
              <img src={item.illus.src} alt={item.illus.alt} className="mb-3 w-full rounded-2xl object-cover" />
            )}
            <p className="mb-3 font-display text-lg font-bold leading-relaxed">{item.q.q}</p>
            {/* Read-aloud: the platform reads this question and its
                choices in its natural voice (the item's question is
                located in the sitting's sample so the server can
                re-derive and voice exactly it). */}
            {token && questions && questions.indexOf(item.q) >= 0 && (
              <div className="mb-3">
                <ReadQuestionButton
                  token={token}
                  bankId={bankId}
                  seed={seed}
                  count={fetchCount}
                  topic={topic}
                  index={questions.indexOf(item.q)}
                  lang={lang}
                />
              </div>
            )}
            <div className="flex flex-col gap-2">
              {item.q.options.map((opt, oi) => {
                const isChosen = st.chosen === oi;
                const showRight = locked && oi === item.q.answer;
                const showWrong = locked && isChosen && oi !== item.q.answer;
                return (
                  <button key={oi} type="button" disabled={locked}
                    onClick={() => patchState(idx, { chosen: oi, locked: practice })}
                    aria-pressed={isChosen}
                    className="min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition active:scale-[0.99] disabled:opacity-90"
                    style={{
                      borderColor: showRight ? "var(--good)" : showWrong ? "var(--bad)" : isChosen ? "var(--accent)" : "var(--border)",
                      background: showRight ? "var(--good-soft)" : showWrong ? "var(--bad-soft)" : isChosen ? "var(--accent-soft)" : "var(--surface)",
                    }}>
                    {opt}
                    {showRight && <Check className="ms-2 inline h-4.5 w-4.5" style={{ color: "var(--good)" }} />}
                    {showWrong && <X className="ms-2 inline h-4.5 w-4.5" style={{ color: "var(--bad)" }} />}
                  </button>
                );
              })}
            </div>
            {locked && <p className="mt-3 text-sm leading-relaxed text-dim">{item.q.why}</p>}
          </div>
        )}

        {item.kind === "order" && (
          <OrderItem item={item} st={st} locked={locked} practice={practice} lang={lang}
            onChange={(order) => patchState(idx, { order })}
            onLock={() => patchState(idx, { locked: true })} />
        )}

        {item.kind === "match" && (
          <MatchItem item={item} st={st} locked={locked} practice={practice} lang={lang}
            onChange={(assign) => patchState(idx, { assign })}
            onLock={() => patchState(idx, { locked: true })}
            flags={correctFlags} />
        )}

        {item.kind === "hotspot" && (
          <div>
            <p className="mb-3 font-display text-lg font-bold leading-relaxed">{t(lang, item.def.regions[item.target]!.promptKey)}</p>
            <div className="relative w-full overflow-hidden rounded-2xl" style={{ aspectRatio: item.def.aspect }}
              onClick={(e) => {
                if (locked) return;
                const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width;
                const y = (e.clientY - rect.top) / rect.height;
                const hit = item.def.regions.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
                patchState(idx, { marker: { x, y }, hot: hit >= 0 ? hit : st.hot });
              }}>
              <img src={item.def.src} alt="" className="absolute inset-0 h-full w-full object-cover" />
              {locked && (
                <span className="pointer-events-none absolute rounded-xl border-4 border-dashed"
                  style={{
                    left: `${item.def.regions[item.target]!.x * 100}%`, top: `${item.def.regions[item.target]!.y * 100}%`,
                    width: `${item.def.regions[item.target]!.w * 100}%`, height: `${item.def.regions[item.target]!.h * 100}%`,
                    borderColor: "var(--good)",
                  }} />
              )}
              {st.marker && (
                <span className="pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white shadow"
                  style={{
                    left: `${st.marker.x * 100}%`, top: `${st.marker.y * 100}%`,
                    background: locked ? (st.hot === item.target ? "var(--good)" : "var(--bad)") : "var(--accent)",
                  }}>
                  <MousePointerClick className="h-4.5 w-4.5" />
                </span>
              )}
            </div>
            <p className="mt-2 text-xs font-bold text-dim">{t(lang, "ixHotspotHint")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {item.def.regions.map((r, ri) => {
                const isChosen = st.hot === ri;
                const showRight = locked && ri === item.target;
                const showWrong = locked && isChosen && ri !== item.target;
                return (
                  <button key={ri} type="button" disabled={locked} aria-pressed={isChosen}
                    onClick={() => patchState(idx, { hot: ri, marker: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, locked: false })}
                    className="min-h-11 rounded-full border-2 px-4 font-bold disabled:opacity-90"
                    style={{
                      borderColor: showRight ? "var(--good)" : showWrong ? "var(--bad)" : isChosen ? "var(--accent)" : "var(--border)",
                      background: showRight ? "var(--good-soft)" : showWrong ? "var(--bad-soft)" : isChosen ? "var(--accent-soft)" : "var(--surface)",
                    }}>
                    {t(lang, r.labelKey)}
                  </button>
                );
              })}
            </div>
            {practice && !locked && st.hot !== null && (
              <button type="button" onClick={() => patchState(idx, { locked: true })}
                className="mt-3 min-h-11 w-full rounded-xl bg-accent px-4 font-bold text-white">
                {t(lang, "checkAnswer")}
              </button>
            )}
            {locked && <p className="mt-3 text-sm leading-relaxed text-dim">{t(lang, "ixHotspotWhy")}</p>}
          </div>
        )}
      </section>

      <div className="mt-4 flex items-center gap-2.5">
        <button type="button" disabled={idx === 0} onClick={() => setIdx(idx - 1)}
          className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 font-bold disabled:opacity-40">
          <BackIcon className="h-5 w-5" /> {t(lang, "ixPrevItem")}
        </button>
        {idx < items.length - 1 ? (
          <button type="button" onClick={() => setIdx(idx + 1)}
            className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent px-3 font-bold text-white">
            {t(lang, "ixNextItem")} <NextIcon className="h-5 w-5" />
          </button>
        ) : (
          <button type="button" onClick={() => (confirmFinish ? finish(false) : setConfirmFinish(true))}
            className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 font-bold text-white"
            style={{ background: confirmFinish ? "var(--bad)" : "var(--gold)" }}>
            <Trophy className="h-5 w-5" /> {confirmFinish ? t(lang, "confirmFinish") : t(lang, "ixFinish")}
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim">
        {answeredCount}/{items.length}
      </p>

      {/* Anti-cheat warning: shown when the student returns after a
          recorded episode of leaving the screen. */}
      {guard.warning && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-label={t(lang, "cheatWarningTitle")}>
          <div className="pop-in w-full max-w-sm rounded-3xl bg-surface p-5 shadow-xl">
            <p className="flex items-center gap-2 font-display text-base font-bold" style={{ color: "var(--bad)" }}>
              <ShieldAlert className="h-5 w-5 shrink-0" /> {t(lang, "cheatWarningTitle")}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink">{t(lang, "cheatWarningBody", { n: guard.count })}</p>
            <button
              type="button"
              onClick={guard.dismissWarning}
              className="mt-4 min-h-12 w-full rounded-2xl font-display font-bold text-white"
              style={{ background: "var(--bad)" }}
            >
              {t(lang, "cheatWarningBtn")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function OrderItem({ item, st, locked, practice, lang, onChange, onLock }: {
  item: Extract<IxItem, { kind: "order" }>;
  st: ItemState;
  locked: boolean;
  practice: boolean;
  lang: Lang;
  onChange: (order: number[]) => void;
  onLock: () => void;
}) {
  // Pointer drag state: which row is being dragged, where the drag
  // started, and one row's full height (row + gap) for step math.
  const [drag, setDrag] = useState<{ pos: number; startY: number; rowH: number } | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const onMove = (e: React.PointerEvent) => {
    if (!drag || locked) return;
    const steps = Math.round((e.clientY - drag.startY) / drag.rowH);
    const target = Math.min(st.order.length - 1, Math.max(0, drag.pos + steps));
    if (target === drag.pos) return;
    const next = [...st.order];
    const [moved] = next.splice(drag.pos, 1);
    next.splice(target, 0, moved!);
    onChange(next);
    setDrag({ pos: target, startY: drag.startY + (target - drag.pos) * drag.rowH, rowH: drag.rowH });
  };

  return (
    <div>
      <p className="mb-3 font-display text-lg font-bold leading-relaxed">{t(lang, "ixOrderPromptAsc")}</p>
      <div ref={listRef} className="flex flex-col gap-2"
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}>
        {st.order.map((valueIdx, pos) => {
          const right = locked && valueIdx === item.sortedIdx[pos];
          const wrong = locked && valueIdx !== item.sortedIdx[pos];
          const isDragged = drag?.pos === pos;
          return (
            <div key={valueIdx}
              className="flex items-center gap-2 rounded-2xl border-2 px-3 py-2.5"
              style={{
                borderColor: right ? "var(--good)" : wrong ? "var(--bad)" : isDragged ? "var(--accent)" : "var(--border)",
                background: right ? "var(--good-soft)" : wrong ? "var(--bad-soft)" : "var(--surface-2)",
                opacity: isDragged ? 0.75 : 1,
                boxShadow: isDragged ? "0 6px 18px rgba(0,0,0,0.18)" : undefined,
              }}>
              <button type="button" disabled={locked}
                aria-label={t(lang, "ixDragHint")}
                title={t(lang, "ixDragHint")}
                onPointerDown={(e) => {
                  if (locked) return;
                  const row = (e.currentTarget as HTMLButtonElement).closest("div");
                  const rowH = row ? row.offsetHeight + 8 : 56;
                  (e.currentTarget as HTMLButtonElement).setPointerCapture?.(e.pointerId);
                  setDrag({ pos, startY: e.clientY, rowH });
                }}
                className="flex h-10 w-8 shrink-0 cursor-grab items-center justify-center rounded-lg text-dim touch-none disabled:opacity-40">
                <GripVertical className="h-5 w-5" />
              </button>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-white">
                {pos + 1}
              </span>
              <span className="min-w-0 flex-1 font-display text-lg font-bold" dir="auto">{item.values[valueIdx]}</span>
              <button type="button" disabled={locked || pos === 0}
                aria-label={t(lang, "ixMoveUp")}
                onClick={() => {
                  const next = [...st.order];
                  [next[pos - 1], next[pos]] = [next[pos]!, next[pos - 1]!];
                  onChange(next);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface disabled:opacity-40">
                <ArrowUp className="h-4.5 w-4.5" />
              </button>
              <button type="button" disabled={locked || pos === st.order.length - 1}
                aria-label={t(lang, "ixMoveDown")}
                onClick={() => {
                  const next = [...st.order];
                  [next[pos], next[pos + 1]] = [next[pos + 1]!, next[pos]!];
                  onChange(next);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface disabled:opacity-40">
                <ArrowDown className="h-4.5 w-4.5" />
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs font-bold text-dim">{t(lang, "ixDragHint")}</p>
      {practice && !locked && (
        <button type="button" onClick={onLock}
          className="mt-3 min-h-11 w-full rounded-xl bg-accent px-4 font-bold text-white">
          {t(lang, "checkAnswer")}
        </button>
      )}
      {locked && (
        <p className="mt-3 text-sm leading-relaxed text-dim">
          {t(lang, "ixCorrectOrderIs")}: <b>{item.sortedIdx.map((i) => item.values[i]).join(" ← ")}</b>
          <br />{item.source.why}
        </p>
      )}
    </div>
  );
}

function MatchItem({ item, st, locked, practice, lang, onChange, onLock, flags }: {
  item: Extract<IxItem, { kind: "match" }>;
  st: ItemState;
  locked: boolean;
  practice: boolean;
  lang: Lang;
  onChange: (assign: (number | null)[]) => void;
  onLock: () => void;
  flags: boolean[] | null;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const usedChoices = new Set(st.assign.filter((a): a is number => a !== null));
  // Chip drag-and-drop: drag an answer chip onto a question row (the
  // tap-question-then-tap-answer flow stays as the fallback).
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [dragChip, setDragChip] = useState<{ ci: number; x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ ci: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  const assignTo = (pi: number, ci: number) => {
    const next = [...st.assign];
    next[pi] = ci;
    onChange(next);
  };

  return (
    <div>
      <p className="mb-3 font-display text-base font-bold leading-relaxed">{t(lang, "ixMatchPrompt")}</p>
      <div className="flex flex-col gap-2">
        {item.pairs.map((q, pi) => {
          const assigned = st.assign[pi] ?? null;
          const flag = flags?.[pi];
          return (
            <button key={pi} type="button" disabled={locked}
              ref={(el) => { rowRefs.current[pi] = el; }}
              onClick={() => {
                if (assigned !== null) {
                  const next = [...st.assign];
                  next[pi] = null;
                  onChange(next);
                  setSelected(pi);
                } else {
                  setSelected(selected === pi ? null : pi);
                }
              }}
              aria-pressed={selected === pi}
              className="rounded-2xl border-2 px-3.5 py-3 text-start transition disabled:opacity-95"
              style={{
                borderColor: flags ? (flag ? "var(--good)" : "var(--bad)") : selected === pi ? "var(--accent)" : "var(--border)",
                background: flags ? (flag ? "var(--good-soft)" : "var(--bad-soft)") : selected === pi ? "var(--accent-soft)" : "var(--surface)",
              }}>
              <span className="block font-bold leading-relaxed">{q.q}</span>
              <span className="mt-1 block text-sm font-bold text-accent">
                {assigned !== null ? item.choices[assigned] : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {item.choices.map((choice, ci) => {
          const used = usedChoices.has(ci);
          const isDragged = dragChip?.ci === ci;
          return (
            <button key={ci} type="button" disabled={locked || used}
              aria-label={choice}
              onPointerDown={(e) => {
                if (locked || used) return;
                dragStartRef.current = { ci, x: e.clientX, y: e.clientY, moved: false };
                (e.currentTarget as HTMLButtonElement).setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                const start = dragStartRef.current;
                if (!start || start.ci !== ci) return;
                if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
                start.moved = true;
                setDragChip({ ci, x: e.clientX, y: e.clientY });
              }}
              onPointerUp={(e) => {
                const start = dragStartRef.current;
                dragStartRef.current = null;
                if (!start || !start.moved) return;
                suppressClickRef.current = true;
                setDragChip(null);
                const hit = rowRefs.current.findIndex((el) => {
                  if (!el) return false;
                  const r = el.getBoundingClientRect();
                  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
                });
                if (hit >= 0) {
                  assignTo(hit, ci);
                  setSelected(null);
                }
              }}
              onPointerCancel={() => { dragStartRef.current = null; setDragChip(null); }}
              onClick={() => {
                if (suppressClickRef.current) { suppressClickRef.current = false; return; }
                if (selected === null) return;
                assignTo(selected, ci);
                setSelected(null);
              }}
              className="min-h-11 touch-none rounded-full border-2 px-4 font-bold disabled:opacity-40"
              style={{
                borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--ink)",
                opacity: isDragged ? 0.35 : 1,
              }}>
              {choice}
            </button>
          );
        })}
      </div>
      {dragChip && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-4 py-2.5 font-bold shadow-lg"
          style={{
            left: dragChip.x, top: dragChip.y,
            borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--ink)",
          }}>
          {item.choices[dragChip.ci]}
        </div>
      )}
      <p className="mt-2 text-xs font-bold text-dim">{t(lang, "ixMatchDragHint")}</p>
      {practice && !locked && st.assign.every((a) => a !== null) && (
        <button type="button" onClick={onLock}
          className="mt-3 min-h-11 w-full rounded-xl bg-accent px-4 font-bold text-white">
          {t(lang, "checkAnswer")}
        </button>
      )}
      {locked && (
        <div className="mt-3 flex flex-col gap-1.5">
          {item.pairs.map((q, pi) => (
            <p key={pi} className="text-sm leading-relaxed text-dim">
              {flags?.[pi] ? "✓" : "✗"} {q.q} ← <b className="text-ink">{q.options[q.answer]}</b>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
