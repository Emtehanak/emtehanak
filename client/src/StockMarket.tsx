// محاكاة سوق الأسهم — the stock-market simulation.
// (Life-skills queue #3 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// A virtual portfolio of 100,000 EGP and eight FICTIONAL companies
// across eight sectors, each with its own drift, volatility and
// dividend yield. Prices move live (auto-play ticks), day by day
// (with news events that genuinely move the named sector/company),
// and every 30 simulated days dividend-paying companies pay out.
// Buying and selling charge a real brokerage fee (0.25%, minimum
// 5 EGP) so over-trading visibly eats returns; average cost and
// profit/loss are tracked per holding. A diversification meter
// scores sectors held and concentration, and a risk lab crashes a
// single stock against a diversified basket so the lesson is felt,
// not just read. Six learn cards, six challenges and an 8-question
// final quiz paying real account points through
// recordChallengeResult (kind "stockmarket", 2 points per correct
// answer). Portfolio and progress persist on the device; finishing
// all six challenges earns the «مستثمر ذكي» (Smart Investor) badge.
// All companies and prices are invented teaching examples — this is
// not investment advice and no real money is involved.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Briefcase, Building2, Check, ChevronLeft,
ChevronRight, Coins, Cpu, FastForward, GraduationCap, Moon,
Newspaper, Pause, Percent, PieChart, Pill, Play, RotateCcw,
ShieldCheck, ShoppingBag, Sprout, Sun, Target, TrendingDown,
TrendingUp, Trophy, Truck, UtensilsCrossed, Wallet, X, Zap,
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
/** Price with 2 decimals, e.g. ١٢٣٫٤٥ ج / 123.45 EGP. */
const fmtPrice = (lang: Lang, n: number) => {
  const s = n.toFixed(2);
  return lang === "ar" ? `${arDigits(s).replace(".", "٫")} ج` : `${s} EGP`;
};
const fmtPct = (lang: Lang, pct: number, signed = false) => {
  const s = `${signed && pct > 0 ? "+" : ""}${pct.toFixed(1)}`;
  return lang === "ar" ? `${arDigits(s).replace(".", "٫")}٪` : `${s}%`;
};

// ------------------------------------------------------------------
// The fictional market.
// ------------------------------------------------------------------
interface Company {
  id: string; ar: string; en: string;
  sectorAr: string; sectorEn: string;
  color: string; icon: React.ReactNode;
  start: number;      // seed price the history is built from
  drift: number;      // expected daily drift (fraction)
  vol: number;        // daily volatility (fraction, ±)
  divYield: number;   // annual dividend yield (fraction)
  descAr: string; descEn: string;
}
const COMPANIES: Company[] = [
  {
    id: "tech", ar: "نيل تك", en: "NileTech",
    sectorAr: "تقنية", sectorEn: "Technology",
    color: "#2471a3", icon: <Cpu className="h-4 w-4" />,
    start: 180, drift: 0.0022, vol: 0.028, divYield: 0,
    descAr: "شركة برمجيات بتنمو بسرعة، بس سعرها بيتلخبط جامد ومش بتوزع أرباح — كل ربحها بيرجع يكبّر الشركة.",
    descEn: "A fast-growing software company: its price swings hard and it pays no dividend — all profit goes back into growth.",
  },
  {
    id: "food", ar: "أغذية الدلتا", en: "Delta Foods",
    sectorAr: "أغذية", sectorEn: "Food",
    color: "#178a50", icon: <UtensilsCrossed className="h-4 w-4" />,
    start: 65, drift: 0.0009, vol: 0.012, divYield: 0.04,
    descAr: "أكل الناس ما بيقفش، فالسهم هادي ومستقر وبيوزع أرباح محترمة كل ربع سنة.",
    descEn: "People never stop eating, so this share is calm and steady and pays a solid dividend every quarter.",
  },
  {
    id: "energy", ar: "طاقة الشمس", en: "Solar Energy Co.",
    sectorAr: "طاقة", sectorEn: "Energy",
    color: "#c97b12", icon: <Zap className="h-4 w-4" />,
    start: 120, drift: 0.0016, vol: 0.02, divYield: 0.02,
    descAr: "محطات شمسية بتكبر مع طلب الكهرباء، وتوزيعاتها صغيرة لأنها لسه بتبني.",
    descEn: "Solar plants growing with electricity demand; small dividends because it is still building.",
  },
  {
    id: "pharma", ar: "شفاء للأدوية", en: "Shifa Pharma",
    sectorAr: "أدوية", sectorEn: "Pharma",
    color: "#7c4dbd", icon: <Pill className="h-4 w-4" />,
    start: 210, drift: 0.0012, vol: 0.015, divYield: 0.03,
    descAr: "أدوية أساسية طلبها ثابت في الحلوة والمرة، فالسهم دفاعي ومش بيخاف من الأزمات قوي.",
    descEn: "Essential medicines with steady demand in good times and bad — a defensive share that fears crises less.",
  },
  {
    id: "transport", ar: "نقل النيل", en: "Nile Transport",
    sectorAr: "نقل", sectorEn: "Transport",
    color: "#5b7fa6", icon: <Truck className="h-4 w-4" />,
    start: 48, drift: 0.0007, vol: 0.018, divYield: 0.035,
    descAr: "شاحنات وموانئ: شغلها مربوط بحركة التجارة وأسعار الوقود، فبتتأثر بسرعة بالأخبار.",
    descEn: "Trucks and ports: its business rides on trade and fuel prices, so news moves it quickly.",
  },
  {
    id: "retail", ar: "أسواق المدينة", en: "City Markets",
    sectorAr: "تجارة", sectorEn: "Retail",
    color: "#b97e10", icon: <ShoppingBag className="h-4 w-4" />,
    start: 92, drift: 0.0011, vol: 0.017, divYield: 0.025,
    descAr: "سلسلة محلات: مبيعاتها بتزيد في المواسم والأعياد وتهدى في الشهور العادية.",
    descEn: "A retail chain: sales jump in seasons and holidays and calm down in ordinary months.",
  },
  {
    id: "agri", ar: "خير الأرض", en: "Land's Bounty",
    sectorAr: "زراعة", sectorEn: "Agriculture",
    color: "#4c9141", icon: <Sprout className="h-4 w-4" />,
    start: 38, drift: 0.0008, vol: 0.021, divYield: 0.045,
    descAr: "محاصيل وأسمدة: أرباحها موسمية ومتأثرة بالمطر وأسعار القمح، بس توزيعاتها سخية.",
    descEn: "Crops and fertiliser: seasonal profits swayed by rain and wheat prices, but generous dividends.",
  },
  {
    id: "bank", ar: "بنك الوادي", en: "Valley Bank",
    sectorAr: "بنوك", sectorEn: "Banking",
    color: "#0e6b5c", icon: <Building2 className="h-4 w-4" />,
    start: 155, drift: 0.001, vol: 0.013, divYield: 0.05,
    descAr: "بنك كبير ومستقر: نمو هادي وأعلى توزيعات أرباح في السوق — سهم الدخل الكلاسيكي.",
    descEn: "A big steady bank: calm growth and the market's highest dividend — the classic income share.",
  },
];
const byId = (id: string) => COMPANIES.find((c) => c.id === id) ?? COMPANIES[0]!;

