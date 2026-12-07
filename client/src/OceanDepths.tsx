// رحلة أعماق المحيط — the ocean depths journey.
// (Feature #3 of the newly chosen features, 2026-12-07.)
//
// A dive through the ocean's five real zones, from the sunlit
// surface to the floor of the Mariana Trench:
//
//   • The dive itself: a depth slider (plus one-tap zone jumps)
//     drives a submersible down a drawn water column whose bands
//     are the five zones — sunlight (0–200 m), twilight
//     (200–1,000 m), midnight (1,000–4,000 m), abyssal
//     (4,000–6,000 m) and the hadal trench zone (6,000 m to
//     Challenger Deep, ≈10,935 m). The readouts are computed, not
//     typed: pressure grows by about one atmosphere every 10 m
//     (P ≈ 1 + depth/10 atm), light fades to nothing by the
//     midnight zone, and temperature falls toward ~2 °C.
//   • Creatures of each zone: fifteen real animals, three per
//     zone, each with its true depth range and a fact. A creature
//     can only be logged while the submersible is inside its
//     zone, so the collection is earned by actually diving there.
//   • A pressure bench: a 10-litre balloon taken down with the
//     same slider logic — Boyle's law (V = V₀/P at constant
//     temperature) shrinks it as pressure climbs.
//   • Six learn cards (why the sun disappears, pressure,
//     bioluminescence, marine snow, hydrothermal vents, the
//     Mariana Trench) and a final quiz of 8 questions.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "oceandepths", 2 points per correct
// answer, the platform's usual rule). Progress — zones visited,
// deepest dive, creatures logged, read cards, quiz best —
// persists on the device; finishing all six challenges earns the
// «مستكشف الأعماق» (Deep-Sea Explorer) badge.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Anchor, Award, Binoculars, BookOpen, Check, ChevronLeft, ChevronRight,
  Fish, Flag, Gauge, GraduationCap, Lightbulb, Moon, Play, RotateCcw,
  Sun, Thermometer, Trophy, Waves, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The five zones and their creatures — real depth bands, real
// animals, each creature's true typical depth range.
// ------------------------------------------------------------------
interface Creature {
  id: string;
  nameAr: string; nameEn: string;
  depthAr: string; depthEn: string;
  factAr: string; factEn: string;
}

interface Zone {
  id: string;
  nameAr: string; nameEn: string;
  sciAr: string; sciEn: string;
  from: number; to: number; // metres
  color: string;
  descAr: string; descEn: string;
  creatures: Creature[];
}

const MAX_DEPTH = 10935; // Challenger Deep, Mariana Trench (≈)

