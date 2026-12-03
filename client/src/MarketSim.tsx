// محاكاة السوق والعرض والطلب — market, supply & demand simulation.
//
// The student runs a small shop for one product at a time (apples,
// baladi bread, ice cream, T-shirts). Two decisions are theirs
// alone: the selling PRICE and the QUANTITY they produce / stock
// for the day. Everything else follows the real market laws:
//
//   Demand:  Qd = A − B·P   (the higher the price, the fewer
//                            customers want to buy — the law of
//                            demand), shifted up or down by the
//                            day's event (a holiday lifts demand,
//                            a cheaper competitor steals it).
//   Supply (the market's typical supply curve, drawn for
//   reference): Qs = −C + D·P (the higher the price, the more
//                            sellers offer — the law of supply).
//   Their crossing point is the market EQUILIBRIUM.
//
// What actually sells is the smaller of what the student stocked
// and what customers want at their price:
//   sold    = min(produced, Qd)
//   revenue = sold × price
//   cost    = produced × unit cost + fixed daily cost
//   profit  = revenue − cost
// Unsold stock is waste that still cost money (surplus), and
// customers turned away empty-handed are lost sales (shortage) —
// the two classic disequilibrium outcomes, both visible live on
// the supply/demand chart (both curves, the equilibrium point,
// the student's price line and quantity line) and in the day's
// accounts. Preset buttons stage the textbook cases (cheap price,
// equilibrium price, expensive price), a golden-market challenge
// asks for a profitable balanced day, concept cards explain the
// laws, and a quick quiz closes the screen. All figures are
// computed locally from the stated linear models; nothing is
// fetched and no server action is used.

