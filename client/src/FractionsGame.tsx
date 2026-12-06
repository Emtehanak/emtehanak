// لعبة الكسور البصرية — the visual fractions game.
//
// Fractions you can SEE and touch, built on the two classic
// school models — nothing is abstract until the picture has made
// it obvious:
//   • the PIZZA (circle) model: a pie cut into d equal slices
//     with n of them served, drawn as real SVG wedges;
//   • the BAR (strip) model: a chocolate-style bar of d equal
//     cells with n filled — the same fraction on a number-line
//     friendly shape.
// Station 1 is a free playground: steppers set the numerator
// (0…2d) and denominator (2…12) and BOTH models redraw at once,
// with the simplified form, the percentage and the ×2/×3
// equivalent forms read live off the same numbers — so
// equivalence is something the student watches happen (4/8 IS
// 1/2: same shaded area), not a rule to memorise. Improper
// fractions simply grow a second pizza/bar.
// Station 2 is five challenge levels with generated rounds —
// every question is produced by the generators below from real
// fraction arithmetic (gcd/lcm simplifications, cross-multiplied
// comparisons, common-denominator addition), and every
// explanation is written from the round's own numbers:
//   1 Read the fraction (pizza/bar → pick n/d),
//   2 Equivalent fractions (pick the equal value),
//   3 Compare two fractions (>, <, = — equivalence included),
//   4 Add & subtract with UNLIKE denominators (least-common-
//     denominator rounds interleaved with full sums),
//   5 Champions' mix (all four kinds, denominators to 12,
//     improper readings and results past one whole).
// Six challenges (three in the playground, three on level bests),
// six learn cards and a 6-question final quiz that pays real
// account points server-side through recordChallengeResult
// (kind "fractions", the same 2-points-per-correct rule as the
// other timed challenges). Progress persists on the device;
// finishing every station earns the Fraction Champion badge.
// (Fifth of the seven newly chosen features, 2026-12-06; the
// star map has since landed as the sixth, and the poetry &
// rhyme workshop as the seventh and last of the fourteen.)

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Calculator, Check, ChevronLeft, ChevronRight,
  Equal, Gauge, Layers, Lightbulb, ListChecks, Lock, Minus, Moon,
  Pizza, Play, Plus, RotateCcw, Scale, Shapes, Sparkles, Star, Sun,
  Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));
/** "٣/٤"-style inline fraction text for explanations. */
const ff = (lang: Lang, n: number, d: number) => `${fmtNum(lang, n)}/${fmtNum(lang, d)}`;

// ------------------------------------------------------------------
// Real fraction arithmetic — every number on screen comes from
// these, and every generated question is checked against them.
// ------------------------------------------------------------------
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const simplify = (n: number, d: number): { n: number; d: number } => {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
const fracEq = (a: { n: number; d: number }, b: { n: number; d: number }) => a.n * b.d === b.n * a.d;

const rnd = (max: number) => Math.floor(Math.random() * max);
const pickFrom = <T,>(arr: readonly T[]): T => arr[rnd(arr.length)]!;
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The two visual models.
// ------------------------------------------------------------------
function PizzaView({ n, d, color = "var(--accent)", size = 92 }: {
  n: number; d: number; color?: string; size?: number;
}) {
  const wholes = Math.max(1, Math.ceil(n / d));
  return (
    <span className="inline-flex items-end gap-1.5" dir="ltr">
      {Array.from({ length: wholes }, (_, w) => {
        const filledHere = Math.max(0, Math.min(d, n - w * d));
        return (
          <svg key={w} viewBox="0 0 100 100" width={size} height={size} role="img"
            aria-label={`${n}/${d}`}>
            {Array.from({ length: d }, (_, i) => {
              const a0 = ((-90 + (i * 360) / d) * Math.PI) / 180;
              const a1 = ((-90 + ((i + 1) * 360) / d) * Math.PI) / 180;
              const x0 = 50 + 46 * Math.cos(a0), y0 = 50 + 46 * Math.sin(a0);
              const x1 = 50 + 46 * Math.cos(a1), y1 = 50 + 46 * Math.sin(a1);
              const large = 360 / d > 180 ? 1 : 0;
              return d === 1 ? (
                <circle key={i} cx="50" cy="50" r="46" fill={filledHere > 0 ? color : "var(--surface-2)"}
                  stroke="var(--border)" strokeWidth="2" />
              ) : (
                <path key={i}
                  d={`M50 50 L${x0.toFixed(1)} ${y0.toFixed(1)} A46 46 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`}
                  fill={i < filledHere ? color : "var(--surface-2)"}
                  stroke="var(--surface)" strokeWidth="1.6" />
              );
            })}
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--border)" strokeWidth="2" />
          </svg>
        );
      })}
    </span>
  );
}

function BarView({ n, d, color = "var(--accent)", width = 150 }: {
  n: number; d: number; color?: string; width?: number;
}) {
  const wholes = Math.max(1, Math.ceil(n / d));
  return (
    <span className="inline-flex flex-col gap-1" dir="ltr" role="img" aria-label={`${n}/${d}`}>
      {Array.from({ length: wholes }, (_, w) => {
        const filledHere = Math.max(0, Math.min(d, n - w * d));
        return (
          <span key={w} className="flex overflow-hidden rounded-lg border-2 border-line" style={{ width }}>
            {Array.from({ length: d }, (_, i) => (
              <span key={i} className="h-6 flex-1 border-e border-line last:border-e-0"
                style={{ background: i < filledHere ? color : "var(--surface-2)" }} />
            ))}
          </span>
        );
      })}
    </span>
  );
}

/** The stacked fraction label (numerator over denominator). */
function FracLabel({ n, d, lang, big = false }: { n: number; d: number; lang: Lang; big?: boolean }) {
  return (
    <span className={`inline-flex flex-col items-center align-middle font-display font-bold leading-none text-ink ${big ? "text-2xl" : "text-lg"}`} dir="ltr">
      <span className="border-b-2 border-current px-1.5 pb-0.5">{fmtNum(lang, n)}</span>
      <span className="px-1.5 pt-0.5">{fmtNum(lang, d)}</span>
    </span>
  );
}

function ModelView({ n, d, model, color, size }: {
  n: number; d: number; model: "pizza" | "bar"; color?: string; size?: number;
}) {
  return model === "pizza"
    ? <PizzaView n={n} d={d} color={color} size={size ?? 92} />
    : <BarView n={n} d={d} color={color} width={size ? size * 1.7 : 156} />;
}

// ------------------------------------------------------------------
// Challenges
// ------------------------------------------------------------------
interface Challenge { id: string; nameAr: string; nameEn: string; hintAr: string; hintEn: string }

