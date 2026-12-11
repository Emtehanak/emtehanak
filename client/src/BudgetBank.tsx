// محاكاة الميزانية والبنك — the budget & bank simulation.
// (Life-skills queue #1 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// A first salary, handled like a grown-up: (1) a monthly budget
// allocator — a virtual salary split by sliders over rent, food,
// transport, bills, fun, shopping and savings, judged live against
// the 50/30/20 rule (needs / wants / savings) with a stacked bar
// and honest verdicts when the plan overspends; (2) the savings &
// compound-interest station — deposit, annual rate and years grow
// on a real compound curve drawn against simple interest, with the
// rule of 72; (3) the loan lab — amount, annual rate and term give
// the true amortising monthly payment, the total repaid and the
// total interest, so a shorter term's saving is visible in pounds;
// (4) the credit-card trap — a balance at a real APR paid by the
// minimum only vs a fixed monthly amount, simulated month by
// month to the last pound. Six learn cards, six challenges and an
// 8-question final quiz paying real account points through
// recordChallengeResult (kind "budget", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «مدير الميزانية» (Budget Manager) badge.
// Every figure is computed locally from the stated formulas; all
// money is virtual and no real bank is involved.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Bus, Check, ChevronLeft, ChevronRight,
CreditCard, GraduationCap, Home, Landmark, Moon, PiggyBank,
PlugZap, Receipt, RotateCcw, ShieldCheck, ShoppingBag, Sparkles,
Sun, Target, TrendingUp, Trophy, Utensils, Wallet, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtEGP = (lang: Lang, n: number) =>
  `${fmtNum(lang, n)} ${L(lang, "ج", "EGP")}`;
