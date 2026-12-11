// مختبر تركيب العطور — the perfume blending lab.
// (Life-skills queue #6 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// Blend 12 essential oils by drops across the classic note pyramid
// (4 top, 4 heart, 4 base), watch the pyramid shares against the
// 30/50/20 guideline, the scent-family profile and a harmony score,
// then run the evaporation simulation: every oil decays at its own
// half-life, so the top notes flash off in minutes while the base
// carries the dry-down for hours — with a longevity estimate and a
// sillage score that react to your recipe and concentration
// (cologne / EDT / EDP / parfum, with the 50 ml bottle maths and an
// illustrative cost). Four preset recipes, a shelf for your own
// named creations, six learn cards, six challenges and an
// 8-question final quiz paying real account points through
// recordChallengeResult (kind "perfume", 2 points per correct
// answer). Blend, creations and progress persist on the device;
// finishing all six challenges earns the «صانع العطور المحترف»
// (Master Perfumer) badge. Half-lives, intensities and prices are
// teaching approximations; the safety card covers dilution, patch
// tests and photosensitive citrus oils.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock3,
Droplets, FlaskConical, Flower2, GraduationCap, Layers, Moon,
Pause, Play, RotateCcw, Save, ShieldCheck, Sparkles, Sun,
Target, Trash2, Trophy, Wallet, Waves, Wind, X,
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
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};
const fmtEGP = (lang: Lang, n: number) =>
  `${fmtNum(lang, n)} ${L(lang, "ج", "EGP")}`;
const fmtPct = (lang: Lang, pct: number) => {
  const s = pct.toFixed(0);
  return lang === "ar" ? `${arDigits(s)}٪` : `${s}%`;
};

// ------------------------------------------------------------------
// The oils: 4 top, 4 heart, 4 base. Half-life = teaching estimate
// of how long the note stays clearly present; intensity and price
// per ml are illustrative.
// ------------------------------------------------------------------
type Layer = "top" | "heart" | "base";
interface Oil {
  id: string; ar: string; en: string;
  layer: Layer;
  famAr: string; famEn: string;
  halfLife: number; // hours
  intensity: number; // 1..10
  pricePerMl: number; // EGP, illustrative
  color: string;
  noteAr: string; noteEn: string;
}
const OILS: Oil[] = [
  { id: "bergamot", ar: "برغموت", en: "Bergamot", layer: "top", famAr: "حمضيات", famEn: "Citrus", halfLife: 0.4, intensity: 8, pricePerMl: 18, color: "#e8b13a", noteAr: "حمضي مشرق فيه لمسة زهرية — وخلي بالك: بيحسّس الجلد للشمس", noteEn: "Bright citrus with a floral touch — careful: it makes skin sun-sensitive" },
  { id: "lemon", ar: "ليمون", en: "Lemon", layer: "top", famAr: "حمضيات", famEn: "Citrus", halfLife: 0.3, intensity: 7, pricePerMl: 10, color: "#d9c41f", noteAr: "انتعاش حاد ونضيف بيصحّي أي عطر", noteEn: "A sharp, clean freshness that wakes any perfume up" },
  { id: "mint", ar: "نعناع فلفلي", en: "Peppermint", layer: "top", famAr: "أعشاب", famEn: "Herbal", halfLife: 0.35, intensity: 9, pricePerMl: 12, color: "#3fae6a", noteAr: "برودة قوية — نقطة زيادة منه بتغطي على الكل", noteEn: "Powerful coolness — one drop too many covers everything" },
  { id: "orange", ar: "برتقال حلو", en: "Sweet Orange", layer: "top", famAr: "حمضيات", famEn: "Citrus", halfLife: 0.5, intensity: 6, pricePerMl: 8, color: "#f28c28", noteAr: "حلاوة حمضية دافية وودودة", noteEn: "Warm, friendly citrus sweetness" },
  { id: "rose", ar: "ورد", en: "Rose", layer: "heart", famAr: "زهور", famEn: "Floral", halfLife: 2.5, intensity: 8, pricePerMl: 90, color: "#d94f70", noteAr: "ملكة الزهور — غالي لأن كيلو الزيت محتاج أطنان بتلات", noteEn: "The queen of flowers — pricey because a kilo of oil needs tonnes of petals" },
  { id: "jasmine", ar: "ياسمين", en: "Jasmine", layer: "heart", famAr: "زهور", famEn: "Floral", halfLife: 3, intensity: 9, pricePerMl: 70, color: "#c98fd6", noteAr: "زهري غني وحسي، بيبان بقوة حتى بكميات صغيرة", noteEn: "Rich, sensual floral that shows strongly even in small amounts" },
  { id: "lavender", ar: "لافندر (خزامى)", en: "Lavender", layer: "heart", famAr: "أعشاب", famEn: "Herbal", halfLife: 1.5, intensity: 6, pricePerMl: 14, color: "#8b7fd4", noteAr: "هدوء عشبي نضيف — جسر بين الافتتاحية والقلب", noteEn: "Clean herbal calm — a bridge between opening and heart" },
  { id: "geranium", ar: "جيرانيوم (إبرة الراعي)", en: "Geranium", layer: "heart", famAr: "زهور", famEn: "Floral", halfLife: 2, intensity: 6, pricePerMl: 16, color: "#e06ba8", noteAr: "زهري أخضر شبه الورد بس أرخص وأخف", noteEn: "Green floral, rose-like but cheaper and lighter" },
  { id: "sandalwood", ar: "خشب الصندل", en: "Sandalwood", layer: "base", famAr: "أخشاب", famEn: "Woody", halfLife: 10, intensity: 6, pricePerMl: 55, color: "#b07a45", noteAr: "خشبي كريمي هادي — مثبت كلاسيكي بيطوّل العطر", noteEn: "Creamy, calm wood — a classic fixative that extends a perfume" },
  { id: "vanilla", ar: "فانيليا", en: "Vanilla", layer: "base", famAr: "حلويات", famEn: "Sweet", halfLife: 8, intensity: 7, pricePerMl: 40, color: "#d99a4e", noteAr: "حلاوة دافية مريحة بتقعد على الجلد ساعات", noteEn: "Warm, cosy sweetness that sits on skin for hours" },
  { id: "musk", ar: "مسك أبيض", en: "White Musk", layer: "base", famAr: "مسك", famEn: "Musky", halfLife: 12, intensity: 5, pricePerMl: 30, color: "#a89f91", noteAr: "نضافة ناعمة شبه ريحة الجلد — قاعدة هادية لكل حاجة", noteEn: "Soft cleanliness, like skin itself — a quiet base for everything" },
  { id: "oud", ar: "عود", en: "Oud", layer: "base", famAr: "أخشاب", famEn: "Woody", halfLife: 14, intensity: 9, pricePerMl: 160, color: "#6b4a2f", noteAr: "خشبي عميق وفخم — من أغلى خامات العطور في العالم", noteEn: "Deep, luxurious wood — among the priciest perfume materials on Earth" },
];
const LAYERS: { id: Layer; ar: string; en: string; target: number; color: string; hintAr: string; hintEn: string }[] = [
  { id: "top", ar: "النوتات العليا — الافتتاحية", en: "Top notes — the opening", target: 30, color: "#e8a13a", hintAr: "أول انطباع: بتطير في أول ربع ساعة", hintEn: "The first impression: gone within about 15 minutes" },
  { id: "heart", ar: "نوتات القلب — شخصية العطر", en: "Heart notes — the character", target: 50, color: "#d94f70", hintAr: "جسم العطر الحقيقي: بتعيش من ربع ساعة لساعتين وأكتر", hintEn: "The perfume's real body: lives from 15 minutes to 2+ hours" },
  { id: "base", ar: "النوتات القاعدية — الثبات", en: "Base notes — the longevity", target: 20, color: "#7a5a3a", hintAr: "المثبتات: بتفضل على الجلد والهدوم ساعات طويلة", hintEn: "The fixatives: they stay on skin and clothes for many hours" },
];