const CHALLENGES: Challenge[] = [
  {
    id: "c1", nameAr: "اصنع الكسر ٣/٤ في الملعب", nameEn: "Make the Fraction 3/4 in the Playground",
    hintAr: "منزلق المقام على ٤ والبسط على ٣ — أو أي صورة مساوية لها زي ٦/٨.",
    hintEn: "Set the denominator slider to 4 and the numerator to 3 — or any equal picture such as 6/8.",
  },
  {
    id: "c2", nameAr: "كسر يساوي النصف بمقام مختلف", nameEn: "A Fraction Equal to One Half, with a Different Denominator",
    hintAr: "النصف له صور كتير: ٢/٤ و٣/٦ و٤/٨… اصنع أي واحدة فيهم في الملعب وشاهد المساحة المظللة نفسها.",
    hintEn: "One half wears many costumes: 2/4, 3/6, 4/8… make any of them in the playground and watch the shaded area stay the same.",
  },
  {
    id: "c3", nameAr: "كسر أكبر من الواحد الصحيح", nameEn: "A Fraction Bigger Than One Whole",
    hintAr: "خلّي البسط أكبر من المقام (زي ٥/٤): البيتزا التانية هتظهر وتتظلّل منها قطعة.",
    hintEn: "Make the numerator bigger than the denominator (like 5/4): a second pizza appears with a slice shaded.",
  },
  {
    id: "c4", nameAr: "قارئ الكسور: ٥ صح أو أكثر في مستوى «اقرأ الكسر»", nameEn: "Fraction Reader: 5 or More Correct in “Read the Fraction”",
    hintAr: "المستوى الأول في محطة التحديات: بص على الصورة واختار البسط والمقام الصح.",
    hintEn: "Level 1 in the challenge station: look at the picture and pick the right numerator and denominator.",
  },
  {
    id: "c5", nameAr: "ساحر المقامات: ٥ صح أو أكثر في مستوى الجمع والطرح", nameEn: "Denominator Wizard: 5 or More Correct in the Add & Subtract Level",
    hintAr: "المستوى الرابع: وحّد المقامات بالمضاعف المشترك الأصغر قبل ما تجمع أو تطرح.",
    hintEn: "Level 4: unify the denominators with the least common multiple before you add or subtract.",
  },
  {
    id: "c6", nameAr: "بطل الأبطال: ٦ صح أو أكثر في مستوى الأبطال", nameEn: "Champion of Champions: 6 or More Correct in the Champions' Level",
    hintAr: "المستوى الخامس بيخلط كل الأنواع بمقامات لحد ١٢ وكسور أكبر من الواحد.",
    hintEn: "Level 5 mixes every kind, with denominators up to 12 and fractions past one whole.",
  },
];

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Pizza;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "what", icon: Pizza,
    titleAr: "ما الكسر؟ البسط والمقام", titleEn: "What Is a Fraction? Numerator & Denominator",
    bodyAr: "الكسر بيوصف جزء من كل: لو قسّمنا بيتزا لأجزاء متساوية وخدنا منها شوية، العدد اللي تحت (المقام) بيقول البيتزا اتقسمت لكام جزء متساوٍ، والعدد اللي فوق (البسط) بيقول إحنا واخدين كام جزء منهم. ٣/٤ يعني: الكل متقسم ٤ أجزاء متساوية، وإحنا معانا ٣ منها. أهم شرط: الأجزاء لازم تكون متساوية، وإلا ما يبقاش كسرًا صحيحًا.",
    bodyEn: "A fraction describes a part of a whole: if we cut a pizza into equal pieces and take some, the bottom number (the denominator) says into how many equal pieces the whole was cut, and the top number (the numerator) says how many of them we hold. 3/4 means: the whole is cut into 4 equal pieces, and we hold 3 of them. The one golden condition: the pieces must be EQUAL, or it is not a true fraction.",
    ruleAr: "القاعدة الذهبية: المقام = عدد الأجزاء المتساوية كلها، والبسط = عدد الأجزاء اللي معاك.",
    ruleEn: "Golden rule: the denominator = all the equal pieces, the numerator = the pieces you hold.",
  },
  {
    id: "equiv", icon: Equal,
    titleAr: "الكسور المتكافئة: نفس القيمة بأعداد مختلفة", titleEn: "Equivalent Fractions: the Same Value in Different Numbers",
    bodyAr: "١/٢ و٢/٤ و٣/٦ و٥٠/١٠٠ كلها نفس الكمية بالضبط — المساحة المظللة واحدة، والأعداد بس هي اللي اتغيرت. السر: لو ضربنا البسط والمقام في نفس العدد (غير الصفر) القيمة ما بتتغيرش، لأننا بنقطع كل جزء لقطع أصغر وبناخد منها بنفس النسبة. والعكس صحيح: القسمة على عدد مشترك بتبسّط الكسر.",
    bodyEn: "1/2, 2/4, 3/6 and 50/100 are all exactly the same amount — the shaded area is identical; only the numbers changed. The secret: multiplying the numerator AND the denominator by the same number (not zero) never changes the value, because you are cutting every piece into smaller pieces and taking the same share of them. And the reverse works too: dividing by a common number simplifies the fraction.",
    ruleAr: "القاعدة الذهبية: اضرب فوق وتحت في نفس العدد — القيمة ثابتة والأعداد بس بتكبر.",
    ruleEn: "Golden rule: multiply top and bottom by the same number — the value stays, only the numbers grow.",
  },
  {
    id: "simplify", icon: Shapes,
    titleAr: "تبسيط الكسور: أصغر صورة لنفس القيمة", titleEn: "Simplifying: the Smallest Costume of the Same Value",
    bodyAr: "الكسر في أبسط صورة لما البسط والمقام ما بينهمش قاسم مشترك غير الواحد. عشان تبسّط ٨/١٢: أكبر قاسم مشترك بين ٨ و١٢ هو ٤، اقسم فوق وتحت على ٤ يبقى ٢/٣ — نفس القيمة بأصغر أعداد ممكنة. التبسيط بيخلي المقارنة والحساب أسهل بكتير، وعشان كده الإجابة النهائية في الامتحان بتتكتب دايمًا في أبسط صورة.",
    bodyEn: "A fraction is in its simplest form when the numerator and denominator share no common factor but one. To simplify 8/12: the greatest common divisor of 8 and 12 is 4, so divide top and bottom by 4 and get 2/3 — the same value in the smallest possible numbers. Simplifying makes comparing and calculating far easier, which is why exam answers are always written in simplest form.",
    ruleAr: "القاعدة الذهبية: اقسم فوق وتحت على أكبر قاسم مشترك — دي أبسط صورة.",
    ruleEn: "Golden rule: divide top and bottom by the greatest common divisor — that is the simplest form.",
  },
  {
    id: "compare", icon: Scale,
    titleAr: "مقارنة الكسور: مين أكبر؟", titleEn: "Comparing Fractions: Which Is Bigger?",
    bodyAr: "ثلاث حيل بتغطي كل الحالات: (١) نفس المقام؟ البسط الأكبر يكسب (٥/٨ أكبر من ٣/٨ لأن القطع قد بعضها والعدد أكتر). (٢) نفس البسط؟ المقام الأصغر يكسب (١/٣ أكبر من ١/٥ لأن القطع أكبر). (٣) مختلفين؟ وحّد المقامات أو اضرب ضربًا تبادليًا: قارن ٣×٦ مع ٤×٥ عشان تقارن ٣/٤ و٥/٦ — ١٨ قدام ٢٠، يبقى ٥/٦ هي الأكبر.",
    bodyEn: "Three tricks cover every case: (1) Same denominator? The bigger numerator wins (5/8 beats 3/8 — the pieces are the same size, and there are more of them). (2) Same numerator? The SMALLER denominator wins (1/3 beats 1/5 — its pieces are bigger). (3) Both different? Unify the denominators, or cross-multiply: compare 3×6 with 4×5 to compare 3/4 and 5/6 — 18 against 20, so 5/6 is the bigger one.",
    ruleAr: "القاعدة الذهبية: نفس المقام → بص على البسط؛ نفس البسط → المقام الأصغر يكسب؛ غير كده وحّد المقامات.",
    ruleEn: "Golden rule: same denominator → watch the numerator; same numerator → the smaller denominator wins; otherwise unify the denominators.",
  },
  {
    id: "likeadd", icon: Plus,
    titleAr: "جمع وطرح كسور لها نفس المقام", titleEn: "Adding & Subtracting Fractions with the Same Denominator",
    bodyAr: "لما المقام واحد، الموضوع سهل: القطع قد بعضها بالضبط، فاجمع البسوط أو اطرحها والمقام يفضل زي ما هو. ٢/٧ + ٣/٧ = ٥/٧ — زي ما تجمع تفاحتين وثلاث تفاحات. الغلطة المشهورة هي جمع المقامات كمان (٢/٧ + ٣/٧ = ٥/١٤؟ غلط!) — المقام مش بيجمع لأنه بيوصف حجم القطعة، وحجم القطعة ما بيتغيرش بالجمع.",
    bodyEn: "When the denominator is one and the same, it is easy: the pieces are exactly the same size, so add or subtract the numerators and the denominator stays put. 2/7 + 3/7 = 5/7 — like adding two apples and three apples. The famous trap is adding the denominators too (2/7 + 3/7 = 5/14? Wrong!) — the denominator never adds, because it describes the SIZE of a piece, and piece size does not change by adding.",
    ruleAr: "القاعدة الذهبية: نفس المقام → اجمع البسوط بس، والمقام ثابت ما بيتحركش.",
    ruleEn: "Golden rule: same denominator → add the numerators only; the denominator never moves.",
  },
  {
    id: "unlikeadd", icon: Calculator,
    titleAr: "مقامات مختلفة: وحّدها أولًا بالمضاعف المشترك الأصغر", titleEn: "Unlike Denominators: Unify Them First with the LCM",
    bodyAr: "ما ينفعش تجمع قطعًا بأحجام مختلفة مباشرة — لازم الأول تخليها قد بعضها. الخطوات: (١) هات المضاعف المشترك الأصغر للمقامين (لـ٢ و٣ هو ٦). (٢) حوّل كل كسر لصورة متكافئة بالمقام الجديد (١/٢ = ٣/٦ و١/٣ = ٢/٦). (٣) اجمع البسوط (٣ + ٢ = ٥). (٤) بسّط الناتج لو ينفع. يبقى ١/٢ + ١/٣ = ٥/٦. والطرح نفس الخطوات بالضبط، بس اطرح البسوط بدل جمعها.",
    bodyEn: "You cannot add pieces of different sizes directly — first make them the same size. The steps: (1) Find the least common multiple of the denominators (for 2 and 3 it is 6). (2) Convert each fraction to an equivalent one with the new denominator (1/2 = 3/6 and 1/3 = 2/6). (3) Add the numerators (3 + 2 = 5). (4) Simplify the result if you can. So 1/2 + 1/3 = 5/6. Subtraction follows the exact same steps, subtracting the numerators instead.",
    ruleAr: "القاعدة الذهبية: مضاعف مشترك أصغر → تحويل → جمع البسوط → تبسيط. أربع خطوات بنفس الترتيب دايمًا.",
    ruleEn: "Golden rule: LCM → convert → add the numerators → simplify. Four steps, always in that order.",
  },
  {
    id: "improper", icon: Layers,
    titleAr: "الكسور الأكبر من الواحد والأعداد الكسرية", titleEn: "Fractions Past One Whole & Mixed Numbers",
    bodyAr: "لو البسط أكبر من المقام، الكسر أكبر من الواحد الصحيح واسمه كسر غير فعلي (اعتيادي): ٥/٤ يعني بيتزا كاملة وربع بيتزا تانية. وبيتكتب كعدد كسري: ٥/٤ = ١ ١/٤ (واحد صحيح وربع). التحويل: اقسم البسط على المقام — خارج القسمة هو العدد الصحيح والباقي هو البسط الجديد: ٥ ÷ ٤ = ١ والباقي ١. والعكس: ٢ ١/٣ = (٢×٣ + ١)/٣ = ٧/٣.",
    bodyEn: "If the numerator is bigger than the denominator, the fraction is worth more than one whole and is called an improper fraction: 5/4 means one full pizza and a quarter of a second one. It is written as a mixed number: 5/4 = 1 1/4 (one whole and a quarter). To convert: divide the numerator by the denominator — the quotient is the whole part and the remainder is the new numerator: 5 ÷ 4 = 1 remainder 1. And back again: 2 1/3 = (2×3 + 1)/3 = 7/3.",
    ruleAr: "القاعدة الذهبية: بسط أكبر من المقام = أكتر من واحد صحيح — اقسم وخد الخارج عددًا صحيحًا والباقي بسطًا.",
    ruleEn: "Golden rule: numerator past the denominator = more than one whole — divide: quotient is the whole part, remainder the numerator.",
  },
];