const ZONES: Zone[] = [
  {
    id: "sunlight",
    nameAr: "منطقة ضوء الشمس", nameEn: "Sunlight zone",
    sciAr: "الإبيبيلاجية", sciEn: "Epipelagic",
    from: 0, to: 200, color: "#2e8fb8",
    descAr: "ضوء الشمس واصل هنا، فالعوالق النباتية بتعمل بناء ضوئي وبتصنع أغلب أكسجين الكوكب وغذاء المحيط كله. حوالي ٩٠٪ من حياة المحيط عايشة في الطبقة الرفيعة دي.",
    descEn: "Sunlight reaches here, so phytoplankton photosynthesise, making much of the planet's oxygen and the whole ocean's food. About 90% of ocean life lives in this thin layer.",
    creatures: [
      {
        id: "dolphin", nameAr: "الدلفين", nameEn: "Dolphin",
        depthAr: "السطح حتى ٢٠٠ متر", depthEn: "Surface to 200 m",
        factAr: "الدلفين ثديي بيتنفس هوا، فبيطلع للسطح كل شوية. بينام بنصف مخه صاحي عشان يفضل يتنفس ويحرس نفسه، وبيتواصل بصفارات وبيحدد مكان فريسته بالصدى زي السونار.",
        factEn: "A dolphin is a mammal that breathes air, so it surfaces regularly. It sleeps with half its brain awake to keep breathing and stay alert, and it finds prey by echolocation, like sonar.",
      },
      {
        id: "turtle", nameAr: "السلحفاة البحرية", nameEn: "Sea turtle",
        depthAr: "السطح حتى ١٠٠ متر غالبًا", depthEn: "Surface, usually to 100 m",
        factAr: "السلاحف البحرية عاشت من عصر الديناصورات، وبترجع تبيض على نفس الشاطئ اللي اتولدت عليه بعد رحلات آلاف الكيلومترات، مستخدمة المجال المغناطيسي للأرض كبوصلة.",
        factEn: "Sea turtles have lived since the age of dinosaurs, and return to lay eggs on the very beach where they hatched, after journeys of thousands of kilometres, using Earth's magnetic field as a compass.",
      },
      {
        id: "clownfish", nameAr: "سمكة المهرج", nameEn: "Clownfish",
        depthAr: "حتى ٥٠ مترًا في الشعاب", depthEn: "To 50 m on reefs",
        factAr: "سمكة المهرج عايشة بين لوامس شقائق النعمان اللاسعة من غير ما تتأذى، بفضل طبقة مخاط خاصة. العلاقة تبادل منفعة: السمكة تحمي الشقائق وتطعمها، والشقائق تحميها من المفترسات.",
        factEn: "The clownfish lives among the stinging tentacles of a sea anemone unharmed, thanks to a special mucus layer. It is a partnership: the fish guards and feeds the anemone, the anemone shelters the fish.",
      },
    ],
  },
  {
    id: "twilight",
    nameAr: "منطقة الشفق", nameEn: "Twilight zone",
    sciAr: "الميزوبيلاجية", sciEn: "Mesopelagic",
    from: 200, to: 1000, color: "#1d5f86",
    descAr: "ضوء خافت أزرق بس، ومفيش بناء ضوئي. كائنات كتير هنا عيونها ضخمة عشان تلقط آخر شعاع، وبالليل بتطلع للسطح تاكل وترجع قبل الفجر — أكبر هجرة يومية على الكوكب.",
    descEn: "Only faint blue light remains, and no photosynthesis. Many animals here have huge eyes to catch the last rays, and at night they rise to feed at the surface and return before dawn — the planet's largest daily migration.",
    creatures: [
      {
        id: "lanternfish", nameAr: "سمكة الفانوس", nameEn: "Lanternfish",
        depthAr: "٢٠٠ – ١٠٠٠ متر", depthEn: "200 – 1,000 m",
        factAr: "سمكة الفانوس عندها أعضاء مضيئة على بطنها بتلمع بنفس لون ضوء السطح الخافت، فظلها بيختفي عن المفترسات اللي تحتها — تمويه بالنور اسمه الإضاءة المضادة.",
        factEn: "The lanternfish carries light organs on its belly that glow with the same faint colour as the surface light, erasing its silhouette from predators below — camouflage by light, called counter-illumination.",
      },
      {
        id: "hatchetfish", nameAr: "سمكة الفأس", nameEn: "Hatchetfish",
        depthAr: "٢٠٠ – ٦٠٠ متر", depthEn: "200 – 600 m",
        factAr: "جسم سمكة الفأس مضغوط ولامع زي المراية وبيعكس الضوء الخافت حوالينه، وعيونها متجهة لفوق عشان تشوف ظل أي فريسة أو مفترس فوقها.",
        factEn: "The hatchetfish's body is flattened and mirror-shiny, reflecting the dim light around it, and its eyes point upward to spot the silhouette of prey or predators above.",
      },
      {
        id: "squid", nameAr: "الحبّار", nameEn: "Squid",
        depthAr: "حتى ١٠٠٠ متر وأعمق", depthEn: "To 1,000 m and deeper",
        factAr: "الحبار بيتحرك بنفث المية من جسمه زي الصاروخ، وبيغير لونه في لحظة بخلايا صبغية في جلده. عنده تلات قلوب ودمه أزرق لأن فيه نحاس بدل الحديد.",
        factEn: "A squid jets through the water by squirting it from its body like a rocket, and changes colour in an instant with pigment cells in its skin. It has three hearts and blue, copper-based blood.",
      },
    ],
  },
  {
    id: "midnight",
    nameAr: "منطقة منتصف الليل", nameEn: "Midnight zone",
    sciAr: "الباثيبيلاجية", sciEn: "Bathypelagic",
    from: 1000, to: 4000, color: "#123c5c",
    descAr: "ظلام تام: مفيش أي شعاع شمس بيوصل هنا. النور الوحيد هو اللي الكائنات بتصنعه بنفسها بالإضاءة الحيوية، والحرارة قريبة من ٤ درجات والضغط ساحق.",
    descEn: "Total darkness: no ray of sunlight reaches here. The only light is what animals make themselves through bioluminescence; the water is near 4 °C and the pressure crushing.",
    creatures: [
      {
        id: "anglerfish", nameAr: "سمكة الصياد (أبو الشص)", nameEn: "Anglerfish",
        depthAr: "١٠٠٠ – ٤٠٠٠ متر", depthEn: "1,000 – 4,000 m",
        factAr: "الأنثى عندها «صنارة» على راسها طرفها مضيء ببكتيريا متعايشة، بتجذب الفريسة لحد بُقها. الذكر أصغر منها بكتير وبيلتحم بجسمها مدى الحياة.",
        factEn: "The female carries a “fishing rod” on her head tipped with glowing symbiotic bacteria, luring prey to her mouth. The male is far smaller and fuses to her body for life.",
      },
      {
        id: "gulper", nameAr: "ثعبان البجع (الابتلاع)", nameEn: "Gulper eel",
        depthAr: "٥٠٠ – ٣٠٠٠ متر", depthEn: "500 – 3,000 m",
        factAr: "بُق ثعبان البجع ضخم وبيتمدد زي كيس البجعة عشان يبلع فريسة أكبر منه، لأن الأكل في الأعماق نادر فماينفعش يفوّت وجبة. طرف ذيله مضيء كمان.",
        factEn: "The gulper eel's mouth is huge and stretches like a pelican's pouch to swallow prey bigger than itself — food is so rare in the deep that no meal can be missed. Its tail tip glows too.",
      },
      {
        id: "vampire", nameAr: "حبار مصاص الدماء", nameEn: "Vampire squid",
        depthAr: "٦٠٠ – ١٢٠٠ متر", depthEn: "600 – 1,200 m",
        factAr: "رغم اسمه المرعب، حبار مصاص الدماء مش بيمص دم: بياكل «الثلج البحري» المتساقط. لما يتهدد بيقلب جسمه زي العباية وبيعرض أشواكه، أو بيقذف سحابة مخاط مضيئة.",
        factEn: "Despite its scary name, the vampire squid drinks no blood: it feeds on falling “marine snow”. When threatened it turns itself inside out like a cloak, showing its spines, or ejects a cloud of glowing mucus.",
      },
    ],
  },
  {
    id: "abyssal",
    nameAr: "منطقة الهاوية", nameEn: "Abyssal zone",
    sciAr: "الأبيسوبيلاجية", sciEn: "Abyssopelagic",
    from: 4000, to: 6000, color: "#0a2740",
    descAr: "سهول قاع المحيط الشاسعة في ظلام وبرد قرب التجمد. الحياة هنا بطيئة وطويلة العمر، وبتعتمد على الثلج البحري المتساقط من فوق — أو على الفتحات الحرارية.",
    descEn: "The vast plains of the ocean floor, in darkness and near-freezing cold. Life here is slow and long-lived, depending on marine snow falling from above — or on hydrothermal vents.",
    creatures: [
      {
        id: "dumbo", nameAr: "أخطبوط دامبو", nameEn: "Dumbo octopus",
        depthAr: "٣٠٠٠ – ٥٠٠٠ متر", depthEn: "3,000 – 5,000 m",
        factAr: "أخطبوط دامبو بيسبح بزعانف على راسه شبه ودان الفيل دامبو، وهو أعمق أخطبوط معروف. بيبلع فريسته كاملة من غير ما يمزقها، وبيعيش في أعمق من أي أخطبوط تاني.",
        factEn: "The dumbo octopus swims with ear-like fins on its head, like Dumbo the elephant, and is the deepest-living octopus known. It swallows its prey whole.",
      },
      {
        id: "tripod", nameAr: "سمكة ثلاثية القوائم", nameEn: "Tripod fish",
        depthAr: "٩٠٠ – ٤٧٠٠ متر", depthEn: "900 – 4,700 m",
        factAr: "السمكة دي بتقف على قاع المحيط على تلات زعانف طويلة زي الحامل ثلاثي القوائم، ووشها ضد التيار مستنية الأكل يعدي. زعانفها الصدرية حساسة وبتحس بالحركة حواليها.",
        factEn: "This fish stands on the ocean floor on three long fin rays like a tripod, facing the current and waiting for food to drift by. Its pectoral fins are sensitive feelers.",
      },
      {
        id: "seapig", nameAr: "خنزير البحر", nameEn: "Sea pig",
        depthAr: "١٠٠٠ – ٦٠٠٠ متر", depthEn: "1,000 – 6,000 m",
        factAr: "خنزير البحر نوع من خيار البحر بيمشي على قاع المحيط برجول أنبوبية وبياكل الرواسب الغنية بالمواد العضوية. أحيانًا بيكون أكتر كائن على القاع عددًا، وسرطانات صغيرة بتركب على ضهره.",
        factEn: "The sea pig is a sea cucumber that walks the ocean floor on tube feet, eating organic-rich sediment. It can be the most numerous animal on the floor, and baby crabs ride on its back.",
      },
    ],
  },
  {
    id: "trench",
    nameAr: "منطقة الخنادق", nameEn: "Trench zone",
    sciAr: "الهادال", sciEn: "Hadalpelagic",
    from: 6000, to: MAX_DEPTH, color: "#050f1d",
    descAr: "أعمق أماكن الكوكب: خنادق المحيطات، وأعمقها خندق ماريانا وقاعه «تشالنجر ديب» عند حوالي ١٠٩٣٥ متر — لو حطيت جبل إفرست فيه، قمته هتفضل تحت المية بأكتر من كيلومترين.",
    descEn: "The deepest places on the planet: the ocean trenches, deepest of all the Mariana Trench, whose floor, Challenger Deep, lies at about 10,935 m — Mount Everest placed there would still be under more than 2 km of water.",
    creatures: [
      {
        id: "snailfish", nameAr: "سمكة الحلزون", nameEn: "Snailfish",
        depthAr: "حتى ٨٣٣٦ مترًا (أعمق سمكة مصوّرة)", depthEn: "To 8,336 m (deepest fish filmed)",
        factAr: "سمكة الحلزون هي أعمق سمكة اتصورت حية، على عمق ٨٣٣٦ متر في خندق إيزو-أوجاساوارا. جسمها هلامي شفاف وعضمها خفيف، ومادة في خلاياها بتحمي بروتيناتها من سحق الضغط.",
        factEn: "The snailfish is the deepest fish ever filmed alive, at 8,336 m in the Izu-Ogasawara Trench. Its body is gelatinous and translucent with light bones, and a chemical in its cells protects its proteins from the crushing pressure.",
      },
      {
        id: "amphipod", nameAr: "الأمفيبود العملاق", nameEn: "Giant amphipod",
        depthAr: "حتى قاع تشالنجر ديب", depthEn: "Right down to Challenger Deep",
        factAr: "قشريات الأمفيبود عايشة حتى في أعمق نقطة في المحيط، وبتتجمع على أي جيفة تسقط للقاع. في الأعماق بتوصل لأحجام عملاقة مقارنة بأقاربها على الشواطئ — عملقة الأعماق ظاهرة معروفة.",
        factEn: "Amphipod crustaceans live even at the ocean's deepest point, gathering on any carcass that falls to the floor. In the deep they grow giant compared with their shore relatives — deep-sea gigantism.",
      },
      {
        id: "seacucumber", nameAr: "خيار البحر العميق", nameEn: "Deep sea cucumber",
        depthAr: "٦٠٠٠ متر وأعمق", depthEn: "6,000 m and deeper",
        factAr: "خيار البحر من أنجح كائنات القاع العميق: بيزحف على الرواسب وبيبتلعها وبيهضم ما فيها من غذاء. في بعض مناطق القاع بيشكل هو وأقاربه أغلب وزن الحياة كلها.",
        factEn: "Sea cucumbers are among the deep floor's most successful animals: they crawl over the sediment, swallowing it and digesting the food within. In places they and their kin make up most of the living weight on the floor.",
      },
    ],
  },
];

