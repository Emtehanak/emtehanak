// محاكاة دورة الصخور — the rock cycle simulation.
// (Feature #14 of the newly chosen features, 2026-12-07 — the last
// of the fourteen.)
//
// Three stations on the real rock cycle. (1) The transformation
// machine: start as a named rock (granite, basalt, sandstone,
// limestone, shale, marble, slate) and drive it around the cycle
// yourself — weathering & erosion break any rock into sediments,
// compaction & cementation lithify sediments into sedimentary
// rock, heat & pressure (without melting) turn igneous or
// sedimentary rock metamorphic along the real pairs (limestone →
// marble, sandstone → quartzite, shale → slate → schist →
// gneiss, granite → gneiss), extreme heat melts rock into magma,
// and cooling makes igneous rock again — slowly underground into
// coarse-grained granite, fast at the surface into fine-grained
// basalt. A cross-section scene (volcano, mountains, sea, strata,
// magma chamber) shows where your rock sits, a trail records the
// journey and a geological clock adds up the millions of years.
// (2) The heat & pressure lab: temperature (25–1,200 °C) and
// burial depth (0–40 km, lithostatic pressure ≈ 27 MPa per km)
// sliders walk through the real zones — surface weathering, deep
// burial, low-grade slate, medium-grade schist, high-grade
// gneiss, and partial melting. (3) Nine rock specimens drawn with
// their real textures (granite, basalt, pumice, sandstone,
// limestone, shale, marble, slate, gneiss) to explore, plus a
// classify-the-specimen game.
//
// Six learn cards (the three families, igneous crystal size,
// sedimentary layers & fossils, metamorphic pairs, weathering →
// lithification, a cycle with no start — and Egypt's rocks), six
// challenges and an 8-question final quiz. The quiz pays real
// account points server-side through recordChallengeResult (kind
// "rockcycle", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the «خبير
// الصخور» (Rock Expert) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Droplets, Flag,
  Flame, Gauge, GraduationCap, Layers, Lightbulb, Moon, Mountain,
  RotateCcw, Sparkles, Sun, Thermometer, Trophy, Waves, Wind, X,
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
// The rocks and the cycle's real transformations.
// ------------------------------------------------------------------
type Family = "igneous" | "sedimentary" | "metamorphic" | "sediments" | "magma";

interface RockDef {
  id: string;
  family: Family;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  color: string;
}

const ROCKS: Record<string, RockDef> = {
  granite: {
    id: "granite", family: "igneous", ar: "جرانيت", en: "Granite", color: "#b08968",
    descAr: "صخر ناري جوفي: صهارة بردت ببطء تحت الأرض فبلوراته كبيرة وباينة بالعين (كوارتز وفلسبار وميكا). جرانيت أسوان اتبنت بيه المسلات والمعابد.",
    descEn: "Intrusive igneous rock: magma cooled slowly underground, so its crystals grew large and visible (quartz, feldspar, mica). Aswan granite built the obelisks and temples.",
  },
  basalt: {
    id: "basalt", family: "igneous", ar: "بازلت", en: "Basalt", color: "#3d405b",
    descAr: "صخر ناري سطحي: لافا بردت بسرعة على السطح فبلوراته صغيرة جدًا ولونه غامق. أغلب قاع المحيطات بازلت.",
    descEn: "Extrusive igneous rock: lava cooled fast at the surface, so its crystals are tiny and it is dark. Most of the ocean floor is basalt.",
  },
  sandstone: {
    id: "sandstone", family: "sedimentary", ar: "حجر رملي", en: "Sandstone", color: "#e0aa6e",
    descAr: "صخر رسوبي من حبيبات رمل اتضغطت واتلحمت مع بعض. معابد الأقصر والكرنك وأبو سمبل من الحجر الرملي.",
    descEn: "Sedimentary rock of sand grains compacted and cemented together. The temples of Luxor, Karnak and Abu Simbel are sandstone.",
  },
  limestone: {
    id: "limestone", family: "sedimentary", ar: "حجر جيري", en: "Limestone", color: "#e8e3d3",
    descAr: "صخر رسوبي من بقايا كائنات بحرية (أصداف وشعاب) غنية بكربونات الكالسيوم، وغالبًا فيه حفريات. أهرامات الجيزة من الحجر الجيري.",
    descEn: "Sedimentary rock from the remains of sea creatures (shells and reefs) rich in calcium carbonate, often holding fossils. The Giza pyramids are limestone.",
  },
  shale: {
    id: "shale", family: "sedimentary", ar: "طفل صخري (شيل)", en: "Shale", color: "#8a7f72",
    descAr: "صخر رسوبي من طين ناعم اترسب في مية هادية واتضغط لطبقات رقيقة. أكتر صخر رسوبي انتشارًا على الأرض.",
    descEn: "Sedimentary rock from fine mud settled in quiet water and pressed into thin layers. The most common sedimentary rock on Earth.",
  },
  marble: {
    id: "marble", family: "metamorphic", ar: "رخام", en: "Marble", color: "#f2ede4",
    descAr: "صخر متحول من الحجر الجيري تحت حرارة وضغط: بلورات الكالسيت كبرت واتشابكت، فبقى صلب وبيتلمع. تاج محل مبني بالرخام.",
    descEn: "Metamorphic rock from limestone under heat and pressure: its calcite crystals grew and interlocked, making it hard and polishable. The Taj Mahal is marble.",
  },
  quartzite: {
    id: "quartzite", family: "metamorphic", ar: "كوارتزيت", en: "Quartzite", color: "#d9c7a7",
    descAr: "صخر متحول من الحجر الرملي: حبيبات الكوارتز انصهرت حدودها واتلحمت، فبقى من أصلب الصخور.",
    descEn: "Metamorphic rock from sandstone: the quartz grains fused at their edges, making one of the hardest rocks.",
  },
  slate: {
    id: "slate", family: "metamorphic", ar: "أردواز", en: "Slate", color: "#5b6770",
    descAr: "صخر متحول بدرجة بسيطة من الشيل: الحرارة والضغط رتّبوا معادنه في صفائح رقيقة بتتفصل بسهولة — عشان كده بيستخدم في الأسقف.",
    descEn: "Low-grade metamorphic rock from shale: heat and pressure lined its minerals into thin sheets that split easily — hence its use for roofing.",
  },
  schist: {
    id: "schist", family: "metamorphic", ar: "شيست", en: "Schist", color: "#7d6b5d",
    descAr: "صخر متحول بدرجة متوسطة: معادن الميكا كبرت واترتّبت في طبقات لامعة مموّجة باينة بالعين.",
    descEn: "Medium-grade metamorphic rock: its mica minerals grew and lined up in shiny, wavy layers you can see.",
  },
  gneiss: {
    id: "gneiss", family: "metamorphic", ar: "نايس", en: "Gneiss", color: "#9a8c7a",
    descAr: "صخر متحول بدرجة عالية (من الجرانيت أو من الشيست): المعادن انفصلت في شرائط فاتحة وغامقة متناوبة.",
    descEn: "High-grade metamorphic rock (from granite or from schist): its minerals separated into alternating light and dark bands.",
  },
  sediments: {
    id: "sediments", family: "sediments", ar: "رواسب (رمل وطين وحصى)", en: "Sediments (sand, mud, gravel)", color: "#d9b380",
    descAr: "فتات الصخور بعد التجوية والتعرية: المية والهوا والجليد كسّروا الصخر ونقلوه، وبيترسب في الأنهار والبحيرات وقاع البحر.",
    descEn: "Rock fragments after weathering and erosion: water, wind and ice broke the rock and carried it away, to settle in rivers, lakes and the sea floor.",
  },
  magma: {
    id: "magma", family: "magma", ar: "صهارة (ماجما)", en: "Magma", color: "#e4572e",
    descAr: "صخر منصهر تحت الأرض حرارته من ٧٠٠ لـ١٣٠٠ درجة. لو طلع على السطح بيبقى اسمه لافا.",
    descEn: "Molten rock underground, 700–1,300 °C hot. If it reaches the surface it is called lava.",
  },
};