// ------------------------------------------------------------------
// Generated rounds for the challenge levels. Every generator
// verifies its own distractors against the true value, so a
// wrong-looking option can never secretly be right.
// ------------------------------------------------------------------
type Opt =
  | { kind: "frac"; n: number; d: number }
  | { kind: "num"; v: number }
  | { kind: "cmp"; v: "gt" | "lt" | "eq" };

interface RoundQ {
  kind: "read" | "equiv" | "compare" | "addsub" | "lcm";
  promptAr: string; promptEn: string;
  main?: { n: number; d: number; model: "pizza" | "bar" };
  second?: { n: number; d: number; model: "pizza" | "bar" };
  op?: "+" | "-";
  options: Opt[];
  answer: number;
  whyAr: string; whyEn: string;
}

function fracOptions(correct: { n: number; d: number }, distractors: { n: number; d: number }[]): { options: Opt[]; answer: number } {
  const seen = new Set<string>([`${correct.n * 1}/${correct.d}`]);
  const vals = [correct.n / correct.d];
  const opts: { n: number; d: number }[] = [correct];
  for (const dstr of distractors) {
    if (opts.length >= 4) break;
    if (dstr.d < 2 || dstr.n < 1) continue;
    const v = dstr.n / dstr.d;
    if (vals.some((x) => Math.abs(x - v) < 1e-9)) continue;
    const key = `${dstr.n}/${dstr.d}`;
    if (seen.has(key)) continue;
    seen.add(key);
    vals.push(v);
    opts.push(dstr);
  }
  const shuffled = shuffle(opts);
  return {
    options: shuffled.map((o) => ({ kind: "frac" as const, n: o.n, d: o.d })),
    answer: shuffled.findIndex((o) => o.n === correct.n && o.d === correct.d),
  };
}

function genRead(hard: boolean): RoundQ {
  const d = pickFrom(hard ? [3, 4, 5, 6, 7, 8, 9, 10, 12] : [2, 3, 4, 5, 6, 8]);
  const n = hard && Math.random() < 0.35 ? d + 1 + rnd(d - 1) : 1 + rnd(d - 1);
  const model = Math.random() < 0.5 ? "pizza" : "bar";
  const { options, answer } = fracOptions({ n, d }, [
    { n: n + 1, d }, { n: Math.max(1, n - 1), d }, { n, d: d + 1 }, { n: d, d: n },
    { n: n + 2, d }, { n, d: d + 2 },
  ]);
  return {
    kind: "read",
    promptAr: "ما الكسر الذي تمثّله الصورة؟", promptEn: "What fraction does the picture show?",
    main: { n, d, model },
    options, answer,
    whyAr: `الصورة متقسمة ${fmtNum("ar" as Lang, d)} أجزاء متساوية والمظلّل منها ${fmtNum("ar" as Lang, n)} — يبقى الكسر ${ff("ar" as Lang, n, d)}.`,
    whyEn: `The picture is cut into ${d} equal parts and ${n} of them are shaded — so the fraction is ${n}/${d}.`,
  };
}

