// محاكاة زراعة ونمو النبات — plant growing simulation.
//
// The student plants a seed and raises it day by day, controlling
// the three things a real plant lives by: water (how much they water
// each day), light (hours of sun per day) and soil (chosen at
// planting: sandy drains fast, clay holds water but can rot roots,
// loam is balanced). Every "next day" the simulation moves the soil
// moisture, the plant's health and its growth using those choices:
// too little water and the plant thirsts and wilts, too much and the
// roots rot, too little light and it grows weak and pale — keep all
// three inside the plant's comfort band and it climbs through its
// real life stages (seed → sprout → seedling → young plant →
// flowering → fruiting) until harvest. The plant is drawn live as
// SVG: it grows taller, opens more leaves, blooms and fruits when
// healthy, and droops and browns as its health falls. A daily diary
// explains in plain words what happened and why, so every day is a
// small science lesson. Best harvests are kept on the device (same
// discovery style as the escape room and the chemistry lab). All
// content is built-in curriculum science; nothing is fetched.

import { useMemo, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Droplets, Leaf, Lightbulb, Moon,
Play, RotateCcw, Sparkles, Sprout, Sun, Trophy,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Species & soils
// ------------------------------------------------------------------
interface SpeciesDef {
  id: string;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  /** Ideal soil-moisture band, percent. */
  waterLo: number; waterHi: number;
  /** Ideal sunlight hours per day. */
  lightLo: number; lightHi: number;
  /** Growth points per perfect day. */
  rate: number;
  /** Accent colour of the flower / fruit. */
  bloom: string;
  kind: "tomato" | "sunflower" | "mint";
}

const SPECIES: SpeciesDef[] = [
  {
    id: "tomato",
    nameAr: "طماطم", nameEn: "Tomato",
    descAr: "نبات بيحب الشمس والماء المنتظم، وبيكافئك بثمار حمرا لذيذة لو رعيته صح.",
    descEn: "Loves sun and steady watering, and rewards good care with tasty red fruit.",
    waterLo: 45, waterHi: 70, lightLo: 6, lightHi: 9, rate: 6,
    bloom: "#e2483d", kind: "tomato",
  },
  {
    id: "sunflower",
    nameAr: "عبّاد الشمس", nameEn: "Sunflower",
    descAr: "عاشق للشمس القوية وبيطول بسرعة، لكنه بيحتاج ماء أقل من الطماطم.",
    descEn: "A strong-sun lover that shoots up fast, but needs less water than tomato.",
    waterLo: 35, waterHi: 60, lightLo: 8, lightHi: 12, rate: 7,
    bloom: "#f2b21b", kind: "sunflower",
  },
  {
    id: "mint",
    nameAr: "نعناع", nameEn: "Mint",
    descAr: "عشب سريع النمو بيحب التربة الرطبة دايماً وشمس متوسطة — أسهل بداية للمبتدئين.",
    descEn: "A fast herb that likes always-moist soil and medium sun — the easiest start for beginners.",
    waterLo: 55, waterHi: 80, lightLo: 4, lightHi: 7, rate: 8,
    bloom: "#7c5cd6", kind: "mint",
  },
];

interface SoilDef {
  id: string;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  /** How fast moisture evaporates / drains each day (multiplier). */
  drain: number;
  /** Extra root-rot risk when the soil stays soaked. */
  rotRisk: number;
}

const SOILS: SoilDef[] = [
  {
    id: "loam",
    nameAr: "تربة طميية (مخلوطة)", nameEn: "Loam (mixed) soil",
    descAr: "متوازنة: بتحتفظ بالماء من غير ما تخنق الجذور — الاختيار الآمن.",
    descEn: "Balanced: holds water without suffocating the roots — the safe choice.",
    drain: 1, rotRisk: 1,
  },
  {
    id: "sand",
    nameAr: "تربة رملية", nameEn: "Sandy soil",
    descAr: "بتصرّف الماء بسرعة: الجذور بتتنفس كويس، لكن النبات بيعطش بسرعة ولازم تسقي أكتر.",
    descEn: "Drains fast: roots breathe well, but the plant thirsts quickly and needs more watering.",
    drain: 1.6, rotRisk: 0.4,
  },
  {
    id: "clay",
    nameAr: "تربة طينية", nameEn: "Clay soil",
    descAr: "بتحتفظ بالماء مدة طويلة: تسقي أقل، لكن لو زوّدت الماء الجذور بتتعفّن.",
    descEn: "Holds water for a long time: water less, but overwatering rots the roots.",
    drain: 0.55, rotRisk: 1.8,
  },
];

// ------------------------------------------------------------------
// Growth stages
// ------------------------------------------------------------------
interface StageDef { min: number; nameAr: string; nameEn: string; factAr: string; factEn: string }
const STAGES: StageDef[] = [
  { min: 0, nameAr: "بذرة في التربة", nameEn: "Seed in the soil",
    factAr: "البذرة صاحية نايمة: جواها جنين صغير وغذاء مخزّن، وبتستنى الماء والحرارة المناسبة عشان تصحى وتبدأ الإنبات.",
    factEn: "The seed is asleep: inside it a tiny embryo and stored food, waiting for the right water and warmth to wake up and germinate." },
  { min: 8, nameAr: "برعم صغير", nameEn: "Tiny sprout",
    factAr: "طلع البرعم! الجذر بينزل لتحت يدور على الماء، والساق الصغيرة بتطلع لفوق تدور على النور.",
    factEn: "The sprout is out! The root dives down hunting for water while the little stem climbs up hunting for light." },
  { min: 30, nameAr: "شتلة بأوراق حقيقية", nameEn: "Seedling with true leaves",
    factAr: "الأوراق الحقيقية ظهرت وبدأ البناء الضوئي بجد: الورقة بتاخد نور الشمس والماء وثاني أكسيد الكربون وبتصنع غذاء النبات.",
    factEn: "True leaves appeared and real photosynthesis began: the leaf takes sunlight, water and carbon dioxide and makes the plant's food." },
  { min: 55, nameAr: "نبات فتيّ قوي", nameEn: "Strong young plant",
    factAr: "الساق بتقوى والأوراق بتكتر عشان تجمع نور أكتر — النبات بيجهّز نفسه لمرحلة التزهير.",
    factEn: "The stem strengthens and leaves multiply to catch more light — the plant is preparing itself to flower." },
  { min: 78, nameAr: "التزهير", nameEn: "Flowering",
    factAr: "الزهور فتحت! الزهرة هي عضو التكاثر، وبعد التلقيح (بالنحل أو الهواء) هتتحول لثمرة جواها البذور الجديدة.",
    factEn: "The flowers opened! The flower is the reproduction organ; after pollination (by bees or wind) it turns into a fruit holding new seeds." },
  { min: 95, nameAr: "الإثمار — جاهز للحصاد", nameEn: "Fruiting — ready to harvest",
    factAr: "الثمار نضجت وكملت دورة الحياة: من بذرة صغيرة لنبات كامل عمل بذور جديدة — دي دورة حياة النبات كاملة!",
    factEn: "The fruit ripened and the life cycle is complete: from a tiny seed to a full plant that made new seeds — the whole plant life cycle!" },
];
const stageOf = (growth: number): StageDef => {
  let s = STAGES[0]!;
  for (const st of STAGES) if (growth >= st.min) s = st;
  return s;
};

// ------------------------------------------------------------------
// Persistence — best harvest per species lives on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.plantsim.v1";
interface PlantBest { bestYield: number; harvests: number; bestHealth: number }
type BestMap = Record<string, PlantBest>;
function loadBest(): BestMap {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as BestMap;
  } catch { /* private mode */ }
  return {};
}
function saveBest(map: BestMap) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** How good a value is inside its ideal band: 1 inside, fading out. */
function bandScore(v: number, lo: number, hi: number, fade: number): number {
  if (v >= lo && v <= hi) return 1;
  const d = v < lo ? lo - v : v - hi;
  return clamp(1 - d / fade, 0, 1);
}

