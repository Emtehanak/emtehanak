// محاكاة البراكين والزلازل المتقدمة — the ADVANCED volcano &
// earthquake simulation (queue #8 of 14, 2026-12-06).
//
// An interactive earth-science lab in four stations, a challenges
// & learn-cards station and a points-paying final quiz:
//  1) طبقات الأرض — a tappable cross-section of the Earth (crust,
//     mantle, outer core, inner core) with real thicknesses,
//     temperatures, states and the job each layer does.
//  2) حركة الصفائح — the three plate boundaries (convergent,
//     divergent, transform) on an animated cross-section: drag the
//     time slider forward millions of years and watch mountains
//     rise, a rift widen and new crust form, or stress build along
//     a fault until it snaps.
//  3) البركان — build your own eruption: set the magma's silica
//     (viscosity), gas content and chamber pressure, then erupt and
//     watch whether you get a gentle lava river or a towering
//     explosive column — with the real eruption type and VEI.
//  4) الزلزال — set magnitude, depth and place, trigger the quake
//     and watch the city shake, the seismic waves spread and the
//     real effects (and tsunami risk at sea) unfold.
//  5) التحديات وبطاقات التعلّم — six hands-on challenges measured
//     against the simulation's own models (see every layer, try
//     every boundary, produce three different eruption types,
//     raise a Plinian giant, trigger a tsunami-risk quake, shake
//     the ground five times) and six learn cards.
//  6) الاختبار الختامي — six curriculum questions paying real
//     points through recordChallengeResult (kind "volcano").
// Progress persists on the device (localStorage key
// volcanoquake.v2, migrated from the original simulation's v1
// store); finishing every station (6/6 challenges, 6/6 cards,
// quiz best ≥ 5/6) earns the Volcano & Quake Expert badge. All
// content is built-in curriculum science; nothing is fetched.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Activity, AlertTriangle, ArrowLeftRight, ArrowRight, BadgeCheck, BookOpen, Check,
ChevronLeft, ChevronRight, Flame, Gauge, Home, Layers, Lightbulb, ListChecks,
Moon, Mountain, RotateCcw, ShieldCheck, Sparkles, Sun, Trophy,
Waves, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const LA = (lang: Lang, ar: string[], en: string[]) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1 }).format(n);

// ------------------------------------------------------------------
// 1) Earth layers
// ------------------------------------------------------------------
interface LayerDef {
  id: string;
  nameAr: string; nameEn: string;
  thickAr: string; thickEn: string;
  tempAr: string; tempEn: string;
  stateAr: string; stateEn: string;
  descAr: string; descEn: string;
  factAr: string; factEn: string;
  color: string;
}
const LAYERS: LayerDef[] = [
  {
    id: "crust",
    nameAr: "القشرة الأرضية", nameEn: "Crust",
    thickAr: "٥ – ٧٠ كم", thickEn: "5–70 km",
    tempAr: "حتى ٤٠٠°م", tempEn: "Up to 400°C",
    stateAr: "صلبة — صخور", stateEn: "Solid rock",
    descAr: "الطبقة الرقيقة اللي عايشين عليها: قشرة محيطية رفيعة (حوالي ٧ كم) تحت البحار، وقشرة قارية سميكة (حتى ٧٠ كم) تحت الجبال. مقسّمة لصفائح ضخمة بتتحرك فوق الوشاح.",
    descEn: "The thin skin we live on: thin oceanic crust (~7 km) under the seas and thick continental crust (up to 70 km) under mountains. It is split into huge plates that ride on the mantle.",
    factAr: "لو الأرض تفاحة، القشرة هتكون بسمك قشرتها بالضبط!",
    factEn: "If Earth were an apple, the crust would be exactly as thick as its skin!",
    color: "#b07a45",
  },
  {
    id: "mantle",
    nameAr: "الوشاح (الستار)", nameEn: "Mantle",
    thickAr: "حوالي ٢٩٠٠ كم", thickEn: "About 2,900 km",
    tempAr: "١٠٠٠ – ٣٧٠٠°م", tempEn: "1,000–3,700°C",
    stateAr: "شبه منصهر — بيتدفق ببطء شديد", stateEn: "Semi-molten — flows extremely slowly",
    descAr: "أسمك طبقات الأرض. صخوره سخنة جدًا لدرجة إنها بتتحرك في تيارات حمل بطيئة (بضعة سنتيمترات في السنة) — والتيارات دي هي المحرك اللي بيزقّ الصفائح فوقه وبيسبب البراكين والزلازل.",
    descEn: "Earth's thickest layer. Its rock is so hot it creeps in slow convection currents (a few centimetres a year) — and those currents are the engine that pushes the plates above it and causes volcanoes and earthquakes.",
    factAr: "صخور الوشاح بتتحرك بسرعة نمو أظافرك تقريبًا — لكن على ملايين السنين بتبني جبال وقارات!",
    factEn: "Mantle rock moves about as fast as your fingernails grow — but over millions of years it builds mountains and continents!",
    color: "#e86a2c",
  },
  {
    id: "outer",
    nameAr: "النواة الخارجية", nameEn: "Outer core",
    thickAr: "حوالي ٢٢٠٠ كم", thickEn: "About 2,200 km",
    tempAr: "٤٠٠٠ – ٥٠٠٠°م", tempEn: "4,000–5,000°C",
    stateAr: "سائلة — حديد ونيكل منصهران", stateEn: "Liquid — molten iron & nickel",
    descAr: "بحر ضخم من الحديد والنيكل المنصهرَين. دوران هذا السائل المعدني حوالين النواة الداخلية هو اللي بيولّد المجال المغناطيسي للأرض — الدرع اللي بيحمينا من الرياح الشمسية وبيوجّه البوصلة.",
    descEn: "A vast sea of molten iron and nickel. This liquid metal swirling around the inner core generates Earth's magnetic field — the shield that protects us from the solar wind and points the compass.",
    factAr: "من غير النواة الخارجية السائلة مفيش مجال مغناطيسي، والحياة على السطح كانت هتتعرّض لإشعاع شمسي خطير.",
    factEn: "Without the liquid outer core there would be no magnetic field, and surface life would face dangerous solar radiation.",
    color: "#f2a81b",
  },
  {
    id: "inner",
    nameAr: "النواة الداخلية", nameEn: "Inner core",
    thickAr: "نصف قطرها حوالي ١٢٢٠ كم", thickEn: "Radius about 1,220 km",
    tempAr: "حوالي ٥٥٠٠°م — أسخن من سطح الشمس", tempEn: "About 5,500°C — hotter than the Sun's surface",
    stateAr: "صلبة — حديد ونيكل تحت ضغط هائل", stateEn: "Solid — iron & nickel under immense pressure",
    descAr: "كرة معدنية صلبة بحجم القمر تقريبًا في قلب الأرض. رغم حرارتها المرعبة فهي صلبة، لأن الضغط فوقها هائل لدرجة إنه بيجبر الذرات تفضل متراصة ومكانها.",
    descEn: "A solid metal ball about the size of the Moon at Earth's heart. Despite its frightening heat it stays solid, because the pressure on it is so immense it forces the atoms to stay locked in place.",
    factAr: "النواة الداخلية بتلف أسرع بجزء بسيط من باقي الكوكب — وبتكبر حوالي مليمتر كل سنة وهي بتبرد ببطء.",
    factEn: "The inner core spins a tiny bit faster than the rest of the planet — and grows about a millimetre a year as it slowly cools.",
    color: "#f7d154",
  },
];

// ------------------------------------------------------------------
// 2) Plate boundaries
// ------------------------------------------------------------------
type BoundaryId = "convergent" | "divergent" | "transform";
interface BoundaryDef {
  id: BoundaryId;
  nameAr: string; nameEn: string;
  moveAr: string; moveEn: string;
  descAr: string; descEn: string;
  resultsAr: string[]; resultsEn: string[];
  exampleAr: string; exampleEn: string;
}
const BOUNDARIES: BoundaryDef[] = [
  {
    id: "convergent",
    nameAr: "حدّ تقاربي — تصادم", nameEn: "Convergent — collision",
    moveAr: "الصفيحتان بتقربا من بعض", moveEn: "The two plates move toward each other",
    descAr: "لما صفيحة محيطية تقابل قارية، المحيطية الأثقل بتنزل تحت القارية (اندساس) وبتدوب في الوشاح فتولّد براكين. ولما قاريتين يتصادموا، القشرة بتتكرمش وتطلع لفوق وتبني سلاسل جبال ضخمة — والضغط المتراكم بيتحرر في زلازل قوية.",
    descEn: "When an oceanic plate meets a continental one, the heavier oceanic plate sinks beneath it (subduction), melts in the mantle and feeds volcanoes. When two continents collide, the crust crumples upward into huge mountain ranges — and the stored pressure releases as powerful earthquakes.",
    resultsAr: ["سلاسل جبال (الهيمالايا)", "براكين على طول الحدّ", "خنادق محيطية عميقة", "زلازل قوية وعميقة"],
    resultsEn: ["Mountain ranges (the Himalayas)", "Volcanoes along the boundary", "Deep ocean trenches", "Powerful, deep earthquakes"],
    exampleAr: "جبال الهيمالايا لسه بتطول لحد النهارده من تصادم صفيحة الهند مع آسيا.",
    exampleEn: "The Himalayas are still growing today from India's plate colliding with Asia.",
  },
  {
    id: "divergent",
    nameAr: "حدّ تباعدي — انفصال", nameEn: "Divergent — pulling apart",
    moveAr: "الصفيحتان بتبعدا عن بعض", moveEn: "The two plates move away from each other",
    descAr: "الصفيحتان بيشدّوا بعيد عن بعض، فالقشرة بتتشقق وتهبط في النص مكونة واديًا صدعيًا، والماجما بتطلع من الوشاح تملأ الفراغ وتبرد وتكوّن قشرة جديدة. في المحيطات ده بيكوّن ظهر المحيط — سلسلة جبال بركانية تحت الماء.",
    descEn: "The plates pull apart, so the crust cracks and drops in the middle forming a rift valley, while magma rises from the mantle to fill the gap, cools and makes brand-new crust. Under the oceans this builds the mid-ocean ridge — an underwater volcanic mountain chain.",
    resultsAr: ["وادي صدعي (الأخدود الأفريقي)", "قشرة أرضية جديدة", "براكين هادية على طول الشق", "زلازل ضعيفة ومتوسطة"],
    resultsEn: ["Rift valley (the African Rift)", "Brand-new crust", "Gentle volcanoes along the crack", "Weak to moderate earthquakes"],
    exampleAr: "البحر الأحمر نفسه اتولد من تباعد صفيحة أفريقيا عن صفيحة الجزيرة العربية — ولسه بيوسع كل سنة!",
    exampleEn: "The Red Sea itself was born from Africa's plate pulling away from Arabia's — and it still widens every year!",
  },
  {
    id: "transform",
    nameAr: "حدّ انزلاقي — احتكاك جانبي", nameEn: "Transform — sliding sideways",
    moveAr: "الصفيحتان بتنزلقا جنب بعض في اتجاهين عكس بعض", moveEn: "The two plates slide past each other in opposite directions",
    descAr: "الصفيحتان مش بيقربوا ولا بيبعدوا — بينزلقوا أفقيًا جنب بعض. الاحتكاك بيحبسهما سنين طويلة والضغط بيتراكم، لحد ما الصخر ينهار فجأة وينزلقوا مرة واحدة: دي لحظة الزلزال. لا براكين هنا ولا قشرة جديدة.",
    descEn: "The plates neither approach nor separate — they slide horizontally past each other. Friction locks them for years while stress builds, until the rock suddenly breaks and they lurch in one go: that moment is the earthquake. No volcanoes here, and no new crust.",
    resultsAr: ["فوالق وصدوع في الأرض", "زلازل مفاجئة وقوية", "إزاحة الطرق والأسوار والوديان", "لا براكين ولا جبال جديدة"],
    resultsEn: ["Faults and cracks in the ground", "Sudden, powerful earthquakes", "Offset roads, fences and streams", "No volcanoes or new mountains"],
    exampleAr: "فالق سان أندرياس في كاليفورنيا هو أشهر حد انزلاقي — لوس أنجلوس وسان فرانسيسكو على صفيحتين مختلفتين!",
    exampleEn: "California's San Andreas Fault is the most famous transform boundary — Los Angeles and San Francisco sit on different plates!",
  },
];

