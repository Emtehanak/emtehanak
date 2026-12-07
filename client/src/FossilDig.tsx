// رحلة الحفريات والديناصورات — the fossils & dinosaurs dig.
// (Feature #2 of the newly chosen features, 2026-12-07.)
//
// Four stations around one idea — the deeper the rock layer, the
// older the life buried in it (the principle of superposition):
//
//   • The strata column: six real geological layers stacked youngest
//     on top (Pleistocene ice age) to oldest at the bottom
//     (Cambrian, 541–485 million years ago). Tapping a layer chooses
//     the dig site.
//   • The dig itself: a 4×3 excavation grid in the chosen layer.
//     Two fossils are buried there, three bone parts each, hidden
//     among plain rock. Digging a square reveals rock or a bone
//     part; the first part of a fossil uncovers its evidence clue.
//     When all three parts are out, the student must IDENTIFY the
//     fossil — first its species (from the clue), then its age /
//     geological period — before it joins the collection. Wrong
//     picks are marked and can be retried; a first-try perfect
//     identification is counted for the challenges.
//   • The collection shelf: twelve real fossils (woolly mammoth and
//     Smilodon, Egypt's own Spinosaurus from Bahariya and T. rex,
//     Brachiosaurus and Archaeopteryx, the first dinosaurs
//     Eoraptor and Coelophysis, Tiktaalik and Dunkleosteus, a
//     trilobite and Anomalocaris), each with its true age range and
//     a fact, locked ones shown as unknown.
//   • Six learn cards (how a fossil forms, superposition, relative
//     vs absolute dating and carbon-14's limit, dinosaurs in Egypt,
//     the 66-million-year extinction, index fossils) and a final
//     quiz of 8 questions generated from the fossil data.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "fossils", 2 points per correct
// answer, the platform's usual rule). Progress — collection, layers
// dug, first-try identifications, read cards, quiz best — persists
// on the device; finishing all six challenges earns the
// «عالم الحفريات» (Paleontologist) badge.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, Bird, Bone, BookOpen, Bug, Cat, Check, ChevronLeft, ChevronRight,
  Fish, Flag, Footprints, GraduationCap, Layers, Leaf, Moon, PawPrint,
  Pickaxe, Play, RotateCcw, Shell, Shovel, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j] as T; a[j] = tmp as T;
  }
  return a;
}

// ------------------------------------------------------------------
// The layers and their fossils — real periods, real age ranges.
// Ordered youngest (top) to oldest (bottom), as they lie in rock.
// ------------------------------------------------------------------
type FossilIcon = "paw" | "cat" | "bone" | "leaf" | "bird" | "foot" | "fish" | "shell" | "bug";

interface Fossil {
  id: string;
  nameAr: string; nameEn: string;
  latin: string;
  ageAr: string; ageEn: string; // when it lived
  clueAr: string; clueEn: string; // evidence seen before identification
  factAr: string; factEn: string;
  icon: FossilIcon;
}

interface Layer {
  id: string;
  nameAr: string; nameEn: string;
  ageAr: string; ageEn: string; // the period's span
  color: string; // strata colour
  dark: boolean; // white text on this colour
  fossils: Fossil[];
}

