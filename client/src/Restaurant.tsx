// محاكاة إدارة مطعم — the restaurant management simulation.
// (Life-skills queue #5 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// You run a small Egyptian restaurant day by day: set the menu
// (8 dishes, each with an illustrative ingredient cost in wholesale stock
// units, a reference price, a popularity weight and its own price
// elasticity), hire chefs and waiters (capacity vs wages), buy
// ingredient stock (perishable — 2% of what is left spoils every
// night), and spend on marketing with diminishing returns. Each
// simulated day, demand reacts to your prices, your reputation
// (built from customer satisfaction), the weekend, marketing and
// random events (match day, rain, a new competitor, supplier price
// changes); service is capped by kitchen capacity, waiter capacity
// and the stock on hand, so queues and stockouts visibly cost
// satisfaction, and satisfaction feeds tomorrow's demand. The daily
// report breaks revenue down against ingredient cost, wages, rent,
// marketing and waste, so profit is earned — or lost — for reasons
// the student can see and fix. Six learn cards, six challenges and
// an 8-question final quiz paying real account points through
// recordChallengeResult (kind "restaurant", 2 points per correct
// answer). The restaurant and progress persist on the device;
// finishing all six challenges earns the «مدير مطعم محترف»
// (Master Restaurateur) badge. All prices and costs are invented
// teaching examples — no real money is involved.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, CalendarDays, Check, ChefHat, ChevronLeft,
ChevronRight, FastForward, GraduationCap, Megaphone, Moon,
Package, Receipt, RotateCcw, ShieldCheck, Star, Sun, Target,
TrendingUp, Trophy, Users, UtensilsCrossed, Wallet, X,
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
const fmtPct = (lang: Lang, pct: number) => {
  const s = pct.toFixed(0);
  return lang === "ar" ? `${arDigits(s)}٪` : `${s}%`;
};

// ------------------------------------------------------------------
// The menu and the restaurant's economics.
// ------------------------------------------------------------------
interface Dish {
  id: string; ar: string; en: string;
  refPrice: number;   // the price customers expect to pay
  units: number;      // wholesale stock units per serving
  popularity: number; // share of demand at reference prices (of 100)
  elasticity: number; // how hard demand falls when the price rises
}
const DISHES: Dish[] = [
  { id: "koshary", ar: "كشري", en: "Koshary", refPrice: 70, units: 3, popularity: 20, elasticity: 1.35 },
  { id: "foul", ar: "فول وطعمية", en: "Foul & Taameya", refPrice: 50, units: 2, popularity: 16, elasticity: 1.45 },
  { id: "molokhia", ar: "ملوخية بالفراخ", en: "Molokhia with Chicken", refPrice: 140, units: 6, popularity: 12, elasticity: 1.15 },
  { id: "grill", ar: "مشويات مشكلة", en: "Mixed Grill", refPrice: 240, units: 10, popularity: 10, elasticity: 1.05 },
  { id: "pizza", ar: "بيتزا", en: "Pizza", refPrice: 130, units: 5, popularity: 14, elasticity: 1.25 },
  { id: "burger", ar: "برجر", en: "Burger", refPrice: 150, units: 6, popularity: 14, elasticity: 1.25 },
  { id: "salad", ar: "سلطة بلدي", en: "Baladi Salad", refPrice: 55, units: 2, popularity: 6, elasticity: 1.55 },
  { id: "dessert", ar: "حلو وعصير", en: "Dessert & Juice", refPrice: 75, units: 3, popularity: 8, elasticity: 1.45 },
];
const BASE_UNIT_PRICE = 10; // EGP per wholesale stock unit
const RENT = 3200;          // rent + utilities, per day
const CHEF_WAGE = 600;
const WAITER_WAGE = 350;
const CHEF_CAP = 55;        // servings one chef can cook per day
const WAITER_CAP = 45;      // customers one waiter serves comfortably
const WAITER_HARD = 70;     // absolute cap per waiter (long queues)
const SPOILAGE = 0.02;      // share of leftover stock wasted nightly
const START_CASH = 50_000;

interface DayReport {
  day: number; demand: number; served: number; lost: number;
  revenue: number; cogs: number; wages: number; marketing: number;
  wasteUnits: number; wasteCost: number; profit: number;
  satisfaction: number; weekend: boolean;
  eventAr: string; eventEn: string;
}
interface SimState {
  day: number; cash: number;
  stock: number; stockValue: number; unitPrice: number;
  reputation: number;
  prices: Record<string, number>;
  enabled: Record<string, boolean>;
  chefs: number; waiters: number; marketing: number;
  autoRestock: boolean;
  cumProfit: number; cumServed: number; cumWaste: number;
  history: { day: number; profit: number; served: number; satisfaction: number }[];
  last: DayReport | null;
}
function freshSim(): SimState {
  const prices: Record<string, number> = {};
  const enabled: Record<string, boolean> = {};
  for (const d of DISHES) { prices[d.id] = d.refPrice; enabled[d.id] = true; }
  return {
    day: 1, cash: START_CASH,
    stock: 2500, stockValue: 2500 * BASE_UNIT_PRICE, unitPrice: BASE_UNIT_PRICE,
    reputation: 70, prices, enabled,
    chefs: 2, waiters: 3, marketing: 0, autoRestock: true,
    cumProfit: 0, cumServed: 0, cumWaste: 0,
    history: [], last: null,
  };
}
const SIM_KEY = "emtehanak-restaurant-sim-v1";
function loadSim(): SimState {
  try {
    const raw = localStorage.getItem(SIM_KEY);
    if (!raw) return freshSim();
    const p = JSON.parse(raw) as Partial<SimState>;
    const base = freshSim();
    if (typeof p.day !== "number" || typeof p.cash !== "number" ||
        typeof p.stock !== "number" || !p.prices || !p.enabled) return base;
    return {
      ...base, ...p,
      prices: { ...base.prices, ...p.prices },
      enabled: { ...base.enabled, ...p.enabled },
      history: Array.isArray(p.history) ? p.history.slice(-30) : [],
      last: p.last ?? null,
    };
  } catch {
    return freshSim();
  }
}

