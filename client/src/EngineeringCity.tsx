// بناء مدينة هندسية — Engineering City Builder.
//
// The student becomes the city's engineer: on a 6×5 plot grid
// (each plot 20 m × 20 m) they place houses, apartments, a school,
// a hospital, a park, a market, solar panels, a wind turbine, a
// water tower and a factory — and every placement is real
// engineering arithmetic: each building costs money from a fixed
// 150,000-coin budget, consumes or produces electricity and
// water, houses people and raises or lowers happiness. Roads are
// not decoration: a building only counts when a road touches it
// (the city starts with one free main road across the middle),
// exactly the connectivity rule of real city planning. Live
// dashboards show the budget, the electricity balance, the water
// balance, the population and the happiness, recomputed from the
// grid on every placement, and they punish a deficit city
// (negative power or water cuts happiness hard). Three missions
// (small village → growing town → smart city) set engineering
// targets, a maths-challenges tab turns the city's own numbers
// into area / perimeter / budget / power / water problems, a
// learn tab teaches the six engineering ideas behind the game
// (area & perimeter, budget, power balance, water balance, road
// networks, happiness & trade-offs) with worked examples, and a
// 6-question quiz closes the screen. All numbers are the game's
// own consistent planning figures written for the platform;
// nothing is fetched, no server action — the same client-only
// pattern as the sibling simulations. (Third of the seven newly
// chosen features, 2026-12-05.)

