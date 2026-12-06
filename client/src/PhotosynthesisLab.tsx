// محاكاة البناء الضوئي — the photosynthesis simulation.
//
// A living plant under the student's control, run on the real
// school model of photosynthesis — nothing is faked: the rate is
// the LAW OF THE MINIMUM (Liebig) over four factor potentials,
// each computed from its own honest curve — light saturating
// (L/(L+22), normalised to 1 at full sun), water saturating at
// 75% soil moisture, carbon dioxide saturating (p/(p+250),
// normalised to 1 at the 1600 ppm slider top), and temperature on
// the enzyme curve (rises to the 28° optimum, falls to zero at
// 45° as the enzymes denature). Whichever potential is smallest
// IS the rate and is named on screen as the limiting factor —
// exactly the curriculum's picture. The oxygen bubbles follow the
// rate (the classic pondweed bubble count, up to ~110 a minute),
// the glucose accumulates at up to 30 g per simulated hour while
// the simulation runs (one real second = one plant hour), and the
// plant visibly grows through five stages as its glucose store
// builds. Station 2 draws the limiting-factor graph itself: the
// rate-against-light curve computed from the same model at the
// student's own CO₂ setting, rising then flattening onto the
// plateau the NEXT factor imposes — raise the CO₂ and the plateau
// itself rises. Six challenges (peak efficiency, making CO₂ the
// limiter on purpose, a bubble storm, a 60 g glucose harvest,
// lifting the graph's plateau, and rescuing a heat-stressed
// plant), six learn cards and a 6-question final quiz that pays
// real account points server-side through recordChallengeResult
// (kind "photosynthesis", the same 2-points-per-correct rule as
// the other timed challenges). Progress persists on the device;
// finishing every station earns the Photosynthesis Expert badge.
// (Fourth of the seven newly chosen features, 2026-12-06; the
// remaining three land one by one in later edits.)

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Droplets,
  FlaskConical, Gauge, Globe, Leaf, Lightbulb, ListChecks, Moon,
  Pause, Play, RotateCcw, Sparkles, Sprout, Sun, Thermometer, Trophy, Wind, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));
const fmt1 = (lang: Lang, n: number) => {
  const s = n.toFixed(1);
  return lang === "ar" ? arDigits(s.replace(".", "٫")) : s;
};

// ------------------------------------------------------------------
// The model. Each factor returns a potential in 0..1; the actual
// rate is the minimum (Liebig's law of the minimum), and the
// smallest factor is the limiting factor. Every number the screen
// shows — rate, bubbles, glucose, the graph — comes from these.
// ------------------------------------------------------------------
type FactorKey = "light" | "water" | "co2" | "temp";

const lightPotential = (l: number) => Math.min(1, (l / (l + 22)) * (122 / 100));
const waterPotential = (w: number) => Math.min(1, w / 75);
const co2Potential = (p: number) => Math.min(1, p / (p + 250) / (1600 / 1850));
const tempPotential = (tc: number) => (tc <= 0 ? 0 : tc <= 28 ? tc / 28 : Math.max(0, 1 - (tc - 28) / 17));

interface Conditions { light: number; water: number; co2: number; temp: number }

function potentials(c: Conditions): Record<FactorKey, number> {
  return {
    light: lightPotential(c.light),
    water: waterPotential(c.water),
    co2: co2Potential(c.co2),
    temp: tempPotential(c.temp),
  };
}

function rateOf(c: Conditions): { pct: number; limiter: FactorKey; pots: Record<FactorKey, number> } {
  const pots = potentials(c);
  const entries = Object.entries(pots) as [FactorKey, number][];
  const [limiter, min] = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  return { pct: Math.round(100 * min), limiter, pots };
}

const bubblesPerMin = (ratePct: number) => Math.round((ratePct / 100) * 110);
const glucosePerHour = (ratePct: number) => Math.round((ratePct / 100) * 30);

const FACTOR_META: { key: FactorKey; icon: typeof Sun; nameAr: string; nameEn: string }[] = [
  { key: "light", icon: Sun, nameAr: "الضوء", nameEn: "Light" },
  { key: "water", icon: Droplets, nameAr: "الماء", nameEn: "Water" },
  { key: "co2", icon: Wind, nameAr: "ثاني أكسيد الكربون", nameEn: "Carbon dioxide" },
  { key: "temp", icon: Thermometer, nameAr: "الحرارة", nameEn: "Temperature" },
];

/** Growth stages by the lifetime glucose store (grams). */
const GROWTH: { at: number; nameAr: string; nameEn: string }[] = [
  { at: 0, nameAr: "برعم صغير", nameEn: "Tiny sprout" },
  { at: 25, nameAr: "شتلة شابة", nameEn: "Young seedling" },
  { at: 60, nameAr: "نبات نامٍ", nameEn: "Growing plant" },
  { at: 120, nameAr: "نبات قوي", nameEn: "Strong plant" },
  { at: 220, nameAr: "نبات مزهر", nameEn: "Flowering plant" },
];

function growthStage(glucose: number): number {
  let s = 0;
  GROWTH.forEach((g, i) => { if (glucose >= g.at) s = i; });
  return s;
}

// ------------------------------------------------------------------
// Scenarios — one-tap weather/greenhouse presets.
// ------------------------------------------------------------------
interface Scenario { id: string; nameAr: string; nameEn: string; c: Conditions }

const SCENARIOS: Scenario[] = [
  { id: "sunny", nameAr: "يوم مشمس", nameEn: "Sunny day", c: { light: 90, water: 70, co2: 400, temp: 26 } },
  { id: "cloudy", nameAr: "يوم غائم", nameEn: "Cloudy day", c: { light: 25, water: 70, co2: 400, temp: 20 } },
  { id: "desert", nameAr: "ظهر صحراوي حار", nameEn: "Hot desert noon", c: { light: 100, water: 15, co2: 400, temp: 41 } },
  { id: "greenhouse", nameAr: "بيت زجاجي مثالي", nameEn: "Perfect greenhouse", c: { light: 85, water: 90, co2: 1100, temp: 27 } },
];