const FAMILY_LABEL: Record<Family, { ar: string; en: string }> = {
  igneous: { ar: "صخر ناري", en: "Igneous rock" },
  sedimentary: { ar: "صخر رسوبي", en: "Sedimentary rock" },
  metamorphic: { ar: "صخر متحول", en: "Metamorphic rock" },
  sediments: { ar: "رواسب", en: "Sediments" },
  magma: { ar: "صهارة", en: "Magma" },
};

/** The real metamorphic pair for each rock under heat & pressure. */
const METAMORPHOSES_TO: Record<string, string> = {
  granite: "gneiss",
  basalt: "schist",
  sandstone: "quartzite",
  limestone: "marble",
  shale: "slate",
  slate: "schist",
  schist: "gneiss",
  marble: "marble",
  quartzite: "quartzite",
  gneiss: "gneiss",
};

interface ProcessDef {
  id: string;
  ar: string;
  en: string;
  noteAr: string;
  noteEn: string;
  /** Typical geological timescale, millions of years. */
  myr: number;
  to: string;
}

function processesFor(rock: RockDef): ProcessDef[] {
  if (rock.family === "sediments") {
    return [{
      id: "lithify", to: "sandstone", myr: 10,
      ar: "ادفنها واضغطها ولحّمها (تصخّر)",
      en: "Bury, compact & cement it (lithification)",
      noteAr: "طبقات جديدة غطّت الرواسب، ووزنها ضغط الحبيبات والمعادن الذايبة لحّمتها — بقى صخر رسوبي: حجر رملي.",
      noteEn: "New layers buried the sediments; their weight compacted the grains and dissolved minerals cemented them — sedimentary rock: sandstone.",
    }];
  }
  if (rock.family === "magma") {
    return [
      {
        id: "cool-slow", to: "granite", myr: 1,
        ar: "برّدها ببطء تحت الأرض",
        en: "Cool it slowly underground",
        noteAr: "التبريد البطيء تحت الأرض ادّى البلورات وقت تكبر — صخر ناري جوفي خشن البلورات: جرانيت.",
        noteEn: "Slow cooling underground gave crystals time to grow — coarse-grained intrusive igneous rock: granite.",
      },
      {
        id: "cool-fast", to: "basalt", myr: 0,
        ar: "طلّعها لافا وبرّدها بسرعة على السطح",
        en: "Erupt it as lava and cool it fast",
        noteAr: "اللافا بردت بسرعة على السطح فالبلورات ملحقتش تكبر — صخر ناري سطحي ناعم البلورات: بازلت.",
        noteEn: "The lava cooled fast at the surface so crystals had no time to grow — fine-grained extrusive igneous rock: basalt.",
      },
    ];
  }
  const metaTo = METAMORPHOSES_TO[rock.id] ?? "gneiss";
  const metaRock = ROCKS[metaTo] as RockDef;
  return [
    {
      id: "weather", to: "sediments", myr: 5,
      ar: "عرّضها للتجوية والتعرية",
      en: "Weather & erode it",
      noteAr: "المطر والهوا وتغيّر الحرارة كسّروا الصخر (تجوية)، والأنهار نقلت الفتات ورسّبته (تعرية وترسيب) — بقى رواسب.",
      noteEn: "Rain, wind and temperature swings broke the rock (weathering); rivers carried the fragments away and dropped them (erosion & deposition) — now sediments.",
    },
    {
      id: "metamorphose", to: metaTo, myr: 20,
      ar: "ادفنها تحت حرارة وضغط (من غير ما تسيح)",
      en: "Bury it under heat & pressure (no melting)",
      noteAr: rock.id === metaTo
        ? `الحرارة والضغط الشديدين كبّروا بلورات ${rock.ar} أكتر وخلّوه أصلب — لسه ${metaRock.ar} بس بدرجة تحوّل أعلى.`
        : `الحرارة والضغط في أعماق الأرض غيّروا معادن ${rock.ar} وترتيبها من غير ما يسيّحوه — بقى صخر متحول: ${metaRock.ar}.`,
      noteEn: rock.id === metaTo
        ? `Extreme heat and pressure grew the ${rock.en.toLowerCase()}'s crystals further and hardened it — still ${metaRock.en.toLowerCase()}, but higher grade.`
        : `Heat and pressure deep in the Earth changed the ${rock.en.toLowerCase()}'s minerals and their arrangement without melting it — metamorphic rock: ${metaRock.en.toLowerCase()}.`,
    },
    {
      id: "melt", to: "magma", myr: 5,
      ar: "سيّحها بحرارة شديدة في العمق",
      en: "Melt it with extreme heat at depth",
      noteAr: "الحرارة عدّت نقطة انصهار الصخر فسال وبقى صهارة (ماجما) تحت الأرض — بداية جديدة للدورة.",
      noteEn: "The heat passed the rock's melting point and it flowed as magma underground — a new start for the cycle.",
    },
  ];
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface RockStore {
  familiesVisited: string[];
  meltedAndCooled: boolean;
  weatheredAndLithified: boolean;
  metamorphosed: boolean;
  classified: string[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-rockcycle-v1";
const EMPTY_STORE: RockStore = {
  familiesVisited: [], meltedAndCooled: false, weatheredAndLithified: false,
  metamorphosed: false, classified: [], cardsRead: [], quizBest: 0,
};

function loadStore(): RockStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<RockStore>;
    const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return {
      familiesVisited: strArr(p.familiesVisited),
      meltedAndCooled: p.meltedAndCooled === true,
      weatheredAndLithified: p.weatheredAndLithified === true,
      metamorphosed: p.metamorphosed === true,
      classified: strArr(p.classified),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: RockStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: RockStore) => boolean; progress: (s: RockStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "loop", ar: "لفّ الدورة كلها: زور العائلات الثلاث (ناري ورسوبي ومتحول)",
    en: "Travel the whole cycle: visit all three families (igneous, sedimentary, metamorphic)",
    done: (s) => s.familiesVisited.length >= 3,
    progress: (s) => `${Math.min(s.familiesVisited.length, 3)}/3`,
  },
  {
    id: "melt-cool", ar: "سيّح صخرة لصهارة وبعدين برّدها لصخر ناري",
    en: "Melt a rock into magma, then cool it into igneous rock",
    done: (s) => s.meltedAndCooled, progress: (s) => `${s.meltedAndCooled ? 1 : 0}/1`,
  },
  {
    id: "weather-lithify", ar: "كسّر صخرة بالتجوية لرواسب وبعدين صخّرها لصخر رسوبي",
    en: "Weather a rock into sediments, then lithify it into sedimentary rock",
    done: (s) => s.weatheredAndLithified, progress: (s) => `${s.weatheredAndLithified ? 1 : 0}/1`,
  },
  {
    id: "metamorphose", ar: "حوّل صخرة لصخر متحول بالحرارة والضغط",
    en: "Turn a rock metamorphic with heat and pressure",
    done: (s) => s.metamorphosed, progress: (s) => `${s.metamorphosed ? 1 : 0}/1`,
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the transformation machine on a cross-section scene.
// ------------------------------------------------------------------
const START_ROCKS = ["granite", "basalt", "sandstone", "limestone", "shale", "marble", "slate"];

/** Where each state sits in the cross-section scene. */
function sceneSpot(rock: RockDef): { x: number; y: number } {
  if (rock.family === "magma") return { x: 96, y: 206 };
  if (rock.family === "sediments") return { x: 306, y: 132 };
  if (rock.family === "sedimentary") return { x: 268, y: 168 };
  if (rock.family === "metamorphic") return { x: 196, y: 196 };
  return rock.id === "basalt" ? { x: 66, y: 104 } : { x: 140, y: 172 };
}

function CycleScene({ lang, rock }: { lang: Lang; rock: RockDef }) {
  const spot = sceneSpot(rock);
  const W = 360;
  const H = 240;
  return (
    <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
        aria-label={L(lang, "قطاع في الأرض: بركان وجبال وبحر وطبقات صخرية وغرفة صهارة، وصخرتك مميزة في مكانها",
          "A cross-section of the Earth: volcano, mountains, sea, rock strata and a magma chamber, with your rock marked where it sits")}>
        <rect x="0" y="0" width={W} height={H} fill="#a8d3ea" />
        {/* sun + clouds */}
        <circle cx="326" cy="30" r="15" fill="#f6c453" />
        <g fill="#ffffff" opacity="0.9">
          <ellipse cx="196" cy="34" rx="26" ry="10" />
          <ellipse cx="212" cy="27" rx="17" ry="9" />
        </g>
        {/* sea */}
        <path d={`M 262 118 L ${W} 118 L ${W} 150 L 262 150 Z`} fill="#3d7ea6" />
        <path d="M 268 126 q 8 -5 16 0 q 8 5 16 0 q 8 -5 16 0 q 8 5 16 0" fill="none" stroke="#bfe0f2" strokeWidth="2" />
        {/* underground strata */}
        <path d={`M 0 150 L ${W} 150 L ${W} ${H} L 0 ${H} Z`} fill="#8a6f52" />
        <path d={`M 0 168 L ${W} 160 L ${W} 182 L 0 190 Z`} fill="#a5825f" />
        <path d={`M 0 196 L ${W} 188 L ${W} ${H} L 0 ${H} Z`} fill="#6f5840" />
        {/* sedimentary layers under the sea */}
        <g stroke="#c9a876" strokeWidth="3">
          <line x1="238" y1="158" x2="352" y2="154" />
          <line x1="238" y1="168" x2="352" y2="164" />
          <line x1="238" y1="178" x2="352" y2="174" />
        </g>
        {/* volcano */}
        <path d="M 8 150 L 62 66 L 116 150 Z" fill="#5d4a38" />
        <path d="M 48 88 L 62 66 L 76 88 L 68 82 L 62 90 L 55 82 Z" fill="#e4572e" />
        <path d="M 62 84 q -4 26 -12 44" fill="none" stroke="#e4572e" strokeWidth="5" strokeLinecap="round" />
        <path d="M 62 60 q 6 -14 -2 -24 q -7 -9 1 -18" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
        {/* mountain */}
        <path d="M 116 150 L 186 78 L 262 150 Z" fill="#71836a" />
        <path d="M 172 94 L 186 78 L 201 95 L 192 90 L 186 98 L 179 90 Z" fill="#ffffff" />
        {/* river from mountain to sea */}
        <path d="M 226 118 q 22 8 40 2" fill="none" stroke="#3d7ea6" strokeWidth="4" strokeLinecap="round" />
        {/* magma chamber + feeder */}
        <path d="M 62 96 L 70 96 L 84 196 L 52 196 Z" fill="#c7431f" opacity="0.85" />
        <ellipse cx="96" cy="212" rx="62" ry="20" fill="#e4572e" />
        <ellipse cx="96" cy="208" rx="44" ry="13" fill="#f07f3c" />
        {/* heat arrows deep down */}
        <g stroke="#f2a65a" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <path d="M 196 228 q 4 -8 0 -15" />
          <path d="M 232 228 q 4 -8 0 -15" />
          <path d="M 300 228 q 4 -8 0 -15" />
        </g>
        {/* zone labels */}
        <g fontSize="10.5" fontWeight="800" fill="#17352d">
          <text x="30" y="44">{L(lang, "بركان", "Volcano")}</text>
          <text x="158" y="66">{L(lang, "جبال", "Mountains")}</text>
          <text x="296" y="112">{L(lang, "بحر", "Sea")}</text>
        </g>
        <g fontSize="10.5" fontWeight="800" fill="#ffffff">
          <text x="252" y="196">{L(lang, "طبقات رسوبية", "Sedimentary layers")}</text>
          <text x="62" y="216">{L(lang, "غرفة الصهارة", "Magma chamber")}</text>
        </g>
        {/* your rock marker */}
        <g>
          <circle cx={spot.x} cy={spot.y} r="17" fill="none" stroke="#ffffff" strokeWidth="3" />
          <circle cx={spot.x} cy={spot.y} r="17" fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="5 4" />
          <path d={`M ${spot.x - 9} ${spot.y + 6} L ${spot.x - 5} ${spot.y - 7} L ${spot.x + 4} ${spot.y - 9} L ${spot.x + 10} ${spot.y + 2} L ${spot.x + 5} ${spot.y + 8} Z`}
            fill={rock.color} stroke="#17352d" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}

function CycleMachine({ lang, onEvent }: {
  lang: Lang;
  onEvent: (ev: { family: Family; processId: string | null }) => void;
}) {
  const [rockId, setRockId] = useState("granite");
  const [trail, setTrail] = useState<string[]>(["granite"]);
  const [myr, setMyr] = useState(0);
  const [note, setNote] = useState<{ ar: string; en: string } | null>(null);
  const rock = ROCKS[rockId] as RockDef;
  const processes = processesFor(rock);
  const announcedRef = useRef(false);
  useEffect(() => {
    if (announcedRef.current) return;
    announcedRef.current = true;
    onEvent({ family: "igneous", processId: null });
    // Announce the starting rock once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startAs = (id: string) => {
    setRockId(id);
    setTrail([id]);
    setMyr(0);
    setNote(null);
    const r = ROCKS[id] as RockDef;
    onEvent({ family: r.family, processId: null });
  };

  const apply = (p: ProcessDef) => {
    const next = ROCKS[p.to] as RockDef;
    setRockId(p.to);
    setTrail((tr) => [...tr, p.to]);
    setMyr((m) => m + p.myr);
    setNote({ ar: p.noteAr, en: p.noteEn });
    onEvent({ family: next.family, processId: p.id });
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Layers className="h-5 w-5 text-accent" />
        {L(lang, "محطة آلة التحوّلات", "The transformation machine")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, myr)} {L(lang, "مليون سنة", "Myr")}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "إنت الصخرة! ابدأ كصخرة من دول، وبعدين طبّق عليها عمليات الأرض الحقيقية — تجوية وحرارة وضغط وانصهار وتبريد — وشوف هتتحول لإيه. الدورة ملهاش بداية ولا نهاية: أي صخرة ممكن تبقى أي نوع تاني مع الوقت.",
          "You are the rock! Start as one of these, then apply Earth's real processes — weathering, heat & pressure, melting, cooling — and see what you become. The cycle has no start and no end: any rock can become any other kind, given time.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "ابدأ كصخرة", "Start as a rock")}>
        {START_ROCKS.map((id) => {
          const r = ROCKS[id] as RockDef;
          const active = trail.length === 1 && rockId === id;
          return (
            <button key={id} type="button" onClick={() => startAs(id)} aria-pressed={active}
              className="min-h-10 rounded-full border-2 px-3 font-display text-sm font-bold text-ink"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
              }}>
              {L(lang, r.ar, r.en)}
            </button>
          );
        })}
      </div>

      <CycleScene lang={lang} rock={rock} />

      <div className="pop-in mt-3 rounded-2xl border border-line p-3.5" key={rockId + trail.length}
        style={{ background: "var(--bg)" }} role="status">
        <p className="flex flex-wrap items-center gap-2 font-display text-base font-black text-ink">
          <span className="inline-block h-4 w-4 shrink-0 rounded" style={{ background: rock.color }} aria-hidden="true" />
          {L(lang, rock.ar, rock.en)}
          <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: "var(--accent)" }}>
            {L(lang, FAMILY_LABEL[rock.family].ar, FAMILY_LABEL[rock.family].en)}
          </span>
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, rock.descAr, rock.descEn)}</p>
        {note && (
          <p className="mt-2 flex items-start gap-1.5 text-sm font-bold leading-relaxed text-ink">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(lang, note.ar, note.en)}
          </p>
        )}
      </div>

      <div className="mt-3 grid gap-2">
        {processes.map((p) => (
          <button key={p.id} type="button" onClick={() => apply(p)}
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-accent px-4 text-start font-display text-sm font-bold text-white">
            {p.id === "weather" ? <Wind className="h-5 w-5 shrink-0" />
              : p.id === "metamorphose" ? <Mountain className="h-5 w-5 shrink-0" />
              : p.id === "melt" ? <Flame className="h-5 w-5 shrink-0" />
              : p.id === "lithify" ? <Layers className="h-5 w-5 shrink-0" />
              : <Droplets className="h-5 w-5 shrink-0" />}
            <span className="flex-1">{L(lang, p.ar, p.en)}</span>
            <span className="shrink-0 text-xs font-bold opacity-90">
              {p.myr === 0 ? L(lang, "أيام", "days") : `~${fmtNum(lang, p.myr)} ${L(lang, "مليون سنة", "Myr")}`}
            </span>
          </button>
        ))}
      </div>

      {trail.length > 1 && (
        <p className="mt-3 text-sm leading-relaxed text-dim" dir="auto">
          <span className="font-bold text-ink">{L(lang, "رحلتك: ", "Your journey: ")}</span>
          {trail.map((id) => {
            const r = ROCKS[id] as RockDef;
            return L(lang, r.ar, r.en);
          }).join(lang === "ar" ? " ← " : " → ")}
        </p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the heat & pressure lab.
// ------------------------------------------------------------------
function HeatPressureLab({ lang }: { lang: Lang }) {
  const [temp, setTemp] = useState(25);
  const [depth, setDepth] = useState(0);
  const pressureMpa = Math.round(depth * 27);
  const zone = temp >= 750
    ? {
        ar: "منطقة الانصهار", en: "Melting zone",
        bodyAr: "الحرارة عدّت بداية انصهار أغلب الصخور (الجرانيت الرطب بيبدأ يسيح حوالين ٦٥٠ درجة، والبازلت الجاف محتاج لحد ١٢٠٠) — الصخر بيتحول لصهارة، ومنها هيتولد صخر ناري جديد.",
        bodyEn: "The heat passed where most rocks start melting (wet granite begins near 650 °C, dry basalt needs up to 1,200 °C) — rock turns to magma, from which new igneous rock will be born.",
      }
    : temp >= 550
      ? {
          ar: "تحوّل عالي الدرجة — نايس", en: "High-grade metamorphism — gneiss",
          bodyAr: "حرارة وضغط شديدين قرب الانصهار: المعادن انفصلت في شرائط فاتحة وغامقة — ده النايس، أعلى درجات التحوّل قبل ما الصخر يسيح.",
          bodyEn: "Extreme heat and pressure, close to melting: minerals separated into light and dark bands — this is gneiss, the highest metamorphic grade before rock melts.",
        }
      : temp >= 350
        ? {
            ar: "تحوّل متوسط الدرجة — شيست", en: "Medium-grade metamorphism — schist",
            bodyAr: "المعادن كبرت واترتّبت في طبقات لامعة مموّجة — الشيست. الأردواز لو اتدفن أعمق وسخن أكتر بيبقى شيست.",
            bodyEn: "Minerals grew and lined up in shiny wavy layers — schist. Bury slate deeper and hotter and it becomes schist.",
          }
        : temp >= 200
          ? {
              ar: "تحوّل بسيط الدرجة — أردواز", en: "Low-grade metamorphism — slate",
              bodyAr: "أول درجات التحوّل: الشيل بيبقى أردواز صفائحي. الصخر اتغيّر من غير ما يسيح — ده تعريف التحوّل نفسه.",
              bodyEn: "The first grade of metamorphism: shale becomes sheet-like slate. The rock changed without melting — that is metamorphism itself.",
            }
          : temp >= 100
            ? {
                ar: "دفن عميق وتصخّر", en: "Deep burial & lithification",
                bodyAr: "لسه مش حرارة كفاية للتحوّل، بس الضغط بيضغط الرواسب ويلحّمها لصخر رسوبي صلب، وبيطرد المية من بين الحبيبات.",
                bodyEn: "Not hot enough to metamorphose yet, but pressure compacts and cements sediments into hard sedimentary rock, squeezing the water out.",
              }
            : {
                ar: "منطقة السطح والتجوية", en: "Surface & weathering zone",
                bodyAr: "عند السطح الحرارة والضغط قليلين، واللي بيحصل هو العكس: المطر والهوا بيكسّروا الصخر بالتجوية ويحوّلوه لرواسب.",
                bodyEn: "At the surface heat and pressure are low, and the opposite happens: rain and wind break rock down by weathering into sediments.",
              };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Thermometer className="h-5 w-5 text-accent" />
        {L(lang, "محطة الحرارة والضغط", "Heat & pressure station")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "ادفن صخرة في أعماق الأرض: كل كيلومتر عمق بيضيف حوالي ٢٧ ميجاباسكال ضغط وحوالي ٢٥ درجة حرارة. حرّك المنزلقين وشوف الصخرة بتمر بإيه — من التجوية عند السطح لحد الانصهار.",
          "Bury a rock deep in the Earth: every kilometre of depth adds about 27 MPa of pressure and about 25 °C of heat. Move the sliders and watch what the rock goes through — from surface weathering to melting.")}
      </p>

      <div className="mt-4">
        <label htmlFor="rock-temp" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Flame className="h-4 w-4 text-accent" />
          {L(lang, "الحرارة", "Temperature")}
          <span className="ms-auto">{fmtNum(lang, temp)}° {L(lang, "مئوية", "C")}</span>
        </label>
        <input id="rock-temp" type="range" min={25} max={1200} step={25} value={temp}
          onChange={(e) => setTemp(Number(e.target.value))}
          className="mt-1 w-full" style={{ accentColor: "var(--accent)" }} />
        <div className="flex justify-between text-xs font-bold text-dim" dir="ltr">
          <span>25°C</span><span>200</span><span>350</span><span>550</span><span>750</span><span>1,200°C</span>
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="rock-depth" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Gauge className="h-4 w-4 text-accent" />
          {L(lang, "عمق الدفن", "Burial depth")}
          <span className="ms-auto">{fmtNum(lang, depth)} {L(lang, "كم", "km")}</span>
        </label>
        <input id="rock-depth" type="range" min={0} max={40} step={1} value={depth}
          onChange={(e) => setDepth(Number(e.target.value))}
          className="mt-1 w-full" style={{ accentColor: "var(--accent)" }} />
        <div className="flex justify-between text-xs font-bold text-dim" dir="ltr">
          <span>0 km</span><span>10</span><span>20</span><span>30</span><span>40 km</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-2.5" style={{ background: "var(--bg)" }}>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, temp)}°</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الحرارة", "Temperature")}</p>
        </div>
        <div className="rounded-2xl border border-line p-2.5" style={{ background: "var(--bg)" }}>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, pressureMpa)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "ميجاباسكال ضغط", "MPa pressure")}</p>
        </div>
        <div className="rounded-2xl border border-line p-2.5" style={{ background: "var(--bg)" }}>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, depth)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "كم عمق", "km deep")}</p>
        </div>
      </div>

      <div className="pop-in mt-3 rounded-2xl p-3.5" key={zone.en} style={{ background: "var(--accent-soft)" }} role="status">
        <p className="font-display text-sm font-black text-ink">{L(lang, zone.ar, zone.en)}</p>
        <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, zone.bodyAr, zone.bodyEn)}</p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — nine specimens with their real textures + classify game.