const LAYERS: Layer[] = [
  {
    id: "pleistocene",
    nameAr: "العصر الجليدي (البليستوسين)", nameEn: "Ice Age (Pleistocene)",
    ageAr: "قبل ٢٫٦ مليون – ١١٫٧ ألف سنة", ageEn: "2.6 million – 11,700 years ago",
    color: "#d9c9a3", dark: false,
    fossils: [
      {
        id: "mammoth", nameAr: "الماموث الصوفي", nameEn: "Woolly mammoth", latin: "Mammuthus primigenius",
        ageAr: "عاش قبل ٤٠٠ ألف – ٤ آلاف سنة", ageEn: "Lived 400,000 – 4,000 years ago",
        clueAr: "أنياب عاجية طويلة منحنية لفوق، وعظام فيل ضخم، وخصلات شعر بني كثيف محفوظة في الجليد.",
        clueEn: "Long ivory tusks curving upward, huge elephant-like bones, and tufts of thick brown hair preserved in ice.",
        factAr: "الماموث قريب الفيل، وكان مغطى بفراء سميك وطبقة دهن تحميه من برد العصر الجليدي. آخر ماموثات عاشت على جزيرة رانجل قبل ٤ آلاف سنة بس — يعني وقت ما الأهرامات كانت مبنية أصلًا!",
        factEn: "The mammoth was the elephant's cousin, wrapped in thick fur and fat against the ice-age cold. The last mammoths lived on Wrangel Island only 4,000 years ago — the pyramids were already built by then!",
        icon: "paw",
      },
      {
        id: "smilodon", nameAr: "النمر سيفي الأسنان", nameEn: "Sabre-toothed cat", latin: "Smilodon",
        ageAr: "عاش قبل ٢٫٥ مليون – ١٠ آلاف سنة", ageEn: "Lived 2.5 million – 10,000 years ago",
        clueAr: "جمجمة قط ضخم، وأنياب علوية طويلة مسطحة نازلة زي السيفين، وفك بيفتح بزاوية واسعة جدًا.",
        clueEn: "A huge cat skull, long flattened upper fangs hanging down like two swords, and a jaw that opens extremely wide.",
        factAr: "أنياب السمايلودون وصل طولها ٢٨ سم، لكنها كانت هشة — ما كانش بيعض بيها العضم، بل بيطعن بيها رقبة فريسته بعد ما يوقعها بجسمه العضلي. انقرض مع نهاية العصر الجليدي.",
        factEn: "Smilodon's fangs reached 28 cm, but they were fragile — it did not bite bone with them; it stabbed its prey's neck after wrestling it down with its muscular body. It vanished as the ice age ended.",
        icon: "cat",
      },
    ],
  },
  {
    id: "cretaceous",
    nameAr: "الطباشيري المتأخر", nameEn: "Late Cretaceous",
    ageAr: "قبل ١٠٠ – ٦٦ مليون سنة", ageEn: "100 – 66 million years ago",
    color: "#c98f5a", dark: false,
    fossils: [
      {
        id: "spinosaurus", nameAr: "سبينوصورس", nameEn: "Spinosaurus", latin: "Spinosaurus aegyptiacus",
        ageAr: "عاش قبل ٩٩ – ٩٣ مليون سنة", ageEn: "Lived 99 – 93 million years ago",
        clueAr: "فقرات ظهر طويلة كانت شايلة «شراع» ضخم، وخطم طويل رفيع زي خطم التمساح مليان أسنان مخروطية، وعظام ذيل عريضة للسباحة. اتلقت في الواحات البحرية بمصر!",
        clueEn: "Tall back vertebrae that held a huge sail, a long narrow crocodile-like snout full of cone teeth, and broad tail bones for swimming. Found in Egypt's Bahariya Oasis!",
        factAr: "سبينوصورس أطول ديناصور آكل لحم معروف (حوالي ١٥ مترًا)، وكان بيصطاد السمك في أنهار مصر القديمة وبيعوم بذيله العريض. أول حفرياته اكتشفها العالم الألماني إرنست شترومر في الواحات البحرية سنة ١٩١٢.",
        factEn: "Spinosaurus is the longest known meat-eating dinosaur (about 15 metres); it hunted fish in ancient Egypt's rivers and swam with its broad tail. Its first fossils were found by German scientist Ernst Stromer in Bahariya Oasis in 1912.",
        icon: "fish",
      },
      {
        id: "trex", nameAr: "تيرانوصورس ريكس", nameEn: "Tyrannosaurus rex", latin: "Tyrannosaurus rex",
        ageAr: "عاش قبل ٦٨ – ٦٦ مليون سنة", ageEn: "Lived 68 – 66 million years ago",
        clueAr: "جمجمة ضخمة طولها متر ونص، وأسنان سميكة بحجم الموزة، وذراعين صغيرين جدًا بصابعين بس، ورجلين خلفيتين عملاقتين.",
        clueEn: "A giant skull a metre and a half long, thick banana-sized teeth, tiny two-fingered arms, and enormous hind legs.",
        factAr: "عضة التي ريكس أقوى عضة لأي حيوان بري معروف — كانت تقدر تسحق العضم. وهو من آخر الديناصورات غير الطائرة: عاش قبل انقراضها بملايين قليلة من السنين.",
        factEn: "T. rex had the strongest bite of any known land animal — it could crush bone. It was among the last non-bird dinosaurs, living just a few million years before they vanished.",
        icon: "bone",
      },
    ],
  },
  {
    id: "jurassic",
    nameAr: "الجوراسي المتأخر", nameEn: "Late Jurassic",
    ageAr: "قبل ١٦٣ – ١٤٥ مليون سنة", ageEn: "163 – 145 million years ago",
    color: "#a9714b", dark: true,
    fossils: [
      {
        id: "brachiosaurus", nameAr: "براكيوصورس", nameEn: "Brachiosaurus", latin: "Brachiosaurus altithorax",
        ageAr: "عاش قبل ١٥٤ – ١٥٠ مليون سنة", ageEn: "Lived 154 – 150 million years ago",
        clueAr: "عظام أرجل أمامية أطول من الخلفية، وفقرات رقبة عملاقة، وجمجمة صغيرة بفتحات أنف فوق عينيها. طوله حوالي ٢٢ مترًا.",
        clueEn: "Front-leg bones longer than the back legs, giant neck vertebrae, and a small skull with nostrils above its eyes. About 22 metres long.",
        factAr: "اسم براكيوصورس معناه «سحلية الذراع» لأن رجليه الأماميتين أطول من الخلفيتين، فجسمه مايل لفوق زي الزرافة — وده خلاه يوصل لأوراق الشجر العالية اللي محدش غيره يطولها.",
        factEn: "Brachiosaurus means “arm lizard” because its front legs are longer than its back legs, tilting its body up like a giraffe's — letting it reach high leaves no other dinosaur could.",
        icon: "leaf",
      },
      {
        id: "archaeopteryx", nameAr: "الأركيوبتركس", nameEn: "Archaeopteryx", latin: "Archaeopteryx lithographica",
        ageAr: "عاش قبل حوالي ١٥٠ مليون سنة", ageEn: "Lived about 150 million years ago",
        clueAr: "هيكل صغير بحجم الغراب، حوالين عظامه طبعة ريش أجنحة وذيل واضحة في الحجر، لكن عنده أسنان ومخالب في جناحيه وذيل عظمي طويل.",
        clueEn: "A crow-sized skeleton with clear feather prints of wings and tail in the stone — yet it has teeth, claws on its wings and a long bony tail.",
        factAr: "الأركيوبتركس أشهر «حلقة وصل» في علم الحفريات: ريش وجناحين زي الطيور، وأسنان ومخالب وذيل عظمي زي الديناصورات — دليل حي إن الطيور أصلها ديناصورات.",
        factEn: "Archaeopteryx is paleontology's most famous “missing link”: feathers and wings like a bird, teeth, claws and a bony tail like a dinosaur — living proof that birds come from dinosaurs.",
        icon: "bird",
      },
    ],
  },
  {
    id: "triassic",
    nameAr: "الترياسي المتأخر", nameEn: "Late Triassic",
    ageAr: "قبل ٢٣٧ – ٢٠١ مليون سنة", ageEn: "237 – 201 million years ago",
    color: "#8a5a44", dark: true,
    fossils: [
      {
        id: "eoraptor", nameAr: "إيورابتور", nameEn: "Eoraptor", latin: "Eoraptor lunensis",
        ageAr: "عاش قبل حوالي ٢٣١ مليون سنة", ageEn: "Lived about 231 million years ago",
        clueAr: "هيكل ديناصور صغير طوله متر واحد بس، واقف على رجلين، وأسنانه خليط: قدام حادة للحم وورا ورقية للنبات.",
        clueEn: "A tiny dinosaur skeleton only one metre long, standing on two legs, with mixed teeth: sharp meat teeth in front, leaf-shaped plant teeth behind.",
        factAr: "إيورابتور من أوائل الديناصورات على الأرض — اسمه معناه «لص الفجر». الديناصورات بدأت صغيرة وخفيفة، وبعد ملايين السنين بقت عمالقة الكوكب.",
        factEn: "Eoraptor is one of the very first dinosaurs on Earth — its name means “dawn thief”. Dinosaurs started small and light, and only millions of years later became the planet's giants.",
        icon: "foot",
      },
      {
        id: "coelophysis", nameAr: "كويلوفيسيس", nameEn: "Coelophysis", latin: "Coelophysis bauri",
        ageAr: "عاش قبل ٢١٥ – ٢٠٨ مليون سنة", ageEn: "Lived 215 – 208 million years ago",
        clueAr: "عظام رفيعة مجوفة من جوه، ورقبة طويلة على شكل حرف S، وجمجمة ضيقة بأسنان صغيرة حادة. اتلقى منه مئات الهياكل مع بعض في مكان واحد.",
        clueEn: "Slender hollow bones, a long S-shaped neck, and a narrow skull with small sharp teeth. Hundreds of its skeletons were found together in one place.",
        factAr: "اسم كويلوفيسيس معناه «الشكل المجوف» لأن عظامه فاضية من جوه زي عظام الطيور. كان صيادًا سريعًا رشيقًا، وغالبًا عاش واصطاد في جماعات.",
        factEn: "Coelophysis means “hollow form” because its bones are hollow inside, like a bird's. It was a fast, agile hunter that probably lived and hunted in groups.",
        icon: "foot",
      },
    ],
  },
  {
    id: "devonian",
    nameAr: "الديفوني — عصر الأسماك", nameEn: "Devonian — Age of Fishes",
    ageAr: "قبل ٤١٩ – ٣٥٩ مليون سنة", ageEn: "419 – 359 million years ago",
    color: "#6e4a3a", dark: true,
    fossils: [
      {
        id: "tiktaalik", nameAr: "تيكتاليك", nameEn: "Tiktaalik", latin: "Tiktaalik roseae",
        ageAr: "عاش قبل حوالي ٣٧٥ مليون سنة", ageEn: "Lived about 375 million years ago",
        clueAr: "سمكة بزعانف فيها عظام كتف وكوع ورسغ زي دراع الإنسان، ورأس مسطح بعيون فوقه ورقبة بتتحرك. اتلقت في جزر القطب الشمالي بكندا.",
        clueEn: "A fish whose fins contain shoulder, elbow and wrist bones like a human arm, with a flat head, eyes on top and a movable neck. Found on Canada's Arctic islands.",
        factAr: "تيكتاليك حلقة وصل بين السمك وحيوانات اليابسة: كان يقدر يسند نفسه بزعانفه القوية في المية الضحلة ويرفع راسه بره المية. منه ومن أقاربه جت كل الحيوانات البرية — ومنها إحنا.",
        factEn: "Tiktaalik is a link between fish and land animals: it could prop itself up on strong fins in shallow water and lift its head out. From it and its relatives came every land animal — including us.",
        icon: "fish",
      },
      {
        id: "dunkleosteus", nameAr: "دونكليوستيوس", nameEn: "Dunkleosteus", latin: "Dunkleosteus terrelli",
        ageAr: "عاش قبل ٣٨٢ – ٣٥٨ مليون سنة", ageEn: "Lived 382 – 358 million years ago",
        clueAr: "درع عظمي ضخم بيغطي الرأس والصدر، وفكوك مش أسنان بل صفائح عظمية حادة زي المقص. طوله وصل ٦ أمتار.",
        clueEn: "A massive bony shield covering head and chest, and jaws made not of teeth but of sharp bone plates like scissors. It reached 6 metres long.",
        factAr: "الدونكليوستيوس كان ملك بحار الديفوني: عضته من أقوى العضات في تاريخ الحيوانات، وكان بيقطع فريسته — حتى القروش — بصفائح فكه العظمية اللي بتتسن بنفسها.",
        factEn: "Dunkleosteus ruled the Devonian seas: its bite was among the strongest in animal history, slicing prey — even sharks — with self-sharpening bone jaw plates.",
        icon: "fish",
      },
    ],
  },
  {
    id: "cambrian",
    nameAr: "الكمبري", nameEn: "Cambrian",
    ageAr: "قبل ٥٤١ – ٤٨٥ مليون سنة", ageEn: "541 – 485 million years ago",
    color: "#4e362e", dark: true,
    fossils: [
      {
        id: "trilobite", nameAr: "ثلاثي الفصوص (تريلوبيت)", nameEn: "Trilobite", latin: "Trilobita",
        ageAr: "ظهر قبل حوالي ٥٢١ مليون سنة", ageEn: "Appeared about 521 million years ago",
        clueAr: "درع بيضاوي مقسم طوليًا لثلاثة فصوص واضحة، وحلقات مفصلية كتير، وعيون مركبة من بلورات حجرية.",
        clueEn: "An oval shield divided lengthwise into three clear lobes, many jointed segments, and compound eyes made of stone crystals.",
        factAr: "التريلوبيتات عاشت في البحار أكثر من ٢٧٠ مليون سنة — أطول من عمر الديناصورات كلها! وعيونها كانت مصنوعة من بلورات الكالسيت، فاتحفظت في الحجر زي ما هي. وهي «حفرية دالة» بتساعد العلماء يعرفوا عمر الطبقة.",
        factEn: "Trilobites lived in the seas for over 270 million years — longer than all the dinosaurs! Their eyes were made of calcite crystals, so they fossilised exactly as they were. They are “index fossils” that help scientists date a layer.",
        icon: "shell",
      },
      {
        id: "anomalocaris", nameAr: "أنومالوكاريس", nameEn: "Anomalocaris", latin: "Anomalocaris canadensis",
        ageAr: "عاش قبل حوالي ٥٢٠ مليون سنة", ageEn: "Lived about 520 million years ago",
        clueAr: "زوائد أمامية مفصلية شبه مخالب الجمبري، وعيون مركبة ضخمة على سيقان، وفم دائري بصفائح. طوله وصل متر كامل.",
        clueEn: "Jointed front appendages like shrimp claws, huge compound eyes on stalks, and a circular plated mouth. It reached a full metre long.",
        factAr: "الأنومالوكاريس كان أول مفترس عملاق في تاريخ الأرض، واسمه معناه «الجمبري الغريب» — لأن العلماء لقوا أجزاءه متفرقة وافتكروها حيوانات مختلفة، لحد ما اكتشفوا إنها كلها حيوان واحد!",
        factEn: "Anomalocaris was Earth's first giant predator; its name means “strange shrimp” — because scientists found its parts separately and thought they were different animals, until they realised it was all one creature!",
        icon: "bug",
      },
    ],
  },
];