import { useMemo, useState } from "react";
import {
BadgeDollarSign, BarChart3, Check, ChevronLeft, ChevronRight, Moon,
Package, RotateCcw, Scale, ShoppingCart, Sparkles, Sun, Target,
TrendingDown, TrendingUp, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Products — each with its own real cost structure and demand /
// supply lines, tuned so the equilibrium sits mid-range.
// demand: Qd = a − b·P ·(event shifts a) · supply: Qs = −c + d·P
// ------------------------------------------------------------------
interface Product {
  id: string;
  nameAr: string; nameEn: string;
  unitAr: string; unitEn: string;
  cost: number;      // EGP per unit produced
  fixed: number;     // EGP fixed daily cost (rent, wages…)
  minPrice: number; maxPrice: number; defPrice: number;
  minQty: number; maxQty: number; defQty: number;
  a: number; b: number;   // demand line
  c: number; d: number;   // supply line
  elasticAr: string; elasticEn: string;
  noteAr: string; noteEn: string;
}

const PRODUCTS: Product[] = [
  {
    id: "apples",
    nameAr: "تفاح", nameEn: "Apples",
    unitAr: "كيلو", unitEn: "kg",
    cost: 18, fixed: 200,
    minPrice: 20, maxPrice: 70, defPrice: 35,
    minQty: 20, maxQty: 220, defQty: 100,
    a: 260, b: 4.2, c: 30, d: 4,
    elasticAr: "طلب مرن نسبيًا: التفاح له بدائل كتير (موز وبرتقال وجوافة)، فرفع السعر بيخلي الزباين يهربوا لغيره بسرعة.",
    elasticEn: "Fairly elastic demand: apples have many substitutes (bananas, oranges, guava), so raising the price sends customers elsewhere quickly.",
    noteAr: "فاكهة يومية في سوق شعبي — تكلفة الكيلو ١٨ جنيه ومصاريف المحل الثابتة ٢٠٠ جنيه في اليوم.",
    noteEn: "An everyday fruit at a popular market — a kilo costs 18 EGP and the shop's fixed daily cost is 200 EGP.",
  },
  {
    id: "bread",
    nameAr: "عيش بلدي", nameEn: "Baladi Bread",
    unitAr: "رغيف", unitEn: "loaf",
    cost: 3, fixed: 150,
    minPrice: 4, maxPrice: 15, defPrice: 7,
    minQty: 100, maxQty: 600, defQty: 300,
    a: 520, b: 35, c: 50, d: 45,
    elasticAr: "طلب غير مرن: العيش سلعة أساسية لا غنى عنها، فالطلب عليه بيقل ببطء حتى لو السعر علي — بس الزباين حساسين لأي زيادة لأنه بيشتروا كل يوم.",
    elasticEn: "Inelastic demand: bread is a basic necessity, so demand falls slowly even when the price rises — but customers notice every increase because they buy it daily.",
    noteAr: "سلعة أساسية من مخبز حي شعبي — تكلفة الرغيف ٣ جنيهات والمصاريف الثابتة ١٥٠ جنيه في اليوم، والبيع بكميات كبيرة.",
    noteEn: "A basic staple from a neighbourhood bakery — a loaf costs 3 EGP, fixed daily costs are 150 EGP, and it sells in large quantities.",
  },
  {
    id: "icecream",
    nameAr: "آيس كريم", nameEn: "Ice Cream",
    unitAr: "علبة", unitEn: "tub",
    cost: 12, fixed: 180,
    minPrice: 15, maxPrice: 60, defPrice: 30,
    minQty: 20, maxQty: 220, defQty: 90,
    a: 200, b: 3, c: 20, d: 3.5,
    elasticAr: "طلب موسمي وحساس جدًا للجو: في اليوم الحار الطلب بيقفز، وفي الشتا بيقع — ورفع السعر بيقلله بسرعة لأنه كماليات مش أساسيات.",
    elasticEn: "Seasonal, weather-sensitive demand: on a hot day demand jumps, in winter it collapses — and a price rise cuts it fast because it is a treat, not a necessity.",
    noteAr: "محل آيس كريم على الكورنيش — تكلفة العلبة ١٢ جنيه والمصاريف الثابتة ١٨٠ جنيه في اليوم، والجو بيحرّك الطلب بقوة.",
    noteEn: "An ice-cream shop on the Corniche — a tub costs 12 EGP, fixed daily costs are 180 EGP, and the weather moves demand strongly.",
  },
  {
    id: "tshirts",
    nameAr: "تيشرتات", nameEn: "T-Shirts",
    unitAr: "تيشرت", unitEn: "shirt",
    cost: 90, fixed: 800,
    minPrice: 120, maxPrice: 350, defPrice: 200,
    minQty: 10, maxQty: 120, defQty: 50,
    a: 110, b: 0.32, c: 10, d: 0.28,
    elasticAr: "طلب مرن: التيشرتات موجودة في محلات كتير وأونلاين، فالزبون بيقارن السعر قبل ما يشتري — السعر العالي بيخسرك زباين، والمنخفض بيخسرك هامش الربح.",
    elasticEn: "Elastic demand: T-shirts are sold in many shops and online, so customers compare prices before buying — a high price loses customers, a low one loses your margin.",
    noteAr: "محل ملابس شبابي — تكلفة التيشرت ٩٠ جنيه والمصاريف الثابتة ٨٠٠ جنيه في اليوم (إيجار محل في مول صغير).",
    noteEn: "A youth clothing shop — a shirt costs 90 EGP and fixed daily costs are 800 EGP (rent in a small mall).",
  },
];

// ------------------------------------------------------------------
// Day events — each shifts the demand intercept (a) by a factor.
// ------------------------------------------------------------------
interface DayEvent {
  id: string;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  mult: number;
}

const EVENTS: DayEvent[] = [
  { id: "normal", nameAr: "يوم عادي", nameEn: "A normal day", descAr: "الطلب في مستواه الطبيعي — لا مفاجآت.", descEn: "Demand at its normal level — no surprises.", mult: 1 },
  { id: "holiday", nameAr: "إجازة وعيد", nameEn: "Holiday & feast", descAr: "الناس بتتسوق أكتر وبتشتري بفرحة: الطلب بيزيد حوالي ٣٠٪ ومنحنى الطلب بيتحرك لليمين.", descEn: "People shop more and buy happily: demand rises about 30% and the demand curve shifts right.", mult: 1.3 },
  { id: "competitor", nameAr: "منافس خفّض سعره", nameEn: "A competitor cut prices", descAr: "محل جنبك عمل تخفيضات: جزء من زباينك راح له، والطلب عندك نزل حوالي ٢٥٪.", descEn: "A shop next door ran a sale: some of your customers went there, and your demand fell about 25%.", mult: 0.75 },
  { id: "reviews", nameAr: "تقييمات ممتازة", nameEn: "Great reviews", descAr: "زباينك مدحوك على النت وزباين جداد جايين: الطلب بيزيد حوالي ١٥٪.", descEn: "Customers praised you online and new ones are coming: demand rises about 15%.", mult: 1.15 },
];

// ------------------------------------------------------------------
// The market maths
// ------------------------------------------------------------------
interface Market {
  demand: number;        // Qd at the student's price (event-adjusted)
  sold: number;
  leftover: number;      // produced but unsold (surplus stock)
  lostSales: number;     // customers who wanted but found none (shortage)
  revenue: number;
  totalCost: number;
  profit: number;
  sellThrough: number;   // sold / produced, 0..1
  eqPrice: number;       // market equilibrium under the current event
  eqQty: number;
}

function computeMarket(p: Product, ev: DayEvent, price: number, qty: number): Market {
  const aAdj = p.a * ev.mult;
  const demand = Math.max(0, Math.round(aAdj - p.b * price));
  const sold = Math.min(qty, demand);
  const leftover = Math.max(0, qty - sold);
  const lostSales = Math.max(0, demand - sold);
  const revenue = sold * price;
  const totalCost = qty * p.cost + p.fixed;
  const profit = revenue - totalCost;
  // Equilibrium: aAdj − b·P = −c + d·P  →  P = (aAdj + c) / (b + d)
  const eqPrice = (aAdj + p.c) / (p.b + p.d);
  const eqQty = Math.max(0, Math.round(aAdj - p.b * eqPrice));
  return {
    demand, sold, leftover, lostSales, revenue, totalCost, profit,
    sellThrough: qty > 0 ? sold / qty : 0, eqPrice, eqQty,
  };
}

const fmtEGP = (n: number) => `${Math.round(n).toLocaleString("en-US")} ${"ج"}`;
const fmtNum = (n: number) => Math.round(n).toLocaleString("en-US");

// ------------------------------------------------------------------
// Golden-market challenge
// ------------------------------------------------------------------
interface Target {
  productId: string;
  labelAr: string; labelEn: string;
  hintAr: string; hintEn: string;
  test: (p: Product, m: Market) => boolean;
}

const TARGETS: Target[] = [
  {
    productId: "apples",
    labelAr: "يوم تفاح متوازن ومربح: ربح ٧٠٠ جنيه على الأقل، والفاقد لا يزيد عن ١٥٪ من إنتاجك",
    labelEn: "A balanced, profitable apple day: at least 700 EGP profit, with waste no more than 15% of what you stocked",
    hintAr: "ابدأ من سعر التوازن وكمية قريبة من كمية التوازن، وبعدين قرّب خطوة خطوة: ارفع السعر قليلًا لو بيتباع كله، وقلّل الكمية لو في فاقد.",
    hintEn: "Start at the equilibrium price with a quantity near the equilibrium quantity, then nudge step by step: raise the price a little if everything sells, cut the quantity if there is waste.",
    test: (p, m) => p.id === "apples" && m.profit >= 700 && m.sellThrough >= 0.85,
  },
  {
    productId: "bread",
    labelAr: "مخبز ناجح: بِع ٢٥٠ رغيف على الأقل وحقّق ربحًا موجبًا في العيش البلدي",
    labelEn: "A successful bakery: sell at least 250 loaves of baladi bread and end with a positive profit",
    hintAr: "العيش بيتباع بكميات كبيرة وهامش صغير للرغيف — السر في الكمية المضبوطة حوالين التوازن، مش في رفع السعر.",
    hintEn: "Bread sells in large quantities with a small margin per loaf — the secret is the right quantity around equilibrium, not a higher price.",
    test: (p, m) => p.id === "bread" && m.sold >= 250 && m.profit > 0,
  },
  {
    productId: "icecream",
    labelAr: "يوم آيس كريم ذهبي: ربح ٦٠٠ جنيه على الأقل من غير ما يضيع منك أكثر من ١٠ علب",
    labelEn: "A golden ice-cream day: at least 600 EGP profit with no more than 10 tubs wasted",
    hintAr: "الآيس كريم غالي التخزين وبيسيح — أنتج قريب من الطلب المتوقع عند سعرك، واستغل يوم الإجازة أو التقييمات لو متاحين.",
    hintEn: "Ice cream is costly to store and melts — stock close to the demand expected at your price, and use the holiday or reviews day if available.",
    test: (p, m) => p.id === "icecream" && m.profit >= 600 && m.leftover <= 10,
  },
  {
    productId: "tshirts",
    labelAr: "محل ملابس رابح: ربح ١٥٠٠ جنيه على الأقل من التيشرتات من غير فاقد يزيد عن ٥ قطع",
    labelEn: "A winning clothing shop: at least 1,500 EGP profit from T-shirts with no more than 5 pieces left over",
    hintAr: "المصاريف الثابتة عالية (٨٠٠ جنيه)، فمحتاج هامش كويس وكمية محسوبة: سعر قريب من ٢٠٠ وكمية قريبة من كمية التوازن.",
    hintEn: "Fixed costs are high (800 EGP), so you need a good margin and a measured quantity: a price near 200 and a quantity near equilibrium.",
    test: (p, m) => p.id === "tshirts" && m.profit >= 1500 && m.leftover <= 5,
  },
];

const BEST_KEY = "emtehanak-market-best-v1";
function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
}

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "قانون الطلب بيقول: لما سعر سلعة يزيد (والباقي ثابت)، الكمية المطلوبة منها…",
    qEn: "The law of demand says: when a good's price rises (everything else fixed), the quantity demanded…",
    optsAr: ["تزيد", "تقل", "تفضل ثابتة", "تتضاعف"],
    optsEn: ["Increases", "Decreases", "Stays the same", "Doubles"],
    answer: 1,
    whyAr: "العلاقة بين السعر والكمية المطلوبة عكسية: السعر الأعلى بيخلي زباين أقل يقدروا يشتروا أو يفضّلوا بديل أرخص — عشان كده منحنى الطلب نازل من الشمال لليمين.",
    whyEn: "Price and quantity demanded move in opposite directions: a higher price means fewer customers can buy, or they switch to a cheaper substitute — that is why the demand curve slopes down.",
  },
  {
    qAr: "سعر التوازن في السوق هو السعر اللي عنده…",
    qEn: "The market's equilibrium price is the price at which…",
    optsAr: ["الربح بيكون صفر", "الكمية المطلوبة تساوي الكمية المعروضة", "الطلب بيكون صفر", "الدولة بتحدد السعر"],
    optsEn: ["Profit is zero", "Quantity demanded equals quantity supplied", "Demand is zero", "The state sets the price"],
    answer: 1,
    whyAr: "عند التوازن منحنى الطلب بيقابل منحنى العرض: كل اللي عايز يشتري بيلاقي اللي يبيعله، فلا فائض ولا نقص — والسعر بيستقر.",
    whyEn: "At equilibrium the demand curve meets the supply curve: everyone who wants to buy finds a seller, so there is neither surplus nor shortage — and the price settles.",
  },
  {
    qAr: "لو حددت سعرًا أعلى بكتير من سعر التوازن، النتيجة المتوقعة…",
    qEn: "If you set a price far above the equilibrium price, the expected result is…",
    optsAr: ["نقص: الزباين أكتر من البضاعة", "فائض: بضاعة كتير متبقية ومش متباعة", "بيع كل البضاعة فورًا", "زيادة الطلب"],
    optsEn: ["A shortage: more customers than goods", "A surplus: lots of stock left unsold", "Everything sells at once", "Higher demand"],
    answer: 1,
    whyAr: "السعر العالي بيقلل الكمية المطلوبة وبيشجع عرض أكبر — الفرق بينهم بضاعة راكدة اتكلفت فلوس ومجابتش إيراد، وده الفائض.",
    whyEn: "A high price cuts the quantity demanded and encourages more supply — the gap is dead stock that cost money and earned nothing: a surplus.",
  },
  {
    qAr: "أنتجت ١٠٠ وحدة، والطلب عند سعرك ٦٠ وحدة بس. بعت كام؟ وربحك اتأثر إزاي؟",
    qEn: "You stocked 100 units, but demand at your price is only 60. How many do you sell, and what happens to profit?",
    optsAr: ["بعت ١٠٠، والربح كامل", "بعت ٦٠، ودفعت تكلفة الـ١٠٠ كلهم فالربح قل", "بعت ٦٠، ودفعت تكلفة ٦٠ بس", "بعت ٨٠ في المتوسط"],
    optsEn: ["You sell 100, with full profit", "You sell 60, but you paid the cost of all 100, so profit falls", "You sell 60 and pay for 60 only", "You sell 80 on average"],
    answer: 1,
    whyAr: "البيع = الأصغر من (المعروض والطلب). الـ٤٠ الفاقدة اتدفعت تكلفتها من غير إيراد يقابلها — عشان كده الإنتاج الزيادة عن الطلب بياكل الربح حتى لو سعرك كويس.",
    whyEn: "Sales = the smaller of (stock, demand). The 40 wasted units were paid for with no revenue against them — that is why over-producing eats profit even at a good price.",
  },
  {
    qAr: "في يوم إجازة، طلب الزباين على الآيس كريم زاد. ده معناه على الرسم…",
    qEn: "On a holiday, customers' demand for ice cream rises. On the chart that means…",
    optsAr: ["منحنى الطلب بيتحرك لليمين وسعر التوازن بيعلى", "بنمشي على نفس منحنى الطلب لفوق", "منحنى العرض بيتحرك لليسار", "مفيش أي تغيير في التوازن"],
    optsEn: ["The demand curve shifts right and the equilibrium price rises", "We move up along the same demand curve", "The supply curve shifts left", "The equilibrium does not change at all"],
    answer: 0,
    whyAr: "تغيّر السعر حركة على نفس المنحنى، أما تغيّر عامل خارجي زي الإجازات والجو والمنافسين فبيحرّك المنحنى كله — طلب أعلى عند كل سعر — فالتوازن الجديد سعره وكمية أعلى.",
    whyEn: "A price change is a movement along the same curve, but an outside factor like holidays, weather or competitors shifts the whole curve — more demand at every price — so the new equilibrium has a higher price and quantity.",
  },
];