type ConcId = "cologne" | "edt" | "edp" | "parfum";
const CONCENTRATIONS: { id: ConcId; ar: string; en: string; pct: number; rangeAr: string; rangeEn: string }[] = [
  { id: "cologne", ar: "كولونيا", en: "Eau de Cologne", pct: 4, rangeAr: "٣–٥٪ زيت عطري", rangeEn: "3–5% perfume oil" },
  { id: "edt", ar: "أو دو تواليت", en: "Eau de Toilette", pct: 10, rangeAr: "٥–١٥٪ زيت عطري", rangeEn: "5–15% perfume oil" },
  { id: "edp", ar: "أو دو برفان", en: "Eau de Parfum", pct: 18, rangeAr: "١٥–٢٠٪ زيت عطري", rangeEn: "15–20% perfume oil" },
  { id: "parfum", ar: "برفان مركز", en: "Parfum", pct: 25, rangeAr: "٢٠–٣٠٪ زيت عطري", rangeEn: "20–30% perfume oil" },
];
const DROPS_PER_ML = 20;
const BOTTLE_ML = 50;

const PRESETS: { id: string; ar: string; en: string; drops: Record<string, number> }[] = [
  { id: "fresh", ar: "صباح منعش", en: "Fresh Morning", drops: { bergamot: 6, lemon: 5, mint: 3, orange: 4, lavender: 4, geranium: 2, musk: 3, sandalwood: 2 } },
  { id: "rose", ar: "حديقة ورد", en: "Rose Garden", drops: { bergamot: 3, orange: 2, rose: 8, jasmine: 5, geranium: 4, vanilla: 3, musk: 4, sandalwood: 2 } },
  { id: "oriental", ar: "ليلة شرقية", en: "Oriental Night", drops: { bergamot: 2, lavender: 2, rose: 4, jasmine: 3, oud: 7, sandalwood: 5, vanilla: 4, musk: 3 } },
  { id: "vanilla-musk", ar: "فانيليا ومسك", en: "Vanilla Musk", drops: { orange: 3, lavender: 3, jasmine: 2, vanilla: 8, musk: 7, sandalwood: 4 } },
];
const DEFAULT_DROPS: Record<string, number> = {
  bergamot: 4, lemon: 3, orange: 2, rose: 5, jasmine: 4,
  lavender: 3, geranium: 3, sandalwood: 3, vanilla: 2, musk: 1,
};

// ------------------------------------------------------------------
// Blend maths.
// ------------------------------------------------------------------
interface BlendStats {
  total: number;
  layerDrops: Record<Layer, number>;
  layerShare: Record<Layer, number>;
  harmony: number;
  longevityH: number; // hours until the scent fades below notice
  sillage: number; // 0..100
  bottleCost: number;
  oilMl: number;
  families: { ar: string; en: string; drops: number }[];
}
function oilIntensityAt(oil: Oil, drops: number, hours: number): number {
  return drops * oil.intensity * Math.pow(0.5, hours / oil.halfLife);
}
function layerIntensityAt(drops: Record<string, number>, layer: Layer, hours: number): number {
  return OILS.filter((o) => o.layer === layer)
    .reduce((s, o) => s + oilIntensityAt(o, drops[o.id] ?? 0, hours), 0);
}
function totalIntensityAt(drops: Record<string, number>, hours: number): number {
  return OILS.reduce((s, o) => s + oilIntensityAt(o, drops[o.id] ?? 0, hours), 0);
}
function blendStats(drops: Record<string, number>, concPct: number): BlendStats {
  const total = OILS.reduce((s, o) => s + (drops[o.id] ?? 0), 0);
  const layerDrops: Record<Layer, number> = { top: 0, heart: 0, base: 0 };
  for (const o of OILS) layerDrops[o.layer] += drops[o.id] ?? 0;
  const layerShare: Record<Layer, number> = {
    top: total > 0 ? (layerDrops.top / total) * 100 : 0,
    heart: total > 0 ? (layerDrops.heart / total) * 100 : 0,
    base: total > 0 ? (layerDrops.base / total) * 100 : 0,
  };
  // Harmony: closeness to the 30/50/20 guideline, minus a penalty
  // when one single oil dominates the whole blend.
  let harmony = 0;
  if (total > 0) {
    const dev = Math.abs(layerShare.top - 30) + Math.abs(layerShare.heart - 50) + Math.abs(layerShare.base - 20);
    harmony = Math.max(0, 100 - dev);
    const maxShare = Math.max(...OILS.map((o) => (drops[o.id] ?? 0) / total)) * 100;
    if (maxShare > 40) harmony = Math.max(0, harmony - (maxShare - 40));
    harmony = Math.round(harmony);
  }
  // Longevity: hours until total intensity (scaled by concentration,
  // EDT = 1x) falls below the "still noticeable" teaching threshold.
  const concFactor = concPct / 10;
  let longevityH = 0;
  if (total > 0) {
    longevityH = 24;
    for (let h = 0; h <= 24; h += 0.1) {
      if (totalIntensityAt(drops, h) * concFactor < 18) { longevityH = h; break; }
    }
  }
  // Sillage: how far the scent projects — driven by the volatile
  // top+heart share of the opening and by concentration.
  const openTotal = totalIntensityAt(drops, 0);
  const volatile = layerIntensityAt(drops, "top", 0) + layerIntensityAt(drops, "heart", 0);
  const sillage = openTotal > 0
    ? Math.round(Math.min(100, (volatile / openTotal) * 65 + (concPct / 30) * 35))
    : 0;
  // 50 ml bottle maths at the chosen concentration.
  const oilMl = (BOTTLE_ML * concPct) / 100;
  const oilCost = total > 0
    ? OILS.reduce((s, o) => s + ((drops[o.id] ?? 0) / total) * oilMl * o.pricePerMl, 0)
    : 0;
  const famMap = new Map<string, { ar: string; en: string; drops: number }>();
  for (const o of OILS) {
    const d = drops[o.id] ?? 0;
    if (d <= 0) continue;
    const cur = famMap.get(o.famEn) ?? { ar: o.famAr, en: o.famEn, drops: 0 };
    cur.drops += d;
    famMap.set(o.famEn, cur);
  }
  return {
    total, layerDrops, layerShare, harmony, longevityH, sillage,
    bottleCost: Math.round(oilCost + 60), oilMl,
    families: [...famMap.values()].sort((a, b) => b.drops - a.drops),
  };
}