// ------------------------------------------------------------------
// 3) Volcano eruption typing
// ------------------------------------------------------------------
interface EruptionType {
  nameAr: string; nameEn: string;
  vei: number;
  descAr: string; descEn: string;
}
function eruptionOf(silica: number, gas: number, pressure: number): EruptionType {
  // Explosiveness grows with silica (sticky magma traps gas) × gas × pressure.
  const score = (silica / 100) * 0.5 + (gas / 100) * 0.3 + (pressure / 100) * 0.2;
  if (score < 0.32) return {
    nameAr: "ثوران هاوايي — أنهار لافا هادية", nameEn: "Hawaiian eruption — gentle lava rivers",
    vei: 1,
    descAr: "الماجما سائلة وقليلة السيليكا، فالغازات بتطلع منها بسهولة واللافا بتجري زي النهر من غير انفجار. خطرها في حرق اللي في طريقها ببطء، ونادرًا ما تهدّد الأرواح مباشرة.",
    descEn: "The magma is runny and low in silica, so gases escape easily and lava flows like a river without exploding. Its danger is slowly burning whatever lies in its path; it rarely threatens lives directly.",
  };
  if (score < 0.52) return {
    nameAr: "ثوران سترومبولي — نوافير نار متقطعة", nameEn: "Strombolian eruption — sputtering fire fountains",
    vei: 2,
    descAr: "فقاعات غاز متوسطة بتنفجر كل شوية وترمي نوافير من الحمم المتوهجة حوالين الفوهة، مع تدفقات لافا قصيرة. مشهد مهيب لكنه محدود المدى غالبًا.",
    descEn: "Medium gas bubbles burst every few moments, throwing fountains of glowing lava bombs around the crater, with short lava flows. A majestic sight, but usually limited in reach.",
  };
  if (score < 0.74) return {
    nameAr: "ثوران فولكاني — انفجارات ورماد كثيف", nameEn: "Vulcanian eruption — explosions and thick ash",
    vei: 3,
    descAr: "الماجما اللزجة سدّت الفوهة، فالضغط تراكم تحتها لحد ما انفجرت السدادة: عمود رماد كثيف وقنابل صخرية وغازات حارة. القرى القريبة لازم تُخلى فورًا.",
    descEn: "Sticky magma plugged the crater, so pressure built beneath it until the plug blew: a thick ash column, rock bombs and hot gases. Nearby villages must evacuate at once.",
  };
  return {
    nameAr: "ثوران بليني — انفجار كارثي", nameEn: "Plinian eruption — catastrophic explosion",
    vei: 5,
    descAr: "أعنف أنواع الثوران: الماجما مليانة سيليكا وغاز، فبتنفجر لعمود رماد يوصل لطبقات الجو العليا (عشرات الكيلومترات)، وانهيارات نارية حارقة بتجري على المنحدرات. ثوران فيزوف سنة ٧٩م اللي دفن بومبي كان من النوع ده.",
    descEn: "The most violent eruption of all: magma loaded with silica and gas explodes into an ash column reaching the upper atmosphere (tens of kilometres), with scorching pyroclastic flows racing down the slopes. Vesuvius in 79 CE, which buried Pompeii, was this type.",
  };
}

// ------------------------------------------------------------------
// 4) Earthquake effects
// ------------------------------------------------------------------
interface QuakeEffect {
  labelAr: string; labelEn: string;
  feelAr: string; feelEn: string;
  damageAr: string; damageEn: string;
}
function quakeEffectOf(mag: number): QuakeEffect {
  if (mag < 4) return {
    labelAr: "خفيف", labelEn: "Minor",
    feelAr: "يحس بيه قليل من الناس جوه البيوت، زي اهتزاز عربية تقيلة عدّت.",
    feelEn: "Felt by few people indoors, like a heavy truck passing by.",
    damageAr: "لا ضرر في المباني.",
    damageEn: "No damage to buildings.",
  };
  if (mag < 5) return {
    labelAr: "محسوس", labelEn: "Light",
    feelAr: "يحس بيه أغلب الناس، النوافذ تهتز والأطباق تخبط في بعض.",
    feelEn: "Felt by most people; windows rattle and dishes clink.",
    damageAr: "تشققات بسيطة في دهان أو مبانٍ ضعيفة جدًا.",
    damageEn: "Minor cracks in plaster or very weak buildings.",
  };
  if (mag < 6) return {
    labelAr: "متوسط", labelEn: "Moderate",
    feelAr: "اهتزاز واضح يصحّي النايمين، والأثاث يتحرك من مكانه.",
    feelEn: "Clear shaking that wakes sleepers; furniture moves from its place.",
    damageAr: "تشققات في الحيطان وسقوط أجزاء من مداخن ومبانٍ قديمة.",
    damageEn: "Cracked walls and fallen parts of chimneys and old buildings.",
  };
  if (mag < 7) return {
    labelAr: "قوي", labelEn: "Strong",
    feelAr: "صعب تقف على رجليك، وكل الناس تجري للشارع.",
    feelEn: "Hard to stay standing; everyone runs outside.",
    damageAr: "أضرار كبيرة في المباني الضعيفة، وتشققات في الأرض والطرق.",
    damageEn: "Major damage to weak buildings; cracks in the ground and roads.",
  };
  if (mag < 8) return {
    labelAr: "عنيف", labelEn: "Major",
    feelAr: "اهتزاز عنيف على مساحة واسعة، والأثاث الثقيل يتقلب.",
    feelEn: "Violent shaking over a wide area; heavy furniture overturns.",
    damageAr: "انهيار مبانٍ كتير، وانقطاع طرق وكباري وخطوط غاز وماء.",
    damageEn: "Many buildings collapse; roads, bridges and gas/water lines break.",
  };
  return {
    labelAr: "عظيم — كارثي", labelEn: "Great — catastrophic",
    feelAr: "دمار على مساحة مئات الكيلومترات، والأرض نفسها بتتموّج.",
    feelEn: "Destruction over hundreds of kilometres; the ground itself undulates.",
    damageAr: "دمار شبه كامل قرب المركز، ولو في البحر ممكن يولّد تسونامي عابر للمحيط.",
    damageEn: "Near-total destruction near the epicentre; at sea it can generate an ocean-crossing tsunami.",
  };
}

// ------------------------------------------------------------------
// 5) Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "إيه الطبقة المسؤولة عن توليد المجال المغناطيسي للأرض؟",
    qEn: "Which layer generates Earth's magnetic field?",
    optionsAr: ["القشرة", "الوشاح", "النواة الخارجية السائلة", "النواة الداخلية"],
    optionsEn: ["The crust", "The mantle", "The liquid outer core", "The inner core"],
    answer: 2,
    whyAr: "الحديد والنيكل المنصهران في النواة الخارجية بيتحركوا ويدوروا، وحركة معدن سائل دي بتولّد المجال المغناطيسي.",
    whyEn: "The molten iron and nickel in the outer core swirl and flow, and moving liquid metal generates the magnetic field.",
  },
  {
    qAr: "عند الحدّ التباعدي بين صفيحتين، بيحصل إيه؟",
    qEn: "At a divergent boundary between two plates, what happens?",
    optionsAr: ["بتنزل صفيحة تحت التانية", "الصفيحتان بيبعدوا وبتتكوّن قشرة جديدة", "الصفيحتان بينزلقوا جنب بعض", "الصفائح بتقف خالص"],
    optionsEn: ["One plate sinks under the other", "The plates pull apart and new crust forms", "The plates slide past each other", "The plates stop completely"],
    answer: 1,
    whyAr: "في التباعد، الماجما بتطلع تملأ الفراغ بين الصفيحتين وتبرد وتكوّن قشرة جديدة — كده اتولد قاع البحر الأحمر.",
    whyEn: "When plates diverge, magma rises to fill the gap, cools and forms new crust — that is how the Red Sea floor was born.",
  },
  {
    qAr: "ليه الماجما الغنية بالسيليكا أخطر عند الثوران؟",
    qEn: "Why is silica-rich magma more dangerous when it erupts?",
    optionsAr: ["لأنها أبرد", "لأنها لزجة وبتحبس الغازات فالضغط بيزيد لحد الانفجار", "لأن لونها أغمق", "لأنها أخف من الماء"],
    optionsEn: ["Because it is colder", "Because it is sticky and traps gases until pressure explodes", "Because its colour is darker", "Because it is lighter than water"],
    answer: 1,
    whyAr: "السيليكا بتخلي الماجما لزجة زي العسل التقيل، ففقاعات الغاز ما بتعرفش تطلع وبتفضل تتراكم لحد ما تنفجر بعنف.",
    whyEn: "Silica makes magma sticky like thick honey, so gas bubbles cannot escape and keep building up until they explode violently.",
  },
  {
    qAr: "جبال الهيمالايا اتكوّنت من أنهي نوع من حدود الصفائح؟",
    qEn: "The Himalayas formed from which type of plate boundary?",
    optionsAr: ["تباعدي", "انزلاقي", "تقاربي — تصادم قاريتين", "ملهاش علاقة بالصفائح"],
    optionsEn: ["Divergent", "Transform", "Convergent — two continents colliding", "Nothing to do with plates"],
    answer: 2,
    whyAr: "صفيحة الهند اصطدمت بآسيا (حد تقاربي)، فالقشرة اتكرمشت وطلعت لفوق مكونة أعلى جبال في العالم — ولسه بتطول.",
    whyEn: "India's plate collided with Asia (a convergent boundary), crumpling the crust upward into the world's highest mountains — still growing.",
  },
  {
    qAr: "إمتى الزلزال البحري ممكن يسبب تسونامي؟",
    qEn: "When can an undersea earthquake cause a tsunami?",
    optionsAr: ["لما يكون ضعيف وعميق", "لما يكون قوي وضحل وبيحرّك قاع البحر لفوق أو لتحت", "التسونامي ملوش علاقة بالزلازل", "لما يكون في عاصفة في نفس الوقت"],
    optionsEn: ["When it is weak and deep", "When it is powerful and shallow and shifts the sea floor up or down", "Tsunamis have nothing to do with earthquakes", "When there is a storm at the same time"],
    answer: 1,
    whyAr: "الزلزال القوي الضحل تحت البحر بيخبط قاع البحر لفوق أو لتحت، فبيدفع كتلة ماء ضخمة بتتحرك كموجة تسونامي سريعة.",
    whyEn: "A powerful shallow undersea quake jolts the sea floor up or down, shoving a huge mass of water that races away as a tsunami wave.",
  },
  {
    qAr: "ليه النواة الداخلية صلبة رغم إن حرارتها حوالي ٥٥٠٠ درجة؟",
    qEn: "Why is the inner core solid even though it is about 5,500°C?",
    optionsAr: ["لأنها مصنوعة من التلج", "لأن الضغط الهائل فوقها بيجبر المعدن يفضل صلبًا", "لأنها بعيدة عن الحرارة", "لأنها بتلف بسرعة"],
    optionsEn: ["Because it is made of ice", "Because the immense pressure on it forces the metal to stay solid", "Because it is far from heat", "Because it spins fast"],
    answer: 1,
    whyAr: "الضغط في قلب الأرض أكبر من ضغط سطحها بملايين المرات، والضغط ده بيضغط الذرات ويثبّتها مكانها فالمعدن بيبقى صلب مهما سخن.",
    whyEn: "Pressure at Earth's centre is millions of times the surface pressure; it squeezes the atoms and locks them in place, so the metal stays solid however hot it gets.",
  },
  {
    qAr: "زلزال قوته ٧ ريختر بيطلّع طاقة أد إيه مقارنة بزلزال قوته ٥؟",
    qEn: "How much more energy does a magnitude 7 quake release than a magnitude 5?",
    optionsAr: ["ضعفين", "حوالي ١٠ أضعاف", "حوالي ١٠٠٠ ضعف", "نفس الطاقة"],
    optionsEn: ["Twice as much", "About 10 times", "About 1,000 times", "The same energy"],
    answer: 2,
    whyAr: "مقياس ريختر لوغاريتمي: كل درجة زيادة بتضرب الطاقة في حوالي ٣٢. درجتين (من ٥ لـ٧) يعني ٣٢ × ٣٢ ≈ ١٠٠٠ مرة — عشان كده الفرق بين «قوي» و«عظيم» مرعب.",
    whyEn: "The Richter scale is logarithmic: each whole step multiplies the energy by about 32. Two steps (5 to 7) mean 32 × 32 ≈ 1,000 times — which is why the gap between “strong” and “great” is terrifying.",
  },
  {
    qAr: "حسيت بزلزال وانت على شاطئ البحر — أول حاجة تعملها إيه؟",
    qEn: "You feel an earthquake while you are at the beach — what is the first thing to do?",
    optionsAr: ["تستنى تحذير رسمي", "تجري فورًا لأرض عالية بعيدًا عن البحر", "تنزل تستخبى في الماء", "تصوّر الموجة بالموبايل"],
    optionsEn: ["Wait for an official warning", "Run at once to high ground away from the sea", "Hide in the water", "Film the wave on your phone"],
    answer: 1,
    whyAr: "الزلزال القوي على الشاطئ هو نفسه تحذير التسونامي الطبيعي: الموجة ممكن توصل في دقائق، والقاعدة الذهبية هي الجري فورًا لأرض عالية من غير انتظار أي تحذير.",
    whyEn: "A strong quake at the beach is nature's own tsunami warning: the wave can arrive within minutes, and the golden rule is to run to high ground at once without waiting for any warning.",
  },
];