// ------------------------------------------------------------------
// The drawn plant (SVG) — grows, blooms, fruits, wilts.
// ------------------------------------------------------------------
function PlantDrawing({ species, growth, health, moisture }: {
  species: SpeciesDef; growth: number; health: number; moisture: number;
}) {
  const wilt = clamp((55 - health) / 55, 0, 1); // 0 = upright, 1 = fully drooped
  const stemH = 18 + growth * 1.25; // px of stem above the soil
  const soilY = 196;
  const topY = soilY - stemH;
  const bend = wilt * 26; // stem leans as it wilts
  const topX = 110 + bend;
  const leafPairs = growth < 8 ? 0 : growth < 30 ? 2 : growth < 55 ? 3 : growth < 78 ? 4 : 5;
  const leafSize = 10 + growth * 0.16;
  const leafColor = health >= 65 ? "#2e9e5b" : health >= 40 ? "#a8b93c" : health >= 20 ? "#c98f2e" : "#8a5a24";
  const stemColor = health >= 40 ? "#3d8b4f" : "#7a6a35";
  const flowering = growth >= 78;
  const fruiting = growth >= 95;

  const leaves = useMemo(() => {
    const out: { x: number; y: number; dir: 1 | -1; size: number; droop: number }[] = [];
    for (let i = 0; i < leafPairs; i++) {
      const f = leafPairs <= 1 ? 0.6 : 0.25 + (i / Math.max(1, leafPairs - 1)) * 0.62;
      const y = soilY - stemH * f;
      const x = 110 + bend * f;
      out.push({ x, y, dir: i % 2 === 0 ? 1 : -1, size: leafSize * (0.75 + f * 0.4), droop: wilt });
      if (species.kind === "mint") out.push({ x, y: y - 4, dir: i % 2 === 0 ? -1 : 1, size: leafSize * 0.6, droop: wilt });
    }
    return out;
  }, [leafPairs, stemH, bend, leafSize, wilt, species.kind]);

  return (
    <svg viewBox="0 0 220 240" className="mx-auto w-full max-w-65" role="img"
      aria-label={species.nameEn}>
      {/* sun glow scales with nothing here — sky backdrop */}
      <rect x="0" y="0" width="220" height="240" rx="18" fill="var(--accent-soft)" opacity="0.55" />
      {/* soil moisture tint inside the pot */}
      {/* stem */}
      {growth >= 2 && (
        <path d={`M 110 ${soilY} Q ${110 + bend * 0.4} ${soilY - stemH * 0.55} ${topX} ${topY}`}
          fill="none" stroke={stemColor} strokeWidth={3.5 + growth * 0.03} strokeLinecap="round" />
      )}
      {/* seed under the soil line before sprouting */}
      {growth < 8 && (
        <ellipse cx="110" cy={soilY + 9} rx="7" ry="5" fill="#a9743f" stroke="#7c4f24" strokeWidth="1.5" />
      )}
      {/* sprout leaves */}
      {growth >= 8 && growth < 30 && (
        <g transform={`rotate(${wilt * 18} ${topX} ${topY})`}>
          <path d={`M ${topX} ${topY} q -12 -8 -18 -3 q 8 10 18 3`} fill={leafColor} />
          <path d={`M ${topX} ${topY} q 12 -8 18 -3 q -8 10 -18 3`} fill={leafColor} />
        </g>
      )}
      {/* leaves along the stem */}
      {leaves.map((lf, i) => (
        <path key={i}
          d={`M ${lf.x} ${lf.y} q ${lf.dir * lf.size * 0.9} ${-lf.size * 0.35 + lf.droop * lf.size * 0.9} ${lf.dir * lf.size * 1.5} ${lf.droop * lf.size * 0.7}
              q ${-lf.dir * lf.size * 0.8} ${lf.size * 0.55} ${-lf.dir * lf.size * 1.5} ${-lf.droop * lf.size * 0.7}`}
          fill={leafColor} opacity="0.92" />
      ))}
      {/* flower / fruit at the top */}
      {flowering && species.kind === "sunflower" && (
        <g transform={`translate(${topX} ${topY}) rotate(${wilt * 22})`}>
          {Array.from({ length: 10 }).map((_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <ellipse key={i} cx={Math.cos(a) * 13} cy={Math.sin(a) * 13} rx="7" ry="4"
              transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 13} ${Math.sin(a) * 13})`} fill={species.bloom} />;
          })}
          <circle r="10" fill="#7c4f24" />
        </g>
      )}
      {flowering && species.kind !== "sunflower" && !fruiting && (
        <g transform={`translate(${topX} ${topY})`}>
          {Array.from({ length: 5 }).map((_, i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={Math.cos(a) * 7} cy={Math.sin(a) * 7} r="5" fill={species.kind === "tomato" ? "#f5c542" : species.bloom} />;
          })}
          <circle r="3.5" fill="#fff3d6" />
        </g>
      )}
      {fruiting && species.kind === "tomato" && (
        <g>
          <circle cx={topX} cy={topY + 2} r="10" fill={species.bloom} />
          <circle cx={topX - 26} cy={topY + 34} r="8" fill={species.bloom} opacity="0.9" />
          <circle cx={topX + 24} cy={topY + 52} r="8" fill={species.bloom} opacity="0.9" />
          <path d={`M ${topX} ${topY - 8} l 3 -5 M ${topX} ${topY - 8} l -4 -4`} stroke="#3d8b4f" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {fruiting && species.kind === "mint" && (
        <g transform={`translate(${topX} ${topY})`}>
          {Array.from({ length: 5 }).map((_, i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={Math.cos(a) * 6} cy={Math.sin(a) * 6} r="4" fill={species.bloom} opacity="0.85" />;
          })}
        </g>
      )}
      {/* pot + soil */}
      <path d="M 62 190 L 158 190 L 150 232 Q 149 236 144 236 L 76 236 Q 71 236 70 232 Z" fill="#b45a32" />
      <rect x="56" y="182" width="108" height="12" rx="5" fill="#96482a" />
      <ellipse cx="110" cy="193" rx="50" ry="5.5"
        fill={moisture >= 55 ? "#4a3220" : moisture >= 30 ? "#6b4a2e" : "#8a6844"} />
      {moisture >= 85 && <ellipse cx="110" cy="192" rx="34" ry="3.5" fill="#3d6fb4" opacity="0.55" />}
    </svg>
  );
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
interface DiaryEntry { day: number; text: string; kind: "good" | "bad" | "info" }

export function PlantSimScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [phase, setPhase] = useState<"setup" | "grow" | "done">("setup");
  const [speciesId, setSpeciesId] = useState(SPECIES[0]!.id);
  const [soilId, setSoilId] = useState(SOILS[0]!.id);
  const species = SPECIES.find((s) => s.id === speciesId) ?? SPECIES[0]!;
  const soil = SOILS.find((s) => s.id === soilId) ?? SOILS[0]!;

  const [day, setDay] = useState(0);
  const [moisture, setMoisture] = useState(35);
  const [health, setHealth] = useState(85);
  const [growth, setGrowth] = useState(0);
  const [waterAmt, setWaterAmt] = useState(18);
  const [lightHrs, setLightHrs] = useState(7);
  const [diary, setDiary] = useState<DiaryEntry[]>([]);
  const [dead, setDead] = useState(false);
  const [harvestYield, setHarvestYield] = useState(0);
  const [best, setBest] = useState<BestMap>(loadBest);

  const stage = stageOf(growth);
  const readyToHarvest = growth >= 100 && !dead;
  const plantedCount = SPECIES.filter((s) => (best[s.id]?.harvests ?? 0) > 0).length;

  const plantSeed = () => {
    setDay(0);
    setMoisture(35);
    setHealth(85);
    setGrowth(0);
    setDead(false);
    setHarvestYield(0);
    setDiary([{ day: 0, kind: "info", text: L(lang,
      `زرعت بذرة ${species.nameAr} في ${soil.nameAr}. البذرة محتاجة رطوبة معتدلة عشان تنبت — اسقِها وخلّي الشمس توصلها، واضغط «اليوم اللي بعده» كل مرة.`,
      `You planted a ${species.nameEn} seed in ${soil.nameEn}. The seed needs moderate moisture to germinate — water it, give it sun, and tap “Next day” each time.`) }]);
    setPhase("grow");
  };

  const nextDay = () => {
    if (dead || readyToHarvest) return;
    const newDay = day + 1;
    // 1) Water in, then the day's losses: evaporation grows with sun
    //    hours and the soil's drainage; the plant drinks its share.
    let m = moisture + waterAmt;
    const evap = (7 + lightHrs * 1.15) * soil.drain;
    const drink = 4 + growth * 0.05;
    m = clamp(m - evap - drink, 0, 100);

    // 2) How happy is the plant with today's moisture and light?
    const wScore = bandScore(m, species.waterLo, species.waterHi, 45);
    const lScore = bandScore(lightHrs, species.lightLo, species.lightHi, 7);
    let rot = 0;
    if (m > 88) rot = (m - 88) * 0.9 * soil.rotRisk; // soaked roots rot

    // 3) Health & growth follow the conditions.
    const condition = (wScore + lScore) / 2;
    let hDelta = condition >= 0.85 ? 7 : condition >= 0.6 ? 3 : condition >= 0.35 ? -5 : -11;
    hDelta -= rot;
    const newHealth = clamp(Math.round(health + hDelta), 0, 100);
    const gGain = newHealth > 35 ? species.rate * condition * (0.45 + (newHealth / 100) * 0.75) : 0;
    const newGrowth = clamp(Math.round((growth + gGain) * 10) / 10, 0, 100);
    const isDead = newHealth <= 0;

    // 4) Diary: name the strongest problem (or the success) honestly.
    let entry: DiaryEntry;
    if (isDead) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        "النبات مات للأسف. صحّة النبات وصلت صفر — راجع يوميات الأيام اللي فاتت وهتعرف السبب: عطش طويل، أو غرق وتعفّن جذور، أو ظلمة. جرّب تزرع من جديد بعناية أقرب لاحتياج النبات.",
        "The plant died, sadly. Its health reached zero — read the last days' diary to find why: long thirst, drowned rotting roots, or darkness. Plant again with care closer to the plant's needs.") };
    } else if (rot > 4) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        `التربة غرقانة ماء (الرطوبة ${Math.round(m)}٪) والجذور بدأت تتعفّن! النبات بيختنق لأنه الجذور محتاجة هواء كمان. قلّل الري وخلّي التربة تنشف شوية.`,
        `The soil is soaked (moisture ${Math.round(m)}%) and the roots started rotting! Roots need air too. Water less and let the soil dry a little.`) };
    } else if (m < species.waterLo - 12) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        `النبات عطشان جدًا (رطوبة التربة ${Math.round(m)}٪ بس). الورق بيذبل لأن الخلايا فقدت ماءها وضغطها الداخلي. زوّد الري بسرعة!`,
        `The plant is very thirsty (soil moisture only ${Math.round(m)}%). Leaves wilt because cells lost their water and inner pressure. Water more, quickly!`) };
    } else if (m > species.waterHi + 12) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        `ماء زيادة عن احتياج النبات (الرطوبة ${Math.round(m)}٪). التربة المشبعة بتطرد الهواء من حول الجذور — قلّل كمية الري اليومية.`,
        `More water than the plant needs (moisture ${Math.round(m)}%). Saturated soil pushes air away from the roots — cut the daily watering amount.`) };
    } else if (lightHrs < species.lightLo - 1.5) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        `نور الشمس قليل (${lightHrs} ساعات بس). النبات مش لاقي طاقة كفاية للبناء الضوئي فبيضعف ويصفرّ — زوّد ساعات الشمس.`,
        `Too little sunlight (only ${lightHrs} hours). The plant cannot find enough energy for photosynthesis, so it weakens and yellows — add sun hours.`) };
    } else if (lightHrs > species.lightHi + 1.5) {
      entry = { day: newDay, kind: "bad", text: L(lang,
        `شمس حامية زيادة (${lightHrs} ساعة) جفّفت التربة بسرعة وحرقت طاقة النبات. الظل الجزئي أو ري أكتر بيوازن الحر ده.`,
        `Harsh extra sun (${lightHrs} hours) dried the soil fast and drained the plant. Partial shade or more watering balances this heat.`) };
    } else if (condition >= 0.85) {
      entry = { day: newDay, kind: "good", text: L(lang,
        `يوم مثالي! الرطوبة ${Math.round(m)}٪ والشمس ${lightHrs} ساعات — جوه منطقة راحة ${species.nameAr} بالضبط. البناء الضوئي شغّال بأقصى كفاءة والنبات بيكبر بفرح.`,
        `A perfect day! Moisture ${Math.round(m)}% and ${lightHrs} sun hours — right inside the ${species.nameEn}'s comfort zone. Photosynthesis runs at full power and the plant grows happily.`) };
    } else {
      entry = { day: newDay, kind: "info", text: L(lang,
        `يوم عادي: الرطوبة ${Math.round(m)}٪ والشمس ${lightHrs} ساعات. النبات ماشي بس مش في أحسن حالاته — قرّب الماء والنور أكتر من منطقة الراحة المكتوبة تحت.`,
        `An ordinary day: moisture ${Math.round(m)}% and ${lightHrs} sun hours. The plant is coping but not thriving — bring water and light closer to the comfort zone shown below.`) };
    }

    const oldStage = stageOf(growth);
    const newStage = stageOf(newGrowth);
    const entries = [entry];
    if (!isDead && newStage.min > oldStage.min) {
      entries.unshift({ day: newDay, kind: "good", text: L(lang,
        `🎉 مرحلة جديدة: ${newStage.nameAr}! ${newStage.factAr}`,
        `🎉 New stage: ${newStage.nameEn}! ${newStage.factEn}`) });
    }

    setDay(newDay);
    setMoisture(Math.round(m));
    setHealth(newHealth);
    setGrowth(newGrowth);
    setDead(isDead);
    setDiary((d) => [...entries, ...d].slice(0, 8));
    if (isDead) setPhase("done");
  };

  const harvest = () => {
    const y = clamp(Math.round(health * 1.2 + (30 - Math.min(day, 30))), 10, 150);
    setHarvestYield(y);
    setBest((prev) => {
      const old = prev[species.id];
      const next: BestMap = {
        ...prev,
        [species.id]: {
          bestYield: Math.max(old?.bestYield ?? 0, y),
          harvests: (old?.harvests ?? 0) + 1,
          bestHealth: Math.max(old?.bestHealth ?? 0, health),
        },
      };
      saveBest(next);
      return next;
    });
    setPhase("done");
  };

  const healthColor = health >= 65 ? "var(--good)" : health >= 40 ? "var(--gold)" : "var(--bad)";
  const bar = (label: string, value: number, color: string) => (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs font-bold">
        <span className="text-dim">{label}</span>
        <span className="text-ink">{Math.round(value)}٪</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
        aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${clamp(value, 0, 100)}%`, background: color }} />
      </div>
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "grow" ? () => setPhase("setup") : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sprout className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة زراعة ونمو النبات", "Plant Growing Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "setup" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "ازرع بذرتك وربّيها يوم بيوم! انت المتحكم في الحاجات الثلاثة اللي النبات عايش عليها: الماء (كمية الري كل يوم)، والضوء (ساعات الشمس)، والتربة (بتختارها وانت بتزرع). كل نبات له منطقة راحة بيحبها — لو فضلت جواها هيكبر ويزهّر ويثمر لحد الحصاد، ولو أهملته أو غرّقته هيذبل ويمكن يموت. راقب رسم النبات وهو بيكبر أو بيذبل، واقرأ يومياته عشان تفهم السبب العلمي كل مرة.",
                "Plant your seed and raise it day by day! You control the three things a plant lives by: water (how much you water daily), light (hours of sun), and soil (chosen at planting). Every plant has a comfort zone it loves — stay inside it and it grows, flowers and fruits until harvest; neglect it or drown it and it wilts and may die. Watch the drawing grow or droop, and read its diary to learn the science behind every change.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Trophy className="h-4 w-4" />
                {L(lang, `حصدت ${plantedCount} من ${SPECIES.length} نباتات`, `Harvested ${plantedCount} of ${SPECIES.length} plants`)}
              </span>
            </p>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={plantedCount} aria-valuemin={0} aria-valuemax={SPECIES.length}
              aria-label={L(lang, "تقدم الحصاد", "Harvest progress")}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(plantedCount / SPECIES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
          </div>

          <h2 className="mb-2 font-display text-base font-bold text-ink">{L(lang, "١ — اختر النبات", "1 — Choose the plant")}</h2>
          <div className="mb-4 flex flex-col gap-2.5" role="radiogroup" aria-label={L(lang, "اختر النبات", "Choose the plant")}>
            {SPECIES.map((s) => {
              const b = best[s.id];
              const on = s.id === speciesId;
              return (
                <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => setSpeciesId(s.id)}
                  className="rounded-3xl border-2 bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]"
                  style={{ borderColor: on ? "var(--accent)" : "var(--border)", background: on ? "var(--accent-soft)" : "var(--surface)" }}>
                  <span className="flex items-center gap-2">
                    <Sprout className="h-5 w-5 shrink-0" style={{ color: s.bloom }} />
                    <span className="font-display text-base font-bold text-ink">{L(lang, s.nameAr, s.nameEn)}</span>
                    {on && <Check className="h-4.5 w-4.5 text-accent" />}
                    {b && (
                      <span className="ms-auto rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                        {L(lang, `أحسن حصاد: ${b.bestYield} نقطة · ${b.harvests} مرة`, `Best harvest: ${b.bestYield} pts · ${b.harvests}×`)}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, s.descAr, s.descEn)}</span>
                  <span className="mt-1.5 block text-xs font-bold text-dim">
                    {L(lang, `بيحب: رطوبة ${s.waterLo}–${s.waterHi}٪ · شمس ${s.lightLo}–${s.lightHi} ساعات`,
                      `Loves: moisture ${s.waterLo}–${s.waterHi}% · sun ${s.lightLo}–${s.lightHi} hours`)}
                  </span>
                </button>
              );
            })}
          </div>

          <h2 className="mb-2 font-display text-base font-bold text-ink">{L(lang, "٢ — اختر التربة", "2 — Choose the soil")}</h2>
          <div className="mb-5 flex flex-col gap-2.5" role="radiogroup" aria-label={L(lang, "اختر التربة", "Choose the soil")}>
            {SOILS.map((s) => {
              const on = s.id === soilId;
              return (
                <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => setSoilId(s.id)}
                  className="rounded-3xl border-2 bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]"
                  style={{ borderColor: on ? "var(--accent)" : "var(--border)", background: on ? "var(--accent-soft)" : "var(--surface)" }}>
                  <span className="flex items-center gap-2">
                    <span className="font-display text-base font-bold text-ink">{L(lang, s.nameAr, s.nameEn)}</span>
                    {on && <Check className="h-4.5 w-4.5 text-accent" />}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, s.descAr, s.descEn)}</span>
                </button>
              );
            })}
          </div>

          <button type="button" onClick={plantSeed}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            <Play className="h-5 w-5" />
            {L(lang, `ازرع بذرة ${species.nameAr}`, `Plant the ${species.nameEn} seed`)}
          </button>
        </div>
      )}

      {phase === "grow" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, species.nameAr, species.nameEn)}</span>
              <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-bold text-dim">{L(lang, soil.nameAr, soil.nameEn)}</span>
              <span className="ms-auto rounded-full bg-accentsoft px-3 py-1 text-sm font-bold text-accent">
                {L(lang, `اليوم ${day}`, `Day ${day}`)}
              </span>
            </div>
            <PlantDrawing species={species} growth={growth} health={health} moisture={moisture} />
            <p className="text-center font-display text-base font-black text-ink">
              {L(lang, stage.nameAr, stage.nameEn)}
            </p>
            <p className="mx-auto mt-1 max-w-md text-center text-[13px] leading-relaxed text-dim">
              {L(lang, stage.factAr, stage.factEn)}
            </p>
            <div className="mt-4 grid gap-3">
              {bar(L(lang, "نمو النبات", "Growth"), growth, "var(--accent)")}
              {bar(L(lang, "صحة النبات", "Plant health"), health, healthColor)}
              {bar(L(lang, "رطوبة التربة", "Soil moisture"), moisture, "#3d6fb4")}
            </div>
            {readyToHarvest && (
              <button type="button" onClick={harvest}
                className="pop-in mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]"
                style={{ background: "var(--gold)" }}>
                <Trophy className="h-5 w-5" />
                {L(lang, "احصد الثمار!", "Harvest the fruit!")}
              </button>
            )}
          </div>

          {/* ---- daily care controls ---- */}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="mb-3 font-display text-base font-bold text-ink">{L(lang, "عناية النهارده", "Today's care")}</h2>
            <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor="plant-water">
              <span className="flex items-center gap-1.5"><Droplets className="h-4.5 w-4.5" style={{ color: "#3d6fb4" }} /> {L(lang, "كمية الري", "Watering amount")}</span>
              <span className="text-dim">{waterAmt} {L(lang, "وحدة", "units")}</span>
            </label>
            <input id="plant-water" type="range" min={0} max={40} step={1} value={waterAmt}
              onChange={(e) => setWaterAmt(Number(e.target.value))}
              className="w-full accent-[#3d6fb4]" aria-label={L(lang, "كمية الري اليومية", "Daily watering amount")} />
            <div className="mb-3 flex justify-between text-[11px] font-bold text-dim">
              <span>{L(lang, "من غير ري", "No water")}</span><span>{L(lang, "ري غزير", "Heavy water")}</span>
            </div>

            <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor="plant-light">
              <span className="flex items-center gap-1.5"><Sun className="h-4.5 w-4.5" style={{ color: "var(--gold)" }} /> {L(lang, "ساعات الشمس", "Sun hours")}</span>
              <span className="text-dim">{lightHrs} {L(lang, "ساعة", "h")}</span>
            </label>
            <input id="plant-light" type="range" min={0} max={14} step={1} value={lightHrs}
              onChange={(e) => setLightHrs(Number(e.target.value))}
              className="w-full" style={{ accentColor: "var(--gold)" }} aria-label={L(lang, "ساعات الشمس اليومية", "Daily sun hours")} />
            <div className="flex justify-between text-[11px] font-bold text-dim">
              <span>{L(lang, "ظل طول اليوم", "All-day shade")}</span><span>{L(lang, "شمس طول النهار", "All-day sun")}</span>
            </div>

            <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3 py-2 text-[13px] font-bold leading-relaxed"
              style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
              {L(lang, `منطقة راحة ${species.nameAr}: رطوبة تربة ${species.waterLo}–${species.waterHi}٪ وشمس ${species.lightLo}–${species.lightHi} ساعات يومياً. افتكر إن ${soil.nameAr} ${soil.id === "sand" ? "بتصرّف الماء بسرعة — هتحتاج ري أكتر." : soil.id === "clay" ? "بتحتفظ بالماء — ري أقل وخاف من التعفّن." : "متوازنة في تصريف الماء."}`,
                `${species.nameEn} comfort zone: soil moisture ${species.waterLo}–${species.waterHi}% and ${species.lightLo}–${species.lightHi} sun hours daily. Remember: ${soil.nameEn} ${soil.id === "sand" ? "drains fast — you will need more watering." : soil.id === "clay" ? "holds water — water less and beware root rot." : "is balanced in drainage."}`)}
            </p>

            <button type="button" onClick={nextDay} disabled={readyToHarvest}
              className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50">
              <Sparkles className="h-5 w-5" />
              {L(lang, "اليوم اللي بعده", "Next day")}
            </button>
          </div>

          {/* ---- diary ---- */}
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold text-ink">
              <Leaf className="h-5 w-5 text-accent" /> {L(lang, "يوميات النبات", "Plant diary")}
            </h2>
            <div className="flex flex-col gap-2">
              {diary.map((e, i) => (
                <p key={`${e.day}-${i}`} className="rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                  style={e.kind === "good"
                    ? { background: "var(--good-soft)", color: "var(--text)" }
                    : e.kind === "bad"
                      ? { background: "var(--bad-soft)", color: "var(--text)" }
                      : { background: "var(--surface-2)", color: "var(--text)" }}>
                  <strong className="me-1.5" style={{ color: e.kind === "good" ? "var(--good)" : e.kind === "bad" ? "var(--bad)" : "var(--accent)" }}>
                    {e.day === 0 ? L(lang, "يوم الزراعة", "Planting day") : L(lang, `اليوم ${e.day}`, `Day ${e.day}`)}
                  </strong>
                  {e.text}
                </p>
              ))}
            </div>
            <button type="button" onClick={() => setPhase("setup")}
              className="mx-auto mt-3 flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-bold text-ink">
              <RotateCcw className="h-4 w-4" /> {L(lang, "ازرع نبات جديد", "Plant something new")}
            </button>
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
          {dead ? (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                <Leaf className="h-8 w-8" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-black text-ink">{L(lang, "النبات مات", "The plant died")}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-dim">
                {L(lang,
                  `عاش ${day} يوم ووصل لمرحلة «${stage.nameAr}» بنمو ${Math.round(growth)}٪. الموت جزء من التعلم في الزراعة الحقيقية: راجع اليوميات فوق في شاشة النمو قبل ما تزرع تاني، وقرّب الماء والشمس من منطقة راحة النبات.`,
                  `It lived ${day} days and reached the “${stage.nameEn}” stage at ${Math.round(growth)}% growth. Dying is part of learning in real gardening: re-read the diary, then plant again with water and sun closer to the plant's comfort zone.`)}
              </p>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-black text-ink">{L(lang, "مبروك الحصاد!", "Happy harvest!")}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-dim">
                {L(lang,
                  `حصدت ${species.nameAr} بعد ${day} يوم من العناية، بصحّة نهائية ${health}٪ ومحصول قيمته ${harvestYield} نقطة. من بذرة صغيرة لثمرة كاملة — انت كده عشت دورة حياة النبات كلها بنفسك!`,
                  `You harvested ${species.nameEn} after ${day} days of care, with a final health of ${health}% and a crop worth ${harvestYield} points. From a tiny seed to full fruit — you lived the plant's whole life cycle yourself!`)}
              </p>
              <div className="mx-auto mt-3 flex max-w-md flex-wrap items-center justify-center gap-2 text-sm font-bold">
                <span className="rounded-full bg-accentsoft px-3 py-1 text-accent">{L(lang, `المحصول: ${harvestYield} نقطة`, `Crop: ${harvestYield} pts`)}</span>
                <span className="rounded-full bg-surface2 px-3 py-1 text-ink">{L(lang, `الأيام: ${day}`, `Days: ${day}`)}</span>
                <span className="rounded-full bg-surface2 px-3 py-1 text-ink">{L(lang, `التربة: ${soil.nameAr}`, `Soil: ${soil.nameEn}`)}</span>
              </div>
            </>
          )}
          <PlantDrawing species={species} growth={dead ? Math.min(growth, 55) : growth} health={dead ? 0 : health} moisture={moisture} />
          <div className="mt-2 flex flex-col gap-2">
            <button type="button" onClick={() => { setPhase("setup"); }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
              <RotateCcw className="h-5 w-5" /> {L(lang, "ازرع من جديد", "Plant again")}
            </button>
            <button type="button" onClick={onClose}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-base font-bold text-ink">
              {L(lang, "ارجع للميزات", "Back to features")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
