// مختبر الوراثة والجينات — the genetics & heredity lab.
// (Feature #1 of the seven newly chosen features, 2026-12-07.)
//
// Three stations around one idea — traits travel from parents to
// offspring as allele pairs, and a dominant allele hides a recessive
// one:
//
//   • The Punnett square bench: pick one of six traits (Mendel's pea
//     seed colour, flower colour and height, plus three simplified
//     human traits), set each parent's genotype (AA / Aa / aa), and
//     the 2×2 square fills in for real — every cell is one allele
//     from each parent — with the genotype ratio, the phenotype
//     ratio and the percentages read out from the cells themselves.
//   • The offspring simulation: breed batches of 10 / 50 / 100
//     offspring from the same cross, each child drawing one allele
//     at random from each parent, and watch the real counts drift
//     toward the Punnett percentages as the family grows —
//     probability is a tendency, not a promise for any one child.
//   • Six learn cards (Mendel, gene & allele, dominant & recessive,
//     genotype vs phenotype, reading a Punnett square, carriers &
//     probability) and a final quiz of 8 generated questions whose
//     probabilities are computed from real crosses.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "genetics", 2 points per correct
// answer, the platform's usual rule). Progress — crosses tried,
// offspring simulated, read cards, quiz best — persists on the
// device; finishing all six challenges earns the «خبير الجينات»
// (Gene Expert) badge. Human traits here use the classic simplified
// one-gene school model; a learn card says so honestly (real eye
// colour, for example, is controlled by several genes).