// Random daily events: each one genuinely moves demand or the
// wholesale unit price on the day it lands.
interface RestEvent {
  ar: string; en: string;
  demandMult: number;
  unitPriceMult?: number;
}
const EVENTS: RestEvent[] = [
  { ar: "يوم ماتش كبير! الناس نزلت تتفرج وتاكل بره — الطلب زاد.", en: "Big match day! People went out to watch and eat — demand is up.", demandMult: 1.3 },
  { ar: "مطرة شديدة خلّت الناس قاعدة في البيت — الطلب قلّ.", en: "Heavy rain kept people at home — demand is down.", demandMult: 0.8 },
  { ar: "مطعم جديد فتح جنبك وعمل عروض — جزء من زباينك راح يجربه.", en: "A new restaurant opened next door with offers — some of your customers went to try it.", demandMult: 0.85 },
  { ar: "مهرجان في الحي جاب زوار كتير للمنطقة — الطلب طار!", en: "A neighbourhood festival brought crowds to the area — demand soared!", demandMult: 1.4 },
  { ar: "المورّد رفع سعر الجملة — وحدة المخزون بقت أغلى.", en: "The supplier raised wholesale prices — stock units cost more now.", demandMult: 1, unitPriceMult: 1.2 },
  { ar: "المورّد عمل خصم على الجملة — وحدة المخزون بقت أرخص، فرصة تخزّن!", en: "The supplier discounted wholesale prices — stock units are cheaper, a chance to stock up!", demandMult: 1, unitPriceMult: 0.85 },
  { ar: "ناقد أكل مشهور كتب عن مطعمك كلام حلو — الزباين زادوا.", en: "A famous food critic praised your restaurant — more customers came.", demandMult: 1.2 },
];

/** The dish mix customers actually order at the current prices. */
function dishMix(sim: SimState) {
  const on = DISHES.filter((d) => sim.enabled[d.id]);
  const rows = on.map((d) => ({
    dish: d,
    weight: d.popularity * Math.pow(d.refPrice / (sim.prices[d.id] ?? d.refPrice), d.elasticity),
  }));
  const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
  const avgPrice = totalWeight > 0
    ? rows.reduce((s, r) => s + r.weight * (sim.prices[r.dish.id] ?? r.dish.refPrice), 0) / totalWeight
    : 0;
  const avgUnits = totalWeight > 0
    ? rows.reduce((s, r) => s + r.weight * r.dish.units, 0) / totalWeight
    : 0;
  const refAvg = DISHES.reduce((s, d) => s + d.popularity * d.refPrice, 0) / 100;
  return { on, rows, totalWeight, avgPrice, avgUnits, refAvg };
}