function genEquiv(hard: boolean): RoundQ {
  const b = pickFrom(hard ? [3, 4, 5, 6, 7, 8, 9] : [2, 3, 4, 5, 6]);
  const a = 1 + rnd(b - 1);
  const base = simplify(a, b);
  const k = pickFrom(hard ? [2, 3, 4, 5] : [2, 3, 4]);
  const correct = { n: base.n * k, d: base.d * k };
  const model = Math.random() < 0.5 ? "pizza" : "bar";
  const { options, answer } = fracOptions(correct, [
    { n: correct.n + 1, d: correct.d }, { n: correct.n, d: correct.d + 1 },
    { n: base.n + 1, d: base.d }, { n: correct.n + k, d: correct.d },
    { n: Math.max(1, correct.n - 1), d: correct.d }, { n: correct.n, d: correct.d + k },
  ]);
  return {
    kind: "equiv",
    promptAr: `أيّ كسر يساوي ${ff("ar" as Lang, base.n, base.d)}؟`, promptEn: `Which fraction equals ${base.n}/${base.d}?`,
    main: { n: base.n, d: base.d, model },
    options, answer,
    whyAr: `ضربنا البسط والمقام في ${fmtNum("ar" as Lang, k)}: ${ff("ar" as Lang, base.n, base.d)} = ${ff("ar" as Lang, correct.n, correct.d)} — نفس القيمة والمساحة المظللة واحدة.`,
    whyEn: `Multiply the numerator and denominator by ${k}: ${base.n}/${base.d} = ${correct.n}/${correct.d} — same value, same shaded area.`,
  };
}

function genCompare(hard: boolean): RoundQ {
  let a = { n: 1, d: 2 };
  let b = { n: 1, d: 3 };
  for (let tries = 0; tries < 40; tries++) {
    const dens = hard ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 12] : [2, 3, 4, 6, 8];
    const d1 = pickFrom(dens);
    const d2 = pickFrom(dens);
    a = { n: 1 + rnd(d1 - 1), d: d1 };
    b = { n: 1 + rnd(d2 - 1), d: d2 };
    if (Math.random() < 0.25) {
      // an equivalent pair in disguise — the answer is "equal"
      const k = pickFrom([2, 3]);
      b = { n: a.n * k, d: a.d * k };
      break;
    }
    if (!fracEq(a, b)) break;
  }
  const cmp: "gt" | "lt" | "eq" = fracEq(a, b) ? "eq" : a.n * b.d > b.n * a.d ? "gt" : "lt";
  const options: Opt[] = [
    { kind: "cmp", v: "gt" }, { kind: "cmp", v: "lt" }, { kind: "cmp", v: "eq" },
  ];
  const answer = cmp === "gt" ? 0 : cmp === "lt" ? 1 : 2;
  const cross1 = a.n * b.d, cross2 = b.n * a.d;
  return {
    kind: "compare",
    promptAr: "قارن بين الكسرين: أيّهما الأكبر؟", promptEn: "Compare the two fractions: which is bigger?",
    main: { n: a.n, d: a.d, model: "pizza" },
    second: { n: b.n, d: b.d, model: "bar" },
    options, answer,
    whyAr: cmp === "eq"
      ? `الكسرين متساويين: ${ff("ar" as Lang, b.n, b.d)} هي صورة مكبّرة من ${ff("ar" as Lang, a.n, a.d)} (ضربنا فوق وتحت في نفس العدد) فالقيمة واحدة.`
      : `بالضرب التبادلي: ${fmtNum("ar" as Lang, a.n)}×${fmtNum("ar" as Lang, b.d)} = ${fmtNum("ar" as Lang, cross1)} و ${fmtNum("ar" as Lang, b.n)}×${fmtNum("ar" as Lang, a.d)} = ${fmtNum("ar" as Lang, cross2)} — يبقى ${cmp === "gt" ? "الكسر الأول" : "الكسر الثاني"} هو الأكبر.`,
    whyEn: cmp === "eq"
      ? `The two are equal: ${b.n}/${b.d} is a scaled-up picture of ${a.n}/${a.d} (top and bottom multiplied by the same number), so the value is one and the same.`
      : `Cross-multiplying: ${a.n}×${b.d} = ${cross1} and ${b.n}×${a.d} = ${cross2} — so the ${cmp === "gt" ? "first" : "second"} fraction is bigger.`,
  };
}

function genLcm(): RoundQ {
  const pairs: [number, number][] = [[2, 3], [2, 4], [3, 4], [2, 6], [3, 6], [4, 6], [2, 5], [3, 5], [4, 8], [6, 8], [5, 10], [3, 9]];
  const [d1, d2] = pickFrom(pairs);
  const correct = lcm(d1, d2);
  const cands = shuffle([d1 + d2, d1 * d2, Math.max(d1, d2), correct * 2, correct + 2].filter((v, i, arr) => v !== correct && arr.indexOf(v) === i));
  const opts = shuffle([correct, ...cands.slice(0, 2)]);
  return {
    kind: "lcm",
    promptAr: `ما المضاعف المشترك الأصغر للمقامين ${fmtNum("ar" as Lang, d1)} و${fmtNum("ar" as Lang, d2)}؟`,
    promptEn: `What is the least common multiple of the denominators ${d1} and ${d2}?`,
    options: opts.map((v) => ({ kind: "num" as const, v })),
    answer: opts.indexOf(correct),
    whyAr: `مضاعفات ${fmtNum("ar" as Lang, d1)} ومضاعفات ${fmtNum("ar" as Lang, d2)} بتتقابل أول مرة عند ${fmtNum("ar" as Lang, correct)} — هو ده المقام الموحّد الأصغر.`,
    whyEn: `The multiples of ${d1} and of ${d2} first meet at ${correct} — that is the smallest shared denominator.`,
  };
}