// ------------------------------------------------------------------
// 6) Learn cards
// ------------------------------------------------------------------
const CARDS: {
  id: string; icon: typeof Layers;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}[] = [
  {
    id: "k1", icon: ArrowLeftRight,
    titleAr: "إيه اللي بيحرّك الصفائح أصلًا؟", titleEn: "What actually moves the plates?",
    bodyAr: "تحت القشرة، صخور الوشاح سخنة لدرجة إنها بتتدفق ببطء شديد في دوّامات ضخمة اسمها تيارات الحمل: الصخر الساخن الخفيف بيطلع لفوق، وبيبرد وينزل لتحت، في ساقية ما بتقفش. الصفائح راكبة فوق الساقية دي زي ألواح خشب على ماء بيغلي — بتتحرك من ٢ لـ١٠ سنتيمترات في السنة، وهي دي القوة اللي بتبني الجبال وتفتح المحيطات وتفجّر البراكين.",
    bodyEn: "Beneath the crust, mantle rock is so hot it creeps in huge slow swirls called convection currents: hot light rock rises, cools and sinks, in a wheel that never stops. The plates ride on that wheel like planks on simmering water — moving 2 to 10 centimetres a year — and that is the force that builds mountains, opens oceans and feeds volcanoes.",
    ruleAr: "تيارات الحمل في الوشاح هي محرك الصفائح — والصفيحة راكب، مش سائق.",
    ruleEn: "Mantle convection is the plates' engine — a plate is a passenger, not the driver.",
  },
  {
    id: "k2", icon: Gauge,
    titleAr: "مقياس ريختر: ليه درجة واحدة فرق مرعب؟", titleEn: "The Richter scale: why is one step terrifying?",
    bodyAr: "ريختر مقياس لوغاريتمي، مش مسطرة عادية: كل درجة زيادة معناها اهتزاز أرضي أكبر ١٠ مرات، وطاقة منطلقة أكبر حوالي ٣٢ مرة. فزلزال ٦ مش «أقوى شوية» من زلزال ٥ — هو أقوى منه بـ٣٢ مرة في الطاقة. وأقوى زلزال اتسجل في التاريخ كان ٩.٥ في تشيلي سنة ١٩٦٠، وطاقته تعادل ملايين القنابل الذرية.",
    bodyEn: "Richter is a logarithmic scale, not an ordinary ruler: each whole step means 10 times the ground shaking and about 32 times the released energy. A magnitude 6 is not “a bit stronger” than a 5 — it releases 32 times its energy. The strongest quake ever recorded was 9.5 in Chile in 1960, with energy equal to millions of atomic bombs.",
    ruleAr: "كل درجة ريختر = اهتزاز ×١٠ وطاقة ×٣٢ تقريبًا.",
    ruleEn: "Each Richter step = ×10 shaking and about ×32 energy.",
  },
  {
    id: "k3", icon: Flame,
    titleAr: "أنواع الثوران الأربعة ومؤشر VEI", titleEn: "The four eruption types and the VEI",
    bodyAr: "العلماء بيصنّفوا الثورانات بقوتها على مؤشر الانفجارية البركانية VEI من ٠ لـ٨، وهو لوغاريتمي برضه (كل درجة = حجم مقذوفات أكبر ١٠ مرات). الهاوايي (VEI ١) أنهار لافا هادية، والسترومبولي (٢) نوافير نار، والفولكاني (٣) انفجارات ورماد، والبليني (٥ فأكثر) أعمدة رماد توصل لعشرات الكيلومترات — زي فيزوف اللي دفن بومبي سنة ٧٩م. اللي بيقرر النوع: لزوجة الماجما وغازاتها.",
    bodyEn: "Scientists grade eruptions on the Volcanic Explosivity Index, VEI 0 to 8 — also logarithmic (each step = 10 times the ejected volume). Hawaiian (VEI 1) is gentle lava rivers, Strombolian (2) fire fountains, Vulcanian (3) explosions and ash, and Plinian (5+) ash columns tens of kilometres high — like Vesuvius, which buried Pompeii in 79 CE. What decides the type: the magma's stickiness and its gases.",
    ruleAr: "اللزوجة والغاز بيحددوا النوع — وVEI بيقيس القوة بدرجات لوغاريتمية.",
    ruleEn: "Stickiness and gas decide the type — and VEI grades the power in logarithmic steps.",
  },
  {
    id: "k4", icon: Waves,
    titleAr: "إزاي بييجي التسونامي؟", titleEn: "How does a tsunami happen?",
    bodyAr: "التسونامي مش موجة رياح عادية: هو عمود الماء كله من القاع للسطح بيتحرك. لما زلزال قوي وضحل يضرب تحت البحر ويرفع قاع البحر أو ينزّله فجأة، الماء كله بيندفع، والموجة بتجري في عرض المحيط بسرعة الطيارة (لحد ٨٠٠ كم/ساعة) وهي صغيرة، لكن لما تقرب من الشاطئ الضحل بتبطأ وتعلى لحد ما تبقى جدار ماء بارتفاع مبنى. في المحيط المفتوح ممكن تعدي من تحت سفينة من غير ما حد يحس!",
    bodyEn: "A tsunami is not an ordinary wind wave: the whole water column, floor to surface, moves. When a powerful shallow undersea quake suddenly lifts or drops the sea floor, all that water is shoved aside and races across the ocean at jet speed (up to 800 km/h) while still small — but near a shallow shore it slows and rears up into a wall of water as tall as a building. In the open ocean it can pass under a ship unnoticed!",
    ruleAr: "تسونامي = زلزال قوي + ضحل + تحت البحر + حركة رأسية للقاع.",
    ruleEn: "Tsunami = a powerful + shallow + undersea quake + a vertical shift of the floor.",
  },
  {
    id: "k5", icon: Activity,
    titleAr: "البؤرة والمركز السطحي والعمق", titleEn: "Focus, epicentre and depth",
    bodyAr: "الزلزال بيبدأ في نقطة جوه الأرض اسمها البؤرة (أو المركز الباطني)، والنقطة اللي فوقها على السطح بالضبط اسمها المركز السطحي — وأقوى اهتزاز بيكون حواليها. العمق بيفرق جدًا: الزلزال الضحل (أقل من ٧٠ كم) بيضرب السطح بعنف مركز، والعميق (أكتر من ٣٠٠ كم) طاقته بتتوزع على مساحة واسعة فبيتحس من بعيد لكن باهتزاز أضعف. أعمق زلازل الأرض بتوصل لحوالي ٧٠٠ كم — جوه الوشاح نفسه.",
    bodyEn: "An earthquake starts at a point inside the Earth called the focus (or hypocentre), and the point exactly above it on the surface is the epicentre — where the strongest shaking happens. Depth matters enormously: a shallow quake (under 70 km) hammers the surface above it, while a deep one (over 300 km) spreads its energy over a vast area, so it is felt far away but more weakly. Earth's deepest quakes reach about 700 km — inside the mantle itself.",
    ruleAr: "البؤرة جوه، والمركز السطحي فوقها — وكل ما الزلزال ضحل، ضربته على السطح أعنف.",
    ruleEn: "The focus is below, the epicentre above it — and the shallower the quake, the harder the surface is hit.",
  },
  {
    id: "k6", icon: Mountain,
    titleAr: "مصر على خريطة الزلازل والبراكين", titleEn: "Egypt on the quake & volcano map",
    bodyAr: "مصر قاعدة على الصفيحة الأفريقية قريب من مكانين نشطين: صدع البحر الأحمر (حد تباعدي بيوسع البحر الأحمر وخليج العقبة كل سنة شوية، وبراكينه النائمة على الشواطئ) وقوس قبرص وهيلاس في البحر المتوسط (حد تقاربي شمالنا). زلزال القاهرة ١٩٩٢ (٥.٨ ريختر، مركزه قرب دهشور) فكّر الكل إن العمق الضحل والقرب من المدن أهم من الرقم نفسه: قوته متوسطة لكن أثره كان كبير عشان كان قريب وضحل وتحت مدينة مزدحمة.",
    bodyEn: "Egypt sits on the African plate near two active places: the Red Sea rift (a divergent boundary slowly widening the Red Sea and the Gulf of Aqaba, with sleeping volcanoes on its shores) and the Cyprus–Hellenic arc in the Mediterranean (a convergent boundary to our north). The 1992 Cairo earthquake (magnitude 5.8, epicentre near Dahshur) taught everyone that shallow depth and nearness to cities matter more than the number itself: its strength was moderate, but its effect was large because it was close, shallow and under a crowded city.",
    ruleAr: "الخطر مش في الرقم بس — القرب والعمق والازدحام بيقرروا حجم الكارثة.",
    ruleEn: "Danger is not the number alone — nearness, depth and crowding decide the disaster's size.",
  },
];