const fmtPct = (lang: Lang, pct: number) =>
  lang === "ar" ? `${arDigits(String(Math.round(pct)))}٪` : `${Math.round(pct)}%`;

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface BudgetStore {
  balancedDone: boolean;
  compoundDone: boolean;
  loanDone: boolean;
  cardDone: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-budget-v1";
const EMPTY_STORE: BudgetStore = {
  balancedDone: false, compoundDone: false, loanDone: false,
  cardDone: false, cardsRead: [], quizBest: 0,
};
function loadStore(): BudgetStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<BudgetStore>;
    return {
      balancedDone: p.balancedDone === true,
      compoundDone: p.compoundDone === true,
      loanDone: p.loanDone === true,
      cardDone: p.cardDone === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: BudgetStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: BudgetStore) => boolean;
  progress: (s: BudgetStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "balanced",
    ar: "اعمل ميزانية متوازنة: الأساسيات ٥٥٪ أو أقل من مرتبك، والادخار ٢٠٪ أو أكثر، ومن غير ما تعدّي المرتب",
    en: "Build a balanced budget: needs at 55% or less of your salary, savings at 20% or more, without overspending the salary",
    done: (s) => s.balancedDone,
    progress: (s) => (s.balancedDone ? "1/1" : "0/1"),
  },
  {
    id: "compound",
    ar: "في محطة الادخار، خلّي الفائدة المركبة تضاعف فلوسك: المبلغ النهائي ضعف الإيداع أو أكثر",
    en: "At the savings station, let compound interest double your money: the final amount at least twice the deposit",
    done: (s) => s.compoundDone,
    progress: (s) => (s.compoundDone ? "1/1" : "0/1"),
  },
  {
    id: "loan",
    ar: "في مختبر القرض، اقترض ٤٠٬٠٠٠ جنيه أو أكثر وخلّي إجمالي الفائدة ١٢٬٠٠٠ جنيه أو أقل بتقصير المدة",
    en: "In the loan lab, borrow 40,000 EGP or more while keeping the total interest at 12,000 EGP or less by shortening the term",
    done: (s) => s.loanDone,
    progress: (s) => (s.loanDone ? "1/1" : "0/1"),
  },
  {
    id: "card",
    ar: "اهرب من فخ البطاقة: بخطة دفع ثابتة خلّص رصيد ١٠٬٠٠٠ جنيه في ١٤ شهرًا أو أقل",
    en: "Escape the card trap: with a fixed-payment plan, clear a 10,000 EGP balance in 14 months or less",
    done: (s) => s.cardDone,
    progress: (s) => (s.cardDone ? "1/1" : "0/1"),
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
    <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SliderRow({ label, value, min, max, step, val, set, ariaLabel }: {
  label: string; value: string;
  min: number; max: number; step: number;
  val: number; set: (n: number) => void; ariaLabel: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val} aria-label={ariaLabel}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );
}

function StatCard({ label, value, color }: {
  label: string; value: string; color?: string;
}) {
  return (
    <div className="rounded-2xl bg-accentsoft px-2 py-2.5 text-center">
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the monthly budget allocator (50/30/20 rule).
// ------------------------------------------------------------------
type CatId = "rent" | "food" | "transport" | "bills" | "fun" | "shopping" | "savings";
interface Cat {
  id: CatId; group: "needs" | "wants" | "savings";
  ar: string; en: string; color: string;
  icon: React.ReactNode;
}
const CATS: Cat[] = [
  { id: "rent", group: "needs", ar: "إيجار وسكن", en: "Rent & housing", color: "#0e6b5c", icon: <Home className="h-4 w-4" /> },
  { id: "food", group: "needs", ar: "أكل وشرب", en: "Food & drink", color: "#178a50", icon: <Utensils className="h-4 w-4" /> },
  { id: "transport", group: "needs", ar: "مواصلات", en: "Transport", color: "#2471a3", icon: <Bus className="h-4 w-4" /> },
  { id: "bills", group: "needs", ar: "فواتير (كهرباء ونت وموبايل)", en: "Bills (power, internet, phone)", color: "#5b7fa6", icon: <PlugZap className="h-4 w-4" /> },
  { id: "fun", group: "wants", ar: "خروجات وترفيه", en: "Outings & fun", color: "#c97b12", icon: <Sparkles className="h-4 w-4" /> },
  { id: "shopping", group: "wants", ar: "تسوق وكماليات", en: "Shopping & extras", color: "#b97e10", icon: <ShoppingBag className="h-4 w-4" /> },
  { id: "savings", group: "savings", ar: "ادخار واستثمار", en: "Savings & investing", color: "#7c4dbd", icon: <PiggyBank className="h-4 w-4" /> },
];

function BudgetStation({ lang, onBalanced }: {
  lang: Lang; onBalanced: () => void;
}) {
  const [salary, setSalary] = useState(10000);
  const [alloc, setAlloc] = useState<Record<CatId, number>>({
    rent: 3500, food: 3000, transport: 1000, bills: 800,
    fun: 1500, shopping: 1200, savings: 0,
  });
  const setCat = (id: CatId, n: number) =>
    setAlloc((a) => ({ ...a, [id]: n }));

  const total = CATS.reduce((s, c) => s + alloc[c.id], 0);
  const remaining = salary - total;
  const groupSum = (g: Cat["group"]) =>
    CATS.filter((c) => c.group === g).reduce((s, c) => s + alloc[c.id], 0);
  const needs = groupSum("needs");
  const wants = groupSum("wants");
  const saved = groupSum("savings");
  const needsPct = (needs / salary) * 100;
  const wantsPct = (wants / salary) * 100;
  const savedPct = (saved / salary) * 100;
  const balanced = remaining >= 0 && needsPct <= 55 && savedPct >= 20;

  useEffect(() => {
    if (balanced) onBalanced();
  }, [balanced, onBalanced]);

  const preset = (kind: "balanced" | "spender" | "saver") => {
    const pct: Record<CatId, number> =
      kind === "balanced"
        ? { rent: 25, food: 15, transport: 5, bills: 5, fun: 15, shopping: 15, savings: 20 }
        : kind === "spender"
          ? { rent: 30, food: 20, transport: 8, bills: 7, fun: 20, shopping: 15, savings: 0 }
          : { rent: 20, food: 15, transport: 5, bills: 5, fun: 8, shopping: 7, savings: 40 };
    const next = { ...alloc };
    for (const c of CATS) next[c.id] = Math.round((salary * pct[c.id]) / 100 / 50) * 50;
    setAlloc(next);
  };

  const barSegs = CATS.filter((c) => alloc[c.id] > 0);
  const groupRow = (label: string, amount: number, pct: number, target: string, ok: boolean) => (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-accentsoft px-3 py-2 text-sm">
      <span className="font-bold text-ink">{label}</span>
      <span className="text-xs font-bold text-dim">
        {fmtEGP(lang, amount)} · {fmtPct(lang, pct)}
        <span className="ms-1.5" style={{ color: ok ? "var(--good)" : "var(--bad)" }}>
          {L(lang, "الهدف", "target")} {target}
        </span>
      </span>
    </div>
  );

  return (
    <StationShell icon={<Wallet className="h-5 w-5" />}
      title={L(lang, "محطة الميزانية الشهرية — وزّع مرتبك", "Monthly Budget Station — Split Your Salary")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "ده أول مرتب ليك في وظيفة افتراضية. وزّعه على بنود الشهر بالمنزلقات، وراقب قاعدة ٥٠/٣٠/٢٠ الشهيرة: حوالي ٥٠٪ للأساسيات، و٣٠٪ للكماليات، و٢٠٪ على الأقل للادخار — وادفع لنفسك الأول قبل ما تصرف.",
          "This is your first salary at a virtual job. Split it across the month's items with the sliders and watch the famous 50/30/20 rule: about 50% for needs, 30% for wants, and at least 20% for savings — pay yourself first, before you spend.")}
      </p>
      <div className="mt-4">
        <SliderRow
          label={L(lang, "المرتب الشهري الافتراضي", "Virtual monthly salary")}
          value={fmtEGP(lang, salary)}
          min={3000} max={30000} step={500} val={salary} set={setSalary}
          ariaLabel={L(lang, "المرتب الشهري", "Monthly salary")} />
      </div>

      {/* stacked allocation bar */}
      <div className="mt-3" role="img"
        aria-label={L(lang,
          `توزيع المرتب: أساسيات ${fmtPct(lang, needsPct)} وكماليات ${fmtPct(lang, wantsPct)} وادخار ${fmtPct(lang, savedPct)} والمتبقي ${fmtEGP(lang, remaining)}`,
          `Salary split: needs ${fmtPct(lang, needsPct)}, wants ${fmtPct(lang, wantsPct)}, savings ${fmtPct(lang, savedPct)}, remaining ${fmtEGP(lang, remaining)}`)}>
        <div className="flex h-7 w-full overflow-hidden rounded-full border border-line bg-surface">
          {barSegs.map((c) => (
            <div key={c.id} style={{
              width: `${Math.min(100, (alloc[c.id] / salary) * 100)}%`,
              background: c.color,
            }} />
          ))}
          {remaining > 0 && (
            <div style={{ width: `${(remaining / salary) * 100}%`, background: "var(--surface-2)" }} />
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-dim">
          {barSegs.map((c) => (
            <span key={c.id} className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />
              {L(lang, c.ar, c.en)} {fmtPct(lang, (alloc[c.id] / salary) * 100)}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-2">
        {groupRow(L(lang, "الأساسيات (احتياجات)", "Needs"), needs, needsPct, L(lang, "٥٠٪ تقريبًا", "≈50%"), needsPct <= 55)}
        {groupRow(L(lang, "الكماليات (رغبات)", "Wants"), wants, wantsPct, L(lang, "٣٠٪ تقريبًا", "≈30%"), wantsPct <= 35)}
        {groupRow(L(lang, "الادخار", "Savings"), saved, savedPct, L(lang, "٢٠٪ فأكثر", "20%+"), savedPct >= 20)}
      </div>

      <div className="mt-4 grid gap-3.5">
        {CATS.map((c) => (
          <SliderRow key={c.id}
            label={`${L(lang, c.ar, c.en)}`}
            value={`${fmtEGP(lang, alloc[c.id])} · ${fmtPct(lang, (alloc[c.id] / salary) * 100)}`}
            min={0} max={salary} step={50} val={Math.min(alloc[c.id], salary)}
            set={(n) => setCat(c.id, n)}
            ariaLabel={L(lang, c.ar, c.en)} />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => preset("balanced")}
          className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
          {L(lang, "خطة متوازنة ٥٠/٣٠/٢٠", "Balanced 50/30/20 plan")}
        </button>
        <button type="button" onClick={() => preset("spender")}
          className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
          {L(lang, "خطة المسرف", "The spender's plan")}
        </button>
        <button type="button" onClick={() => preset("saver")}
          className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
          {L(lang, "خطة المدّخر الشاطر", "The smart saver's plan")}
        </button>
      </div>

      {remaining < 0 ? (
        <p className="pop-in mt-3 rounded-2xl bg-badsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-bad">
          {L(lang,
            `ميزانيتك عدّت المرتب بـ${fmtEGP(lang, -remaining)}! ده معناه ديون أو سحب من مدخراتك كل شهر. قلّل بندًا من الكماليات الأول.`,
            `Your budget overshoots the salary by ${fmtEGP(lang, -remaining)}! That means debt or dipping into savings every month. Trim a wants item first.`)}
        </p>
      ) : balanced ? (
        <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
          style={{ background: "var(--good-soft)", color: "var(--good)" }}>
          <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          {L(lang,
            `ميزانية متوازنة! أساسياتك تحت السيطرة وبتدّخر ${fmtPct(lang, savedPct)} من مرتبك — بعد سنة هتلاقي معاك ${fmtEGP(lang, saved * 12)} مدخرات من غير ما تحس.`,
            `A balanced budget! Your needs are under control and you save ${fmtPct(lang, savedPct)} of your salary — after a year you will have ${fmtEGP(lang, saved * 12)} saved almost without noticing.`)}
        </p>
      ) : (
        <p className="pop-in mt-3 rounded-2xl bg-goldsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-gold">
          {savedPct < 20
            ? L(lang,
                `لسه الادخار ${fmtPct(lang, savedPct)} بس — القاعدة بتقول ٢٠٪ على الأقل. جرّب تنقل شوية من الكماليات للادخار أول الشهر.`,
                `Savings are only ${fmtPct(lang, savedPct)} — the rule says at least 20%. Try moving some wants money into savings at the start of the month.`)
            : L(lang,
                `الأساسيات واخدة ${fmtPct(lang, needsPct)} من المرتب — أكتر من ٥٥٪ بيخنق الميزانية. راجع الإيجار والأكل والفواتير.`,
                `Needs take ${fmtPct(lang, needsPct)} of the salary — above 55% squeezes the whole budget. Review rent, food and bills.`)}
        </p>
      )}
      <p className="mt-2.5 text-xs leading-relaxed text-dim">
        {L(lang,
          `المتبقي من غير توزيع: ${fmtEGP(lang, Math.max(0, remaining))} · الادخار السنوي على الخطة دي: ${fmtEGP(lang, saved * 12)}`,
          `Unallocated remainder: ${fmtEGP(lang, Math.max(0, remaining))} · Yearly savings on this plan: ${fmtEGP(lang, saved * 12)}`)}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — savings & compound interest.
// ------------------------------------------------------------------
function SavingsStation({ lang, onDoubled }: {
  lang: Lang; onDoubled: () => void;
}) {
  const [deposit, setDeposit] = useState(10000);
  const [rate, setRate] = useState(10);
  const [years, setYears] = useState(5);

  const compound = deposit * Math.pow(1 + rate / 100, years);
  const simple = deposit * (1 + (rate / 100) * years);
  const doubled = compound >= deposit * 2;
  const doubleYears = rate > 0 ? Math.log(2) / Math.log(1 + rate / 100) : 0;

  useEffect(() => {
    if (doubled) onDoubled();
  }, [doubled, onDoubled]);

  // Growth curves (SVG): compound vs simple, year by year.
  const W = 400, H = 190, PL = 8, PR = 8, PT = 14, PB = 22;
  const yMax = Math.max(compound, simple) * 1.08;
  const xOf = (yr: number) => PL + (yr / Math.max(1, years)) * (W - PL - PR);
  const yOf = (v: number) => PT + (1 - v / yMax) * (H - PT - PB);
  const line = (f: (yr: number) => number) =>
    Array.from({ length: years + 1 }, (_, yr) => `${xOf(yr)},${yOf(f(yr))}`).join(" ");

  return (
    <StationShell icon={<TrendingUp className="h-5 w-5" />}
      title={L(lang, "محطة الادخار والفائدة المركبة", "Savings & Compound Interest Station")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "لما تحط فلوسك في حساب ادخار، البنك بيديك فائدة كل سنة — والسنة اللي بعدها الفائدة بتتحسب على أصل الفلوس + فائدة السنة اللي فاتت. دي الفائدة المركبة: فلوسك بتولّد فلوس، والنمو بيزيد سرعته مع الوقت. قارنها بالفائدة البسيطة اللي بتتحسب على الأصل بس.",
          "When you put money in a savings account, the bank pays you interest every year — and next year the interest is calculated on the deposit plus last year's interest. That is compound interest: your money earns money, and growth speeds up with time. Compare it with simple interest, calculated on the deposit only.")}
      </p>
      <div className="mt-4 grid gap-4">
        <SliderRow label={L(lang, "الإيداع الأول", "Initial deposit")}
          value={fmtEGP(lang, deposit)} min={1000} max={100000} step={1000}
          val={deposit} set={setDeposit}
          ariaLabel={L(lang, "الإيداع الأول", "Initial deposit")} />
        <SliderRow label={L(lang, "الفائدة السنوية", "Annual interest rate")}
          value={fmtPct(lang, rate)} min={1} max={25} step={1}
          val={rate} set={setRate}
          ariaLabel={L(lang, "الفائدة السنوية", "Annual interest rate")} />
        <SliderRow label={L(lang, "عدد السنين", "Number of years")}
          value={`${fmtNum(lang, years)} ${L(lang, "سنة", "years")}`}
          min={1} max={30} step={1} val={years} set={setYears}
          ariaLabel={L(lang, "عدد السنين", "Number of years")} />
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 block w-full" role="img"
        aria-label={L(lang,
          `منحنى نمو الادخار: بعد ${fmtNum(lang, years)} سنة الفائدة المركبة توصل لـ${fmtEGP(lang, compound)} والبسيطة لـ${fmtEGP(lang, simple)}`,
          `Savings growth curve: after ${years} years compound interest reaches ${fmtEGP(lang, compound)} and simple interest ${fmtEGP(lang, simple)}`)}>
        <line x1={PL} y1={H - PB} x2={W - PR} y2={H - PB} stroke="var(--border)" strokeWidth={1.2} />
        <polyline points={line((yr) => deposit * (1 + (rate / 100) * yr))}
          fill="none" stroke="#b97e10" strokeWidth={2.4} strokeDasharray="6 4" strokeLinejoin="round" />
        <polyline points={line((yr) => deposit * Math.pow(1 + rate / 100, yr))}
          fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" />
        <circle cx={xOf(years)} cy={yOf(compound)} r={5} fill="var(--accent)" stroke="#fff" strokeWidth={1.6} />
        <circle cx={xOf(years)} cy={yOf(simple)} r={4.5} fill="#b97e10" stroke="#fff" strokeWidth={1.6} />
        <text x={PL + 2} y={H - 6} fontSize={10} fontWeight={700} fill="var(--dim)">
          {L(lang, "النهاردة", "Today")}
        </text>
        <text x={W - PR - 2} y={H - 6} fontSize={10} fontWeight={700} fill="var(--dim)" textAnchor="end">
          {L(lang, `بعد ${fmtNum(lang, years)} سنة`, `After ${years} years`)}
        </text>
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-dim">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-5 rounded" style={{ background: "var(--accent)" }} />
          {L(lang, "فائدة مركبة (فائدة على الفائدة)", "Compound (interest on interest)")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-5 rounded" style={{ background: "#b97e10" }} />
          {L(lang, "فائدة بسيطة (على الأصل بس)", "Simple (on the deposit only)")}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "بالفائدة المركبة", "With compound")} value={fmtEGP(lang, compound)} color="var(--accent)" />
        <StatCard label={L(lang, "بالفائدة البسيطة", "With simple")} value={fmtEGP(lang, simple)} />
        <StatCard label={L(lang, "فرق التركيب", "Compounding bonus")} value={fmtEGP(lang, compound - simple)} color="var(--gold)" />
      </div>
      <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-xs leading-relaxed text-accent">
        <strong>{L(lang, "قاعدة ٧٢: ", "The rule of 72: ")}</strong>
        {L(lang,
          `اقسم ٧٢ على نسبة الفائدة تعرف فلوسك هتتضاعف في كام سنة تقريبًا — عند ${fmtPct(lang, rate)} يعني حوالي ${arDigits((72 / rate).toFixed(1)).replace(".", "٫")} سنة (الحساب الدقيق: ${arDigits(doubleYears.toFixed(1)).replace(".", "٫")} سنة). البداية بدري أهم من المبلغ الكبير: الوقت هو صديق الفائدة المركبة.`,
          `Divide 72 by the interest rate to estimate how many years your money needs to double — at ${fmtPct(lang, rate)} that is about ${fmtNum(lang, 72 / rate)} years (the exact figure: ${doubleYears.toFixed(1)} years). Starting early beats a big deposit: time is compound interest's best friend.`)}
      </p>
      {doubled && (
        <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
          style={{ background: "var(--good-soft)", color: "var(--good)" }}>
          <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          {L(lang,
            `فلوسك اتضاعفت وزيادة: ${fmtEGP(lang, deposit)} بقوا ${fmtEGP(lang, compound)} من غير ما تضيف جنيه واحد — ده سحر التركيب والوقت.`,
            `Your money more than doubled: ${fmtEGP(lang, deposit)} became ${fmtEGP(lang, compound)} without adding a single pound — that is the magic of compounding and time.`)}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the loan lab (true amortising payment).
// ------------------------------------------------------------------
function loanPayment(principal: number, apr: number, months: number): number {
  const r = apr / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

function LoanStation({ lang, onSmart }: {
  lang: Lang; onSmart: () => void;
}) {
  const [amount, setAmount] = useState(50000);
  const [apr, setApr] = useState(20);
  const [months, setMonths] = useState(60);

  const pay = loanPayment(amount, apr, months);
  const totalPaid = pay * months;
  const totalInterest = totalPaid - amount;
  const halfMonths = Math.max(6, Math.round(months / 2));
  const halfInterest = loanPayment(amount, apr, halfMonths) * halfMonths - amount;
  const smart = amount >= 40000 && totalInterest <= 12000;

  useEffect(() => {
    if (smart) onSmart();
  }, [smart, onSmart]);

  return (
    <StationShell icon={<Landmark className="h-5 w-5" />}
      title={L(lang, "مختبر القرض — التكلفة الحقيقية", "Loan Lab — The True Cost")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "القرض مش هو الرقم اللي بتاخده، القرض هو الرقم اللي بترجّعه. كل شهر بتدفع قسطًا ثابتًا: جزء منه فائدة على الرصيد المتبقي وجزء بيقلل أصل الدين. كل ما المدة تطول القسط الشهري يقل — بس إجمالي الفائدة بيكبر جدًا. جرّب بنفسك.",
          "A loan is not the amount you receive — it is the amount you pay back. Every month you pay a fixed instalment: part is interest on the remaining balance and part reduces the principal. A longer term lowers the monthly payment, but the total interest grows a lot. Try it yourself.")}
      </p>
      <div className="mt-4 grid gap-4">
        <SliderRow label={L(lang, "مبلغ القرض", "Loan amount")}
          value={fmtEGP(lang, amount)} min={5000} max={200000} step={5000}
          val={amount} set={setAmount}
          ariaLabel={L(lang, "مبلغ القرض", "Loan amount")} />
        <SliderRow label={L(lang, "الفائدة السنوية", "Annual interest rate")}
          value={fmtPct(lang, apr)} min={5} max={40} step={1}
          val={apr} set={setApr}
          ariaLabel={L(lang, "فائدة القرض السنوية", "Loan annual rate")} />
        <SliderRow label={L(lang, "مدة السداد", "Repayment term")}
          value={`${fmtNum(lang, months)} ${L(lang, "شهر", "months")}`}
          min={6} max={84} step={6} val={months} set={setMonths}
          ariaLabel={L(lang, "مدة السداد بالأشهر", "Repayment term in months")} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "القسط الشهري", "Monthly payment")} value={fmtEGP(lang, pay)} color="var(--accent)" />
        <StatCard label={L(lang, "إجمالي اللي هترجّعه", "Total you repay")} value={fmtEGP(lang, totalPaid)} />
        <StatCard label={L(lang, "إجمالي الفائدة", "Total interest")} value={fmtEGP(lang, totalInterest)}
          color={totalInterest > amount * 0.4 ? "var(--bad)" : "var(--gold)"} />
      </div>
      <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-xs leading-relaxed text-accent">
        {months > 12
          ? L(lang,
              `لو قصّرت المدة للنص (${fmtNum(lang, halfMonths)} شهر) القسط هيعلى لـ${fmtEGP(lang, loanPayment(amount, apr, halfMonths))}، بس إجمالي الفائدة هينزل من ${fmtEGP(lang, totalInterest)} لـ${fmtEGP(lang, halfInterest)} — توفير ${fmtEGP(lang, totalInterest - halfInterest)}.`,
              `Halve the term (${halfMonths} months) and the payment rises to ${fmtEGP(lang, loanPayment(amount, apr, halfMonths))}, but total interest falls from ${fmtEGP(lang, totalInterest)} to ${fmtEGP(lang, halfInterest)} — a saving of ${fmtEGP(lang, totalInterest - halfInterest)}.`)
          : L(lang,
              "مدة قصيرة = فائدة أقل بكتير، بس قسط شهري أعلى. القاعدة: اقترض أقل ما يمكن، ولأقصر مدة تقدر على قسطها من غير ما تخنق ميزانيتك.",
              "A short term means far less interest but a higher monthly payment. The rule: borrow as little as possible, for the shortest term whose payment your budget can carry.")}
      </p>
      {smart && (
        <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
          style={{ background: "var(--good-soft)", color: "var(--good)" }}>
          <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          {L(lang,
            `قرض ذكي! اقترضت ${fmtEGP(lang, amount)} وإجمالي الفائدة ${fmtEGP(lang, totalInterest)} بس — لأنك قصّرت المدة.`,
            `A smart loan! You borrowed ${fmtEGP(lang, amount)} with only ${fmtEGP(lang, totalInterest)} of total interest — because you kept the term short.`)}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — the credit-card trap (minimum vs fixed payment).
// ------------------------------------------------------------------
interface CardPlan { months: number; interest: number }
function simulateCard(balance: number, apr: number, mode: "min" | "fixed", fixedPay: number): CardPlan {
  let b = balance;
  let interest = 0;
  let months = 0;
  const r = apr / 100 / 12;
  while (b > 0.01 && months < 600) {
    const i = b * r;
    interest += i;
    b += i;
    let pay = mode === "min" ? Math.max(100, b * 0.05) : fixedPay;
    pay = Math.min(pay, b);
    b -= pay;
    months += 1;
  }
  return { months, interest };
}

function CardStation({ lang, onEscaped }: {
  lang: Lang; onEscaped: () => void;
}) {
  const [balance, setBalance] = useState(10000);
  const [apr, setApr] = useState(36);
  const [fixedPay, setFixedPay] = useState(500);

  const minPlan = useMemo(() => simulateCard(balance, apr, "min", fixedPay), [balance, apr, fixedPay]);
  const fixedPlan = useMemo(() => simulateCard(balance, apr, "fixed", fixedPay), [balance, apr, fixedPay]);
  const escaped = balance >= 10000 && fixedPlan.months <= 14;
  const stuck = fixedPay <= (balance * apr) / 100 / 12;

  useEffect(() => {
    if (escaped && !stuck) onEscaped();
  }, [escaped, stuck, onEscaped]);

  return (
    <StationShell icon={<CreditCard className="h-5 w-5" />}
      title={L(lang, "فخ البطاقة الائتمانية — الحد الأدنى", "The Credit-Card Trap — The Minimum Payment")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "البطاقة الائتمانية بتديك فترة سماح: لو دفعت كل اللي صرفته قبل معاد الاستحقاق، الفائدة صفر. الخطر لما تدفع «الحد الأدنى» بس (حوالي ٥٪ من الرصيد): الباقي بيتراكم عليه فائدة شهرية عالية، وكل شهر الحد الأدنى بيصغر فالسداد بيطول سنين. شوف الفرق بنفسك.",
          "A credit card gives you a grace period: pay everything you spent by the due date and the interest is zero. The danger is paying only the “minimum” (about 5% of the balance): the rest piles up high monthly interest, and because the minimum shrinks every month, repayment stretches for years. See the difference yourself.")}
      </p>
      <div className="mt-4 grid gap-4">
        <SliderRow label={L(lang, "رصيد البطاقة المستحق", "Card balance owed")}
          value={fmtEGP(lang, balance)} min={2000} max={50000} step={1000}
          val={balance} set={setBalance}
          ariaLabel={L(lang, "رصيد البطاقة", "Card balance")} />
        <SliderRow label={L(lang, "الفائدة السنوية على البطاقة", "Card annual interest (APR)")}
          value={fmtPct(lang, apr)} min={12} max={48} step={2}
          val={apr} set={setApr}
          ariaLabel={L(lang, "فائدة البطاقة السنوية", "Card APR")} />
        <SliderRow label={L(lang, "دفعة ثابتة كل شهر (الخطة الذكية)", "Fixed monthly payment (the smart plan)")}
          value={fmtEGP(lang, fixedPay)} min={200} max={5000} step={100}
          val={fixedPay} set={setFixedPay}
          ariaLabel={L(lang, "الدفعة الثابتة الشهرية", "Fixed monthly payment")} />
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-badsoft p-3.5">
          <p className="flex items-center gap-1.5 font-display text-sm font-bold text-bad">
            <Receipt className="h-4 w-4" />
            {L(lang, "خطة الحد الأدنى بس", "Minimum-only plan")}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {L(lang,
              `هتخلص بعد ${fmtNum(lang, minPlan.months)} شهر (${fmtNum(lang, Math.floor(minPlan.months / 12))} سنة و${fmtNum(lang, minPlan.months % 12)} شهر) وهتدفع فائدة ${fmtEGP(lang, minPlan.interest)} فوق أصل الرصيد.`,
              `You finish after ${minPlan.months} months (${Math.floor(minPlan.months / 12)} years and ${minPlan.months % 12} months) and pay ${fmtEGP(lang, minPlan.interest)} of interest on top of the balance.`)}
          </p>
        </div>
        <div className="rounded-2xl border border-line p-3.5" style={{ background: "var(--good-soft)" }}>
          <p className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: "var(--good)" }}>
            <ShieldCheck className="h-4 w-4" />
            {L(lang, "خطة الدفعة الثابتة", "Fixed-payment plan")}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {stuck
              ? L(lang,
                  `الدفعة دي أقل من فائدة أول شهر (${fmtEGP(lang, (balance * apr) / 100 / 12)}) — الرصيد هيكبر مش هيقل! زوّد الدفعة.`,
                  `That payment is below the first month's interest (${fmtEGP(lang, (balance * apr) / 100 / 12)}) — the balance will grow, not shrink! Raise the payment.`)
              : L(lang,
                  `هتخلص بعد ${fmtNum(lang, fixedPlan.months)} شهر بس، وبفائدة ${fmtEGP(lang, fixedPlan.interest)} — توفير ${fmtEGP(lang, Math.max(0, minPlan.interest - fixedPlan.interest))} و${fmtNum(lang, Math.max(0, minPlan.months - fixedPlan.months))} شهر من عمرك.`,
                  `You finish in just ${fixedPlan.months} months, with ${fmtEGP(lang, fixedPlan.interest)} of interest — saving ${fmtEGP(lang, Math.max(0, minPlan.interest - fixedPlan.interest))} and ${Math.max(0, minPlan.months - fixedPlan.months)} months of your life.`)}
          </p>
        </div>
      </div>
      {escaped && !stuck && (
        <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
          style={{ background: "var(--good-soft)", color: "var(--good)" }}>
          <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          {L(lang,
            "هربت من الفخ! دفعة ثابتة محترمة بتقتل الدين بسرعة — والبطاقة ترجع أداة دفع مش مصدر ديون.",
            "You escaped the trap! A solid fixed payment kills the debt fast — and the card goes back to being a payment tool, not a debt machine.")}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "قاعدة ٥٠/٣٠/٢٠", en: "The 50/30/20 rule",
    bAr: "إطار بسيط لتوزيع أي دخل: حوالي ٥٠٪ للأساسيات (سكن وأكل ومواصلات وفواتير)، و٣٠٪ للكماليات (خروجات وتسوق)، و٢٠٪ على الأقل للادخار وسداد الديون. مش قانون صارم — لو الأساسيات أخدت أكتر في مدينة غالية، قلّل الكماليات قبل ما تمس الادخار.",
    bEn: "A simple frame for any income: about 50% for needs (housing, food, transport, bills), 30% for wants (outings and shopping), and at least 20% for savings and debt repayment. It is not a strict law — if needs take more in an expensive city, cut wants before touching savings.",
  },
  {
    ar: "ادفع لنفسك الأول", en: "Pay yourself first",
    bAr: "أكبر غلطة: تدّخر اللي يفضل آخر الشهر — ومش بيفضل حاجة. الصح: أول ما المرتب ينزل، حوّل نسبة الادخار لحساب منفصل قبل أي صرف، وعيش بالباقي. الادخار التلقائي بيخلي الانضباط عادة مش معركة إرادة كل يوم.",
    bEn: "The biggest mistake: saving whatever is left at the end of the month — nothing is ever left. The right way: the moment the salary lands, move the savings share to a separate account before any spending, and live on the rest. Automatic saving turns discipline into a habit, not a daily willpower battle.",
  },
  {
    ar: "الفائدة المركبة وقاعدة ٧٢", en: "Compound interest & the rule of 72",
    bAr: "الفائدة المركبة هي فائدة على الفائدة: كل سنة العائد بيتحسب على الأصل + عوائد السنين اللي فاتت، فالنمو بيتسارع مع الوقت. وقاعدة ٧٢ بتقدّر زمن المضاعفة: اقسم ٧٢ على نسبة العائد السنوي. عند ١٢٪ فلوسك تتضاعف في حوالي ٦ سنين. عشان كده البداية بدري بتغلب المبلغ الكبير المتأخر.",
    bEn: "Compound interest is interest on interest: each year the return is calculated on the deposit plus past years' returns, so growth accelerates with time. The rule of 72 estimates the doubling time: divide 72 by the annual return. At 12% your money doubles in about 6 years. That is why starting early beats a big late deposit.",
  },
  {
    ar: "صندوق الطوارئ", en: "The emergency fund",
    bAr: "قبل الاستثمار، ابنِ صندوق طوارئ: مصاريف ٣ لـ٦ شهور في حساب ادخار سهل الوصول. ده اللي بيحميك لما العربية تعطل أو الشغل يقف — من غيره أي مفاجأة بتتحول لقرض أو دين بطاقة بفائدة عالية. ابدأ بهدف صغير (مصاريف شهر) وكبّره تدريجيًا.",
    bEn: "Before investing, build an emergency fund: 3 to 6 months of expenses in an easy-access savings account. It protects you when the car breaks down or work stops — without it, every surprise becomes a loan or high-interest card debt. Start with a small goal (one month of expenses) and grow it gradually.",
  },
  {
    ar: "تكلفة القرض الحقيقية", en: "The true cost of a loan",
    bAr: "ما تبصش على القسط الشهري بس — بص على إجمالي اللي هترجّعه. قرض ٥٠ ألفًا بفائدة ٢٠٪ على ٥ سنين قسطه حوالي ١٬٣٢٥ جنيه بس إجمالي الفائدة حوالي ٢٩٬٥٠٠ جنيه؛ نفس القرض على سنتين قسطه ٢٬٥٤٥ جنيه والفائدة حوالي ١١ ألفًا بس. المدة الأطول أرخص شهريًا وأغلى إجمالًا دايمًا.",
    bEn: "Never look only at the monthly payment — look at the total you repay. A 50,000 EGP loan at 20% over 5 years costs about 1,325 EGP a month but roughly 29,500 EGP of total interest; the same loan over 2 years is 2,545 EGP a month with only about 11,000 EGP of interest. A longer term is always cheaper monthly and dearer overall.",
  },
  {
    ar: "البطاقة الائتمانية: أداة ولا فخ؟", en: "Credit card: tool or trap?",
    bAr: "البطاقة أداة دفع ممتازة لو دفعت الرصيد كله قبل معاد الاستحقاق — الفائدة صفر. وبتتحول لفخ لما تدفع الحد الأدنى بس: فائدة سنوية ممكن تعدّي ٣٠٪ بتتراكم على الباقي، والسداد بيطول سنين. القاعدة الذهبية: ما تصرفش بالبطاقة أكتر من اللي معاك فعلًا في حسابك.",
    bEn: "A credit card is an excellent payment tool if you pay the full balance by the due date — the interest is zero. It becomes a trap when you pay only the minimum: annual interest that can pass 30% piles onto the rest, and repayment stretches for years. The golden rule: never spend on the card more than what you actually have in your account.",
  },
];

// ------------------------------------------------------------------
// Final quiz — 8 questions, 2 real points per correct answer
// (kind "budget").
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "قاعدة ٥٠/٣٠/٢٠ بتقسم الدخل إزاي؟",
    qEn: "How does the 50/30/20 rule split income?",
    optsAr: ["٥٠٪ كماليات و٣٠٪ أساسيات و٢٠٪ ادخار", "٥٠٪ أساسيات و٣٠٪ كماليات و٢٠٪ ادخار", "٥٠٪ ادخار و٣٠٪ أساسيات و٢٠٪ كماليات", "٥٠٪ إيجار و٣٠٪ أكل و٢٠٪ مواصلات"],
    optsEn: ["50% wants, 30% needs, 20% savings", "50% needs, 30% wants, 20% savings", "50% savings, 30% needs, 20% wants", "50% rent, 30% food, 20% transport"],
    answer: 1,
    whyAr: "الأساسيات حوالي النص، والكماليات أقل من التلت، والادخار خمس الدخل على الأقل.",
    whyEn: "Needs about half, wants under a third, and savings at least a fifth of income.",
  },
  {
    qAr: "«ادفع لنفسك الأول» معناها إيه؟",
    qEn: "What does “pay yourself first” mean?",
    optsAr: ["اشتري لنفسك هدية أول الشهر", "حوّل الادخار أول ما المرتب ينزل قبل أي صرف", "ادّخر اللي يفضل آخر الشهر", "ادفع فواتيرك قبل مرتبك"],
    optsEn: ["Buy yourself a gift at the start of the month", "Move savings the moment the salary lands, before any spending", "Save whatever is left at the end of the month", "Pay your bills before your salary"],
    answer: 1,
    whyAr: "الادخار أول الشهر بيضمن إنه يحصل — اللي بيستنى آخر الشهر مش بيلاقي حاجة تفضل.",
    whyEn: "Saving at the start of the month guarantees it happens — waiting for month's end leaves nothing.",
  },
  {
    qAr: "حطيت ١٠٬٠٠٠ جنيه بفائدة مركبة ١٠٪ سنويًا. بعد ١٠ سنين تقريبًا معاك كام؟",
    qEn: "You deposit 10,000 EGP at 10% compound interest yearly. After 10 years you have about…",
    optsAr: ["١١٬٠٠٠ جنيه", "٢٠٬٠٠٠ جنيه", "٢٥٬٩٠٠ جنيه", "١٠٠٬٠٠٠ جنيه"],
    optsEn: ["11,000 EGP", "20,000 EGP", "25,900 EGP", "100,000 EGP"],
    answer: 2,
    whyAr: "١٠٬٠٠٠ × (١٫١٠) أس ١٠ = حوالي ٢٥٬٩٣٧ جنيه — أكتر من الضعف، لأن الفائدة نفسها بتولّد فائدة. بالفائدة البسيطة كانوا هيبقوا ٢٠٬٠٠٠ بس.",
    whyEn: "10,000 × (1.10)^10 ≈ 25,937 EGP — more than double, because the interest itself earns interest. With simple interest it would be only 20,000.",
  },
  {
    qAr: "بقاعدة ٧٢: عائد سنوي ١٢٪ بيضاعف فلوسك في حوالي كام سنة؟",
    qEn: "By the rule of 72: a 12% annual return doubles your money in about how many years?",
    optsAr: ["سنتين", "٦ سنين", "١٢ سنة", "٧٢ سنة"],
    optsEn: ["2 years", "6 years", "12 years", "72 years"],
    answer: 1,
    whyAr: "٧٢ ÷ ١٢ = ٦ سنين تقريبًا.",
    whyEn: "72 ÷ 12 = about 6 years.",
  },
  {
    qAr: "قرضين بنفس المبلغ والفائدة: واحد على سنتين وواحد على ٥ سنين. أنهي إجمالي فائدته أقل؟",
    qEn: "Two loans, same amount and rate: one over 2 years, one over 5. Which has less total interest?",
    optsAr: ["قرض الخمس سنين لأن قسطه أقل", "قرض السنتين لأن مدة تراكم الفائدة أقصر", "الاتنين زي بعض", "بيعتمد على اسم البنك"],
    optsEn: ["The 5-year loan, because its payment is lower", "The 2-year loan, because interest accumulates for less time", "They are equal", "It depends on the bank's name"],
    answer: 1,
    whyAr: "القسط الأقل شهريًا مش معناه أرخص — المدة الأطول بتدي الفائدة وقت أطول تتراكم، فالإجمالي أكبر.",
    whyEn: "A lower monthly payment does not mean cheaper — a longer term gives interest more time to accumulate, so the total is bigger.",
  },
  {
    qAr: "إيه أخطر حاجة في دفع «الحد الأدنى» بس لبطاقة ائتمانية؟",
    qEn: "What is the biggest danger of paying only the credit-card minimum?",
    optsAr: ["البطاقة بتتلغي فورًا", "الباقي بيتراكم عليه فائدة عالية والسداد بيطول سنين", "مفيش خطر خالص", "البنك بيخصم من مرتبك"],
    optsEn: ["The card is cancelled immediately", "The rest piles up high interest and repayment stretches for years", "There is no danger at all", "The bank deducts from your salary"],
    answer: 1,
    whyAr: "الحد الأدنى حوالي ٥٪ من الرصيد وبيصغر كل شهر — فالدين بيقعد سنين والفائدة ممكن تعدّي أصل الرصيد نفسه.",
    whyEn: "The minimum is about 5% of the balance and shrinks monthly — so the debt lasts years and interest can exceed the original balance.",
  },
  {
    qAr: "صندوق الطوارئ المفروض يغطي قد إيه؟",
    qEn: "How much should an emergency fund cover?",
    optsAr: ["مصاريف أسبوع", "مصاريف ٣ لـ٦ شهور", "مرتب سنة كاملة شرط أساسي", "مش مهم أصلًا"],
    optsEn: ["One week of expenses", "3 to 6 months of expenses", "A full year's salary, no less", "It does not matter at all"],
    answer: 1,
    whyAr: "من ٣ لـ٦ شهور مصاريف في حساب سهل الوصول — حماية من المفاجآت من غير ديون.",
    whyEn: "3 to 6 months of expenses in an easy-access account — protection from surprises without debt.",
  },
  {
    qAr: "مرتبك ١٠٬٠٠٠ جنيه وبتدّخر ٢٠٪ كل شهر. بعد سنة ادّخرت كام (من غير فائدة)؟",
    qEn: "Your salary is 10,000 EGP and you save 20% monthly. After a year you saved (without interest)…",
    optsAr: ["٢٬٠٠٠ جنيه", "١٢٬٠٠٠ جنيه", "٢٤٬٠٠٠ جنيه", "١٢٠٬٠٠٠ جنيه"],
    optsEn: ["2,000 EGP", "12,000 EGP", "24,000 EGP", "120,000 EGP"],
    answer: 2,
    whyAr: "٢٠٪ من ١٠٬٠٠٠ = ٢٬٠٠٠ كل شهر × ١٢ شهر = ٢٤٬٠٠٠ جنيه — ومع الفائدة المركبة هيبقوا أكتر.",
    whyEn: "20% of 10,000 = 2,000 a month × 12 months = 24,000 EGP — and compound interest makes it more.",
  },
];

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= QUIZ.length;
  const q = QUIZ[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? undefined,
        kind: "budget",
        correct: args.correct,
        total: QUIZ.length,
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
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= QUIZ.length) {
      onScore(score);
      if (token) {
        const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
        recordM.mutate({ correct: score, durationSec: dur });
      }
    }
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن الميزانية والفائدة المركبة والقروض والبطاقة — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on budgeting, compound interest, loans and the card — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Wallet className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.qAr, q.qEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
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
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
                {L(lang, q.whyAr, q.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= QUIZ.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "السؤال اللي بعده", "Next question")}
              </button>
            </div>
          )}
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, QUIZ.length)}`,
              `You scored ${score} of ${QUIZ.length}`)}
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
export function BudgetBankScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<BudgetStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: BudgetStore) => BudgetStore) => {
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
          <Wallet className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الميزانية والبنك", "Budget & Bank Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "أول مرتب في حياتك — افتراضي بالكامل، بس القرارات حقيقية: وزّعه على مصاريف الشهر وادخارك بقاعدة ٥٠/٣٠/٢٠، وشوف الفائدة المركبة بتكبّر مدخراتك، واحسب تكلفة القرض الحقيقية قبل ما توقّع، واهرب من فخ الحد الأدنى للبطاقة الائتمانية. خلّص التحديات الستة واكسب شارة «مدير الميزانية».",
              "Your first salary in life — fully virtual, but the decisions are real: split it across the month's expenses and your savings by the 50/30/20 rule, watch compound interest grow your savings, compute a loan's true cost before signing, and escape the credit card's minimum-payment trap. Finish all six challenges and earn the “Budget Manager” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Target className="h-4 w-4 shrink-0 text-accent" />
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
                "شارة «مدير الميزانية» — خلّصت التحديات الستة كلها!",
                "The “Budget Manager” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> {L(lang, "الميزانية الشهرية", "Monthly budget")}</span>
            <span className="flex items-center gap-1"><PiggyBank className="h-3.5 w-3.5" /> {L(lang, "الادخار والفائدة المركبة", "Savings & compound interest")}</span>
            <span className="flex items-center gap-1"><Landmark className="h-3.5 w-3.5" /> {L(lang, "القروض", "Loans")}</span>
            <span className="flex items-center gap-1"><CreditCard className="h-3.5 w-3.5" /> {L(lang, "البطاقة الائتمانية", "Credit card")}</span>
          </p>
        </section>

        <BudgetStation lang={lang}
          onBalanced={() => update((s) =>
            s.balancedDone ? s : { ...s, balancedDone: true })} />
        <SavingsStation lang={lang}
          onDoubled={() => update((s) =>
            s.compoundDone ? s : { ...s, compoundDone: true })} />
        <LoanStation lang={lang}
          onSmart={() => update((s) =>
            s.loanDone ? s : { ...s, loanDone: true })} />
        <CardStation lang={lang}
          onEscaped={() => update((s) =>
            s.cardDone ? s : { ...s, cardDone: true })} />

        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
          <div className="mt-3 grid gap-2.5">
            {LEARN_CARDS.map((c, i) => {
              const read = store.cardsRead.includes(i);
              const open = openCard === i;
              return (
                <div key={c.en} className="rounded-2xl border border-line bg-bg">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : i);
                      if (!read) update((s) =>
                        s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] });
                    }}
                    className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2.5 text-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: read ? "var(--good-soft)" : "var(--surface-2)",
                        color: read ? "var(--good)" : "var(--dim)",
                      }}>
                      {read ? <Check className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                    </span>
                    <span className="flex-1 font-display text-sm font-bold text-ink">
                      {L(lang, c.ar, c.en)}
                    </span>
                  </button>
                  {open && (
                    <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                      {L(lang, c.bAr, c.bEn)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StationShell>

        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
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
                    {done ? <Check className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {lang === "ar" ? arDigits(c.progress(store)) : c.progress(store)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "كل الفلوس هنا افتراضية تعليمية ومفيش بنك حقيقي ولا حسابات حقيقية. النسب والأرقام أمثلة للتعليم — الفائدة الحقيقية والرسوم بتختلف من بنك لبنك ومن وقت لوقت، فاقرأ شروط أي منتج بنكي كويس قبل ما توقّع.",
                "All money here is virtual and educational — no real bank and no real accounts. The rates and figures are teaching examples; real interest and fees differ between banks and over time, so read the terms of any banking product carefully before signing.")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