const ALL_CREATURES = ZONES.flatMap((z) => z.creatures.map((c) => ({ creature: c, zone: z })));

function zoneAt(depth: number): Zone {
  return ZONES.find((z) => depth >= z.from && depth < z.to) ?? (ZONES[ZONES.length - 1] as Zone);
}

// Pressure in atmospheres: 1 atm at the surface plus ~1 atm per 10 m.
const pressureAtm = (depth: number) => 1 + depth / 10;
// Rough temperature profile: warm surface, thermocline, ~2 °C deep.
function tempAt(depth: number): number {
  if (depth <= 200) return 25 - (depth / 200) * 7;
  if (depth <= 1000) return 18 - ((depth - 200) / 800) * 14;
  return Math.max(1.5, 4 - (depth - 1000) / 5000);
}
// Sunlight remaining: fades fast, effectively zero below 1,000 m.
const lightAt = (depth: number) => (depth >= 1000 ? 0 : Math.max(0, 100 * Math.exp(-depth / 120)));

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface OceanStore {
  zonesVisited: string[];
  discovered: string[];
  maxDepth: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-oceandepths-v1";
const EMPTY_STORE: OceanStore = { zonesVisited: [], discovered: [], maxDepth: 0, cardsRead: [], quizBest: 0 };

function loadStore(): OceanStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<OceanStore>;
    const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return {
      zonesVisited: strArr(parsed.zonesVisited),
      discovered: strArr(parsed.discovered),
      maxDepth: typeof parsed.maxDepth === "number" ? parsed.maxDepth : 0,
      cardsRead: Array.isArray(parsed.cardsRead) ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: OceanStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: OceanStore) => boolean; progress: (s: OceanStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "zones5", ar: "زُر مناطق المحيط الخمس كلها", en: "Visit all five ocean zones",
    done: (s) => s.zonesVisited.length >= 5, progress: (s) => `${Math.min(s.zonesVisited.length, 5)}/5`,
  },
  {
    id: "creatures8", ar: "سجّل ٨ مخلوقات من الأعماق", en: "Log 8 deep-sea creatures",
    done: (s) => s.discovered.length >= 8, progress: (s) => `${Math.min(s.discovered.length, 8)}/8`,
  },
  {
    id: "trenchCreature", ar: "سجّل مخلوقًا من منطقة الخنادق", en: "Log a creature from the trench zone",
    done: (s) => s.discovered.some((id) => (ZONES[4] as Zone).creatures.some((c) => c.id === id)),
    progress: (s) => (s.discovered.some((id) => (ZONES[4] as Zone).creatures.some((c) => c.id === id)) ? "1/1" : "0/1"),
  },
  {
    id: "deep10000", ar: "انزل لأعمق من ١٠٠٠٠ متر", en: "Dive deeper than 10,000 m",
    done: (s) => s.maxDepth > 10000, progress: (s) => `${Math.min(s.maxDepth, MAX_DEPTH)}/${MAX_DEPTH}`,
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
// Station 1 — the dive: water column, depth control, readouts,
// and the creatures of the zone you are in.
// ------------------------------------------------------------------
function DiveStation({ lang, discovered, onDive, onDiscover }: {
  lang: Lang;
  discovered: string[];
  onDive: (depth: number) => void;
  onDiscover: (creatureId: string) => void;
}) {
  const [depth, setDepth] = useState(0);
  const zone = zoneAt(depth);
  const pressure = pressureAtm(depth);
  const light = lightAt(depth);
  // Log scale so the thin sunlit band stays visible beside the trench.
  const frac = Math.log10(1 + depth) / Math.log10(1 + MAX_DEPTH);

  const go = (d: number) => {
    const clamped = Math.max(0, Math.min(MAX_DEPTH, Math.round(d)));
    setDepth(clamped);
    onDive(clamped);
  };

  return (
    <>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Anchor className="h-5 w-5 text-accent" />
          {L(lang, "الغوص — انزل بمركبة الأعماق", "The dive — take the submersible down")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "حرّك منزلق العمق أو اضغط أي منطقة عشان تنزلها على طول. راقب الضغط وهو بيزيد حوالي ضغط جوي كامل كل ١٠ متر، والنور وهو بيختفي، والحرارة وهي بتنزل:",
            "Move the depth slider or tap a zone to jump straight to it. Watch the pressure climb by about one whole atmosphere every 10 m, the light vanish, and the temperature fall:")}
        </p>

        <div className="mt-3 flex gap-3">
          {/* Water column */}
          <div className="relative w-24 shrink-0 overflow-hidden rounded-2xl border border-line" style={{ minHeight: 320 }} aria-hidden="true">
            {ZONES.map((z) => {
              const top = (Math.log10(1 + z.from) / Math.log10(1 + MAX_DEPTH)) * 100;
              const bottom = (Math.log10(1 + z.to) / Math.log10(1 + MAX_DEPTH)) * 100;
              return (
                <div key={z.id} className="absolute inset-x-0" style={{ top: `${top}%`, height: `${bottom - top}%`, background: z.color }} />
              );
            })}
            <div className="absolute inset-x-0 flex justify-center transition-all duration-500" style={{ top: `calc(${frac * 100}% - 14px)` }}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow" style={{ background: "var(--gold)" }}>
                <Anchor className="h-4 w-4 text-white" />
              </span>
            </div>
          </div>

          {/* Zone jumps + readouts */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1.5">
              {ZONES.map((z) => {
                const selected = z.id === zone.id;
                return (
                  <button key={z.id} type="button" aria-pressed={selected}
                    onClick={() => go(z.id === "trench" ? MAX_DEPTH : z.from + Math.min(50, (z.to - z.from) / 4))}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-start text-white"
                    style={{ background: z.color, boxShadow: selected ? "inset 0 0 0 3px var(--gold)" : undefined }}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-sm font-black">{L(lang, z.nameAr, z.nameEn)}</span>
                      <span className="block text-[11px] font-bold opacity-85">
                        {fmtNum(lang, z.from)} – {fmtNum(lang, z.to)} {L(lang, "متر", "m")} · {L(lang, z.sciAr, z.sciEn)}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full px-2 py-0.5 font-display text-xs font-black" style={{ background: "rgba(0,0,0,0.25)" }}>
                      {fmtNum(lang, z.creatures.filter((c) => discovered.includes(c.id)).length)}/{fmtNum(lang, z.creatures.length)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl border border-line bg-bg px-2 py-2">
                <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim"><Gauge className="h-3.5 w-3.5" />{L(lang, "العمق", "Depth")}</p>
                <p className="font-display text-base font-black text-ink">{fmtNum(lang, depth)} {L(lang, "م", "m")}</p>
              </div>
              <div className="rounded-2xl border border-line bg-bg px-2 py-2">
                <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim"><Gauge className="h-3.5 w-3.5" />{L(lang, "الضغط", "Pressure")}</p>
                <p className="font-display text-base font-black text-ink">{fmtNum(lang, Math.round(pressure))} {L(lang, "ضغط جوي", "atm")}</p>
              </div>
              <div className="rounded-2xl border border-line bg-bg px-2 py-2">
                <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim"><Sun className="h-3.5 w-3.5" />{L(lang, "ضوء الشمس", "Sunlight")}</p>
                <p className="font-display text-base font-black text-ink">{light < 0.5 && depth > 0 ? L(lang, "لا شيء", "none") : `${fmtNum(lang, Math.round(light))}٪`}</p>
              </div>
              <div className="rounded-2xl border border-line bg-bg px-2 py-2">
                <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim"><Thermometer className="h-3.5 w-3.5" />{L(lang, "الحرارة", "Temperature")}</p>
                <p className="font-display text-base font-black text-ink">{fmtNum(lang, Math.round(tempAt(depth) * 10) / 10)}°</p>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang, `الضغط هنا يعني حوالي ${fmtNum(lang, Math.round(pressure * 1.033))} كجم على كل سنتيمتر مربع من جسم المركبة.`,
                `The pressure here means about ${fmtNum(lang, Math.round(pressure * 1.033))} kg pressing on every square centimetre of the submersible.`)}
            </p>
          </div>
        </div>

        <label className="mt-3 block">
          <span className="text-sm font-bold text-ink">{L(lang, "عمق الغوص (متر)", "Dive depth (metres)")}</span>
          <input type="range" min={0} max={MAX_DEPTH} step={10} value={depth}
            aria-label={L(lang, "عمق الغوص بالمتر", "Dive depth in metres")}
            onChange={(e) => go(Number(e.target.value))}
            className="mt-1 w-full" />
        </label>
        <div className="flex justify-between text-[11px] font-bold text-dim">
          <span>{L(lang, "السطح", "Surface")}</span>
          <span>{L(lang, "تشالنجر ديب", "Challenger Deep")} {fmtNum(lang, MAX_DEPTH)} {L(lang, "م", "m")}</span>
        </div>

        <div className="pop-in mt-3 rounded-2xl p-3 text-white" key={zone.id} style={{ background: zone.color }}>
          <p className="font-display text-sm font-black">
            {L(lang, zone.nameAr, zone.nameEn)} · {L(lang, zone.sciAr, zone.sciEn)} · {fmtNum(lang, zone.from)} – {fmtNum(lang, zone.to)} {L(lang, "متر", "m")}
          </p>
          <p className="mt-1 text-sm leading-relaxed opacity-95">{L(lang, zone.descAr, zone.descEn)}</p>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Binoculars className="h-5 w-5 text-accent" />
          {L(lang, `مخلوقات ${zone.nameAr}`, `Creatures of the ${zone.nameEn.toLowerCase()}`)}
          <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, discovered.length)}/{fmtNum(lang, ALL_CREATURES.length)}</span>
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "دي المخلوقات اللي عايشة في المنطقة اللي إنت فيها دلوقتي. اضغط أي مخلوق عشان تسجّله في مجموعتك وتقرأ حقيقته:",
            "These are the creatures living in the zone you are in right now. Tap one to log it in your collection and read its fact:")}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {zone.creatures.map((c) => {
            const logged = discovered.includes(c.id);
            return (
              <div key={c.id} className="rounded-2xl border border-line">
                <button type="button" onClick={() => onDiscover(c.id)} aria-pressed={logged}
                  className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2 text-start">
                  <Fish className="h-5 w-5 shrink-0" style={{ color: logged ? "var(--good)" : "var(--dim)" }} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-sm font-black text-ink">{L(lang, c.nameAr, c.nameEn)}</span>
                    <span className="block text-xs font-bold text-dim">{L(lang, c.depthAr, c.depthEn)}</span>
                  </span>
                  {logged
                    ? <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black" style={{ background: "var(--good-soft)", color: "var(--good)" }}><Check className="h-3.5 w-3.5" />{L(lang, "مسجّل", "Logged")}</span>
                    : <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-black" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>{L(lang, "سجّله", "Log it")}</span>}
                </button>
                {logged && <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">{L(lang, c.factAr, c.factEn)}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

// ------------------------------------------------------------------
// Station 2 — the pressure bench: Boyle's law on a balloon.
// ------------------------------------------------------------------
function PressureBench({ lang }: { lang: Lang }) {
  const [depth, setDepth] = useState(0);
  const pressure = pressureAtm(depth);
  const volume = 10 / pressure; // Boyle: V = V0 / P (10 L at the surface)
  const size = 26 + 74 * Math.cbrt(volume / 10); // px, by radius ∝ ∛V
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Gauge className="h-5 w-5 text-accent" />
        {L(lang, "منضدة الضغط — بالونة في الأعماق", "Pressure bench — a balloon in the deep")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "بالونة حجمها ١٠ لتر على السطح. انزل بيها وشوف قانون بويل بيشتغل: كل ما الضغط يزيد، حجم الهوا جواها يقل بنفس النسبة (الحجم = ١٠ ÷ الضغط). عند ٩٠ متر الضغط ١٠ أضعاف، فالبالونة بتبقى لتر واحد بس!",
          "A balloon of 10 litres at the surface. Take it down and watch Boyle's law work: as pressure rises, the air's volume shrinks in the same ratio (volume = 10 ÷ pressure). At 90 m the pressure is tenfold, so the balloon holds just one litre!")}
      </p>
      <div className="mt-3 flex items-center gap-4">
        <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl" style={{ background: zoneAt(depth).color }}>
          <div className="rounded-full transition-all duration-300" style={{ width: size, height: size, background: "var(--gold)", opacity: 0.92 }} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-black text-ink">
            {L(lang, `العمق ${fmtNum(lang, depth)} متر · الضغط ${fmtNum(lang, Math.round(pressure * 10) / 10)} ضغط جوي`,
              `Depth ${depth} m · pressure ${Math.round(pressure * 10) / 10} atm`)}
          </p>
          <p className="mt-1 font-display text-lg font-black" style={{ color: "var(--accent)" }}>
            {L(lang, `حجم البالونة: ${fmtNum(lang, Math.round(volume * 100) / 100)} لتر`, `Balloon volume: ${Math.round(volume * 100) / 100} L`)}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-dim">
            {L(lang, "عشان كده الغواصين بيطلعوا ببطء: الهوا في رئتهم بيتمدد وهم طالعين، والطلوع السريع خطر.",
              "That is why divers ascend slowly: the air in their lungs expands as they rise, and a fast ascent is dangerous.")}
          </p>
        </div>
      </div>
      <label className="mt-3 block">
        <span className="text-sm font-bold text-ink">{L(lang, "عمق البالونة (متر)", "Balloon depth (metres)")}</span>
        <input type="range" min={0} max={1000} step={10} value={depth}
          aria-label={L(lang, "عمق البالونة بالمتر", "Balloon depth in metres")}
          onChange={(e) => setDepth(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <div className="flex justify-between text-[11px] font-bold text-dim">
        <span>{L(lang, "السطح", "Surface")}</span>
        <span>{fmtNum(lang, 1000)} {L(lang, "متر", "m")}</span>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "ليه الشمس بتختفي تحت المية؟", en: "Why does the sun disappear underwater?",
    bodyAr: "المية بتمتص ضوء الشمس لون ورا لون: الأحمر بيختفي الأول على عمق حوالي ١٠ متر، وبعده البرتقالي والأصفر، والأزرق هو اللي بيكمل أعمق — عشان كده منطقة الشفق زرقا. تحت ١٠٠٠ متر مفيش أي ضوء شمس خالص، والبناء الضوئي مستحيل، فكل الحياة تحت معتمدة على أكل جاي من فوق أو من كيمياء الأرض نفسها.",
    bodyEn: "Water absorbs sunlight colour by colour: red vanishes first, within about 10 m, then orange and yellow, while blue travels deepest — which is why the twilight zone is blue. Below 1,000 m there is no sunlight at all and photosynthesis is impossible, so all life below depends on food from above or on Earth's own chemistry.",
  },
  {
    ar: "الضغط: طن على كل كف", en: "Pressure: a tonne on every palm",
    bodyAr: "كل ١٠ متر نزول بيضيف ضغط جوي كامل فوقك. على عمق ١٠٠٠ متر الضغط حوالي ١٠١ ضغط جوي — يعني أكتر من ١٠٠ كجم على كل سنتيمتر مربع، كأن فيل واقف على صباعك. كائنات الأعماق مش بتتسحق لأن أجسامها مليانة مية وضغطها الداخلي مساوي لضغط المية حواليها، ومفيش عندها جيوب هوا تنضغط. الغواصات والمركبات محتاجة جدران تيتانيوم كروية عشان تستحمل.",
    bodyEn: "Every 10 m down adds a whole atmosphere of pressure. At 1,000 m the pressure is about 101 atm — over 100 kg on every square centimetre, like an elephant standing on your thumb. Deep animals are not crushed because their bodies are mostly water, with internal pressure equal to the water around them and no air pockets to compress. Submersibles need spherical titanium hulls to withstand it.",
  },
  {
    ar: "الإضاءة الحيوية: نور من غير شمس", en: "Bioluminescence: light without sun",
    bodyAr: "أغلب كائنات الأعماق بتصنع نورها بنفسها بتفاعل كيميائي (مادة اسمها لوسيفيرين مع الأكسجين). النور بيستخدم في صيد الفريسة زي صنارة سمكة الصياد، وفي التمويه زي بطن سمكة الفانوس، وفي تخويف المفترسات بومضات مفاجئة، وفي التواصل. العلماء بيقدروا إن حوالي تلات أرباع كائنات الأعماق مضيئة.",
    bodyEn: "Most deep-sea animals make their own light through a chemical reaction (a substance called luciferin with oxygen). The light is used to lure prey, like the anglerfish's rod; for camouflage, like the lanternfish's belly; to startle predators with sudden flashes; and to communicate. Scientists estimate about three quarters of deep-sea animals glow.",
  },
  {
    ar: "الثلج البحري: مطر الأكل", en: "Marine snow: a rain of food",
    bodyAr: "بقايا العوالق الميتة وفضلات الكائنات وقشورها بتتساقط ببطء من السطح للقاع زي ندف الثلج، وده اسمه الثلج البحري. الرحلة لقاع عميق ممكن تاخد أسابيع، وأغلبها بيتاكل في الطريق، فاللي بيوصل للقاع قليل — عشان كده حياة الأعماق بطيئة وبتعيش طويل وبتوفر طاقتها. الثلج ده كمان بينقل الكربون من الهوا لأعماق المحيط وبيخزنه بعيد عن الجو.",
    bodyEn: "The remains of dead plankton, waste and shells drift slowly from the surface to the floor like snowflakes — marine snow. The trip to a deep floor can take weeks, and most is eaten on the way, so little arrives — which is why deep life is slow, long-lived and energy-thrifty. This snow also carries carbon from the air into the deep ocean, storing it away from the atmosphere.",
  },
  {
    ar: "الفتحات الحرارية: حياة من غير شمس خالص", en: "Hydrothermal vents: life with no sun at all",
    bodyAr: "على قيعان المحيطات، مية سخنة غنية بالمعادن بتندفع من شقوق في قشرة الأرض وبتعمل «مداخن سوداء». حوالينها عايشة ديدان أنبوبية عملاقة وسرطانات وجمبري أبيض، وكلها معتمدة على بكتيريا بتصنع الغذاء من كيمياء المية السخنة (البناء الكيميائي) مش من ضوء الشمس. اكتشافها سنة ١٩٧٧ غيّر فكرتنا عن حدود الحياة — وفتح باب احتمال حياة على أقمار جليدية زي أوروبا وإنسيلادوس.",
    bodyEn: "On the ocean floor, hot mineral-rich water jets from cracks in Earth's crust, building “black smokers”. Around them live giant tube worms, crabs and white shrimp, all depending on bacteria that make food from the hot water's chemistry (chemosynthesis), not sunlight. Their discovery in 1977 changed our idea of life's limits — and opened the possibility of life on icy moons like Europa and Enceladus.",
  },
  {
    ar: "خندق ماريانا وتشالنجر ديب", en: "The Mariana Trench and Challenger Deep",
    bodyAr: "خندق ماريانا في غرب المحيط الهادئ هو أعمق مكان في محيطات الأرض، وقاعه تشالنجر ديب عند حوالي ١٠٩٣٥ متر. أول ناس وصلوا للقاع كانوا جاك بيكار ودون والش سنة ١٩٦٠ في الغواصة تريستي، وبعدهم جيمس كاميرون لوحده سنة ٢٠١٢. وحتى هناك لقوا حياة: أمفيبود وخيار بحر — وحتى أكياس بلاستيك، تذكير إن تلوثنا وصل لأعمق نقطة في الكوكب.",
    bodyEn: "The Mariana Trench in the western Pacific is the deepest place in Earth's oceans; its floor, Challenger Deep, lies at about 10,935 m. The first people to reach it were Jacques Piccard and Don Walsh in 1960 in the bathyscaphe Trieste; James Cameron followed solo in 2012. Even there they found life — amphipods and sea cucumbers — and even plastic bags, a reminder that our pollution has reached the planet's deepest point.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/{fmtNum(lang, 6)}</span>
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
// Station 4 — the final quiz (8 questions from the dive's own data).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };

  // 1) A random creature's zone.
  {
    const pick = ALL_CREATURES[Math.floor(Math.random() * ALL_CREATURES.length)] as (typeof ALL_CREATURES)[number];
    const wrongs = shuffle(ZONES.filter((z) => z.id !== pick.zone.id)).map((z) => ({ ar: z.nameAr, en: z.nameEn }));
    const { options, answer } = withAnswer({ ar: pick.zone.nameAr, en: pick.zone.nameEn }, wrongs);
    qs.push({
      textAr: `${pick.creature.nameAr} عايش في أي منطقة من مناطق المحيط؟`,
      textEn: `In which ocean zone does the ${pick.creature.nameEn.toLowerCase()} live?`,
      options, answer,
    });
  }
  // 2) Pressure at 100 m.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ١١ ضغط جوي", en: "About 11 atmospheres" },
      [
        { ar: "حوالي ضغطين جويين", en: "About 2 atmospheres" },
        { ar: "حوالي ١٠٠ ضغط جوي", en: "About 100 atmospheres" },
        { ar: "نفس ضغط السطح", en: "The same as at the surface" },
      ],
    );
    qs.push({
      textAr: "الضغط على عمق ١٠٠ متر تحت المية حوالي كام؟",
      textEn: "About how much pressure is there 100 m underwater?",
      options, answer,
    });
  }
  // 3) Deepest place.
  {
    const { options, answer } = withAnswer(
      { ar: "تشالنجر ديب في خندق ماريانا — حوالي ١٠٩٣٥ متر", en: "Challenger Deep in the Mariana Trench — about 10,935 m" },
      [
        { ar: "قاع البحر المتوسط — حوالي ٥٠٠٠ متر", en: "The Mediterranean floor — about 5,000 m" },
        { ar: "خندق ماريانا — حوالي ١٠٠٠ متر", en: "The Mariana Trench — about 1,000 m" },
        { ar: "أعمق نقطة في النيل — حوالي ١٠٠ متر", en: "The Nile's deepest point — about 100 m" },
      ],
    );
    qs.push({
      textAr: "أعمق مكان في محيطات الأرض هو؟",
      textEn: "What is the deepest place in Earth's oceans?",
      options, answer,
    });
  }
  // 4) Sunlight zone depth.
  {
    const { options, answer } = withAnswer(
      { ar: "حتى ٢٠٠ متر", en: "Down to 200 m" },
      [
        { ar: "حتى ٢٠ مترًا", en: "Down to 20 m" },
        { ar: "حتى ٢٠٠٠ متر", en: "Down to 2,000 m" },
        { ar: "حتى قاع المحيط", en: "All the way to the floor" },
      ],
    );
    qs.push({
      textAr: "منطقة ضوء الشمس في المحيط بتمتد لعمق كام تقريبًا؟",
      textEn: "About how deep does the ocean's sunlight zone extend?",
      options, answer,
    });
  }
  // 5) Bioluminescence.
  {
    const { options, answer } = withAnswer(
      { ar: "كائنات بتصنع نورها بتفاعل كيميائي في جسمها", en: "Animals making their own light by a chemical reaction" },
      [
        { ar: "انعكاس ضوء القمر على المية", en: "Moonlight reflecting on the water" },
        { ar: "كهرباء من صواعق البحر", en: "Electricity from sea lightning" },
        { ar: "ضوء شمس مخزّن في الصخور", en: "Sunlight stored in the rocks" },
      ],
    );
    qs.push({
      textAr: "الإضاءة الحيوية في أعماق المحيط معناها إيه؟",
      textEn: "What is bioluminescence in the deep ocean?",
      options, answer,
    });
  }
  // 6) Marine snow.
  {
    const { options, answer } = withAnswer(
      { ar: "بقايا كائنات ميتة بتتساقط من السطح للقاع وبتغذي حياة الأعماق", en: "Dead remains sinking from the surface to the floor, feeding deep life" },
      [
        { ar: "ثلج حقيقي بيتكون تحت المية", en: "Real snow forming underwater" },
        { ar: "ملح بيترسب على قاع المحيط", en: "Salt settling on the ocean floor" },
        { ar: "رغوة أمواج الشاطئ", en: "Foam from shore waves" },
      ],
    );
    qs.push({
      textAr: "إيه هو «الثلج البحري»؟",
      textEn: "What is “marine snow”?",
      options, answer,
    });
  }
  // 7) Vents / chemosynthesis.
  {
    const { options, answer } = withAnswer(
      { ar: "بكتيريا بتصنع الغذاء من كيمياء المية السخنة (بناء كيميائي)", en: "Bacteria making food from the hot water's chemistry (chemosynthesis)" },
      [
        { ar: "ضوء شمس بيعدي من شقوق الأرض", en: "Sunlight passing through cracks in the Earth" },
        { ar: "نباتات بتنمو على المداخن السوداء", en: "Plants growing on the black smokers" },
        { ar: "أكل بتجيبه التيارات من الشواطئ كل يوم", en: "Food brought daily by currents from the shores" },
      ],
    );
    qs.push({
      textAr: "حياة الفتحات الحرارية في قاع المحيط معتمدة على إيه بدل الشمس؟",
      textEn: "Life at deep hydrothermal vents depends on what instead of the sun?",
      options, answer,
    });
  }
  // 8) Boyle's law balloon.
  {
    const { options, answer } = withAnswer(
      { ar: "لتر واحد", en: "One litre" },
      [
        { ar: "٥ لتر", en: "Five litres" },
        { ar: "١٠ لتر زي ما هي", en: "Still 10 litres" },
        { ar: "١٠٠ لتر", en: "100 litres" },
      ],
    );
    qs.push({
      textAr: "بالونة حجمها ١٠ لتر على السطح نزلت لعمق ٩٠ متر (الضغط ١٠ أضعاف). حجمها يبقى كام؟",
      textEn: "A 10-litre balloon at the surface is taken to 90 m (ten times the pressure). What is its volume?",
      options, answer,
    });
  }
  return qs;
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "oceandepths", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن مناطق المحيط والضغط ومخلوقات الأعماق وخندق ماريانا — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the ocean zones, pressure, deep-sea creatures and the Mariana Trench — every correct answer earns 2 real account points.")}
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
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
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
export function OceanDepthsScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<OceanStore>(() => loadStore());

  const update = (fn: (s: OceanStore) => OceanStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Waves className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة أعماق المحيط", "Ocean Depths Journey")}</span>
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
            {L(lang, "انزل بمركبة الأعماق من سطح المحيط المشمس لحد قاع خندق ماريانا عند ١٠٩٣٥ متر: خمس مناطق، والضغط بيزيد ضغط جوي كامل كل ١٠ متر، والنور بيختفي، و١٥ مخلوق حقيقي مستنيك في طريقه — من الدلفين لسمكة الصياد المضيئة لأعمق سمكة في العالم. ٦ تحديات ووراهم شارة «مستكشف الأعماق».",
              "Take the submersible from the sunlit surface to the floor of the Mariana Trench at 10,935 m: five zones, pressure climbing a whole atmosphere every 10 m, the light vanishing, and 15 real creatures waiting on the way — from the dolphin to the glowing anglerfish to the deepest fish in the world. Six challenges guard the “Deep-Sea Explorer” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.maxDepth > 0 && (
            <p className="mt-2 text-xs font-bold text-dim">
              {L(lang, `أعمق غوصة وصلتها: ${fmtNum(lang, store.maxDepth)} متر`, `Your deepest dive so far: ${fmtNum(lang, store.maxDepth)} m`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «مستكشف الأعماق» — خلّصت التحديات الستة كلها!", "The “Deep-Sea Explorer” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <DiveStation lang={lang} discovered={store.discovered}
          onDive={(depth) => update((s) => {
            const zid = zoneAt(depth).id;
            return {
              ...s,
              maxDepth: Math.max(s.maxDepth, depth),
              zonesVisited: s.zonesVisited.includes(zid) ? s.zonesVisited : [...s.zonesVisited, zid],
            };
          })}
          onDiscover={(id) => update((s) => (s.discovered.includes(id) ? s : { ...s, discovered: [...s.discovered, id] }))} />
        <PressureBench lang={lang} />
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
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "أغلب خريطة قاع المحيط لسه مجهولة بدقة — الأعماق آخر حدود كوكبنا.", "Most of the ocean floor is still unmapped in detail — the deep is our planet's last frontier.")}
          </p>
        </section>
      </div>
    </main>
  );
}