// ------------------------------------------------------------------
// Persistent store: blend + creations + progress.
// ------------------------------------------------------------------
interface Creation {
  id: string; name: string;
  drops: Record<string, number>;
  conc: ConcId; savedAt: number;
}
interface PerfumeStore {
  drops: Record<string, number>;
  conc: ConcId;
  name: string;
  creations: Creation[];
  threeLayers: boolean;
  balanced: boolean;
  longLasting: boolean;
  savedOwn: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-perfume-v1";
function emptyStore(): PerfumeStore {
  return {
    drops: { ...DEFAULT_DROPS }, conc: "edt", name: "",
    creations: [], threeLayers: false, balanced: false,
    longLasting: false, savedOwn: false, cardsRead: [], quizBest: 0,
  };
}
function cleanDrops(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === "object") {
    for (const o of OILS) {
      const v = (raw as Record<string, unknown>)[o.id];
      if (typeof v === "number" && Number.isFinite(v)) {
        out[o.id] = Math.min(20, Math.max(0, Math.round(v)));
      }
    }
  }
  return out;
}
function loadStore(): PerfumeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const p = JSON.parse(raw) as Partial<PerfumeStore>;
    const base = emptyStore();
    return {
      drops: p.drops ? cleanDrops(p.drops) : base.drops,
      conc: CONCENTRATIONS.some((c) => c.id === p.conc) ? (p.conc as ConcId) : "edt",
      name: typeof p.name === "string" ? p.name.slice(0, 40) : "",
      creations: Array.isArray(p.creations)
        ? p.creations.filter((c): c is Creation =>
            !!c && typeof c.id === "string" && typeof c.name === "string")
            .map((c) => ({ ...c, drops: cleanDrops(c.drops) })).slice(0, 12)
        : [],
      threeLayers: p.threeLayers === true,
      balanced: p.balanced === true,
      longLasting: p.longLasting === true,
      savedOwn: p.savedOwn === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return emptyStore();
  }
}
function saveStore(s: PerfumeStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: PerfumeStore) => boolean;
  progress: (s: PerfumeStore, st: BlendStats) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "three-layers",
    ar: "ابنِ هرمًا كاملًا: ٣ نقط على الأقل من كل طبقة (عليا وقلب وقاعدية) في خلطة واحدة",
    en: "Build a full pyramid: at least 3 drops from every layer (top, heart and base) in one blend",
    done: (s) => s.threeLayers,
    progress: (s, st) => s.threeLayers ? "1/1"
      : `${[st.layerDrops.top, st.layerDrops.heart, st.layerDrops.base].filter((d) => d >= 3).length}/3`,
  },
  {
    id: "balanced",
    ar: "خلطة متوازنة: ١٥ نقطة على الأقل ونسبها قريبة من القاعدة (عليا ٢٠–٤٠٪، قلب ٤٠–٦٠٪، قاعدية ١٠–٣٠٪)",
    en: "A balanced blend: at least 15 drops with shares near the guideline (top 20–40%, heart 40–60%, base 10–30%)",
    done: (s) => s.balanced,
    progress: (s, st) => s.balanced ? "1/1"
      : `${Math.round(st.layerShare.top)}/${Math.round(st.layerShare.heart)}/${Math.round(st.layerShare.base)}`,
  },
  {
    id: "long-lasting",
    ar: "عطر يعيش: خلطة ثباتها المتوقع ٨ ساعات أو أكثر في محاكاة التطاير",
    en: "A perfume that lasts: a blend whose simulated longevity is 8 hours or more",
    done: (s) => s.longLasting,
    progress: (s, st) => s.longLasting ? "1/1" : `${Math.min(st.longevityH, 8).toFixed(1)}/8`,
  },
  {
    id: "saved-own",
    ar: "صمّم عطرك: سمّي خلطة من ١٠ نقط على الأقل واحفظها على رف إبداعاتك",
    en: "Design your own: name a blend of at least 10 drops and save it to your creations shelf",
    done: (s) => s.savedOwn,
    progress: (s) => `${Math.min(s.creations.length, 1)}/1`,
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
// Station 1: the blending bench — oils by layer, pyramid, harmony.
// ------------------------------------------------------------------
function BlendStation({ lang, store, stats, update }: {
  lang: Lang; store: PerfumeStore; stats: BlendStats;
  update: (fn: (s: PerfumeStore) => PerfumeStore) => void;
}) {
  const setDrops = (id: string, v: number) => update((s) => ({
    ...s, drops: { ...s.drops, [id]: Math.min(20, Math.max(0, v)) },
  }));
  const tips: string[] = [];
  if (stats.total > 0) {
    if (stats.layerShare.base < 10) tips.push(L(lang,
      "القاعدة ضعيفة: العطر هيطير بسرعة — زوّد مثبتات زي الصندل أو المسك أو العود.",
      "The base is weak: the perfume will vanish fast — add fixatives like sandalwood, musk or oud."));
    if (stats.layerShare.top > 45) tips.push(L(lang,
      "الافتتاحية طاغية: أول رشة هتبقى حادة وبعدين العطر يفضى — قلّل العليا أو زوّد القلب.",
      "The opening dominates: the first spray will be sharp, then the perfume empties — cut the top or grow the heart."));
    if (stats.layerShare.heart < 30) tips.push(L(lang,
      "القلب صغير: شخصية العطر ضعيفة — زوّد زهور زي الورد أو الياسمين.",
      "The heart is small: the perfume's character is weak — add florals like rose or jasmine."));
    if (stats.harmony >= 85) tips.push(L(lang,
      "توازن جميل! جرّب دلوقتي محاكاة التطاير تحت وشوف عطرك هيعيش قد إيه.",
      "Beautiful balance! Now run the evaporation simulation below and see how long your perfume lives."));
  }

  return (
    <StationShell icon={<FlaskConical className="h-5 w-5" />}
      title={L(lang, "طاولة الخلط — النقط بالنسب", "The Blending Bench — Drops & Ratios")}>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang,
          "١٢ زيتًا عطريًا على ٣ طبقات. حرّك المنزلقات أو دوس + و− وعدّ النقط: القاعدة المشهورة للتوازن حوالي ٣٠٪ نوتات عليا و٥٠٪ قلب و٢٠٪ قاعدية — دليل مش قانون، والعطور المنعشة بتكسره عمدًا.",
          "12 essential oils in 3 layers. Move the sliders or tap + and − and count the drops: the famous balance guideline is about 30% top, 50% heart and 20% base — a guide, not a law, and fresh perfumes break it on purpose.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} type="button"
            onClick={() => update((s) => ({ ...s, drops: { ...p.drops } }))}
            className="min-h-10 rounded-full border-2 border-accent px-3 font-display text-sm font-bold text-accent">
            {L(lang, p.ar, p.en)}
          </button>
        ))}
        <button type="button"
          onClick={() => update((s) => ({ ...s, drops: {} }))}
          className="flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 font-display text-sm font-bold text-dim">
          <RotateCcw className="h-4 w-4" />
          {L(lang, "افرغ الطاولة", "Clear the bench")}
        </button>
      </div>

      {LAYERS.map((layer) => (
        <div key={layer.id} className="mt-4">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="font-display text-sm font-black text-ink">
              <span className="me-1.5 inline-block h-3 w-3 rounded-full align-middle" style={{ background: layer.color }} />
              {L(lang, layer.ar, layer.en)}
            </h3>
            <span className="text-xs font-bold text-dim">
              {fmtNum(lang, stats.layerDrops[layer.id])} {L(lang, "نقطة", "drops")} · {fmtPct(lang, stats.layerShare[layer.id])}
              {" "}({L(lang, "الهدف", "target")} {fmtPct(lang, layer.target)})
            </span>
          </div>
          <p className="text-xs font-bold text-dim">{L(lang, layer.hintAr, layer.hintEn)}</p>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} aria-hidden="true">
            <div className="h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, stats.layerShare[layer.id])}%`, background: layer.color }} />
          </div>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            {OILS.filter((o) => o.layer === layer.id).map((o) => {
              const d = store.drops[o.id] ?? 0;
              return (
                <div key={o.id} className="rounded-2xl border border-line bg-bg p-3"
                  style={{ opacity: d > 0 ? 1 : 0.75 }}>
                  <p className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-line" style={{ background: o.color }} aria-hidden="true" />
                    <span className="flex-1 font-display text-sm font-black text-ink">{L(lang, o.ar, o.en)}</span>
                    <span className="text-[11px] font-bold text-dim">
                      {L(lang, o.famAr, o.famEn)} · {L(lang, "يعيش ~", "lives ~")}
                      {o.halfLife < 1
                        ? `${fmtNum(lang, Math.round(o.halfLife * 60))} ${L(lang, "دقيقة", "min")}`
                        : `${fmtDec(lang, o.halfLife, o.halfLife % 1 === 0 ? 0 : 1)} ${L(lang, "ساعة", "h")}`}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-dim">{L(lang, o.noteAr, o.noteEn)}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" disabled={d <= 0}
                      aria-label={L(lang, `قلّل نقط ${o.ar}`, `Fewer drops of ${o.en}`)}
                      onClick={() => setDrops(o.id, d - 1)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
                      −
                    </button>
                    <input type="range" min={0} max={20} step={1} value={d}
                      aria-label={L(lang, `نقط ${o.ar}`, `Drops of ${o.en}`)}
                      onChange={(e) => setDrops(o.id, Number(e.target.value))}
                      className="min-w-0 flex-1 accent-[var(--accent)]" />
                    <button type="button" disabled={d >= 20}
                      aria-label={L(lang, `زوّد نقط ${o.ar}`, `More drops of ${o.en}`)}
                      onClick={() => setDrops(o.id, d + 1)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-display text-lg font-black text-ink disabled:opacity-40">
                      +
                    </button>
                    <span className="w-10 shrink-0 text-center font-display text-base font-black text-ink">
                      {fmtNum(lang, d)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "إجمالي النقط", "Total drops")} value={fmtNum(lang, stats.total)} />
        <StatCard label={L(lang, "حجم الزيت", "Oil volume")}
          value={`${fmtDec(lang, stats.total / DROPS_PER_ML)} ${L(lang, "مل", "ml")}`} />
        <StatCard label={L(lang, "درجة التناسق", "Harmony score")}
          value={stats.total > 0 ? `${fmtNum(lang, stats.harmony)}/100` : "—"}
          color={stats.harmony >= 85 ? "var(--good)" : stats.harmony >= 60 ? undefined : "var(--bad)"} />
        <StatCard label={L(lang, "أقوى عائلة", "Leading family")}
          value={stats.families[0] ? L(lang, stats.families[0].ar, stats.families[0].en) : "—"} />
      </div>

      {stats.families.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-bold text-dim">{L(lang, "بصمة العائلات العطرية في خلطتك", "Your blend's scent-family fingerprint")}</p>
          <div className="mt-1.5 flex h-4 overflow-hidden rounded-full" dir="ltr" aria-hidden="true">
            {stats.families.map((f) => (
              <div key={f.en} style={{
                width: `${(f.drops / Math.max(1, stats.total)) * 100}%`,
                background: OILS.find((o) => o.famEn === f.en)?.color ?? "var(--accent)",
              }} />
            ))}
          </div>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-dim">
            {stats.families.map((f) => (
              <span key={f.en}>
                {L(lang, f.ar, f.en)} {fmtPct(lang, (f.drops / Math.max(1, stats.total)) * 100)}
              </span>
            ))}
          </p>
        </div>
      )}

      {tips.map((tip) => (
        <p key={tip} className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent">
          {tip}
        </p>
      ))}
      {stats.total === 0 && (
        <p className="mt-2.5 rounded-2xl border border-line bg-bg px-3 py-2.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "الطاولة فاضية — ابدأ بوصفة جاهزة من فوق، أو حط نقطك بنفسك طبقة طبقة.",
            "The bench is empty — start from a ready recipe above, or add your own drops layer by layer.")}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2: evaporation / longevity / sillage simulation.
// ------------------------------------------------------------------
function EvaporationStation({ lang, store, stats }: {
  lang: Lang; store: PerfumeStore; stats: BlendStats;
}) {
  const [hours, setHours] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setHours((h) => {
        const next = Math.round((h + 0.25) * 100) / 100;
        if (next >= 12) { setPlaying(false); return 12; }
        return next;
      });
    }, 140);
    return () => window.clearInterval(id);
  }, [playing]);

  const openTotal = Math.max(1, totalIntensityAt(store.drops, 0));
  const layerNow: Record<Layer, number> = {
    top: layerIntensityAt(store.drops, "top", hours),
    heart: layerIntensityAt(store.drops, "heart", hours),
    base: layerIntensityAt(store.drops, "base", hours),
  };
  const totalNow = layerNow.top + layerNow.heart + layerNow.base;
  const dominant = OILS
    .map((o) => ({ oil: o, v: oilIntensityAt(o, store.drops[o.id] ?? 0, hours) }))
    .filter((r) => r.v > 0.5)
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
  const phase = hours < 0.25
    ? L(lang, "الافتتاحية: النوتات العليا في عزّها", "The opening: top notes at full blast")
    : hours < 2
      ? L(lang, "القلب بيبان: شخصية العطر الحقيقية", "The heart emerges: the perfume's true character")
      : L(lang, "الذيل (Dry-down): القاعدة بس اللي فاضلة", "The dry-down: only the base remains");

  // Layer intensity curves, 0..12 h, normalised to the opening total.
  const W = 320, H = 140, PAD = 8;
  const curve = (layer: Layer) => {
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const h = (i / 48) * 12;
      const x = PAD + (i / 48) * (W - PAD * 2);
      const y = H - PAD - (layerIntensityAt(store.drops, layer, h) / openTotal) * (H - PAD * 2);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const markerX = PAD + (hours / 12) * (W - PAD * 2);

  return (
    <StationShell icon={<Wind className="h-5 w-5" />}
      title={L(lang, "محاكاة التطاير والثبات والفوحان", "Evaporation, Longevity & Sillage")}>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل زيت بيتبخر بسرعته: جزيئات النوتات العليا خفيفة فبتطير في دقايق، والقاعدية تقيلة فبتقعد ساعات. حرّك الزمن وشوف ريحة عطرك بتتغير إزاي — أو دوس تشغيل وسيبه يعدّي ١٢ ساعة قدامك.",
          "Every oil evaporates at its own speed: top-note molecules are light and fly off in minutes, base molecules are heavy and stay for hours. Move time and watch your perfume's smell change — or press play and let 12 hours pass in front of you.")}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "الثبات المتوقع", "Expected longevity")}
          value={stats.total > 0
            ? stats.longevityH >= 24
              ? L(lang, "أكتر من ٢٤ ساعة", "Over 24 h")
              : `${fmtDec(lang, stats.longevityH)} ${L(lang, "ساعة", "h")}`
            : "—"}
          color={stats.longevityH >= 8 ? "var(--good)" : undefined} />
        <StatCard label={L(lang, "الفوحان", "Sillage")}
          value={stats.total > 0 ? `${fmtNum(lang, stats.sillage)}/100` : "—"} />
        <StatCard label={L(lang, "قوة الريحة دلوقتي", "Strength now")}
          value={stats.total > 0 ? fmtPct(lang, (totalNow / openTotal) * 100) : "—"} />
      </div>
      <p className="mt-1.5 text-xs font-bold leading-relaxed text-dim">
        {L(lang,
          "الثبات = العطر يفضل ملحوظ قد إيه على الجلد، والفوحان = ريحته توصل لبعيد قد إيه وانت ماشي. الفوحان بييجي من النوتات الخفيفة والتركيز، والثبات بييجي من القاعدة التقيلة.",
          "Longevity = how long the perfume stays noticeable on skin; sillage = how far its scent trail reaches as you walk. Sillage comes from light notes and concentration; longevity comes from the heavy base.")}
      </p>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label={L(lang, "منحنيات تطاير طبقات العطر عبر ١٢ ساعة", "Evaporation curves of the perfume layers over 12 hours")}>
          {LAYERS.map((layer) => (
            <polyline key={layer.id} points={curve(layer.id)} fill="none"
              stroke={layer.color} strokeWidth="2.5" strokeLinejoin="round" />
          ))}
          <line x1={markerX} y1={PAD} x2={markerX} y2={H - PAD}
            stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
        <div className="flex justify-between text-[10px] font-bold text-dim">
          <span>0h</span><span>3h</span><span>6h</span><span>9h</span><span>12h</span>
        </div>
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-dim">
        {LAYERS.map((layer) => (
          <span key={layer.id} className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: layer.color }} />
            {L(lang, layer.ar.split(" — ")[0] ?? layer.ar, layer.en.split(" — ")[0] ?? layer.en)}
          </span>
        ))}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <button type="button"
          aria-label={playing
            ? L(lang, "إيقاف محاكاة الزمن", "Pause the time simulation")
            : L(lang, "تشغيل محاكاة الزمن", "Play the time simulation")}
          onClick={() => {
            if (!playing && hours >= 12) setHours(0);
            setPlaying(!playing);
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <input type="range" min={0} max={12} step={0.25} value={hours}
          aria-label={L(lang, "الزمن بعد الرش بالساعات", "Hours after spraying")}
          onChange={(e) => { setPlaying(false); setHours(Number(e.target.value)); }}
          className="min-w-0 flex-1 accent-[var(--accent)]" />
        <span className="w-20 shrink-0 text-center font-display text-sm font-black text-ink">
          {hours < 1
            ? `${fmtNum(lang, Math.round(hours * 60))} ${L(lang, "دقيقة", "min")}`
            : `${fmtDec(lang, hours, hours % 1 === 0 ? 0 : 2)} ${L(lang, "ساعة", "h")}`}
        </span>
      </div>

      <p className="mt-2 flex items-center gap-1.5 font-display text-sm font-black text-ink">
        <Clock3 className="h-4 w-4 text-accent" /> {phase}
      </p>
      <div className="mt-2 grid gap-1.5">
        {LAYERS.map((layer) => (
          <div key={layer.id} className="flex items-center gap-2 text-xs font-bold">
            <span className="w-24 shrink-0 text-dim">
              {L(lang, layer.ar.split(" — ")[0] ?? layer.ar, layer.en.split(" — ")[0] ?? layer.en)}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} aria-hidden="true">
              <div className="h-3 rounded-full transition-all duration-200"
                style={{ width: `${totalNow > 0 ? (layerNow[layer.id] / totalNow) * 100 : 0}%`, background: layer.color }} />
            </div>
            <span className="w-10 shrink-0 text-end text-ink">
              {fmtPct(lang, totalNow > 0 ? (layerNow[layer.id] / totalNow) * 100 : 0)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-dim" role="status">
        {stats.total === 0
          ? L(lang, "اخلط حاجة الأول من طاولة الخلط فوق، وبعدين ارجع شوف تطايرها.",
              "Blend something on the bench above first, then come back and watch it evaporate.")
          : dominant.length > 0
            ? L(lang,
                `اللي شاممه دلوقتي غالبًا: ${dominant.map((r) => r.oil.ar).join(" و")}.`,
                `What you smell now is mostly: ${dominant.map((r) => r.oil.en).join(" and ")}.`)
            : L(lang, "الريحة خلصت تقريبًا — العطر محتاج قاعدة أتقل أو تركيز أعلى عشان يعيش أطول.",
                "The scent is nearly gone — the perfume needs a heavier base or a higher concentration to live longer.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3: concentration, bottle maths, name & save your design.
// ------------------------------------------------------------------
function DesignStation({ lang, store, stats, update }: {
  lang: Lang; store: PerfumeStore; stats: BlendStats;
  update: (fn: (s: PerfumeStore) => PerfumeStore) => void;
}) {
  const [notice, setNotice] = useState("");
  const conc = CONCENTRATIONS.find((c) => c.id === store.conc) ?? CONCENTRATIONS[1]!;
  const alcoholMl = BOTTLE_ML - stats.oilMl;

  const save = () => {
    const name = store.name.trim();
    if (!name) {
      setNotice(L(lang, "سمّي عطرك الأول — كل عطر عظيم له اسم.",
        "Name your perfume first — every great perfume has a name."));
      return;
    }
    if (stats.total < 10) {
      setNotice(L(lang, `خلطتك ${fmtNum(lang, stats.total)} نقط بس — محتاج ١٠ نقط على الأقل عشان تحفظها.`,
        `Your blend is only ${stats.total} drops — you need at least 10 drops to save it.`));
      return;
    }
    setNotice("");
    update((s) => ({
      ...s,
      savedOwn: true,
      creations: [
        { id: `${Date.now()}`, name, drops: { ...s.drops }, conc: s.conc, savedAt: Date.now() },
        ...s.creations,
      ].slice(0, 12),
    }));
  };

  return (
    <StationShell icon={<Sparkles className="h-5 w-5" />}
      title={L(lang, "صمّم عطرك — التركيز والزجاجة", "Design Your Perfume — Concentration & Bottle")}>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang,
          "نفس الخلطة بتبقى عطور مختلفة حسب نسبة الزيت العطري في الكحول: تركيز أعلى يعني ثبات وفوحان أكبر وسعر أعلى. اختار تركيزك وشوف حسابات زجاجة ٥٠ مل.",
          "The same blend becomes different perfumes depending on the oil-to-alcohol ratio: higher concentration means more longevity, more sillage and a higher price. Pick yours and see the 50 ml bottle maths.")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CONCENTRATIONS.map((c) => {
          const on = store.conc === c.id;
          return (
            <button key={c.id} type="button" aria-pressed={on}
              onClick={() => update((s) => ({ ...s, conc: c.id }))}
              className="min-h-14 rounded-2xl border-2 px-2 py-2 text-center"
              style={{
                borderColor: on ? "var(--accent)" : "var(--border)",
                background: on ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <span className="block font-display text-sm font-black text-ink">{L(lang, c.ar, c.en)}</span>
              <span className="block text-[11px] font-bold text-dim">{L(lang, c.rangeAr, c.rangeEn)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "زيت عطري في الزجاجة", "Perfume oil in bottle")}
          value={`${fmtDec(lang, stats.oilMl)} ${L(lang, "مل", "ml")}`} />
        <StatCard label={L(lang, "كحول عطري", "Perfumer's alcohol")}
          value={`${fmtDec(lang, alcoholMl)} ${L(lang, "مل", "ml")}`} />
        <StatCard label={L(lang, "نقط الزيت الكلية", "Total oil drops")}
          value={fmtNum(lang, Math.round(stats.oilMl * DROPS_PER_ML))} />
        <StatCard label={L(lang, "تكلفة تقريبية للزجاجة", "Illustrative bottle cost")}
          value={stats.total > 0 ? fmtEGP(lang, stats.bottleCost) : "—"} />
      </div>
      <p className="mt-1.5 flex items-start gap-1.5 text-xs font-bold leading-relaxed text-dim">
        <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {L(lang,
            `الحساب على ${L(lang, conc.ar, conc.en)} (${fmtPct(lang, conc.pct)} زيت) في زجاجة ${fmtNum(lang, BOTTLE_ML)} مل، وكل مل حوالي ${fmtNum(lang, DROPS_PER_ML)} نقطة. الأسعار تعليمية تقريبية وبتشمل الزجاجة والكحول — وزيوت زي العود والورد بتفرق في السعر جامد.`,
            `Calculated for ${conc.en} (${conc.pct}% oil) in a ${BOTTLE_ML} ml bottle, at about ${DROPS_PER_ML} drops per ml. Prices are illustrative teaching figures including bottle and alcohol — oils like oud and rose move the price a lot.`)}
        </span>
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="mb-1 block text-xs font-bold text-dim">
            {L(lang, "اسم عطرك", "Your perfume's name")}
          </span>
          <input type="text" value={store.name} maxLength={40}
            placeholder={L(lang, "مثلًا: نسيم النيل", "e.g. Nile Breeze")}
            aria-label={L(lang, "اسم عطرك", "Your perfume's name")}
            onChange={(e) => update((s) => ({ ...s, name: e.target.value }))}
            className="min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 font-display text-base font-bold text-ink" />
        </label>
        <button type="button" onClick={save}
          className="flex min-h-12 items-center justify-center gap-2 self-end rounded-2xl bg-accent px-4 font-display font-bold text-white sm:w-auto">
          <Save className="h-5 w-5" />
          {L(lang, "احفظ على الرف", "Save to shelf")}
        </button>
      </div>
      {notice && (
        <p className="mt-2 text-sm font-bold" role="status" style={{ color: "var(--bad)" }}>{notice}</p>
      )}

      {store.creations.length > 0 && (
        <div className="mt-4">
          <h3 className="font-display text-sm font-black text-ink">
            {L(lang, "رف إبداعاتك", "Your Creations Shelf")}
          </h3>
          <ul className="mt-2 grid gap-2">
            {store.creations.map((c) => {
              const cStats = blendStats(c.drops, CONCENTRATIONS.find((x) => x.id === c.conc)?.pct ?? 10);
              const topOils = OILS
                .filter((o) => (c.drops[o.id] ?? 0) > 0)
                .sort((a, b) => (c.drops[b.id] ?? 0) - (c.drops[a.id] ?? 0))
                .slice(0, 3);
              return (
                <li key={c.id} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                  <Droplets className="h-5 w-5 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-black text-ink">{c.name}</span>
                    <span className="block text-xs font-bold text-dim">
                      {topOils.map((o) => L(lang, o.ar, o.en)).join(" · ")}
                      {" — "}{fmtNum(lang, cStats.total)} {L(lang, "نقطة", "drops")}
                      {" · "}{L(lang, "ثبات", "lasts")} {fmtDec(lang, Math.min(cStats.longevityH, 24))} {L(lang, "ساعة", "h")}
                    </span>
                  </span>
                  <button type="button"
                    aria-label={L(lang, `حمّل عطر ${c.name} على الطاولة`, `Load perfume ${c.name} onto the bench`)}
                    onClick={() => update((s) => ({ ...s, drops: { ...c.drops }, conc: c.conc, name: c.name }))}
                    className="min-h-10 shrink-0 rounded-full border-2 border-accent px-3 font-display text-sm font-bold text-accent">
                    {L(lang, "حمّل", "Load")}
                  </button>
                  <button type="button"
                    aria-label={L(lang, `امسح عطر ${c.name}`, `Delete perfume ${c.name}`)}
                    onClick={() => update((s) => ({
                      ...s, creations: s.creations.filter((x) => x.id !== c.id),
                    }))}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-dim">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "هرم النوتات: عطرك له ٣ طبقات",
    en: "The note pyramid: your perfume has 3 layers",
    bAr: "كل عطر بيتبني زي الهرم: نوتات عليا خفيفة (حمضيات ونعناع) هي أول انطباع وبتطير في دقايق، ونوتات قلب (ورد وياسمين) هي شخصية العطر وبتعيش ساعات، ونوتات قاعدية تقيلة (عود وصندل ومسك) هي اللي بتفضل على الجلد لآخر اليوم. القاعدة المشهورة للتوازن حوالي ٣٠٪ عليا و٥٠٪ قلب و٢٠٪ قاعدية، بس صانع العطور الشاطر بيكسرها بقصد حسب نوع العطر.",
    bEn: "Every perfume is built like a pyramid: light top notes (citrus, mint) are the first impression and fly off in minutes, heart notes (rose, jasmine) are the character and live for hours, and heavy base notes (oud, sandalwood, musk) are what remains on skin at day's end. The famous balance guideline is about 30% top, 50% heart and 20% base — but a good perfumer breaks it on purpose depending on the perfume's style.",
  },
  {
    ar: "التطاير: ليه ريحة العطر بتتغير مع الوقت؟",
    en: "Evaporation: why does a perfume's smell change over time?",
    bAr: "السر في حجم الجزيئات: جزيئات الحمضيات صغيرة وخفيفة فبتتبخر بسرعة، وجزيئات العود والمسك كبيرة وتقيلة فبتتبخر ببطء شديد. عشان كده أول رشة مش هي العطر الحقيقي — استنى ربع ساعة على الأقل قبل ما تحكم. وصانعو العطور بيعتّقوا الخلطة أسابيع (التعتيق أو Maceration) عشان الزيوت تندمج والريحة تستقر قبل التعبئة.",
    bEn: "The secret is molecule size: citrus molecules are small and light so they evaporate fast, while oud and musk molecules are large and heavy so they evaporate very slowly. That is why the first spray is not the real perfume — wait at least 15 minutes before judging. Perfumers also age the blend for weeks (maceration) so the oils marry and the scent settles before bottling.",
  },
  {
    ar: "التركيزات: كولونيا وتواليت وبرفان",
    en: "Concentrations: cologne, toilette and parfum",
    bAr: "الفرق بين أنواع العطر هو نسبة الزيت العطري في الكحول: الكولونيا ٣–٥٪ (منعشة وخفيفة)، أو دو تواليت ٥–١٥٪، أو دو برفان ١٥–٢٠٪، والبرفان المركز ٢٠–٣٠٪. تركيز أعلى يعني ثبات أطول وفوحان أقوى وسعر أعلى — زجاجة ٥٠ مل أو دو برفان بـ٢٠٪ فيها ١٠ مل زيت عطري و٤٠ مل كحول.",
    bEn: "Perfume types differ by the share of perfume oil in alcohol: cologne 3–5% (fresh and light), eau de toilette 5–15%, eau de parfum 15–20%, and parfum 20–30%. Higher concentration means longer longevity, stronger sillage and a higher price — a 50 ml eau de parfum at 20% holds 10 ml of oil and 40 ml of alcohol.",
  },
  {
    ar: "المثبتات: سر الثبات الطويل",
    en: "Fixatives: the secret of long longevity",
    bAr: "المثبتات مواد تقيلة بطيئة التطاير — زي العود وخشب الصندل والمسك والفانيليا — بتمسك جزيئات العطر الخفيفة وتبطّأ هروبها، فالعطر يعيش أطول. عطر من غير قاعدة قوية ممكن يبقى جميل أول عشر دقايق وبعدين يختفي. وحرارة الجلد والجو الحر بيسرّعوا التطاير، فالعطر نفسه بيثبت أقل في الصيف.",
    bEn: "Fixatives are heavy, slow-evaporating materials — oud, sandalwood, musk, vanilla — that hold the light perfume molecules and slow their escape, so the perfume lives longer. A perfume without a strong base can smell beautiful for ten minutes and then vanish. Skin heat and hot weather speed evaporation up, so the same perfume lasts less in summer.",
  },
  {
    ar: "الفوحان مقابل الثبات",
    en: "Sillage versus longevity",
    bAr: "الثبات هو العطر يفضل ملحوظ على جلدك قد إيه، والفوحان (Sillage، كلمة فرنساوي معناها أثر السفينة في المية) هو ريحة العطر توصل لبعيد قد إيه وانت ماشي. عطر حمضي منعش فوحانه عالي في الأول وثباته قصير، وعطر عود تقيل ثباته طويل وفوحانه أهدى. الاتنين مش نفس الحاجة، وصانع العطور بيظبط كل واحد لوحده.",
    bEn: "Longevity is how long the perfume stays noticeable on your skin; sillage (French for a ship's wake in water) is how far the scent trail reaches as you walk. A fresh citrus perfume projects strongly at first but fades quickly, while a heavy oud lasts long with a calmer trail. They are not the same thing, and a perfumer tunes each one separately.",
  },
  {
    ar: "الأمان والتخفيف: الزيوت المركزة مش لعبة",
    en: "Safety and dilution: concentrated oils are not a toy",
    bAr: "الزيوت العطرية مركزة جدًا وممنوع تتحط على الجلد من غير تخفيف في كحول عطري أو زيت ناقل — ممكن تحرق الجلد أو تعمل حساسية. جرّب أي عطر جديد على حتة صغيرة من الجلد الأول (اختبار حساسية)، وابعد عن العين والجروح. وزيوت الحمضيات خصوصًا البرغموت بتخلي الجلد حساس للشمس وممكن تعمل بقع، فما ترشهاش على جلد هيتعرض لشمس قوية. والأطفال والحوامل لازم يسألوا طبيب قبل استخدام الزيوت العطرية.",
    bEn: "Essential oils are highly concentrated and must never go on skin undiluted — they can burn skin or trigger allergies; dilute them in perfumer's alcohol or a carrier oil. Patch-test any new perfume on a small area first, and keep it away from eyes and broken skin. Citrus oils, especially bergamot, make skin sun-sensitive and can cause blotches, so don't spray them on skin that will face strong sun. Children and pregnant people should ask a doctor before using essential oils.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "أول ريحة بتشمها لما ترش العطر، وبتختفي في دقايق، دي أنهي طبقة؟",
    qEn: "The first smell you notice when you spray, gone within minutes — which layer is it?",
    optsAr: ["النوتات القاعدية", "نوتات القلب", "النوتات العليا", "المثبتات"],
    optsEn: ["Base notes", "Heart notes", "Top notes", "Fixatives"],
    answer: 2,
    whyAr: "النوتات العليا جزيئاتها خفيفة فبتطير الأول — هي الافتتاحية، مش العطر الحقيقي.",
    whyEn: "Top notes have light molecules so they fly off first — they are the opening, not the real perfume.",
  },
  {
    qAr: "عطرك جميل بس بيختفي بعد ساعة. تزود إيه عشان يثبت أطول؟",
    qEn: "Your perfume smells lovely but vanishes after an hour. What do you add so it lasts longer?",
    optsAr: ["ليمون أكتر", "مثبتات قاعدية زي العود والصندل والمسك", "نعناع أكتر", "كحول أكتر"],
    optsEn: ["More lemon", "Base fixatives like oud, sandalwood and musk", "More mint", "More alcohol"],
    answer: 1,
    whyAr: "المثبتات التقيلة بطيئة التطاير وبتمسك باقي الجزيئات، فالعطر يعيش ساعات أطول.",
    whyEn: "Heavy fixatives evaporate slowly and hold the other molecules, so the perfume lives hours longer.",
  },
  {
    qAr: "أنهي تركيز فيه زيت عطري أكتر: أو دو تواليت (٥–١٥٪) ولا أو دو برفان (١٥–٢٠٪)؟",
    qEn: "Which concentration holds more perfume oil: eau de toilette (5–15%) or eau de parfum (15–20%)?",
    optsAr: ["أو دو تواليت", "أو دو برفان", "زي بعض بالظبط", "الكولونيا أكتر من الاتنين"],
    optsEn: ["Eau de toilette", "Eau de parfum", "Exactly the same", "Cologne has more than both"],
    answer: 1,
    whyAr: "أو دو برفان تركيزه أعلى، فثباته وفوحانه أكبر وسعره غالبًا أغلى من التواليت.",
    whyEn: "Eau de parfum is more concentrated, so it lasts longer, projects more and usually costs more than toilette.",
  },
  {
    qAr: "زجاجة ٥٠ مل أو دو برفان بتركيز زيت ٢٠٪. فيها كام مل زيت عطري؟",
    qEn: "A 50 ml eau de parfum bottle at 20% oil concentration. How many ml of perfume oil are inside?",
    optsAr: ["٥ مل", "١٠ مل", "٢٠ مل", "٤٠ مل"],
    optsEn: ["5 ml", "10 ml", "20 ml", "40 ml"],
    answer: 1,
    whyAr: "٥٠ × ٢٠٪ = ١٠ مل زيت عطري، والباقي ٤٠ مل كحول عطري.",
    whyEn: "50 × 20% = 10 ml of perfume oil, and the remaining 40 ml is perfumer's alcohol.",
  },
  {
    qAr: "كل مل زيت حوالي ٢٠ نقطة. عايز ٥ مل زيت لخلطتك، تعدّ كام نقطة؟",
    qEn: "Each ml of oil is about 20 drops. You want 5 ml of oil for your blend — how many drops do you count?",
    optsAr: ["٢٥ نقطة", "٥٠ نقطة", "١٠٠ نقطة", "٢٠٠ نقطة"],
    optsEn: ["25 drops", "50 drops", "100 drops", "200 drops"],
    answer: 2,
    whyAr: "٥ × ٢٠ = ١٠٠ نقطة. عشان كده صانعو العطور بيشتغلوا بالنقط في التجارب الصغيرة.",
    whyEn: "5 × 20 = 100 drops. That is why perfumers work in drops for small trials.",
  },
  {
    qAr: "خلطة ٣٠ نقطة فيها ٦ نقط قاعدية. نسبة القاعدة كام في المية؟",
    qEn: "A 30-drop blend has 6 base drops. What percentage is the base?",
    optsAr: ["٦٪", "١٥٪", "٢٠٪", "٣٠٪"],
    optsEn: ["6%", "15%", "20%", "30%"],
    answer: 2,
    whyAr: "٦ ÷ ٣٠ = ٢٠٪ — بالظبط نسبة القاعدة في قاعدة التوازن المشهورة ٣٠/٥٠/٢٠.",
    whyEn: "6 ÷ 30 = 20% — exactly the base share in the famous 30/50/20 balance guideline.",
  },
  {
    qAr: "«الفوحان» (Sillage) معناه إيه؟",
    qEn: "What does “sillage” mean?",
    optsAr: ["العطر يفضل على الجلد كام ساعة", "ريحة العطر توصل لبعيد قد إيه وانت ماشي", "عدد النقط في الزجاجة", "سعر الزيت العطري"],
    optsEn: ["How many hours the perfume stays on skin", "How far the scent trail reaches as you walk", "The number of drops in the bottle", "The price of the perfume oil"],
    answer: 1,
    whyAr: "الفوحان هو أثر الريحة وراك وانت ماشي، أما العطر يفضل قد إيه فده الثبات — حاجتين مختلفتين.",
    whyEn: "Sillage is the scent trail behind you as you walk; how long it lasts is longevity — two different things.",
  },
  {
    qAr: "ليه ما ينفعش ترش عطر فيه برغموت على جلدك وتطلع في شمس قوية؟",
    qEn: "Why shouldn't you spray a bergamot perfume on your skin and go into strong sun?",
    optsAr: ["البرغموت بيبوظ في الشمس وريحته بتختفي", "البرغموت بيخلي الجلد حساس للشمس وممكن يعمل بقع", "الشمس بتزود فوحان العطر زيادة عن اللزوم", "مفيش مشكلة أصلًا"],
    optsEn: ["Bergamot spoils in the sun and its smell vanishes", "Bergamot makes skin sun-sensitive and can cause blotches", "The sun makes the sillage far too strong", "There is no problem at all"],
    answer: 1,
    whyAr: "زيوت حمضية زي البرغموت فيها مواد بتزود حساسية الجلد للشمس — عشان كده العطور لازم تتخفف وتتجرب بحذر.",
    whyEn: "Citrus oils like bergamot contain compounds that raise the skin's sun sensitivity — which is why perfumes must be diluted and tested with care.",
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
        kind: "perfume",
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
              "٨ أسئلة عن هرم النوتات والمثبتات والتركيزات وحسابات الزجاجة والفوحان والأمان — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the note pyramid, fixatives, concentrations, bottle maths, sillage and safety — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <FlaskConical className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function PerfumeLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PerfumeStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: PerfumeStore) => PerfumeStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };

  const concPct = CONCENTRATIONS.find((c) => c.id === store.conc)?.pct ?? 10;
  const stats = useMemo(() => blendStats(store.drops, concPct), [store.drops, concPct]);

  // Challenge detectors over the live blend.
  useEffect(() => {
    if (stats.layerDrops.top >= 3 && stats.layerDrops.heart >= 3 && stats.layerDrops.base >= 3) {
      update((s) => (s.threeLayers ? s : { ...s, threeLayers: true }));
    }
    if (stats.total >= 15 &&
        stats.layerShare.top >= 20 && stats.layerShare.top <= 40 &&
        stats.layerShare.heart >= 40 && stats.layerShare.heart <= 60 &&
        stats.layerShare.base >= 10 && stats.layerShare.base <= 30) {
      update((s) => (s.balanced ? s : { ...s, balanced: true }));
    }
    if (stats.total >= 10 && stats.longevityH >= 8) {
      update((s) => (s.longLasting ? s : { ...s, longLasting: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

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
          <FlaskConical className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر تركيب العطور", "Perfume Blending Lab")}</span>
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
              "اخلط ١٢ زيتًا عطريًا بالنقط على هرم النوتات: عليا منعشة بتطير في دقايق، وقلب زهري هو شخصية العطر، وقاعدة تقيلة من العود والصندل والمسك بتثبّت الريحة ساعات. راقب نسب الطبقات ودرجة التناسق، وبعدين شغّل محاكاة التطاير وشوف عطرك بيتغير إزاي عبر ١٢ ساعة وثباته وفوحانه، واختار تركيزك واحسب زجاجة ٥٠ مل، وسمّي عطرك واحفظه على رف إبداعاتك. خلّص التحديات الستة واكسب شارة «صانع العطور المحترف».",
              "Blend 12 essential oils by drops across the note pyramid: a fresh top that flies off in minutes, a floral heart that is the perfume's character, and a heavy base of oud, sandalwood and musk that fixes the scent for hours. Watch the layer ratios and harmony score, then run the evaporation simulation to see your perfume change across 12 hours with its longevity and sillage, pick a concentration and price a 50 ml bottle, and name your perfume and save it to your creations shelf. Finish all six challenges and earn the “Master Perfumer” badge.")}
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
                "شارة «صانع العطور المحترف» — خلّصت التحديات الستة كلها!",
                "The “Master Perfumer” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Layers className="h-3.5 w-3.5" /> {L(lang, "هرم النوتات", "Note pyramid")}</span>
            <span className="flex items-center gap-1"><Flower2 className="h-3.5 w-3.5" /> {L(lang, "١٢ زيتًا عطريًا", "12 essential oils")}</span>
            <span className="flex items-center gap-1"><Wind className="h-3.5 w-3.5" /> {L(lang, "تطاير وفوحان", "Evaporation & sillage")}</span>
            <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> {L(lang, "ثبات بالساعات", "Longevity in hours")}</span>
            <span className="flex items-center gap-1"><Waves className="h-3.5 w-3.5" /> {L(lang, "تركيزات وزجاجة", "Concentrations & bottle")}</span>
          </p>
        </section>

        <BlendStation lang={lang} store={store} stats={stats} update={update} />
        <EvaporationStation lang={lang} store={store} stats={stats} />
        <DesignStation lang={lang} store={store} stats={stats} update={update} />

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
                    {lang === "ar" ? arDigits(c.progress(store, stats)) : c.progress(store, stats)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "أزمنة التطاير والأسعار هنا تقديرات تعليمية تقريبية — العطر الحقيقي بيختلف حسب جودة الزيوت وجلدك والجو. والزيوت العطرية المركزة ما تتحطش على الجلد من غير تخفيف واختبار حساسية، وده مش بديل عن نصيحة طبيب أو صانع عطور محترف.",
                "The evaporation times and prices here are approximate teaching estimates — a real perfume varies with oil quality, your skin and the weather. Concentrated essential oils must never go on skin undiluted or untested, and this is not a substitute for a doctor's or professional perfumer's advice.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Sparkles className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: غيّر طبقة واحدة كل مرة — زوّد القاعدة بس وشوف الثبات، أو زوّد العليا بس وشوف الفوحان — عشان تحس بفرق كل طبقة لوحدها.",
              "Tip: change one layer at a time — grow only the base and watch longevity, or only the top and watch sillage — so you feel each layer's effect on its own.")}
          </p>
        </section>
      </div>
    </main>
  );
}