// ------------------------------------------------------------------
interface Specimen {
  id: string;
  family: "igneous" | "sedimentary" | "metamorphic";
  ar: string;
  en: string;
  clueAr: string;
  clueEn: string;
  factAr: string;
  factEn: string;
  base: string;
  texture: "speckle" | "fine" | "holes" | "grains" | "fossil" | "thinlayers" | "veins" | "sheets" | "bands";
}

const SPECIMENS: Specimen[] = [
  {
    id: "granite", family: "igneous", ar: "جرانيت", en: "Granite", base: "#c8a488", texture: "speckle",
    clueAr: "بلورات كبيرة باينة بالعين: وردي وأبيض وأسود منقّط.",
    clueEn: "Large visible crystals: speckled pink, white and black.",
    factAr: "برد ببطء تحت الأرض. جرانيت أسوان الوردي اتعملت منه المسلات وتماثيل الفراعنة.",
    factEn: "Cooled slowly underground. Pink Aswan granite made the obelisks and pharaohs' statues.",
  },
  {
    id: "basalt", family: "igneous", ar: "بازلت", en: "Basalt", base: "#43465e", texture: "fine",
    clueAr: "غامق جدًا وبلوراته صغيرة لدرجة إنها مش باينة.",
    clueEn: "Very dark, with crystals too small to see.",
    factAr: "لافا بردت بسرعة. قاع المحيطات كله تقريبًا بازلت، وحجر رشيد من صخر شبيه بيه.",
    factEn: "Lava cooled fast. Almost the whole ocean floor is basalt.",
  },
  {
    id: "pumice", family: "igneous", ar: "حجر خفاف (بوميس)", en: "Pumice", base: "#cfc4ae", texture: "holes",
    clueAr: "خفيف ومليان ثقوب صغيرة زي الإسفنج — وبيطفو على المية!",
    clueEn: "Light and full of tiny holes like a sponge — and it floats!",
    factAr: "لافا مليانة غاز بردت فجأة فالفقاعات اتحبست جواها. الصخرة الوحيدة اللي بتطفو.",
    factEn: "Gas-filled lava froze suddenly, trapping the bubbles. The only rock that floats.",
  },
  {
    id: "sandstone", family: "sedimentary", ar: "حجر رملي", en: "Sandstone", base: "#e3b47c", texture: "grains",
    clueAr: "حبيبات رمل ملزوقة في بعض وملمسه خشن زي ورق الصنفرة.",
    clueEn: "Sand grains stuck together, rough like sandpaper.",
    factAr: "معابد الكرنك والأقصر وأبو سمبل من الحجر الرملي، وبيتلون من الأصفر للأحمر بأكاسيد الحديد.",
    factEn: "Karnak, Luxor and Abu Simbel are sandstone, coloured yellow to red by iron oxides.",
  },
  {
    id: "limestone", family: "sedimentary", ar: "حجر جيري", en: "Limestone", base: "#ece5d0", texture: "fossil",
    clueAr: "فاتح وناعم، وممكن تلاقي جواه أصداف وحفريات بحرية.",
    clueEn: "Pale and smooth, and you may find shells and sea fossils inside.",
    factAr: "أهرامات الجيزة من الحجر الجيري، وهضبة المقطم كلها حجر جيري كان قاع بحر قديم.",
    factEn: "The Giza pyramids are limestone, and the Mokattam plateau is limestone that was once a sea floor.",
  },
  {
    id: "shale", family: "sedimentary", ar: "شيل (طفل صخري)", en: "Shale", base: "#8d8073", texture: "thinlayers",
    clueAr: "طبقات رقيقة من طين مضغوط، بيتكسر في صفائح.",
    clueEn: "Thin layers of pressed mud that split into sheets.",
    factAr: "أكتر صخر رسوبي في العالم، والحفريات بتتحفظ جواه كويس لأن الطين الناعم غطّاها بهدوء.",
    factEn: "The world's most common sedimentary rock; fossils preserve well in it because fine mud covered them gently.",
  },
  {
    id: "marble", family: "metamorphic", ar: "رخام", en: "Marble", base: "#f4efe6", texture: "veins",
    clueAr: "أبيض وبيتلمع، وفيه عروق رمادية مموّجة.",
    clueEn: "White and polishable, with wavy grey veins.",
    factAr: "حجر جيري اتحوّل بالحرارة والضغط. تمثال داود لمايكل أنجلو وتاج محل من الرخام.",
    factEn: "Limestone transformed by heat and pressure. Michelangelo's David and the Taj Mahal are marble.",
  },
  {
    id: "slate", family: "metamorphic", ar: "أردواز", en: "Slate", base: "#5f6b74", texture: "sheets",
    clueAr: "رمادي غامق وبيتفصل لصفائح رقيقة مسطحة جدًا.",
    clueEn: "Dark grey and splits into very flat thin sheets.",
    factAr: "شيل اتحوّل بدرجة بسيطة. كان بيستخدم ألواح كتابة للطلاب وأسقف للبيوت.",
    factEn: "Shale metamorphosed at low grade. Once used for students' writing slates and house roofs.",
  },
  {
    id: "gneiss", family: "metamorphic", ar: "نايس", en: "Gneiss", base: "#a08e76", texture: "bands",
    clueAr: "شرائط متناوبة فاتحة وغامقة زي حمار وحشي صخري.",
    clueEn: "Alternating light and dark bands, like a rocky zebra.",
    factAr: "تحوّل عالي الدرجة من الجرانيت أو الشيست، وبيتلاقى في جبال البحر الأحمر.",
    factEn: "High-grade metamorphism of granite or schist, found in the Red Sea mountains.",
  },
];