/** Run one simulated day; returns the next state (with the report). */
function runDay(sim: SimState): SimState {
  const mix = dishMix(sim);
  const weekend = sim.day % 7 === 5 || sim.day % 7 === 6; // Fri–Sat
  const event = Math.random() < 0.3
    ? EVENTS[Math.floor(Math.random() * EVENTS.length)] ?? null
    : null;
  const unitPrice = event?.unitPriceMult
    ? Math.min(16, Math.max(7, Math.round(sim.unitPrice * event.unitPriceMult * 10) / 10))
    : sim.unitPrice;

  // Optional auto-restock: top the stock back up to 2,500 units
  // whenever it falls below 1,000, as far as the cash allows — the
  // reorder-point habit every real kitchen runs on.
  let stock0 = sim.stock;
  let stockValue0 = sim.stockValue;
  let cash0 = sim.cash;
  if (sim.autoRestock && stock0 < 1000) {
    const buy = Math.max(0, Math.min(2500 - stock0, Math.floor(cash0 / unitPrice)));
    stock0 += buy;
    stockValue0 += buy * unitPrice;
    cash0 -= buy * unitPrice;
  }

  const attract = mix.totalWeight / 100; // 1.0 at reference prices, full menu
  const variety = 0.8 + 0.2 * (mix.on.length / DISHES.length);
  const repFactor = 0.45 + (sim.reputation / 100) * 0.85;
  const marketingFactor = 1 + 0.3 * (1 - Math.exp(-sim.marketing / 400));
  const demand = Math.max(0, Math.round(
    88 * attract * variety * repFactor * marketingFactor *
    (weekend ? 1.25 : 1) * (event?.demandMult ?? 1) *
    (0.9 + Math.random() * 0.2),
  ));

  const chefCap = sim.chefs * CHEF_CAP;
  const waiterCap = sim.waiters * WAITER_CAP;
  const stockServings = mix.avgUnits > 0 ? Math.floor(stock0 / mix.avgUnits) : 0;
  const served = Math.max(0, Math.min(demand, chefCap, sim.waiters * WAITER_HARD, stockServings));
  const lost = demand - served;

  const avgCost = stock0 > 0 ? stockValue0 / stock0 : unitPrice;
  const unitsUsed = served * mix.avgUnits;
  const cogs = unitsUsed * avgCost;
  let stock = stock0 - unitsUsed;
  let stockValue = stockValue0 - cogs;
  const wasteUnits = Math.round(stock * SPOILAGE);
  const wasteCost = wasteUnits * avgCost;
  stock -= wasteUnits;
  stockValue = Math.max(0, stockValue - wasteCost);

  const revenue = served * mix.avgPrice;
  const wages = sim.chefs * CHEF_WAGE + sim.waiters * WAITER_WAGE;
  const profit = revenue - cogs - wages - RENT - sim.marketing - wasteCost;
  const cash = cash0 + revenue - wages - RENT - sim.marketing;

  const priceRatio = mix.refAvg > 0 ? mix.avgPrice / mix.refAvg : 1;
  let satisfaction = 84 + (1 - priceRatio) * 55;
  if (mix.on.length >= 7) satisfaction += 3;
  if (mix.on.length <= 3) satisfaction -= 6;
  if (waiterCap >= demand * 1.1 && demand > 0) satisfaction += 3;
  if (demand > waiterCap && waiterCap > 0) {
    satisfaction -= Math.min(18, ((demand - waiterCap) / waiterCap) * 30);
  }
  if (lost > demand * 0.02) satisfaction -= 8;
  satisfaction = Math.round(Math.max(5, Math.min(99, satisfaction + (Math.random() * 6 - 3))));
  const reputation = Math.round((sim.reputation + (satisfaction - sim.reputation) * 0.25) * 10) / 10;

  const report: DayReport = {
    day: sim.day, demand, served, lost,
    revenue: Math.round(revenue), cogs: Math.round(cogs), wages,
    marketing: sim.marketing,
    wasteUnits, wasteCost: Math.round(wasteCost),
    profit: Math.round(profit), satisfaction, weekend,
    eventAr: event?.ar ?? "", eventEn: event?.en ?? "",
  };
  return {
    ...sim,
    day: sim.day + 1, cash: Math.round(cash),
    stock: Math.round(stock), stockValue: Math.round(stockValue),
    unitPrice, reputation,
    cumProfit: sim.cumProfit + report.profit,
    cumServed: sim.cumServed + served,
    cumWaste: sim.cumWaste + wasteUnits,
    history: [...sim.history, {
      day: sim.day, profit: report.profit, served, satisfaction,
    }].slice(-30),
    last: report,
  };
}

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface RestStore {
  profitDay: boolean;
  happyDay: boolean;
  served500: boolean;
  bigProfit: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-restaurant-v1";
const EMPTY_STORE: RestStore = {
  profitDay: false, happyDay: false, served500: false,
  bigProfit: false, cardsRead: [], quizBest: 0,
};
function loadStore(): RestStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<RestStore>;
    return {
      profitDay: p.profitDay === true,
      happyDay: p.happyDay === true,
      served500: p.served500 === true,
      bigProfit: p.bigProfit === true,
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
function saveStore(s: RestStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: RestStore) => boolean;
  progress: (s: RestStore, sim: SimState) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "profit-day",
    ar: "حقّق أول يوم ربح: إيراد اليوم يغطي المكونات والأجور والإيجار والتسويق والهالك ويفيض",
    en: "Earn your first profitable day: revenue covers ingredients, wages, rent, marketing and waste, with something left over",
    done: (s) => s.profitDay,
    progress: (s) => (s.profitDay ? "1/1" : "0/1"),
  },
  {
    id: "served-500",
    ar: "اخدم ٥٠٠ زبون في المجموع منذ افتتاح المطعم",
    en: "Serve 500 customers in total since opening",
    done: (s) => s.served500,
    progress: (_s, sim) => `${Math.min(sim.cumServed, 500)}/500`,
  },
  {
    id: "happy-day",
    ar: "يوم سعيد: رضا الزباين ٩٠٪ أو أكثر وانت خادم ٩٠ زبون على الأقل في نفس اليوم",
    en: "A happy day: customer satisfaction of 90% or more while serving at least 90 customers the same day",
    done: (s) => s.happyDay,
    progress: (s) => (s.happyDay ? "1/1" : "0/1"),
  },
  {
    id: "big-profit",
    ar: "اجمع ربحًا تراكميًا ٢٠٬٠٠٠ جنيه منذ الافتتاح",
    en: "Accumulate 20,000 EGP of total profit since opening",
    done: (s) => s.bigProfit,
    progress: (_s, sim) => `${Math.max(0, Math.min(sim.cumProfit, 20000))}/20000`,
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

// ------------------------------------------------------------------
// Station 1: the trading day — dashboard, report, history.
// ------------------------------------------------------------------
function DayStation({ lang, sim, setSim }: {
  lang: Lang; sim: SimState;
  setSim: (fn: (s: SimState) => SimState) => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const last = sim.last;
  const maxAbs = Math.max(1, ...sim.history.map((h) => Math.abs(h.profit)));
  const stars = Math.round(sim.reputation / 20);

  return (
    <StationShell icon={<CalendarDays className="h-5 w-5" />}
      title={L(lang, "يوم في المطعم", "A Day at the Restaurant")}>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "اليوم", "Day")} value={fmtNum(lang, sim.day)} />
        <StatCard label={L(lang, "الكاش", "Cash")}
          value={fmtEGP(lang, sim.cash)}
          color={sim.cash < 0 ? "var(--bad)" : undefined} />
        <StatCard label={L(lang, "المخزون (وحدة)", "Stock (units)")}
          value={fmtNum(lang, sim.stock)}
          color={sim.stock < 700 ? "var(--bad)" : undefined} />
        <StatCard label={L(lang, "سمعة المطعم", "Reputation")}
          value={`${"★".repeat(stars)}${"☆".repeat(5 - stars)} ${fmtPct(lang, sim.reputation)}`} />
      </div>
      {sim.cash < 0 && (
        <p className="mt-2 rounded-2xl px-3 py-2 text-sm font-bold" role="status"
          style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          {L(lang,
            "الكاش بقى بالسالب! راجع أسعارك ومصاريفك بسرعة قبل ما المطعم يقفل.",
            "Your cash is negative! Review your prices and costs quickly before the restaurant closes.")}
        </p>
      )}
      {sim.stock < 700 && !sim.autoRestock && (
        <p className="mt-2 rounded-2xl px-3 py-2 text-sm font-bold" role="status"
          style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          {L(lang,
            "المخزون بيخلص — اشتري مكونات من محطة العمالة والمخزون قبل ما الزباين يمشوا جعانين.",
            "Stock is running low — buy ingredients in the Staff & Inventory station before customers leave hungry.")}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setSim((s) => runDay(s))}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white">
          <ChefHat className="h-5 w-5" />
          {L(lang, "افتح يوم جديد", "Open a new day")}
        </button>
        <button type="button"
          onClick={() => setSim((s) => {
            let next = s;
            for (let i = 0; i < 7; i++) next = runDay(next);
            return next;
          })}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-accent px-3 font-display font-bold text-accent">
          <FastForward className="h-5 w-5" />
          {L(lang, "عدّي أسبوع", "Advance a week")}
        </button>
      </div>

      {last ? (
        <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5" key={last.day}>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-sm font-black text-ink">
            <Receipt className="h-4 w-4 text-accent" />
            {L(lang, `تقرير اليوم ${fmtNum(lang, last.day)}`, `Day ${last.day} report`)}
            {last.weekend && (
              <span className="rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-bold text-accent">
                {L(lang, "ويك إند", "Weekend")}
              </span>
            )}
            <span className="ms-auto" style={{ color: last.profit >= 0 ? "var(--good)" : "var(--bad)" }}>
              {last.profit >= 0 ? "+" : "−"}{fmtEGP(lang, Math.abs(last.profit))}
            </span>
          </p>
          {(last.eventAr || last.eventEn) && (
            <p className="mt-1.5 rounded-xl bg-accentsoft px-2.5 py-1.5 text-xs font-bold leading-relaxed text-accent">
              {L(lang, last.eventAr, last.eventEn)}
            </p>
          )}
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "زباين عايزين ياكلوا", "Customers who came")}</dt>
              <dd className="font-bold text-ink">{fmtNum(lang, last.demand)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "اتخدموا فعلًا", "Actually served")}</dt>
              <dd className="font-bold text-ink">{fmtNum(lang, last.served)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "مشيوا من غير أكل", "Left unserved")}</dt>
              <dd className="font-bold" style={{ color: last.lost > 0 ? "var(--bad)" : "var(--text)" }}>
                {fmtNum(lang, last.lost)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "رضا الزباين", "Satisfaction")}</dt>
              <dd className="font-bold text-ink">{fmtPct(lang, last.satisfaction)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "الإيراد", "Revenue")}</dt>
              <dd className="font-bold" style={{ color: "var(--good)" }}>{fmtEGP(lang, last.revenue)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "تكلفة المكونات", "Ingredient cost")}</dt>
              <dd className="font-bold text-ink">−{fmtEGP(lang, last.cogs)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "الأجور", "Wages")}</dt>
              <dd className="font-bold text-ink">−{fmtEGP(lang, last.wages)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "الإيجار والمرافق", "Rent & utilities")}</dt>
              <dd className="font-bold text-ink">−{fmtEGP(lang, RENT)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">{L(lang, "التسويق", "Marketing")}</dt>
              <dd className="font-bold text-ink">−{fmtEGP(lang, last.marketing)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-dim">
                {L(lang, `هالك المخزون (${fmtNum(lang, last.wasteUnits)} وحدة)`,
                  `Spoiled stock (${last.wasteUnits} units)`)}
              </dt>
              <dd className="font-bold text-ink">−{fmtEGP(lang, last.wasteCost)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs leading-relaxed text-dim">
            {last.lost > 0
              ? L(lang,
                  "في زباين مشيوا من غير ما ياكلوا: يا المطبخ أو الويترز مش مكفيين، يا المخزون خلص. زوّد عمالة أو مخزون وشوف الفرق.",
                  "Some customers left unserved: either the kitchen or waiters couldn't keep up, or stock ran out. Add staff or stock and watch the difference.")
              : last.profit < 0
                ? L(lang,
                    "اليوم خسران: قارن الإيراد بالمصاريف فوق — أسعار واطية؟ عمالة زيادة؟ تسويق غالي؟ عدّل حاجة واحدة وجرّب تاني.",
                    "A losing day: compare revenue with the costs above — prices too low? too many staff? pricey marketing? Change one thing and try again.")
                : L(lang,
                    "يوم ربحان! جرّب تزود التسويق شوية أو ترفع سعر طبق واحد وتشوف الربح ورضا الزباين بيتحركوا إزاي.",
                    "A profitable day! Try a little more marketing, or raise one dish's price, and watch profit and satisfaction move.")}
          </p>
        </div>
      ) : (
        <p className="mt-3 rounded-2xl border border-line bg-bg p-3.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "مطعمك جاهز: منيو بأسعار مرجعية، شيفين و٣ ويترز، ومخزون ٢٬٥٠٠ وحدة. دوس «افتح يوم جديد» وشوف أول تقرير، وبعدين عدّل الأسعار والعمالة والمخزون على مزاجك.",
            "Your restaurant is ready: a menu at reference prices, 2 chefs and 3 waiters, and 2,500 units of stock. Tap “Open a new day” for your first report, then tune prices, staff and stock as you like.")}
        </p>
      )}

      {sim.history.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-bold text-dim">
            {L(lang, "ربح كل يوم (آخر أيام)", "Daily profit (recent days)")}
          </p>
          <div className="mt-1.5 flex h-20 items-end gap-1" dir="ltr" aria-hidden="true">
            {sim.history.slice(-14).map((h) => (
              <div key={h.day} className="flex flex-1 flex-col items-center justify-end gap-1">
                <div className="w-full rounded-t-md"
                  style={{
                    height: `${Math.max(6, (Math.abs(h.profit) / maxAbs) * 56)}px`,
                    background: h.profit >= 0 ? "var(--good)" : "var(--bad)",
                  }} />
                <span className="text-[9px] font-bold text-dim">{h.day}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span>{L(lang, "الربح التراكمي", "Total profit")}: {fmtEGP(lang, sim.cumProfit)}</span>
            <span>{L(lang, "زباين اتخدموا", "Customers served")}: {fmtNum(lang, sim.cumServed)}</span>
            <span>{L(lang, "وحدات هالكة", "Spoiled units")}: {fmtNum(lang, sim.cumWaste)}</span>
          </p>
        </div>
      )}

      <button type="button"
        onClick={() => {
          if (confirmReset) { setSim(() => freshSim()); setConfirmReset(false); }
          else setConfirmReset(true);
        }}
        className="mt-3 flex min-h-10 items-center gap-1.5 text-xs font-bold text-dim">
        <RotateCcw className="h-3.5 w-3.5" />
        {confirmReset
          ? L(lang, "متأكد؟ دوس تاني عشان تقفل وتفتح مطعم جديد من الصفر",
              "Sure? Tap again to close and reopen a brand-new restaurant")
          : L(lang, "ابدأ مطعم جديد من الصفر", "Start a new restaurant from scratch")}
      </button>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2: menu & prices.
// ------------------------------------------------------------------
function MenuStation({ lang, sim, setSim }: {
  lang: Lang; sim: SimState;
  setSim: (fn: (s: SimState) => SimState) => void;
}) {
  const mix = dishMix(sim);
  return (
    <StationShell icon={<UtensilsCrossed className="h-5 w-5" />}
      title={L(lang, "المنيو والأسعار", "Menu & Prices")}>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل طبق له تكلفة مكونات تقريبية وسعر مرجعي زباينك متوقعينه. ارفع السعر تكسب أكتر من كل طبق بس زباين أقل هيطلبوه، ووطّيه يجيلك زباين أكتر بهامش أرفع. شيل طبق من المنيو لو مش بيكسب، بس التنويع بيفرّح الزباين.",
          "Every dish has an illustrative ingredient cost and a reference price your customers expect. Raise the price and you earn more per dish but fewer order it; lower it and more customers come on a thinner margin. Drop a dish that doesn't earn — but variety makes customers happy.")}
      </p>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {DISHES.map((d) => {
          const price = sim.prices[d.id] ?? d.refPrice;
          const on = sim.enabled[d.id] === true;
          const cost = d.units * sim.unitPrice;
          const margin = price - cost;
          const foodPct = price > 0 ? (cost / price) * 100 : 0;
          const setPrice = (p: number) => setSim((s) => ({
            ...s, prices: { ...s.prices, [d.id]: Math.min(500, Math.max(15, p)) },
          }));
          return (
            <div key={d.id}
              className="rounded-2xl border border-line bg-bg p-3"
              style={{ opacity: on ? 1 : 0.55 }}>
              <div className="flex items-center gap-2">
                <span className="flex-1 font-display text-sm font-black text-ink">
                  {L(lang, d.ar, d.en)}
                </span>
                <button type="button" aria-pressed={on}
                  aria-label={L(lang,
                    on ? `شيل ${d.ar} من المنيو` : `رجّع ${d.ar} للمنيو`,
                    on ? `Remove ${d.en} from the menu` : `Put ${d.en} back on the menu`)}
                  onClick={() => setSim((s) => ({
                    ...s, enabled: { ...s.enabled, [d.id]: !on },
                  }))}
                  className="rounded-full px-2.5 py-1 text-[11px] font-black"
                  style={{
                    background: on ? "var(--good-soft)" : "var(--surface-2)",
                    color: on ? "var(--good)" : "var(--dim)",
                  }}>
                  {on ? L(lang, "في المنيو", "On menu") : L(lang, "مش في المنيو", "Off menu")}
                </button>
              </div>
              <p className="mt-1 text-xs font-bold text-dim">
                {L(lang,
                  `المكونات ${fmtEGP(lang, cost)} · السعر المرجعي ${fmtEGP(lang, d.refPrice)} · شعبية ${fmtPct(lang, d.popularity)}`,
                  `Ingredients ${fmtEGP(lang, cost)} · reference price ${fmtEGP(lang, d.refPrice)} · popularity ${fmtPct(lang, d.popularity)}`)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button type="button" disabled={!on}
                  aria-label={L(lang, `قلّل سعر ${d.ar}`, `Lower the price of ${d.en}`)}
                  onClick={() => setPrice(price - 5)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
                  −
                </button>
                <span className="flex-1 text-center font-display text-base font-black text-ink">
                  {fmtEGP(lang, price)}
                </span>
                <button type="button" disabled={!on}
                  aria-label={L(lang, `زوّد سعر ${d.ar}`, `Raise the price of ${d.en}`)}
                  onClick={() => setPrice(price + 5)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
                  +
                </button>
              </div>
              <p className="mt-1.5 text-xs font-bold"
                style={{ color: margin > 0 ? "var(--good)" : "var(--bad)" }}>
                {L(lang,
                  `هامش الطبق ${fmtEGP(lang, margin)} · تكلفة الأكل ${fmtPct(lang, foodPct)} من السعر`,
                  `Margin per dish ${fmtEGP(lang, margin)} · food cost ${fmtPct(lang, foodPct)} of price`)}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent">
        {mix.on.length === 0
          ? L(lang, "المنيو فاضي! رجّع طبق واحد على الأقل عشان الزباين يلاقوا حاجة ياكلوها.",
              "The menu is empty! Put at least one dish back so customers have something to eat.")
          : L(lang,
              `متوسط سعر الطبق عندك ${fmtEGP(lang, mix.avgPrice)} ومتوسط تكلفة مكوناته ${fmtEGP(lang, mix.avgUnits * sim.unitPrice)} — يعني هامش حوالي ${fmtEGP(lang, mix.avgPrice - mix.avgUnits * sim.unitPrice)} من كل زبون قبل الأجور والإيجار.`,
              `Your average dish sells for ${fmtEGP(lang, mix.avgPrice)} with ${fmtEGP(lang, mix.avgUnits * sim.unitPrice)} of ingredients — about ${fmtEGP(lang, mix.avgPrice - mix.avgUnits * sim.unitPrice)} of margin per customer before wages and rent.`)}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3: staff, marketing & inventory.
// ------------------------------------------------------------------
function StaffStation({ lang, sim, setSim }: {
  lang: Lang; sim: SimState;
  setSim: (fn: (s: SimState) => SimState) => void;
}) {
  const [notice, setNotice] = useState("");
  const mix = dishMix(sim);
  const wages = sim.chefs * CHEF_WAGE + sim.waiters * WAITER_WAGE;
  const fixed = wages + RENT + sim.marketing;
  const marginPer = mix.avgPrice - mix.avgUnits * sim.unitPrice;
  const breakEven = marginPer > 0 ? Math.ceil(fixed / marginPer) : null;
  const marketingBoost = Math.round(30 * (1 - Math.exp(-sim.marketing / 400)));

  const stepper = (
    label: string, value: number, min: number, max: number,
    apply: (v: number) => void, hint: string,
  ) => (
    <div className="rounded-2xl border border-line bg-bg p-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 font-display text-sm font-black text-ink">{label}</span>
        <button type="button" disabled={value <= min}
          aria-label={L(lang, `قلّل ${label}`, `Fewer ${label}`)}
          onClick={() => apply(value - 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
          −
        </button>
        <span className="w-8 text-center font-display text-base font-black text-ink">
          {fmtNum(lang, value)}
        </span>
        <button type="button" disabled={value >= max}
          aria-label={L(lang, `زوّد ${label}`, `More ${label}`)}
          onClick={() => apply(value + 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
          +
        </button>
      </div>
      <p className="mt-1 text-xs font-bold leading-relaxed text-dim">{hint}</p>
    </div>
  );

  const buy = (units: number) => {
    const cost = units * sim.unitPrice;
    if (sim.cash < cost) {
      setNotice(L(lang,
        `الكاش مش مكفي: ${fmtNum(lang, units)} وحدة بـ${fmtEGP(lang, cost)} وكاشك ${fmtEGP(lang, sim.cash)}.`,
        `Not enough cash: ${units} units cost ${fmtEGP(lang, cost)} and you have ${fmtEGP(lang, sim.cash)}.`));
      return;
    }
    setNotice("");
    setSim((s) => ({
      ...s,
      cash: Math.round(s.cash - units * s.unitPrice),
      stock: s.stock + units,
      stockValue: Math.round(s.stockValue + units * s.unitPrice),
    }));
  };

  return (
    <StationShell icon={<Users className="h-5 w-5" />}
      title={L(lang, "العمالة والتسويق والمخزون", "Staff, Marketing & Inventory")}>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {stepper(
          L(lang, "الشيفات", "Chefs"), sim.chefs, 1, 6,
          (v) => setSim((s) => ({ ...s, chefs: v })),
          L(lang,
            `كل شيف بيطبخ ${fmtNum(lang, CHEF_CAP)} طبق في اليوم وأجره ${fmtEGP(lang, CHEF_WAGE)} — طاقة المطبخ ${fmtNum(lang, sim.chefs * CHEF_CAP)} طبق.`,
            `Each chef cooks ${CHEF_CAP} dishes a day for ${fmtEGP(lang, CHEF_WAGE)} — kitchen capacity ${sim.chefs * CHEF_CAP} dishes.`),
        )}
        {stepper(
          L(lang, "الويترز", "Waiters"), sim.waiters, 1, 8,
          (v) => setSim((s) => ({ ...s, waiters: v })),
          L(lang,
            `كل ويتر بيخدم ${fmtNum(lang, WAITER_CAP)} زبون براحته وأجره ${fmtEGP(lang, WAITER_WAGE)} — فوق كده الطوابير تطول والرضا ينزل.`,
            `Each waiter comfortably serves ${WAITER_CAP} customers for ${fmtEGP(lang, WAITER_WAGE)} — beyond that queues grow and satisfaction falls.`),
        )}
      </div>

      <div className="mt-2.5 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <Megaphone className="h-4 w-4 text-accent" />
          {L(lang, "التسويق اليومي", "Daily marketing")}
          <span className="ms-auto text-accent">{fmtEGP(lang, sim.marketing)}</span>
        </p>
        <input type="range" min={0} max={1000} step={50} value={sim.marketing}
          aria-label={L(lang, "ميزانية التسويق اليومية", "Daily marketing budget")}
          onChange={(e) => setSim((s) => ({ ...s, marketing: Number(e.target.value) }))}
          className="mt-2 w-full accent-[var(--accent)]" />
        <p className="text-xs font-bold leading-relaxed text-dim">
          {L(lang,
            `التسويق بيزوّد الطلب حوالي ${fmtPct(lang, marketingBoost)} — بس كل جنيه زيادة بيجيب أقل من اللي قبله، فالتسويق الغالي قوي بياكل الربح.`,
            `Marketing lifts demand by about ${marketingBoost}% — but each extra pound brings less than the one before, so heavy marketing eats the profit.`)}
        </p>
      </div>

      <div className="mt-2.5 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <Package className="h-4 w-4 text-accent" />
          {L(lang, "مخزون المكونات", "Ingredient stock")}
          <span className="ms-auto text-accent">
            {fmtNum(lang, sim.stock)} {L(lang, "وحدة", "units")}
          </span>
        </p>
        <p className="mt-1 text-xs font-bold leading-relaxed text-dim">
          {L(lang,
            `سعر وحدة الجملة النهاردة ${fmtEGP(lang, sim.unitPrice)}، والمخزون اللي عندك يكفي حوالي ${mix.avgUnits > 0 ? fmtNum(lang, Math.floor(sim.stock / mix.avgUnits)) : fmtNum(lang, 0)} زبون. خلي بالك: ${fmtPct(lang, SPOILAGE * 100)} من اللي يفضل بيبوظ كل ليلة، فالتخزين الزيادة هالك.`,
            `A wholesale unit costs ${fmtEGP(lang, sim.unitPrice)} today, and your stock covers about ${mix.avgUnits > 0 ? Math.floor(sim.stock / mix.avgUnits) : 0} customers. Careful: ${SPOILAGE * 100}% of what's left spoils every night, so overstocking is waste.`)}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[500, 1000, 2000].map((u) => (
            <button key={u} type="button" onClick={() => buy(u)}
              className="min-h-11 rounded-2xl border-2 border-accent px-2 font-display text-sm font-bold text-accent">
              +{fmtNum(lang, u)} · {fmtEGP(lang, u * sim.unitPrice)}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={sim.autoRestock}
          onClick={() => setSim((s) => ({ ...s, autoRestock: !s.autoRestock }))}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 font-display text-sm font-bold"
          style={{
            background: sim.autoRestock ? "var(--good-soft)" : "var(--surface-2)",
            color: sim.autoRestock ? "var(--good)" : "var(--dim)",
          }}>
          {sim.autoRestock
            ? L(lang, "الطلب التلقائي للمخزون: شغال", "Auto-restock: on")
            : L(lang, "الطلب التلقائي للمخزون: مقفول", "Auto-restock: off")}
        </button>
        <p className="mt-1.5 text-xs font-bold leading-relaxed text-dim">
          {L(lang,
            "لما يبقى شغال، المطعم بيطلب مكونات لوحده أول ما المخزون ينزل عن ١٬٠٠٠ وحدة (لحد ٢٬٥٠٠ وحدة على قد الكاش). اقفله لو عايز تدير المخزون بنفسك وتتحدى الهالك.",
            "When on, the restaurant orders ingredients by itself whenever stock falls below 1,000 units (back up to 2,500, as far as cash allows). Turn it off to manage stock yourself and take on the waste challenge.")}
        </p>
        {notice && (
          <p className="mt-2 text-sm font-bold" role="status" style={{ color: "var(--bad)" }}>
            {notice}
          </p>
        )}
      </div>

      <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent">
        {breakEven !== null
          ? L(lang,
              `نقطة التعادل: مصاريفك الثابتة ${fmtEGP(lang, fixed)} في اليوم (أجور ${fmtEGP(lang, wages)} + إيجار ${fmtEGP(lang, RENT)} + تسويق ${fmtEGP(lang, sim.marketing)})، وبهامش ${fmtEGP(lang, marginPer)} من كل زبون محتاج تخدم ${fmtNum(lang, breakEven)} زبون في اليوم عشان ما تخسرش.`,
              `Break-even: your fixed costs are ${fmtEGP(lang, fixed)} a day (wages ${fmtEGP(lang, wages)} + rent ${fmtEGP(lang, RENT)} + marketing ${fmtEGP(lang, sim.marketing)}), and at ${fmtEGP(lang, marginPer)} margin per customer you must serve ${breakEven} customers a day to avoid losing money.`)
          : L(lang,
              "هامش الطبق عندك صفر أو بالسالب — أسعارك أقل من تكلفة المكونات، ومفيش عدد زباين هيعوّض ده. ارفع الأسعار الأول.",
              "Your margin per dish is zero or negative — prices are below ingredient cost, and no number of customers can fix that. Raise prices first.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "تكلفة الأكل: أول رقم بيراقبه أي مطعم",
    en: "Food cost: the first number every restaurant watches",
    bAr: "تكلفة الأكل = تكلفة مكونات الطبق ÷ سعره. طبق بيتباع بـ١٠٠ جنيه ومكوناته بـ٣٥، تكلفة أكله ٣٥٪ وهامشه ٦٥ جنيه. المطاعم الناجحة بتخلي تكلفة الأكل حوالين ٢٨–٣٥٪: أعلى من كده الهامش ما يغطيش الأجور والإيجار، وأقل من كده بكتير غالبًا معناه جودة واطية الزباين هيلاحظوها.",
    bEn: "Food cost = a dish's ingredient cost ÷ its price. A dish sold for 100 EGP with 35 EGP of ingredients has a 35% food cost and a 65 EGP margin. Successful restaurants keep food cost around 28–35%: higher and the margin can't cover wages and rent; much lower usually means quality customers will notice.",
  },
  {
    ar: "التسعير: هامش كبير ولا زباين كتير؟",
    en: "Pricing: big margin or many customers?",
    bAr: "رفع السعر بيزوّد هامش كل طبق بس بيقلل عدد اللي بيطلبوه، والعكس صحيح — وده اسمه مرونة الطلب. الأطباق الشعبية الرخيصة (كشري وفول) زباينها حساسين للسعر قوي، والأطباق الفخمة (مشويات) زباينها بيتحملوا الزيادة أكتر. السعر الصح هو اللي بيكبّر الهامش × عدد الزباين، مش واحد منهم بس.",
    bEn: "Raising the price grows each dish's margin but shrinks how many order it, and vice versa — that is demand elasticity. Cheap popular dishes (koshary, foul) have price-sensitive customers; premium dishes (mixed grill) tolerate increases better. The right price maximises margin × customers, not just one of them.",
  },
  {
    ar: "مصاريف ثابتة ومتغيرة ونقطة التعادل",
    en: "Fixed vs variable costs and break-even",
    bAr: "الإيجار والأجور مصاريف ثابتة: بتدفعها سواء جالك ١٠ زباين أو ٢٠٠. المكونات مصاريف متغيرة: بتزيد مع كل طبق يتباع. نقطة التعادل = المصاريف الثابتة ÷ هامش الزبون الواحد، وهي عدد الزباين اللي لازم تخدمهم كل يوم عشان ما تخسرش — كل زبون فوقها ربح، وكل زبون تحتها خسارة.",
    bEn: "Rent and wages are fixed costs: you pay them whether 10 customers come or 200. Ingredients are variable: they grow with every dish sold. Break-even = fixed costs ÷ margin per customer — the number you must serve daily to avoid losing money. Every customer above it is profit; every one below is loss.",
  },
  {
    ar: "المخزون والهالك: فلوس بتترمي في الزبالة",
    en: "Inventory and waste: money thrown in the bin",
    bAr: "المكونات الطازة بتبوظ: اللي يفضل في المخزن بيتحول لهالك خسارة صافية. تخزين قليل قوي يخلّي الأطباق تخلص والزباين يمشوا، وتخزين كتير قوي يرمي فلوسك في الزبالة كل ليلة. المدير الشاطر بيطلب على قد الطلب المتوقع، ويراقب الهالك زي ما بيراقب الربح بالظبط.",
    bEn: "Fresh ingredients spoil: whatever is left in storage becomes waste — a pure loss. Stock too little and dishes run out and customers walk away; stock too much and you throw money in the bin every night. A good manager orders for expected demand and watches waste as closely as profit.",
  },
  {
    ar: "العمالة: طاقة المطبخ وسرعة الخدمة",
    en: "Staffing: kitchen capacity and service speed",
    bAr: "كل شيف له طاقة طبخ قصوى في اليوم، وكل ويتر عدد زباين يقدر يخدمهم براحته. عمالة أقل من الطلب معناها طوابير وزباين بيمشوا ورضا بينزل، وعمالة أكتر من اللازم معناها أجور بتاكل الربح والمطعم فاضي. التوازن الصح بيتبدل مع اليوم: الويك إند محتاج ناس أكتر من يوم تلات هادي.",
    bEn: "Every chef has a maximum cooking capacity per day, and every waiter a number of customers they can serve comfortably. Fewer staff than demand means queues, walk-aways and falling satisfaction; too many means wages eating the profit in an empty restaurant. The right balance shifts by day: the weekend needs more hands than a quiet Tuesday.",
  },
  {
    ar: "السمعة: الزبون الراضي بيجيب زباين",
    en: "Reputation: a happy customer brings customers",
    bAr: "رضا الزباين مش رفاهية: الزبون الراضي بيرجع وبيحكي لصحابه، والزعلان بيحكي أكتر. عشان كده سمعة مطعمك بتتبني يوم ورا يوم من الأسعار العادلة والخدمة السريعة والمنيو المتنوع، وبتتحول لطلب أعلى بكرة — أرخص تسويق في الدنيا هو زبون مبسوط.",
    bEn: "Customer satisfaction is not a luxury: a happy customer returns and tells friends, and an unhappy one tells even more. That is why your reputation builds day by day from fair prices, fast service and a varied menu, and turns into higher demand tomorrow — the cheapest marketing in the world is a delighted customer.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "طبق بيتباع بـ١٠٠ جنيه ومكوناته بتكلف ٣٥ جنيه. تكلفة الأكل كام في المية؟",
    qEn: "A dish sells for 100 EGP and its ingredients cost 35 EGP. What is the food-cost percentage?",
    optsAr: ["١٥٪", "٣٥٪", "٦٥٪", "١٣٥٪"],
    optsEn: ["15%", "35%", "65%", "135%"],
    answer: 1,
    whyAr: "تكلفة الأكل = ٣٥ ÷ ١٠٠ = ٣٥٪، والهامش اللي يفضل ٦٥ جنيه قبل الأجور والإيجار.",
    whyEn: "Food cost = 35 ÷ 100 = 35%, leaving a 65 EGP margin before wages and rent.",
  },
  {
    qAr: "مصاريفك الثابتة ٤٬٤٠٠ جنيه في اليوم، وهامشك من كل زبون ٥٥ جنيه. نقطة التعادل كام زبون؟",
    qEn: "Your fixed costs are 4,400 EGP a day and your margin per customer is 55 EGP. What is break-even?",
    optsAr: ["٤٤ زبون", "٥٥ زبون", "٨٠ زبون", "١١٠ زبون"],
    optsEn: ["44 customers", "55 customers", "80 customers", "110 customers"],
    answer: 2,
    whyAr: "٤٬٤٠٠ ÷ ٥٥ = ٨٠ زبون: ده العدد اللي يغطي الثابت بالظبط، وكل زبون فوقه ربح.",
    whyEn: "4,400 ÷ 55 = 80 customers: that exactly covers the fixed costs, and every customer above it is profit.",
  },
  {
    qAr: "رفعت سعر الكشري ٣٠٪ مرة واحدة. إيه اللي غالبًا هيحصل؟",
    qEn: "You raised the koshary price by 30% at once. What will most likely happen?",
    optsAr: ["الزباين هيزيدوا", "عدد اللي بيطلبوه هيقل ورضا الزباين هينزل", "المخزون هيبوظ أسرع", "الأجور هتقل"],
    optsEn: ["Customers will increase", "Fewer will order it and satisfaction will fall", "Stock will spoil faster", "Wages will fall"],
    answer: 1,
    whyAr: "دي مرونة الطلب: الأطباق الشعبية زباينها حساسين للسعر، فالزيادة الكبيرة بتطفي الطلب والرضا مع بعض.",
    whyEn: "That is demand elasticity: popular dishes have price-sensitive customers, so a big rise cools both demand and satisfaction.",
  },
  {
    qAr: "فضل في المخزن ٤٠ وحدة مكونات باظت، وسعر الوحدة ١٠ جنيه. خسرت كام؟",
    qEn: "40 stock units spoiled in storage, at 10 EGP a unit. How much did you lose?",
    optsAr: ["٤٠ جنيه", "١٠٠ جنيه", "٤٠٠ جنيه", "٤٬٠٠٠ جنيه"],
    optsEn: ["40 EGP", "100 EGP", "400 EGP", "4,000 EGP"],
    answer: 2,
    whyAr: "٤٠ × ١٠ = ٤٠٠ جنيه هالك — فلوس اترمت من غير ما تتباع، عشان كده التخزين الزيادة خطر.",
    whyEn: "40 × 10 = 400 EGP of waste — money thrown away unsold, which is why overstocking is dangerous.",
  },
  {
    qAr: "عندك شيفين وكل شيف بيطبخ ٥٥ طبق في اليوم، والطلب ١٤٠ زبون. إيه المشكلة؟",
    qEn: "You have 2 chefs cooking 55 dishes a day each, and demand is 140 customers. What is the problem?",
    optsAr: ["المخزون زيادة", "طاقة المطبخ ١١٠ بس، فـ٣٠ زبون هيمشوا أو يستنوا كتير", "الأسعار واطية", "التسويق ضعيف"],
    optsEn: ["Too much stock", "Kitchen capacity is only 110, so 30 customers will leave or wait too long", "Prices are too low", "Marketing is weak"],
    answer: 1,
    whyAr: "٢ × ٥٥ = ١١٠ طبق أقصى طاقة، والطلب ١٤٠ — محتاج شيف تالت أو طلب أقل، وإلا الرضا هيوقع.",
    whyEn: "2 × 55 = 110 dishes maximum, against demand of 140 — you need a third chef or less demand, or satisfaction crashes.",
  },
  {
    qAr: "أنهي واحد من دول مصروف ثابت بتدفعه مهما كان عدد الزباين؟",
    qEn: "Which of these is a fixed cost you pay no matter how many customers come?",
    optsAr: ["مكونات الأطباق", "إيجار المحل", "هالك المخزون", "عصير الزباين"],
    optsEn: ["Dish ingredients", "The shop rent", "Spoiled stock", "Customers' juice"],
    answer: 1,
    whyAr: "الإيجار ثابت كل يوم، أما المكونات والهالك فبيتحركوا مع عدد الأطباق اللي بتتباع.",
    whyEn: "Rent is fixed every day, while ingredients and waste move with how many dishes you sell.",
  },
  {
    qAr: "إيراد اليوم ١٢٬٠٠٠ جنيه وكل المصاريف ١٠٬٢٠٠ جنيه. الربح ونسبته من الإيراد؟",
    qEn: "Today's revenue is 12,000 EGP and all costs are 10,200 EGP. What are the profit and its share of revenue?",
    optsAr: ["ربح ١٬٨٠٠ جنيه = ١٥٪", "ربح ١٬٨٠٠ جنيه = ٨٥٪", "ربح ٢٬٢٠٠ جنيه = ١٥٪", "خسارة ١٬٨٠٠ جنيه"],
    optsEn: ["Profit 1,800 EGP = 15%", "Profit 1,800 EGP = 85%", "Profit 2,200 EGP = 15%", "Loss of 1,800 EGP"],
    answer: 0,
    whyAr: "١٢٬٠٠٠ − ١٠٬٢٠٠ = ١٬٨٠٠ جنيه، و١٬٨٠٠ ÷ ١٢٬٠٠٠ = ١٥٪ هامش صافي — نسبة محترمة لمطعم.",
    whyEn: "12,000 − 10,200 = 1,800 EGP, and 1,800 ÷ 12,000 = 15% net margin — a respectable figure for a restaurant.",
  },
  {
    qAr: "ليه سمعة المطعم ورضا الزباين بيأثروا على ربح بكرة؟",
    qEn: "Why do reputation and customer satisfaction affect tomorrow's profit?",
    optsAr: ["لأنهم بيقللوا الإيجار", "لأن الزبون الراضي بيرجع وبيجيب صحابه فالطلب يعلى", "لأنهم بيلغوا الهالك", "لأنهم بيزودوا أجور الشيفات"],
    optsEn: ["Because they cut the rent", "Because a happy customer returns and brings friends, so demand rises", "Because they cancel waste", "Because they raise chefs' wages"],
    answer: 1,
    whyAr: "السمعة بتتبني من أسعار عادلة وخدمة سريعة، وبتتحول لزباين أكتر بكرة — أرخص تسويق هو زبون مبسوط.",
    whyEn: "Reputation builds from fair prices and fast service and turns into more customers tomorrow — the cheapest marketing is a delighted customer.",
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
        kind: "restaurant",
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
              "٨ أسئلة عن تكلفة الأكل والتسعير ونقطة التعادل والهالك والعمالة والسمعة — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on food cost, pricing, break-even, waste, staffing and reputation — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <ChefHat className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function RestaurantScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<RestStore>(() => loadStore());
  const [sim, setSimState] = useState<SimState>(() => loadSim());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: RestStore) => RestStore) => {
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

  // Challenge detectors over the live restaurant.
  useEffect(() => {
    if (sim.history.some((h) => h.profit > 0)) {
      update((s) => (s.profitDay ? s : { ...s, profitDay: true }));
    }
    if (sim.history.some((h) => h.satisfaction >= 90 && h.served >= 90)) {
      update((s) => (s.happyDay ? s : { ...s, happyDay: true }));
    }
    if (sim.cumServed >= 500) {
      update((s) => (s.served500 ? s : { ...s, served500: true }));
    }
    if (sim.cumProfit >= 20_000) {
      update((s) => (s.bigProfit ? s : { ...s, bigProfit: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim.history, sim.cumServed, sim.cumProfit]);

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
          <ChefHat className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة إدارة مطعم", "Restaurant Management Simulation")}</span>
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
              "افتح مطعمك المصري واديره يوم بيوم: منيو ٨ أطباق من الكشري للمشويات، كل طبق بتكلفة مكوناته وسعره — ارفع ووطّي الأسعار وشوف الطلب بيتحرك، وظّف شيفات وويترز على قد الزحمة، اشتري مخزون المكونات قبل ما يخلص (وخلي بالك من الهالك)، وسوّق لمطعمك باعتدال. كل يوم تقرير كامل: إيراد ومكونات وأجور وإيجار وتسويق وهالك ورضا زباين، وسمعتك بتتبني وبتجيب زباين بكرة. خلّص التحديات الستة واكسب شارة «مدير مطعم محترف».",
              "Open your Egyptian restaurant and run it day by day: an 8-dish menu from koshary to mixed grill, each dish with its ingredient cost and price — raise and lower prices and watch demand move, hire chefs and waiters to match the rush, buy ingredient stock before it runs out (mind the spoilage), and market in moderation. Every day brings a full report: revenue, ingredients, wages, rent, marketing, waste and customer satisfaction, and your reputation builds tomorrow's customers. Finish all six challenges and earn the “Master Restaurateur” badge.")}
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
                "شارة «مدير مطعم محترف» — خلّصت التحديات الستة كلها!",
                "The “Master Restaurateur” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><UtensilsCrossed className="h-3.5 w-3.5" /> {L(lang, "منيو وأسعار", "Menu & prices")}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {L(lang, "عمالة وخدمة", "Staff & service")}</span>
            <span className="flex items-center gap-1"><Package className="h-3.5 w-3.5" /> {L(lang, "مخزون وهالك", "Stock & waste")}</span>
            <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" /> {L(lang, "رضا وسمعة", "Satisfaction & reputation")}</span>
            <span className="flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> {L(lang, "ربح يوم بيوم", "Daily profit")}</span>
          </p>
        </section>

        <DayStation lang={lang} sim={sim} setSim={setSim} />
        <MenuStation lang={lang} sim={sim} setSim={setSim} />
        <StaffStation lang={lang} sim={sim} setSim={setSim} />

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
                    {lang === "ar" ? arDigits(c.progress(store, sim)) : c.progress(store, sim)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "الأسعار والتكاليف والأجور هنا أرقام تعليمية تقريبية ومفيش فلوس حقيقية — المطعم الحقيقي محتاج تراخيص وسلامة غذاء وحسابات أدق، وأرباحه مش مضمونة أبدًا.",
                "The prices, costs and wages here are approximate teaching figures with no real money — a real restaurant needs licences, food safety and far more detailed accounts, and its profits are never guaranteed.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Wallet className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: عدّي أسبوع بالإعدادات الافتراضية الأول، وبعدين غيّر حاجة واحدة كل مرة — سعر طبق، أو شيف زيادة، أو تسويق — وقارن الربح ورضا الزباين.",
              "Tip: advance a week on the default settings first, then change one thing at a time — a dish price, an extra chef, some marketing — and compare profit and satisfaction.")}
          </p>
        </section>
      </div>
    </main>
  );
}