const START_CASH = 100_000;
const FEE_RATE = 0.0025; // 0.25%
const FEE_MIN = 5;
const feeFor = (amount: number) => Math.max(FEE_MIN, amount * FEE_RATE);

/** Deterministic RNG so every student's market starts identically. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

interface Holding { shares: number; avgCost: number }
interface SimState {
  day: number;
  cash: number;
  prices: Record<string, number>;
  history: Record<string, number[]>;
  holdings: Record<string, Holding>;
  trades: number;
  dividendsTotal: number;
  feesTotal: number;
  portfolioHistory: number[];
  newsAr: string; newsEn: string;
}
function freshSim(): SimState {
  const prices: Record<string, number> = {};
  const history: Record<string, number[]> = {};
  COMPANIES.forEach((c, i) => {
    const rnd = mulberry32(1234 + i * 777);
    let p = c.start * 0.94;
    const h: number[] = [];
    for (let d = 0; d < 30; d++) {
      p = Math.max(1, p * (1 + c.drift + (rnd() - 0.5) * 2 * c.vol));
      h.push(Math.round(p * 100) / 100);
    }
    history[c.id] = h;
    prices[c.id] = h[h.length - 1] ?? c.start;
  });
  return {
    day: 1, cash: START_CASH, prices, history, holdings: {},
    trades: 0, dividendsTotal: 0, feesTotal: 0,
    portfolioHistory: [START_CASH],
    newsAr: "السوق فتح أبوابه! معاك ١٠٠٬٠٠٠ جنيه افتراضية — اشتري أسهمك الأولى وخلّي الأيام تعدي.",
    newsEn: "The market is open! You have 100,000 virtual EGP — buy your first shares and let the days pass.",
  };
}

const SIM_KEY = "emtehanak-stockmarket-sim-v1";
function loadSim(): SimState {
  try {
    const raw = localStorage.getItem(SIM_KEY);
    if (!raw) return freshSim();
    const p = JSON.parse(raw) as Partial<SimState>;
    const base = freshSim();
    if (typeof p.day !== "number" || typeof p.cash !== "number" ||
        !p.prices || !p.history || !p.holdings) return base;
    return {
      day: p.day, cash: p.cash,
      prices: { ...base.prices, ...p.prices },
      history: { ...base.history, ...p.history },
      holdings: p.holdings,
      trades: p.trades ?? 0,
      dividendsTotal: p.dividendsTotal ?? 0,
      feesTotal: p.feesTotal ?? 0,
      portfolioHistory: Array.isArray(p.portfolioHistory) && p.portfolioHistory.length
        ? p.portfolioHistory : [START_CASH],
      newsAr: p.newsAr ?? base.newsAr, newsEn: p.newsEn ?? base.newsEn,
    };
  } catch {
    return freshSim();
  }
}

// News events: each genuinely moves its target on the day it lands.
interface NewsEvent {
  ar: string; en: string;
  target: string; // company id, or "all"
  effect: number; // fraction
}
const NEWS: NewsEvent[] = [
  { ar: "نيل تك أعلنت تطبيقًا جديدًا نجح نجاحًا كبيرًا — سهم التقنية بيطير!", en: "NileTech launched a hit new app — the tech share is flying!", target: "tech", effect: 0.07 },
  { ar: "عطل كبير في خوادم نيل تك أغضب العملاء — سهم التقنية بينزل.", en: "A big NileTech server outage angered customers — the tech share drops.", target: "tech", effect: -0.06 },
  { ar: "موسم حصاد ممتاز رفع أرباح خير الأرض — سهم الزراعة بيطلع.", en: "An excellent harvest lifted Land's Bounty profits — the agriculture share rises.", target: "agri", effect: 0.055 },
  { ar: "جفاف ضرب المحاصيل — سهم الزراعة بيتراجع.", en: "Drought hit the crops — the agriculture share falls back.", target: "agri", effect: -0.05 },
  { ar: "بنك الوادي أعلن أرباحًا قياسية وتوزيعات سخية — سهم البنوك بيصعد.", en: "Valley Bank announced record profits and generous dividends — the bank share climbs.", target: "bank", effect: 0.04 },
  { ar: "أسعار الوقود ارتفعت فجأة — سهم النقل بيتألم.", en: "Fuel prices jumped suddenly — the transport share suffers.", target: "transport", effect: -0.045 },
  { ar: "افتتاح ميناء جديد نشّط حركة التجارة — سهم النقل بيتحسن.", en: "A new port opening boosted trade — the transport share improves.", target: "transport", effect: 0.05 },
  { ar: "دواء جديد من شفاء نجح في التجارب — سهم الأدوية بيقفز.", en: "A new Shifa medicine passed its trials — the pharma share jumps.", target: "pharma", effect: 0.06 },
  { ar: "موجة حر رفعت طلب الكهرباء — سهم الطاقة بيستفيد.", en: "A heat wave raised electricity demand — the energy share benefits.", target: "energy", effect: 0.04 },
  { ar: "موسم الأعياد أشعل مبيعات أسواق المدينة — سهم التجارة بيطلع.", en: "The holiday season fired up City Markets sales — the retail share rises.", target: "retail", effect: 0.045 },
  { ar: "ارتفاع أسعار القمح ضغط على أغذية الدلتا — سهم الأغذية بينزل شوية.", en: "Rising wheat prices squeezed Delta Foods — the food share dips.", target: "food", effect: -0.03 },
  { ar: "أخبار اقتصادية حلوة رفعت السوق كله النهاردة!", en: "Good economic news lifted the whole market today!", target: "all", effect: 0.02 },
  { ar: "قلق عالمي هزّ الأسواق — السوق كله نازل النهاردة، والهادي هو اللي بيكسب.", en: "Global worries shook the markets — everything is down today; the calm investor wins.", target: "all", effect: -0.025 },
];

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface StockStore {
  traded: boolean;
  diversified: boolean;
  dividend: boolean;
  grown: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-stockmarket-v1";
const EMPTY_STORE: StockStore = {
  traded: false, diversified: false, dividend: false,
  grown: false, cardsRead: [], quizBest: 0,
};
function loadStore(): StockStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<StockStore>;
    return {
      traded: p.traded === true,
      diversified: p.diversified === true,
      dividend: p.dividend === true,
      grown: p.grown === true,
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
function saveStore(s: StockStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: StockStore) => boolean;
  progress: (s: StockStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "trade",
    ar: "اشتري أول سهم في حياتك من أي شركة",
    en: "Buy your first-ever share in any company",
    done: (s) => s.traded,
    progress: (s) => (s.traded ? "1/1" : "0/1"),
  },
  {
    id: "diversify",
    ar: "نوّع محفظتك: أسهم من ٤ قطاعات مختلفة على الأقل، وأكبر سهم ما يزيدش عن نص فلوسك المستثمرة، ومستثمر نص المحفظة على الأقل",
    en: "Diversify: shares from at least 4 different sectors, your biggest holding no more than half your invested money, and at least half the portfolio invested",
    done: (s) => s.diversified,
    progress: (s) => (s.diversified ? "1/1" : "0/1"),
  },
  {
    id: "dividend",
    ar: "اقبض توزيعات أرباح: خليك مالك سهم بيوزع لحد يوم التوزيع (كل ٣٠ يوم)",
    en: "Collect a dividend: hold a dividend-paying share until payout day (every 30 days)",
    done: (s) => s.dividend,
    progress: (s) => (s.dividend ? "1/1" : "0/1"),
  },
  {
    id: "grown",
    ar: "كبّر محفظتك: وصّل قيمتها الإجمالية لـ١٠٣٬٠٠٠ جنيه أو أكثر",
    en: "Grow your portfolio: reach a total value of 103,000 EGP or more",
    done: (s) => s.grown,
    progress: (s) => (s.grown ? "1/1" : "0/1"),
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

/** SVG line chart with a soft area fill; dir=ltr so time flows right. */
function LineChart({ data, color, lang, label }: {
  data: number[]; color: string; lang: Lang; label: string;
}) {
  const W = 320, H = 110, PAD = 6;
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = PAD + (i / Math.max(1, data.length - 1)) * (W - PAD * 2);
    const y = H - PAD - ((v - min) / span) * (H - PAD * 2);
    return [x, y] as const;
  });
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1] ?? [W - PAD, H / 2];
  return (
    <div dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        <polygon
          points={`${PAD},${H - PAD} ${line} ${W - PAD},${H - PAD}`}
          fill={color} fillOpacity={0.14} />
        <polyline points={line} fill="none" stroke={color} strokeWidth={2.4}
          strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r={3.6} fill={color} />
      </svg>
      <div className="flex justify-between text-[11px] font-bold text-dim">
        <span>{L(lang, "الأدنى", "Low")} {fmtPrice(lang, min)}</span>
        <span>{L(lang, "الأعلى", "High")} {fmtPrice(lang, max)}</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Market logic: one simulated day, intraday ticks, dividends.
// ------------------------------------------------------------------
function portfolioValue(sim: SimState): number {
  return sim.cash + Object.entries(sim.holdings).reduce(
    (s, [id, h]) => s + h.shares * (sim.prices[id] ?? 0), 0);
}

/** Advance one day: drift + volatility + a possible news shock,
 *  then quarterly dividends on every 30th day. Returns the news. */
function advanceOneDay(sim: SimState): SimState {
  const day = sim.day + 1;
  const event = Math.random() < 0.45
    ? NEWS[Math.floor(Math.random() * NEWS.length)]
    : undefined;
  const prices: Record<string, number> = {};
  const history: Record<string, number[]> = {};
  for (const c of COMPANIES) {
    const cur = sim.prices[c.id] ?? c.start;
    let change = c.drift + (Math.random() - 0.5) * 2 * c.vol;
    if (event && (event.target === "all" || event.target === c.id)) {
      change += event.effect;
    }
    const next = Math.max(1, Math.round(cur * (1 + change) * 100) / 100);
    prices[c.id] = next;
    history[c.id] = [...(sim.history[c.id] ?? []), next].slice(-60);
  }
  let cash = sim.cash;
  let dividendsTotal = sim.dividendsTotal;
  let newsAr = event?.ar ?? "يوم هادي في السوق — الأسعار بتتحرك على مهلها من غير أخبار كبيرة.";
  let newsEn = event?.en ?? "A quiet day on the market — prices drift gently with no big news.";
  if (day % 30 === 0) {
    let paid = 0;
    for (const [id, h] of Object.entries(sim.holdings)) {
      const c = byId(id);
      if (c.divYield > 0 && h.shares > 0) {
        paid += h.shares * (prices[id] ?? 0) * (c.divYield / 4);
      }
    }
    if (paid > 0) {
      cash += paid;
      dividendsTotal += paid;
      newsAr = `يوم توزيعات الأرباح! دخل محفظتك ${Math.round(paid).toLocaleString("en-US")} جنيه توزيعات من أسهمك.`;
      newsEn = `Dividend day! ${Math.round(paid).toLocaleString("en-US")} EGP of dividends landed in your portfolio.`;
    } else {
      newsAr = "النهاردة يوم توزيعات الأرباح، بس مفيش عندك أسهم بتوزع — الشركات اللي بتوزع بتدفع كل ٣٠ يوم.";
      newsEn = "Today is dividend day, but you hold no dividend-paying shares — paying companies distribute every 30 days.";
    }
  }
  const next: SimState = {
    ...sim, day, cash, prices, history, dividendsTotal, newsAr, newsEn,
  };
  next.portfolioHistory = [...sim.portfolioHistory, portfolioValue(next)].slice(-90);
  return next;
}

/** Small intraday tick while auto-play runs (no day change). */
function tickPrices(sim: SimState): SimState {
  const prices: Record<string, number> = {};
  const history: Record<string, number[]> = {};
  for (const c of COMPANIES) {
    const cur = sim.prices[c.id] ?? c.start;
    const change = c.drift / 4 + (Math.random() - 0.5) * c.vol * 0.7;
    const next = Math.max(1, Math.round(cur * (1 + change) * 100) / 100);
    prices[c.id] = next;
    const h = [...(sim.history[c.id] ?? [])];
    h[h.length - 1] = next;
    history[c.id] = h;
  }
  return { ...sim, prices, history };
}

// ------------------------------------------------------------------
// The trading floor: portfolio summary, company list, selected
// company chart + buy/sell, day controls and the news banner.
// ------------------------------------------------------------------
function TradingFloor({ lang, sim, setSim, onTraded }: {
  lang: Lang;
  sim: SimState;
  setSim: (fn: (s: SimState) => SimState) => void;
  onTraded: () => void;
}) {
  const [selId, setSelId] = useState("tech");
  const [qty, setQty] = useState(10);
  const [playing, setPlaying] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; ar: string; en: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setSim((s) => tickPrices(s)), 2000);
    return () => window.clearInterval(id);
  }, [playing, setSim]);

  const value = portfolioValue(sim);
  const profit = value - START_CASH;
  const invested = value - sim.cash;
  const sel = byId(selId);
  const selPrice = sim.prices[selId] ?? sel.start;
  const selHist = sim.history[selId] ?? [selPrice];
  const selPrev = selHist[selHist.length - 2] ?? selPrice;
  const selChange = selPrev > 0 ? ((selPrice - selPrev) / selPrev) * 100 : 0;
  const held = sim.holdings[selId];
  const heldShares = held?.shares ?? 0;
  const heldPL = held ? heldShares * (selPrice - held.avgCost) : 0;

  const maxBuy = Math.max(0, Math.floor((sim.cash - FEE_MIN) / (selPrice * (1 + FEE_RATE))));
  const buyCost = qty * selPrice;
  const buyFee = feeFor(buyCost);
  const sellValue = Math.min(qty, heldShares) * selPrice;
  const sellFee = feeFor(sellValue);

  const buy = () => {
    if (qty <= 0 || buyCost + buyFee > sim.cash) {
      setMsg({
        ok: false,
        ar: `الكاش مش مكفّي: محتاج ${fmtEGP(lang, buyCost + buyFee)} (شامل رسوم ${fmtEGP(lang, buyFee)}) ومعاك ${fmtEGP(lang, sim.cash)} بس. قلّل الكمية.`,
        en: `Not enough cash: you need ${fmtEGP(lang, buyCost + buyFee)} (including a ${fmtEGP(lang, buyFee)} fee) and have ${fmtEGP(lang, sim.cash)}. Reduce the quantity.`,
      });
      return;
    }
    setSim((s) => {
      const h = s.holdings[selId];
      const shares = (h?.shares ?? 0) + qty;
      const avgCost = h
        ? (h.shares * h.avgCost + buyCost) / shares
        : selPrice;
      return {
        ...s,
        cash: s.cash - buyCost - buyFee,
        holdings: { ...s.holdings, [selId]: { shares, avgCost } },
        trades: s.trades + 1,
        feesTotal: s.feesTotal + buyFee,
      };
    });
    onTraded();
    setMsg({
      ok: true,
      ar: `اشتريت ${fmtNum(lang, qty)} سهم من ${sel.ar} بـ${fmtEGP(lang, buyCost)} + رسوم ${fmtEGP(lang, buyFee)}. بقيت شريك في الشركة!`,
      en: `You bought ${qty} shares of ${sel.en} for ${fmtEGP(lang, buyCost)} + a ${fmtEGP(lang, buyFee)} fee. You are now a part-owner!`,
    });
  };

  const sell = () => {
    const n = Math.min(qty, heldShares);
    if (n <= 0) {
      setMsg({
        ok: false,
        ar: `معندكش أسهم من ${sel.ar} عشان تبيعها — اشتري الأول.`,
        en: `You hold no ${sel.en} shares to sell — buy some first.`,
      });
      return;
    }
    const proceeds = n * selPrice;
    const fee = feeFor(proceeds);
    setSim((s) => {
      const h = s.holdings[selId];
      if (!h) return s;
      const shares = h.shares - n;
      const holdings = { ...s.holdings };
      if (shares <= 0) delete holdings[selId];
      else holdings[selId] = { shares, avgCost: h.avgCost };
      return {
        ...s,
        cash: s.cash + proceeds - fee,
        holdings,
        trades: s.trades + 1,
        feesTotal: s.feesTotal + fee,
      };
    });
    const gain = n * (selPrice - (held?.avgCost ?? selPrice)) - fee;
    setMsg({
      ok: gain >= 0,
      ar: `بعت ${fmtNum(lang, n)} سهم من ${sel.ar} بـ${fmtEGP(lang, proceeds)} ورسوم ${fmtEGP(lang, fee)} — ${gain >= 0 ? "مكسب" : "خسارة"} الصفقة ${fmtEGP(lang, Math.abs(gain))}.`,
      en: `You sold ${n} shares of ${sel.en} for ${fmtEGP(lang, proceeds)} with a ${fmtEGP(lang, fee)} fee — trade ${gain >= 0 ? "profit" : "loss"} ${fmtEGP(lang, Math.abs(gain))}.`,
    });
  };

  const volLabel = (c: Company) =>
    c.vol >= 0.024 ? L(lang, "عالية", "High")
      : c.vol >= 0.016 ? L(lang, "متوسطة", "Medium")
        : L(lang, "هادية", "Calm");

  return (
    <StationShell icon={<TrendingUp className="h-5 w-5" />}
      title={L(lang, "قاعة التداول — محفظتك الافتراضية", "Trading Floor — Your Virtual Portfolio")}>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "قيمة المحفظة", "Portfolio value")} value={fmtEGP(lang, value)}
          color={profit > 0 ? "var(--good)" : profit < 0 ? "var(--bad)" : undefined} />
        <StatCard label={L(lang, "الكاش المتاح", "Cash available")} value={fmtEGP(lang, sim.cash)} />
        <StatCard label={L(lang, "المستثمر في أسهم", "Invested in shares")} value={fmtEGP(lang, invested)} />
        <StatCard label={L(lang, "الربح / الخسارة", "Profit / loss")}
          value={`${profit >= 0 ? "+" : "−"}${fmtEGP(lang, Math.abs(profit))} (${fmtPct(lang, (profit / START_CASH) * 100, true)})`}
          color={profit > 0 ? "var(--good)" : profit < 0 ? "var(--bad)" : undefined} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "اليوم", "Day")} value={fmtNum(lang, sim.day)} />
        <StatCard label={L(lang, "توزيعات قبضتها", "Dividends collected")} value={fmtEGP(lang, sim.dividendsTotal)} />
        <StatCard label={L(lang, "رسوم دفعتها", "Fees paid")} value={fmtEGP(lang, sim.feesTotal)}
          color={sim.feesTotal > 0 ? "var(--gold)" : undefined} />
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
        <Newspaper className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{L(lang, sim.newsAr, sim.newsEn)}</span>
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" onClick={() => setSim((s) => advanceOneDay(s))}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-accent px-2 font-display text-sm font-bold text-white">
          <Play className="h-4 w-4" /> {L(lang, "يوم جديد", "Next day")}
        </button>
        <button type="button"
          onClick={() => setSim((s) => {
            let cur = s;
            for (let i = 0; i < 10; i++) cur = advanceOneDay(cur);
            return cur;
          })}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-bg px-2 font-display text-sm font-bold text-ink">
          <FastForward className="h-4 w-4" /> {L(lang, "+١٠ أيام", "+10 days")}
        </button>
        <button type="button" aria-pressed={playing} onClick={() => setPlaying(!playing)}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{
            borderColor: playing ? "var(--accent)" : "var(--border)",
            background: playing ? "var(--accent-soft)" : "var(--bg)",
          }}>
          {playing ? <Pause className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
          {playing ? L(lang, "إيقاف الحركة", "Pause ticks") : L(lang, "حركة حية", "Live ticks")}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2" role="group"
        aria-label={L(lang, "اختيار الشركة", "Choose a company")}>
        {COMPANIES.map((c) => {
          const price = sim.prices[c.id] ?? c.start;
          const h = sim.history[c.id] ?? [price];
          const prev = h[h.length - 2] ?? price;
          const chg = prev > 0 ? ((price - prev) / prev) * 100 : 0;
          const owned = sim.holdings[c.id]?.shares ?? 0;
          const active = c.id === selId;
          return (
            <button key={c.id} type="button" aria-pressed={active}
              onClick={() => { setSelId(c.id); setMsg(null); }}
              className="rounded-2xl border-2 p-2.5 text-start"
              style={{
                borderColor: active ? c.color : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <span className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                <span style={{ color: c.color }}>{c.icon}</span>
                <span className="truncate">{L(lang, c.ar, c.en)}</span>
              </span>
              <span className="mt-0.5 block text-[11px] font-bold text-dim">
                {L(lang, c.sectorAr, c.sectorEn)}
                {owned > 0 && ` · ${L(lang, `معاك ${fmtNum(lang, owned)} سهم`, `you hold ${owned}`)}`}
              </span>
              <span className="mt-1 flex items-center justify-between gap-1">
                <span className="font-display text-sm font-black text-ink">{fmtPrice(lang, price)}</span>
                <span className="flex items-center gap-0.5 text-xs font-black"
                  style={{ color: chg >= 0 ? "var(--good)" : "var(--bad)" }}>
                  {chg >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {fmtPct(lang, chg, true)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
            <span style={{ color: sel.color }}>{sel.icon}</span>
            {L(lang, sel.ar, sel.en)}
          </span>
          <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-dim">
            {L(lang, sel.sectorAr, sel.sectorEn)}
          </span>
          <span className="ms-auto font-display text-lg font-black text-ink">{fmtPrice(lang, selPrice)}</span>
          <span className="text-sm font-black" style={{ color: selChange >= 0 ? "var(--good)" : "var(--bad)" }}>
            {fmtPct(lang, selChange, true)}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, sel.descAr, sel.descEn)}</p>
        <div className="mt-2">
          <LineChart data={selHist} color={sel.color} lang={lang}
            label={L(lang, `رسم سعر ${sel.ar}`, `${sel.en} price chart`)} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "تذبذب السعر", "Volatility")} value={volLabel(sel)} />
          <StatCard label={L(lang, "توزيعات سنوية", "Dividend yield")}
            value={sel.divYield > 0 ? fmtPct(lang, sel.divYield * 100) : L(lang, "لا توزع", "None")} />
          <StatCard label={L(lang, "أسهمك فيها", "Your shares")} value={fmtNum(lang, heldShares)} />
        </div>
        {held && heldShares > 0 && (
          <p className="mt-2 text-sm font-bold text-ink">
            {L(lang,
              `متوسط سعر شرائك ${fmtPrice(lang, held.avgCost)} — ${heldPL >= 0 ? "كسبان" : "خسران"} فيها دلوقتي ${fmtEGP(lang, Math.abs(heldPL))} (قبل رسوم البيع).`,
              `Your average buy price is ${fmtPrice(lang, held.avgCost)} — you are ${heldPL >= 0 ? "up" : "down"} ${fmtEGP(lang, Math.abs(heldPL))} on it now (before selling fees).`)}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group"
          aria-label={L(lang, "كمية الأسهم", "Share quantity")}>
          <span className="text-sm font-bold text-ink">{L(lang, "الكمية:", "Quantity:")}</span>
          {[1, 5, 10, 25, 50, 100].map((n) => (
            <button key={n} type="button" aria-pressed={qty === n} onClick={() => setQty(n)}
              className="min-h-10 rounded-full border-2 px-3 text-sm font-bold"
              style={{
                borderColor: qty === n ? "var(--accent)" : "var(--border)",
                background: qty === n ? "var(--accent-soft)" : "var(--surface)",
                color: "var(--text)",
              }}>
              {fmtNum(lang, n)}
            </button>
          ))}
          <button type="button" onClick={() => setQty(Math.max(1, maxBuy))}
            className="min-h-10 rounded-full border-2 px-3 text-sm font-bold"
            style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--text)" }}>
            {L(lang, `أقصى شراء (${fmtNum(lang, maxBuy)})`, `Max buy (${maxBuy})`)}
          </button>
        </div>
        <p className="mt-2 text-xs font-bold leading-relaxed text-dim">
          {L(lang,
            `شراء ${fmtNum(lang, qty)} سهم = ${fmtEGP(lang, buyCost)} + رسوم سمسرة ${fmtEGP(lang, buyFee)} (٠٫٢٥٪ بحد أدنى ٥ ج).`,
            `Buying ${qty} shares = ${fmtEGP(lang, buyCost)} + a ${fmtEGP(lang, buyFee)} brokerage fee (0.25%, minimum 5 EGP).`)}
          {heldShares > 0 && L(lang,
            ` بيع ${fmtNum(lang, Math.min(qty, heldShares))} سهم = ${fmtEGP(lang, sellValue)} − رسوم ${fmtEGP(lang, sellFee)}.`,
            ` Selling ${Math.min(qty, heldShares)} shares = ${fmtEGP(lang, sellValue)} − a ${fmtEGP(lang, sellFee)} fee.`)}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button type="button" onClick={buy}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
            style={{ background: "var(--good)" }}>
            <TrendingUp className="h-5 w-5" /> {L(lang, "اشتري", "Buy")}
          </button>
          <button type="button" onClick={sell}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
            style={{ background: "var(--bad)" }}>
            <TrendingDown className="h-5 w-5" /> {L(lang, "بيع", "Sell")}
          </button>
        </div>
        {msg && (
          <p className="pop-in mt-2.5 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
            style={{
              background: msg.ok ? "var(--good-soft)" : "var(--bad-soft)",
              color: msg.ok ? "var(--good)" : "var(--bad)",
            }}>
            {L(lang, msg.ar, msg.en)}
          </p>
        )}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
          <Briefcase className="h-4 w-4 text-accent" />
          {L(lang, "منحنى قيمة محفظتك", "Your portfolio value curve")}
        </p>
        <div className="mt-1.5">
          <LineChart data={sim.portfolioHistory}
            color={profit >= 0 ? "#178a50" : "#c93a3a"} lang={lang}
            label={L(lang, "منحنى قيمة المحفظة", "Portfolio value curve")} />
        </div>
      </div>

      <button type="button"
        onClick={() => {
          if (!confirmReset) { setConfirmReset(true); return; }
          setSim(() => freshSim());
          setConfirmReset(false);
          setMsg(null);
        }}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-3 font-display text-sm font-bold"
        style={{ color: confirmReset ? "var(--bad)" : "var(--dim)" }}>
        <RotateCcw className="h-4 w-4" />
        {confirmReset
          ? L(lang, "متأكد؟ اضغط تاني عشان تبدأ من ١٠٠٬٠٠٠ من جديد", "Sure? Tap again to restart from 100,000")
          : L(lang, "ابدأ محفظة جديدة من الصفر", "Start a fresh portfolio")}
      </button>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Diversification meter + risk lab: your real allocation scored,
// then a crash test — one stock vs a four-sector basket.
// ------------------------------------------------------------------
function RiskLab({ lang, sim }: { lang: Lang; sim: SimState }) {
  const [singlePct, setSinglePct] = useState(100);
  const [crashed, setCrashed] = useState(false);

  const value = portfolioValue(sim);
  const invested = value - sim.cash;
  const rows = Object.entries(sim.holdings)
    .filter(([, h]) => h.shares > 0)
    .map(([id, h]) => ({ c: byId(id), amount: h.shares * (sim.prices[id] ?? 0) }))
    .sort((a, b) => b.amount - a.amount);
  const sectors = new Set(rows.map((r) => r.c.sectorEn)).size;
  const maxWeight = invested > 0 && rows.length
    ? ((rows[0]?.amount ?? 0) / invested) * 100
    : 0;
  const investedPct = value > 0 ? (invested / value) * 100 : 0;
  // Score: sectors (up to 40) + concentration (up to 40) + invested (20).
  const score = rows.length === 0 ? 0 : Math.round(
    Math.min(sectors, 4) * 10 +
    Math.max(0, 40 - Math.max(0, maxWeight - 25) * 0.8) +
    Math.min(investedPct, 80) / 4,
  );

  // Crash lab: 10,000 EGP, the chosen % in ONE stock that crashes
  // 40%, the rest spread over 4 sectors where only one falls 40%.
  const labAmount = 10_000;
  const singleLoss = labAmount * (singlePct / 100) * 0.4;
  const basketLoss = labAmount * (1 - singlePct / 100) * 0.25 * 0.4;
  const totalLoss = singleLoss + basketLoss;

  return (
    <StationShell icon={<PieChart className="h-5 w-5" />}
      title={L(lang, "مختبر التنويع والمخاطرة — ما تحطش البيض كله في سلة واحدة", "Diversification & Risk Lab — Don't Put All Eggs in One Basket")}>
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{L(lang, "درجة تنويع محفظتك", "Your diversification score")}</p>
          <p className="font-display text-3xl font-black"
            style={{ color: score >= 70 ? "var(--good)" : score >= 40 ? "var(--gold)" : "var(--bad)" }}>
            {fmtNum(lang, score)}<span className="text-base text-dim">/{fmtNum(lang, 100)}</span>
          </p>
          <div className="mt-1 h-2.5 rounded-full" style={{ background: "var(--surface-2)" }}>
            <div className="h-2.5 rounded-full transition-all duration-500"
              style={{
                width: `${score}%`,
                background: score >= 70 ? "var(--good)" : score >= 40 ? "var(--gold)" : "var(--bad)",
              }} />
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "قطاعات عندك", "Sectors held")} value={`${fmtNum(lang, sectors)}/${fmtNum(lang, 8)}`} />
        <StatCard label={L(lang, "أكبر سهم من استثمارك", "Biggest holding")}
          value={rows.length ? fmtPct(lang, maxWeight) : "—"}
          color={maxWeight > 50 ? "var(--bad)" : maxWeight > 0 ? "var(--good)" : undefined} />
        <StatCard label={L(lang, "نسبة المستثمر", "Invested share")} value={fmtPct(lang, investedPct)} />
      </div>
      {rows.length > 0 ? (
        <ul className="mt-3 grid gap-1.5">
          {rows.map(({ c, amount }) => {
            const pct = invested > 0 ? (amount / invested) * 100 : 0;
            return (
              <li key={c.id} className="flex items-center gap-2 text-sm font-bold text-ink">
                <span className="h-3 w-3 shrink-0 rounded" style={{ background: c.color }} />
                <span className="w-28 shrink-0 truncate">{L(lang, c.ar, c.en)}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                  <span className="block h-2.5 rounded-full" style={{ width: `${pct}%`, background: c.color }} />
                </span>
                <span className="shrink-0 text-dim">{fmtPct(lang, pct)}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent">
          {L(lang,
            "لسه ما اشتريتش حاجة — الكاش آمن بس مش بيكبر. اشتري من قطاعات مختلفة عشان درجة التنويع تعلى.",
            "You haven't bought anything yet — cash is safe but doesn't grow. Buy across different sectors to raise your score.")}
        </p>
      )}
      <p className="mt-3 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
        style={{
          background: score >= 70 ? "var(--good-soft)" : "var(--accent-soft)",
          color: score >= 70 ? "var(--good)" : "var(--accent)",
        }}>
        {score >= 70
          ? L(lang,
              "تنويع ممتاز! لو قطاع وقع، باقي القطاعات هتسندك — دي أهم قاعدة في الاستثمار.",
              "Excellent diversification! If one sector falls, the others hold you up — the most important rule in investing.")
          : maxWeight > 50
            ? L(lang,
                "خطر: أكتر من نص فلوسك في سهم واحد! لو الشركة دي وقعت، محفظتك هتقع معاها. وزّع على قطاعات تانية.",
                "Danger: more than half your money is in one share! If that company falls, your portfolio falls with it. Spread into other sectors.")
            : L(lang,
                "زوّد قطاعات جديدة وقلّل تركيزك في سهم واحد عشان درجتك توصل ٧٠ أو أكثر.",
                "Add new sectors and reduce your concentration in one share to reach a score of 70 or more.")}
      </p>

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
          <ShieldCheck className="h-4 w-4 text-accent" />
          {L(lang, "اختبار الانهيار: ١٠٬٠٠٠ جنيه على المحك", "Crash test: 10,000 EGP on the line")}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "حرّك المنزلق: كام في المية من فلوسك هتحطها في سهم واحد، والباقي موزع على ٤ قطاعات. وبعدين اضغط «انهيار» وشوف السهم الواحد بيقع ٤٠٪ — مين بيخسر أكتر؟",
            "Move the slider: what percentage goes into ONE share, the rest spread over 4 sectors. Then hit “Crash” and watch that one share fall 40% — who loses more?")}
        </p>
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
            <span className="font-bold text-ink">{L(lang, "في سهم واحد", "In one share")}</span>
            <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">
              {fmtPct(lang, singlePct)}
            </span>
          </div>
          <input type="range" min={0} max={100} step={10} value={singlePct}
            aria-label={L(lang, "نسبة الفلوس في سهم واحد", "Percentage in one share")}
            onChange={(e) => { setSinglePct(Number(e.target.value)); setCrashed(false); }}
            className="w-full accent-[var(--accent)]" />
          <div className="flex justify-between text-[11px] font-bold text-dim">
            <span>{L(lang, "كله موزع", "All diversified")}</span>
            <span>{L(lang, "كله في سهم واحد", "All in one share")}</span>
          </div>
        </div>
        <button type="button" onClick={() => setCrashed(true)}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 font-display text-sm font-bold text-white"
          style={{ background: "var(--bad)" }}>
          <TrendingDown className="h-4 w-4" />
          {L(lang, "انهيار! السهم وقع ٤٠٪", "Crash! The share fell 40%")}
        </button>
        {crashed && (
          <div className="pop-in mt-3">
            <div className="grid grid-cols-2 gap-2">
              <StatCard label={L(lang, "خسارة السهم الواحد", "Single-share loss")}
                value={`−${fmtEGP(lang, singleLoss)}`} color="var(--bad)" />
              <StatCard label={L(lang, "خسارة السلة الموزعة", "Basket loss")}
                value={`−${fmtEGP(lang, basketLoss)}`} color="var(--gold)" />
            </div>
            <p className="mt-2.5 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
              style={{
                background: totalLoss <= 1000 ? "var(--good-soft)" : "var(--bad-soft)",
                color: totalLoss <= 1000 ? "var(--good)" : "var(--bad)",
              }} role="status">
              {L(lang,
                `خسرت إجمالًا ${fmtEGP(lang, totalLoss)} من ١٠٬٠٠٠ (${fmtPct(lang, (totalLoss / labAmount) * 100)}). ${singlePct >= 80
                  ? "شفت؟ التركيز في سهم واحد حوّل خبر وحش واحد لكارثة. جرّب المنزلق على ٢٠٪ وقارن."
                  : singlePct <= 20
                    ? "شفت الفرق؟ التنويع حوّل انهيار سهم كامل لخسارة صغيرة تقدر تعوّضها."
                    : "كل ما قلّلت التركيز في سهم واحد، الخسارة صغرت. جرّب ٠٪ و١٠٠٪ وقارن بنفسك."}`,
                `You lost ${fmtEGP(lang, totalLoss)} of 10,000 in total (${fmtPct(lang, (totalLoss / labAmount) * 100)}). ${singlePct >= 80
                  ? "See? Concentrating in one share turned one piece of bad news into a disaster. Try the slider at 20% and compare."
                  : singlePct <= 20
                    ? "See the difference? Diversification turned a whole share's crash into a small, recoverable loss."
                    : "The less you concentrate in one share, the smaller the loss. Try 0% and 100% and compare for yourself."}`)}
            </p>
          </div>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "السهم يعني حتة من الشركة",
    en: "A share is a piece of the company",
    bAr: "لما تشتري سهم، انت بقيت شريك ومالك جزء صغير من الشركة بجد: لو الشركة كبرت وكسبت، قيمة حتتك تكبر، ولو خسرت، حتتك تصغر. عدد الأسهم اللي عندك ÷ إجمالي أسهم الشركة = نسبة ملكيتك فيها.",
    bEn: "When you buy a share you truly become a part-owner of the company: if it grows and profits, your piece grows; if it loses, your piece shrinks. Your shares ÷ the company's total shares = your ownership percentage.",
  },
  {
    ar: "ليه الأسعار بتتحرك؟",
    en: "Why do prices move?",
    bAr: "السعر بيتحرك بالعرض والطلب: لو ناس كتير عايزة تشتري سهم ومحدش عايز يبيع، السعر يعلى، والعكس صحيح. الأخبار (أرباح، منتج جديد، أزمة) بتغيّر رأي الناس في مستقبل الشركة، فالسعر بيتحرك قبل ما الأرباح نفسها تتحقق.",
    bEn: "Prices move by supply and demand: if many people want to buy a share and nobody wants to sell, the price rises, and vice versa. News (profits, a new product, a crisis) changes what people expect from the company's future, so the price moves before the profits themselves arrive.",
  },
  {
    ar: "التنويع: أهم قاعدة",
    en: "Diversification: the golden rule",
    bAr: "ما تحطش البيض كله في سلة واحدة: وزّع فلوسك على شركات من قطاعات مختلفة (أكل وبنوك وطاقة وتقنية) عشان لو قطاع وقع، الباقي يسندك. التنويع مش بيمنع الخسارة خالص، بس بيمنع الكارثة اللي تمسح محفظتك كلها بخبر واحد.",
    bEn: "Don't put all your eggs in one basket: spread your money over companies in different sectors (food, banks, energy, tech) so if one sector falls, the rest hold you up. Diversification doesn't prevent losses entirely, but it prevents one piece of news from wiping out your whole portfolio.",
  },
  {
    ar: "المخاطرة والعائد وجهين لعملة",
    en: "Risk and return are two sides of one coin",
    bAr: "الأسهم اللي ممكن تكسبك كتير بسرعة (تقنية ناشئة مثلًا) هي نفسها اللي ممكن تخسّرك كتير بسرعة — ده اسمه التذبذب. مفيش عائد عالي من غير مخاطرة عالية، ولو حد وعدك بربح مضمون كبير، ده غالبًا نصب.",
    bEn: "The shares that can make you a lot quickly (a young tech company, say) are the same ones that can lose you a lot quickly — that is volatility. There is no high return without high risk, and anyone promising big guaranteed profits is probably running a scam.",
  },
  {
    ar: "توزيعات الأرباح: دخل وانت نايم",
    en: "Dividends: income while you sleep",
    bAr: "بعض الشركات بتوزع جزء من أرباحها كاش على المساهمين كل فترة: لو عندك ١٠٠ سهم والتوزيع ٢ جنيه للسهم، يدخلك ٢٠٠ جنيه. العائد التوزيعي = التوزيع السنوي ÷ سعر السهم. شركات النمو السريع غالبًا ما بتوزعش وبتعيد استثمار كل أرباحها.",
    bEn: "Some companies pay part of their profits in cash to shareholders: with 100 shares and a 2 EGP dividend per share, you receive 200 EGP. Dividend yield = annual dividend ÷ share price. Fast-growing companies often pay none and reinvest all their profits.",
  },
  {
    ar: "الرسوم والوقت: صديق وعدو",
    en: "Fees and time: friend and foe",
    bAr: "كل عملية شراء أو بيع عليها رسوم سمسرة (هنا ٠٫٢٥٪)، فالبيع والشراء كل يوم بياكل ربحك حتة حتة. في المقابل، الوقت صديق المستثمر: الأسهم بتتلخبط على المدى القصير، بس الشركات الكويسة بتكبر على المدى الطويل، والفائدة المركبة بتشتغل لصالح اللي بيصبر.",
    bEn: "Every buy or sell carries a brokerage fee (0.25% here), so trading every day eats your profit piece by piece. Time, on the other hand, is the investor's friend: shares wobble in the short term, but good companies grow over the long term, and compound growth rewards the patient.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "اشتريت ٥٠ سهم بسعر ٤٠ جنيه للسهم. دفعت كام قبل الرسوم؟",
    qEn: "You bought 50 shares at 40 EGP each. How much did you pay before fees?",
    optsAr: ["٩٠ جنيه", "٥٠٠ جنيه", "٢٬٠٠٠ جنيه", "٢٠٬٠٠٠ جنيه"],
    optsEn: ["90 EGP", "500 EGP", "2,000 EGP", "20,000 EGP"],
    answer: 2,
    whyAr: "٥٠ × ٤٠ = ٢٬٠٠٠ جنيه، وبعدين بتتضاف رسوم السمسرة فوقهم.",
    whyEn: "50 × 40 = 2,000 EGP, and then the brokerage fee is added on top.",
  },
  {
    qAr: "سهم كان بـ١٠٠ جنيه وبقى بـ١٢٠ جنيه. نسبة الزيادة كام؟",
    qEn: "A share was 100 EGP and became 120 EGP. What is the percentage gain?",
    optsAr: ["٢٪", "١٢٪", "٢٠٪", "١٢٠٪"],
    optsEn: ["2%", "12%", "20%", "120%"],
    answer: 2,
    whyAr: "الزيادة ٢٠ جنيه على أصل ١٠٠ = ٢٠٪.",
    whyEn: "A gain of 20 on an original 100 = 20%.",
  },
  {
    qAr: "معاك ٢٠٠ سهم وكل سهم وزّع ٣ جنيه أرباح. هتقبض كام؟",
    qEn: "You hold 200 shares and each pays a 3 EGP dividend. How much do you receive?",
    optsAr: ["٦٠ جنيه", "٢٠٣ جنيه", "٦٠٠ جنيه", "٦٬٠٠٠ جنيه"],
    optsEn: ["60 EGP", "203 EGP", "600 EGP", "6,000 EGP"],
    answer: 2,
    whyAr: "٢٠٠ × ٣ = ٦٠٠ جنيه توزيعات تدخل محفظتك كاش.",
    whyEn: "200 × 3 = 600 EGP of dividends lands in your portfolio as cash.",
  },
  {
    qAr: "ليه التنويع على قطاعات مختلفة بيقلل المخاطرة؟",
    qEn: "Why does diversifying across sectors reduce risk?",
    optsAr: ["لأنه بيضمن الربح دايمًا", "لأن خبر وحش واحد مش هيوقع كل أسهمك مرة واحدة", "لأنه بيلغي رسوم السمسرة", "لأنه بيخلي الأسعار ثابتة"],
    optsEn: ["Because it guarantees profit", "Because one piece of bad news won't sink all your shares at once", "Because it cancels brokerage fees", "Because it keeps prices fixed"],
    answer: 1,
    whyAr: "القطاعات بتتحرك لأسباب مختلفة، فانهيار قطاع واحد بيبقى خسارة جزئية مش كارثة كاملة.",
    whyEn: "Sectors move for different reasons, so one sector's crash is a partial loss, not a total disaster.",
  },
  {
    qAr: "رسوم السمسرة ٠٫٢٥٪ واشتريت أسهم بـ١٠٬٠٠٠ جنيه. الرسوم كام؟",
    qEn: "The brokerage fee is 0.25% and you bought 10,000 EGP of shares. What is the fee?",
    optsAr: ["٢٫٥ جنيه", "٢٥ جنيه", "٢٥٠ جنيه", "٢٬٥٠٠ جنيه"],
    optsEn: ["2.5 EGP", "25 EGP", "250 EGP", "2,500 EGP"],
    answer: 1,
    whyAr: "٠٫٢٥٪ من ١٠٬٠٠٠ = ٢٥ جنيه. عشان كده التداول الكتير بياكل الربح.",
    whyEn: "0.25% of 10,000 = 25 EGP. That is why frequent trading eats profits.",
  },
  {
    qAr: "سهم نزل من ٢٠٠ جنيه لـ١٥٠ جنيه. نسبة الخسارة كام؟",
    qEn: "A share fell from 200 EGP to 150 EGP. What is the percentage loss?",
    optsAr: ["١٥٪", "٢٥٪", "٥٠٪", "٧٥٪"],
    optsEn: ["15%", "25%", "50%", "75%"],
    answer: 1,
    whyAr: "النزول ٥٠ جنيه على أصل ٢٠٠ = ٢٥٪. ولاحظ: عشان يرجع لـ٢٠٠ محتاج يطلع ٣٣٪ مش ٢٥٪!",
    whyEn: "A fall of 50 on an original 200 = 25%. And note: to climb back to 200 it must rise 33%, not 25%!",
  },
  {
    qAr: "شركة سعر سهمها ٥٠ جنيه وبتوزع ٢٫٥ جنيه سنويًا للسهم. العائد التوزيعي كام؟",
    qEn: "A company's share costs 50 EGP and pays 2.5 EGP a year per share. What is the dividend yield?",
    optsAr: ["٢٫٥٪", "٥٪", "٢٥٪", "٥٠٪"],
    optsEn: ["2.5%", "5%", "25%", "50%"],
    answer: 1,
    whyAr: "العائد التوزيعي = ٢٫٥ ÷ ٥٠ = ٥٪ سنويًا من سعر السهم.",
    whyEn: "Dividend yield = 2.5 ÷ 50 = 5% a year of the share price.",
  },
  {
    qAr: "واحد وعدك بربح مضمون ٥٠٪ كل شهر من غير أي مخاطرة. ده غالبًا إيه؟",
    qEn: "Someone promises you a guaranteed 50% profit every month with no risk. That is most likely…",
    optsAr: ["فرصة ذهبية لازم تلحقها", "استثمار آمن زي البنك", "نصب — مفيش عائد عالي من غير مخاطرة", "سهم تقنية ناشئ"],
    optsEn: ["A golden opportunity to grab fast", "A safe investment like a bank", "A scam — there is no high return without risk", "A young tech share"],
    answer: 2,
    whyAr: "العائد والمخاطرة وجهين لعملة واحدة: وعد الربح المضمون الكبير هو أشهر علامات النصب.",
    whyEn: "Return and risk are two sides of one coin: a promise of big guaranteed profit is the classic sign of a scam.",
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
        token: token ?? "",
        kind: "stockmarket",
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
              "٨ أسئلة عن الأسهم والتنويع والتوزيعات والرسوم — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on shares, diversification, dividends and fees — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <TrendingUp className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function StockMarketScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<StockStore>(() => loadStore());
  const [sim, setSimState] = useState<SimState>(() => loadSim());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: StockStore) => StockStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };
  const setSim = (fn: (s: SimState) => SimState) => {
    setSimState((prev) => {
      const next = fn(prev);
      try {
        localStorage.setItem(SIM_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  };

  // Challenge detectors over the live portfolio.
  const value = portfolioValue(sim);
  const invested = value - sim.cash;
  const heldRows = Object.entries(sim.holdings).filter(([, h]) => h.shares > 0);
  const sectorsHeld = new Set(heldRows.map(([id]) => byId(id).sectorEn)).size;
  const maxWeight = invested > 0 && heldRows.length
    ? Math.max(...heldRows.map(([id, h]) => h.shares * (sim.prices[id] ?? 0))) / invested
    : 1;
  const diversifiedNow = sectorsHeld >= 4 && maxWeight <= 0.5 &&
    value > 0 && invested / value >= 0.5;
  useEffect(() => {
    if (diversifiedNow) update((s) => (s.diversified ? s : { ...s, diversified: true }));
    if (sim.dividendsTotal > 0) update((s) => (s.dividend ? s : { ...s, dividend: true }));
    if (value >= 103_000) update((s) => (s.grown ? s : { ...s, grown: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diversifiedNow, sim.dividendsTotal, value]);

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
          <TrendingUp className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة سوق الأسهم", "Stock Market Simulation")}</span>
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
              "معاك محفظة افتراضية ١٠٠٬٠٠٠ جنيه و٨ شركات وهمية من قطاعات مختلفة — تقنية وأكل وطاقة وأدوية ونقل وتجارة وزراعة وبنوك. اشتري وبيع (الرسوم حقيقية: ٠٫٢٥٪)، عدّي الأيام وشوف الأخبار بتحرّك الأسعار، واقبض توزيعات الأرباح كل ٣٠ يوم. نوّع محفظتك عشان خبر وحش واحد ما يوقعكش، وخلّص التحديات الستة واكسب شارة «مستثمر ذكي».",
              "You have a virtual 100,000 EGP portfolio and 8 fictional companies across different sectors — tech, food, energy, pharma, transport, retail, agriculture and banking. Buy and sell (fees are real: 0.25%), advance the days and watch news move prices, and collect dividends every 30 days. Diversify so one bad headline can't sink you, finish all six challenges and earn the “Smart Investor” badge.")}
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
                "شارة «مستثمر ذكي» — خلّصت التحديات الستة كلها!",
                "The “Smart Investor” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {L(lang, "محفظة افتراضية", "Virtual portfolio")}</span>
            <span className="flex items-center gap-1"><Newspaper className="h-3.5 w-3.5" /> {L(lang, "أخبار بتحرّك السوق", "News moves the market")}</span>
            <span className="flex items-center gap-1"><Coins className="h-3.5 w-3.5" /> {L(lang, "توزيعات كل ٣٠ يوم", "Dividends every 30 days")}</span>
            <span className="flex items-center gap-1"><PieChart className="h-3.5 w-3.5" /> {L(lang, "تنويع ومخاطرة", "Diversification & risk")}</span>
            <span className="flex items-center gap-1"><Percent className="h-3.5 w-3.5" /> {L(lang, "رسوم ٠٫٢٥٪", "0.25% fees")}</span>
          </p>
        </section>

        <TradingFloor lang={lang} sim={sim} setSim={setSim}
          onTraded={() => update((s) => (s.traded ? s : { ...s, traded: true }))} />
        <RiskLab lang={lang} sim={sim} />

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
                "الشركات والأسعار هنا وهمية وتعليمية بالكامل، ومفيش فلوس حقيقية — دي مش نصيحة استثمار. الاستثمار الحقيقي محتاج سن قانوني وشركة سمسرة مرخّصة ودراسة قبل أي قرار، والأسهم الحقيقية ممكن تخسّرك جزء من فلوسك.",
                "The companies and prices here are entirely fictional and educational, with no real money — this is not investment advice. Real investing needs legal age, a licensed brokerage and study before any decision, and real shares can lose you part of your money.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Wallet className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: جرّب تشتري من ٤ قطاعات مختلفة وبعدين عدّي ٣٠ يوم وشوف التوزيعات وهي بتنزل في محفظتك.",
              "Tip: buy across 4 different sectors, then advance 30 days and watch the dividends land in your portfolio.")}
          </p>
        </section>
      </div>
    </main>
  );
}