import { useEffect, useMemo, useState } from "react";
import {
  Building2, Calculator, Check, ChevronLeft, ChevronRight, Coins,
  Droplets, Eraser, Heart, Home, Leaf, Lightbulb, Moon,
  RotateCcw, Route, School, ShoppingBag, Smile, Sparkles, Sun,
  Target, Trash2, Trophy, Users, Wind, X, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

// ------------------------------------------------------------------
// Buildings — the planning catalogue. elec / water are BALANCES:
// positive = produces, negative = consumes (units: kW and
// thousand-litres/day, kept small for school arithmetic).
// ------------------------------------------------------------------
interface BuildingDef {
  id: string;
  nameAr: string; nameEn: string;
  cost: number;
  elec: number; water: number;
  pop: number; happy: number;
  color: string;
  icon: typeof Home;
  emoji: string;
  descAr: string; descEn: string;
}
const BUILDINGS: BuildingDef[] = [
  { id: "road", emoji: "🛣️", icon: Route, color: "#8a8f7a", cost: 500, elec: 0, water: 0, pop: 0, happy: 0, nameAr: "طريق", nameEn: "Road", descAr: "يوصل المباني ببعضها — المبنى من غير طريق جنبه ما بيشتغلش.", descEn: "Connects the buildings — a building with no road beside it does not work." },
  { id: "house", emoji: "🏠", icon: Home, color: "#3f7fbf", cost: 5000, elec: -2, water: -3, pop: 24, happy: 2, nameAr: "بيت", nameEn: "House", descAr: "يسكن فيه ٢٤ شخص. بيستهلك كهرباء قليلة ومياه قليلة.", descEn: "Homes 24 people. Uses a little electricity and a little water." },
  { id: "apartment", emoji: "🏢", icon: Building2, color: "#7a5fb5", cost: 12000, elec: -6, water: -8, pop: 90, happy: 1, nameAr: "عمارة سكنية", nameEn: "Apartment Block", descAr: "تسكّن ٩٠ شخص في نفس قطعة الأرض — كثافة عالية بس استهلاك أعلى.", descEn: "Homes 90 people on the same plot — high density, but higher consumption." },
  { id: "school", emoji: "🏫", icon: School, color: "#b97e10", cost: 15000, elec: -4, water: -4, pop: 0, happy: 12, nameAr: "مدرسة", nameEn: "School", descAr: "بتعلّم ولاد المدينة وترفع السعادة جدًا.", descEn: "Teaches the city's children and raises happiness a lot." },
  { id: "hospital", emoji: "🏥", icon: Heart, color: "#c93a3a", cost: 20000, elec: -8, water: -6, pop: 0, happy: 15, nameAr: "مستشفى", nameEn: "Hospital", descAr: "بيعالج أهل المدينة — أغلى مبنى خدمي وأكتر واحد بيرفع السعادة.", descEn: "Heals the city's people — the priciest service building and the biggest happiness boost." },
  { id: "park", emoji: "🌳", icon: Leaf, color: "#5d8a3c", cost: 4000, elec: 0, water: -2, pop: 0, happy: 10, nameAr: "حديقة", nameEn: "Park", descAr: "مساحة خضرا للعب والراحة. رخيصة وبترفع السعادة، بس محتاجة ريّ.", descEn: "Green space for play and rest. Cheap and happiness-raising, but needs watering." },
  { id: "market", emoji: "🏪", icon: ShoppingBag, color: "#c96a2c", cost: 11000, elec: -3, water: -2, pop: 0, happy: 6, nameAr: "سوق", nameEn: "Market", descAr: "الناس بتشتري منه احتياجاتها — خدمة أساسية لأي مدينة.", descEn: "People buy what they need here — an essential service for any city." },
  { id: "solar", emoji: "☀️", icon: Sun, color: "#d9a514", cost: 18000, elec: 28, water: 0, pop: 0, happy: 2, nameAr: "محطة طاقة شمسية", nameEn: "Solar Plant", descAr: "بتنتج ٢٨ كهرباء من الشمس — قلب المدينة الذكية.", descEn: "Produces 28 electricity from the sun — the heart of a smart city." },
  { id: "wind", emoji: "🌬️", icon: Wind, color: "#2f8f83", cost: 14000, elec: 18, water: 0, pop: 0, happy: 1, nameAr: "توربين رياح", nameEn: "Wind Turbine", descAr: "بينتج ١٨ كهرباء من الهواء — أرخص من الشمسية وإنتاجه أقل.", descEn: "Produces 18 electricity from the wind — cheaper than solar, with less output." },
  { id: "waterTower", emoji: "💧", icon: Droplets, color: "#3f8fbf", cost: 12000, elec: -2, water: 32, pop: 0, happy: 2, nameAr: "محطة مياه", nameEn: "Water Station", descAr: "بتوفّر ٣٢ مياه للمدينة كلها وبتستهلك كهرباء بسيطة لضخّها.", descEn: "Supplies 32 water to the whole city, using a little electricity for pumping." },
  { id: "factory", emoji: "🏭", icon: Building2, color: "#6b6f66", cost: 16000, elec: -10, water: -5, pop: 0, happy: -6, nameAr: "مصنع", nameEn: "Factory", descAr: "بيشغّل الناس وبيصنع منتجات، بس بيستهلك كتير وبيقلّل السعادة بالتلوث — وازِن قرارك!", descEn: "Employs people and makes products, but consumes a lot and lowers happiness with pollution — weigh your decision!" },
];
const buildingOf = (id: string): BuildingDef => BUILDINGS.find((b) => b.id === id) ?? BUILDINGS[0]!;

// ------------------------------------------------------------------
// Grid — 6 columns × 5 rows of 20 m × 20 m plots.
// ------------------------------------------------------------------
const COLS = 6;
const ROWS = 5;
const CELLS = COLS * ROWS;
const PLOT_M = 20; // each plot is 20 m × 20 m = 400 m²
const START_BUDGET = 150000;

function initialGrid(): (string | null)[] {
  const g: (string | null)[] = Array.from({ length: CELLS }, () => null);
  // The free main road: the whole middle row (row index 2).
  for (let c = 0; c < COLS; c++) g[2 * COLS + c] = "road";
  return g;
}
const MAIN_ROAD_CELLS = new Set(Array.from({ length: COLS }, (_, c) => 2 * COLS + c));

function neighbours(idx: number): number[] {
  const r = Math.floor(idx / COLS);
  const c = idx % COLS;
  const out: number[] = [];
  if (r > 0) out.push(idx - COLS);
  if (r < ROWS - 1) out.push(idx + COLS);
  if (c > 0) out.push(idx - 1);
  if (c < COLS - 1) out.push(idx + 1);
  return out;
}

// ------------------------------------------------------------------
// Missions — engineering targets over the live city.
// ------------------------------------------------------------------
interface MissionCond { labelAr: string; labelEn: string; ok: (s: CityStats) => boolean }
interface Mission { id: string; nameAr: string; nameEn: string; emoji: string; conds: MissionCond[] }
interface CityStats {
  spent: number; remaining: number;
  elecProd: number; elecUse: number; elecBalance: number;
  waterProd: number; waterUse: number; waterBalance: number;
  pop: number; happiness: number;
  roads: number; roadLengthM: number; builtPlots: number; builtAreaM2: number;
  connected: number; disconnected: number;
  counts: Record<string, number>;
  score: number;
}
const MISSIONS: Mission[] = [
  {
    id: "village", emoji: "🏡", nameAr: "المهمة ١ — قرية صغيرة", nameEn: "Mission 1 — Small Village",
    conds: [
      { labelAr: "سكّن ٥٠ شخص على الأقل (بيوت متصلة بالطرق)", labelEn: "House at least 50 people (road-connected homes)", ok: (s) => s.pop >= 50 },
      { labelAr: "السعادة ٦٠٪ على الأقل", labelEn: "Happiness at least 60%", ok: (s) => s.happiness >= 60 },
      { labelAr: "الكهرباء متوازنة أو فائضة (الميزان ≥ صفر)", labelEn: "Electricity balanced or in surplus (balance ≥ 0)", ok: (s) => s.elecBalance >= 0 },
      { labelAr: "المياه متوازنة أو فائضة (الميزان ≥ صفر)", labelEn: "Water balanced or in surplus (balance ≥ 0)", ok: (s) => s.waterBalance >= 0 },
    ],
  },
  {
    id: "town", emoji: "🏘️", nameAr: "المهمة ٢ — بلدة نامية", nameEn: "Mission 2 — Growing Town",
    conds: [
      { labelAr: "سكّن ١٥٠ شخص على الأقل", labelEn: "House at least 150 people", ok: (s) => s.pop >= 150 },
      { labelAr: "السعادة ٧٠٪ على الأقل", labelEn: "Happiness at least 70%", ok: (s) => s.happiness >= 70 },
      { labelAr: "ابنِ مدرسة واحدة على الأقل", labelEn: "Build at least one school", ok: (s) => (s.counts["school"] ?? 0) >= 1 },
      { labelAr: "ابنِ حديقة واحدة على الأقل", labelEn: "Build at least one park", ok: (s) => (s.counts["park"] ?? 0) >= 1 },
      { labelAr: "الكهرباء والمياه متوازنتان معًا", labelEn: "Electricity and water both balanced", ok: (s) => s.elecBalance >= 0 && s.waterBalance >= 0 },
    ],
  },
  {
    id: "smart", emoji: "🌆", nameAr: "المهمة ٣ — مدينة ذكية", nameEn: "Mission 3 — Smart City",
    conds: [
      { labelAr: "سكّن ٣٠٠ شخص على الأقل", labelEn: "House at least 300 people", ok: (s) => s.pop >= 300 },
      { labelAr: "السعادة ٨٠٪ على الأقل", labelEn: "Happiness at least 80%", ok: (s) => s.happiness >= 80 },
      { labelAr: "فائض كهرباء ١٠ على الأقل (طاقة نظيفة زيادة)", labelEn: "Electricity surplus of at least 10", ok: (s) => s.elecBalance >= 10 },
      { labelAr: "فائض مياه ٨ على الأقل", labelEn: "Water surplus of at least 8", ok: (s) => s.waterBalance >= 8 },
      { labelAr: "مستشفى + سوق + مصدر طاقة متجددة (شمسية أو رياح)", labelEn: "A hospital + a market + a renewable source (solar or wind)", ok: (s) => (s.counts["hospital"] ?? 0) >= 1 && (s.counts["market"] ?? 0) >= 1 && ((s.counts["solar"] ?? 0) + (s.counts["wind"] ?? 0)) >= 1 },
    ],
  },
];

// ------------------------------------------------------------------
// Maths challenges — applied problems in the city's own numbers.
// ------------------------------------------------------------------
interface MathQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string; topicAr: string; topicEn: string }
const MATH_QS: MathQ[] = [
  { topicAr: "المساحة", topicEn: "Area", qAr: "قطعة أرض في مدينتك مقاسها ٢٠ م × ٢٠ م. مساحتها كام متر مربع؟", qEn: "A plot in your city measures 20 m × 20 m. What is its area in square metres?", optionsAr: ["٤٠ م²", "٢٠٠ م²", "٤٠٠ م²", "٨٠٠ م²"], optionsEn: ["40 m²", "200 m²", "400 m²", "800 m²"], answer: 2, whyAr: "المساحة = الطول × العرض = ٢٠ × ٢٠ = ٤٠٠ م². (٤٠ دي المحيط — ما تتلخبطش بينهم!)", whyEn: "Area = length × width = 20 × 20 = 400 m². (40 is the perimeter — don't mix them up!)" },
  { topicAr: "المحيط وتكلفة السور", topicEn: "Perimeter & fence cost", qAr: "حديقة مستطيلة ٣٠ م × ١٠ م هتعمل لها سور حوالينها، ومتر السور بـ١٠٠ جنيه. تكلفة السور كام؟", qEn: "A rectangular park 30 m × 10 m needs a fence all around it, and one metre of fence costs 100 pounds. What does the fence cost?", optionsAr: ["٣٠٠٠ جنيه", "٤٠٠٠ جنيه", "٨٠٠٠ جنيه", "٣٠٠٠٠ جنيه"], optionsEn: ["3,000", "4,000", "8,000", "30,000"], answer: 2, whyAr: "المحيط = ٢ × (الطول + العرض) = ٢ × ٤٠ = ٨٠ م، والتكلفة = ٨٠ × ١٠٠ = ٨٠٠٠ جنيه.", whyEn: "Perimeter = 2 × (length + width) = 2 × 40 = 80 m, and the cost = 80 × 100 = 8,000 pounds." },
  { topicAr: "ميزان الكهرباء", topicEn: "Power balance", qAr: "مدينة فيها محطة شمسية بتنتج ٢٨، وبيوت ومدرسة بيستهلكوا ٢+٢+٤ = ٨. ميزان الكهرباء كام؟", qEn: "A city has a solar plant producing 28, and houses and a school consuming 2+2+4 = 8. What is the electricity balance?", optionsAr: ["−٢٠ (عجز)", "صفر", "+٢٠ (فائض)", "+٣٦"], optionsEn: ["−20 (deficit)", "Zero", "+20 (surplus)", "+36"], answer: 2, whyAr: "الميزان = الإنتاج − الاستهلاك = ٢٨ − ٨ = +٢٠، والزائد ده فائض تقدر تبني بيه مباني جديدة.", whyEn: "Balance = production − consumption = 28 − 8 = +20, and that surplus lets you power new buildings." },
  { topicAr: "الميزانية", topicEn: "Budget", qAr: "ميزانيتك ١٠٠٠٠٠. بنيت بيتين (٥٠٠٠ الواحد) ومدرسة (١٥٠٠٠) وطريقين (٥٠٠ الواحد). فاضل معاك كام؟", qEn: "Your budget is 100,000. You built two houses (5,000 each), a school (15,000) and two roads (500 each). How much is left?", optionsAr: ["٢٤٠٠٠", "٧٤٠٠٠", "٨٤٠٠٠", "٧٦٠٠٠"], optionsEn: ["24,000", "74,000", "84,000", "76,000"], answer: 1, whyAr: "المصروف = ١٠٠٠٠ + ١٥٠٠٠ + ١٠٠٠ = ٢٦٠٠٠، والباقي = ١٠٠٠٠٠ − ٢٦٠٠٠ = ٧٤٠٠٠.", whyEn: "Spent = 10,000 + 15,000 + 1,000 = 26,000, so what remains = 100,000 − 26,000 = 74,000." },
  { topicAr: "أطوال الطرق", topicEn: "Road lengths", qAr: "صف الطريق الرئيسي في مدينتك ٦ قطع، وكل قطعة طولها ٢٠ م. طول الطريق كله كام؟ ولو عايز ترصفه والمتر بـ٥٠ جنيه، التكلفة كام؟", qEn: "Your city's main road row has 6 plots, each 20 m long. How long is the whole road — and at 50 pounds per metre, what does paving it cost?", optionsAr: ["٦٠ م — ٣٠٠٠ جنيه", "١٢٠ م — ٦٠٠٠ جنيه", "١٢٠ م — ٦٠٠٠٠ جنيه", "٢٤٠ م — ٦٠٠٠ جنيه"], optionsEn: ["60 m — 3,000", "120 m — 6,000", "120 m — 60,000", "240 m — 6,000"], answer: 1, whyAr: "الطول = ٦ × ٢٠ = ١٢٠ م، وتكلفة الرصف = ١٢٠ × ٥٠ = ٦٠٠٠ جنيه.", whyEn: "Length = 6 × 20 = 120 m, and paving costs 120 × 50 = 6,000 pounds." },
];