function SpecimenDrawing({ spec, size = 72 }: { spec: Specimen; size?: number }) {
  const clipId = `rock-clip-${spec.id}-${size}`;
  const speckles = [
    [18, 22], [34, 16], [50, 24], [26, 36], [44, 38], [60, 34], [16, 50], [36, 54], [54, 52], [64, 46],
  ] as const;
  return (
    <svg viewBox="0 0 80 72" width={size} height={Math.round(size * 0.9)} role="img"
      aria-label={spec.en} className="shrink-0">
      <defs>
        <clipPath id={clipId}>
          <path d="M 12 58 L 8 34 L 22 14 L 48 8 L 68 22 L 72 48 L 58 62 L 28 64 Z" />
        </clipPath>
      </defs>
      <path d="M 12 58 L 8 34 L 22 14 L 48 8 L 68 22 L 72 48 L 58 62 L 28 64 Z" fill={spec.base} />
      <g clipPath={`url(#${clipId})`}>
        {spec.texture === "speckle" && speckles.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 4 : 2.6}
            fill={i % 3 === 0 ? "#2e2a26" : i % 3 === 1 ? "#f5efe4" : "#d98c8c"} />
        ))}
        {spec.texture === "fine" && speckles.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.3" fill="#6b6f8a" />
        ))}
        {spec.texture === "holes" && speckles.map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="4.5" ry="3" fill="#a99a80" />
        ))}
        {spec.texture === "grains" && (
          <g>
            {[20, 30, 40, 50].map((y) => (
              <path key={y} d={`M 4 ${y} q 18 -4 36 0 q 18 4 36 0`} fill="none" stroke="#c98f4e" strokeWidth="2.5" />
            ))}
            {speckles.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#b97e3f" />)}
          </g>
        )}
        {spec.texture === "fossil" && (
          <g fill="none" stroke="#b8a888" strokeWidth="2.5">
            <path d="M 40 22 a 13 13 0 1 1 -13 13 a 9 9 0 1 0 9 -9 a 5 5 0 1 1 -5 5" />
            <path d="M 14 54 q 10 -6 20 0 M 48 58 q 10 -6 20 0" />
          </g>
        )}
        {spec.texture === "thinlayers" && [18, 26, 34, 42, 50, 58].map((y) => (
          <line key={y} x1="2" y1={y} x2="78" y2={y - 3} stroke="#6f6357" strokeWidth="2.5" />
        ))}
        {spec.texture === "veins" && (
          <g fill="none" stroke="#b9b2a4" strokeWidth="2.5">
            <path d="M 10 16 q 20 12 34 8 q 16 -4 28 10" />
            <path d="M 8 44 q 22 -8 38 2 q 14 8 26 2" />
            <path d="M 30 8 q 4 20 -4 34" strokeWidth="1.8" />
          </g>
        )}
        {spec.texture === "sheets" && [22, 34, 46].map((y) => (
          <path key={y} d={`M 2 ${y} L 78 ${y - 8} L 78 ${y - 2} L 2 ${y + 6} Z`} fill="#4c565f" opacity="0.65" />
        ))}
        {spec.texture === "bands" && [14, 26, 38, 50].map((y, i) => (
          <path key={y} d={`M 2 ${y} q 20 -7 38 0 q 20 7 38 0 L 78 ${y + 7} q -18 7 -38 0 q -20 -7 -38 0 Z`}
            fill={i % 2 === 0 ? "#5d5044" : "#e6dcc8"} opacity="0.8" />
        ))}
      </g>
      <path d="M 12 58 L 8 34 L 22 14 L 48 8 L 68 22 L 72 48 L 58 62 L 28 64 Z"
        fill="none" stroke="#17352d" strokeWidth="2" opacity="0.35" />
    </svg>
  );
}