// ------------------------------------------------------------------
// 7) Challenges — every threshold is reachable in the stations
// above, measured against the simulation's own models: all four
// layers can be opened, all three boundaries tried, the eruption
// model yields four distinct VEI types (Hawaiian at low
// silica/gas/pressure, Plinian VEI 5 at high ones), a tsunami
// needs a shallow sea quake of 7+, and quakes can be re-triggered
// freely.
// ------------------------------------------------------------------
const CHALLENGES: { id: string; titleAr: string; titleEn: string }[] = [
  { id: "c1", titleAr: "مستكشف الطبقات: افتح طبقات الأرض الأربع كلها", titleEn: "Layer explorer: open all four of Earth's layers" },
  { id: "c2", titleAr: "مهندس الصفائح: جرّب حدود الصفائح الثلاثة", titleEn: "Plate engineer: try all three plate boundaries" },
  { id: "c3", titleAr: "سيد الثورانات: اعمل ٣ أنواع ثوران مختلفة", titleEn: "Eruption master: produce 3 different eruption types" },
  { id: "c4", titleAr: "صانع العمالقة: فجّر ثورانًا بلينيًا (VEI ٥)", titleEn: "Giant maker: erupt a Plinian eruption (VEI 5)" },
  { id: "c5", titleAr: "راصد التسونامي: اعمل زلزالًا بخطر تسونامي", titleEn: "Tsunami watcher: trigger a tsunami-risk quake" },
  { id: "c6", titleAr: "هزّاز الأرض: اعمل ٥ زلازل", titleEn: "Ground shaker: trigger 5 earthquakes" },
];

function challengesOf(s: VqStore): string[] {
  const done: string[] = [];
  if (s.layersSeen.length >= LAYERS.length) done.push("c1");
  if (s.boundariesSeen >= BOUNDARIES.length) done.push("c2");
  if (s.eruptionVeis.length >= 3) done.push("c3");
  if (s.eruptionVeis.includes(5)) done.push("c4");
  if (s.tsunamiSeen) done.push("c5");
  if (s.quakes >= 5) done.push("c6");
  return done;
}