/** The heat-stress state the rescue challenge starts from. */
const RESCUE_START: Conditions = { light: 70, water: 60, co2: 400, temp: 42 };

// ------------------------------------------------------------------
// Challenges — every threshold was checked against the model
// itself: ≥85% is reachable (full light & water, 28°, CO₂ ≥ 700
// ppm gives 85–93%); CO₂ = 200 ppm under otherwise-ideal
// conditions limits at 51%; ≥90 bubbles/min needs a rate ≥ 82%;
// the graph's plateau at CO₂ 400 is 71% and rises to 96% at
// 1200 ppm; the rescue start (42°) sits at 18% temperature-
// limited and cooling to 26° restores 71%.
// ------------------------------------------------------------------
interface Challenge { id: string; nameAr: string; nameEn: string; hintAr: string; hintEn: string }

const CHALLENGES: Challenge[] = [
  {
    id: "g1", nameAr: "الكفاءة القصوى: معدل ٨٥٪ أو أكثر", nameEn: "Peak Efficiency: a Rate of 85% or More",
    hintAr: "ضوء وماء كاملين وحرارة ٢٨° وثاني أكسيد كربون ٧٠٠ جزء/مليون أو أكثر — بيوصل المعدل لـ٨٥٪ وفوق.",
    hintEn: "Full light and water, 28° and CO₂ at 700 ppm or more — the rate reaches 85% and beyond.",
  },
  {
    id: "g2", nameAr: "اجعل ثاني أكسيد الكربون هو العامل المحدد (معدل ٣٠–٦٠٪)", nameEn: "Make CO₂ the Limiting Factor (Rate 30–60%)",
    hintAr: "خَلِّ كل حاجة مثالية وانزّل ثاني أكسيد الكربون لـ٢٠٠ جزء/مليون: بيبقى هو المحدد والمعدل ٥١٪.",
    hintEn: "Keep everything else ideal and drop CO₂ to 200 ppm: it becomes the limiter at a 51% rate.",
  },
  {
    id: "g3", nameAr: "عاصفة الفقاعات: ٩٠ فقاعة أكسجين في الدقيقة", nameEn: "Bubble Storm: 90 Oxygen Bubbles a Minute",
    hintAr: "الفقاعات بتتبع المعدل — محتاج معدل ٨٢٪ أو أكثر، وده قريب من ظروف الكفاءة القصوى.",
    hintEn: "The bubbles follow the rate — you need 82% or more, close to the peak-efficiency conditions.",
  },
  {
    id: "g4", nameAr: "حصاد الجلوكوز: اجمع ٦٠ جم في المجمل", nameEn: "Glucose Harvest: Collect 60 g in Total",
    hintAr: "شغّل المحاكاة بمعدل عالٍ: عند ٩٠٪ بتنتج حوالي ٢٧ جم كل ساعة نباتية (ثانية حقيقية).",
    hintEn: "Run the simulation at a high rate: at 90% you make about 27 g per plant hour (one real second).",
  },
  {
    id: "g5", nameAr: "ارفع سقف الرسم: مستوى ثابت ٩٠٪ أو أكثر", nameEn: "Lift the Graph's Ceiling: a Plateau of 90% or More",
    hintAr: "في محطة الرسم، المستوى الثابت بيحدده ثاني أكسيد الكربون: ارفعه لـ١٢٠٠ جزء/مليون بيخلي السقف ٩٦٪.",
    hintEn: "In the graph station the plateau is set by CO₂: raising it to 1200 ppm lifts the ceiling to 96%.",
  },
  {
    id: "g6", nameAr: "مهمة الإنقاذ: أنقذ النبات من موجة الحر", nameEn: "Rescue Mission: Save the Plant from the Heatwave",
    hintAr: "ابدأ سيناريو الإنقاذ من بطاقة التحدي: النبات عند ٤٢° ومعدله ١٨٪ — برّده لـ٢٦° بيرجع المعدل فوق ٧٠٪.",
    hintEn: "Start the rescue scenario from the challenge card: the plant sits at 42° with an 18% rate — cooling it to 26° brings the rate back over 70%.",
  },
];

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Leaf;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "equation", icon: FlaskConical,
    titleAr: "المعادلة: وصفة صنع الغذاء", titleEn: "The Equation: the Food-Making Recipe",
    bodyAr: "البناء الضوئي هو العملية اللي النبات الأخضر بيصنع بيها غذاءه: بياخد ثاني أكسيد الكربون من الهواء والماء من التربة، وبطاقة ضوء الشمس بيحوّلهم لجلوكوز (سكر الغذاء) وبيطلع الأكسجين في الهواء: ٦CO₂ + ٦H₂O → C₆H₁₂O₆ + ٦O₂. الجلوكوز ده هو أكل النبات اللي بيبني بيه جسمه وبيخزّن الزيادة نشا في الأوراق والثمار والبذور.",
    bodyEn: "Photosynthesis is the process by which a green plant makes its food: it takes carbon dioxide from the air and water from the soil, and with the energy of sunlight turns them into glucose (food sugar), releasing oxygen into the air: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂. That glucose is the plant's food — it builds its body from it and stores the surplus as starch in leaves, fruits and seeds.",
    ruleAr: "القاعدة الذهبية: ماء + ثاني أكسيد كربون + ضوء الشمس ← جلوكوز + أكسجين.",
    ruleEn: "Golden rule: water + carbon dioxide + sunlight → glucose + oxygen.",
  },
  {
    id: "factory", icon: Leaf,
    titleAr: "الورقة: المصنع الأخضر والبلاستيدات", titleEn: "The Leaf: the Green Factory and Chloroplasts",
    bodyAr: "معظم البناء الضوئي بيحصل في الأوراق، داخل عضيّات صغيرة اسمها البلاستيدات الخضراء. جواها صبغة الكلوروفيل الخضراء — هي اللي بتدّي النبات لونه وتلتقط طاقة الضوء. الورقة مصممة للمهمة دي: سطحها الواسع الرقيق بيلتقط أكبر قدر من الضوء، والثغور (فتحات دقيقة في سطحها) بتدخّل ثاني أكسيد الكربون وبتطلّع الأكسجين.",
    bodyEn: "Most photosynthesis happens in the leaves, inside tiny organelles called chloroplasts. Inside them sits the green pigment chlorophyll — it gives the plant its colour and captures the light's energy. The leaf is built for the job: its wide, thin surface catches the most light, and the stomata (microscopic openings in its surface) let carbon dioxide in and oxygen out.",
    ruleAr: "القاعدة الذهبية: البلاستيدة الخضراء هي المصنع، والكلوروفيل هو آلة التقاط الضوء.",
    ruleEn: "Golden rule: the chloroplast is the factory, and chlorophyll is the light-catching machine.",
  },
  {
    id: "light", icon: Sun,
    titleAr: "الضوء: الوقود اللي بيخلص بسرعة", titleEn: "Light: the Fuel That Saturates Fast",
    bodyAr: "كل ما الضوء زاد، المعدل بيزيد — بس مش للأبد: الورقة عندها عدد محدود من البلاستيدات، فبعد نقطة معينة الزيادة في الضوء مش بتفرق لأن عامل تاني بقى هو اللي محدد السرعة. عشان كده منحنى الضوء بيطلع بسرعة في الأول وبعدين بيثبت. وفي الظلام المعدل بيبقى صفر: مفيش ضوء يعني مفيش طاقة، والنبات بيتنفس بس.",
    bodyEn: "The more light, the higher the rate — but not forever: a leaf holds a limited number of chloroplasts, so past a certain point extra light makes no difference because another factor has become the one setting the speed. That is why the light curve rises steeply at first and then flattens. And in darkness the rate is zero: no light means no energy, and the plant only respires.",
    ruleAr: "القاعدة الذهبية: الضوء بيشبّع بسرعة — بعد نقطة معينة، الزيادة من غير فايدة.",
    ruleEn: "Golden rule: light saturates fast — past a point, more of it is wasted.",
  },
  {
    id: "limiting", icon: Gauge,
    titleAr: "العامل المحدد: أضعف حلقة في السلسلة", titleEn: "The Limiting Factor: the Weakest Link",
    bodyAr: "المعدل بيحدده العامل الأقل توفرًا — دي قاعدة العامل المحدد (قانون الحد الأدنى): زي برميل خشب بألواح مختلفة الطول، مستوى المية فيه بيحدده أقصر لوح. لو الضوء والماء والحرارة مثاليين بس ثاني أكسيد الكربون قليل، فهو اللي بيحكم المعدل، وزيادة الضوء مش هتغيّر حاجة. المزارع الشاطر بيدوّر دايمًا على العامل المحدد ويصلّحه هو الأول.",
    bodyEn: "The rate is set by whichever factor is in shortest supply — the limiting-factor rule (the law of the minimum): like a wooden barrel with staves of different lengths, the water level is set by the shortest stave. If light, water and temperature are ideal but carbon dioxide is low, CO₂ rules the rate, and adding light changes nothing. A smart grower always hunts for the limiting factor and fixes that one first.",
    ruleAr: "القاعدة الذهبية: المعدل = أضعف عامل — صلّح المحدد الأول قبل ما تزوّد أي حاجة تانية.",
    ruleEn: "Golden rule: the rate = the weakest factor — fix the limiter first before adding anything else.",
  },
  {
    id: "temperature", icon: Thermometer,
    titleAr: "الحرارة والإنزيمات: المنحنى اللي بيقع", titleEn: "Temperature & Enzymes: the Curve That Falls",
    bodyAr: "البناء الضوئي بتديره إنزيمات (بروتينات بتسرّع التفاعلات). في البرد الإنزيمات بطيئة فالمعدل منخفض، وكل ما الحرارة زادت ناحية ٢٥–٣٠° المعدل بيعلى. بس فوق ٣٥° تقريبًا الإنزيمات بتبدأ تتشوّه وتفقد شكلها (تتمسخ)، وعند ٤٥° بتتدمر والمعدل بيقع لصفر — عشان كده موجة الحر أخطر على النبات من يوم غائم.",
    bodyEn: "Photosynthesis is run by enzymes (proteins that speed up reactions). In the cold the enzymes are sluggish and the rate is low; as the temperature climbs toward 25–30° the rate rises. But above about 35° the enzymes start to distort and lose their shape (denature), and by 45° they are destroyed and the rate crashes to zero — which is why a heatwave is more dangerous to a plant than a cloudy day.",
    ruleAr: "القاعدة الذهبية: الحرارة ليها أمثل (حوالي ٢٨°) — وفوقها الإنزيمات بتتمسخ والمعدل بينهار.",
    ruleEn: "Golden rule: temperature has an optimum (about 28°) — above it the enzymes denature and the rate collapses.",
  },
  {
    id: "importance", icon: Globe,
    titleAr: "ليه البناء الضوئي أهم عملية على الأرض؟", titleEn: "Why Photosynthesis Is Earth's Most Important Process",
    bodyAr: "كل الأكسجين اللي بتتنفسه تقريبًا جاي من البناء الضوئي، وكل غذاء على الكوكب — أكلك وأكل الحيوانات — أصله جلوكوز صنعه نبات. وحتى البنزين والفحم طاقة شمس قديمة خزّنتها نباتات من ملايين السنين! والبيوت الزجاجية الحديثة بتستغل العامل المحدد: بتزوّد ثاني أكسيد الكربون والإضاءة والحرارة المثلى عشان المحصول يكبر أسرع.",
    bodyEn: "Almost every breath of oxygen you take comes from photosynthesis, and every food on the planet — yours and the animals' — began as glucose a plant made. Even petrol and coal are ancient sunlight stored by plants millions of years ago! And modern greenhouses exploit the limiting factor: they add carbon dioxide, lighting and the ideal temperature so crops grow faster.",
    ruleAr: "القاعدة الذهبية: لا بناء ضوئي = لا أكسجين ولا غذاء — حياة الأرض كلها معلقة في ورقة خضراء.",
    ruleEn: "Golden rule: no photosynthesis = no oxygen and no food — all life on Earth hangs on a green leaf.",
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "معادلة البناء الضوئي الصحيحة هي…",
    qEn: "The correct photosynthesis equation is…",
    optionsAr: [
      "جلوكوز + أكسجين ← ماء + ثاني أكسيد كربون",
      "ماء + ثاني أكسيد كربون ← جلوكوز + أكسجين (بطاقة الضوء)",
      "ماء + أكسجين ← جلوكوز + ثاني أكسيد كربون",
      "ثاني أكسيد كربون + جلوكوز ← ماء + أكسجين",
    ],
    optionsEn: [
      "Glucose + oxygen → water + carbon dioxide",
      "Water + carbon dioxide → glucose + oxygen (using light energy)",
      "Water + oxygen → glucose + carbon dioxide",
      "Carbon dioxide + glucose → water + oxygen",
    ],
    answer: 1,
    whyAr: "النبات بيبني الجلوكوز من الماء وثاني أكسيد الكربون بطاقة الضوء، والأكسجين ناتج جانبي بينطلق في الهواء.",
    whyEn: "The plant builds glucose from water and carbon dioxide using light energy, and oxygen is a by-product released into the air.",
  },
  {
    qAr: "تتم عملية البناء الضوئي داخل…",
    qEn: "Photosynthesis takes place inside the…",
    optionsAr: ["الميتوكوندريا", "النواة", "البلاستيدات الخضراء", "الفجوة"],
    optionsEn: ["Mitochondria", "Nucleus", "Chloroplasts", "Vacuole"],
    answer: 2,
    whyAr: "البلاستيدات الخضراء فيها صبغة الكلوروفيل اللي بتلتقط الضوء — وهي مصنع الغذاء في الخلية النباتية.",
    whyEn: "Chloroplasts hold the chlorophyll pigment that captures light — they are the food factory of the plant cell.",
  },
  {
    qAr: "الصبغة الخضراء التي تلتقط طاقة ضوء الشمس اسمها…",
    qEn: "The green pigment that captures sunlight's energy is called…",
    optionsAr: ["الهيموجلوبين", "الكلوروفيل", "الميلانين", "الكاروتين"],
    optionsEn: ["Haemoglobin", "Chlorophyll", "Melanin", "Carotene"],
    answer: 1,
    whyAr: "الكلوروفيل هو الصبغة الخضراء في البلاستيدات، وهو اللي بيمتص طاقة الضوء ويبدأ العملية كلها.",
    whyEn: "Chlorophyll is the green pigment in the chloroplasts, and it absorbs the light's energy and starts the whole process.",
  },
  {
    qAr: "الضوء والماء والحرارة مثاليون، لكن ثاني أكسيد الكربون قليل جدًا والمعدل منخفض. ثاني أكسيد الكربون هنا هو…",
    qEn: "Light, water and temperature are ideal, but carbon dioxide is very low and the rate is low. The carbon dioxide here is…",
    optionsAr: ["العامل المساعد", "العامل المحدد للمعدل", "الناتج النهائي", "الصبغة الخضراء"],
    optionsEn: ["The helper factor", "The rate-limiting factor", "The final product", "The green pigment"],
    answer: 1,
    whyAr: "العامل المحدد هو العامل الأقل توفرًا — هو اللي بيحكم المعدل مهما كانت بقية العوامل مثالية.",
    whyEn: "The limiting factor is the one in shortest supply — it rules the rate however ideal the other factors are.",
  },
  {
    qAr: "رفعنا حرارة النبات من ٢٨° إلى ٤٥°. اللي بيحصل للمعدل…",
    qEn: "We raise the plant's temperature from 28° to 45°. What happens to the rate?",
    optionsAr: ["بيتضاعف", "بيفضل ثابت", "بينهار ناحية الصفر لأن الإنزيمات بتتمسخ", "بيزيد زيادة بسيطة"],
    optionsEn: ["It doubles", "It stays the same", "It collapses toward zero because the enzymes denature", "It rises slightly"],
    answer: 2,
    whyAr: "الحرارة العالية بتشوّه الإنزيمات (تتمسخ) فبتفقد قدرتها على إدارة التفاعلات — والمعدل بيقع لصفر حوالين ٤٥°.",
    whyEn: "High heat distorts the enzymes (denatures them) so they can no longer run the reactions — and the rate falls to zero around 45°.",
  },
  {
    qAr: "الغاز الذي ينطلق من النبات كناتج للبناء الضوئي هو…",
    qEn: "The gas released by the plant as a product of photosynthesis is…",
    optionsAr: ["ثاني أكسيد الكربون", "الأكسجين", "النيتروجين", "الهيدروجين"],
    optionsEn: ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"],
    answer: 1,
    whyAr: "الأكسجين بينطلق من تفكيك الماء أثناء العملية — وهو الغاز اللي كل الكائنات بتتنفسه.",
    whyEn: "Oxygen is released from splitting water during the process — it is the gas every creature breathes.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "photosynthesislab.v1";

interface PhotoStore {
  challengesDone: string[];
  cardsRead: string[];
  quizBest: number;
  glucose: number;
  hoursRun: number;
  rescues: number;
  master: boolean;
}

const EMPTY_STORE: PhotoStore = {
  challengesDone: [], cardsRead: [], quizBest: 0, glucose: 0, hoursRun: 0, rescues: 0, master: false,
};

function loadStore(): PhotoStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<PhotoStore>;
    return {
      challengesDone: p.challengesDone ?? [], cardsRead: p.cardsRead ?? [],
      quizBest: p.quizBest ?? 0, glucose: p.glucose ?? 0,
      hoursRun: p.hoursRun ?? 0, rescues: p.rescues ?? 0, master: p.master ?? false,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: PhotoStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Station 1 — the living plant bench.
// ------------------------------------------------------------------
function BenchStation({ lang, store, markDone, bump, addGlucose }: {
  lang: Lang;
  store: PhotoStore;
  markDone: (id: string) => void;
  bump: (patch: Partial<PhotoStore>) => void;
  addGlucose: (grams: number) => void;
}) {
  const [cond, setCond] = useState<Conditions>({ light: 60, water: 70, co2: 400, temp: 25 });
  const [running, setRunning] = useState(false);
  const [rescue, setRescue] = useState(false);

  const { pct, limiter, pots } = rateOf(cond);
  const bubbles = bubblesPerMin(pct);
  const gph = glucosePerHour(pct);
  const stage = growthStage(store.glucose);
  const stageMeta = GROWTH[stage] ?? GROWTH[0]!;

  // The simulation clock: one real second = one plant hour.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => addGlucose(gph), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, gph]);

  // Challenge auto-detection against the live model.
  useEffect(() => {
    if (pct >= 85) markDone("g1");
    if (limiter === "co2" && pct >= 30 && pct <= 60) markDone("g2");
    if (bubbles >= 90) markDone("g3");
    if (store.glucose >= 60) markDone("g4");
    if (rescue && pct >= 60) {
      markDone("g6");
      setRescue(false);
      bump({ rescues: store.rescues + 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pct, limiter, bubbles, store.glucose, rescue]);

  const set = (key: keyof Conditions, v: number) => setCond((c) => ({ ...c, [key]: v }));

  const startRescue = () => {
    setCond({ ...RESCUE_START });
    setRescue(true);
    setRunning(true);
  };

  const bubbleSpecs = useMemo(() => {
    const n = Math.min(10, Math.ceil(pct / 10));
    return Array.from({ length: n }, (_, i) => ({
      left: 34 + ((i * 37) % 34),
      size: 3.5 + ((i * 13) % 4),
      delay: (i * 0.65) % 3,
      dur: Math.max(1.6, 3.6 - pct / 45),
    }));
  }, [pct]);

  const sliders: {
    key: keyof Conditions; icon: typeof Sun; labelAr: string; labelEn: string;
    min: number; max: number; step: number; value: number; shown: string;
    ariaAr: string; ariaEn: string;
  }[] = [
    {
      key: "light", icon: Sun, labelAr: "شدة الضوء", labelEn: "Light intensity",
      min: 0, max: 100, step: 5, value: cond.light, shown: `${fmtNum(lang, cond.light)}٪`,
      ariaAr: "شدة الضوء بالنسبة المئوية", ariaEn: "Light intensity in percent",
    },
    {
      key: "water", icon: Droplets, labelAr: "رطوبة التربة (الماء)", labelEn: "Soil moisture (water)",
      min: 0, max: 100, step: 5, value: cond.water, shown: `${fmtNum(lang, cond.water)}٪`,
      ariaAr: "رطوبة التربة بالنسبة المئوية", ariaEn: "Soil moisture in percent",
    },
    {
      key: "co2", icon: Wind, labelAr: "ثاني أكسيد الكربون", labelEn: "Carbon dioxide",
      min: 0, max: 1600, step: 50, value: cond.co2, shown: `${fmtNum(lang, cond.co2)} ${L(lang, "جزء/مليون", "ppm")}`,
      ariaAr: "تركيز ثاني أكسيد الكربون بأجزاء المليون", ariaEn: "Carbon dioxide concentration in parts per million",
    },
    {
      key: "temp", icon: Thermometer, labelAr: "درجة الحرارة", labelEn: "Temperature",
      min: 0, max: 45, step: 1, value: cond.temp, shown: `${fmtNum(lang, cond.temp)}°`,
      ariaAr: "درجة الحرارة بالمئوية", ariaEn: "Temperature in Celsius",
    },
  ];

  const stemH = [26, 40, 56, 74, 92][stage] ?? 26;
  const leafScale = [0.7, 0.9, 1.1, 1.3, 1.5][stage] ?? 0.7;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Sprout className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: النبات الحي تحت تحكمك", "Station 1: The Living Plant in Your Hands")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "أربعة عوامل بتتحكم فيهم والمعدل بيتحسب بقانون العامل المحدد الحقيقي: أضعف عامل هو اللي بيحكم. فقاعات الأكسجين بتطلع من الورقة على قد المعدل، وكل ثانية تشغيل = ساعة نباتية بينتج فيها الجلوكوز وبيكبر النبات قدامك.",
          "Four factors are yours to control and the rate follows the real law of the minimum: the weakest factor rules. The oxygen bubbles rise off the leaf at the rate's own pace, and every second of running is one plant hour producing glucose while the plant grows in front of you.")}
      </p>

      {/* the tank scene */}
      <div className="relative mt-3 overflow-hidden rounded-2xl border border-line"
        style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 55%, var(--surface-2) 100%)" }}>
        <div className="absolute end-2.5 top-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
          style={{ background: "var(--surface)", color: cond.temp >= 38 ? "var(--bad)" : cond.temp <= 8 ? "#2f6fd0" : "var(--text)", opacity: 0.95 }}>
          <Thermometer className="h-3.5 w-3.5" />
          {fmtNum(lang, cond.temp)}°
        </div>
        <div className="absolute start-2.5 top-2.5">
          <Sun className="h-9 w-9" style={{ color: "var(--gold)", opacity: 0.25 + (cond.light / 100) * 0.75 }} />
        </div>
        <div dir="ltr" className="relative mx-auto h-44 w-44">
          <svg viewBox="0 0 100 120" className="absolute bottom-0 start-1/2 h-40 w-32 -translate-x-1/2" role="img"
            aria-label={L(lang, "نبات أخضر في حوض زجاجي تتصاعد منه فقاعات الأكسجين", "A green plant in a glass tank with oxygen bubbles rising from it")}>
            {/* soil */}
            <rect x="6" y="106" width="88" height="12" rx="3" fill="#8a6b46" />
            <rect x="6" y="106" width="88" height="3.5" rx="1.7" fill="#a5825a" />
            {/* stem */}
            <path d={`M50 108 C 48 ${108 - stemH * 0.5}, 52 ${108 - stemH * 0.6}, 50 ${108 - stemH}`} fill="none" stroke="var(--good)" strokeWidth="3" strokeLinecap="round" />
            {/* leaves */}
            <g transform={`translate(50 ${108 - stemH})`}>
              <path d={`M0 0 C ${-16 * leafScale} ${-4 * leafScale}, ${-20 * leafScale} ${-14 * leafScale}, ${-22 * leafScale} ${-20 * leafScale} C ${-12 * leafScale} ${-18 * leafScale}, ${-3 * leafScale} ${-10 * leafScale}, 0 0 Z`} fill="var(--good)" opacity="0.9" />
              <path d={`M0 0 C ${16 * leafScale} ${-4 * leafScale}, ${20 * leafScale} ${-14 * leafScale}, ${22 * leafScale} ${-20 * leafScale} C ${12 * leafScale} ${-18 * leafScale}, ${3 * leafScale} ${-10 * leafScale}, 0 0 Z`} fill="var(--accent)" opacity="0.9" />
              {stage >= 2 && (
                <>
                  <path d={`M0 ${stemH * 0.35} C ${-13 * leafScale} ${stemH * 0.3}, ${-16 * leafScale} ${stemH * 0.2}, ${-17 * leafScale} ${stemH * 0.14} C ${-9 * leafScale} ${stemH * 0.16}, ${-2 * leafScale} ${stemH * 0.26}, 0 ${stemH * 0.35} Z`} fill="var(--good)" opacity="0.75" />
                  <path d={`M0 ${stemH * 0.35} C ${13 * leafScale} ${stemH * 0.3}, ${16 * leafScale} ${stemH * 0.2}, ${17 * leafScale} ${stemH * 0.14} C ${9 * leafScale} ${stemH * 0.16}, ${2 * leafScale} ${stemH * 0.26}, 0 ${stemH * 0.35} Z`} fill="var(--accent)" opacity="0.75" />
                </>
              )}
              {stage >= 4 && (
                <g>
                  <circle cx="0" cy={-24 * leafScale} r="4.6" fill="var(--gold)" />
                  <circle cx={-5.5 * leafScale} cy={-20 * leafScale} r="3.4" fill="var(--gold)" opacity="0.75" />
                  <circle cx={5.5 * leafScale} cy={-20 * leafScale} r="3.4" fill="var(--gold)" opacity="0.75" />
                </g>
              )}
            </g>
          </svg>
          {/* oxygen bubbles rising from the leaf */}
          {pct > 0 && bubbleSpecs.map((b, i) => (
            <span key={`${i}-${pct > 0}`} className="anim-photo-bubble absolute rounded-full"
              style={{
                left: `${b.left}%`, bottom: "58%",
                width: b.size + 3, height: b.size + 3,
                border: "1.5px solid var(--accent)", background: "var(--accent-soft)", opacity: 0,
                animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`,
              }} />
          ))}
        </div>
        <p className="relative pb-2.5 text-center text-xs font-bold text-dim">
          {L(lang, `مرحلة النمو: ${stageMeta.nameAr} · جلوكوز مخزّن: ${fmt1(lang, store.glucose)} جم`, `Growth stage: ${stageMeta.nameEn} · stored glucose: ${store.glucose.toFixed(1)} g`)}
        </p>
      </div>

      {/* live readouts */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "معدل البناء الضوئي", "Photosynthesis rate")}</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink">{fmtNum(lang, pct)}٪</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "فقاعات أكسجين / دقيقة", "O₂ bubbles / minute")}</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink">{fmtNum(lang, bubbles)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "جلوكوز / ساعة", "Glucose / hour")}</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink">{fmtNum(lang, gph)} {L(lang, "جم", "g")}</p>
        </div>
        <div className="rounded-2xl border-2 px-2 py-2.5" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
          <p className="text-xs font-bold" style={{ color: "var(--gold)" }}>{L(lang, "العامل المحدد الآن", "The limiting factor now")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">
            {L(lang, FACTOR_META.find((f) => f.key === limiter)?.nameAr ?? "", FACTOR_META.find((f) => f.key === limiter)?.nameEn ?? "")}
          </p>
        </div>
      </div>

      {/* factor potentials — the weakest bar is the rate */}
      <div className="mt-3 flex flex-col gap-1.5">
        {FACTOR_META.map((f) => {
          const v = Math.round((pots[f.key] ?? 0) * 100);
          const isMin = f.key === limiter;
          const Icon = f.icon;
          return (
            <div key={f.key} className="flex items-center gap-2">
              <span className="flex w-32 shrink-0 items-center gap-1.5 text-xs font-bold text-ink">
                <Icon className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate">{L(lang, f.nameAr, f.nameEn)}</span>
              </span>
              <div className="h-3 min-w-0 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
                <div className="h-3 rounded-full transition-all duration-300"
                  style={{ width: `${v}%`, background: isMin ? "var(--gold)" : "var(--accent)" }} />
              </div>
              <span className="w-11 shrink-0 text-end text-xs font-bold text-dim">{fmtNum(lang, v)}٪</span>
              {isMin && <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>{L(lang, "المحدد", "Limiter")}</span>}
            </div>
          );
        })}
        <p className="text-xs leading-relaxed text-dim">
          {L(lang, "كل شريط هو «إمكانية» العامل لوحده — والمعدل الحقيقي بيساوي أصغر شريط فيهم دايمًا (قانون الحد الأدنى).", "Each bar is that factor's own potential — and the real rate always equals the smallest bar (the law of the minimum).")}
        </p>
      </div>

      {/* the four controls */}
      <div className="mt-4 flex flex-col gap-3">
        {sliders.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.key}>
              <label htmlFor={`photo-${s.key}`} className="flex items-center justify-between text-sm font-bold text-ink">
                <span className="flex items-center gap-1.5"><Icon className="h-4 w-4 text-accent" />{L(lang, s.labelAr, s.labelEn)}</span>
                <span className="text-accent">{s.shown}</span>
              </label>
              <input id={`photo-${s.key}`} type="range" min={s.min} max={s.max} step={s.step} value={s.value}
                onChange={(e) => set(s.key, Number(e.target.value))}
                className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, s.ariaAr, s.ariaEn)} />
            </div>
          );
        })}
      </div>

      {/* scenarios + run control */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SCENARIOS.map((sc) => (
          <button key={sc.id} type="button" onClick={() => setCond({ ...sc.c })}
            className="min-h-11 rounded-xl border-2 border-line bg-bg px-2 py-1.5 font-display text-xs font-bold text-ink transition hover:border-accent">
            {L(lang, sc.nameAr, sc.nameEn)}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setRunning((v) => !v)} aria-pressed={running}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
        style={{ background: running ? "var(--bad)" : "var(--accent)" }}>
        {running ? <><Pause className="h-5 w-5" />{L(lang, "أوقف المحاكاة", "Pause the simulation")}</>
          : <><Play className="h-5 w-5" />{L(lang, "شغّل المحاكاة (ثانية = ساعة)", "Run the simulation (1s = 1 hour)")}</>}
      </button>
      <p className="mt-2 text-center text-sm leading-relaxed text-dim" role="status">
        {rescue
          ? L(lang, "مهمة إنقاذ شغالة: النبات بيعاني من الحر! برّد الحرارة (وظبط بقية العوامل) لحد ما المعدل يعدي ٦٠٪.", "Rescue mission running: the plant is suffering in the heat! Cool the temperature (and tune the rest) until the rate passes 60%.")
          : pct === 0
            ? L(lang, "المعدل صفر — النبات مش بيصنع غذاء خالص. بص على الشريط الذهبي: هو ده العامل اللي خانقه.", "The rate is zero — the plant is making no food at all. Look at the golden bar: that is the factor choking it.")
            : L(lang, `النبات بيصنع غذاءه بمعدل ${fmtNum(lang, pct)}٪ — والعامل اللي بيحكمه دلوقتي هو ${L(lang, FACTOR_META.find((f) => f.key === limiter)?.nameAr ?? "", FACTOR_META.find((f) => f.key === limiter)?.nameEn ?? "")}.`, `The plant is making its food at ${pct}% — and the factor ruling it right now is ${FACTOR_META.find((f) => f.key === limiter)?.nameEn ?? ""}.`)}
      </p>

      {/* bench challenges */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHALLENGES.filter((c) => c.id !== "g5").map((c) => {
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
              {c.id === "g6" && !done && (
                <button type="button" onClick={startRescue} disabled={rescue}
                  className="mt-2 min-h-10 w-full rounded-xl bg-accent px-3 font-display text-sm font-bold text-white disabled:opacity-50">
                  {rescue ? L(lang, "المهمة شغالة… برّد النبات!", "Mission running… cool the plant!") : L(lang, "ابدأ سيناريو الإنقاذ", "Start the rescue scenario")}
                </button>
              )}
              {c.id === "g4" && (
                <p className="mt-1.5 text-xs font-bold text-dim">
                  {L(lang, `جمعت ${fmt1(lang, store.glucose)} من ٦٠ جم`, `You have collected ${store.glucose.toFixed(1)} of 60 g`)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the limiting-factor graph.
// ------------------------------------------------------------------
function GraphStation({ lang, store, markDone }: {
  lang: Lang;
  store: PhotoStore;
  markDone: (id: string) => void;
}) {
  const [co2, setCo2] = useState(400);

  const curve = useMemo(() => {
    const pts: string[] = [];
    for (let lgt = 0; lgt <= 100; lgt += 4) {
      const r = rateOf({ light: lgt, water: 100, co2, temp: 28 }).pct;
      pts.push(`${(12 + (lgt / 100) * 85).toFixed(1)},${(52 - (r / 100) * 48).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [co2]);

  const plateau = rateOf({ light: 100, water: 100, co2, temp: 28 }).pct;
  const plateauY = 52 - (plateau / 100) * 48;
  const atLowLight = rateOf({ light: 20, water: 100, co2, temp: 28 });

  useEffect(() => {
    if (plateau >= 90) markDone("g5");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plateau]);

  const c5 = CHALLENGES.find((c) => c.id === "g5")!;
  const c5Done = store.challengesDone.includes("g5");

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Gauge className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثانية: رسم العامل المحدد", "Station 2: The Limiting-Factor Graph")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "ده أهم رسم في الدرس: المعدل ضد شدة الضوء والماء والحرارة مثاليين. المنحنى بيطلع مع الضوء وبعدين بيثبت على مستوى — المستوى ده بيفرضه العامل التالي (ثاني أكسيد الكربون هنا). حرّك منزلق ثاني أكسيد الكربون وشاهد السقف نفسه وهو بيتحرك.",
          "This is the lesson's most important graph: the rate against light intensity with water and temperature ideal. The curve climbs with the light, then flattens onto a plateau — a level imposed by the next factor (carbon dioxide here). Move the CO₂ slider and watch the ceiling itself move.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 85%)" }}>
        <svg viewBox="0 0 100 62" className="block w-full" role="img"
          aria-label={L(lang, "رسم بياني: معدل البناء الضوئي يرتفع مع شدة الضوء ثم يثبت عند مستوى يحدده ثاني أكسيد الكربون", "A graph: the photosynthesis rate rises with light intensity then flattens at a plateau set by carbon dioxide")}>
          {/* gridlines */}
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1="12" y1={52 - (v / 100) * 48} x2="97" y2={52 - (v / 100) * 48} stroke="var(--border)" strokeWidth="0.3" />
              <text x="10.5" y={53.5 - (v / 100) * 48} textAnchor="end" fontSize="3.4" fill="var(--dim)">{v}</text>
            </g>
          ))}
          {[0, 50, 100].map((v) => (
            <text key={v} x={12 + (v / 100) * 85} y="57.5" textAnchor="middle" fontSize="3.4" fill="var(--dim)">{v}</text>
          ))}
          <text x="54" y="61" textAnchor="middle" fontSize="3.6" fontWeight="700" fill="var(--dim)">
            {L(lang, "شدة الضوء ٪", "Light intensity %")}
          </text>
          {/* plateau line */}
          <line x1="12" y1={plateauY} x2="97" y2={plateauY} stroke="var(--gold)" strokeWidth="0.7" strokeDasharray="2.4 1.6" />
          {/* the curve */}
          <polyline points={curve} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="97" cy={plateauY} r="1.9" fill="var(--gold)" stroke="var(--surface)" strokeWidth="0.6" />
          {/* axes */}
          <line x1="12" y1="4" x2="12" y2="52" stroke="var(--dim)" strokeWidth="0.5" />
          <line x1="12" y1="52" x2="97" y2="52" stroke="var(--dim)" strokeWidth="0.5" />
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border-2 px-2 py-2.5" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
          <p className="text-xs font-bold" style={{ color: "var(--gold)" }}>{L(lang, "المستوى الثابت (السقف)", "The plateau (ceiling)")}</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink">{fmtNum(lang, plateau)}٪</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "عند ضوء ٢٠٪ المعدل", "At 20% light, the rate")}</p>
          <p className="mt-0.5 font-display text-lg font-bold text-ink">{fmtNum(lang, atLowLight.pct)}٪</p>
        </div>
      </div>
      <p className="mt-2 text-center text-sm leading-relaxed text-dim" role="status">
        {L(lang, `عند ضوء خفيف، الضوء نفسه هو المحدد والمنحنى بيطلع. وعند ضوء كامل، اللي بيحكم هو ثاني أكسيد الكربون (${fmtNum(lang, co2)} جزء/مليون) وسقفه ${fmtNum(lang, plateau)}٪ — زيادة الضوء بعد كده من غير أي فايدة.`,
          `In dim light, light itself is the limiter and the curve climbs. At full light, carbon dioxide (${co2} ppm) rules with a ${plateau}% ceiling — more light beyond that is pure waste.`)}
      </p>

      <div className="mt-3">
        <label htmlFor="photo-graph-co2" className="flex items-center justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1.5"><Wind className="h-4 w-4 text-accent" />{L(lang, "ثاني أكسيد الكربون في الرسم", "Carbon dioxide in the graph")}</span>
          <span className="text-accent">{fmtNum(lang, co2)} {L(lang, "جزء/مليون", "ppm")}</span>
        </label>
        <input id="photo-graph-co2" type="range" min={100} max={1600} step={50} value={co2}
          onChange={(e) => setCo2(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "تركيز ثاني أكسيد الكربون في رسم العامل المحدد", "Carbon dioxide concentration in the limiting-factor graph")} />
      </div>

      <div className="mt-3 rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
        <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Gauge className="h-4.5 w-4.5 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">{L(lang, c5.nameAr, c5.nameEn)}</span>
          {c5Done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتحل", "Solved")} />}
        </p>
        <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, c5.hintAr, c5.hintEn)}
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "photosynthesis").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useRef(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "photosynthesis", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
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
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — and every correct answer earns 2 real points on your account.")}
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
export function PhotosynthesisLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PhotoStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<string | null>(null);

  const withMaster = (s: PhotoStore): PhotoStore => ({
    ...s,
    master:
      s.challengesDone.length >= CHALLENGES.length &&
      s.cardsRead.length >= CARDS.length &&
      s.quizBest >= 5,
  });

  const update = (patch: Partial<PhotoStore>) => {
    setStore((prev) => {
      const next = withMaster({ ...prev, ...patch });
      saveStore(next);
      return next;
    });
  };

  const addGlucose = (grams: number) => {
    setStore((prev) => {
      const next = withMaster({
        ...prev,
        glucose: Math.round((prev.glucose + grams) * 10) / 10,
        hoursRun: prev.hoursRun + 1,
      });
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

  const milestones = [
    store.challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 5,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sprout className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة البناء الضوئي", "Photosynthesis Simulation")}</span>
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
            {L(lang, "نبات حي بيصنع غذاءه قدامك بنموذج علمي حقيقي: المعدل بيحكمه العامل المحدد (قانون الحد الأدنى) من أربع إمكانيات — الضوء بيشبّع بسرعة، والماء بيشبّع عند رطوبة ٧٥٪، وثاني أكسيد الكربون بيشبّع ببطء، والحرارة على منحنى الإنزيمات بأمثل ٢٨° وبتنهار عند ٤٥°. اتحكم في العوامل الأربعة، عدّ فقاعات الأكسجين، اجمع الجلوكوز وخلّي نباتك يكبر لحد ما يزهّر، وارسم منحنى العامل المحدد بنفسك — ستة تحديات مستنياك، وخلّصها مع البطاقات والاختبار واكسب شارة «خبير البناء الضوئي».",
              "A living plant making its food in front of you on a real scientific model: the rate is ruled by the limiting factor (the law of the minimum) over four potentials — light saturating fast, water saturating at 75% moisture, carbon dioxide saturating slowly, and temperature on the enzyme curve with its 28° optimum collapsing at 45°. Control the four factors, count the oxygen bubbles, harvest the glucose and grow your plant until it flowers, then draw the limiting-factor curve yourself — six challenges await, and finishing them with the cards and the quiz earns the “Photosynthesis Expert” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة خبير البناء الضوئي — كسبتها!", "Photosynthesis Expert badge — earned!")}</>
                  : <><Sprout className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة خبير البناء الضوئي", "Your road to the Photosynthesis Expert badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة خبير البناء الضوئي", "Photosynthesis Expert badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر) · جلوكوز جمعته: ${fmt1(lang, store.glucose)} جم · ساعات نباتية شغّلتها: ${fmtNum(lang, store.hoursRun)} · إنقاذات ناجحة: ${fmtNum(lang, store.rescues)}`,
                `Challenges: ${store.challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more) · glucose collected: ${store.glucose.toFixed(1)} g · plant hours run: ${store.hoursRun} · successful rescues: ${store.rescues}`)}
            </p>
          </div>
        </section>

        <BenchStation lang={lang} store={store} markDone={markDone} bump={update} addGlucose={addGlucose} />
        <GraphStation lang={lang} store={store} markDone={markDone} />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم البناء الضوئي", "Photosynthesis Learn Cards")}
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