// ------------------------------------------------------------------
// Chart geometry (SVG units)
// ------------------------------------------------------------------
const W = 400;
const H = 300;
const PL = 46;   // left padding (price axis)
const PR = 12;   // right padding
const PT = 14;   // top padding
const PB = 34;   // bottom padding (quantity axis)

export function MarketSimScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [productId, setProductId] = useState("apples");
  const product = PRODUCTS.find((p) => p.id === productId) ?? PRODUCTS[0]!;
  const [eventId, setEventId] = useState("normal");
  const event = EVENTS.find((e) => e.id === eventId) ?? EVENTS[0]!;
  const [price, setPrice] = useState(product.defPrice);
  const [qty, setQty] = useState(product.defQty);

  const pickProduct = (id: string) => {
    const p = PRODUCTS.find((x) => x.id === id) ?? PRODUCTS[0]!;
    setProductId(p.id);
    setPrice(p.defPrice);
    setQty(p.defQty);
    setVerdict("none");
  };

  const m = useMemo(() => computeMarket(product, event, price, qty), [product, event, price, qty]);

  // Chart scales: cover both curves, the equilibrium and the
  // student's own price / quantity with headroom.
  const aAdj = product.a * event.mult;
  const qMax = Math.max(aAdj, product.c + product.d * product.maxPrice, m.eqQty * 1.35, qty * 1.15, 10) * 1.05;
  const pMax = product.maxPrice * 1.15;
  const xOf = (q: number) => PL + (q / qMax) * (W - PL - PR);
  const yOf = (p: number) => PT + (1 - p / pMax) * (H - PT - PB);
  // Curve end-points (clipped by the plot area via clipPath).
  const demandLine: [number, number, number, number] = [xOf(Math.max(0, aAdj)), yOf(0), xOf(Math.max(0, aAdj - product.b * pMax)), yOf(pMax)];
  const supplyP0 = product.c / product.d; // price where Qs = 0
  const supplyLine: [number, number, number, number] = [xOf(0), yOf(supplyP0), xOf(Math.max(0, -product.c + product.d * pMax)), yOf(pMax)];

  // Disequilibrium verdict in plain words.
  const balance =
    m.leftover === 0 && m.lostSales === 0
      ? "balanced"
      : m.leftover > 0 ? "surplus" : "shortage";

  // --- challenge ----------------------------------------------------
  const [targetIdx, setTargetIdx] = useState(0);
  const [verdict, setVerdict] = useState<"none" | "win" | "miss">("none");
  const [score, setScore] = useState(0);
  const [wins, setWins] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
  const target = TARGETS[targetIdx % TARGETS.length] ?? TARGETS[0]!;
  const targetProduct = PRODUCTS.find((p) => p.id === target.productId) ?? PRODUCTS[0]!;

  const nextTarget = () => { setTargetIdx((i) => i + 1); setVerdict("none"); };
  const checkTarget = () => {
    if (target.test(product, m)) {
      setVerdict("win");
      setWins((w) => w + 1);
      setScore((s) => {
        const next = s + 100;
        setBest((b) => {
          const nb = Math.max(b, next);
          try { localStorage.setItem(BEST_KEY, String(nb)); } catch { /* private mode */ }
          return nb;
        });
        return next;
      });
    } else setVerdict("miss");
  };
  const goToTargetProduct = () => { pickProduct(target.productId); };

  // --- quiz ---------------------------------------------------------
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;
  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => { setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false); };

  const sliderRow = (
    label: string, value: string,
    min: number, max: number, step: number,
    val: number, set: (n: number) => void, ariaLabel: string,
  ) => (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val} aria-label={ariaLabel}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );

  const statCard = (label: string, value: string, color?: string) => (
    <div className="rounded-2xl bg-accentsoft px-2 py-2.5 text-center">
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <BarChart3 className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة السوق والعرض والطلب", "Market: Supply & Demand Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "انت صاحب محل ليوم واحد: اختر منتجك، وحدّد سعره، وقرّر هتنتج أو تخزّن كمية قد إيه — وبعدين شوف السوق بيرد عليك إزاي: الطلب بيقل كل ما السعر يعلى (قانون الطلب)، والبيع هو الأصغر من بضاعتك وطلب الزباين، والفاقد بياكل ربحك والنقص بيضيّع عليك بيع كان ممكن. جرّب توصل لسعر التوازن اللي عنده العرض بيقابل الطلب بالضبط.",
          "You run a shop for one day: pick your product, set its price, and decide how much to produce or stock — then watch the market answer: demand falls as the price rises (the law of demand), sales are the smaller of your stock and the customers' demand, waste eats your profit and a shortage loses you sales you could have had. Try to find the equilibrium price, where supply meets demand exactly.")}
      </p>

      {/* ---------- product picker ---------- */}
      <div className="mb-3 grid grid-cols-2 gap-2.5" role="tablist" aria-label={L(lang, "اختر المنتج", "Choose the product")}>
        {PRODUCTS.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={product.id === p.id}
            onClick={() => pickProduct(p.id)}
            className={`rounded-3xl border p-3.5 text-start shadow-sm transition active:scale-[0.99] ${product.id === p.id ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
            <span className="block font-display text-base font-bold leading-snug text-ink">{L(lang, p.nameAr, p.nameEn)}</span>
            <span className="mt-0.5 block text-xs text-dim">
              {L(lang, `التكلفة: ${p.cost} ج / ${p.unitAr}`, `Cost: ${p.cost} EGP / ${p.unitEn}`)}
            </span>
          </button>
        ))}
      </div>
      <p className="mb-4 rounded-2xl bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-dim border border-line">
        {L(lang, product.noteAr, product.noteEn)}
      </p>

      {/* ---------- the chart ---------- */}
      <section aria-label={L(lang, "منحنى العرض والطلب", "The supply and demand chart")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang,
            `رسم العرض والطلب لـ${product.nameAr}: سعر التوازن حوالي ${Math.round(m.eqPrice)} جنيه وكمية التوازن ${m.eqQty}، وسعرك الحالي ${price} جنيه وطلب الزباين عنده ${m.demand}`,
            `Supply and demand chart for ${product.nameEn}: equilibrium price about ${Math.round(m.eqPrice)} EGP and quantity ${m.eqQty}; your price is ${price} EGP with demand ${m.demand}`)}>
          <defs>
            <clipPath id="marketClip"><rect x={PL} y={PT} width={W - PL - PR} height={H - PT - PB} /></clipPath>
          </defs>
          {/* gridlines */}
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f} opacity={0.5}>
              <line x1={PL} y1={yOf(pMax * f)} x2={W - PR} y2={yOf(pMax * f)} stroke="var(--border)" strokeWidth={0.7} />
              <line x1={xOf(qMax * f)} y1={PT} x2={xOf(qMax * f)} y2={H - PB} stroke="var(--border)" strokeWidth={0.7} />
              <text x={PL - 5} y={yOf(pMax * f) + 3} fontSize={8.5} fill="var(--dim)" textAnchor="end">{Math.round(pMax * f)}</text>
              <text x={xOf(qMax * f)} y={H - PB + 12} fontSize={8.5} fill="var(--dim)" textAnchor="middle">{Math.round(qMax * f)}</text>
            </g>
          ))}
          {/* axes */}
          <line x1={PL} y1={PT} x2={PL} y2={H - PB} stroke="var(--dim)" strokeWidth={1.2} />
          <line x1={PL} y1={H - PB} x2={W - PR} y2={H - PB} stroke="var(--dim)" strokeWidth={1.2} />
          <text x={10} y={PT + 4} fontSize={9.5} fontWeight={700} fill="var(--dim)">{L(lang, "السعر (ج)", "Price (EGP)")}</text>
          <text x={W - PR} y={H - 6} fontSize={9.5} fontWeight={700} fill="var(--dim)" textAnchor="end">{L(lang, "الكمية", "Quantity")}</text>

          <g clipPath="url(#marketClip)">
            {/* student's quantity: the amount actually sold shaded */}
            <rect x={xOf(0)} y={yOf(price)} width={Math.max(0, xOf(m.sold) - xOf(0))} height={Math.max(0, (H - PB) - yOf(price))}
              fill="var(--accent)" opacity={0.14} />
            {/* equilibrium guides */}
            <line x1={PL} y1={yOf(m.eqPrice)} x2={xOf(m.eqQty)} y2={yOf(m.eqPrice)} stroke="var(--gold)" strokeWidth={1.2} strokeDasharray="4 3" />
            <line x1={xOf(m.eqQty)} y1={yOf(m.eqPrice)} x2={xOf(m.eqQty)} y2={H - PB} stroke="var(--gold)" strokeWidth={1.2} strokeDasharray="4 3" />
            {/* student's price & quantity lines */}
            <line x1={PL} y1={yOf(price)} x2={W - PR} y2={yOf(price)} stroke="var(--accent)" strokeWidth={1.6} />
            <line x1={xOf(qty)} y1={PT} x2={xOf(qty)} y2={H - PB} stroke="var(--accent)" strokeWidth={1.4} strokeDasharray="6 3" />
            {/* curves */}
            <line x1={demandLine[0]} y1={demandLine[1]} x2={demandLine[2]} y2={demandLine[3]} stroke="#c0392b" strokeWidth={2.6} strokeLinecap="round" />
            <line x1={supplyLine[0]} y1={supplyLine[1]} x2={supplyLine[2]} y2={supplyLine[3]} stroke="#2471a3" strokeWidth={2.6} strokeLinecap="round" />
            {/* demand point at student's price */}
            <circle cx={xOf(m.demand)} cy={yOf(price)} r={5} fill="#c0392b" stroke="#fff" strokeWidth={1.6} />
            {/* equilibrium point */}
            <circle cx={xOf(m.eqQty)} cy={yOf(m.eqPrice)} r={5.5} fill="var(--gold)" stroke="#fff" strokeWidth={1.6} />
          </g>
          {/* curve labels */}
          <text x={Math.min(W - PR - 4, xOf(Math.max(0, aAdj - product.b * pMax * 0.92)))} y={yOf(pMax * 0.92) - 5} fontSize={11} fontWeight={800} fill="#c0392b" textAnchor="end">{L(lang, "الطلب", "Demand")}</text>
          <text x={Math.min(W - PR - 4, xOf(Math.max(0, -product.c + product.d * pMax * 0.9)))} y={yOf(pMax * 0.9) - 5} fontSize={11} fontWeight={800} fill="#2471a3" textAnchor="end">{L(lang, "العرض", "Supply")}</text>
          <text x={xOf(m.eqQty)} y={yOf(m.eqPrice) - 9} fontSize={9.5} fontWeight={800} fill="var(--gold)" textAnchor="middle">{L(lang, "التوازن", "Equilibrium")}</text>
          <text x={W - PR - 3} y={yOf(price) - 5} fontSize={9.5} fontWeight={800} fill="var(--accent)" textAnchor="end">{L(lang, "سعرك", "Your price")}</text>
        </svg>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[11px] font-bold text-dim">
          <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-5 rounded" style={{ background: "#c0392b" }} />{L(lang, "منحنى الطلب: سعر أعلى = زباين أقل", "Demand: higher price = fewer customers")}</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-5 rounded" style={{ background: "#2471a3" }} />{L(lang, "منحنى العرض: سعر أعلى = معروض أكتر", "Supply: higher price = more offered")}</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "var(--gold)" }} />{L(lang, `التوازن: ${Math.round(m.eqPrice)} ج × ${m.eqQty}`, `Equilibrium: ${Math.round(m.eqPrice)} EGP × ${m.eqQty}`)}</span>
        </div>
      </section>

      {/* ---------- day event ---------- */}
      <h2 className="mb-2 mt-5 font-display text-base font-bold text-ink">{L(lang, "ظروف اليوم", "Today's conditions")}</h2>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "حدث اليوم", "Today's event")}>
        {EVENTS.map((e) => (
          <button key={e.id} type="button" onClick={() => { setEventId(e.id); setVerdict("none"); }} aria-pressed={event.id === e.id}
            className={`rounded-2xl border px-3 py-2.5 text-start text-sm font-bold transition ${event.id === e.id ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
            {L(lang, e.nameAr, e.nameEn)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">{L(lang, event.descAr, event.descEn)}</p>

      {/* ---------- controls ---------- */}
      <section aria-label={L(lang, "قراراتك", "Your decisions")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-ink">
          <Scale className="h-5 w-5 text-accent" />
          {L(lang, "قراراتك النهاردة", "Your decisions today")}
        </h2>
        <div className="grid gap-4">
          {sliderRow(
            L(lang, `سعر بيع ${product.unitAr} ${product.nameAr}`, `Selling price per ${product.unitEn} of ${product.nameEn.toLowerCase()}`),
            `${price} ${L(lang, "جنيه", "EGP")}`,
            product.minPrice, product.maxPrice, product.maxPrice - product.minPrice > 100 ? 5 : 1, price, (n) => { setPrice(n); setVerdict("none"); },
            L(lang, "سعر البيع", "Selling price"),
          )}
          {sliderRow(
            L(lang, "الكمية اللي هتنتجها / تخزّنها", "Quantity you produce / stock"),
            `${qty} ${L(lang, product.unitAr, product.unitEn)}`,
            product.minQty, product.maxQty, product.maxQty - product.minQty > 200 ? 10 : 5, qty, (n) => { setQty(n); setVerdict("none"); },
            L(lang, "كمية الإنتاج", "Production quantity"),
          )}
        </div>
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold text-dim">{L(lang, "جرّب أوضاع الكتاب الجاهزة:", "Try the ready textbook positions:")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setPrice(Math.max(product.minPrice, Math.round(m.eqPrice) - Math.max(2, Math.round(m.eqPrice * 0.2)))); setQty(m.eqQty); }}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
              <TrendingDown className="h-3.5 w-3.5" />{L(lang, "سعر منخفض", "Low price")}
            </button>
            <button type="button" onClick={() => { setPrice(Math.round(m.eqPrice)); setQty(m.eqQty); }}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
              <Scale className="h-3.5 w-3.5" />{L(lang, "سعر التوازن", "Equilibrium price")}
            </button>
            <button type="button" onClick={() => { setPrice(Math.min(product.maxPrice, Math.round(m.eqPrice) + Math.max(2, Math.round(m.eqPrice * 0.25)))); setQty(m.eqQty); }}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
              <TrendingUp className="h-3.5 w-3.5" />{L(lang, "سعر مرتفع", "High price")}
            </button>
          </div>
        </div>
      </section>

      {/* ---------- the day's accounts ---------- */}
      <section aria-label={L(lang, "حسابات اليوم", "The day's accounts")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <ShoppingCart className="h-5 w-5 text-accent" />
          {L(lang, "حسابات اليوم — البيع والربح", "Today's accounts — sales & profit")}
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {statCard(L(lang, "طلب الزباين عند سعرك", "Customer demand at your price"), `${fmtNum(m.demand)} ${L(lang, product.unitAr, product.unitEn)}`)}
          {statCard(L(lang, "اللي أنتجته / خزّنته", "You produced / stocked"), `${fmtNum(qty)} ${L(lang, product.unitAr, product.unitEn)}`)}
          {statCard(L(lang, "اللي اتباع فعلًا", "Actually sold"), `${fmtNum(m.sold)} ${L(lang, product.unitAr, product.unitEn)}`, "var(--accent)")}
          {statCard(L(lang, "الإيراد (المبيعات)", "Revenue (sales)"), fmtEGP(m.revenue))}
          {statCard(L(lang, "التكلفة الكلية", "Total cost"), fmtEGP(m.totalCost))}
          {statCard(
            L(lang, "الربح", "Profit"),
            fmtEGP(m.profit),
            m.profit > 0 ? "var(--good)" : m.profit < 0 ? "var(--bad)" : "var(--text)",
          )}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-dim">
          {L(lang,
            `التكلفة = ${fmtNum(qty)} × ${product.cost} ج تكلفة الوحدة + ${fmtNum(product.fixed)} ج مصاريف ثابتة · الربح = الإيراد − التكلفة · نسبة البيع من إنتاجك: ${Math.round(m.sellThrough * 100)}٪`,
            `Cost = ${fmtNum(qty)} × ${product.cost} EGP unit cost + ${fmtNum(product.fixed)} EGP fixed · Profit = revenue − cost · Sell-through: ${Math.round(m.sellThrough * 100)}% of your stock`)}
        </p>

        {/* balance verdict */}
        {balance === "balanced" && (
          <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
            <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            {L(lang,
              "توازن تام! بضاعتك خلصت بالضبط على قد طلب الزباين — لا فاقد بياكل ربحك ولا زبون مشي فاضي. ده أنجح وضع في السوق.",
              "Perfect balance! Your stock ran out exactly at the customers' demand — no waste eating your profit and no customer left empty-handed. That is the market's sweet spot.")}
          </p>
        )}
        {balance === "surplus" && (
          <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl bg-badsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-bad">
            <Package className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            {L(lang,
              `فائض: فضل عندك ${fmtNum(m.leftover)} ${product.unitAr} متباعش، واتدفعت تكلفتهم (${fmtEGP(m.leftover * product.cost)}) من غير إيراد. جرّب تقلل الكمية أو تخفض السعر شوية عشان الطلب يزيد.`,
              `Surplus: ${fmtNum(m.leftover)} ${product.unitEn} left unsold, and you paid their cost (${fmtEGP(m.leftover * product.cost)}) with no revenue against it. Try stocking less, or lowering the price a little so demand rises.`)}
          </p>
        )}
        {balance === "shortage" && (
          <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl bg-goldsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-gold">
            <TrendingUp className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            {L(lang,
              `نقص: ${fmtNum(m.lostSales)} زبون كانوا عايزين يشتروا وملقوش بضاعة — بيع ضاع عليك قيمته ${fmtEGP(m.lostSales * price)}. جرّب تزود الكمية، أو ارفع السعر شوية فتكسب أكتر من نفس البضاعة.`,
              `Shortage: ${fmtNum(m.lostSales)} customers wanted to buy and found nothing — lost sales worth ${fmtEGP(m.lostSales * price)}. Try stocking more, or raising the price a little to earn more from the same stock.`)}
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-accentsoft px-3 py-2.5 text-xs leading-relaxed text-accent">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>{L(lang, "مرونة الطلب: ", "Demand elasticity: ")}</strong>
            {L(lang, product.elasticAr, product.elasticEn)}
          </span>
        </p>
      </section>

      {/* ---------- golden market challenge ---------- */}
      <section aria-label={L(lang, "تحدي السوق الذهبي", "The golden market challenge")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Target className="h-5 w-5 text-gold" />
          {L(lang, "تحدي السوق الذهبي", "The Golden Market Challenge")}
        </h2>
        <p className="mt-2 rounded-2xl bg-goldsoft px-3 py-2.5 font-display text-sm font-bold leading-relaxed text-gold">
          {L(lang, target.labelAr, target.labelEn)}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang, "المنتج المطلوب: ", "Required product: ")}
          <strong className="text-ink">{L(lang, targetProduct.nameAr, targetProduct.nameEn)}</strong>
          {" — "}{L(lang, target.hintAr, target.hintEn)}
        </p>
        {product.id !== target.productId && (
          <button type="button" onClick={goToTargetProduct}
            className="mt-2.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink">
            {L(lang, `روّح لمنتج ${targetProduct.nameAr}`, `Switch to ${targetProduct.nameEn}`)}
          </button>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-accentsoft px-2.5 py-1 text-accent">
            {L(lang, `نقاطك: ${score}`, `Your score: ${score}`)} · {L(lang, `أيام ذهبية: ${wins}`, `Golden days: ${wins}`)}
          </span>
          {best > 0 && (
            <span className="flex items-center gap-1 text-gold">
              <Trophy className="h-3.5 w-3.5" />
              {L(lang, `الأفضل: ${best}`, `Best: ${best}`)}
            </span>
          )}
        </div>
        {verdict === "win" ? (
          <div className="pop-in mt-3 text-center">
            <Trophy className="mx-auto h-9 w-9 text-gold" />
            <p className="mt-1.5 font-display text-base font-bold text-ink">
              {L(lang, "يوم ذهبي في السوق! +١٠٠ نقطة", "A golden day at the market! +100 points")}
            </p>
            <button type="button" onClick={nextTarget}
              className="mt-2.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "هدف جديد", "New target")}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={checkTarget}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                {L(lang, "تحقق من يومي", "Check my day")}
              </button>
              <button type="button" onClick={nextTarget}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                <RotateCcw className="h-4 w-4" />
                {L(lang, "هدف آخر", "Another target")}
              </button>
            </div>
            {verdict === "miss" && (
              <p className="pop-in mt-3 rounded-xl bg-badsoft px-3 py-2 text-xs font-bold leading-relaxed text-bad">
                {product.id !== target.productId
                  ? L(lang, `لسه — التحدي ده على منتج ${targetProduct.nameAr}. بدّل المنتج من فوق وجرّب.`, `Not yet — this challenge is about ${targetProduct.nameEn}. Switch the product above and try.`)
                  : L(lang,
                      `لسه مش كفاية: ربحك الحالي ${fmtEGP(m.profit)} وبعت ${fmtNum(m.sold)} وفضل ${fmtNum(m.leftover)} فاقد. قرّب من سعر التوازن (${Math.round(m.eqPrice)} ج) وكمية التوازن (${m.eqQty}) وعدّل خطوة خطوة.`,
                      `Not yet: your profit is ${fmtEGP(m.profit)}, you sold ${fmtNum(m.sold)} with ${fmtNum(m.leftover)} wasted. Get near the equilibrium price (${Math.round(m.eqPrice)} EGP) and quantity (${m.eqQty}) and adjust step by step.`)}
              </p>
            )}
          </>
        )}
      </section>

      {/* ---------- concepts ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <BadgeDollarSign className="h-5 w-5 text-accent" />
        {L(lang, "قوانين السوق", "The laws of the market")}
      </h2>
      <div className="grid gap-2.5">
        {[
          {
            tAr: "قانون الطلب: علاقة عكسية", tEn: "The law of demand: an inverse relation",
            bAr: "كل ما السعر يزيد، الكمية اللي الزباين عايزينها تقل — لأن الدخل ثابت والبدائل موجودة. وكل ما السعر ينزل، زباين جداد يدخلوا السوق واللي كان بيشتري واحدة يشتري اتنين. عشان كده منحنى الطلب مايل لتحت.",
            bEn: "The higher the price, the smaller the quantity customers want — incomes are fixed and substitutes exist. The lower the price, the more new customers enter and old ones buy more. That is why the demand curve slopes downward.",
          },
          {
            tAr: "قانون العرض: علاقة طردية", tEn: "The law of supply: a direct relation",
            bAr: "كل ما السعر يزيد، المنتجين والتجار يعرضوا كمية أكبر — لأن الربح المتوقع بيزيد وبيغطي تكلفة إنتاج وحدات إضافية أغلى. وكل ما السعر ينزل، بائعين بيخرجوا من السوق. عشان كده منحنى العرض طالع لفوق.",
            bEn: "The higher the price, the larger the quantity producers and traders offer — the expected profit grows and covers the cost of extra, pricier units. The lower the price, the more sellers leave the market. That is why the supply curve slopes upward.",
          },
          {
            tAr: "التوازن والفائض والنقص", tEn: "Equilibrium, surplus and shortage",
            bAr: "التوازن هو نقطة تقاطع المنحنيين: المطلوب = المعروض. فوقه بيحصل فائض (بضاعة راكدة) فالبائعين يخفضوا السعر، وتحته بيحصل نقص (زباين أكتر من البضاعة) فالسعر يعلى — والسوق بيدفع نفسه ناحية التوازن دايمًا.",
            bEn: "Equilibrium is where the two curves cross: demanded = supplied. Above it there is a surplus (dead stock) so sellers cut the price; below it a shortage (more customers than goods) so the price rises — the market always pushes itself toward equilibrium.",
          },
          {
            tAr: "الربح مش هو الإيراد", tEn: "Profit is not revenue",
            bAr: "الإيراد = اللي اتباع × السعر، لكن الربح = الإيراد − كل التكلفة (تكلفة كل وحدة أنتجتها حتى اللي متباعش + المصاريف الثابتة). محل بيبيع كتير ممكن يخسر لو بيكلّف نفسه فاقد كبير أو سعره أقل من تكلفته.",
            bEn: "Revenue = units sold × price, but profit = revenue − all costs (the cost of every unit produced, even unsold ones, plus fixed costs). A shop can sell a lot and still lose if it wastes stock or prices below cost.",
          },
        ].map((c) => (
          <div key={c.tEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="font-display text-sm font-bold text-ink">{L(lang, c.tAr, c.tEn)}</p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, c.bAr, c.bEn)}</p>
          </div>
        ))}
      </div>

      {/* ---------- quiz ---------- */}
      <section aria-label={L(lang, "اختبار سريع", "Quick quiz")}
        className="mt-6 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Check className="h-5 w-5 text-accent" />
          {L(lang, "اختبار سريع", "Quick quiz")}
          {!quizDone && (
            <span className="ms-auto rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
              {quizIdx + 1} / {QUIZ.length}
            </span>
          )}
        </h2>
        {quizDone ? (
          <div className="pop-in mt-3 text-center">
            <Trophy className="mx-auto h-9 w-9 text-gold" />
            <p className="mt-1.5 font-display text-base font-bold text-ink">
              {L(lang, `جبت ${quizScore} من ${QUIZ.length}`, `You scored ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "علامة كاملة — بقيت فاهم السوق زي التجار الشاطرين!", "A perfect score — you understand the market like a smart trader!")
                : quizScore >= 3
                  ? L(lang, "كويس جدًا — ارجع للمحاكاة وجرّب المواقف اللي غلطت فيها بنفسك.", "Very good — go back to the simulation and try the situations you missed, hands-on.")
                  : L(lang, "ارجع للمحاكاة وحرّك السعر فوق التوازن وتحته، وراقب الفائض والنقص والربح — وهتلاقي الإجابات.", "Return to the simulation, move the price above and below equilibrium, and watch the surplus, shortage and profit — the answers are there.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-3 font-display text-base font-bold leading-relaxed text-ink">
              {L(lang, quizQ.qAr, quizQ.qEn)}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((op, i) => {
                const picked = quizPicked === i;
                const correct = i === quizQ.answer;
                const show = quizPicked !== null;
                return (
                  <button key={i} type="button" onClick={() => pickAnswer(i)} disabled={show}
                    className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      show && correct
                        ? "border-good bg-goodsoft text-good"
                        : show && picked
                          ? "border-bad bg-badsoft text-bad"
                          : "border-line bg-surface text-ink"
                    }`}>
                    <span className="flex-1">{op}</span>
                    {show && correct && <Check className="h-4 w-4 shrink-0" />}
                    {show && picked && !correct && <X className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null && (
              <>
                <p className={`pop-in mt-3 rounded-xl px-3 py-2 text-xs font-bold leading-relaxed ${quizPicked === quizQ.answer ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
                  {L(lang, quizQ.whyAr, quizQ.whyEn)}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