const ALL_FOSSILS: Fossil[] = LAYERS.flatMap((l) => l.fossils);
const layerOf = (fossilId: string): Layer => LAYERS.find((l) => l.fossils.some((f) => f.id === fossilId)) ?? LAYERS[0]!;
const fossilById = (id: string): Fossil => ALL_FOSSILS.find((f) => f.id === id) ?? ALL_FOSSILS[0]!;

function FossilGlyph({ icon, className }: { icon: FossilIcon; className?: string }) {
  const cls = className ?? "h-6 w-6";
  switch (icon) {
    case "paw": return <PawPrint className={cls} />;
    case "cat": return <Cat className={cls} />;
    case "leaf": return <Leaf className={cls} />;
    case "bird": return <Bird className={cls} />;
    case "foot": return <Footprints className={cls} />;
    case "fish": return <Fish className={cls} />;
    case "shell": return <Shell className={cls} />;
    case "bug": return <Bug className={cls} />;
    default: return <Bone className={cls} />;
  }
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface FossilStore {
  collected: string[]; // identified fossil ids
  layersDug: string[]; // layer ids dug in at least once
  totalDigs: number;
  firstTry: number; // perfect first-try identifications
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-fossils-v1";
const EMPTY_STORE: FossilStore = { collected: [], layersDug: [], totalDigs: 0, firstTry: 0, cardsRead: [], quizBest: 0 };

function loadStore(): FossilStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<FossilStore>;
    const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return {
      collected: strArr(parsed.collected),
      layersDug: strArr(parsed.layersDug),
      totalDigs: typeof parsed.totalDigs === "number" ? parsed.totalDigs : 0,
      firstTry: typeof parsed.firstTry === "number" ? parsed.firstTry : 0,
      cardsRead: Array.isArray(parsed.cardsRead) ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: FossilStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: FossilStore) => boolean; progress: (s: FossilStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "layers3", ar: "احفر في ٣ طبقات صخرية مختلفة", en: "Dig in 3 different rock layers",
    done: (s) => s.layersDug.length >= 3, progress: (s) => `${Math.min(s.layersDug.length, 3)}/3`,
  },
  {
    id: "identify4", ar: "حدّد ٤ حفريات وضمّها لمجموعتك", en: "Identify 4 fossils into your collection",
    done: (s) => s.collected.length >= 4, progress: (s) => `${Math.min(s.collected.length, 4)}/4`,
  },
  {
    id: "spino", ar: "اكتشف سبينوصورس مصر من الواحات البحرية", en: "Discover Egypt's Spinosaurus from Bahariya",
    done: (s) => s.collected.includes("spinosaurus"), progress: (s) => (s.collected.includes("spinosaurus") ? "1/1" : "0/1"),
  },
  {
    id: "firsttry3", ar: "حدّد ٣ حفريات صح من أول محاولة (النوع والعصر)", en: "Identify 3 fossils perfectly first try (species and age)",
    done: (s) => s.firstTry >= 3, progress: (s) => `${Math.min(s.firstTry, 3)}/3`,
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
// Stations 1+2 — the strata column and the dig site with its
// identification step.
// ------------------------------------------------------------------
type Cell = { kind: "rock" } | { kind: "part"; fossilId: string };
interface Board { cells: Cell[]; dug: number[] }

function makeBoard(layer: Layer): Board {
  const cells: Cell[] = [];
  for (const f of layer.fossils) for (let i = 0; i < 3; i++) cells.push({ kind: "part", fossilId: f.id });
  for (let i = 0; i < 6; i++) cells.push({ kind: "rock" });
  return { cells: shuffle(cells), dug: [] };
}

function DigSite({ lang, collected, onDig, onCollect }: {
  lang: Lang;
  collected: string[];
  onDig: (layerId: string) => void;
  onCollect: (fossilId: string, perfect: boolean) => void;
}) {
  const [layerId, setLayerId] = useState("cretaceous");
  const [boards, setBoards] = useState<Record<string, Board>>(() => ({ cretaceous: makeBoard(layerOf("spinosaurus")) }));
  const [lastFound, setLastFound] = useState<string | null>(null);
  const layer = LAYERS.find((l) => l.id === layerId) ?? LAYERS[0]!;
  const board = boards[layerId] ?? makeBoard(layer);

  const selectLayer = (id: string) => {
    setLayerId(id);
    setLastFound(null);
    setBoards((prev) => (prev[id] ? prev : { ...prev, [id]: makeBoard(LAYERS.find((l) => l.id === id) ?? LAYERS[0]!) }));
  };

  const partsFound = (fossilId: string) =>
    board.dug.filter((i) => {
      const c = board.cells[i];
      return c?.kind === "part" && c.fossilId === fossilId;
    }).length;

  // A fossil with all three parts out and not yet identified waits
  // for its identification (species, then age) before collecting.
  const pending = layer.fossils.find((f) => partsFound(f.id) >= 3 && !collected.includes(f.id)) ?? null;

  const dig = (i: number) => {
    if (board.dug.includes(i)) return;
    setBoards((prev) => {
      const b = prev[layerId] ?? board;
      return { ...prev, [layerId]: { ...b, dug: [...b.dug, i] } };
    });
    onDig(layerId);
  };

  const newDig = () => {
    setBoards((prev) => ({ ...prev, [layerId]: makeBoard(layer) }));
    setLastFound(null);
  };

  return (
    <>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Layers className="h-5 w-5 text-accent" />
          {L(lang, "طبقات الأرض — اختار طبقة تحفر فيها", "Earth's layers — pick a layer to dig")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "الصخور الرسوبية بتتراكم طبقة فوق طبقة: اللي فوق أحدث، وكل ما تنزل لتحت ترجع بالزمن لورا. اضغط أي طبقة عشان تحفر فيها وتدور على حفرياتها:",
            "Sedimentary rock piles up layer upon layer: the top is the youngest, and the deeper you go, the further back in time you travel. Tap a layer to dig in it for its fossils:")}
        </p>
        <div className="mt-3 flex gap-2">
          <div className="flex flex-col items-center justify-between py-1 text-[11px] font-black text-dim" aria-hidden="true">
            <span>{L(lang, "أحدث", "youngest")}</span>
            <span className="my-1 w-px flex-1" style={{ background: "var(--border)" }} />
            <span>{L(lang, "أقدم", "oldest")}</span>
          </div>
          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-line">
            {LAYERS.map((l) => {
              const found = l.fossils.filter((f) => collected.includes(f.id)).length;
              const selected = l.id === layerId;
              return (
                <button key={l.id} type="button" onClick={() => selectLayer(l.id)} aria-pressed={selected}
                  className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-start"
                  style={{
                    background: l.color,
                    color: l.dark ? "#fff" : "#3a2c1c",
                    boxShadow: selected ? "inset 0 0 0 3px var(--accent)" : undefined,
                  }}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-black">{L(lang, l.nameAr, l.nameEn)}</span>
                    <span className="block text-xs font-bold opacity-85">{L(lang, l.ageAr, l.ageEn)}</span>
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 font-display text-xs font-black"
                    style={{ background: "rgba(0,0,0,0.18)", color: "#fff" }}>
                    {fmtNum(lang, found)}/{fmtNum(lang, 2)} {L(lang, "حفرية", "fossils")}
                  </span>
                  {selected && <Pickaxe className="h-5 w-5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Shovel className="h-5 w-5 text-accent" />
          {L(lang, `موقع الحفر — ${layer.nameAr}`, `Dig site — ${layer.nameEn}`)}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "في الطبقة دي حفريتين مدفونين، كل واحدة ٣ أجزاء عظمية مخبية بين الصخور. اضغط المربعات عشان تحفر بالفرشاة والمجرفة — ولما تطلع أجزاء حفرية كاملة، حدّد نوعها وعصرها عشان تنضم لمجموعتك:",
            "Two fossils are buried in this layer, each in three bone parts hidden among the rocks. Tap squares to dig with brush and shovel — and when a fossil's parts are all out, identify its species and its age to add it to your collection:")}
        </p>

        <div className="mt-3 grid grid-cols-4 gap-1.5" role="group"
          aria-label={L(lang, `مربعات الحفر في طبقة ${layer.nameAr}`, `Dig squares in the ${layer.nameEn} layer`)}>
          {board.cells.map((cell, i) => {
            const isDug = board.dug.includes(i);
            const isPart = cell.kind === "part";
            return (
              <button key={i} type="button" onClick={() => dig(i)} disabled={isDug}
                aria-label={isDug
                  ? isPart
                    ? L(lang, `المربع ${fmtNum(lang, i + 1)}: جزء عظمي من حفرية`, `Square ${i + 1}: a fossil bone part`)
                    : L(lang, `المربع ${fmtNum(lang, i + 1)}: صخر فاضي`, `Square ${i + 1}: empty rock`)
                  : L(lang, `احفر المربع ${fmtNum(lang, i + 1)}`, `Dig square ${i + 1}`)}
                className="flex aspect-square items-center justify-center rounded-xl border"
                style={isDug
                  ? isPart
                    ? { background: "var(--gold-soft)", borderColor: "var(--gold)", color: "var(--gold)" }
                    : { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--dim)" }
                  : { background: layer.color, borderColor: "rgba(0,0,0,0.15)", color: layer.dark ? "rgba(255,255,255,0.75)" : "rgba(58,44,28,0.6)" }}>
                {isDug
                  ? isPart
                    ? <Bone className="pop-in h-6 w-6" aria-hidden="true" />
                    : <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--dim)" }} aria-hidden="true" />
                  : <Pickaxe className="h-5 w-5 opacity-70" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {layer.fossils.map((f, idx) => {
            const parts = partsFound(f.id);
            const got = collected.includes(f.id);
            return (
              <div key={f.id} className="rounded-2xl border border-line px-3.5 py-2.5">
                <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                  {got
                    ? <><FossilGlyph icon={f.icon} className="h-5 w-5 shrink-0 text-accent" /> {L(lang, f.nameAr, f.nameEn)} <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} /></>
                    : <>{L(lang, idx === 0 ? "الحفرية الأولى" : "الحفرية الثانية", idx === 0 ? "First fossil" : "Second fossil")} — {L(lang, "لسه مجهولة", "still unknown")}</>}
                  <span className="ms-auto shrink-0 text-xs font-black text-dim">
                    {fmtNum(lang, parts)}/{fmtNum(lang, 3)} {L(lang, "أجزاء", "parts")}
                  </span>
                </p>
                {parts > 0 && !got && (
                  <p className="pop-in mt-1 text-sm leading-relaxed text-dim">
                    <span className="font-bold text-ink">{L(lang, "الأدلة: ", "Evidence: ")}</span>
                    {L(lang, f.clueAr, f.clueEn)}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {pending && (
          <IdentifyPanel key={pending.id} lang={lang} fossil={pending}
            onDone={(perfect) => { onCollect(pending.id, perfect); setLastFound(pending.id); }} />
        )}

        {lastFound && !pending && (
          <div className="pop-in mt-3 rounded-2xl p-3.5" style={{ background: "var(--good-soft)" }} role="status">
            <p className="flex items-center gap-2 font-display text-base font-black text-ink">
              <FossilGlyph icon={fossilById(lastFound).icon} className="h-6 w-6 shrink-0 text-accent" />
              {L(lang, `اكتشفت: ${fossilById(lastFound).nameAr}!`, `You discovered: ${fossilById(lastFound).nameEn}!`)}
            </p>
            <p className="mt-1 text-sm font-bold text-dim">
              <span dir="ltr">{fossilById(lastFound).latin}</span> · {L(lang, fossilById(lastFound).ageAr, fossilById(lastFound).ageEn)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{L(lang, fossilById(lastFound).factAr, fossilById(lastFound).factEn)}</p>
          </div>
        )}

        <button type="button" onClick={newDig}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line px-4 font-display text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" />
          {L(lang, "حفر جديد في نفس الطبقة (أماكن مختلفة)", "New dig in this layer (new hiding places)")}
        </button>
      </section>
    </>
  );
}

/** Species first, then age — both must be right to collect. */
function IdentifyPanel({ lang, fossil, onDone }: {
  lang: Lang;
  fossil: Fossil;
  onDone: (perfect: boolean) => void;
}) {
  const [step, setStep] = useState<"species" | "period">("species");
  const [wrong, setWrong] = useState<string[]>([]);
  const perfectRef = useRef(true);

  const speciesOptions = useMemo(
    () => shuffle([fossil, ...shuffle(ALL_FOSSILS.filter((f) => f.id !== fossil.id)).slice(0, 2)]),
    [fossil],
  );
  const homeLayer = layerOf(fossil.id);
  const periodOptions = useMemo(
    () => shuffle([homeLayer, ...shuffle(LAYERS.filter((l) => l.id !== homeLayer.id)).slice(0, 2)]),
    [homeLayer],
  );

  const pickSpecies = (id: string) => {
    if (id === fossil.id) {
      setStep("period");
      setWrong([]);
    } else {
      perfectRef.current = false;
      setWrong((w) => (w.includes(id) ? w : [...w, id]));
    }
  };
  const pickPeriod = (id: string) => {
    if (id === homeLayer.id) {
      onDone(perfectRef.current);
    } else {
      perfectRef.current = false;
      setWrong((w) => (w.includes(id) ? w : [...w, id]));
    }
  };

  return (
    <div className="pop-in mt-3 rounded-2xl border-2 p-3.5" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }} role="group"
      aria-label={L(lang, "تحديد الحفرية المكتشفة", "Identify the discovered fossil")}>
      <p className="font-display text-base font-black text-ink">
        {step === "species"
          ? L(lang, "طلعت الأجزاء الثلاثة! دي حفرية إيه؟", "All three parts are out! Which fossil is this?")
          : L(lang, "صح! ودلوقتي: عاشت في أي عصر؟", "Correct! Now: in which age did it live?")}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {step === "species"
          ? L(lang, fossil.clueAr, fossil.clueEn)
          : L(lang, `فكر في الطبقة اللي حفرت فيها (${homeLayer.nameAr}) — عمر الحفرية هو عمر طبقتها.`,
              `Think about the layer you dug in (${homeLayer.nameEn}) — a fossil's age is its layer's age.`)}
      </p>
      <div className="mt-2.5 grid gap-2">
        {step === "species"
          ? speciesOptions.map((f) => {
              const isWrong = wrong.includes(f.id);
              return (
                <button key={f.id} type="button" onClick={() => pickSpecies(f.id)} disabled={isWrong}
                  className="flex min-h-12 items-center gap-2 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink disabled:opacity-60"
                  style={{
                    borderColor: isWrong ? "var(--bad)" : "var(--border)",
                    background: isWrong ? "var(--bad-soft)" : "var(--surface)",
                  }}>
                  <FossilGlyph icon={f.icon} className="h-5 w-5 shrink-0 text-accent" />
                  <span className="flex-1">{L(lang, f.nameAr, f.nameEn)}</span>
                  {isWrong && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })
          : periodOptions.map((l) => {
              const isWrong = wrong.includes(l.id);
              return (
                <button key={l.id} type="button" onClick={() => pickPeriod(l.id)} disabled={isWrong}
                  className="flex min-h-12 items-center gap-2 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink disabled:opacity-60"
                  style={{
                    borderColor: isWrong ? "var(--bad)" : "var(--border)",
                    background: isWrong ? "var(--bad-soft)" : "var(--surface)",
                  }}>
                  <span className="h-4 w-4 shrink-0 rounded" style={{ background: l.color, border: "1px solid var(--border)" }} aria-hidden="true" />
                  <span className="flex-1">{L(lang, l.nameAr, l.nameEn)}<span className="block text-xs font-bold text-dim">{L(lang, l.ageAr, l.ageEn)}</span></span>
                  {isWrong && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
      </div>
      {wrong.length > 0 && (
        <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="status">
          {L(lang, "مش دي — راجع الأدلة وحاول تاني.", "Not that one — check the evidence and try again.")}
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Station 3 — the collection shelf.
// ------------------------------------------------------------------
function CollectionShelf({ lang, collected }: { lang: Lang; collected: string[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? fossilById(openId) : null;
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Bone className="h-5 w-5 text-accent" />
        {L(lang, "مجموعة الحفريات", "Fossil collection")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, collected.length)}/{fmtNum(lang, ALL_FOSSILS.length)}</span>
      </h2>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {LAYERS.flatMap((l) => l.fossils.map((f) => {
          const got = collected.includes(f.id);
          return (
            <button key={f.id} type="button" disabled={!got}
              onClick={() => setOpenId(openId === f.id ? null : f.id)}
              aria-label={got
                ? L(lang, `${f.nameAr} — ${f.ageAr}`, `${f.nameEn} — ${f.ageEn}`)
                : L(lang, `حفرية مجهولة في طبقة ${l.nameAr}`, `Unknown fossil in the ${l.nameEn} layer`)}
              aria-pressed={openId === f.id}
              className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-center"
              style={{
                borderColor: openId === f.id ? "var(--accent)" : "var(--border)",
                background: got ? "var(--accent-soft)" : "var(--surface-2)",
                color: got ? "var(--ink)" : "var(--dim)",
              }}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full" style={{ background: l.color, color: l.dark ? "#fff" : "#3a2c1c" }}>
                {got ? <FossilGlyph icon={f.icon} className="h-5 w-5" /> : <span className="font-display text-base font-black" aria-hidden="true">؟</span>}
              </span>
              <span className="font-display text-xs font-bold leading-tight">
                {got ? L(lang, f.nameAr, f.nameEn) : L(lang, "مجهولة", "Unknown")}
              </span>
              <span className="text-[11px] font-bold leading-tight text-dim">{L(lang, l.nameAr, l.nameEn)}</span>
            </button>
          );
        }))}
      </div>
      {open && collected.includes(open.id) && (
        <div className="pop-in mt-3 rounded-2xl p-3.5" style={{ background: "var(--accent-soft)" }} role="status">
          <p className="font-display text-base font-black text-ink">
            {L(lang, open.nameAr, open.nameEn)} <span className="text-sm font-bold text-dim" dir="ltr">({open.latin})</span>
          </p>
          <p className="mt-0.5 text-sm font-bold text-dim">{L(lang, open.ageAr, open.ageEn)} · {L(lang, layerOf(open.id).nameAr, layerOf(open.id).nameEn)}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink">{L(lang, open.factAr, open.factEn)}</p>
        </div>
      )}
      {collected.length === ALL_FOSSILS.length && (
        <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
          <Trophy className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, "المجموعة كاملة! ١٢ حفرية من ٦ عصور — من التريلوبيت للماموث.", "The collection is complete! 12 fossils from 6 ages — from trilobite to mammoth.")}
        </p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "إزاي بتتكون الحفرية؟", en: "How does a fossil form?",
    bodyAr: "لما حيوان يموت ويتدفن بسرعة تحت رمل أو طين (في قاع نهر أو بحر)، الرواسب بتغطيه قبل ما يتحلل أو يتاكل. مع ملايين السنين الرواسب بتتصلب وتبقى صخر، والمعادن بتتسرب للعظام وتحل محلها حبة حبة — فتتحول العظمة لحجر بنفس شكلها بالظبط. عشان كده الحفريات نادرة: أغلب الكائنات بتتحلل وتختفي من غير أثر.",
    bodyEn: "When an animal dies and is buried quickly under sand or mud (on a river or sea bed), sediment covers it before it rots or is eaten. Over millions of years the sediment hardens into rock, and minerals seep into the bones replacing them bit by bit — turning bone into stone in exactly the same shape. That is why fossils are rare: most creatures decay and vanish without a trace.",
  },
  {
    ar: "مبدأ التراكب: الأعمق أقدم", en: "Superposition: deeper means older",
    bodyAr: "الطبقات الرسوبية بتترسب فوق بعضها زي صفحات كتاب بيتكتب من تحت لفوق: الطبقة اللي تحت اتكونت الأول فهي الأقدم، واللي فوقها أحدث. عشان كده حفرية التريلوبيت في الطبقة الكمبرية العميقة أقدم بكتير من الماموث في طبقة العصر الجليدي القريبة من السطح. ده اسمه التأريخ النسبي: نعرف مين أقدم من مين حتى لو ما عرفناش الرقم بالظبط.",
    bodyEn: "Sedimentary layers settle on top of each other like the pages of a book written from the bottom up: the lowest layer formed first, so it is the oldest, and the one above it is younger. That is why a trilobite in the deep Cambrian layer is far older than a mammoth near the surface. This is relative dating: knowing what is older than what, even without an exact number.",
  },
  {
    ar: "التأريخ المطلق والكربون-١٤", en: "Absolute dating and carbon-14",
    bodyAr: "عشان نعرف عمر الحفرية بالأرقام، العلماء بيقيسوا عناصر مشعة بتتحلل بمعدل ثابت زي ساعة. الكربون-١٤ بيصلح للبقايا الحديثة بس (لحد حوالي ٥٠ ألف سنة) لأنه بيتحلل بسرعة — ينفع للماموث وما ينفعش للديناصور. الحفريات الأقدم بتتأرخ من الصخور البركانية اللي حواليها بعناصر أبطأ زي اليورانيوم والبوتاسيوم، ودي بتوصل لملايين ومليارات السنين.",
    bodyEn: "To get a fossil's age in numbers, scientists measure radioactive elements that decay at a steady rate, like a clock. Carbon-14 works only for recent remains (up to about 50,000 years) because it decays fast — fine for a mammoth, useless for a dinosaur. Older fossils are dated from the volcanic rocks around them with slower elements like uranium and potassium, reaching millions and billions of years.",
  },
  {
    ar: "ديناصورات مصر", en: "Egypt's dinosaurs",
    bodyAr: "مصر كانت من ١٠٠ مليون سنة أرض أنهار وغابات خضراء، وحفرياتها مشهورة عالميًا: سبينوصورس وباراليتيتان العملاق من الواحات البحرية، ومنصوراصورس (اكتُشف قرب المنصورة سنة ٢٠١٨ وعمره حوالي ٨٠ مليون سنة) — ديناصور عاشب بحجم فيل، وهو من أكمل هياكل الديناصورات اللي اتلقت في أفريقيا من عصره. ووادي الحيتان في الفيوم فيه حيتان بأرجل عمرها ٤٠ مليون سنة!",
    bodyEn: "A hundred million years ago Egypt was a land of rivers and green forests, and its fossils are world-famous: Spinosaurus and the giant Paralititan from Bahariya Oasis, and Mansourasaurus (found near Mansoura in 2018, about 80 million years old) — an elephant-sized plant eater and one of the most complete African dinosaur skeletons of its age. And Wadi El Hitan in Fayoum holds whales with legs, 40 million years old!",
  },
  {
    ar: "انقراض الديناصورات قبل ٦٦ مليون سنة", en: "The dinosaur extinction 66 million years ago",
    bodyAr: "في نهاية العصر الطباشيري، كويكب عرضه حوالي ١٠ كم ضرب الأرض عند شبه جزيرة يوكاتان بالمكسيك. الغبار حجب الشمس شهور وسنين، فالنباتات ماتت، واللي بياكلها مات، واللي بياكل اللي بياكلها مات — وانقرضت الديناصورات غير الطائرة كلها. لكن فرع صغير منها نجا: الطيور! كل عصفورة بتشوفها النهاردة هي ديناصور حي.",
    bodyEn: "At the end of the Cretaceous, an asteroid about 10 km wide struck Earth at Mexico's Yucatán Peninsula. Dust blocked the sun for months and years, plants died, then the plant-eaters, then their hunters — and every non-bird dinosaur vanished. But one small branch survived: the birds! Every sparrow you see today is a living dinosaur.",
  },
  {
    ar: "الحفريات الدالة", en: "Index fossils",
    bodyAr: "بعض الكائنات عاشت فترة قصيرة نسبيًا وانتشرت في بحار العالم كله، زي أنواع معينة من التريلوبيتات والأمونيتات. لو لقينا حفريتها في طبقة في مصر ونفسها في طبقة في أمريكا، نعرف إن الطبقتين من نفس العمر — عشان كده اسمها «حفرية دالة»: بتدل على عمر الصخر اللي هي فيه زي ختم التاريخ على الجواب.",
    bodyEn: "Some creatures lived for a relatively short time yet spread through all the world's seas, like certain trilobites and ammonites. If we find their fossil in a layer in Egypt and the same one in America, we know the two layers are the same age — that is why they are called index fossils: they stamp the rock's date like a postmark on a letter.",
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
// Station 5 — the final quiz (8 questions generated from the
// layer/fossil data above, so ages are never typed twice).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const pickFrom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };

  // 1) Which period did a random fossil live in?
  {
    const f = pickFrom(ALL_FOSSILS);
    const home = layerOf(f.id);
    const wrongs = shuffle(LAYERS.filter((l) => l.id !== home.id)).map((l) => ({ ar: l.nameAr, en: l.nameEn }));
    const { options, answer } = withAnswer({ ar: home.nameAr, en: home.nameEn }, wrongs);
    qs.push({
      textAr: `${f.nameAr} عاش في أي عصر؟`,
      textEn: `In which age did ${f.nameEn} live?`,
      options, answer,
    });
  }
  // 2) Which of two fossils from different layers is older?
  {
    const a = pickFrom(ALL_FOSSILS);
    const others = ALL_FOSSILS.filter((f) => layerOf(f.id).id !== layerOf(a.id).id);
    const b = pickFrom(others);
    const older = LAYERS.indexOf(layerOf(a.id)) > LAYERS.indexOf(layerOf(b.id)) ? a : b;
    const { options, answer } = withAnswer(
      { ar: older.nameAr, en: older.nameEn },
      [
        { ar: (older === a ? b : a).nameAr, en: (older === a ? b : a).nameEn },
        { ar: "عاشا في نفس الوقت بالظبط", en: "They lived at exactly the same time" },
        { ar: "لا يمكن معرفة ذلك من الحفريات", en: "It cannot be known from fossils" },
      ],
    );
    qs.push({
      textAr: `أيهما أقدم: ${a.nameAr} أم ${b.nameAr}؟`,
      textEn: `Which is older: ${a.nameEn} or ${b.nameEn}?`,
      options, answer,
    });
  }
  // 3) Superposition.
  {
    const { options, answer } = withAnswer(
      { ar: "الطبقة الأعمق هي الأقدم", en: "The deeper layer is the older one" },
      [
        { ar: "الطبقة الأعمق هي الأحدث", en: "The deeper layer is the younger one" },
        { ar: "كل الطبقات من نفس العمر", en: "All layers are the same age" },
        { ar: "العمق مالوش علاقة بالعمر", en: "Depth has nothing to do with age" },
      ],
    );
    qs.push({
      textAr: "في طبقات الصخور الرسوبية، إيه العلاقة بين العمق والعمر؟",
      textEn: "In sedimentary rock layers, how are depth and age related?",
      options, answer,
    });
  }
  // 4) The extinction date.
  {
    const { options, answer } = withAnswer(
      { ar: "قبل ٦٦ مليون سنة", en: "66 million years ago" },
      [
        { ar: "قبل ٦٦ ألف سنة", en: "66 thousand years ago" },
        { ar: "قبل ٢٣٠ مليون سنة", en: "230 million years ago" },
        { ar: "قبل ٥٤١ مليون سنة", en: "541 million years ago" },
      ],
    );
    qs.push({
      textAr: "الديناصورات غير الطائرة انقرضت إمتى؟",
      textEn: "When did the non-bird dinosaurs go extinct?",
      options, answer,
    });
  }
  // 5) Egypt's dinosaur.
  {
    const spino = fossilById("spinosaurus");
    const wrongs = shuffle(ALL_FOSSILS.filter((f) => f.id !== "spinosaurus")).map((f) => ({ ar: f.nameAr, en: f.nameEn }));
    const { options, answer } = withAnswer({ ar: spino.nameAr, en: spino.nameEn }, wrongs);
    qs.push({
      textAr: "أي ديناصور اكتُشفت حفرياته في الواحات البحرية بمصر وكان بيصطاد السمك بشراع على ظهره؟",
      textEn: "Which dinosaur was found in Egypt's Bahariya Oasis and hunted fish with a sail on its back?",
      options, answer,
    });
  }
  // 6) Carbon-14's limit.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ٥٠ ألف سنة", en: "About 50,000 years" },
      [
        { ar: "حوالي ٥٠٠ مليون سنة", en: "About 500 million years" },
        { ar: "حوالي ٦٦ مليون سنة", en: "About 66 million years" },
        { ar: "أي عمر مهما كان قديم", en: "Any age, however old" },
      ],
    );
    qs.push({
      textAr: "التأريخ بالكربون-١٤ بيصلح لبقايا عمرها لحد كام تقريبًا؟",
      textEn: "Carbon-14 dating works for remains up to about what age?",
      options, answer,
    });
  }
  // 7) How a fossil forms.
  {
    const { options, answer } = withAnswer(
      { ar: "يتدفن بسرعة تحت الرواسب والمعادن تحل محل عظامه", en: "It is buried quickly under sediment and minerals replace its bones" },
      [
        { ar: "يتجمد في الجليد دايمًا", en: "It always freezes in ice" },
        { ar: "الشمس بتحوله لحجر", en: "The sun turns it to stone" },
        { ar: "بيتحول لصخر في يوم واحد", en: "It turns to rock in a single day" },
      ],
    );
    qs.push({
      textAr: "الحفرية بتتكون إزاي؟",
      textEn: "How does a fossil form?",
      options, answer,
    });
  }
  // 8) The oldest layer / first dinosaurs.
  {
    const { options, answer } = withAnswer(
      { ar: "الترياسي — قبل حوالي ٢٣٠ مليون سنة", en: "The Triassic — about 230 million years ago" },
      [
        { ar: "الكمبري — قبل ٥٤١ مليون سنة", en: "The Cambrian — 541 million years ago" },
        { ar: "العصر الجليدي — قبل مليوني سنة", en: "The Ice Age — two million years ago" },
        { ar: "الطباشيري — قبل ٦٦ مليون سنة", en: "The Cretaceous — 66 million years ago" },
      ],
    );
    qs.push({
      textAr: "أول الديناصورات ظهرت في أي عصر؟",
      textEn: "In which age did the first dinosaurs appear?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "fossils", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن عصور الحفريات وطبقات الأرض وديناصورات مصر والانقراض الكبير — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on fossil ages, rock layers, Egypt's dinosaurs and the great extinction — every correct answer earns 2 real account points.")}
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
export function FossilDigScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<FossilStore>(() => loadStore());

  const update = (fn: (s: FossilStore) => FossilStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = CHALLENGES.filter((c) => c.done(store)).length;
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Bone className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة الحفريات والديناصورات", "Fossils & Dinosaurs Dig")}</span>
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
            {L(lang, "تحت رجليك كتاب تاريخ مفتوح: طبقات صخر فوق طبقات، وكل طبقة فيها حفريات كائنات عاشت قبل ملايين السنين. احفر في الطبقات الست من العصر الجليدي للكمبري، وطلّع ١٢ حفرية — من سبينوصورس مصر للتريلوبيت — وحدّد نوع كل واحدة وعصرها: ٦ تحديات ووراهم شارة «عالم الحفريات».",
              "Beneath your feet lies an open history book: layer upon layer of rock, each holding fossils of creatures that lived millions of years ago. Dig through six layers from the Ice Age to the Cambrian, unearth 12 fossils — from Egypt's Spinosaurus to the trilobite — and identify each one's species and age: six challenges guard the “Paleontologist” badge.")}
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
              {L(lang, "شارة «عالم الحفريات» — خلّصت التحديات الستة كلها!", "The “Paleontologist” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <DigSite lang={lang} collected={store.collected}
          onDig={(layerId) => update((s) => ({
            ...s,
            totalDigs: s.totalDigs + 1,
            layersDug: s.layersDug.includes(layerId) ? s.layersDug : [...s.layersDug, layerId],
          }))}
          onCollect={(fossilId, perfect) => update((s) => (s.collected.includes(fossilId) ? s : {
            ...s,
            collected: [...s.collected, fossilId],
            firstTry: s.firstTry + (perfect ? 1 : 0),
          }))} />
        <CollectionShelf lang={lang} collected={store.collected} />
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
            <Bone className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "كل حفرية رسالة من الماضي — وكل طبقة صفحة من كتاب الأرض.", "Every fossil is a message from the past — and every layer a page of Earth's book.")}
          </p>
        </section>
      </div>
    </main>
  );
}