function Specimens({ lang, classified, onClassified }: {
  lang: Lang;
  classified: string[];
  onClassified: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [quizSpec, setQuizSpec] = useState<Specimen>(() => SPECIMENS[Math.floor(Math.random() * SPECIMENS.length)] as Specimen);
  const [picked, setPicked] = useState<string | null>(null);

  const nextSpecimen = () => {
    const pool = SPECIMENS.filter((s) => s.id !== quizSpec.id);
    setQuizSpec(pool[Math.floor(Math.random() * pool.length)] as Specimen);
    setPicked(null);
  };

  const pickFamily = (fam: string) => {
    if (picked !== null) return;
    setPicked(fam);
    if (fam === quizSpec.family) onClassified(quizSpec.id);
  };

  const families: { id: string; ar: string; en: string }[] = [
    { id: "igneous", ar: "ناري", en: "Igneous" },
    { id: "sedimentary", ar: "رسوبي", en: "Sedimentary" },
    { id: "metamorphic", ar: "متحول", en: "Metamorphic" },
  ];

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Mountain className="h-5 w-5 text-accent" />
        {L(lang, "محطة عينات الصخور", "Rock specimens station")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, classified.length)}/{fmtNum(lang, SPECIMENS.length)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "تسع عينات مرسومة بملمسها الحقيقي — اضغط أي عينة تعرف عائلتها وحكايتها، وبعدين اختبر نفسك في لعبة «صنّف العينة».",
          "Nine specimens drawn with their real textures — tap any specimen for its family and story, then test yourself in the Classify the Specimen game.")}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {SPECIMENS.map((spec) => {
          const isOpen = openId === spec.id;
          return (
            <button key={spec.id} type="button" aria-pressed={isOpen}
              onClick={() => setOpenId(isOpen ? null : spec.id)}
              className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2"
              style={{
                borderColor: isOpen ? "var(--accent)" : "var(--border)",
                background: isOpen ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <SpecimenDrawing spec={spec} size={56} />
              <span className="font-display text-xs font-bold leading-tight text-ink">{L(lang, spec.ar, spec.en)}</span>
              {classified.includes(spec.id) && <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>

      {openId && (() => {
        const spec = SPECIMENS.find((s) => s.id === openId) as Specimen;
        return (
          <div className="pop-in mt-3 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }} role="status">
            <p className="flex flex-wrap items-center gap-2 font-display text-sm font-black text-ink">
              {L(lang, spec.ar, spec.en)}
              <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: "var(--accent)" }}>
                {L(lang, FAMILY_LABEL[spec.family].ar, FAMILY_LABEL[spec.family].en)}
              </span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, spec.clueAr, spec.clueEn)}</p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, spec.factAr, spec.factEn)}</p>
          </div>
        );
      })()}

      <div className="mt-4 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
        <p className="font-display text-sm font-black text-ink">
          {L(lang, "لعبة: صنّف العينة", "Game: classify the specimen")}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <SpecimenDrawing spec={quizSpec} size={84} />
          <p className="flex-1 text-sm leading-relaxed text-dim">{L(lang, quizSpec.clueAr, quizSpec.clueEn)}</p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {families.map((fam) => {
            const isAnswer = fam.id === quizSpec.family;
            const isPicked = picked === fam.id;
            return (
              <button key={fam.id} type="button" onClick={() => pickFamily(fam.id)} disabled={picked !== null}
                className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
                style={{
                  borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--surface)",
                }}>
                {L(lang, fam.ar, fam.en)}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3" role="status">
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              {picked === quizSpec.family
                ? <><Check className="h-4 w-4" style={{ color: "var(--good)" }} />
                    {L(lang, `صح! دي ${quizSpec.ar} — ${FAMILY_LABEL[quizSpec.family].ar}.`,
                      `Right! This is ${quizSpec.en.toLowerCase()} — ${FAMILY_LABEL[quizSpec.family].en.toLowerCase()}.`)}</>
                : <><X className="h-4 w-4" style={{ color: "var(--bad)" }} />
                    {L(lang, `لا، دي ${quizSpec.ar} — ${FAMILY_LABEL[quizSpec.family].ar}.`,
                      `No — this is ${quizSpec.en.toLowerCase()}, ${FAMILY_LABEL[quizSpec.family].en.toLowerCase()}.`)}</>}
            </p>
            <button type="button" onClick={nextSpecimen}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
              <RotateCcw className="h-4 w-4" /> {L(lang, "عينة جديدة", "New specimen")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "العائلات الثلاث", en: "The three families",
    bodyAr: "كل صخور الأرض من ٣ عائلات: نارية اتولدت من صهارة بردت وتصلبت، ورسوبية اتكونت من رواسب اتضغطت واتلحمت طبقة فوق طبقة، ومتحولة كانت صخرًا تاني واتغيّرت بالحرارة والضغط من غير ما تسيح. ودورة الصخور هي الحكاية اللي بتربط العائلات دي ببعض: أي عائلة ممكن تتحول لأي عائلة تانية.",
    bodyEn: "All Earth's rocks belong to 3 families: igneous, born from magma that cooled and solidified; sedimentary, built from sediments compacted and cemented layer upon layer; and metamorphic, once another rock, changed by heat and pressure without melting. The rock cycle is the story linking them: any family can become any other.",
  },
  {
    ar: "الصخور النارية وحجم البلورات", en: "Igneous rocks & crystal size",
    bodyAr: "سرعة التبريد بتحدد حجم البلورات: الصهارة اللي بتبرد ببطء تحت الأرض (ناري جوفي) بلوراتها كبيرة وباينة زي الجرانيت، واللافا اللي بتبرد بسرعة على السطح (ناري سطحي) بلوراتها صغيرة زي البازلت، ولو بردت فجأة خالص ممكن متتكونش بلورات أصلًا ويطلع زجاج بركاني (أوبسيديان). أغلب قشرة الأرض صخور نارية.",
    bodyEn: "Cooling speed sets crystal size: magma cooling slowly underground (intrusive) grows large visible crystals, like granite; lava cooling fast at the surface (extrusive) makes tiny crystals, like basalt; and sudden cooling may form no crystals at all — volcanic glass (obsidian). Most of Earth's crust is igneous.",
  },
  {
    ar: "الصخور الرسوبية والطبقات والحفريات", en: "Sedimentary rocks, layers & fossils",
    bodyAr: "الرواسب بتترسب طبقة فوق طبقة، والأقدم تحت والأحدث فوق — عشان كده طبقات الصخور الرسوبية كتاب تاريخ للأرض. وهي العائلة اللي فيها الحفريات تقريبًا دايمًا، لأن الكائنات اتدفنت بهدوء في الطين والرمل قبل ما تتحلل. الحجر الجيري والحجر الرملي والشيل أشهر أمثلتها، وبيغطوا حوالي ٧٥٪ من سطح اليابسة.",
    bodyEn: "Sediments settle layer upon layer, oldest at the bottom and newest on top — so sedimentary strata are Earth's history book. They are also almost the only family holding fossils, because creatures were buried gently in mud and sand before decaying. Limestone, sandstone and shale are the famous examples, covering about 75% of the land surface.",
  },
  {
    ar: "الصخور المتحولة وأزواجها", en: "Metamorphic rocks & their pairs",
    bodyAr: "التحوّل بيحصل بالحرارة والضغط في العمق، من غير انصهار. وكل صخر ليه شريك متحول معروف: الحجر الجيري يبقى رخام، والحجر الرملي يبقى كوارتزيت، والشيل يبقى أردواز وبعدين شيست وبعدين نايس كل ما الدرجة تعلى، والجرانيت يبقى نايس. الرخام والأردواز والنايس والشيست والكوارتزيت أشهر المتحولات.",
    bodyEn: "Metamorphism happens by heat and pressure at depth, without melting. Every rock has a known metamorphic partner: limestone becomes marble, sandstone becomes quartzite, shale becomes slate then schist then gneiss as the grade rises, and granite becomes gneiss. Marble, slate, gneiss, schist and quartzite are the famous metamorphic rocks.",
  },
  {
    ar: "من التجوية للتصخّر", en: "From weathering to lithification",
    bodyAr: "التجوية بتكسّر الصخر في مكانه (مطر، هوا، تجمّد المية في الشقوق، جذور النبات)، والتعرية بتنقل الفتات بالأنهار والهوا والجليد، والترسيب بيوقّعه لما المية تهدى. وبعدين الدفن والضغط والتلحيم (التصخّر) بيحوّلوا الرواسب لصخر رسوبي جديد. نهر النيل شايل رواسب من جبال إثيوبيا وباني بيها دلتا مصر من آلاف السنين.",
    bodyEn: "Weathering breaks rock in place (rain, wind, water freezing in cracks, plant roots); erosion carries the fragments by rivers, wind and ice; deposition drops them when the water slows. Then burial, compaction and cementation (lithification) turn sediments into new sedimentary rock. The Nile has carried sediment from Ethiopia's mountains and built Egypt's delta with it for thousands of years.",
  },
  {
    ar: "دورة ملهاش بداية — وصخور مصر", en: "A cycle with no start — and Egypt's rocks",
    bodyAr: "دورة الصخور ملهاش نقطة بداية: محركها حرارة باطن الأرض وحركة الصفائح التكتونية والشمس والمية على السطح، وبتاخد ملايين السنين. ومصر معرض مفتوح ليها: أهرامات الجيزة حجر جيري رسوبي، ومسلات أسوان جرانيت ناري، ومعابد الأقصر حجر رملي، وجبال البحر الأحمر فيها نايس وشيست متحولين — العائلات الثلاث في بلد واحد.",
    bodyEn: "The rock cycle has no starting point: its engines are Earth's internal heat, moving tectonic plates, and sun and water at the surface, and it takes millions of years. Egypt is an open-air gallery of it: the Giza pyramids are sedimentary limestone, Aswan's obelisks igneous granite, Luxor's temples sandstone, and the Red Sea mountains hold metamorphic gneiss and schist — all three families in one country.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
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
// The final quiz (8 questions).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };

  // 1) A real metamorphic pair, randomly chosen.
  {
    const pairs: [string, string][] = [
      ["limestone", "marble"], ["sandstone", "quartzite"],
      ["shale", "slate"], ["granite", "gneiss"],
    ];
    const [fromId, toId] = pairs[Math.floor(Math.random() * pairs.length)] as [string, string];
    const from = ROCKS[fromId] as RockDef;
    const to = ROCKS[toId] as RockDef;
    const wrongIds = ["marble", "quartzite", "slate", "gneiss"].filter((id) => id !== toId);
    const { options, answer } = withAnswer(
      { ar: to.ar, en: to.en },
      wrongIds.map((id) => {
        const r = ROCKS[id] as RockDef;
        return { ar: r.ar, en: r.en };
      }),
    );
    qs.push({
      textAr: `${from.ar} اتدفن تحت حرارة وضغط من غير ما يسيح. يتحول لإيه؟`,
      textEn: `${from.en} is buried under heat and pressure without melting. What does it become?`,
      options, answer,
    });
  }
  // 2) Weathering product.
  {
    const { options, answer } = withAnswer(
      { ar: "رواسب (رمل وطين وحصى)", en: "Sediments (sand, mud, gravel)" },
      [
        { ar: "صهارة", en: "Magma" },
        { ar: "رخام", en: "Marble" },
        { ar: "جرانيت", en: "Granite" },
      ],
    );
    qs.push({
      textAr: "التجوية والتعرية بيحوّلوا أي صخر لإيه؟",
      textEn: "Weathering and erosion turn any rock into what?",
      options, answer,
    });
  }
  // 3) Lithification.
  {
    const { options, answer } = withAnswer(
      { ar: "صخر رسوبي", en: "Sedimentary rock" },
      [
        { ar: "صخر ناري", en: "Igneous rock" },
        { ar: "صخر متحول", en: "Metamorphic rock" },
        { ar: "لافا", en: "Lava" },
      ],
    );
    qs.push({
      textAr: "الرواسب اتدفنت واتضغطت واتلحمت طبقة فوق طبقة. الناتج إيه؟",
      textEn: "Sediments are buried, compacted and cemented layer upon layer. The result is what?",
      options, answer,
    });
  }
  // 4) Cooling magma.
  {
    const { options, answer } = withAnswer(
      { ar: "صخر ناري", en: "Igneous rock" },
      [
        { ar: "صخر رسوبي", en: "Sedimentary rock" },
        { ar: "صخر متحول", en: "Metamorphic rock" },
        { ar: "رواسب", en: "Sediments" },
      ],
    );
    qs.push({
      textAr: "الصهارة بردت وتصلبت. الصخر الناتج من أي عائلة؟",
      textEn: "Magma cools and solidifies. The resulting rock belongs to which family?",
      options, answer,
    });
  }
  // 5) Crystal size and cooling speed.
  {
    const { options, answer } = withAnswer(
      { ar: "الجرانيت — برد ببطء تحت الأرض فبلوراته كبيرة", en: "Granite — it cooled slowly underground, so its crystals are large" },
      [
        { ar: "البازلت — برد ببطء فبلوراته كبيرة", en: "Basalt — it cooled slowly, so its crystals are large" },
        { ar: "الجرانيت — برد بسرعة على السطح", en: "Granite — it cooled fast at the surface" },
        { ar: "الحجر الرملي — بلوراته نمت في المية", en: "Sandstone — its crystals grew in water" },
      ],
    );
    qs.push({
      textAr: "أي صخر بلوراته كبيرة وباينة بالعين، وليه؟",
      textEn: "Which rock has large crystals you can see, and why?",
      options, answer,
    });
  }
  // 6) Fossils.
  {
    const { options, answer } = withAnswer(
      { ar: "الصخور الرسوبية زي الحجر الجيري", en: "Sedimentary rocks like limestone" },
      [
        { ar: "الصخور النارية زي البازلت", en: "Igneous rocks like basalt" },
        { ar: "الصخور المتحولة زي الرخام", en: "Metamorphic rocks like marble" },
        { ar: "الصهارة نفسها", en: "Magma itself" },
      ],
    );
    qs.push({
      textAr: "الحفريات بتتلاقى تقريبًا دايمًا في أي عائلة صخور؟",
      textEn: "Fossils are found almost always in which rock family?",
      options, answer,
    });
  }
  // 7) Metamorphism definition.
  {
    const { options, answer } = withAnswer(
      { ar: "حرارة وضغط من غير انصهار", en: "Heat and pressure without melting" },
      [
        { ar: "انصهار كامل وبعدين تبريد", en: "Complete melting, then cooling" },
        { ar: "تجوية بالمطر والهوا", en: "Weathering by rain and wind" },
        { ar: "ترسيب في قاع البحر", en: "Deposition on the sea floor" },
      ],
    );
    qs.push({
      textAr: "إيه اللي بيحوّل صخر لصخر متحول؟",
      textEn: "What turns a rock into a metamorphic rock?",
      options, answer,
    });
  }
  // 8) Burial pressure, computed (27 MPa per km).
  {
    const depths = [10, 20, 30];
    const d = depths[Math.floor(Math.random() * depths.length)] as number;
    const p = d * 27;
    const mpa = (n: number): QuizOption => ({
      ar: `حوالي ${fmtNum("ar", n)} ميجاباسكال`,
      en: `about ${n.toLocaleString("en-US")} MPa`,
    });
    const { options, answer } = withAnswer(mpa(p), [mpa(Math.round(p / 10)), mpa(p * 10), mpa(27)]);
    qs.push({
      textAr: `كل كيلومتر عمق في الأرض بيضيف حوالي ٢٧ ميجاباسكال ضغط. صخرة مدفونة على عمق ${fmtNum("ar", d)} كم الضغط عليها حوالي كام؟`,
      textEn: `Every kilometre of depth adds about 27 MPa of pressure. About how much pressure is on a rock buried ${d} km deep?`,
      options, answer,
    });
  }
  return shuffle(qs);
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "rockcycle", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن عائلات الصخور وتحوّلاتها — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the rock families and their transformations — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Layers className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function RockCycleScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<RockStore>(() => loadStore());

  const update = (fn: (s: RockStore) => RockStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const onCycleEvent = (ev: { family: Family; processId: string | null }) => {
    update((s) => {
      const next = { ...s };
      if ((ev.family === "igneous" || ev.family === "sedimentary" || ev.family === "metamorphic")
        && !next.familiesVisited.includes(ev.family)) {
        next.familiesVisited = [...next.familiesVisited, ev.family];
      }
      if (ev.processId === "cool-slow" || ev.processId === "cool-fast") next.meltedAndCooled = true;
      if (ev.processId === "lithify") next.weatheredAndLithified = true;
      if (ev.processId === "metamorphose") next.metamorphosed = true;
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
          <Layers className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة دورة الصخور", "Rock Cycle Simulation")}</span>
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
            {L(lang, "الصخرة اللي تحت رجليك ممكن تكون كانت صهارة في بركان، وبعدين رمل في قاع بحر، وبعدين رخام في معبد! دورة الصخور بتحوّل الصخور بين عائلاتها الثلاث — نارية ورسوبية ومتحولة — بالتجوية والحرارة والضغط والانصهار والتبريد، على مدى ملايين السنين. عيش الرحلة بنفسك واكسب شارة «خبير الصخور».",
              "The rock under your feet may once have been magma in a volcano, then sand on a sea floor, then marble in a temple! The rock cycle transforms rocks between its three families — igneous, sedimentary and metamorphic — by weathering, heat, pressure, melting and cooling, over millions of years. Live the journey yourself and earn the “Rock Expert” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «خبير الصخور» — خلّصت التحديات الستة كلها!", "The “Rock Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <CycleMachine lang={lang} onEvent={onCycleEvent} />
        <HeatPressureLab lang={lang} />
        <Specimens lang={lang} classified={store.classified}
          onClassified={(id) => update((s) => (s.classified.includes(id) ? s : { ...s, classified: [...s.classified, id] }))} />
        <LearnCards lang={lang} read={store.cardsRead}
          onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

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
            {L(lang, "أقدم صخور الأرض عمرها حوالي ٤ مليارات سنة، وذراتها لفت في دورة الصخور مرات كتير — ممكن ذرة في صخرة جنب بيتك كانت في يوم من الأيام جزء من جبل أو قاع محيط.",
              "Earth's oldest rocks are about 4 billion years old, and their atoms have looped through the rock cycle many times — an atom in a rock near your home may once have been part of a mountain or an ocean floor.")}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Waves className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "رواسب النيل اللي جاية من جبال إثيوبيا هي اللي بنت دلتا مصر — دورة الصخور شغالة قدامك كل يوم.",
              "The Nile's sediment, carried from Ethiopia's mountains, built Egypt's delta — the rock cycle is at work in front of you every day.")}
          </p>
        </section>
      </div>
    </main>
  );
}