function genAddSub(hard: boolean): RoundQ {
  const dens = hard ? [2, 3, 4, 5, 6, 8, 10] : [2, 3, 4, 6];
  let d1 = pickFrom(dens);
  let d2 = pickFrom(dens);
  for (let tries = 0; tries < 20 && d1 === d2; tries++) d2 = pickFrom(dens);
  const op: "+" | "-" = Math.random() < 0.5 ? "+" : "-";
  let n1 = 1 + rnd(d1 - 1);
  let n2 = 1 + rnd(d2 - 1);
  if (op === "-" && n1 * d2 < n2 * d1) {
    [n1, n2] = [n2, n1];
    [d1, d2] = [d2, d1];
  }
  // Equivalent operands would subtract to zero — shrink the second
  // fraction until the difference is a real positive fraction.
  if (op === "-") {
    while (n1 * d2 <= n2 * d1 && n2 > 1) n2 -= 1;
    if (n1 * d2 <= n2 * d1) n1 = Math.min(d1 - 1, n1 + 1);
  }
  const m = lcm(d1, d2);
  const e1 = n1 * (m / d1), e2 = n2 * (m / d2);
  const rawN = op === "+" ? e1 + e2 : e1 - e2;
  const correct = simplify(rawN, m);
  const trapSumDen = simplify(op === "+" ? n1 + n2 : Math.max(1, n1 - n2), d1 + d2);
  const { options, answer } = fracOptions(correct, [
    trapSumDen,
    simplify(rawN + 1, m), simplify(Math.max(1, rawN - 1), m),
    simplify(op === "+" ? n1 + n2 : Math.max(1, n1 - n2), m),
    simplify(rawN, d1), simplify(rawN + 2, m),
  ]);
  return {
    kind: "addsub",
    promptAr: op === "+" ? "اجمع الكسرين" : "اطرح الكسرين", promptEn: op === "+" ? "Add the two fractions" : "Subtract the two fractions",
    main: { n: n1, d: d1, model: "pizza" },
    second: { n: n2, d: d2, model: "bar" },
    op,
    options, answer,
    whyAr: `المقام المشترك الأصغر ${fmtNum("ar" as Lang, m)}: ${ff("ar" as Lang, n1, d1)} = ${ff("ar" as Lang, e1, m)} و ${ff("ar" as Lang, n2, d2)} = ${ff("ar" as Lang, e2, m)}، فالناتج ${ff("ar" as Lang, rawN, m)}${rawN !== correct.n || m !== correct.d ? ` ويتبسّط لـ ${ff("ar" as Lang, correct.n, correct.d)}` : ""}.`,
    whyEn: `The least common denominator is ${m}: ${n1}/${d1} = ${e1}/${m} and ${n2}/${d2} = ${e2}/${m}, so the result is ${rawN}/${m}${rawN !== correct.n || m !== correct.d ? `, which simplifies to ${correct.n}/${correct.d}` : ""}.`,
  };
}

// ------------------------------------------------------------------
// Challenge levels
// ------------------------------------------------------------------
interface LevelDef {
  id: number;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  rounds: number;
  gen: () => RoundQ[];
}