// ------------------------------------------------------------------
// Persistence — progress on the device (v2 store; the original
// simulation's v1 best-score record migrates forward on load).
// ------------------------------------------------------------------
const STORE_KEY = "volcanoquake.v2";
const LEGACY_STORE_KEY = "emtehanak.volcanoquake.v1";
interface VqStore {
  bestQuiz: number; eruptions: number; quakes: number; boundariesSeen: number;
  layersSeen: string[]; eruptionVeis: number[]; tsunamiSeen: boolean;
  cardsRead: string[]; master: boolean;
}
const EMPTY_STORE: VqStore = {
  bestQuiz: 0, eruptions: 0, quakes: 0, boundariesSeen: 0,
  layersSeen: [], eruptionVeis: [], tsunamiSeen: false, cardsRead: [], master: false,
};
function withMaster(s: VqStore): VqStore {
  return {
    ...s,
    master: challengesOf(s).length >= CHALLENGES.length
      && s.cardsRead.length >= CARDS.length
      && s.bestQuiz >= 5,
  };
}
function loadBest(): VqStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<VqStore>;
      return withMaster({
        bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
        eruptions: typeof p.eruptions === "number" ? p.eruptions : 0,
        quakes: typeof p.quakes === "number" ? p.quakes : 0,
        boundariesSeen: typeof p.boundariesSeen === "number" ? p.boundariesSeen : 0,
        layersSeen: Array.isArray(p.layersSeen) ? p.layersSeen.filter((x): x is string => typeof x === "string") : [],
        eruptionVeis: Array.isArray(p.eruptionVeis) ? p.eruptionVeis.filter((x): x is number => typeof x === "number") : [],
        tsunamiSeen: p.tsunamiSeen === true,
        cardsRead: Array.isArray(p.cardsRead) ? p.cardsRead.filter((x): x is string => typeof x === "string") : [],
        master: p.master === true,
      });
    }
    // First v2 load: carry the original simulation's record forward.
    const legacyRaw = localStorage.getItem(LEGACY_STORE_KEY);
    if (legacyRaw) {
      const o = JSON.parse(legacyRaw) as Partial<VqStore>;
      return withMaster({
        ...EMPTY_STORE,
        bestQuiz: typeof o.bestQuiz === "number" ? o.bestQuiz : 0,
        eruptions: typeof o.eruptions === "number" ? o.eruptions : 0,
        quakes: typeof o.quakes === "number" ? o.quakes : 0,
        boundariesSeen: typeof o.boundariesSeen === "number" ? o.boundariesSeen : 0,
      });
    }
  } catch { /* private mode */ }
  return { ...EMPTY_STORE };
}
function saveBest(v: VqStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Drawings
// ------------------------------------------------------------------
/** Earth cross-section: concentric layers; the selected one glows. */
function EarthDrawing({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const rings: { id: string; r: number; color: string }[] = [
    { id: "mantle", r: 96, color: LAYERS[1]!.color },
    { id: "outer", r: 58, color: LAYERS[2]!.color },
    { id: "inner", r: 30, color: LAYERS[3]!.color },
  ];
  return (
    <svg viewBox="0 0 240 240" className="mx-auto w-full max-w-70" role="group" aria-label="Earth layers">
      <rect x="0" y="0" width="240" height="240" rx="18" fill="var(--accent-soft)" opacity="0.5" />
      {/* crust ring drawn as the outermost band */}
      <circle cx="120" cy="120" r="104" fill={LAYERS[0]!.color} stroke={selected === "crust" ? "var(--text)" : "none"} strokeWidth={selected === "crust" ? 3 : 0}
        onClick={() => onSelect("crust")} style={{ cursor: "pointer" }} />
      {rings.map((g) => (
        <circle key={g.id} cx="120" cy="120" r={g.r} fill={g.color}
          stroke={selected === g.id ? "var(--text)" : "none"} strokeWidth={selected === g.id ? 3 : 0}
          onClick={() => onSelect(g.id)} style={{ cursor: "pointer" }} />
      ))}
      {/* convection arrows in the mantle */}
      <path d="M 62 84 A 66 66 0 0 1 96 58" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 4" opacity="0.75" />
      <path d="M 178 156 A 66 66 0 0 1 144 182" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 4" opacity="0.75" />
      <text x="120" y="125" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7a4b00">CORE</text>
      {/* clickable hotspots keep small screens usable */}
      {LAYERS.map((ly, i) => {
        const pos = [{ x: 120, y: 14 }, { x: 196, y: 78 }, { x: 168, y: 168 }, { x: 120, y: 120 }][i]!;
        return (
          <g key={ly.id} onClick={() => onSelect(ly.id)} style={{ cursor: "pointer" }}>
            <circle cx={pos.x} cy={pos.y} r="11" fill="var(--surface)" stroke="var(--text)" strokeWidth={selected === ly.id ? 2.5 : 1.2} />
            <text x={pos.x} y={pos.y + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="var(--text)">{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Plate-boundary cross-section that evolves with `time` (0–50). */
function PlatesDrawing({ boundary, time }: { boundary: BoundaryId; time: number }) {
  const f = time / 50; // 0 → 1 over 50 million years
  if (boundary === "convergent") {
    const mtn = 8 + f * 52; // mountain height grows
    const sub = f * 56; // subducting slab sinks
    return (
      <svg viewBox="0 0 320 190" className="w-full" role="img" aria-label="Convergent plates">
        <rect width="320" height="190" fill="var(--accent-soft)" opacity="0.45" />
        {/* continental plate with growing mountains */}
        <path d={`M 150 92 L ${196 - f * 6} ${92 - mtn} L ${228 + f * 4} 92 L 320 92 L 320 190 L 150 190 Z`} fill="#b07a45" />
        {/* oceanic plate sliding in and subducting */}
        <path d={`M 0 100 L ${150 - sub * 0.3} 100 L ${150 + sub} ${100 + sub * 0.9} L ${138 + sub} ${112 + sub * 0.9} L 0 112 Z`} fill="#5b7fa6" />
        {/* magma pockets along the slab */}
        {f > 0.25 && <circle cx={168 + sub * 0.55} cy={128 + sub * 0.4} r={4 + f * 4} fill="#e2483d" opacity="0.9" />}
        {f > 0.5 && <circle cx={196 - f * 6} cy={92 - mtn - 4} r="5" fill="#e2483d" />}
        {f > 0.5 && <path d={`M ${196 - f * 6} ${92 - mtn - 8} q 4 -12 10 -14 q -2 10 3 14 q -8 3 -13 0`} fill="#8a8a8a" opacity="0.8" />}
        {/* mantle */}
        <rect x="0" y="150" width="320" height="40" fill="#e86a2c" opacity="0.55" />
        {/* motion arrows */}
        <path d="M 52 84 L 96 84" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrC)" />
        <path d="M 268 84 L 224 84" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrC)" />
        <defs><marker id="arrC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L7 3 L0 6 Z" fill="var(--text)" /></marker></defs>
        <text x="160" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)">
          {f < 0.3 ? "التصادم بدأ…" : f < 0.7 ? "الجبال بتطلع والبراكين بتتولد" : "سلسلة جبال كاملة وخنادق عميقة"}
        </text>
      </svg>
    );
  }
  if (boundary === "divergent") {
    const gap = f * 74;
    return (
      <svg viewBox="0 0 320 190" className="w-full" role="img" aria-label="Divergent plates">
        <rect width="320" height="190" fill="var(--accent-soft)" opacity="0.45" />
        {/* left plate */}
        <path d={`M 0 92 L ${128 - gap / 2} 92 L ${122 - gap / 2} 118 L 0 118 Z`} fill="#b07a45" />
        {/* right plate */}
        <path d={`M ${192 + gap / 2} 92 L 320 92 L 320 118 L ${198 + gap / 2} 118 Z`} fill="#b07a45" />
        {/* rift valley floor + rising magma */}
        <path d={`M ${128 - gap / 2} 92 L ${192 + gap / 2} 92 L ${182 + gap / 2} 128 L ${138 - gap / 2} 128 Z`} fill="#8a5a30" />
        <path d={`M 160 190 L ${148 - gap * 0.08} 128 L ${172 + gap * 0.08} 128 Z`} fill="#e2483d" opacity={0.35 + f * 0.65} />
        {f > 0.3 && <path d={`M ${146 - gap * 0.05} 128 L 160 ${104 - f * 10} L ${174 + gap * 0.05} 128 Z`} fill="#e86a2c" />}
        {/* new crust stripes */}
        {f > 0.45 && <rect x={152 - gap * 0.22} y="118" width="5" height="14" fill="#6b4a2e" />}
        {f > 0.45 && <rect x={164 + gap * 0.22} y="118" width="5" height="14" fill="#6b4a2e" />}
        <rect x="0" y="150" width="320" height="40" fill="#e86a2c" opacity="0.55" />
        <path d="M 108 78 L 64 78" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrD)" />
        <path d="M 212 78 L 256 78" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrD)" />
        <defs><marker id="arrD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L7 3 L0 6 Z" fill="var(--text)" /></marker></defs>
        <text x="160" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)">
          {f < 0.3 ? "الشق بدأ يفتح…" : f < 0.7 ? "وادي صدعي وماجما طالعة" : "قشرة جديدة ومحيط بيتلد"}
        </text>
      </svg>
    );
  }
  // transform
  const offset = f * 64;
  const stressed = f > 0.72;
  return (
    <svg viewBox="0 0 320 190" className={`w-full ${stressed ? "anim-quake-strong" : ""}`} role="img" aria-label="Transform plates">
      <rect width="320" height="190" fill="var(--accent-soft)" opacity="0.45" />
      {/* two blocks offset along a vertical fault; a road shows the shift */}
      <rect x="0" y="60" width={150 + offset * 0.2} height="80" fill="#b07a45" />
      <rect x={170 - offset * 0.2} y="60" width="150" height="80" fill="#9c6a3c" />
      <rect x={150 + offset * 0.2} y="60" width={20 - offset * 0.4} height="80" fill="#5d4630" />
      {/* bent road across the fault */}
      <path d={`M 0 96 L ${150 + offset * 0.2} 96 L ${170 - offset * 0.2} ${96 + offset * 0.35} L 320 ${96 + offset * 0.35}`} fill="none" stroke="#444" strokeWidth="7" strokeDasharray="12 7" />
      {/* stress cracks near the end */}
      {f > 0.45 && <path d="M 158 66 l 6 16 l -5 12 l 7 14" fill="none" stroke="#c93a3a" strokeWidth="2.5" />}
      {stressed && <path d="M 146 120 l 10 8 l -6 10" fill="none" stroke="#c93a3a" strokeWidth="2.5" />}
      <path d="M 62 46 L 106 46" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrT)" />
      <path d="M 258 158 L 214 158" stroke="var(--text)" strokeWidth="3" markerEnd="url(#arrT)" />
      <defs><marker id="arrT" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L7 3 L0 6 Z" fill="var(--text)" /></marker></defs>
      <text x="160" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill={stressed ? "#c93a3a" : "var(--text)"}>
        {f < 0.4 ? "الاحتكاك حابس الصفيحتين والضغط بيتراكم…" : stressed ? "⚡ الصخر انهار — زلزال!" : "الطريق اتعوّجت من الانزلاق البطيء"}
      </text>
    </svg>
  );
}

/** Volcano cross-section; `stage` drives the eruption animation. */
function VolcanoDrawing({ silica, gas, stage }: { silica: number; gas: number; stage: "idle" | "rumbling" | "erupting" | "done" }) {
  const erupting = stage === "erupting" || stage === "done";
  const explosive = (silica / 100) * 0.6 + (gas / 100) * 0.4 > 0.55;
  const columnH = explosive ? 96 : 34;
  const lavaLen = explosive ? 42 : 108;
  return (
    <svg viewBox="0 0 320 230" className={`w-full ${stage === "rumbling" ? "anim-quake-weak" : ""}`} role="img" aria-label="Volcano">
      <rect width="320" height="230" fill="var(--accent-soft)" opacity="0.45" />
      {/* ash column / smoke */}
      {stage === "rumbling" && (
        <g opacity="0.65">
          <ellipse cx="160" cy="46" rx="15" ry="8" fill="#9a9a9a" className="anim-ash-rise" />
          <ellipse cx="172" cy="34" rx="11" ry="6" fill="#b5b5b5" className="anim-ash-rise" />
        </g>
      )}
      {erupting && (
        <g>
          <path d={`M 148 62 L ${160 - columnH * 0.16} ${62 - columnH} L ${172 + columnH * 0.16} ${62 - columnH} L 172 62 Z`}
            fill={explosive ? "#7d7d7d" : "#a8a8a8"} opacity="0.85" />
          <ellipse cx="160" cy={62 - columnH} rx={explosive ? 52 : 24} ry={explosive ? 16 : 9} fill="#8a8a8a" opacity="0.9" />
          <ellipse cx={138} cy={56 - columnH} rx="26" ry="10" fill="#9d9d9d" opacity="0.8" />
          <ellipse cx={184} cy={58 - columnH} rx="28" ry="11" fill="#9d9d9d" opacity="0.8" />
          {/* lava bombs for explosive eruptions */}
          {explosive && Array.from({ length: 7 }).map((_, i) => (
            <circle key={i} cx={118 + i * 14} cy={66 - columnH * (0.35 + (i % 3) * 0.2)} r={3.5 - (i % 2)} fill="#e2483d" className="anim-lava-pulse" />
          ))}
          {/* fire fountain for gentle eruptions */}
          {!explosive && Array.from({ length: 5 }).map((_, i) => (
            <circle key={i} cx={148 + i * 6} cy={52 - (i % 3) * 7} r="3.2" fill="#ff7a2f" className="anim-lava-pulse" />
          ))}
        </g>
      )}
      {/* cone */}
      <path d="M 62 198 L 142 66 L 178 66 L 258 198 Z" fill="#7a5a40" />
      <path d="M 142 66 L 178 66 L 186 92 L 134 92 Z" fill="#5d4630" />
      <ellipse cx="160" cy="68" rx="17" ry="4.5" fill={stage === "idle" ? "#3d2c1c" : "#ff5a1f"} className={stage !== "idle" ? "anim-lava-pulse" : undefined} />
      {/* lava flows down the flanks once erupting */}
      {erupting && (
        <g fill="#ff5a1f" opacity="0.95">
          <path d={`M 150 70 L 138 108 L ${150 - lavaLen * 0.42} ${108 + lavaLen * 0.62} L ${128 - lavaLen * 0.3} ${116 + lavaLen * 0.62} L 132 104 Z`} />
          <path d={`M 170 70 L 182 104 L ${196 + lavaLen * 0.36} ${104 + lavaLen * 0.6} L ${186 + lavaLen * 0.3} ${112 + lavaLen * 0.6} L 178 100 Z`} opacity="0.85" />
        </g>
      )}
      {/* magma chamber + conduit; chamber glows with gas content */}
      <path d="M 154 92 L 166 92 L 168 168 L 152 168 Z" fill="#e86a2c" opacity="0.9" />
      <ellipse cx="160" cy="186" rx="46" ry="17" fill="#e2483d" opacity={0.55 + (gas / 100) * 0.45} className={stage === "rumbling" ? "anim-lava-pulse" : undefined} />
      {Array.from({ length: Math.round(gas / 18) }).map((_, i) => (
        <circle key={i} cx={136 + i * 12} cy={182 + (i % 2) * 7} r="3" fill="#ffd9a0" opacity="0.9" />
      ))}
      {/* ground + labels */}
      <rect x="0" y="198" width="320" height="32" fill="#6b4a2e" />
      <text x="160" y="219" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">حجرة الماجما — لزوجة {Math.round(silica)}٪ · غازات {Math.round(gas)}٪</text>
    </svg>
  );
}

/** City skyline that shakes with the quake; wave rings spread out. */
function QuakeDrawing({ mag, shaking, place }: { mag: number; shaking: boolean; place: "city" | "sea" | "desert" }) {
  const amp = mag >= 8 ? "anim-quake-strong" : mag >= 6 ? "anim-quake-med" : "anim-quake-weak";
  const damage = mag >= 7.5;
  const cracked = mag >= 6;
  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: "var(--accent-soft)" }}>
      <svg viewBox="0 0 320 200" className={`w-full ${shaking ? amp : ""}`} role="img" aria-label="Earthquake city">
        <rect width="320" height="200" fill="transparent" />
        {place === "sea" ? (
          <g>
            <rect x="0" y="118" width="320" height="82" fill="#3d6fb4" opacity="0.75" />
            <path d="M 0 132 Q 40 124 80 132 T 160 132 T 240 132 T 320 132" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.8" />
            {/* epicentre marker + tsunami wave when strong & shallow handled outside */}
            <circle cx="160" cy="152" r="7" fill="#c93a3a" />
            {shaking && mag >= 7 && (
              <path d="M 190 150 Q 235 108 268 148 Q 288 172 320 150 L 320 200 L 190 200 Z" fill="#2b5797" opacity="0.85" />
            )}
            <rect x="30" y="86" width="52" height="32" fill="#b07a45" />
            <path d="M 24 86 L 56 66 L 88 86 Z" fill="#7a4b26" />
            <text x="160" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">مركز الزلزال تحت البحر</text>
          </g>
        ) : place === "desert" ? (
          <g>
            <path d="M 0 168 Q 80 148 160 162 T 320 156 L 320 200 L 0 200 Z" fill="#d9b06a" />
            {shaking && cracked && <path d="M 138 168 l 12 10 l -8 12 l 14 8" fill="none" stroke="#8a5a24" strokeWidth="3" />}
            <path d="M 52 168 q 4 -26 14 -30 q -2 16 6 22 q -12 2 -20 8" fill="#7ba05b" />
            <circle cx="272" cy="42" r="18" fill="#f2b21b" opacity="0.9" />
            <text x="160" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">صحراء مفتوحة — مباني قليلة</text>
          </g>
        ) : (
          <g>
            {/* buildings */}
            {[
              { x: 18, w: 40, h: 74 }, { x: 66, w: 34, h: 104 }, { x: 108, w: 44, h: 62 },
              { x: 160, w: 36, h: 92 }, { x: 204, w: 42, h: 70 }, { x: 254, w: 48, h: 98 },
            ].map((b, i) => (
              <g key={i} transform={shaking && damage && i % 2 === 0 ? `rotate(${i % 4 === 0 ? 3.5 : -3} ${b.x + b.w / 2} 168)` : undefined}>
                <rect x={b.x} y={168 - b.h} width={b.w} height={b.h} fill={i % 2 ? "#8a97a5" : "#a5b3bf"} stroke="var(--border)" />
                {Array.from({ length: Math.floor(b.h / 18) }).map((_, r) =>
                  Array.from({ length: Math.floor(b.w / 14) }).map((_, c) => (
                    <rect key={`${r}-${c}`} x={b.x + 6 + c * 13} y={168 - b.h + 7 + r * 17} width="7" height="9" fill="#f7d154" opacity="0.85" />
                  )),
                )}
                {shaking && cracked && i % 3 === 1 && (
                  <path d={`M ${b.x + 8} ${168 - b.h + 6} l 10 16 l -7 14 l 9 12`} fill="none" stroke="#c93a3a" strokeWidth="2" />
                )}
                {shaking && damage && i === 4 && (
                  <path d={`M ${b.x} ${168 - b.h} l ${b.w} 20 M ${b.x} ${168 - b.h + 22} l ${b.w} -8`} stroke="#c93a3a" strokeWidth="2.5" />
                )}
              </g>
            ))}
            <rect x="0" y="168" width="320" height="32" fill="#6b4a2e" />
            {shaking && cracked && <path d="M 96 176 l 16 8 l -10 10 l 18 4" fill="none" stroke="#3d2c1c" strokeWidth="3" />}
          </g>
        )}
      </svg>
      {/* seismic wave rings */}
      {shaking && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="anim-seismic absolute h-16 w-16 rounded-full border-4" style={{ borderColor: "var(--bad)" }} />
          <span className="anim-seismic absolute h-16 w-16 rounded-full border-4" style={{ borderColor: "var(--gold)", animationDelay: "0.45s" }} />
          <span className="anim-seismic absolute h-16 w-16 rounded-full border-4" style={{ borderColor: "var(--accent)", animationDelay: "0.9s" }} />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
type TabId = "layers" | "plates" | "volcano" | "quake" | "learn" | "quiz";

export function VolcanoQuakeScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<TabId>("layers");
  const [best, setBest] = useState<VqStore>(loadBest);
  const bump = (patch: Partial<VqStore> | ((prev: VqStore) => Partial<VqStore>)) => setBest((prev) => {
    const p = typeof patch === "function" ? patch(prev) : patch;
    const next = withMaster({ ...prev, ...p });
    saveBest(next);
    return next;
  });

  // layers
  const [layerId, setLayerId] = useState("crust");
  const layer = LAYERS.find((x) => x.id === layerId) ?? LAYERS[0]!;
  const pickLayer = (id: string) => {
    setLayerId(id);
    bump((prev) => (prev.layersSeen.includes(id)
      ? {}
      : { layersSeen: [...prev.layersSeen, id] }));
  };

  // plates
  const [boundaryId, setBoundaryId] = useState<BoundaryId>("convergent");
  const boundary = BOUNDARIES.find((b) => b.id === boundaryId) ?? BOUNDARIES[0]!;
  const [plateTime, setPlateTime] = useState(0);
  const seenRef = useRef<Set<BoundaryId>>(new Set());
  const pickBoundary = (id: BoundaryId) => {
    setBoundaryId(id);
    setPlateTime(0);
    if (!seenRef.current.has(id)) {
      seenRef.current.add(id);
      const size = seenRef.current.size;
      bump((prev) => ({ boundariesSeen: Math.max(prev.boundariesSeen, size) }));
    }
  };

  // volcano
  const [silica, setSilica] = useState(35);
  const [gas, setGas] = useState(40);
  const [pressure, setPressure] = useState(45);
  const [vStage, setVStage] = useState<"idle" | "rumbling" | "erupting" | "done">("idle");
  const vTimers = useRef<number[]>([]);
  const eruption = useMemo(() => eruptionOf(silica, gas, pressure), [silica, gas, pressure]);
  useEffect(() => () => { vTimers.current.forEach((id) => window.clearTimeout(id)); }, []);
  const erupt = () => {
    if (vStage === "rumbling" || vStage === "erupting") return;
    const vei = eruption.vei;
    setVStage("rumbling");
    vTimers.current.push(window.setTimeout(() => setVStage("erupting"), 1400));
    vTimers.current.push(window.setTimeout(() => {
      setVStage("done");
      bump((prev) => ({
        eruptions: prev.eruptions + 1,
        eruptionVeis: prev.eruptionVeis.includes(vei) ? prev.eruptionVeis : [...prev.eruptionVeis, vei],
      }));
    }, 3400));
  };
  const resetVolcano = () => {
    vTimers.current.forEach((id) => window.clearTimeout(id));
    vTimers.current = [];
    setVStage("idle");
  };

  // quake
  const [mag, setMag] = useState(6.2);
  const [depth, setDepth] = useState<"shallow" | "medium" | "deep">("shallow");
  const [place, setPlace] = useState<"city" | "sea" | "desert">("city");
  const [shaking, setShaking] = useState(false);
  const qTimer = useRef<number | null>(null);
  const effect = useMemo(() => quakeEffectOf(mag), [mag]);
  const tsunamiRisk = place === "sea" && mag >= 7 && depth === "shallow";
  const feltRadius = Math.round(Math.pow(10, (mag - 3.2) * 0.62) * (depth === "deep" ? 1.5 : depth === "medium" ? 1.15 : 1));
  const triggerQuake = () => {
    if (shaking) return;
    setShaking(true);
    bump((prev) => ({ quakes: prev.quakes + 1, tsunamiSeen: prev.tsunamiSeen || tsunamiRisk }));
    if (qTimer.current) window.clearTimeout(qTimer.current);
    qTimer.current = window.setTimeout(() => setShaking(false), 3600);
  };
  useEffect(() => () => { if (qTimer.current) window.clearTimeout(qTimer.current); }, []);

  // learn cards
  const [openCard, setOpenCard] = useState<string | null>(null);
  const challengesDone = challengesOf(best);
  const badgeChecks = [
    challengesDone.length >= CHALLENGES.length,
    best.cardsRead.length >= CARDS.length,
    best.bestQuiz >= 5,
  ];
  const progressPct = Math.round((badgeChecks.filter(Boolean).length / badgeChecks.length) * 100);

  // quiz — the final quiz pays real points (kind "volcano").
  const queryClient = useQueryClient();
  const [qIdx, setQIdx] = useState(0);
  const [qPicked, setQPicked] = useState<number | null>(null);
  const [qScore, setQScore] = useState(0);
  const [qDone, setQDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  // Quiz duration is a ticking seconds counter (the same pattern as
  // every other feature lab — StarMap, FractionsGame, MagnetLab…):
  // it counts the seconds the quiz tab is actually open, which the
  // server's ≥10-second anti-farming floor is checked against. A
  // Date.now() wall-clock difference proved unreliable in embedded
  // webviews whose page clock can be frozen or skewed while timers
  // keep running — two full 8/8 probe runs measured ~0s that way and
  // paid nothing — so the counter, never the wall clock, is the
  // duration of record here.
  const quizElapsedRef = useRef(0);
  useEffect(() => {
    if (tab !== "quiz" || qDone) return;
    const id = setInterval(() => { quizElapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [tab, qDone]);
  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "volcano", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });
  const quizQ = QUIZ[qIdx]!;
  const answerQuiz = (i: number) => {
    if (qPicked !== null) return;
    setQPicked(i);
    if (i === quizQ.answer) setQScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (qIdx + 1 >= QUIZ.length) {
      setQDone(true);
      bump((prev) => ({ bestQuiz: Math.max(prev.bestQuiz, qScore) }));
      const dur = Math.max(1, quizElapsedRef.current);
      if (token && qScore > 0) recordM.mutate({ correct: qScore, durationSec: dur });
    } else {
      setQIdx(qIdx + 1);
      setQPicked(null);
    }
  };
  const restartQuiz = () => {
    setQIdx(0); setQPicked(null); setQScore(0); setQDone(false); setAwarded(null);
    quizElapsedRef.current = 0;
  };

  const tabs: { id: TabId; icon: typeof Layers; ar: string; en: string }[] = [
    { id: "layers", icon: Layers, ar: "طبقات الأرض", en: "Earth Layers" },
    { id: "plates", icon: ArrowLeftRight, ar: "الصفائح", en: "Plates" },
    { id: "volcano", icon: Flame, ar: "البركان", en: "Volcano" },
    { id: "quake", icon: Activity, ar: "الزلزال", en: "Earthquake" },
    { id: "learn", icon: ListChecks, ar: "التحديات والبطاقات", en: "Challenges & Cards" },
    { id: "quiz", icon: BookOpen, ar: "اختبار", en: "Quiz" },
  ];

  const sliderRow = (
    id: string, label: string, icon: ReactNode, value: number, set: (n: number) => void,
    min: number, max: number, lo: string, hi: string, color: string,
  ) => (
    <div>
      <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor={id}>
        <span className="flex items-center gap-1.5">{icon} {label}</span>
        <span className="text-dim">{num(value, lang)}٪</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={1} value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full" style={{ accentColor: color }} aria-label={label} />
      <div className="flex justify-between text-[11px] font-bold text-dim"><span>{lo}</span><span>{hi}</span></div>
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
          <Mountain className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة البراكين والزلازل المتقدمة", "Advanced Volcano & Earthquake Simulation")}</span>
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
            "الأرض تحت رجليك مش ساكتة أبدًا: صفائح ضخمة بتتحرك فوق وشاح ساخن، بتصطدم وتبتعد وتنزلق — فتبني الجبال وتفجّر البراكين وتحرّر الزلازل. في المحاكاة المتقدمة دي هتستكشف طبقات الأرض، وتحرّك الصفائح بنفسك عبر ملايين السنين، وتفجّر بركان بتركيبتك الخاصة، وتجرّب زلازل بقوى مختلفة وتشاهد نتائجها الحقيقية — وبعدين ستة تحديات عملية وست بطاقات تعلّم واختبار ختامي من ٨ أسئلة بنقاط حقيقية، وخلّص كل المحطات واكسب شارة «خبير البراكين والزلازل».",
            "The ground under your feet is never still: huge plates ride on a hot mantle, colliding, separating and sliding — building mountains, erupting volcanoes and releasing earthquakes. In this advanced simulation you will explore Earth's layers, move the plates yourself across millions of years, erupt a volcano with your own recipe, and trigger earthquakes of different strengths to watch their real results — then six hands-on challenges, six learn cards and an 8-question final quiz paying real points. Finish every station and earn the “Volcano & Quake Expert” badge.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Flame className="h-4 w-4" /> {L(lang, `${num(best.eruptions, lang)} ثوران`, `${best.eruptions} eruptions`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Activity className="h-4 w-4" /> {L(lang, `${num(best.quakes, lang)} زلزال`, `${best.quakes} quakes`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <ListChecks className="h-4 w-4" /> {L(lang, `التحديات: ${num(challengesDone.length, lang)}/${num(CHALLENGES.length, lang)}`, `Challenges: ${challengesDone.length}/${CHALLENGES.length}`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Trophy className="h-4 w-4" /> {L(lang, `أحسن اختبار: ${num(best.bestQuiz, lang)}/${num(QUIZ.length, lang)}`, `Best quiz: ${best.bestQuiz}/${QUIZ.length}`)}
          </span>
        </p>
      </div>

      {/* ---- station tabs ---- */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label={L(lang, "محطات المحاكاة", "Simulation stations")}>
        {tabs.map((tb) => {
          const on = tab === tb.id;
          return (
            <button key={tb.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(tb.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition active:scale-[0.98]"
              style={on
                ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}>
              <tb.icon className="h-4 w-4" /> {L(lang, tb.ar, tb.en)}
            </button>
          );
        })}
      </div>

      {/* ================= 1) LAYERS ================= */}
      {tab === "layers" && (
        <div role="tabpanel">
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <EarthDrawing selected={layerId} onSelect={pickLayer} />
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={L(lang, "اختر طبقة", "Choose a layer")}>
              {LAYERS.map((ly, i) => {
                const on = ly.id === layerId;
                return (
                  <button key={ly.id} type="button" role="radio" aria-checked={on} onClick={() => pickLayer(ly.id)}
                    className="rounded-2xl border-2 p-3 text-start transition active:scale-[0.99]"
                    style={{ borderColor: on ? "var(--accent)" : "var(--border)", background: on ? "var(--accent-soft)" : "var(--surface)" }}>
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white" style={{ background: ly.color }}>{i + 1}</span>
                      <span className="font-display text-sm font-bold text-ink">{L(lang, ly.nameAr, ly.nameEn)}</span>
                      {on && <Check className="h-4 w-4 text-accent" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div key={layer.id} className="pop-in mt-4">
              <h2 className="font-display text-lg font-black text-ink">{L(lang, layer.nameAr, layer.nameEn)}</h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-full bg-surface2 px-2.5 py-1 text-ink">{L(lang, `السمك: ${layer.thickAr}`, `Thickness: ${layer.thickEn}`)}</span>
                <span className="rounded-full bg-surface2 px-2.5 py-1 text-ink">{L(lang, `الحرارة: ${layer.tempAr}`, `Heat: ${layer.tempEn}`)}</span>
                <span className="rounded-full px-2.5 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>{L(lang, layer.stateAr, layer.stateEn)}</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ink">{L(lang, layer.descAr, layer.descEn)}</p>
              <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3 py-2.5 text-[13px] font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {L(lang, layer.factAr, layer.factEn)}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setTab("plates")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: حرّك الصفائح", "Next station: move the plates")} <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}

      {/* ================= 2) PLATES ================= */}
      {tab === "plates" && (
        <div role="tabpanel">
          <div className="mb-3 flex flex-col gap-2.5" role="radiogroup" aria-label={L(lang, "اختر نوع الحد", "Choose the boundary type")}>
            {BOUNDARIES.map((b) => {
              const on = b.id === boundaryId;
              return (
                <button key={b.id} type="button" role="radio" aria-checked={on} onClick={() => pickBoundary(b.id)}
                  className="rounded-3xl border-2 bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]"
                  style={{ borderColor: on ? "var(--accent)" : "var(--border)", background: on ? "var(--accent-soft)" : "var(--surface)" }}>
                  <span className="flex items-center gap-2">
                    <span className="font-display text-base font-bold text-ink">{L(lang, b.nameAr, b.nameEn)}</span>
                    {on && <Check className="h-4.5 w-4.5 text-accent" />}
                  </span>
                  <span className="mt-0.5 block text-sm text-dim">{L(lang, b.moveAr, b.moveEn)}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-hidden rounded-2xl border border-line">
              <PlatesDrawing boundary={boundaryId} time={plateTime} />
            </div>
            <label className="mb-1.5 mt-4 flex items-center justify-between text-sm font-bold text-ink" htmlFor="plate-time">
              <span>{L(lang, "مرّر الزمن", "Move time forward")}</span>
              <span className="text-dim">{L(lang, `${num(plateTime, lang)} مليون سنة`, `${plateTime} million years`)}</span>
            </label>
            <input id="plate-time" type="range" min={0} max={50} step={1} value={plateTime}
              onChange={(e) => setPlateTime(Number(e.target.value))}
              className="w-full" style={{ accentColor: "var(--accent)" }}
              aria-label={L(lang, "الزمن بملايين السنين", "Time in millions of years")} />
            <div className="flex justify-between text-[11px] font-bold text-dim">
              <span>{L(lang, "النهارده", "Today")}</span><span>{L(lang, "بعد ٥٠ مليون سنة", "In 50 million years")}</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink">{L(lang, boundary.descAr, boundary.descEn)}</p>
            <h3 className="mt-3 font-display text-sm font-bold text-dim">{L(lang, "النتائج على السطح:", "Results on the surface:")}</h3>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {LA(lang, boundary.resultsAr, boundary.resultsEn).map((r) => (
                <li key={r} className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Sparkles className="h-4 w-4 shrink-0 text-accent" /> {r}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3 py-2.5 text-[13px] font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {L(lang, boundary.exampleAr, boundary.exampleEn)}
            </p>
          </div>
          <button type="button" onClick={() => setTab("volcano")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: فجّر بركان", "Next station: erupt a volcano")} <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}

      {/* ================= 3) VOLCANO ================= */}
      {tab === "volcano" && (
        <div role="tabpanel">
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-hidden rounded-2xl border border-line">
              <VolcanoDrawing silica={silica} gas={gas} stage={vStage} />
            </div>
            {vStage === "rumbling" && (
              <p role="status" className="anim-shake mt-3 rounded-2xl px-3.5 py-2.5 text-center text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                {L(lang, "الأرض بتترعش والغازات بتغلي… الثوران بيبدأ!", "The ground trembles and gases boil… the eruption is starting!")}
              </p>
            )}
            {(vStage === "done") && (
              <div role="status" className="pop-in mt-3 rounded-2xl p-4" style={{ background: eruption.vei >= 4 ? "var(--bad-soft)" : eruption.vei >= 3 ? "var(--gold-soft)" : "var(--good-soft)" }}>
                <p className="flex flex-wrap items-center gap-2 font-display text-base font-black text-ink">
                  <Flame className="h-5 w-5" style={{ color: "var(--bad)" }} />
                  {L(lang, eruption.nameAr, eruption.nameEn)}
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-black text-ink">
                    VEI {num(eruption.vei, lang)}
                  </span>
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, eruption.descAr, eruption.descEn)}</p>
              </div>
            )}
            <div className="mt-4 grid gap-4">
              {sliderRow("volc-silica", L(lang, "السيليكا — لزوجة الماجما", "Silica — magma stickiness"), <Gauge className="h-4.5 w-4.5 text-accent" />, silica, (v) => { setSilica(v); resetVolcano(); }, 5, 95,
                L(lang, "سائلة زي الماء", "Runny like water"), L(lang, "لزجة زي العسل التقيل", "Sticky like thick honey"), "#e86a2c")}
              {sliderRow("volc-gas", L(lang, "الغازات الذائبة في الماجما", "Gases dissolved in the magma"), <Sparkles className="h-4.5 w-4.5 text-accent" />, gas, (v) => { setGas(v); resetVolcano(); }, 0, 100,
                L(lang, "غاز قليل", "Little gas"), L(lang, "مليانة فقاعات غاز", "Full of gas bubbles"), "#f2a81b")}
              {sliderRow("volc-pressure", L(lang, "ضغط حجرة الماجما", "Magma chamber pressure"), <Zap className="h-4.5 w-4.5 text-accent" />, pressure, (v) => { setPressure(v); resetVolcano(); }, 0, 100,
                L(lang, "ضغط هادي", "Calm pressure"), L(lang, "ضغط على آخره", "Pressure at its limit"), "#c93a3a")}
            </div>
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-surface2 px-3 py-2.5 text-[13px] font-bold leading-relaxed text-ink">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              {L(lang,
                `بتوقعات التركيبة دي: ثوران من نوع «${eruption.nameAr}» (VEI ${eruption.vei}). جرّب ترفع السيليكا والغاز مع بعض وشاهد الفرق!`,
                `With this recipe the forecast is: “${eruption.nameEn}” (VEI ${eruption.vei}). Try raising silica and gas together and watch the difference!`)}
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={erupt} disabled={vStage === "rumbling" || vStage === "erupting"}
                className="flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
                style={{ background: "var(--bad)" }}>
                <Flame className="h-5 w-5" /> {L(lang, "ثوران!", "Erupt!")}
              </button>
              {vStage === "done" && (
                <button type="button" onClick={resetVolcano}
                  className="flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-base font-bold text-ink">
                  <RotateCcw className="h-5 w-5" /> {L(lang, "من جديد", "Reset")}
                </button>
              )}
            </div>
          </div>
          <button type="button" onClick={() => setTab("quake")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: جرّب زلزال", "Next station: try an earthquake")} <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}

      {/* ================= 4) EARTHQUAKE ================= */}
      {tab === "quake" && (
        <div role="tabpanel">
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <QuakeDrawing mag={mag} shaking={shaking} place={place} />
            <div className="mt-4">
              <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor="quake-mag">
                <span className="flex items-center gap-1.5"><Activity className="h-4.5 w-4.5 text-accent" /> {L(lang, "القوة — مقياس ريختر", "Magnitude — Richter scale")}</span>
                <span className="font-display text-base font-black" style={{ color: mag >= 7 ? "var(--bad)" : mag >= 5.5 ? "var(--gold)" : "var(--accent)" }}>{num(mag, lang)}</span>
              </label>
              <input id="quake-mag" type="range" min={3} max={9.5} step={0.1} value={mag}
                onChange={(e) => setMag(Number(e.target.value))}
                className="w-full" style={{ accentColor: "var(--bad)" }}
                aria-label={L(lang, "قوة الزلزال بمقياس ريختر", "Earthquake magnitude on the Richter scale")} />
              <div className="flex justify-between text-[11px] font-bold text-dim">
                <span>{L(lang, "٣ — بالكاد يتحس", "3 — barely felt")}</span><span>{L(lang, "٩.٥ — الأقوى المسجل تاريخيًا", "9.5 — strongest ever recorded")}</span>
              </div>
              <p className="mt-1.5 text-xs font-bold leading-relaxed text-dim">
                {L(lang, "كل درجة زيادة على ريختر = طاقة أكبر حوالي ٣٢ مرة! زلزال ٧ أقوى من زلزال ٥ بحوالي ١٠٠٠ مرة في الطاقة.",
                  "Each whole Richter step = about 32× more energy! A magnitude 7 releases roughly 1,000× the energy of a magnitude 5.")}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <h3 className="mb-1.5 text-sm font-bold text-ink">{L(lang, "عمق البؤرة", "Focus depth")}</h3>
                <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={L(lang, "عمق الزلزال", "Earthquake depth")}>
                  {([
                    ["shallow", "ضحل — أقل من ٧٠ كم", "Shallow — under 70 km"],
                    ["medium", "متوسط — ٧٠ ل ٣٠٠ كم", "Medium — 70 to 300 km"],
                    ["deep", "عميق — أكتر من ٣٠٠ كم", "Deep — over 300 km"],
                  ] as const).map(([id, ar, en]) => (
                    <button key={id} type="button" role="radio" aria-checked={depth === id} onClick={() => setDepth(id)}
                      className="rounded-xl border-2 px-3 py-2 text-start text-[13px] font-bold transition active:scale-[0.99]"
                      style={{ borderColor: depth === id ? "var(--accent)" : "var(--border)", background: depth === id ? "var(--accent-soft)" : "var(--surface)", color: "var(--text)" }}>
                      {L(lang, ar, en)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-1.5 text-sm font-bold text-ink">{L(lang, "مكان المركز", "Epicentre location")}</h3>
                <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={L(lang, "مكان الزلزال", "Earthquake location")}>
                  {([
                    ["city", "🏙️ مدينة مزدحمة", "🏙️ Crowded city"],
                    ["sea", "🌊 تحت البحر", "🌊 Under the sea"],
                    ["desert", "🏜️ صحراء فاضية", "🏜️ Empty desert"],
                  ] as const).map(([id, ar, en]) => (
                    <button key={id} type="button" role="radio" aria-checked={place === id} onClick={() => setPlace(id)}
                      className="rounded-xl border-2 px-3 py-2 text-start text-[13px] font-bold transition active:scale-[0.99]"
                      style={{ borderColor: place === id ? "var(--accent)" : "var(--border)", background: place === id ? "var(--accent-soft)" : "var(--surface)", color: "var(--text)" }}>
                      {L(lang, ar, en)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button type="button" onClick={triggerQuake} disabled={shaking}
              className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
              style={{ background: "var(--bad)" }}>
              <Zap className="h-5 w-5" /> {shaking ? L(lang, "الأرض بتتهز…", "The ground is shaking…") : L(lang, "أحدِث الزلزال!", "Trigger the quake!")}
            </button>

            <div className="mt-4 grid gap-2.5">
              <p className="rounded-2xl bg-surface2 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                <strong className="me-1" style={{ color: mag >= 7 ? "var(--bad)" : "var(--accent)" }}>
                  {L(lang, `التصنيف: ${effect.labelAr} (${num(mag, lang)} ريختر)`, `Class: ${effect.labelEn} (${mag} Richter)`)}
                </strong>
                {L(lang, `الناس هتحس بـ: ${effect.feelAr}`, `People feel: ${effect.feelEn}`)}
              </p>
              <p className="rounded-2xl bg-surface2 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                <strong className="me-1 text-accent">{L(lang, "الأضرار المتوقعة:", "Expected damage:")}</strong>
                {place === "desert" && mag < 8
                  ? L(lang, "في صحراء فاضية الأضرار قليلة جدًا مهما كانت القوة — الزلزال بيبقى كارثة لما يضرب مكان فيه ناس ومباني.", "In an empty desert damage stays tiny whatever the strength — a quake becomes a disaster when it strikes where people and buildings are.")
                  : L(lang, effect.damageAr, effect.damageEn)}
              </p>
              <p className="rounded-2xl bg-surface2 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                <strong className="me-1 text-accent">{L(lang, "مدى الإحساس:", "Felt range:")}</strong>
                {L(lang,
                  `هيتحس بيه في دايرة نصف قطرها حوالي ${num(feltRadius, lang)} كم حوالين المركز${depth === "deep" ? " — الزلازل العميقة بتتحس على مساحة أوسع لكن باهتزاز أضعف على السطح" : depth === "shallow" ? " — الزلازل الضحلة أعنف على السطح فوق البؤرة مباشرة" : ""}.`,
                  `Felt within roughly ${feltRadius} km of the epicentre${depth === "deep" ? " — deep quakes are felt over a wider area but shake the surface more weakly" : depth === "shallow" ? " — shallow quakes shake the surface most violently right above the focus" : ""}.`)}
              </p>
              {tsunamiRisk && (
                <p role="alert" className="flex items-start gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                  <Waves className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                  {L(lang, "خطر تسونامي! زلزال قوي وضحل تحت البحر: قاع البحر اتحرك فجأة ودفع الماء — موجة عملاقة ممكن توصل للشواطئ في دقائق. القاعدة الذهبية: لو حسيت بزلزال قوي وانت على الشاطئ، اجري لأرض عالية فورًا من غير ما تستنى تحذير.",
                    "Tsunami risk! A powerful shallow undersea quake: the sea floor lurched and shoved the water — a giant wave can reach the shores in minutes. The golden rule: if you feel a strong quake at the beach, run to high ground at once without waiting for a warning.")}
                </p>
              )}
              {place === "sea" && !tsunamiRisk && (
                <p className="flex items-start gap-1.5 rounded-2xl bg-surface2 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                  <Waves className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                  {L(lang, "لا خطر تسونامي بالتركيبة دي: التسونامي بيحتاج زلزال قوي (٧+) وضحل يحرّك قاع البحر رأسيًا.",
                    "No tsunami risk with this setup: a tsunami needs a powerful (7+) shallow quake that shifts the sea floor vertically.")}
                </p>
              )}
            </div>

            <div className="mt-4 rounded-2xl p-4" style={{ background: "var(--good-soft)" }}>
              <h3 className="flex items-center gap-2 font-display text-sm font-black text-ink">
                <ShieldCheck className="h-4.5 w-4.5" style={{ color: "var(--good)" }} />
                {L(lang, "لو حصل زلزال حقيقي — اعمل إيه؟", "If a real earthquake happens — what do you do?")}
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed text-ink">
                {LA(lang,
                  ["انزل تحت ترابيزة قوية واحمِ راسك، وابتعد عن الشبابيك والدواليب الطويلة.", "ما تستخدمش الأسانسير أبدًا، وانزل على السلم بعد ما الاهتزاز يقف.", "لو بره البيت: ابتعد عن المباني والأعمدة والأسلاك، وخليك في مكان مفتوح.", "بعد الزلزال استعد لهزات ارتدادية أضعف، واتبع تعليمات الدفاع المدني."],
                  ["Drop under a strong table and protect your head; stay away from windows and tall cupboards.", "Never use the lift; use the stairs after the shaking stops.", "If outdoors: move away from buildings, poles and wires, and stay in an open place.", "After the quake, expect weaker aftershocks and follow civil-defence instructions."]).map((s) => (
                  <li key={s} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} /> {s}</li>
                ))}
              </ul>
            </div>
          </div>
          <button type="button" onClick={() => setTab("learn")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: التحديات وبطاقات التعلّم", "Next station: challenges & learn cards")} <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}

      {/* ================= 5) CHALLENGES & LEARN CARDS ================= */}
      {tab === "learn" && (
        <div role="tabpanel" className="flex flex-col gap-4">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {best.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة خبير البراكين والزلازل — كسبتها!", "Volcano & Quake Expert badge — earned!")}</>
                  : <><Sparkles className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة خبير البراكين والزلازل", "Your road to the Volcano & Quake Expert badge")}</>}
              </span>
              <span className="text-dim">{num(progressPct, lang)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة خبير البراكين والزلازل", "Volcano & Quake Expert badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: best.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${num(challengesDone.length, lang)}/${num(CHALLENGES.length, lang)} · بطاقات التعلّم: ${num(best.cardsRead.length, lang)}/${num(CARDS.length, lang)} · أحسن اختبار: ${num(best.bestQuiz, lang)}/${num(QUIZ.length, lang)} (الشارة عند ٥ أو أكثر)`,
                `Challenges: ${challengesDone.length}/${CHALLENGES.length} · learn cards: ${best.cardsRead.length}/${CARDS.length} · best quiz: ${best.bestQuiz}/${QUIZ.length} (the badge needs 5 or more)`)}
            </p>
          </section>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Trophy className="h-5 w-5 text-accent" />
              {L(lang, "تحديات خبير البراكين والزلازل", "Volcano & Quake Expert Challenges")}
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {CHALLENGES.map((ch) => {
                const done = challengesDone.includes(ch.id);
                return (
                  <p key={ch.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm font-bold"
                    style={{ color: done ? "var(--good)" : "var(--text)" }}>
                    {done
                      ? <Check className="h-5 w-5 shrink-0" />
                      : <Mountain className="h-5 w-5 shrink-0 text-dim" />}
                    {L(lang, ch.titleAr, ch.titleEn)}
                  </p>
                );
              })}
            </div>
            <p className="mt-3 text-xs font-bold leading-relaxed text-dim">
              {L(lang, "التحديات بتتحقق من تجاربك في المحطات اللي فاتت: افتح الطبقات، جرّب الحدود، فجّر بأنواع مختلفة، واعمل زلزالًا قويًا وضحلًا تحت البحر عشان يظهر خطر التسونامي.",
                "The challenges are checked against your experiments in the stations before: open the layers, try the boundaries, erupt with different recipes, and trigger a powerful shallow undersea quake to raise the tsunami risk.")}
            </p>
          </section>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <BookOpen className="h-5 w-5 text-accent" />
              {L(lang, "بطاقات تعلّم البراكين والزلازل", "Volcano & Quake Learn Cards")}
            </h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {CARDS.map((card) => {
                const open = openCard === card.id;
                const read = best.cardsRead.includes(card.id);
                const Icon = card.icon;
                return (
                  <article key={card.id} className="rounded-2xl border border-line bg-bg">
                    <button type="button" onClick={() => {
                      setOpenCard(open ? null : card.id);
                      if (!read) bump((prev) => ({ cardsRead: [...prev.cardsRead, card.id] }));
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

          <button type="button" onClick={() => setTab("quiz")}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الأخيرة: الاختبار الختامي", "Final station: the final quiz")} <ArrowRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}

      {/* ================= 6) QUIZ ================= */}
      {tab === "quiz" && (
        <div role="tabpanel">
          {qDone ? (
            <div className="pop-in rounded-3xl border border-line bg-surface p-6 text-center shadow-sm">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft" style={{ color: "var(--gold)" }}>
                <Trophy className="h-8 w-8" />
              </span>
              <h2 className="mt-3 font-display text-2xl font-black text-ink">
                {L(lang, `جبت ${num(qScore, lang)} من ${num(QUIZ.length, lang)}`, `You scored ${qScore} of ${QUIZ.length}`)}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-dim">
                {qScore === QUIZ.length
                  ? L(lang, "علامة كاملة! انت كده فاهم الأرض من قشرتها لقلبها — الصفائح والبراكين والزلازل بقت لعبتك.", "A perfect score! You now understand Earth from its crust to its heart — plates, volcanoes and earthquakes are your game.")
                  : qScore >= 6
                    ? L(lang, "شغل قوي! راجع المحطات اللي غلطت في أسئلتها وهتلاقي الإجابة بتتشرح هناك بنفسك في التجربة.", "Strong work! Revisit the stations whose questions you missed — the experiments there explain the answers themselves.")
                    : L(lang, "بداية كويسة! ارجع جرّب محطات الطبقات والصفائح والبركان والزلزال بتركيز، وبعدين حاول الاختبار تاني.", "A good start! Go back and try the layers, plates, volcano and quake stations with focus, then retake the quiz.")}
              </p>
              <p className="mt-2 text-xs font-bold text-dim">
                {L(lang, `أحسن نتيجة محفوظة: ${num(Math.max(best.bestQuiz, qScore), lang)}/${num(QUIZ.length, lang)}`, `Saved best: ${Math.max(best.bestQuiz, qScore)}/${QUIZ.length}`)}
              </p>
              <p className="mt-2 text-sm font-bold" role="status" style={{ color: awarded !== null && awarded > 0 ? "var(--good)" : "var(--dim)" }}>
                {token
                  ? awarded !== null
                    ? awarded > 0
                      ? L(lang, `كسبت ${num(awarded, lang)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                      : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
                    : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
                  : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button type="button" onClick={restartQuiz}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                  <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Retake the quiz")}
                </button>
                <button type="button" onClick={() => setTab("layers")}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-base font-bold text-ink">
                  <Layers className="h-5 w-5" /> {L(lang, "ارجع لمحطات المحاكاة", "Back to the stations")}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-accentsoft px-3 py-1 text-sm font-bold text-accent">
                  {L(lang, `سؤال ${num(qIdx + 1, lang)} من ${num(QUIZ.length, lang)}`, `Question ${qIdx + 1} of ${QUIZ.length}`)}
                </span>
                <span className="ms-auto flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                  <Trophy className="h-4 w-4" /> {num(qScore, lang)}
                </span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={qIdx} aria-valuemin={0} aria-valuemax={QUIZ.length}
                aria-label={L(lang, "تقدم الاختبار", "Quiz progress")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(qIdx / QUIZ.length) * 100}%`, background: "var(--accent)" }} />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold leading-relaxed text-ink">{L(lang, quizQ.qAr, quizQ.qEn)}</h2>
              <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label={L(lang, "اختر إجابة", "Choose an answer")}>
                {LA(lang, quizQ.optionsAr, quizQ.optionsEn).map((opt, i) => {
                  const picked = qPicked === i;
                  const correct = qPicked !== null && i === quizQ.answer;
                  const wrong = picked && i !== quizQ.answer;
                  return (
                    <button key={i} type="button" role="radio" aria-checked={picked} disabled={qPicked !== null} onClick={() => answerQuiz(i)}
                      className="flex items-center gap-2 rounded-2xl border-2 p-3.5 text-start text-sm font-bold leading-relaxed transition active:scale-[0.99] disabled:opacity-100"
                      style={{
                        borderColor: correct ? "var(--good)" : wrong ? "var(--bad)" : "var(--border)",
                        background: correct ? "var(--good-soft)" : wrong ? "var(--bad-soft)" : "var(--surface)",
                        color: "var(--text)",
                      }}>
                      <span className="flex-1">{opt}</span>
                      {correct && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                      {wrong && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                    </button>
                  );
                })}
              </div>
              {qPicked !== null && (
                <div className="pop-in mt-3">
                  <p role="status" className="rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                    style={qPicked === quizQ.answer
                      ? { background: "var(--good-soft)", color: "var(--text)" }
                      : { background: "var(--bad-soft)", color: "var(--text)" }}>
                    <strong className="me-1" style={{ color: qPicked === quizQ.answer ? "var(--good)" : "var(--bad)" }}>
                      {qPicked === quizQ.answer ? L(lang, "صح!", "Correct!") : L(lang, "مش دي — الصح:", "Not that one — the answer:")}
                    </strong>
                    {L(lang, quizQ.whyAr, quizQ.whyEn)}
                  </p>
                  <button type="button" onClick={nextQuiz}
                    className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                    {qIdx + 1 >= QUIZ.length ? L(lang, "شوف النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
                    <ArrowRight className="h-5 w-5 rtl:rotate-180" />
                  </button>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 flex items-center gap-1.5 px-1 text-xs font-bold text-dim">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {L(lang, "كل إجابات الاختبار متشرحة عمليًا في محطات المحاكاة اللي فاتت — التجربة بنفسك هي أسرع مذاكرة.",
              "Every quiz answer is explained hands-on in the stations before it — experimenting yourself is the fastest revision.")}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 px-1 text-xs font-bold text-dim">
            <Home className="h-3.5 w-3.5 shrink-0" />
            {L(lang, `جرّبت لحد دلوقتي: ${num(best.boundariesSeen, lang)}/٣ حدود صفائح · ${num(best.eruptions, lang)} ثوران · ${num(best.quakes, lang)} زلزال`,
              `So far you tried: ${best.boundariesSeen}/3 plate boundaries · ${best.eruptions} eruptions · ${best.quakes} quakes`)}
          </p>
        </div>
      )}
    </main>
  );
}