// ------------------------------------------------------------------
// Learn concepts
// ------------------------------------------------------------------
interface Concept { id: string; icon: typeof Calculator; color: string; titleAr: string; titleEn: string; bodyAr: string; bodyEn: string; formulaAr: string; formulaEn: string; exampleAr: string; exampleEn: string }
const CONCEPTS: Concept[] = [
  { id: "area", icon: Calculator, color: "#3f7fbf", titleAr: "المساحة والمحيط", titleEn: "Area & Perimeter", bodyAr: "المساحة هي مقدار الأرض اللي بياخدها المبنى (بالمتر المربع)، والمحيط هو طول الحدود حواليها (بالمتر). المهندس بيحسب المساحة عشان يعرف الأرض تكفي ولا لأ، والمحيط عشان يحسب تكلفة السور والرصف.", bodyEn: "Area is how much land a building takes (in square metres); perimeter is the length of the boundary around it (in metres). An engineer computes area to know whether the land fits, and perimeter to price fences and paving.", formulaAr: "المساحة = الطول × العرض · المحيط = ٢ × (الطول + العرض)", formulaEn: "Area = length × width · Perimeter = 2 × (length + width)", exampleAr: "قطعة مدينتك ٢٠×٢٠: مساحتها ٤٠٠ م² ومحيطها ٨٠ م.", exampleEn: "Your city plot is 20×20: its area is 400 m² and its perimeter 80 m." },
  { id: "budget", icon: Coins, color: "#b97e10", titleAr: "الميزانية", titleEn: "The Budget", bodyAr: "كل مشروع هندسي ليه مبلغ محدد. المهندس الشاطر بيخطط قبل ما يبني: يحسب تكلفة كل مبنى، ويجمع، ويتأكد إن المجموع أقل من الميزانية — ويسيب احتياطي للطوارئ. لو الفلوس خلصت في النص، المشروع بيقف!", bodyEn: "Every engineering project has a fixed amount of money. A good engineer plans before building: prices every building, adds them up, checks the total stays under budget — and keeps a reserve for surprises. If the money runs out halfway, the project stops!", formulaAr: "الباقي = الميزانية − مجموع التكاليف", formulaEn: "Remaining = budget − total costs", exampleAr: "ميزانية ١٠٠٠٠٠ − (بيت ٥٠٠٠ + حديقة ٤٠٠٠) = ٩١٠٠٠ باقية.", exampleEn: "Budget 100,000 − (house 5,000 + park 4,000) = 91,000 left." },
  { id: "power", icon: Zap, color: "#d9a514", titleAr: "ميزان الكهرباء", titleEn: "The Power Balance", bodyAr: "المدينة لازم تنتج كهرباء قدّ اللي بتستهلكها على الأقل. المحطات الشمسية وتوربينات الرياح بتنتج، والبيوت والمباني بتستهلك. لو الاستهلاك أكبر من الإنتاج، النور بيقطع والسعادة بتنهار — الحل: محطات أكتر أو مباني أقل استهلاكًا.", bodyEn: "A city must produce at least as much electricity as it consumes. Solar plants and wind turbines produce; homes and buildings consume. If consumption beats production, the lights go out and happiness collapses — the fix is more plants or thriftier buildings.", formulaAr: "ميزان الكهرباء = مجموع الإنتاج − مجموع الاستهلاك", formulaEn: "Power balance = total production − total consumption", exampleAr: "شمسية ٢٨ + رياح ١٨ = ٤٦ إنتاج، واستهلاك ٣٠ → فائض +١٦.", exampleEn: "Solar 28 + wind 18 = 46 produced, consumption 30 → surplus +16." },
  { id: "water", icon: Droplets, color: "#3f8fbf", titleAr: "ميزان المياه", titleEn: "The Water Balance", bodyAr: "نفس فكرة الكهرباء بالضبط: محطة المياه بتوفر المياه، وكل مبنى بيستهلك على قدّ ناسه ونشاطه (العمارة بتستهلك أكتر من البيت، والحديقة محتاجة ريّ). مدينة عطشانة مدينة تعيسة — وازِن قبل ما تبني.", bodyEn: "Exactly the same idea as electricity: the water station supplies water, and every building consumes according to its people and activity (an apartment block uses more than a house; a park needs watering). A thirsty city is an unhappy city — balance before you build.", formulaAr: "ميزان المياه = المياه المتوفرة − مجموع الاستهلاك", formulaEn: "Water balance = water supplied − total consumption", exampleAr: "محطة ٣٢ − (بيتان ٦ + مدرسة ٤ + حديقة ٢) = فائض +٢٠.", exampleEn: "Station 32 − (two houses 6 + school 4 + park 2) = surplus +20." },
  { id: "roads", icon: Route, color: "#8a8f7a", titleAr: "شبكات الطرق والاتصال", titleEn: "Road Networks & Connectivity", bodyAr: "المبنى اللي مش واصل لطريق كأنه مش موجود: الناس والعربيات والخدمات مش هتوصله. عشان كده المهندس بيرسم شبكة الطرق الأول أو مع البناء، وبيحسب طولها وتكلفتها — كل قطعة طريق ٢٠ م بـ٥٠٠. الطريق الرئيسي في مدينتك جاهز هدية في النص، وانت بتفرّع منه.", bodyEn: "A building with no road reaching it might as well not exist: people, vehicles and services cannot get to it. So the engineer draws the road network first or alongside building, and prices its length — every road plot is 20 m at 500. Your city's main road comes free across the middle; you branch off it.", formulaAr: "طول الشبكة = عدد قطع الطريق × ٢٠ م", formulaEn: "Network length = number of road plots × 20 m", exampleAr: "الطريق الرئيسي ٦ قطع = ١٢٠ م جاهز — فرّع قطعتين توصل للصف اللي فوقه.", exampleEn: "The main road is 6 plots = 120 m ready-made — branch two plots to reach the row above it." },
  { id: "happy", icon: Smile, color: "#c25e7e", titleAr: "السعادة والمفاضلات", titleEn: "Happiness & Trade-offs", bodyAr: "الهندسة مش أرقام بس — كل قرار ليه مكسب وخسارة: العمارة بتسكّن ناس كتير بس بتستهلك كتير، والمصنع بيشغّل الناس بس بيلوّث ويقلّل السعادة، والحديقة رخيصة وبترفع السعادة بس مش بتسكّن حد. المهندس الشاطر بيوازن بينهم كلهم في نفس الوقت.", bodyEn: "Engineering is not just numbers — every decision has a gain and a cost: an apartment block houses many people but consumes a lot, a factory employs people but pollutes and lowers happiness, a park is cheap and happiness-raising but houses nobody. A good engineer balances all of them at once.", formulaAr: "السعادة = ٥٠ أساسية + مكاسب المباني المتصلة − عقوبات العجز", formulaEn: "Happiness = 50 base + connected buildings' gains − deficit penalties", exampleAr: "مدرسة +١٢ وحديقة +١٠ ومستشفى +١٥ = ٨٧٪ — بس عجز كهرباء واحد بيخصم ٢٥!", exampleEn: "School +12, park +10, hospital +15 = 87% — but one power deficit subtracts 25!" },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
const QUIZ: MathQ[] = [
  { topicAr: "", topicEn: "", qAr: "مساحة مستطيل طوله ١٢ م وعرضه ٥ م كام؟", qEn: "What is the area of a rectangle 12 m long and 5 m wide?", optionsAr: ["١٧ م²", "٣٤ م²", "٦٠ م²", "١٢٠ م²"], optionsEn: ["17 m²", "34 m²", "60 m²", "120 m²"], answer: 2, whyAr: "المساحة = الطول × العرض = ١٢ × ٥ = ٦٠ م². (٣٤ دي المحيط!)", whyEn: "Area = length × width = 12 × 5 = 60 m². (34 is the perimeter!)" },
  { topicAr: "", topicEn: "", qAr: "مدينة بتستهلك ٤٠ كهرباء وبتنتج ٢٥ بس. المدينة دي وضعها إيه؟", qEn: "A city consumes 40 electricity and produces only 25. What is its situation?", optionsAr: ["فائض ١٥", "متوازنة", "عجز ١٥ — لازم محطة إنتاج جديدة", "فائض ٦٥"], optionsEn: ["Surplus 15", "Balanced", "Deficit 15 — it needs a new power plant", "Surplus 65"], answer: 2, whyAr: "الميزان = ٢٥ − ٤٠ = −١٥: عجز. الحل محطة شمسية أو توربين رياح جديد.", whyEn: "Balance = 25 − 40 = −15: a deficit. The fix is a new solar plant or wind turbine." },
  { topicAr: "", topicEn: "", qAr: "ليه المبنى اللي ملوش طريق جنبه ما بيشتغلش في المدينة الحقيقية؟", qEn: "Why does a building with no road beside it not work in a real city?", optionsAr: ["لأنه بيبقى غامق", "لأن الناس والخدمات والعربيات مش هتعرف توصله", "لأنه بيستهلك كهرباء زيادة", "لأنه بيبقى أرخص"], optionsEn: ["Because it becomes dark", "Because people, services and vehicles cannot reach it", "Because it uses extra electricity", "Because it becomes cheaper"], answer: 1, whyAr: "الطريق هو وسيلة الوصول: سكان وخدمات وإسعاف وبضائع — من غيره المبنى معزول وملوش فايدة.", whyEn: "The road is the way in: residents, services, ambulances and goods — without it the building is isolated and useless." },
  { topicAr: "", topicEn: "", qAr: "معاك ٣٠٠٠٠ وعايز تسكّن أكبر عدد: بيت بـ٥٠٠٠ بيسكّن ٢٤، وعمارة بـ١٢٠٠٠ بتسكّن ٩٠. أنهي اختيار أذكى للسكان؟", qEn: "You have 30,000 and want to house the most people: a house at 5,000 houses 24; an apartment block at 12,000 houses 90. Which choice houses more?", optionsAr: ["٦ بيوت = ١٤٤ شخص", "عمارتان = ١٨٠ شخص (وفاضل ٦٠٠٠)", "الاختيارين زي بعض", "٣ بيوت وعمارة = ١٦٢"], optionsEn: ["6 houses = 144 people", "2 apartment blocks = 180 people (6,000 left)", "Both are the same", "3 houses + 1 block = 162"], answer: 1, whyAr: "عمارتان بـ٢٤٠٠٠ بيسكّنوا ١٨٠ شخص — أكتر من ٦ بيوت (١٤٤) وبفلوس أقل. دي اسمها الكثافة السكانية!", whyEn: "Two blocks at 24,000 house 180 people — more than 6 houses (144) for less money. That is called population density!" },
  { topicAr: "", topicEn: "", qAr: "محيط مربع طول ضلعه ٩ م كام؟", qEn: "What is the perimeter of a square with 9 m sides?", optionsAr: ["١٨ م", "٣٦ م", "٨١ م", "٩ م"], optionsEn: ["18 m", "36 m", "81 m", "9 m"], answer: 1, whyAr: "محيط المربع = ٤ × طول الضلع = ٤ × ٩ = ٣٦ م. (٨١ دي المساحة!)", whyEn: "A square's perimeter = 4 × side = 4 × 9 = 36 m. (81 is the area!)" },
  { topicAr: "", topicEn: "", qAr: "حديقة ومدرسة ومستشفى بيرفعوا سعادة المدينة، ومصنع واحد بيقلّلها شوية. ده بيعلمك إيه عن الهندسة؟", qEn: "A park, a school and a hospital raise a city's happiness, while one factory lowers it a little. What does that teach about engineering?", optionsAr: ["إن المصانع ممنوعة", "إن كل قرار هندسي ليه مكسب وخسارة ولازم نوازن بينهم", "إن السعادة مش مهمة", "إن أرخص مبنى هو الأفضل دايمًا"], optionsEn: ["That factories are banned", "That every engineering decision has a gain and a cost, and we must balance them", "That happiness does not matter", "That the cheapest building is always best"], answer: 1, whyAr: "دي المفاضلة (Trade-off): المهندس بيوازن السكان والخدمات والطاقة والمياه والسعادة والميزانية مع بعض — مفيش قرار مكسبه صافٍ دايمًا.", whyEn: "That is the trade-off: the engineer balances people, services, power, water, happiness and budget together — no decision is pure gain." },
];

// ------------------------------------------------------------------
// Device-local progress
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-engineeringcity-v1";
interface Progress { missionsDone: string[]; bestScore: number; bestQuiz: number; bestMath: number }
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { missionsDone: [], bestScore: 0, bestQuiz: 0, bestMath: 0 };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      missionsDone: Array.isArray(p.missionsDone) ? p.missionsDone.filter((x): x is string => typeof x === "string") : [],
      bestScore: typeof p.bestScore === "number" ? p.bestScore : 0,
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      bestMath: typeof p.bestMath === "number" ? p.bestMath : 0,
    };
  } catch { return { missionsDone: [], bestScore: 0, bestQuiz: 0, bestMath: 0 }; }
}
function saveProgress(p: Progress) { try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ } }

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function EngineeringCityScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"build" | "missions" | "learn" | "quiz">("build");
  const [progress, setProgress] = useState<Progress>(loadProgress);

  // ---- city state ----
  const [grid, setGrid] = useState<(string | null)[]>(initialGrid);
  const [budget, setBudget] = useState(START_BUDGET);
  const [tool, setTool] = useState<string>("house"); // building id or "erase"
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);

  const stats: CityStats = useMemo(() => {
    const counts: Record<string, number> = {};
    let elecProd = 0, elecUse = 0, waterProd = 0, waterUse = 0;
    let pop = 0, happyGain = 0, roads = 0, builtPlots = 0, connected = 0, disconnected = 0;
    const isRoad = (i: number) => grid[i] === "road";
    const isConnected = (i: number) => neighbours(i).some((n) => isRoad(n));
    for (let i = 0; i < CELLS; i++) {
      const id = grid[i];
      if (!id) continue;
      const b = buildingOf(id);
      counts[id] = (counts[id] ?? 0) + 1;
      if (id === "road") { roads++; continue; }
      builtPlots++;
      // Utilities (solar / wind / water station) serve the whole
      // city grid — they count even before a branch road reaches
      // them, like real plants feeding a network. Every other
      // building must touch a road to count.
      const utility = b.elec > 0 || b.water > 0;
      const active = utility || isConnected(i);
      if (!utility) { if (active) connected++; else disconnected++; }
      if (b.elec > 0) elecProd += b.elec; else if (active) elecUse += -b.elec;
      if (b.water > 0) waterProd += b.water; else if (active) waterUse += -b.water;
      if (active) { pop += b.pop; happyGain += b.happy; }
    }
    const elecBalance = elecProd - elecUse;
    const waterBalance = waterProd - waterUse;
    let happiness = 50 + happyGain;
    if (builtPlots > 0 && elecBalance < 0) happiness -= 25;
    if (builtPlots > 0 && waterBalance < 0) happiness -= 25;
    happiness = Math.max(0, Math.min(100, happiness));
    const spent = START_BUDGET - budget;
    const score = pop + happiness * 2 + Math.max(0, elecBalance) + Math.max(0, waterBalance) + roads * 2;
    return {
      spent, remaining: budget,
      elecProd, elecUse, elecBalance,
      waterProd, waterUse, waterBalance,
      pop, happiness,
      roads, roadLengthM: roads * PLOT_M,
      builtPlots, builtAreaM2: builtPlots * PLOT_M * PLOT_M,
      connected, disconnected,
      counts, score,
    };
  }, [grid, budget]);

  // Latch mission completions + best score whenever the city qualifies.
  useEffect(() => {
    setProgress((p) => {
      let next = p;
      const newly = MISSIONS.filter((m) => !p.missionsDone.includes(m.id) && m.conds.every((c) => c.ok(stats))).map((m) => m.id);
      if (newly.length > 0) next = { ...next, missionsDone: [...next.missionsDone, ...newly] };
      if (stats.score > next.bestScore && stats.builtPlots > 0) next = { ...next, bestScore: stats.score };
      if (next !== p) saveProgress(next);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  const tapCell = (idx: number) => {
    setSelectedCell(idx);
    const current = grid[idx];
    if (tool === "erase") {
      if (!current) { setFeedback(L(lang, "القطعة دي فاضية أصلًا — اختر مبنى وابنِ عليها!", "That plot is already empty — pick a building and build on it!")); return; }
      if (MAIN_ROAD_CELLS.has(idx) && current === "road") {
        setFeedback(L(lang, "الطريق الرئيسي ده هدية جاهزة ومش بيتهدّ — هو شريان مدينتك.", "The main road is a ready-made gift and cannot be demolished — it is your city's artery."));
        return;
      }
      const refund = Math.floor(buildingOf(current).cost / 2);
      const next = [...grid];
      next[idx] = null;
      setGrid(next);
      setBudget((b) => b + refund);
      setFeedback(L(lang, `هدّيت ${buildingOf(current).nameAr} ورجع لك ${nf(lang, refund)} (نص تكلفته).`, `You demolished the ${buildingOf(current).nameEn} and got ${nf(lang, refund)} back (half its cost).`));
      return;
    }
    if (current) {
      setFeedback(L(lang, `القطعة دي عليها ${buildingOf(current).nameAr} — هدّها بأداة الهدم الأول لو عايز تغيّرها.`, `That plot already holds a ${buildingOf(current).nameEn} — demolish it with the erase tool first if you want to change it.`));
      return;
    }
    const def = buildingOf(tool);
    if (budget < def.cost) {
      setFeedback(L(lang, `ميزانيتك مش مكفية! ${def.nameAr} بيكلف ${nf(lang, def.cost)} ومعاك ${nf(lang, budget)} بس — هدّ مبنى أو اختر أرخص.`, `Your budget is not enough! The ${def.nameEn} costs ${nf(lang, def.cost)} and you only have ${nf(lang, budget)} — demolish something or pick cheaper.`));
      return;
    }
    const next = [...grid];
    next[idx] = tool;
    setGrid(next);
    setBudget((b) => b - def.cost);
    const connectedNow = neighbours(idx).some((n) => next[n] === "road");
    if (tool !== "road" && !(def.elec > 0 || def.water > 0) && !connectedNow) {
      setFeedback(L(lang, `اتبنى ${def.nameAr} — بس خد بالك: مفيش طريق جنبه، فمش هيشتغل ولا هيسكّن حد لحد ما توصّله بطريق!`, `Built the ${def.nameEn} — but watch out: no road touches it, so it will not work or house anyone until you connect it with a road!`));
    } else {
      setFeedback(L(lang, `اتبنى ${def.nameAr} بـ${nf(lang, def.cost)} ✓ فاضل معاك ${nf(lang, budget - def.cost)}.`, `Built the ${def.nameEn} for ${nf(lang, def.cost)} ✓ You have ${nf(lang, budget - def.cost)} left.`));
    }
  };

  const resetCity = () => {
    setGrid(initialGrid());
    setBudget(START_BUDGET);
    setSelectedCell(null);
    setFeedback(L(lang, "بدأت مدينة جديدة: أرض فاضية وطريق رئيسي جاهز وميزانية كاملة ١٥٠٠٠٠.", "A new city started: empty land, a ready main road and a full budget of 150,000."));
  };

  // ---- maths challenges state ----
  const [mathPicks, setMathPicks] = useState<Record<number, number>>({});
  const mathAnswered = Object.keys(mathPicks).length;
  const mathScore = MATH_QS.reduce((n, q, i) => n + (mathPicks[i] === q.answer ? 1 : 0), 0);
  const pickMath = (qi: number, oi: number) => {
    if (mathPicks[qi] !== undefined) return;
    const next = { ...mathPicks, [qi]: oi };
    setMathPicks(next);
    if (Object.keys(next).length === MATH_QS.length) {
      const score = MATH_QS.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((p) => { const np = { ...p, bestMath: Math.max(p.bestMath, score) }; saveProgress(np); return np; });
    }
  };

  // ---- quiz state ----
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((n, q, i) => n + (quizPicks[i] === q.answer ? 1 : 0), 0);
  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((p) => { const np = { ...p, bestQuiz: Math.max(p.bestQuiz, score) }; saveProgress(np); return np; });
    }
  };

  const toolDef = tool !== "erase" ? buildingOf(tool) : null;
  const selId = selectedCell !== null ? grid[selectedCell] : null;
  const balanceChip = (balance: number) => balance > 0 ? "var(--good)" : balance < 0 ? "var(--bad)" : "var(--dim)";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Building2 className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "بناء مدينة هندسية", "Engineering City Builder")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "انت مهندس المدينة دي! معاك ميزانية ١٥٠٠٠٠ وأرض ٦×٥ قطع (كل قطعة ٢٠م × ٢٠م) وطريق رئيسي جاهز في النص. ابنِ بيوت وعمارات ومدرسة ومستشفى وحديقة وسوق — بس خليك مهندس شاطر: كل مبنى بيكلف فلوس وبيستهلك كهرباء ومياه، ولازم طريق يوصله عشان يشتغل. وازِن الميزانية والكهرباء والمياه والسعادة مع بعض وخلّص المهام التلاتة: قرية صغيرة، بلدة نامية، وبعدين مدينة ذكية!",
            "You are this city's engineer! You have a budget of 150,000, a 6×5 land of plots (each 20 m × 20 m) and a ready main road across the middle. Build houses, apartment blocks, a school, a hospital, a park and a market — but be a smart engineer: every building costs money and consumes electricity and water, and a road must reach it for it to work. Balance the budget, power, water and happiness together and complete the three missions: a small village, a growing town, then a smart city!")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Target className="h-4 w-4" />
            {L(lang, `خلّصت ${progress.missionsDone.length} من ${MISSIONS.length} مهام`, `Completed ${progress.missionsDone.length} of ${MISSIONS.length} missions`)}
          </span>
          {progress.bestScore > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل نتيجة مدينة: ${nf(lang, progress.bestScore)}`, `Best city score: ${nf(lang, progress.bestScore)}`)}
            </span>
          )}
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Lightbulb className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${progress.bestQuiz}/${QUIZ.length}`, `Best quiz: ${progress.bestQuiz}/${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-2" role="tablist" aria-label={L(lang, "أقسام بناء المدينة", "City builder sections")}>
        {([
          { id: "build" as const, ar: "ابنِ مدينتك", en: "Build", icon: Building2 },
          { id: "missions" as const, ar: "المهام والحساب", en: "Missions & Maths", icon: Target },
          { id: "learn" as const, ar: "تعلّم الهندسة", en: "Learn", icon: Calculator },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "build" && (
        <>
          {/* Live dashboard */}
          <section className="grid grid-cols-2 gap-2.5" aria-label={L(lang, "لوحة أرقام المدينة الحية", "The city's live dashboard")}>
            <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
              <p className="flex items-center gap-1.5 text-xs font-bold text-dim"><Coins className="h-4 w-4" style={{ color: "var(--gold)" }} />{L(lang, "الميزانية الباقية", "Budget left")}</p>
              <p className="mt-1 font-display text-2xl font-black text-ink">{nf(lang, stats.remaining)}</p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={stats.remaining} aria-valuemin={0} aria-valuemax={START_BUDGET} aria-label={L(lang, "الميزانية الباقية", "Budget left")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(stats.remaining / START_BUDGET) * 100}%`, background: stats.remaining < 15000 ? "var(--bad)" : "var(--gold)" }} />
              </div>
              <p className="mt-1 text-[11px] font-bold text-dim">{L(lang, `اتصرف ${nf(lang, stats.spent)} من ${nf(lang, START_BUDGET)}`, `Spent ${nf(lang, stats.spent)} of ${nf(lang, START_BUDGET)}`)}</p>
            </div>
            <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
              <p className="flex items-center gap-1.5 text-xs font-bold text-dim"><Users className="h-4 w-4 text-accent" />{L(lang, "السكان", "Population")}</p>
              <p className="mt-1 font-display text-2xl font-black text-ink">{nf(lang, stats.pop)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-dim"><Smile className="h-4 w-4" style={{ color: "#c25e7e" }} />{L(lang, "السعادة", "Happiness")} <span className="font-display text-base font-black" style={{ color: stats.happiness >= 70 ? "var(--good)" : stats.happiness >= 50 ? "var(--gold)" : "var(--bad)" }}>{nf(lang, stats.happiness)}٪</span></p>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={stats.happiness} aria-valuemin={0} aria-valuemax={100} aria-label={L(lang, "السعادة", "Happiness")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${stats.happiness}%`, background: stats.happiness >= 70 ? "var(--good)" : stats.happiness >= 50 ? "var(--gold)" : "var(--bad)" }} />
              </div>
            </div>
            <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
              <p className="flex items-center gap-1.5 text-xs font-bold text-dim"><Zap className="h-4 w-4" style={{ color: "#d9a514" }} />{L(lang, "ميزان الكهرباء", "Power balance")}</p>
              <p className="mt-1 font-display text-2xl font-black" style={{ color: balanceChip(stats.elecBalance) }}>{stats.elecBalance > 0 ? "+" : ""}{nf(lang, stats.elecBalance)}</p>
              <p className="mt-0.5 text-[11px] font-bold leading-relaxed text-dim">{L(lang, `إنتاج ${nf(lang, stats.elecProd)} − استهلاك ${nf(lang, stats.elecUse)}`, `Produces ${nf(lang, stats.elecProd)} − uses ${nf(lang, stats.elecUse)}`)}</p>
              {stats.elecBalance < 0 && <p className="mt-1 text-[11px] font-bold" style={{ color: "var(--bad)" }}>{L(lang, "⚠ عجز! النور هيقطع — ابنِ محطة إنتاج", "⚠ Deficit! The lights will fail — build a power plant")}</p>}
            </div>
            <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
              <p className="flex items-center gap-1.5 text-xs font-bold text-dim"><Droplets className="h-4 w-4" style={{ color: "#3f8fbf" }} />{L(lang, "ميزان المياه", "Water balance")}</p>
              <p className="mt-1 font-display text-2xl font-black" style={{ color: balanceChip(stats.waterBalance) }}>{stats.waterBalance > 0 ? "+" : ""}{nf(lang, stats.waterBalance)}</p>
              <p className="mt-0.5 text-[11px] font-bold leading-relaxed text-dim">{L(lang, `متوفر ${nf(lang, stats.waterProd)} − استهلاك ${nf(lang, stats.waterUse)}`, `Supplies ${nf(lang, stats.waterProd)} − uses ${nf(lang, stats.waterUse)}`)}</p>
              {stats.waterBalance < 0 && <p className="mt-1 text-[11px] font-bold" style={{ color: "var(--bad)" }}>{L(lang, "⚠ عجز! المدينة عطشانة — ابنِ محطة مياه", "⚠ Deficit! The city is thirsty — build a water station")}</p>}
            </div>
          </section>

          {/* Shop / tools */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm" aria-label={L(lang, "اختر أداة البناء", "Choose your building tool")}>
            <h2 className="flex items-center justify-between font-display text-base font-bold text-ink">
              <span>{L(lang, "١ — اختر مبنى أو أداة", "1 — Pick a building or tool")}</span>
              <button type="button" onClick={resetCity}
                className="flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                <RotateCcw className="h-4 w-4" /> {L(lang, "مدينة جديدة", "New city")}
              </button>
            </h2>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {BUILDINGS.map((b) => {
                const active = tool === b.id;
                return (
                  <button key={b.id} type="button" onClick={() => setTool(b.id)} aria-pressed={active}
                    className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-center"
                    style={active ? { background: b.color, color: "#fff" } : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                    <span className="text-xl leading-none" aria-hidden>{b.emoji}</span>
                    <span className="text-[11px] font-bold leading-tight">{L(lang, b.nameAr, b.nameEn)}</span>
                    <span className="flex items-center gap-0.5 text-[11px] font-bold opacity-90"><Coins className="h-3 w-3" />{nf(lang, b.cost)}</span>
                  </button>
                );
              })}
              <button type="button" onClick={() => setTool("erase")} aria-pressed={tool === "erase"}
                className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-center"
                style={tool === "erase" ? { background: "var(--bad)", color: "#fff" } : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                <Eraser className="h-5 w-5" aria-hidden />
                <span className="text-[11px] font-bold leading-tight">{L(lang, "هدم (استرجاع ٥٠٪)", "Demolish (50% back)")}</span>
                <span className="text-[11px] font-bold opacity-90">{L(lang, "شيل مبنى", "Remove one")}</span>
              </button>
            </div>
            {toolDef && (
              <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  <strong>{L(lang, toolDef.nameAr, toolDef.nameEn)}</strong> — {L(lang, toolDef.descAr, toolDef.descEn)}
                  <span className="mt-0.5 block text-xs font-bold text-dim">
                    {toolDef.elec !== 0 && <span>{L(lang, `كهرباء: ${toolDef.elec > 0 ? "+" : ""}${nf(lang, toolDef.elec)} · `, `Power: ${toolDef.elec > 0 ? "+" : ""}${nf(lang, toolDef.elec)} · `)}</span>}
                    {toolDef.water !== 0 && <span>{L(lang, `مياه: ${toolDef.water > 0 ? "+" : ""}${nf(lang, toolDef.water)} · `, `Water: ${toolDef.water > 0 ? "+" : ""}${nf(lang, toolDef.water)} · `)}</span>}
                    {toolDef.pop !== 0 && <span>{L(lang, `سكان: +${nf(lang, toolDef.pop)} · `, `People: +${nf(lang, toolDef.pop)} · `)}</span>}
                    {toolDef.happy !== 0 && <span>{L(lang, `سعادة: ${toolDef.happy > 0 ? "+" : ""}${nf(lang, toolDef.happy)}`, `Happiness: ${toolDef.happy > 0 ? "+" : ""}${nf(lang, toolDef.happy)}`)}</span>}
                  </span>
                </span>
              </p>
            )}
          </section>

          {/* The grid */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm" aria-label={L(lang, "أرض المدينة", "The city land")}>
            <h2 className="font-display text-base font-bold text-ink">{L(lang, "٢ — اضغط قطعة أرض فاضية عشان تبني عليها", "2 — Tap an empty plot to build on it")}</h2>
            <p className="mt-1 text-xs leading-relaxed text-dim">
              {L(lang, "كل قطعة ٢٠م × ٢٠م (٤٠٠ م²). المبنى اللي عليه نقطة حمرا مش متصل بطريق ومش شغال — وصّله! محطات الكهرباء والمياه بتخدم الشبكة كلها حتى من غير طريق جنبها.", "Every plot is 20 m × 20 m (400 m²). A building with a red dot is not road-connected and is not working — connect it! Power and water plants serve the whole grid even without a road beside them.")}
            </p>
            <div className="mt-3 grid grid-cols-6 gap-1.5" role="grid" aria-label={L(lang, "شبكة قطع المدينة ٦ في ٥", "The 6 by 5 city plot grid")}>
              {grid.map((id, idx) => {
                const def = id ? buildingOf(id) : null;
                const isRoadCell = id === "road";
                const utility = def ? (def.elec > 0 || def.water > 0) : false;
                const disconnected = !!def && !isRoadCell && !utility && !neighbours(idx).some((n) => grid[n] === "road");
                return (
                  <button key={idx} type="button" role="gridcell"
                    onClick={() => tapCell(idx)}
                    aria-label={def
                      ? L(lang, `${def.nameAr} في القطعة ${idx + 1}${disconnected ? " — غير متصل بطريق" : ""}`, `${def.nameEn} on plot ${idx + 1}${disconnected ? " — not road-connected" : ""}`)
                      : L(lang, `قطعة أرض فاضية رقم ${idx + 1} — اضغط للبناء`, `Empty plot ${idx + 1} — tap to build`)}
                    aria-pressed={selectedCell === idx}
                    className="relative flex aspect-square flex-col items-center justify-center rounded-xl text-center transition-all"
                    style={def
                      ? { background: isRoadCell ? (theme === "dark" ? "#4a4d42" : "#cfd0bd") : def.color, color: "#fff", border: selectedCell === idx ? "3px solid var(--gold)" : "2px solid transparent" }
                      : { background: theme === "dark" ? "#22392e" : "#e6efdc", border: selectedCell === idx ? "3px solid var(--gold)" : "2px dashed var(--border)" }}>
                    {def ? (
                      <>
                        <span className="text-lg leading-none sm:text-2xl" aria-hidden>{def.emoji}</span>
                        <span className="mt-0.5 hidden text-[9px] font-bold leading-none sm:block" style={isRoadCell ? { color: "var(--ink)" } : undefined}>{L(lang, def.nameAr, def.nameEn)}</span>
                        {disconnected && <span className="absolute end-1 top-1 h-2.5 w-2.5 rounded-full" style={{ background: "var(--bad)", border: "1.5px solid #fff" }} aria-hidden />}
                      </>
                    ) : (
                      <span className="text-[10px] font-bold text-dim" aria-hidden>{idx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>
            {feedback && (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">{feedback}</p>
            )}
            {selId && selectedCell !== null && (
              <p className="mt-2 text-center text-xs font-bold text-dim" role="status">
                {L(lang, `القطعة ${selectedCell + 1}: ${buildingOf(selId).nameAr} — كلفت ${nf(lang, buildingOf(selId).cost)}`, `Plot ${selectedCell + 1}: ${buildingOf(selId).nameEn} — cost ${nf(lang, buildingOf(selId).cost)}`)}
              </p>
            )}
            {/* City facts strip — the engineering numbers of THIS city */}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label={L(lang, "أرقام مدينتك الهندسية", "Your city's engineering numbers")}>
              {[
                { label: L(lang, "طول الطرق", "Road length"), value: `${nf(lang, stats.roadLengthM)} م`, sub: L(lang, `${nf(lang, stats.roads)} قطعة`, `${nf(lang, stats.roads)} plots`) },
                { label: L(lang, "مساحة البناء", "Built area"), value: `${nf(lang, stats.builtAreaM2)} م²`, sub: L(lang, `${nf(lang, stats.builtPlots)} مبنى`, `${nf(lang, stats.builtPlots)} buildings`) },
                { label: L(lang, "مساحة الأرض كلها", "Total land"), value: `${nf(lang, CELLS * 400)} م²`, sub: L(lang, "١٢٠م × ١٠٠م", "120 m × 100 m") },
              ].map((f) => (
                <div key={f.label} className="rounded-2xl bg-surface2 px-2 py-2.5">
                  <p className="font-display text-sm font-black text-ink">{f.value}</p>
                  <p className="text-[11px] font-bold text-dim">{f.label}</p>
                  <p className="text-[10px] font-bold text-dim">{f.sub}</p>
                </div>
              ))}
            </div>
            {stats.disconnected > 0 && (
              <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-badsoft px-3 py-2 text-sm font-bold leading-relaxed" style={{ color: "var(--bad)" }} role="alert">
                <X className="mt-0.5 h-4 w-4 shrink-0" />
                {L(lang, `عندك ${nf(lang, stats.disconnected)} مبنى مش متصل بطريق ومش شغال — ابنِ طريق جنبه!`, `You have ${nf(lang, stats.disconnected)} building(s) with no road — build a road beside them!`)}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setTab("missions")}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
                <Target className="h-5 w-5" /> {L(lang, "شوف مهامك", "See your missions")}
              </button>
              <button type="button" onClick={resetCity}
                className="flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 font-bold"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                <Trash2 className="h-4.5 w-4.5" /> {L(lang, "ابدأ من جديد", "Start over")}
              </button>
            </div>
          </section>
        </>
      )}

      {tab === "missions" && (
        <>
          <section aria-label={L(lang, "مهام المدينة", "City missions")}>
            <div className="space-y-3">
              {MISSIONS.map((m) => {
                const done = progress.missionsDone.includes(m.id);
                const metCount = m.conds.filter((c) => c.ok(stats)).length;
                return (
                  <article key={m.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                      <span className="text-2xl" aria-hidden>{m.emoji}</span>
                      {L(lang, m.nameAr, m.nameEn)}
                      {done
                        ? <span className="ms-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}><Check className="h-3.5 w-3.5" />{L(lang, "خلّصتها!", "Done!")}</span>
                        : <span className="ms-auto rounded-full bg-surface2 px-2.5 py-0.5 text-xs font-bold text-dim">{nf(lang, metCount)}/{nf(lang, m.conds.length)}</span>}
                    </h2>
                    <ul className="mt-2.5 space-y-1.5">
                      {m.conds.map((c, ci) => {
                        const ok = c.ok(stats);
                        return (
                          <li key={ci} className="flex items-start gap-2 text-sm leading-relaxed" style={{ color: ok ? "var(--good)" : "var(--ink)" }}>
                            {ok ? <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" /> : <span className="mt-1 h-4 w-4 shrink-0 rounded-full" style={{ border: "2px solid var(--border)" }} aria-hidden />}
                            <span className={ok ? "font-bold" : undefined}>{L(lang, c.labelAr, c.labelEn)}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={metCount} aria-valuemin={0} aria-valuemax={m.conds.length} aria-label={L(lang, m.nameAr, m.nameEn)}>
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(metCount / m.conds.length) * 100}%`, background: done ? "var(--good)" : "var(--accent)" }} />
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-3 rounded-2xl bg-accentsoft px-4 py-3 text-sm leading-relaxed text-ink">
              {L(lang, "المهام بتتحقق من مدينتك الحية اللي في تبويب «ابنِ مدينتك» لحظة بلحظة — ارجع ابنِ وعدّل وارجع شوف شروطك بتتعلّم لوحدها. تلميح لمدينة ذكية: عمارات للسكان، شمسية ورياح للكهرباء، محطة مياه، ومدرسة وحديقة ومستشفى وسوق للسعادة — وكلهم حوالين الطريق الرئيسي وفروعه.", "Missions check your live city in the “Build” tab moment by moment — go back, build and adjust, and watch your conditions tick themselves off. A smart-city hint: apartment blocks for people, solar + wind for power, a water station, and a school, park, hospital and market for happiness — all around the main road and its branches.")}
            </p>
            <button type="button" onClick={() => setTab("build")}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
              <Building2 className="h-5 w-5" /> {L(lang, "ارجع ابنِ مدينتك", "Back to building your city")}
            </button>
          </section>

          {/* Maths challenges */}
          <section className="mt-4" aria-label={L(lang, "تحديات حسابية هندسية", "Engineering maths challenges")}>
            <h2 className="flex items-center justify-between font-display text-lg font-bold text-ink">
              <span className="flex items-center gap-2"><Calculator className="h-5 w-5 text-accent" />{L(lang, "تحديات حسابية من مدينتك", "Maths challenges from your city")}</span>
              <span className="text-sm font-bold" style={{ color: "var(--gold)" }}>{L(lang, `الصح: ${mathScore}/${MATH_QS.length}`, `Correct: ${mathScore}/${MATH_QS.length}`)}</span>
            </h2>
            <div className="mt-2.5 space-y-3">
              {MATH_QS.map((q, qi) => {
                const pick = mathPicks[qi];
                return (
                  <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                    <p className="text-xs font-bold text-accent">{L(lang, q.topicAr, q.topicEn)}</p>
                    <h3 className="mt-1 font-display text-base font-bold leading-snug text-ink">{qi + 1}. {L(lang, q.qAr, q.qEn)}</h3>
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                        const isAnswer = oi === q.answer;
                        const isPick = pick === oi;
                        const revealed = pick !== undefined;
                        return (
                          <button key={oi} type="button" disabled={revealed} onClick={() => pickMath(qi, oi)} aria-pressed={isPick}
                            className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                            style={revealed && isAnswer
                              ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                              : revealed && isPick
                                ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                                : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                            {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {pick !== undefined && (
                      <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        {L(lang, q.whyAr, q.whyEn)}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
            {mathAnswered === MATH_QS.length && (
              <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
                <p className="font-display text-lg font-bold text-ink">
                  {mathScore === MATH_QS.length
                    ? L(lang, "مهندس حسابات عبقري! كل التحديات صح 🏆", "Maths-engineering genius! Every challenge correct 🏆")
                    : L(lang, `أحسنت! ${mathScore} من ${MATH_QS.length} — راجع تبويب «تعلّم الهندسة» وحاول تاني`, `Well done! ${mathScore} of ${MATH_QS.length} — review the “Learn” tab and try again`)}
                </p>
                <button type="button" onClick={() => setMathPicks({})}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                  <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة التحديات", "Retake the challenges")}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {tab === "learn" && (
        <section className="space-y-3" aria-label={L(lang, "مفاهيم الهندسة", "Engineering concepts")}>
          {CONCEPTS.map((c) => (
            <article key={c.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: c.color, color: "#fff" }}>
                  <c.icon className="h-5 w-5" />
                </span>
                {L(lang, c.titleAr, c.titleEn)}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, c.bodyAr, c.bodyEn)}</p>
              <p className="mt-2.5 rounded-xl px-3 py-2 text-center font-display text-sm font-bold" style={{ background: "var(--surface-2)", color: "var(--ink)" }} dir="auto">
                {L(lang, c.formulaAr, c.formulaEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.exampleAr, c.exampleEn)}
              </p>
            </article>
          ))}
          <button type="button" onClick={() => setTab("build")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
            <Building2 className="h-5 w-5" /> {L(lang, "طبّق اللي اتعلمته وابنِ مدينتك", "Apply what you learned — build your city")}
          </button>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار بناء المدن السريع", "The quick city-building quiz")}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">{L(lang, `أجبت ${quizAnswered} من ${QUIZ.length}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}</span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${quizScore}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${progress.bestQuiz}`, `Best: ${progress.bestQuiz}`)}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {QUIZ.map((q, qi) => {
              const pick = quizPicks[qi];
              return (
                <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h3 className="font-display text-base font-bold leading-snug text-ink">{qi + 1}. {L(lang, q.qAr, q.qEn)}</h3>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                      const isAnswer = oi === q.answer;
                      const isPick = pick === oi;
                      const revealed = pick !== undefined;
                      return (
                        <button key={oi} type="button" disabled={revealed} onClick={() => pickQuiz(qi, oi)} aria-pressed={isPick}
                          className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                          style={revealed && isAnswer
                            ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                            : revealed && isPick
                              ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                              : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                          {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {pick !== undefined && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      {L(lang, q.whyAr, q.whyEn)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {quizAnswered === QUIZ.length && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {quizScore === QUIZ.length
                  ? L(lang, "علامة كاملة! انت مهندس مدن حقيقي 🏆", "Full marks! You are a real city engineer 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — مدينتك في أيد أمينة`, `Well done! ${quizScore} of ${QUIZ.length} — your city is in safe hands`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — راجع «تعلّم الهندسة» وحاول تاني`, `${quizScore} of ${QUIZ.length} — review “Learn” and try again`)}
              </p>
              <button type="button" onClick={() => setQuizPicks({})}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