import { Fragment, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Dices, Dna,
  Flag, GraduationCap, Moon, Play, RotateCcw, Sprout, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

// ------------------------------------------------------------------
// Genetics — everything computed for real.
// ------------------------------------------------------------------
type Genotype = "AA" | "Aa" | "aa";
const GENOTYPES: Genotype[] = ["AA", "Aa", "aa"];

interface Trait {
  id: string;
  nameAr: string; nameEn: string;
  domAr: string; domEn: string; // dominant phenotype
  recAr: string; recEn: string; // recessive phenotype
  domLetter: string; recLetter: string;
  domColor: string; recColor: string;
  human: boolean;
}

const TRAITS: Trait[] = [
  {
    id: "seed", nameAr: "لون بذرة البازلاء", nameEn: "Pea seed colour",
    domAr: "بذرة صفراء", domEn: "Yellow seed", recAr: "بذرة خضراء", recEn: "Green seed",
    domLetter: "Y", recLetter: "y", domColor: "#d99a16", recColor: "#3f9e4d", human: false,
  },
  {
    id: "flower", nameAr: "لون زهرة البازلاء", nameEn: "Pea flower colour",
    domAr: "زهرة بنفسجية", domEn: "Purple flower", recAr: "زهرة بيضاء", recEn: "White flower",
    domLetter: "P", recLetter: "p", domColor: "#8e44ad", recColor: "#ddd5c3", human: false,
  },
  {
    id: "height", nameAr: "طول نبات البازلاء", nameEn: "Pea plant height",
    domAr: "نبات طويل", domEn: "Tall plant", recAr: "نبات قصير", recEn: "Short plant",
    domLetter: "T", recLetter: "t", domColor: "#0e6b5c", recColor: "#9db3a8", human: false,
  },
  {
    id: "earlobe", nameAr: "شحمة الأذن", nameEn: "Earlobe",
    domAr: "شحمة منفصلة", domEn: "Free earlobe", recAr: "شحمة ملتصقة", recEn: "Attached earlobe",
    domLetter: "E", recLetter: "e", domColor: "#c96f2e", recColor: "#7a5c3e", human: true,
  },
  {
    id: "tongue", nameAr: "لفّ اللسان", nameEn: "Tongue rolling",
    domAr: "يقدر يلف لسانه", domEn: "Can roll tongue", recAr: "لا يقدر يلف لسانه", recEn: "Cannot roll tongue",
    domLetter: "R", recLetter: "r", domColor: "#c93a6e", recColor: "#e5a3b8", human: true,
  },
  {
    id: "eye", nameAr: "لون العين", nameEn: "Eye colour",
    domAr: "عيون بنية", domEn: "Brown eyes", recAr: "عيون زرقاء", recEn: "Blue eyes",
    domLetter: "B", recLetter: "b", domColor: "#6b4423", recColor: "#3a7bd5", human: true,
  },
];

/** Display a genotype with the trait's own letters (Aa → Yy). */
function genoText(trait: Trait, g: Genotype): string {
  return g.replace(/A/g, trait.domLetter).replace(/a/g, trait.recLetter);
}

function allelesOf(g: Genotype): [string, string] {
  return g === "AA" ? ["A", "A"] : g === "aa" ? ["a", "a"] : ["A", "a"];
}

function combine(a: string, b: string): Genotype {
  if (a === "A" && b === "A") return "AA";
  if (a === "a" && b === "a") return "aa";
  return "Aa";
}

/** The four Punnett cells, row-major (parent 1 across, parent 2 down). */
function punnettCells(p1: Genotype, p2: Genotype): Genotype[] {
  const a1 = allelesOf(p1);
  const a2 = allelesOf(p2);
  return [combine(a1[0], a2[0]), combine(a1[1], a2[0]), combine(a1[0], a2[1]), combine(a1[1], a2[1])];
}

interface CrossStats {
  cells: Genotype[];
  genoCount: Record<Genotype, number>; // out of 4
  domCount: number; // dominant phenotype, out of 4
  recCount: number;
}

function crossStats(p1: Genotype, p2: Genotype): CrossStats {
  const cells = punnettCells(p1, p2);
  const genoCount: Record<Genotype, number> = { AA: 0, Aa: 0, aa: 0 };
  for (const c of cells) genoCount[c]++;
  return { cells, genoCount, domCount: genoCount.AA + genoCount.Aa, recCount: genoCount.aa };
}

const pctOf4 = (n: number) => n * 25;

/** Canonical key for a cross, so Aa×aa and aa×Aa count once. */
function crossKey(traitId: string, p1: Genotype, p2: Genotype): string {
  const pair = [p1, p2].sort().join("x");
  return `${traitId}:${pair}`;
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface GeneticsStore {
  crosses: string[]; // crossKey values tried on the bench
  offspringTotal: number; // simulated offspring, all time
  cardsRead: number[];
  quizBest: number; // best quiz score out of 8
}

const STORE_KEY = "emtehanak-genetics-v1";
const EMPTY_STORE: GeneticsStore = { crosses: [], offspringTotal: 0, cardsRead: [], quizBest: 0 };

function loadStore(): GeneticsStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<GeneticsStore>;
    return {
      crosses: Array.isArray(parsed.crosses) ? parsed.crosses.filter((x): x is string => typeof x === "string") : [],
      offspringTotal: typeof parsed.offspringTotal === "number" ? parsed.offspringTotal : 0,
      cardsRead: Array.isArray(parsed.cardsRead) ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: GeneticsStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: GeneticsStore) => boolean; progress: (s: GeneticsStore) => string }

const traitsTried = (s: GeneticsStore) => new Set(s.crosses.map((c) => c.split(":")[0])).size;
const hasCross = (s: GeneticsStore, pair: string) => s.crosses.some((c) => c.endsWith(`:${pair}`));

const CHALLENGES: ChallengeDef[] = [
  {
    id: "traits3", ar: "جرّب ٣ صفات مختلفة على مربع بانيت", en: "Try 3 different traits on the Punnett square",
    done: (s) => traitsTried(s) >= 3, progress: (s) => `${Math.min(traitsTried(s), 3)}/3`,
  },
  {
    id: "quarter", ar: "اعمل تزاوج هجين × هجين وشوف الـ٢٥٪ متنحية", en: "Cross hybrid × hybrid and see the 25% recessive",
    done: (s) => hasCross(s, "AaxAa"), progress: (s) => (hasCross(s, "AaxAa") ? "1/1" : "0/1"),
  },
  {
    id: "carriers", ar: "اعمل تزاوج يطلع كل نسله سائد الشكل لكن كلهم حاملين", en: "Make a cross where every offspring shows the dominant trait yet all are carriers",
    done: (s) => hasCross(s, "AAxaa"), progress: (s) => (hasCross(s, "AAxaa") ? "1/1" : "0/1"),
  },
  {
    id: "offspring100", ar: "ولّد ١٠٠ نسل في محاكاة النسل", en: "Breed 100 offspring in the simulation",
    done: (s) => s.offspringTotal >= 100, progress: (s) => `${Math.min(s.offspringTotal, 100)}/100`,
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
// Stations 1+2 — the Punnett bench and the offspring simulation.
// They share one cross (trait + both parents), so the simulation
// always breeds exactly the cross drawn in the square above it.
// ------------------------------------------------------------------
function PhenotypeChip({ trait, dominant, size = 14 }: { trait: Trait; dominant: boolean; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{
        width: size, height: size,
        background: dominant ? trait.domColor : trait.recColor,
        border: "1.5px solid var(--border)",
      }}
    />
  );
}

function GenotypePicker({ lang, trait, value, onChange, label }: {
  lang: Lang; trait: Trait; value: Genotype; onChange: (g: Genotype) => void; label: string;
}) {
  const kindName = (g: Genotype) =>
    g === "AA"
      ? L(lang, "نقي سائد", "Pure dominant")
      : g === "aa"
        ? L(lang, "نقي متنحٍّ", "Pure recessive")
        : L(lang, "هجين حامل", "Hybrid carrier");
  return (
    <div className="flex-1">
      <p className="mb-1.5 text-center font-display text-sm font-bold text-dim">{label}</p>
      <div className="flex gap-1.5" role="group" aria-label={label}>
        {GENOTYPES.map((g) => (
          <button key={g} type="button" onClick={() => onChange(g)} aria-pressed={value === g}
            className="min-h-12 flex-1 rounded-2xl px-1 py-1.5 font-display"
            style={value === g
              ? { background: "var(--accent)", color: "#fff" }
              : { border: "1.5px solid var(--border)", color: "var(--ink)" }}>
            <span dir="ltr" className="block text-base font-black leading-tight">{genoText(trait, g)}</span>
            <span className="block text-[11px] font-bold leading-tight opacity-80">{kindName(g)}</span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs font-bold text-dim">
        <PhenotypeChip trait={trait} dominant={value !== "aa"} size={12} />
        {value !== "aa" ? L(lang, trait.domAr, trait.domEn) : L(lang, trait.recAr, trait.recEn)}
      </p>
    </div>
  );
}

function PunnettBench({ lang, onCross, onOffspring }: {
  lang: Lang;
  onCross: (key: string) => void;
  onOffspring: (n: number) => void;
}) {
  const [traitId, setTraitId] = useState("seed");
  const [p1, setP1] = useState<Genotype>("Aa");
  const [p2, setP2] = useState<Genotype>("Aa");
  const trait = TRAITS.find((x) => x.id === traitId) ?? TRAITS[0]!;
  const stats = crossStats(p1, p2);
  const a1 = allelesOf(p1);
  const a2 = allelesOf(p2);

  // Offspring simulation state — reset whenever the cross changes,
  // so the counts always belong to the square drawn above.
  const [kids, setKids] = useState<Genotype[]>([]);
  const crossId = `${traitId}:${p1}x${p2}`;
  const lastCrossRef = useRef(crossId);
  useEffect(() => {
    if (lastCrossRef.current !== crossId) {
      lastCrossRef.current = crossId;
      setKids([]);
    }
  }, [crossId]);

  // Record the cross for the challenges (once per distinct cross).
  useEffect(() => {
    onCross(crossKey(traitId, p1, p2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [traitId, p1, p2]);

  const breed = (n: number) => {
    const batch: Genotype[] = [];
    for (let i = 0; i < n; i++) {
      const fromP1 = allelesOf(p1)[Math.random() < 0.5 ? 0 : 1]!;
      const fromP2 = allelesOf(p2)[Math.random() < 0.5 ? 0 : 1]!;
      batch.push(combine(fromP1, fromP2));
    }
    setKids((prev) => [...prev, ...batch].slice(-400));
    onOffspring(n);
  };

  const kidDom = kids.filter((k) => k !== "aa").length;
  const kidRec = kids.length - kidDom;
  const kidPct = (n: number) => (kids.length === 0 ? 0 : Math.round((n / kids.length) * 100));

  const ratioText = GENOTYPES
    .filter((g) => stats.genoCount[g] > 0)
    .map((g) => `${genoText(trait, g)} ${stats.genoCount[g]}/4`)
    .join(" · ");

  return (
    <>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Dna className="h-5 w-5 text-accent" />
          {L(lang, "مربع بانيت — اختار الصفة والأبوين", "The Punnett square — pick the trait and the parents")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "كل صفة لها جين بنسختين (أليلين): نسخة سائدة بحرف كبير ونسخة متنحية بحرف صغير. السائدة بتظهر حتى لو نسخة واحدة بس، والمتنحية ما بتظهرش غير لما النسختين يكونوا متنحيتين. اختار صفة وتركيب كل أب، والمربع هيحسب كل احتمالات النسل:",
            "Every trait has a gene in two copies (alleles): a dominant copy written with a capital letter and a recessive one with a small letter. The dominant shows with even one copy; the recessive shows only when both copies are recessive. Pick a trait and each parent's genotype, and the square works out every offspring possibility:")}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختار الصفة", "Choose the trait")}>
          {TRAITS.map((x) => (
            <button key={x.id} type="button" onClick={() => setTraitId(x.id)} aria-pressed={traitId === x.id}
              className="flex min-h-10 items-center gap-1.5 rounded-full px-3 font-display text-sm font-bold"
              style={traitId === x.id
                ? { background: "var(--accent)", color: "#fff" }
                : { border: "1.5px solid var(--border)", color: "var(--ink)" }}>
              <PhenotypeChip trait={x} dominant size={11} />
              {L(lang, x.nameAr, x.nameEn)}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-center gap-4 text-xs font-bold text-dim">
          <span className="flex items-center gap-1.5">
            <PhenotypeChip trait={trait} dominant size={12} />
            {L(lang, trait.domAr, trait.domEn)} — {L(lang, "سائدة", "dominant")} (<span dir="ltr">{trait.domLetter}</span>)
          </span>
          <span className="flex items-center gap-1.5">
            <PhenotypeChip trait={trait} dominant={false} size={12} />
            {L(lang, trait.recAr, trait.recEn)} — {L(lang, "متنحية", "recessive")} (<span dir="ltr">{trait.recLetter}</span>)
          </span>
        </div>

        <div className="mt-4 flex gap-3">
          <GenotypePicker lang={lang} trait={trait} value={p1} onChange={setP1}
            label={L(lang, "الأب الأول", "Parent 1")} />
          <GenotypePicker lang={lang} trait={trait} value={p2} onChange={setP2}
            label={L(lang, "الأب الثاني", "Parent 2")} />
        </div>

        {/* The square itself: parent 1's alleles across the top,
            parent 2's down the side, each cell one of each. */}
        <div className="mt-4 flex justify-center" dir="ltr">
          <div className="grid grid-cols-3 gap-1.5" role="img"
            aria-label={L(lang,
              `مربع بانيت لتزاوج ${genoText(trait, p1)} مع ${genoText(trait, p2)}: ${ratioText}`,
              `Punnett square for ${genoText(trait, p1)} crossed with ${genoText(trait, p2)}: ${ratioText}`)}>
            <span className="flex h-11 w-16 items-center justify-center font-display text-xs font-black text-dim">×</span>
            {a1.map((a, i) => (
              <span key={`top-${i}`} className="flex h-11 w-16 items-center justify-center rounded-xl font-display text-lg font-black text-ink"
                style={{ background: "var(--accent-soft)" }}>
                {a === "A" ? trait.domLetter : trait.recLetter}
              </span>
            ))}
            {a2.map((a, row) => (
              <Fragment key={`row-${row}`}>
                <span className="flex h-16 w-16 items-center justify-center rounded-xl font-display text-lg font-black text-ink"
                  style={{ background: "var(--gold-soft)" }}>
                  {a === "A" ? trait.domLetter : trait.recLetter}
                </span>
                {stats.cells.slice(row * 2, row * 2 + 2).map((cell, col) => (
                  <span key={`cell-${row}-${col}`}
                    className="pop-in flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-xl border-2 font-display"
                    style={{
                      borderColor: cell === "aa" ? trait.recColor : trait.domColor,
                      background: "var(--bg)",
                    }}>
                    <span className="text-lg font-black leading-none text-ink">{genoText(trait, cell)}</span>
                    <PhenotypeChip trait={trait} dominant={cell !== "aa"} size={13} />
                  </span>
                ))}
              </Fragment>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-2xl p-3" style={{ background: "var(--accent-soft)" }} role="status">
          <p className="text-sm font-bold leading-relaxed text-ink">
            {L(lang,
              `النسل المتوقع: ${fmtStr(lang, ratioText)} — يعني الشكل السائد (${trait.domAr}) في ${fmtNum(lang, pctOf4(stats.domCount))}٪ من النسل، والمتنحي (${trait.recAr}) في ${fmtNum(lang, pctOf4(stats.recCount))}٪.`,
              `Expected offspring: ${ratioText} — so the dominant form (${trait.domEn.toLowerCase()}) in ${pctOf4(stats.domCount)}% of offspring, and the recessive (${trait.recEn.toLowerCase()}) in ${pctOf4(stats.recCount)}%.`)}
          </p>
          {stats.genoCount.Aa > 0 && (
            <p className="mt-1 text-sm leading-relaxed text-dim">
              {L(lang,
                `والهجين ${genoText(trait, "Aa")} شكله سائد لكنه «حامل» للنسخة المتنحية — يقدر يورّثها لأولاده حتى لو مش باينة عليه.`,
                `And the hybrid ${genoText(trait, "Aa")} looks dominant but is a “carrier” of the recessive copy — it can pass it to its children even though it never shows.`)}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Dices className="h-5 w-5 text-accent" />
          {L(lang, "محاكاة النسل — جرّب الحظ بنفسك", "Offspring simulation — try the luck yourself")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang,
            `كل ابن بياخد أليل واحد عشوائي من كل أب — زي رمي عملة. ولّد نسل من نفس التزاوج اللي فوق (${genoText(trait, p1)} × ${genoText(trait, p2)}) وشوف النسب الحقيقية وهي بتقرب من توقع مربع بانيت كل ما العيلة تكبر:`,
            `Each child draws one random allele from each parent — like flipping a coin. Breed offspring from the same cross above (${genoText(trait, p1)} × ${genoText(trait, p2)}) and watch the real ratios close in on the Punnett prediction as the family grows:`)}
        </p>

        <div className="mt-3 flex gap-2">
          {[10, 50, 100].map((n) => (
            <button key={n} type="button" onClick={() => breed(n)}
              className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent px-2 font-display text-sm font-bold text-white">
              <Play className="h-4 w-4" />
              {L(lang, `ولّد ${fmtNum(lang, n)}`, `Breed ${n}`)}
            </button>
          ))}
          <button type="button" onClick={() => setKids([])} disabled={kids.length === 0}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-line px-3.5 font-display text-sm font-bold text-ink disabled:opacity-40">
            <RotateCcw className="h-4 w-4" /> {L(lang, "صفّر", "Reset")}
          </button>
        </div>

        {kids.length === 0 ? (
          <p className="mt-3 text-center text-sm text-dim">
            {L(lang, "لسه مفيش نسل — اضغط «ولّد» وابدأ العيلة.", "No offspring yet — tap “Breed” and start the family.")}
          </p>
        ) : (
          <div className="pop-in mt-3">
            <div className="flex flex-wrap gap-1" aria-hidden="true">
              {kids.slice(-120).map((k, i) => (
                <PhenotypeChip key={i} trait={trait} dominant={k !== "aa"} size={13} />
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {[
                { label: L(lang, trait.domAr, trait.domEn), count: kidDom, expected: pctOf4(stats.domCount), color: trait.domColor },
                { label: L(lang, trait.recAr, trait.recEn), count: kidRec, expected: pctOf4(stats.recCount), color: trait.recColor },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-sm font-bold text-ink">
                    <span>{row.label}</span>
                    <span className="text-dim">
                      {fmtNum(lang, row.count)}/{fmtNum(lang, kids.length)} · {fmtNum(lang, kidPct(row.count))}٪
                      <span className="font-normal"> ({L(lang, "المتوقع", "expected")} {fmtNum(lang, row.expected)}٪)</span>
                    </span>
                  </div>
                  <div className="relative mt-1 h-3 rounded-full" style={{ background: "var(--surface-2)" }}>
                    <div className="h-3 rounded-full transition-all duration-500"
                      style={{ width: `${kidPct(row.count)}%`, background: row.color }} />
                    <span className="absolute top-[-3px] h-[18px] w-[3px] rounded"
                      style={{ insetInlineStart: `calc(${row.expected}% - 1px)`, background: "var(--ink)" }}
                      aria-hidden="true" />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim" role="status">
              {L(lang,
                "الخط الأسود هو توقع مربع بانيت. مع نسل قليل النسب بتتلخبط بالحظ، وكل ما تولّد أكتر بتقرب من التوقع — الاحتمال وعد على المدى الطويل، مش ضمان لكل ابن لوحده.",
                "The black tick is the Punnett prediction. With few offspring luck scrambles the ratios; the more you breed, the closer they get — probability is a long-run promise, not a guarantee for any single child.")}
            </p>
          </div>
        )}
      </section>
    </>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "مندل وبازلاء الحديقة", en: "Mendel and the garden peas",
    bodyAr: "جريجور مندل، راهب نمساوي، زرع آلاف نباتات البازلاء في حديقة ديره في ستينيات القرن التاسع عشر وعدّ صفات النسل بدقة. لما زاوج بازلاء صفراء نقية مع خضراء، الجيل الأول كله طلع أصفر — لكن لما زاوج الجيل الأول مع نفسه، رجع الأخضر في ربع النسل بالظبط. من النسبة دي (٣ : ١) اتولد علم الوراثة.",
    bodyEn: "Gregor Mendel, an Austrian monk, grew thousands of pea plants in his monastery garden in the 1860s and counted the offspring's traits carefully. Pure yellow crossed with green gave an all-yellow first generation — but crossing that generation with itself brought green back in exactly a quarter of the offspring. From that 3:1 ratio, genetics was born.",
  },
  {
    ar: "الجين والأليل والكروموسوم", en: "Gene, allele and chromosome",
    bodyAr: "الكروموسومات خيوط طويلة من الحمض النووي DNA داخل نواة الخلية، وعليها الجينات: مقاطع تحمل تعليمات صفة معينة. لكل جين نسخ بديلة اسمها «أليلات» — زي أليل البذرة الصفراء Y وأليل الخضراء y. جسمك فيه نسختين من كل جين: واحدة من أمك وواحدة من أبوك.",
    bodyEn: "Chromosomes are long threads of DNA inside the cell nucleus, and on them sit the genes: segments carrying the instructions for a trait. Each gene has alternative versions called alleles — like the yellow-seed allele Y and the green one y. You carry two copies of every gene: one from your mother, one from your father.",
  },
  {
    ar: "سائد ومتنحٍّ", en: "Dominant and recessive",
    bodyAr: "الأليل السائد بيظهر أثره حتى لو نسخة واحدة بس موجودة (YY أو Yy = بذرة صفراء). والأليل المتنحي بيستخبى ورا السائد، وما بيظهرش غير لما النسختين يكونوا متنحيتين (yy = بذرة خضراء). السائد مش معناه «أقوى» ولا «أحسن» — معناه بس إنه بيغطي على المتنحي في الشكل.",
    bodyEn: "A dominant allele shows its effect even when only one copy is present (YY or Yy = yellow seed). A recessive allele hides behind the dominant and shows only when both copies are recessive (yy = green seed). Dominant does not mean stronger or better — only that it covers the recessive in appearance.",
  },
  {
    ar: "التركيب الجيني والشكل الظاهري", en: "Genotype and phenotype",
    bodyAr: "التركيب الجيني هو الحروف اللي شايلها الفرد (YY أو Yy أو yy)، والشكل الظاهري هو اللي باين عليه (أصفر أو أخضر). YY وYy شكلهم واحد لكن تركيبهم مختلف — وعشان كده ممكن أبوين شكلهم سائد يخلفوا ابن متنحي لو الاتنين حاملين. النقي (YY أو yy) نسختين زي بعض، والهجين (Yy) نسختين مختلفين.",
    bodyEn: "The genotype is the letters an individual carries (YY, Yy or yy); the phenotype is what shows (yellow or green). YY and Yy look identical but their genotypes differ — which is how two dominant-looking parents can have a recessive child if both are carriers. Pure (YY or yy) means two copies alike; hybrid (Yy) means two different copies.",
  },
  {
    ar: "إزاي تقرأ مربع بانيت؟", en: "How to read a Punnett square",
    bodyAr: "اكتب أليلات الأب الأول فوق المربع وأليلات الأب الثاني على جنبه، واملأ كل خانة بحرف من فوق وحرف من الجنب. الخانات الأربع هي كل الاحتمالات المتساوية للنسل: عدّها تطلع النسب. هجين × هجين (Yy × Yy) بيدي YY مرة وYy مرتين وyy مرة — يعني ٧٥٪ أصفر و٢٥٪ أخضر في الشكل.",
    bodyEn: "Write parent 1's alleles across the top and parent 2's down the side, then fill each box with one letter from the top and one from the side. The four boxes are all the equally likely outcomes: count them and you have the ratios. Hybrid × hybrid (Yy × Yy) gives YY once, Yy twice and yy once — 75% yellow and 25% green in appearance.",
  },
  {
    ar: "الحاملون والاحتمالات — وحدود النموذج", en: "Carriers, probability — and the model's limits",
    bodyAr: "الحامل (Yy) شكله سائد لكنه بيورّث المتنحي لنص نسله تقريبًا. والنسب احتمالات مش وعود: تزاوج Yy × Yy ممكن يخلف ٤ أبناء كلهم صفر بالحظ، رغم إن الأخضر متوقع في الربع. وتنبيه مهم: صفات الإنسان في المختبر ده بنموذج مدرسي مبسط بجين واحد — في الحقيقة لون العين مثلًا بتتحكم فيه جينات كتير، فالنسب الحقيقية أعقد من المربع.",
    bodyEn: "A carrier (Yy) looks dominant but passes the recessive to about half its offspring. And the ratios are probabilities, not promises: a Yy × Yy cross can have 4 all-yellow children by luck, even though green is expected in a quarter. One honest warning: the human traits in this lab use the simplified one-gene school model — in reality eye colour, for example, is controlled by several genes, so real ratios are more complex than the square.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/٦</span>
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
// Station 4 — the final quiz (8 generated questions). Every
// probability is computed from a real cross, never typed by hand.
// ------------------------------------------------------------------
interface QuizQ { textAr: string; textEn: string; options: string[]; answer: number }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j] as T; a[j] = tmp as T;
  }
  return a;
}

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const pickFrom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;
  const pctOptions = (right: number): { options: string[]; answer: number } => {
    const pool = [0, 25, 50, 75, 100].filter((p) => p !== right);
    const opts = shuffle([right, ...shuffle(pool).slice(0, 3)]).map((p) => `${p}%`);
    return { options: opts, answer: opts.indexOf(`${right}%`) };
  };

  // 1) Recessive percentage of a random cross.
  {
    const trait = pickFrom(TRAITS);
    const p1 = pickFrom(GENOTYPES);
    const p2 = pickFrom(GENOTYPES);
    const right = pctOf4(crossStats(p1, p2).recCount);
    const { options, answer } = pctOptions(right);
    qs.push({
      textAr: `في تزاوج ${genoText(trait, p1)} × ${genoText(trait, p2)} لصفة ${trait.nameAr}، كام في المية من النسل متوقع يظهر عليه الشكل المتنحي (${trait.recAr})؟`,
      textEn: `In a ${genoText(trait, p1)} × ${genoText(trait, p2)} cross for ${trait.nameEn.toLowerCase()}, what percentage of offspring is expected to show the recessive form (${trait.recEn.toLowerCase()})?`,
      options, answer,
    });
  }
  // 2) Carrier (Aa) percentage of a random cross.
  {
    const trait = pickFrom(TRAITS);
    const p1 = pickFrom(GENOTYPES);
    const p2 = pickFrom(GENOTYPES);
    const right = pctOf4(crossStats(p1, p2).genoCount.Aa);
    const { options, answer } = pctOptions(right);
    qs.push({
      textAr: `في تزاوج ${genoText(trait, p1)} × ${genoText(trait, p2)}، كام في المية من النسل هيكون هجين حامل ${genoText(trait, "Aa")}؟`,
      textEn: `In a ${genoText(trait, p1)} × ${genoText(trait, p2)} cross, what percentage of offspring will be hybrid carriers ${genoText(trait, "Aa")}?`,
      options, answer,
    });
  }
  // 3) The classic hybrid × hybrid phenotype ratio.
  {
    const trait = pickFrom(TRAITS.filter((x) => !x.human));
    const opts = shuffle(["3:1", "1:1", "1:2:1", "4:0"]);
    qs.push({
      textAr: `زاوجنا هجينين ${genoText(trait, "Aa")} × ${genoText(trait, "Aa")} لصفة ${trait.nameAr}. نسبة الشكل السائد للمتنحي في النسل كام؟`,
      textEn: `Two hybrids ${genoText(trait, "Aa")} × ${genoText(trait, "Aa")} are crossed for ${trait.nameEn.toLowerCase()}. What is the dominant-to-recessive phenotype ratio in the offspring?`,
      options: opts, answer: opts.indexOf("3:1"),
    });
  }
  // 4) Which genotype shows the recessive trait?
  {
    const trait = pickFrom(TRAITS);
    const opts = shuffle(GENOTYPES.map((g) => genoText(trait, g)).concat(L("ar", "الكل", "all")));
    qs.push({
      textAr: `أي تركيب جيني بيظهر عليه الشكل المتنحي (${trait.recAr})؟`,
      textEn: `Which genotype shows the recessive form (${trait.recEn.toLowerCase()})?`,
      options: opts, answer: opts.indexOf(genoText(trait, "aa")),
    });
  }
  // 5) Pure dominant × pure recessive: all carriers.
  {
    const trait = pickFrom(TRAITS);
    const right = pctOf4(crossStats("AA", "aa").genoCount.Aa);
    const { options, answer } = pctOptions(right);
    qs.push({
      textAr: `زاوجنا نقي سائد ${genoText(trait, "AA")} مع نقي متنحٍّ ${genoText(trait, "aa")}. كام في المية من النسل هيكون حامل ${genoText(trait, "Aa")}؟`,
      textEn: `A pure dominant ${genoText(trait, "AA")} is crossed with a pure recessive ${genoText(trait, "aa")}. What percentage of the offspring will be carriers ${genoText(trait, "Aa")}?`,
      options, answer,
    });
  }
  // 6) What "dominant" means.
  {
    const opts = shuffle(["shows-one-copy", "stronger", "more-common", "healthier"]);
    qs.push({
      textAr: "الأليل «السائد» معناه إيه بالظبط؟",
      textEn: "What exactly does a “dominant” allele mean?",
      options: opts, answer: opts.indexOf("shows-one-copy"),
    });
  }
  // 7) Two dominant-looking parents, recessive child: how?
  {
    const opts = shuffle(["both-carriers", "mutation-always", "impossible", "dominant-turned"]);
    qs.push({
      textAr: "أبوان شكلهما سائد خلّفوا ابن شكله متنحٍّ. التفسير إيه؟",
      textEn: "Two dominant-looking parents have a recessive-looking child. What is the explanation?",
      options: opts, answer: opts.indexOf("both-carriers"),
    });
  }
  // 8) Test cross Aa × aa recessive percentage.
  {
    const trait = pickFrom(TRAITS);
    const right = pctOf4(crossStats("Aa", "aa").recCount);
    const { options, answer } = pctOptions(right);
    qs.push({
      textAr: `في تزاوج هجين ${genoText(trait, "Aa")} مع نقي متنحٍّ ${genoText(trait, "aa")} لصفة ${trait.nameAr}، كام في المية من النسل متوقع متنحي الشكل؟`,
      textEn: `In a hybrid ${genoText(trait, "Aa")} × pure recessive ${genoText(trait, "aa")} cross for ${trait.nameEn.toLowerCase()}, what percentage of offspring is expected to look recessive?`,
      options, answer,
    });
  }
  return qs;
}

/** Localised display label for the quiz's symbolic option keys. */
function optionLabel(lang: Lang, qIdx: number, opt: string): string {
  if (qIdx === 3 && opt === "الكل") return L(lang, "التراكيب كلها", "All of them");
  if (qIdx === 5) {
    if (opt === "shows-one-copy") return L(lang, "بيظهر أثره حتى لو نسخة واحدة بس", "It shows its effect with even one copy");
    if (opt === "stronger") return L(lang, "إنه أقوى من المتنحي دايمًا", "It is always stronger than the recessive");
    if (opt === "more-common") return L(lang, "إنه الأكثر انتشارًا في الناس", "It is the most common in people");
    return L(lang, "إنه الأصح والأفضل للجسم", "It is the healthiest for the body");
  }
  if (qIdx === 6) {
    if (opt === "both-carriers") return L(lang, "الاتنين حاملين للمتنحي وورّثوه للابن", "Both are carriers and passed the recessive to the child");
    if (opt === "mutation-always") return L(lang, "طفرة جديدة لازم تحصل", "A new mutation must have happened");
    if (opt === "impossible") return L(lang, "مستحيل علميًا", "It is scientifically impossible");
    return L(lang, "السائد اتحوّل لمتنحي عند الابن", "The dominant turned recessive in the child");
  }
  return fmtStr(lang, opt);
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "genetics", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة بتتولّد لحظتها من تزاوجات حقيقية: نسب المتنحي والحاملين، ونسبة ٣:١ الشهيرة، ومعنى السائد والحامل — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions generated on the spot from real crosses: recessive and carrier percentages, the famous 3:1 ratio, and what dominant and carrier mean — every correct answer earns 2 real account points.")}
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
                  <span dir="auto" className="inline-block">{optionLabel(lang, idx, opt)}</span>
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
export function GeneticsLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<GeneticsStore>(() => loadStore());

  const update = (fn: (s: GeneticsStore) => GeneticsStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = CHALLENGES.filter((c) => c.done(store)).length;
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Dna className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الوراثة والجينات", "Genetics & Heredity Lab")}</span>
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
            {L(lang, "ليه ابن أبوين عيونهم بنية ممكن يطلع عيونه زرقاء؟ الصفات بتسافر من الأبوين للأبناء في صورة أليلات — سائدة بتظهر ومتنحية بتستخبى. زاوج بمربع بانيت، وولّد نسل حقيقي بالمحاكاة، واختم بالاختبار: ٦ تحديات ووراهم شارة «خبير الجينات».",
              "Why can two brown-eyed parents have a blue-eyed child? Traits travel from parents to children as alleles — dominant ones show, recessive ones hide. Cross with the Punnett square, breed real offspring in the simulation, and finish with the quiz: six challenges guard the “Gene Expert” badge.")}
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
              {L(lang, "شارة «خبير الجينات» — خلّصت التحديات الستة كلها!", "The “Gene Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <PunnettBench lang={lang}
          onCross={(key) => update((s) => (s.crosses.includes(key) ? s : { ...s, crosses: [...s.crosses, key] }))}
          onOffspring={(n) => update((s) => ({ ...s, offspringTotal: s.offspringTotal + n }))} />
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
            <Sprout className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "من بازلاء مندل لعيونك: نفس قواعد الوراثة بتحكم الكل.",
              "From Mendel's peas to your own eyes: the same rules of heredity govern them all.")}
          </p>
        </section>
      </div>
    </main>
  );
}