const LEVELS: LevelDef[] = [
  {
    id: 1, rounds: 6,
    nameAr: "اقرأ الكسر", nameEn: "Read the Fraction",
    descAr: "صورة بيتزا أو شريط — وانت تختار البسط والمقام الصح",
    descEn: "A pizza or bar picture — you pick the right numerator and denominator",
    gen: () => Array.from({ length: 6 }, () => genRead(false)),
  },
  {
    id: 2, rounds: 6,
    nameAr: "الكسور المتكافئة", nameEn: "Equivalent Fractions",
    descAr: "نفس القيمة في صورة تانية: اضرب فوق وتحت في نفس العدد",
    descEn: "The same value in another costume: multiply top and bottom by the same number",
    gen: () => Array.from({ length: 6 }, () => genEquiv(false)),
  },
  {
    id: 3, rounds: 6,
    nameAr: "قارن الكسور", nameEn: "Compare Fractions",
    descAr: "كسرين قدامك: مين الأكبر؟ ولا متساويين في صورة مختلفة؟",
    descEn: "Two fractions face off: which is bigger — or are they equal in disguise?",
    gen: () => Array.from({ length: 6 }, () => genCompare(false)),
  },
  {
    id: 4, rounds: 6,
    nameAr: "جمع وطرح بمقامات مختلفة", nameEn: "Add & Subtract, Unlike Denominators",
    descAr: "وحّد المقامات بالمضاعف المشترك الأصغر وبعدين اجمع أو اطرح",
    descEn: "Unify the denominators with the LCM, then add or subtract",
    gen: () => Array.from({ length: 6 }, (_, i) => (i % 2 === 0 ? genLcm() : genAddSub(false))),
  },
  {
    id: 5, rounds: 8,
    nameAr: "مستوى الأبطال", nameEn: "Champions' Level",
    descAr: "كل الأنواع مخلوطة: مقامات لحد ١٢ وكسور أكبر من الواحد ونتائج بتعدّي الواحد",
    descEn: "Every kind mixed: denominators to 12, fractions past one whole and results over one",
    gen: () => shuffle([
      genRead(true), genEquiv(true), genCompare(true), genAddSub(true),
      genRead(true), genEquiv(true), genCompare(true), genAddSub(true),
    ]),
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  visual?: { n: number; d: number; model: "pizza" | "bar" };
  visual2?: { n: number; d: number; model: "pizza" | "bar" };
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "ما الكسر الذي تمثّله الصورة؟",
    qEn: "What fraction does the picture show?",
    visual: { n: 5, d: 8, model: "pizza" },
    optionsAr: ["٥/٨", "٨/٥", "٣/٨", "٥/٣"],
    optionsEn: ["5/8", "8/5", "3/8", "5/3"],
    answer: 0,
    whyAr: "البيتزا متقسمة ٨ أجزاء متساوية والمظلّل منها ٥ — الكسر ٥/٨ (المقام تحت والبسط فوق).",
    whyEn: "The pizza is cut into 8 equal slices and 5 are shaded — the fraction is 5/8 (denominator below, numerator above).",
  },
  {
    qAr: "أيّ كسر يساوي ٢/٣؟",
    qEn: "Which fraction equals 2/3?",
    optionsAr: ["٣/٤", "٤/٦", "٢/٦", "٦/٤"],
    optionsEn: ["3/4", "4/6", "2/6", "6/4"],
    answer: 1,
    whyAr: "٤/٦: ضربنا بسط ٢/٣ ومقامها في ٢ فبقت ٤/٦ — نفس القيمة، وبتتبسّط وترجع ٢/٣.",
    whyEn: "4/6: multiply 2/3's numerator and denominator by 2 and you get 4/6 — the same value, and it simplifies back to 2/3.",
  },
  {
    qAr: "أيهما أكبر: ٣/٤ أم ٥/٦؟",
    qEn: "Which is bigger: 3/4 or 5/6?",
    visual: { n: 3, d: 4, model: "pizza" },
    visual2: { n: 5, d: 6, model: "bar" },
    optionsAr: ["٣/٤ أكبر", "٥/٦ أكبر", "متساويان"],
    optionsEn: ["3/4 is bigger", "5/6 is bigger", "They are equal"],
    answer: 1,
    whyAr: "بالضرب التبادلي: ٣×٦ = ١٨ و٥×٤ = ٢٠ — العشرينات تكسب، يبقى ٥/٦ أكبر (٠٫٨٣ قدام ٠٫٧٥).",
    whyEn: "Cross-multiplying: 3×6 = 18 and 5×4 = 20 — twenty wins, so 5/6 is bigger (0.83 against 0.75).",
  },
  {
    qAr: "٢/٧ + ٣/٧ = …",
    qEn: "2/7 + 3/7 = …",
    optionsAr: ["٥/١٤", "٥/٧", "٦/٧", "١/٧"],
    optionsEn: ["5/14", "5/7", "6/7", "1/7"],
    answer: 1,
    whyAr: "المقام واحد فبنجمع البسوط بس: ٢ + ٣ = ٥ والمقام يفضل ٧. جمع المقامات (٥/١٤) هي الغلطة المشهورة.",
    whyEn: "The denominator is the same, so add the numerators only: 2 + 3 = 5 and the denominator stays 7. Adding the denominators (5/14) is the famous trap.",
  },
  {
    qAr: "١/٢ + ١/٤ = …",
    qEn: "1/2 + 1/4 = …",
    optionsAr: ["٢/٦", "٢/٤", "٣/٤", "١/٦"],
    optionsEn: ["2/6", "2/4", "3/4", "1/6"],
    answer: 2,
    whyAr: "المقام المشترك ٤: ١/٢ = ٢/٤، يبقى ٢/٤ + ١/٤ = ٣/٤.",
    whyEn: "The common denominator is 4: 1/2 = 2/4, so 2/4 + 1/4 = 3/4.",
  },
  {
    qAr: "٥/٦ − ١/٣ = …",
    qEn: "5/6 − 1/3 = …",
    optionsAr: ["٤/٣", "٤/٦", "١/٣", "١/٢"],
    optionsEn: ["4/3", "4/6", "1/3", "1/2"],
    answer: 3,
    whyAr: "المقام المشترك ٦: ١/٣ = ٢/٦، يبقى ٥/٦ − ٢/٦ = ٣/٦ وتتبسّط لـ ١/٢.",
    whyEn: "The common denominator is 6: 1/3 = 2/6, so 5/6 − 2/6 = 3/6, which simplifies to 1/2.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "fractionsgame.v1";

interface FracStore {
  challengesDone: string[];
  cardsRead: string[];
  quizBest: number;
  levelBest: Record<string, number>;
  master: boolean;
}

const EMPTY_STORE: FracStore = { challengesDone: [], cardsRead: [], quizBest: 0, levelBest: {}, master: false };

function loadStore(): FracStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<FracStore>;
    return {
      challengesDone: p.challengesDone ?? [], cardsRead: p.cardsRead ?? [],
      quizBest: p.quizBest ?? 0, levelBest: p.levelBest ?? {}, master: p.master ?? false,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: FracStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

function starsFor(level: LevelDef, best: number): number {
  if (best <= 0) return 0;
  const pct = best / level.rounds;
  return pct >= 0.99 ? 3 : pct >= 0.66 ? 2 : pct >= 0.5 ? 1 : 0;
}

// ------------------------------------------------------------------
// Station 1 — the playground.
// ------------------------------------------------------------------
function PlaygroundStation({ lang, store, markDone }: {
  lang: Lang;
  store: FracStore;
  markDone: (id: string) => void;
}) {
  const [n, setN] = useState(1);
  const [d, setD] = useState(2);

  useEffect(() => {
    if (n * 4 === 3 * d) markDone("c1");
    if (n * 2 === d && d !== 2) markDone("c2");
    if (n > d) markDone("c3");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, d]);

  const simp = simplify(n, d);
  const pct = d === 0 ? 0 : Math.round((n / d) * 100);
  const isWhole = n > 0 && n % d === 0;
  const mixed = n > d && !isWhole ? { whole: Math.floor(n / d), rem: n % d } : null;

  const stepN = (delta: number) => setN((v) => Math.max(0, Math.min(2 * d, v + delta)));
  const stepD = (delta: number) => {
    setD((v) => {
      const nd = Math.max(2, Math.min(12, v + delta));
      setN((nv) => Math.min(nv, 2 * nd));
      return nd;
    });
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Pizza className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: ملعب الكسور — اصنع كسرك بنفسك", "Station 1: The Fractions Playground — Build Your Own Fraction")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "حرّك البسط والمقام وشاهد نفس الكسر في صورتين في نفس اللحظة: بيتزا مقطعة وشريط مقسّم. جرّب توصل لصور مختلفة لنفس القيمة (١/٢ و٢/٤ و٤/٨ مساحتهم واحدة!)، وعدّي بالبسط فوق المقام وشاهد البيتزا التانية وهي بتظهر.",
          "Move the numerator and denominator and watch the same fraction in two pictures at once: a sliced pizza and a divided bar. Hunt for different costumes of one value (1/2, 2/4 and 4/8 shade the very same area!), then push the numerator past the denominator and watch the second pizza appear.")}
      </p>

      <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-line bg-bg px-3 py-4">
        <div className="flex flex-wrap items-start justify-center gap-5">
          <div className="flex flex-col items-center gap-1.5">
            <PizzaView n={n} d={d} size={104} />
            <span className="text-xs font-bold text-dim">{L(lang, "نموذج البيتزا", "The pizza model")}</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 pt-2">
            <BarView n={n} d={d} width={168} />
            <span className="text-xs font-bold text-dim">{L(lang, "نموذج الشريط", "The bar model")}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <FracLabel n={n} d={d} lang={lang} big />
          <span className="font-display text-lg font-bold text-dim">= {fmtNum(lang, pct)}٪</span>
          {n > 0 && (simp.n !== n || simp.d !== d) && (
            <span className="flex items-center gap-1.5 text-sm font-bold text-accent">
              {L(lang, "وفي أبسط صورة", "in simplest form")}
              <FracLabel n={simp.n} d={simp.d} lang={lang} />
            </span>
          )}
          {isWhole && (
            <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {L(lang, `عدد صحيح كامل: ${fmtNum(lang, n / d)}`, `A whole number: ${n / d}`)}
            </span>
          )}
          {mixed && (
            <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {L(lang, `عدد كسري: ${fmtNum(lang, mixed.whole)} و ${ff(lang, mixed.rem, d)}`, `Mixed number: ${mixed.whole} and ${mixed.rem}/${d}`)}
            </span>
          )}
        </div>
        {n > 0 && d <= 6 && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-dim">
            <span>{L(lang, "صور متكافئة:", "Equivalent costumes:")}</span>
            {[2, 3].map((k) => (
              <span key={k} className="flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5">
                <FracLabel n={n * k} d={d * k} lang={lang} />
              </span>
            ))}
          </div>
        )}
      </div>

      {/* the steppers */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-center">
          <p className="text-xs font-bold text-dim">{L(lang, "البسط (اللي معاك)", "Numerator (what you hold)")}</p>
          <div className="mt-1.5 flex items-center justify-center gap-3">
            <button type="button" onClick={() => stepN(-1)} disabled={n <= 0} aria-label={L(lang, "انقص البسط", "Decrease the numerator")}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-surface text-ink disabled:opacity-40">
              <Minus className="h-5 w-5" />
            </button>
            <span className="w-10 font-display text-2xl font-bold text-ink">{fmtNum(lang, n)}</span>
            <button type="button" onClick={() => stepN(1)} disabled={n >= 2 * d} aria-label={L(lang, "زوّد البسط", "Increase the numerator")}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-surface text-ink disabled:opacity-40">
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-center">
          <p className="text-xs font-bold text-dim">{L(lang, "المقام (أجزاء الكل)", "Denominator (pieces of the whole)")}</p>
          <div className="mt-1.5 flex items-center justify-center gap-3">
            <button type="button" onClick={() => stepD(-1)} disabled={d <= 2} aria-label={L(lang, "انقص المقام", "Decrease the denominator")}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-surface text-ink disabled:opacity-40">
              <Minus className="h-5 w-5" />
            </button>
            <span className="w-10 font-display text-2xl font-bold text-ink">{fmtNum(lang, d)}</span>
            <button type="button" onClick={() => stepD(1)} disabled={d >= 12} aria-label={L(lang, "زوّد المقام", "Increase the denominator")}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-surface text-ink disabled:opacity-40">
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-sm leading-relaxed text-dim" role="status">
        {n === 0
          ? L(lang, "البسط صفر: ما خدتش أي جزء — الكسر قيمته صفر مهما كان المقام.", "The numerator is zero: you hold no pieces at all — the fraction is worth zero whatever the denominator.")
          : L(lang, `معاك ${fmtNum(lang, n)} من ${fmtNum(lang, d)} أجزاء متساوية — وكل ما المقام كبر، الجزء الواحد صغّر.`, `You hold ${n} of ${d} equal pieces — and the bigger the denominator, the smaller each single piece.`)}
      </p>

      {/* playground challenges */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {CHALLENGES.slice(0, 3).map((c) => {
          const done = store.challengesDone.includes(c.id);
          return (
            <div key={c.id} className="rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <Gauge className="h-4.5 w-4.5 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">{L(lang, c.nameAr, c.nameEn)}</span>
                {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتحل", "Solved")} />}
              </p>
              <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.hintAr, c.hintEn)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the challenge levels.
// ------------------------------------------------------------------
function OptionContent({ opt, lang }: { opt: Opt; lang: Lang }) {
  if (opt.kind === "frac") return <FracLabel n={opt.n} d={opt.d} lang={lang} />;
  if (opt.kind === "num") return <span className="font-display text-lg font-bold">{fmtNum(lang, opt.v)}</span>;
  return (
    <span className="font-display text-sm font-bold">
      {opt.v === "gt" ? L(lang, "الكسر الأول أكبر", "The first is bigger")
        : opt.v === "lt" ? L(lang, "الكسر الثاني أكبر", "The second is bigger")
          : L(lang, "متساويان", "They are equal")}
    </span>
  );
}

function LevelsStation({ lang, store, recordLevel }: {
  lang: Lang;
  store: FracStore;
  recordLevel: (level: LevelDef, correct: number) => void;
}) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<RoundQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const active = LEVELS.find((lv) => lv.id === activeId) ?? null;
  const current = questions[idx];

  const unlocked = (lv: LevelDef) => lv.id === 1 || (store.levelBest[String(lv.id - 1)] ?? 0) >= Math.ceil((LEVELS[lv.id - 2]?.rounds ?? 6) * 0.5);

  const start = (lv: LevelDef) => {
    setQuestions(lv.gen());
    setActiveId(lv.id);
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setFinished(false);
  };

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (!active) return;
    if (idx + 1 >= questions.length) {
      setFinished(true);
      recordLevel(active, correct);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!active) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Gauge className="h-5 w-5 text-accent" />
          {L(lang, "المحطة الثانية: مستويات التحدي", "Station 2: The Challenge Levels")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {L(lang, "خمسة مستويات بتتفتح ورا بعض: خلّص نص المستوى على الأقل عشان تفتح اللي بعده، واجمع النجوم — ٣ نجوم لما تجيب الدرجة الكاملة تقريبًا. كل سؤال بيتصنع لحظتها من حساب كسور حقيقي وشرحه مكتوب من أعداده هو.",
            "Five levels unlocking one after another: score at least half a level to open the next, and collect the stars — three stars for a near-perfect run. Every question is generated on the spot from real fraction arithmetic, with its explanation written from its own numbers.")}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {LEVELS.map((lv) => {
            const isOpen = unlocked(lv);
            const best = store.levelBest[String(lv.id)] ?? 0;
            const stars = starsFor(lv, best);
            return (
              <div key={lv.id} className="flex items-center gap-3 rounded-2xl border-2 border-line bg-bg px-3.5 py-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accentsoft font-display text-lg font-bold text-accent">
                  {fmtNum(lang, lv.id)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-display text-sm font-bold text-ink">
                    {L(lang, lv.nameAr, lv.nameEn)}
                    <span className="flex items-center gap-0.5" aria-label={L(lang, `${fmtNum(lang, stars)} من ٣ نجوم`, `${stars} of 3 stars`)}>
                      {[0, 1, 2].map((s) => (
                        <Star key={s} className="h-4 w-4" style={{ color: s < stars ? "var(--gold)" : "var(--border)", fill: s < stars ? "var(--gold)" : "none" }} />
                      ))}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-dim">{L(lang, lv.descAr, lv.descEn)}</span>
                  {best > 0 && (
                    <span className="mt-0.5 block text-xs font-bold text-dim">
                      {L(lang, `أحسن نتيجة: ${fmtNum(lang, best)}/${fmtNum(lang, lv.rounds)}`, `Best score: ${best}/${lv.rounds}`)}
                    </span>
                  )}
                </span>
                <button type="button" onClick={() => start(lv)} disabled={!isOpen}
                  className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 font-display text-sm font-bold text-white disabled:opacity-45">
                  {isOpen ? <><Play className="h-4 w-4" />{L(lang, "العب", "Play")}</>
                    : <><Lock className="h-4 w-4" />{L(lang, "مقفل", "Locked")}</>}
                </button>
              </div>
            );
          })}
        </div>
        {/* level challenges */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {CHALLENGES.slice(3).map((c) => {
            const done = store.challengesDone.includes(c.id);
            return (
              <div key={c.id} className="rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
                <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                  <Gauge className="h-4.5 w-4.5 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">{L(lang, c.nameAr, c.nameEn)}</span>
                  {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتحل", "Solved")} />}
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--gold)" }} />
                  {L(lang, c.hintAr, c.hintEn)}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (finished) {
    const stars = starsFor(active, correct);
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `${L(lang, active.nameAr, active.nameEn)}: جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, questions.length)}`, `${active.nameEn}: you scored ${correct} of ${questions.length}`)}
        </p>
        <p className="mt-1 flex items-center justify-center gap-1" aria-label={L(lang, `${fmtNum(lang, stars)} من ٣ نجوم`, `${stars} of 3 stars`)}>
          {[0, 1, 2].map((s) => (
            <Star key={s} className="h-7 w-7" style={{ color: s < stars ? "var(--gold)" : "var(--border)", fill: s < stars ? "var(--gold)" : "none" }} />
          ))}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {correct >= Math.ceil(questions.length * 0.5) && active.id < 5
            ? L(lang, "فتحت المستوى اللي بعده — كمّل وانت قدّها!", "You unlocked the next level — keep going, you have got this!")
            : stars === 3
              ? L(lang, "درجة كاملة تقريبًا — انت بطل كسور حقيقي!", "A near-perfect score — you are a true fraction champion!")
              : L(lang, "راجع بطاقات التعلّم وحاول تاني — كل محاولة بأسئلة جديدة.", "Review the learn cards and try again — every attempt brings fresh questions.")}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => start(active)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
          </button>
          <button type="button" onClick={() => setActiveId(null)}
            className="min-h-12 rounded-2xl bg-accent px-3 font-display font-bold text-white">
            {L(lang, "كل المستويات", "All levels")}
          </button>
        </div>
      </section>
    );
  }

  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Gauge className="h-5 w-5 text-accent" />
        {L(lang, active.nameAr, active.nameEn)}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="text-center font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.promptAr, current.promptEn)}</p>
        {/* the question's visuals */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-line bg-bg px-3 py-3.5">
          {current.main && (
            <span className="flex flex-col items-center gap-1.5">
              <ModelView n={current.main.n} d={current.main.d} model={current.main.model} size={current.kind === "read" ? 104 : 84} />
              {current.kind !== "read" && <FracLabel n={current.main.n} d={current.main.d} lang={lang} />}
              {current.kind === "compare" && <span className="text-xs font-bold text-dim">{L(lang, "الكسر الأول", "First fraction")}</span>}
            </span>
          )}
          {current.op && <span className="font-display text-3xl font-bold text-ink">{current.op === "+" ? "+" : "−"}</span>}
          {current.second && (
            <span className="flex flex-col items-center gap-1.5">
              <ModelView n={current.second.n} d={current.second.d} model={current.second.model} color="var(--gold)" size={84} />
              <FracLabel n={current.second.n} d={current.second.d} lang={lang} />
              {current.kind === "compare" && <span className="text-xs font-bold text-dim">{L(lang, "الكسر الثاني", "Second fraction")}</span>}
            </span>
          )}
          {current.kind === "lcm" && (
            <span className="text-sm font-bold leading-relaxed text-dim">
              {L(lang, "دوّر على أصغر عدد يقبل القسمة على المقامين الاتنين — هو ده المقام الموحّد.", "Look for the smallest number both denominators divide into — that is the shared denominator.")}
            </span>
          )}
        </div>
        <div className={`mt-3 grid gap-2 ${current.options.length === 3 ? "grid-cols-1" : "grid-cols-2"}`}>
          {current.options.map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)}
                aria-label={opt.kind === "frac" ? `${opt.n}/${opt.d}` : opt.kind === "num" ? String(opt.v) : undefined}
                className="flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                }}>
                {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                <OptionContent opt={opt} lang={lang} />
                {opt.kind === "frac" && current.kind === "equiv" && (
                  <BarView n={opt.n} d={opt.d} width={64} color={revealed && isAnswer ? "var(--good)" : "var(--accent)"} />
                )}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= questions.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "fractions").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useMemo(() => ({ current: 0 }), []);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done, elapsedRef]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "fractions", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= QUIZ.length) {
      setDone(true);
      onFinished(correct);
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <ListChecks className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "الاختبار الختامي", "The Final Quiz")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — قراءة صورة وتكافؤ ومقارنة وجمع وطرح — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — reading a picture, equivalence, comparing, adding and subtracting — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ الاختبار", "Start the quiz")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, QUIZ.length)}`, `You scored ${correct} of ${QUIZ.length}`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {token
            ? awarded !== null
              ? awarded > 0
                ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
              : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
            : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
        </p>
        <button type="button" onClick={() => {
          setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); setAwarded(null);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Play the quiz again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ListChecks className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "The Final Quiz")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.qAr, current.qEn)}</p>
        {(current.visual || current.visual2) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-line bg-bg px-3 py-3">
            {current.visual && <ModelView n={current.visual.n} d={current.visual.d} model={current.visual.model} size={88} />}
            {current.visual2 && <ModelView n={current.visual2.n} d={current.visual2.d} model={current.visual2.model} color="var(--gold)" size={88} />}
          </div>
        )}
        <div className="mt-3 flex flex-col gap-2">
          {(lang === "ar" ? current.optionsAr : current.optionsEn).map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt} dir={/^[A-Za-z0-9]/.test(opt) ? "ltr" : undefined}
                className="min-h-12 rounded-xl border-2 px-3 py-2 text-start font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center gap-2">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
export function FractionsGameScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<FracStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<string | null>(null);

  const withMaster = (s: FracStore): FracStore => ({
    ...s,
    master:
      s.challengesDone.length >= CHALLENGES.length &&
      s.cardsRead.length >= CARDS.length &&
      s.quizBest >= 5,
  });

  const update = (patch: Partial<FracStore>) => {
    setStore((prev) => {
      const next = withMaster({ ...prev, ...patch });
      saveStore(next);
      return next;
    });
  };

  const markDone = (id: string) => {
    setStore((prev) => {
      if (prev.challengesDone.includes(id)) return prev;
      const next = withMaster({ ...prev, challengesDone: [...prev.challengesDone, id] });
      saveStore(next);
      return next;
    });
  };

  const recordLevel = (level: LevelDef, correct: number) => {
    setStore((prev) => {
      const key = String(level.id);
      const best = Math.max(prev.levelBest[key] ?? 0, correct);
      const next = withMaster({ ...prev, levelBest: { ...prev.levelBest, [key]: best } });
      saveStore(next);
      return next;
    });
    if (level.id === 1 && correct >= 5) markDone("c4");
    if (level.id === 4 && correct >= 5) markDone("c5");
    if (level.id === 5 && correct >= 6) markDone("c6");
  };

  const milestones = [
    store.challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 5,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);
  const totalStars = LEVELS.reduce((sum, lv) => sum + starsFor(lv, store.levelBest[String(lv.id)] ?? 0), 0);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Pizza className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "لعبة الكسور البصرية", "The Visual Fractions Game")}</span>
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
            {L(lang, "الكسور مش أعداد فوق وتحت وخلاص — هي صور: بيتزا بتتقطع وشريط بيتقسّم. في الملعب هتصنع كسرك بنفسك وتشاهد التكافؤ بيحصل قدام عينك (٤/٨ هي ١/٢ بنفس المساحة)، وفي مستويات التحدي الخمسة هتقرأ الصور وتكافئ وتقارن وتجمع وتطرح بمقامات مختلفة بخطوات المضاعف المشترك الأصغر الحقيقية، وكل سؤال بيتولّد من حساب كسور فعلي وشرحه من أعداده. ستة تحديات وسبع بطاقات تعلّم واختبار ختامي بنقاط حقيقية — وخلّص كل المحطات واكسب شارة «بطل الكسور».",
              "Fractions are not just numbers stacked on numbers — they are pictures: a pizza being sliced and a bar being divided. In the playground you build your own fraction and watch equivalence happen in front of your eyes (4/8 IS 1/2, with the very same area), and across the five challenge levels you read pictures, match equivalents, compare, and add and subtract with unlike denominators through the real least-common-multiple steps — every question generated from genuine fraction arithmetic with its explanation written from its own numbers. Six challenges, seven learn cards and a points-paying final quiz — finish every station and earn the “Fraction Champion” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة بطل الكسور — كسبتها!", "Fraction Champion badge — earned!")}</>
                  : <><Pizza className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة بطل الكسور", "Your road to the Fraction Champion badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة بطل الكسور", "Fraction Champion badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر) · نجوم المستويات: ${fmtNum(lang, totalStars)}/${fmtNum(lang, LEVELS.length * 3)}`,
                `Challenges: ${store.challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more) · level stars: ${totalStars}/${LEVELS.length * 3}`)}
            </p>
          </div>
        </section>

        <PlaygroundStation lang={lang} store={store} markDone={markDone} />
        <LevelsStation lang={lang} store={store} recordLevel={recordLevel} />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم الكسور", "Fraction Learn Cards")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {CARDS.map((card) => {
              const open = openCard === card.id;
              const read = store.cardsRead.includes(card.id);
              const Icon = card.icon;
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenCard(open ? null : card.id);
                    if (!read) update({ cardsRead: [...store.cardsRead, card.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, card.titleAr, card.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأت", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, card.bodyAr, card.bodyEn)}</p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, card.ruleAr, card.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => {
          if (correct > store.quizBest) update({ quizBest: correct });
        }} />
      </div>
    </main>
  );
}
