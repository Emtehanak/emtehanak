// محطة الطقس — the weather station.
//
// The student runs a real little weather station: three live
// controls — temperature, wind and rain (with humidity, cloud
// cover and air pressure beside them) — drive one animated sky
// scene and a full set of instrument readouts, and the station
// turns those readings into a weather condition (sunny, cloudy,
// rainy, stormy, snowy…) by the same logic a forecaster uses.
// From there the student learns to PREDICT: a forecast challenge
// shows only the instruments of a hidden day and asks for the
// coming weather, five Egyptian preset days load real local
// weather patterns (a Cairo summer noon, a khamsin dust wind, an
// Alexandria winter storm…), the five station instruments are
// explained one by one, and a quick quiz closes the screen.
// Everything is computed locally from the readings; the score and
// best are kept on the device, like the other labs.
//
// Advanced weather simulation (queue #12 completion, 2026-12-06):
// a fourth station follows a pressure FRONT — cold or warm —
// sweeping across the map over the student's fixed city, its
// readings interpolated between measured keyframes of the front's
// passage (a warm sector ahead, the squall line AT the front, a
// 13° temperature drop and rising pressure behind a cold front),
// beside six hands-on expert challenges checked against the
// simulation's own models, six learn cards (fronts, high & low
// pressure systems, cloud families, humidity & the dew point, how
// rain is born, Egypt's nawwas & khamsin), and a final quiz grown
// to 8 questions that pays REAL points (2 per correct answer)
// through recordChallengeResult (kind "weathersim"). Finishing
// the challenges, the cards and a ≥6/8 quiz earns the «خبير
// الطقس» Weather Expert badge; progress lives in the device
// store `weatherstation.v2`.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Cloud, CloudDrizzle, CloudFog,
  CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, Eye,
  Gauge, Lightbulb, ListChecks, Moon, Play, RotateCcw, Snowflake, Sparkles, Sun, Target,
  Thermometer, Trophy, Umbrella, Wind, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Weather condition — derived from the readings, never picked.
// ------------------------------------------------------------------
type ConditionId = "sunny" | "hot" | "partly" | "overcast" | "fog" | "drizzle" | "rain" | "storm" | "snow";

interface ConditionDef {
  id: ConditionId;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  adviceAr: string; adviceEn: string;
  icon: typeof Sun;
}

const CONDITIONS: Record<ConditionId, ConditionDef> = {
  sunny: {
    id: "sunny", icon: Sun,
    nameAr: "مشمس وصافي", nameEn: "Sunny & clear",
    descAr: "سماء صافية وشمس ساطعة — الغيوم قليلة جدًا فأشعة الشمس بتوصل للأرض بكامل قوتها.",
    descEn: "A clear sky and bright sun — clouds are so few that the sun's rays reach the ground at full strength.",
    adviceAr: "يوم جميل للعب بره! اشرب مية كتير وحط واقي شمس لو هتفضل في الشمس.",
    adviceEn: "A lovely day to play outside! Drink plenty of water and use sunscreen if you stay in the sun.",
  },
  hot: {
    id: "hot", icon: Sun,
    nameAr: "حار جدًا ومشمس", nameEn: "Very hot & sunny",
    descAr: "حرارة عالية مع شمس قوية — الهواء الساخن بيخلي الجسم يتعرّق بسرعة ويفقد ماءه.",
    descEn: "High heat with a strong sun — the hot air makes the body sweat fast and lose its water.",
    adviceAr: "خليك في الضل وقت الظهر، والبس فاتح وخفيف، واشرب مية على طول — واوعى تلعب رياضة عنيفة في عز الحر.",
    adviceEn: "Stay in the shade at noon, wear light loose clothes and keep drinking water — and never play hard sport in peak heat.",
  },
  partly: {
    id: "partly", icon: CloudSun,
    nameAr: "غائم جزئيًا", nameEn: "Partly cloudy",
    descAr: "غيوم متفرقة بتحجب الشمس أوقات وتسيبها أوقات — الحرارة معتدلة والجو لطيف غالبًا.",
    descEn: "Scattered clouds hide the sun at times and let it through at others — mild temperatures and mostly pleasant weather.",
    adviceAr: "جو مناسب لمعظم الأنشطة — خد جاكيت خفيف احتياطي لو هتتأخر بره.",
    adviceEn: "Good weather for most activities — take a light jacket just in case you stay out late.",
  },
  overcast: {
    id: "overcast", icon: Cloud,
    nameAr: "غائم تمامًا", nameEn: "Overcast",
    descAr: "طبقة غيوم رمادية بتغطي السما كلها وبتحجب الشمس — النهار بيبان باهت والحرارة أقل من المعتاد.",
    descEn: "A grey blanket of cloud covers the whole sky and blocks the sun — the day looks dull and feels cooler than usual.",
    adviceAr: "المطر مش أكيد، بس خليك مستعد: شنطة ضد المية وشمسية في الشنطة احتياطي.",
    adviceEn: "Rain is not certain, but be ready: a waterproof bag and an umbrella in your backpack just in case.",
  },
  fog: {
    id: "fog", icon: CloudFog,
    nameAr: "ضباب / شبورة", nameEn: "Foggy",
    descAr: "رطوبة عالية جدًا مع هواء بارد ساكن: بخار الماء بيتكاثف لقطرات صغيرة عائمة قريبة من الأرض فالرؤية بتقل جدًا.",
    descEn: "Very high humidity with cold, still air: water vapour condenses into tiny droplets floating near the ground, and visibility drops sharply.",
    adviceAr: "السواقة في الشبورة خطيرة — أنوار الشبورة وسرعة هادية، ولو ماشي على رجليك البس لون فاتح باين.",
    adviceEn: "Driving in fog is dangerous — fog lights and a slow speed, and if you are walking, wear a bright visible colour.",
  },
  drizzle: {
    id: "drizzle", icon: CloudDrizzle,
    nameAr: "رذاذ خفيف", nameEn: "Light drizzle",
    descAr: "قطرات مطر صغيرة جدًا وخفيفة بتنزل من غيوم منخفضة — بتبلّل الأرض على مهل من غير ما تعمل سيول.",
    descEn: "Very small, light raindrops falling from low clouds — they wet the ground slowly without making floods.",
    adviceAr: "شمسية خفيفة تكفي — والأرض ممكن تزلّق، خلي بالك وانت ماشي.",
    adviceEn: "A light umbrella is enough — and the ground can be slippery, so watch your step.",
  },
  rain: {
    id: "rain", icon: CloudRain,
    nameAr: "ممطر", nameEn: "Rainy",
    descAr: "غيوم ممطرة كثيفة والمطر نازل بانتظام — القطرات كبرت لدرجة إن الجاذبية بتسحبها للأرض.",
    descEn: "Thick rain clouds and steady rain — the droplets have grown heavy enough for gravity to pull them to the ground.",
    adviceAr: "شمسية ولبس ضد المية، وابعد عن الأماكن المنخفضة اللي بتتجمع فيها المية.",
    adviceEn: "An umbrella and waterproof clothes, and stay away from low spots where water collects.",
  },
  storm: {
    id: "storm", icon: CloudLightning,
    nameAr: "عاصفة رعدية", nameEn: "Thunderstorm",
    descAr: "مطر غزير مع رياح قوية وبرق ورعد: غيوم ركامية ضخمة وطاقة كبيرة في الجو — أخطر أنواع الطقس اليومي.",
    descEn: "Heavy rain with strong wind, lightning and thunder: huge cumulonimbus clouds and great energy in the air — the most dangerous everyday weather.",
    adviceAr: "ادخل مكان مغلق فورًا وابعد عن الشجر والمية والأماكن العالية — البرق بيضرب أعلى نقطة قريبة.",
    adviceEn: "Get indoors at once and stay away from trees, water and high places — lightning strikes the nearest high point.",
  },
  snow: {
    id: "snow", icon: CloudSnow,
    nameAr: "ثلجي", nameEn: "Snowy",
    descAr: "الحرارة حوالين الصفر أو تحته والمطر بيتحوّل لندف ثلج بتتكوّن من بلورات تلج سداسية بتسقط على مهل.",
    descEn: "Temperatures around or below zero turn the rain into snowflakes — six-sided ice crystals drifting slowly down.",
    adviceAr: "البس طبقات كتير وجوانتي وطاقية — الثلج نادر في مصر لكنه بيحصل فوق جبال سيناء وسانت كاترين.",
    adviceEn: "Wear many layers, gloves and a hat — snow is rare in Egypt but it does fall on the Sinai mountains and Saint Catherine.",
  },
};

// The forecaster's logic: rain + temperature decide precipitation,
// wind decides storm, humidity + still cold air decides fog, and
// cloud cover decides how sunny what remains is.
function conditionOf(temp: number, wind: number, rain: number, humidity: number, clouds: number): ConditionId {
  if (rain >= 2 && temp <= 1) return "snow";
  if (rain >= 3 && wind >= 45) return "storm";
  if (rain >= 3) return "rain";
  if (rain === 2) return "rain";
  if (rain === 1) return "drizzle";
  if (humidity >= 92 && wind <= 8 && temp <= 18) return "fog";
  if (clouds >= 80) return "overcast";
  if (clouds >= 35) return "partly";
  if (temp >= 35) return "hot";
  return "sunny";
}

// Feels-like: wind chill in the cold, heat index in humid heat —
// the standard school-level approximations of both formulas.
function feelsLike(temp: number, wind: number, humidity: number): number {
  if (temp <= 10 && wind > 5) {
    const v = Math.pow(wind, 0.16);
    return Math.round(13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * temp * v);
  }
  if (temp >= 30 && humidity >= 40) {
    return Math.round(temp + (humidity - 40) * 0.09 + (temp - 30) * 0.22);
  }
  return temp;
}

// Beaufort scale (wind in km/h → force + name).
const BEAUFORT: Array<{ max: number; ar: string; en: string }> = [
  { max: 1, ar: "ساكن — الدخان بيطلع عمودي", en: "Calm — smoke rises vertically" },
  { max: 5, ar: "هواء خفيف — بيحرّك الدخان بس", en: "Light air — only drifts smoke" },
  { max: 11, ar: "نسيم خفيف — بيتحس على الوش", en: "Light breeze — felt on the face" },
  { max: 19, ar: "نسيم لطيف — بيحرّك الورق والفروع الصغيرة", en: "Gentle breeze — moves leaves & small twigs" },
  { max: 28, ar: "نسيم معتدل — بيحرّك الفروع ويثير التراب", en: "Moderate breeze — moves branches, raises dust" },
  { max: 38, ar: "نسيم نشيط — الشجر الصغير بيتمايل", en: "Fresh breeze — small trees sway" },
  { max: 49, ar: "نسيم قوي — الفروع الكبيرة بتتحرك والمشي بيصعب", en: "Strong breeze — large branches move, walking gets harder" },
  { max: 61, ar: "رياح شديدة — الشجر كله بيتحرك", en: "Near gale — whole trees move" },
  { max: 74, ar: "عاصفة هوائية — بتكسّر فروع وتقاوم المشي", en: "Gale — breaks twigs, resists walking" },
  { max: 88, ar: "عاصفة قوية — ضرر بسيط للمباني", en: "Strong gale — slight damage to buildings" },
  { max: 102, ar: "عاصفة شديدة — بتقلع شجر", en: "Storm — uproots trees" },
  { max: 117, ar: "عاصفة عنيفة — دمار واسع", en: "Violent storm — widespread damage" },
  { max: 999, ar: "إعصار — دمار هائل", en: "Hurricane — immense destruction" },
];
function beaufortOf(wind: number): { force: number; ar: string; en: string } {
  const i = BEAUFORT.findIndex((b) => wind <= b.max);
  const idx = i === -1 ? BEAUFORT.length - 1 : i;
  const def = BEAUFORT[idx] ?? BEAUFORT[0]!;
  return { force: idx, ar: def.ar, en: def.en };
}

// Wind direction names (the direction the wind comes FROM).
const WIND_DIRS = [
  { id: 0, ar: "شمالية", en: "Northerly" },
  { id: 45, ar: "شمالية شرقية", en: "North-easterly" },
  { id: 90, ar: "شرقية", en: "Easterly" },
  { id: 135, ar: "جنوبية شرقية", en: "South-easterly" },
  { id: 180, ar: "جنوبية", en: "Southerly" },
  { id: 225, ar: "جنوبية غربية", en: "South-westerly" },
  { id: 270, ar: "غربية", en: "Westerly" },
  { id: 315, ar: "شمالية غربية", en: "North-westerly" },
];

// ------------------------------------------------------------------
// Preset days — real Egyptian weather patterns.
// ------------------------------------------------------------------
interface Preset { nameAr: string; nameEn: string; temp: number; wind: number; rain: number; humidity: number; clouds: number; pressure: number; dir: number; noteAr: string; noteEn: string }
const PRESETS: Preset[] = [
  {
    nameAr: "ظهر صيف في القاهرة", nameEn: "A Cairo summer noon",
    temp: 38, wind: 14, rain: 0, humidity: 28, clouds: 5, pressure: 1012, dir: 315,
    noteAr: "صيف القاهرة المعتاد: شمس قوية ورياح شمالية غربية خفيفة بتلطّف الجو شوية — والمطر في الصيف شبه مستحيل.",
    noteEn: "A typical Cairo summer: a strong sun and a light north-westerly breeze softening the heat a little — summer rain is almost impossible.",
  },
  {
    nameAr: "يوم خماسين مترب", nameEn: "A dusty khamsin day",
    temp: 34, wind: 52, rain: 0, humidity: 15, clouds: 30, pressure: 1002, dir: 180,
    noteAr: "الخماسين: رياح جنوبية حارة جافة جاية من الصحرا في الربيع، محمّلة بالرمل والتراب وبتعكّر السما وبتقلل الرؤية.",
    noteEn: "The khamsin: a hot, dry southerly wind off the desert in spring, loaded with sand and dust that murks the sky and cuts visibility.",
  },
  {
    nameAr: "عاصفة شتوية في إسكندرية", nameEn: "An Alexandria winter storm",
    temp: 13, wind: 58, rain: 4, humidity: 84, clouds: 95, pressure: 998, dir: 270,
    noteAr: "نوات الشتا على ساحل المتوسط: منخفض جوي بيجيب مطر غزير ورياح غربية قوية وأمواج عالية على الكورنيش.",
    noteEn: "A winter “nawwa” on the Mediterranean coast: a low-pressure system brings heavy rain, strong westerly winds and high waves over the Corniche.",
  },
  {
    nameAr: "صباح شبورة على الدلتا", nameEn: "A foggy Delta morning",
    temp: 11, wind: 3, rain: 0, humidity: 96, clouds: 20, pressure: 1024, dir: 0,
    noteAr: "ليالي الشتا الصافية بتبرّد الأرض بسرعة، فبخار المية بيتكاثف شبورة كثيفة الصبح بدري — وبتختفي أول ما الشمس تسخّن الجو.",
    noteEn: "Clear winter nights cool the ground fast, so water vapour condenses into thick early-morning fog — which vanishes once the sun warms the air.",
  },
  {
    nameAr: "يوم ربيعي لطيف في الجيزة", nameEn: "A gentle Giza spring day",
    temp: 24, wind: 18, rain: 0, humidity: 45, clouds: 40, pressure: 1018, dir: 315,
    noteAr: "ربيع معتدل: غيوم متفرقة ونسيم لطيف — أنسب جو للرحلات والمدرسة بره البيت.",
    noteEn: "A mild spring: scattered clouds and a gentle breeze — the best weather for trips and outdoor school.",
  },
  {
    nameAr: "ليلة ثلج فوق سانت كاترين", nameEn: "A snowy night over Saint Catherine",
    temp: -2, wind: 22, rain: 3, humidity: 78, clouds: 90, pressure: 1010, dir: 270,
    noteAr: "فوق جبال سيناء العالية الحرارة بتنزل تحت الصفر في الشتا، فالمطر بيتحول لثلج بيغطي الجبل والدير — أبرد مكان في مصر.",
    noteEn: "High in the Sinai mountains the temperature drops below zero in winter, so rain turns to snow covering the mountain and the monastery — Egypt's coldest place.",
  },
];

// ------------------------------------------------------------------
// Forecast challenge — instruments shown, condition hidden.
// ------------------------------------------------------------------
interface Scenario { placeAr: string; placeEn: string; temp: number; wind: number; rain: number; humidity: number; clouds: number; pressure: number; trendAr: string; trendEn: string; answer: ConditionId; whyAr: string; whyEn: string }
const SCENARIOS: Scenario[] = [
  {
    placeAr: "القاهرة — بكرة الظهر", placeEn: "Cairo — tomorrow at noon",
    temp: 36, wind: 12, rain: 0, humidity: 25, clouds: 8, pressure: 1016, trendAr: "الضغط ثابت ومرتفع", trendEn: "Pressure steady and high",
    answer: "hot",
    whyAr: "حرارة ٣٦ مع غيوم ٨٪ بس وضغط مرتفع ثابت = شمس قوية وحر — الضغط المرتفع بيمنع تكوّن الغيوم الممطرة.",
    whyEn: "36° with only 8% cloud and steady high pressure means a strong sun and heat — high pressure stops rain clouds from forming.",
  },
  {
    placeAr: "الإسكندرية — الليلة", placeEn: "Alexandria — tonight",
    temp: 14, wind: 55, rain: 4, humidity: 86, clouds: 96, pressure: 996, trendAr: "الضغط بينزل بسرعة", trendEn: "Pressure falling fast",
    answer: "storm",
    whyAr: "مطر غزير + رياح ٥٥ كم/س + ضغط نازل بسرعة = عاصفة. نزول الضغط السريع هو أشهر علامة على طقس سيئ جاي.",
    whyEn: "Heavy rain + 55 km/h wind + fast-falling pressure = a storm. Fast-falling pressure is the most famous sign of bad weather coming.",
  },
  {
    placeAr: "الفيوم — الفجر", placeEn: "Fayoum — at dawn",
    temp: 10, wind: 2, rain: 0, humidity: 97, clouds: 15, pressure: 1025, trendAr: "الضغط مرتفع والجو ساكن", trendEn: "Pressure high, air still",
    answer: "fog",
    whyAr: "رطوبة ٩٧٪ مع هواء ساكن تمامًا وبرودة الفجر = شبورة: البخار بيتكاثف قريب من الأرض والرؤية هتقل جدًا.",
    whyEn: "97% humidity with perfectly still air and dawn cold means fog: the vapour condenses near the ground and visibility will drop sharply.",
  },
  {
    placeAr: "الأقصر — بعد الظهر", placeEn: "Luxor — in the afternoon",
    temp: 27, wind: 20, rain: 0, humidity: 40, clouds: 45, pressure: 1015, trendAr: "الضغط ثابت", trendEn: "Pressure steady",
    answer: "partly",
    whyAr: "غيوم ٤٥٪ من غير مطر وحرارة معتدلة = غائم جزئيًا: الشمس هتظهر وتختفي والجو لطيف.",
    whyEn: "45% cloud with no rain and mild heat means partly cloudy: the sun will come and go and the weather stays pleasant.",
  },
  {
    placeAr: "سانت كاترين — بالليل", placeEn: "Saint Catherine — at night",
    temp: -3, wind: 18, rain: 3, humidity: 80, clouds: 88, pressure: 1009, trendAr: "الضغط بينزل ببطء", trendEn: "Pressure falling slowly",
    answer: "snow",
    whyAr: "هطول مع حرارة −٣ (تحت الصفر) = الثلج بدل المطر، لأن القطرات بتتجمد وهي نازلة وبتوصل الأرض ندف بيضاء.",
    whyEn: "Precipitation at −3° (below zero) means snow instead of rain, because the droplets freeze on the way down and land as white flakes.",
  },
  {
    placeAr: "طنطا — الصبح", placeEn: "Tanta — in the morning",
    temp: 19, wind: 10, rain: 1, humidity: 74, clouds: 82, pressure: 1011, trendAr: "الضغط ثابت", trendEn: "Pressure steady",
    answer: "drizzle",
    whyAr: "هطول خفيف جدًا (رذاذ) من غيوم كثيفة منخفضة مع رياح هادية = رذاذ بيبلّل على مهل، مش مطر غزير ولا عاصفة.",
    whyEn: "Very light precipitation (drizzle) from thick low cloud with calm wind means drizzle that wets slowly — not heavy rain and not a storm.",
  },
];
const FORECAST_OPTIONS: ConditionId[] = ["sunny", "hot", "partly", "overcast", "fog", "drizzle", "rain", "storm", "snow"];

// ------------------------------------------------------------------
// Weather fronts — the boundary between two air masses, sweeping
// across the map over the student's fixed city. The readings at
// the city are interpolated between keyframes of a real front's
// passage; `dist` is the front's signed distance from the city in
// map percent — negative while the front is still approaching,
// positive once it has passed. The cold front carries the textbook
// signature: a warm sector ahead (28°), a squall line AT the line
// itself (rain 4 + wind 48 → the station's own condition logic
// names it "storm"), then a 13° temperature drop, rising pressure
// and a clearing sky behind it. The warm front approaches with a
// long grey drizzle and leaves a gentle warm sector behind.
// ------------------------------------------------------------------
type FrontKind = "cold" | "warm";
interface FrontFrame { dist: number; temp: number; pressure: number; humidity: number; clouds: number; wind: number; rain: number; dirDeg: number }
const FRONT_FRAMES: Record<FrontKind, FrontFrame[]> = {
  cold: [
    { dist: -50, temp: 27, pressure: 1014, humidity: 45, clouds: 20, wind: 18, rain: 0, dirDeg: 180 },
    { dist: -25, temp: 28, pressure: 1009, humidity: 58, clouds: 45, wind: 24, rain: 0, dirDeg: 180 },
    { dist: -10, temp: 28, pressure: 1004, humidity: 70, clouds: 70, wind: 32, rain: 1, dirDeg: 200 },
    { dist: 0, temp: 24, pressure: 1000, humidity: 85, clouds: 100, wind: 48, rain: 4, dirDeg: 250 },
    { dist: 10, temp: 19, pressure: 1003, humidity: 70, clouds: 75, wind: 42, rain: 2, dirDeg: 300 },
    { dist: 25, temp: 16, pressure: 1010, humidity: 52, clouds: 35, wind: 30, rain: 0, dirDeg: 315 },
    { dist: 50, temp: 15, pressure: 1018, humidity: 42, clouds: 12, wind: 20, rain: 0, dirDeg: 315 },
  ],
  warm: [
    { dist: -50, temp: 12, pressure: 1016, humidity: 55, clouds: 30, wind: 14, rain: 0, dirDeg: 135 },
    { dist: -25, temp: 13, pressure: 1011, humidity: 68, clouds: 60, wind: 16, rain: 1, dirDeg: 135 },
    { dist: -10, temp: 14, pressure: 1006, humidity: 80, clouds: 85, wind: 18, rain: 1, dirDeg: 160 },
    { dist: 0, temp: 16, pressure: 1002, humidity: 88, clouds: 95, wind: 20, rain: 2, dirDeg: 180 },
    { dist: 10, temp: 20, pressure: 1004, humidity: 78, clouds: 60, wind: 22, rain: 1, dirDeg: 180 },
    { dist: 25, temp: 22, pressure: 1008, humidity: 65, clouds: 35, wind: 20, rain: 0, dirDeg: 200 },
    { dist: 50, temp: 23, pressure: 1012, humidity: 58, clouds: 20, wind: 18, rain: 0, dirDeg: 200 },
  ],
};
function frontReadings(kind: FrontKind, dist: number): { temp: number; pressure: number; humidity: number; clouds: number; wind: number; rain: number; dirDeg: number } {
  const frames = FRONT_FRAMES[kind];
  const d = Math.max(-50, Math.min(50, dist));
  let a = frames[0]!;
  let b = frames[frames.length - 1]!;
  for (let i = 0; i < frames.length - 1; i++) {
    const f0 = frames[i]!;
    const f1 = frames[i + 1]!;
    if (d >= f0.dist && d <= f1.dist) { a = f0; b = f1; break; }
  }
  const span = b.dist - a.dist;
  const k = span === 0 ? 0 : (d - a.dist) / span;
  const mix = (x: number, y: number) => x + (y - x) * k;
  return {
    temp: Math.round(mix(a.temp, b.temp)),
    pressure: Math.round(mix(a.pressure, b.pressure)),
    humidity: Math.round(mix(a.humidity, b.humidity)),
    clouds: Math.round(mix(a.clouds, b.clouds)),
    wind: Math.round(mix(a.wind, b.wind)),
    rain: Math.round(mix(a.rain, b.rain)),
    dirDeg: Math.round(mix(a.dirDeg, b.dirDeg)),
  };
}

// ------------------------------------------------------------------
// Learn cards — six short lessons the fronts station and the quiz
// draw on, each closing with a golden rule.
// ------------------------------------------------------------------
const CARDS: {
  id: string; icon: typeof Wind;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}[] = [
  {
    id: "k1", icon: Wind,
    titleAr: "الجبهات الهوائية: حدود بين جيوش الهواء", titleEn: "Weather fronts: borders between armies of air",
    bodyAr: "الهواء فوق الأرض مش كتلة واحدة: هو كتل ضخمة (كتل هوائية) لكل واحدة حرارة ورطوبة مختلفة، والحد بين كتلتين هو «الجبهة». الجبهة الباردة بتزق الهواء الدافئ لفوق بسرعة، فتتكوّن غيوم ركامية برجية ومطر غزير وعواصف في شريط ضيق بيعدي بسرعة — ووراها هواء بارد وسما صافية. الجبهة الدافئة بتزحف فوق الهواء البارد على مهلها، فبتجيب غيومًا طبقية ورذاذًا طويلًا لساعات، وبعدين دفئًا هادئًا.",
    bodyEn: "The air above Earth is not one mass: it is huge blocks (air masses), each with its own temperature and humidity, and the border between two of them is a “front”. A cold front shoves the warm air up fast, building towering cumulus, heavy rain and storms in a narrow band that passes quickly — with cold air and a clear sky behind it. A warm front creeps slowly up over the cold air, bringing layered cloud and long drizzle for hours, then gentle warmth.",
    ruleAr: "الجبهة هي الحد بين كتلتين هوائيتين مختلفتين — وأعنف الطقس بيحصل عند الحدود.",
    ruleEn: "A front is the border between two different air masses — and the wildest weather happens at the borders.",
  },
  {
    id: "k2", icon: Gauge,
    titleAr: "المرتفع والمنخفض الجوي: محرّكا الطقس", titleEn: "Highs and lows: the engines of weather",
    bodyAr: "في المنخفض الجوي الهواء بيصعد لفوق، فبيبرد وهو بيطلع ويتكاثف بخاره غيومًا ومطرًا، والرياح بتجري ناحية المركز من كل الاتجاهات. في المرتفع الجوي الهواء بينزل لتحت فبيسخن وبيجف وهو نازل، فالغيوم بتتفرق والسما بتصفى والجو بيستقر. مصر في الصيف تحت تأثير مرتفع شبه مداري عشان كده صيفها جاف، وفي الشتا بتعدي عليها منخفضات البحر المتوسط من الغرب للشرق وبتجيب مطر الساحل.",
    bodyEn: "In a low-pressure system the air rises, cools as it climbs and condenses its vapour into cloud and rain, while winds rush toward the centre from every side. In a high, the air sinks, warming and drying as it descends, so clouds scatter, the sky clears and the weather settles. Egypt sits under a subtropical high in summer — that is why its summers are dry — while in winter Mediterranean lows cross it from west to east and bring the coastal rain.",
    ruleAr: "منخفض = صعود وغيوم ومطر، ومرتفع = نزول وصفاء واستقرار.",
    ruleEn: "Low = rising air, cloud and rain; high = sinking air, clear skies and calm.",
  },
  {
    id: "k3", icon: Cloud,
    titleAr: "أنواع الغيوم ورسائلها", titleEn: "Cloud families and their messages",
    bodyAr: "الغيوم الركامية البيضاء المنتفخة زي كرات القطن بتيجي من صعود هادي للهواء الدافئ وبتعني جوًا لطيفًا غالبًا. الركام المزني — برج غامق ضخم بيكبر بسرعة — هو سحابة العواصف الرعدية والمطر الغزير والبرق. الغيوم الطبقية الرمادية اللي بتغطي السما كلها زي بطانية بتجيب مطرًا هاديًا طويلًا، والسمحاقية العالية الرفيعة الشفافة بتبشّر غالبًا بجبهة دافئة في الطريق خلال يوم.",
    bodyEn: "White puffy cumulus, like balls of cotton, come from gently rising warm air and usually mean pleasant weather. Cumulonimbus — a huge dark tower growing fast — is the thunderstorm cloud of heavy rain and lightning. Grey stratus covering the whole sky like a blanket brings long, gentle rain, while the thin, high, transparent cirrus often announces a warm front on its way within a day.",
    ruleAr: "شكل الغيمة بيحكي قصتها: منتفخة وبرجية = صعود قوي، وطبقة ممتدة = صعود هادي.",
    ruleEn: "A cloud's shape tells its story: puffy and towering = strong rising air; a spread-out layer = gentle rising.",
  },
  {
    id: "k4", icon: Droplets,
    titleAr: "الرطوبة ونقطة الندى والشبورة", titleEn: "Humidity, the dew point and fog",
    bodyAr: "الرطوبة النسبية بتقارن بخار الماء اللي في الهواء دلوقتي بأقصى كمية يقدر الهواء يشيلها عند نفس الحرارة — والهواء الدافئ بيشيل بخارًا أكتر من البارد. لما الهواء يبرد بالليل لحد «نقطة الندى»، البخار الزائد بيتكاثف: لو التكاثف حصل فوق بيبقى سحابة، ولو عند الأرض بيبقى شبورة أو ندى على العشب والزجاج. عشان كده شبورة الدلتا بتتكوّن في ليالي الشتا الصافية الساكنة وبتختفي مع شروق الشمس.",
    bodyEn: "Relative humidity compares the vapour in the air now with the most that air can hold at the same temperature — and warm air holds more vapour than cold. When air cools at night down to its “dew point”, the extra vapour condenses: up high it becomes cloud, and at the ground it becomes fog, or dew on grass and glass. That is why Delta fog forms on clear, still winter nights and vanishes at sunrise.",
    ruleAr: "رطوبة عالية + تبريد لحد نقطة الندى = تكاثف: غيوم في السما أو شبورة على الأرض.",
    ruleEn: "High humidity + cooling to the dew point = condensation: cloud in the sky or fog on the ground.",
  },
  {
    id: "k5", icon: CloudRain,
    titleAr: "إزاي بييجي المطر؟", titleEn: "How is rain born?",
    bodyAr: "الشمس بتبخّر ماء البحار والأنهار، والبخار بيصعد مع الهواء الدافئ وبيبرد وهو بيطلع، فيتكاثف على ذرات غبار دقيقة وبيعمل قطرات سحابة صغيرة جدًا — أخف من إن الجاذبية تشدّها. القطرات بتتصادم وتندمج وتكبر جوه السحابة، ولما توصل لحوالي نصف ملليمتر بتبقى تقيلة كفاية فتنزل مطرًا. من غير صعود وتبريد مفيش مطر — عشان كده مرتفع الصيف بيمنع مطر مصر تمامًا تقريبًا.",
    bodyEn: "The sun evaporates the water of seas and rivers; the vapour rises with the warm air and cools as it climbs, condensing on tiny dust specks into cloud droplets far too light for gravity to pull down. The droplets collide and merge and grow inside the cloud, and at about half a millimetre they become heavy enough to fall as rain. Without rising and cooling there is no rain — which is why the summer high almost completely blocks Egypt's rain.",
    ruleAr: "المطر محتاج ثلاث خطوات: تبخّر، ثم صعود وتبريد، ثم تكاثف لقطرات ثقيلة كفاية.",
    ruleEn: "Rain needs three steps: evaporation, then rising and cooling, then condensation into droplets heavy enough to fall.",
  },
  {
    id: "k6", icon: Sun,
    titleAr: "طقس مصر على الخريطة: النوات والخماسين", titleEn: "Egypt's weather map: nawwas and the khamsin",
    bodyAr: "في الشتا بتتوالى على ساحل مصر منخفضات البحر المتوسط، وكل موجة مطر ورياح قوية ليها اسم شعبي قديم عند الصيادين: «نوة المكنسة» و«نوة الفيضة الكبيرة» و«نوة الشمس الكبيرة» وغيرها — وكلها جبهات ومنخفضات بتعدي من الغرب للشرق. وفي الربيع بتتكوّن منخفضات صحراوية بتسحب رياحًا جنوبية حارة جافة محمّلة بالرمل (الخماسين) لمدة يوم أو اتنين، لحد ما تعدي جبهتها الباردة فينقلب الجو ويلطّف فجأة.",
    bodyEn: "In winter, Mediterranean lows roll across Egypt's coast one after another, and every wave of rain and strong wind has an old popular name among the fishermen: the “Broom nawwa”, the “Great Flood nawwa”, the “Great Sun nawwa” and more — all of them fronts and lows crossing from west to east. In spring, desert lows form and drag hot, dry, sand-loaded southerly winds (the khamsin) for a day or two, until their cold front passes and the weather suddenly turns mild.",
    ruleAr: "شتاء مصر = منخفضات المتوسط من الغرب، وربيعها = منخفضات الصحرا والخماسين.",
    ruleEn: "Egypt's winter = Mediterranean lows from the west; its spring = desert lows and the khamsin.",
  },
];

// ------------------------------------------------------------------
// Expert challenges — every one is checked against the
// simulation's own models: the forecast challenge can be answered
// 6/6 (its answers are the model's own conditions), 6 preset days
// exist to load, the cold front's squall line IS a storm by the
// station's condition logic (rain 4 + wind 48), the cold front's
// keyframes drop the temperature 28° → 15° (a 13° fall), and fog
// (humidity ≥ 92 + wind ≤ 8 + temp ≤ 18) and snow (precipitation
// at ≤ 1°) are both reachable on the main station's sliders — the
// Delta-fog and Saint-Catherine presets land on them directly.
// ------------------------------------------------------------------
const CHALLENGES: { id: string; titleAr: string; titleEn: string }[] = [
  { id: "c1", titleAr: "متنبئ الطقس: اتنبأ صح في ٤ أيام على الأقل من ٦ في تحدي التنبؤ", titleEn: "Weather forecaster: forecast at least 4 of the 6 days right in the forecast challenge" },
  { id: "c2", titleAr: "مستكشف مصر: حمّل ٤ أيام مختلفة من أيام طقس مصر الجاهزة", titleEn: "Egypt explorer: load 4 different ready Egyptian weather days" },
  { id: "c3", titleAr: "قلب العاصفة: مرّر جبهة باردة فوق المدينة وهي في حالة عاصفة", titleEn: "Heart of the storm: pass a cold front over the city while it is a storm" },
  { id: "c4", titleAr: "سقوط الحرارة: سجّل حرارة قبل الجبهة الباردة وحرارة بعدها بفرق ٨ درجات على الأقل", titleEn: "The temperature drop: record a temperature before the cold front and one after it, at least 8° apart" },
  { id: "c5", titleAr: "صانع الشبورة: اصنع حالة شبورة في محطة الطقس", titleEn: "Fog maker: create a foggy condition at the weather station" },
  { id: "c6", titleAr: "صانع الثلج: اصنع حالة ثلجية في محطة الطقس", titleEn: "Snow maker: create a snowy condition at the weather station" },
];

function challengesOf(s: WsStore): string[] {
  const done: string[] = [];
  if (s.bestForecast >= 4) done.push("c1");
  if (s.presetsSeen.length >= 4) done.push("c2");
  if (s.frontStorm) done.push("c3");
  if (s.coldBefore !== null && s.coldAfter !== null && s.coldBefore - s.coldAfter >= 8) done.push("c4");
  if (s.sawFog) done.push("c5");
  if (s.sawSnow) done.push("c6");
  return done;
}

// ------------------------------------------------------------------
// Persistence — the advanced progress store (v2), kept on the
// device like the other labs' stores: which preset days were
// loaded, the best forecast run, the front observations, the
// cards read and the best final-quiz score.
// ------------------------------------------------------------------
const STORE_KEY = "weatherstation.v2";
interface WsStore {
  presetsSeen: string[]; bestForecast: number;
  sawFog: boolean; sawSnow: boolean; frontStorm: boolean;
  coldBefore: number | null; coldAfter: number | null;
  cardsRead: string[]; bestQuiz: number; master: boolean;
}
const EMPTY_STORE: WsStore = {
  presetsSeen: [], bestForecast: 0,
  sawFog: false, sawSnow: false, frontStorm: false,
  coldBefore: null, coldAfter: null,
  cardsRead: [], bestQuiz: 0, master: false,
};
function withMaster(s: WsStore): WsStore {
  return {
    ...s,
    master: challengesOf(s).length >= CHALLENGES.length
      && s.cardsRead.length >= CARDS.length
      && s.bestQuiz >= 6,
  };
}
function loadStore(): WsStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<WsStore>;
    return withMaster({
      presetsSeen: Array.isArray(p.presetsSeen) ? p.presetsSeen.filter((x): x is string => typeof x === "string") : [],
      bestForecast: typeof p.bestForecast === "number" ? p.bestForecast : 0,
      sawFog: p.sawFog === true,
      sawSnow: p.sawSnow === true,
      frontStorm: p.frontStorm === true,
      coldBefore: typeof p.coldBefore === "number" ? p.coldBefore : null,
      coldAfter: typeof p.coldAfter === "number" ? p.coldAfter : null,
      cardsRead: Array.isArray(p.cardsRead) ? p.cardsRead.filter((x): x is string => typeof x === "string") : [],
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      master: p.master === true,
    });
  } catch { return { ...EMPTY_STORE }; }
}
function saveStore(s: WsStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Instruments
// ------------------------------------------------------------------
interface Instrument { id: string; icon: typeof Thermometer; nameAr: string; nameEn: string; unitAr: string; unitEn: string; descAr: string; descEn: string }
const INSTRUMENTS: Instrument[] = [
  {
    id: "thermo", icon: Thermometer,
    nameAr: "الترمومتر", nameEn: "Thermometer", unitAr: "الدرجة المئوية (°C)", unitEn: "Degrees Celsius (°C)",
    descAr: "بيقيس حرارة الهواء — وبيتحط دايمًا في الضل جوه صندوق خشبي أبيض مهوّى (صندوق ستيفنسون) عشان الشمس ما تسخّنهوش وتكدب القراءة.",
    descEn: "It measures the air temperature — and it is always kept in the shade inside a white ventilated wooden box (a Stevenson screen) so the sun cannot heat it and fake the reading.",
  },
  {
    id: "anemo", icon: Wind,
    nameAr: "الأنيمومتر", nameEn: "Anemometer", unitAr: "كيلومتر/ساعة (كم/س)", unitEn: "Kilometres per hour (km/h)",
    descAr: "بيقيس سرعة الرياح: ثلاث أو أربع أكواب صغيرة بتلف مع الهوا، وعدد لفاتها بيتحوّل لسرعة. ودوّارة الرياح جنبه بتقول الرياح جاية من أي اتجاه.",
    descEn: "It measures wind speed: three or four small cups spin with the air, and their turns are converted into a speed. A wind vane beside it tells which direction the wind comes FROM.",
  },
  {
    id: "rain", icon: CloudRain,
    nameAr: "مقياس المطر", nameEn: "Rain gauge", unitAr: "المليمتر (مم)", unitEn: "Millimetres (mm)",
    descAr: "قمع بيجمع ماء المطر في أنبوبة مدرّجة: ارتفاع الماء بالمليمتر هو كمية المطر — ١٠ مم مطر معناها إن الأرض غطاها ماء بعمق سنتيمتر كامل.",
    descEn: "A funnel collects rainwater into a graduated tube: the water's height in millimetres is the rainfall — 10 mm of rain means the ground was covered by a full centimetre of water.",
  },
  {
    id: "baro", icon: Gauge,
    nameAr: "البارومتر", nameEn: "Barometer", unitAr: "الهكتوباسكال (hPa)", unitEn: "Hectopascals (hPa)",
    descAr: "بيقيس ضغط الهواء — وهو نجم التنبؤ: الضغط المرتفع الثابت بيبشّر بجو صافي، ونزوله السريع بيحذّر من عاصفة جاية، حتى قبل ما الغيوم تبان.",
    descEn: "It measures air pressure — the star of forecasting: steady high pressure promises clear weather, while a fast fall warns of a coming storm, even before the clouds appear.",
  },
  {
    id: "hygro", icon: Droplets,
    nameAr: "الهيجرومتر", nameEn: "Hygrometer", unitAr: "النسبة المئوية (%)", unitEn: "Percent (%)",
    descAr: "بيقيس رطوبة الهواء: كمية بخار الماء اللي الهوا شايلها مقارنة بأقصى كمية يقدر يشيلها. رطوبة فوق ٩٠٪ مع برد وسكون = شبورة أكيدة تقريبًا.",
    descEn: "It measures air humidity: how much water vapour the air is carrying compared with the most it can hold. Humidity above 90% with cold and calm almost guarantees fog.",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optsAr: string[]; optsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "الفرق بين «الطقس» و«المناخ» هو…",
    qEn: "The difference between “weather” and “climate” is…",
    optsAr: ["الطقس عن الحرارة والمناخ عن المطر", "الطقس حالة الجو أيام قليلة، والمناخ متوسط الطقس سنين طويلة", "مفيش فرق", "المناخ بييجي في الشتا بس"],
    optsEn: ["Weather is about heat, climate about rain", "Weather is the sky for a few days; climate is the average weather over many years", "There is no difference", "Climate only comes in winter"],
    answer: 1,
    whyAr: "الطقس بيتغير من يوم ليوم، أما المناخ فهو «عادة» طقس المكان على مدى ٣٠ سنة تقريبًا — مصر مناخها حار جاف صيفًا ودافئ ممطر شتاءً على السواحل.",
    whyEn: "Weather changes day by day, while climate is a place's weather “habit” over about 30 years — Egypt's climate is hot and dry in summer, mild with coastal rain in winter.",
  },
  {
    qAr: "أنيمومتر بيلف بسرعة كبيرة ودوّارة الرياح بتشاور للغرب — ده معناه…",
    qEn: "An anemometer spinning fast with the vane pointing west means…",
    optsAr: ["رياح غربية قوية جاية من ناحية الغرب", "رياح هادية رايحة للغرب", "مطر أكيد", "الجو صافي"],
    optsEn: ["A strong westerly wind coming FROM the west", "A calm wind going TO the west", "Certain rain", "Clear weather"],
    answer: 0,
    whyAr: "الرياح بتتسمى باسم الجهة اللي جاية منها: دوّارة بتشاور للغرب = الرياح جاية من الغرب (غربية)، ولفّ الأكواب السريع = سرعتها عالية.",
    whyEn: "Winds are named for where they come FROM: a vane pointing west means the wind arrives from the west (westerly), and fast-spinning cups mean a high speed.",
  },
  {
    qAr: "البارومتر نزل من ١٠٢٠ لـ٩٩٨ في يوم واحد — التنبؤ الأقرب هو…",
    qEn: "The barometer fell from 1020 to 998 in one day — the best forecast is…",
    optsAr: ["جو صافي ومستقر", "عاصفة ومطر غزير جايين", "حر شديد", "ثلج أكيد"],
    optsEn: ["Clear, settled weather", "A storm and heavy rain are coming", "Severe heat", "Certain snow"],
    answer: 1,
    whyAr: "نزول الضغط السريع الكبير علامة منخفض جوي قوي بيقرب: غيوم ومطر ورياح — وهي أهم قاعدة في التنبؤ الكلاسيكي.",
    whyEn: "A big, fast pressure fall signals a strong low approaching: clouds, rain and wind — the most important rule in classic forecasting.",
  },
  {
    qAr: "ليه بنحس بالبرد أكتر في يوم عاصف رغم إن الحرارة نفسها؟",
    qEn: "Why do we feel colder on a windy day even at the same temperature?",
    optsAr: ["الرياح بتنزّل الحرارة الحقيقية", "الرياح بتطيّر طبقة الهوا الدافئ الملاصقة للجلد (البرودة بالرياح)", "الرياح بتزود الرطوبة", "لأن الشمس بتختفي"],
    optsEn: ["Wind lowers the real temperature", "Wind blows away the warm air layer hugging the skin (wind chill)", "Wind raises the humidity", "Because the sun disappears"],
    answer: 1,
    whyAr: "جسمك بيسخّن طبقة هوا رقيقة حواليه بتحميه — الرياح بتطيّرها على طول فبتفقد حرارتك أسرع، وده هو «الإحساس بالحرارة» الأقل من الحقيقية.",
    whyEn: "Your body warms a thin layer of air around it that protects it — wind keeps blowing it away, so you lose heat faster: that is a feels-like temperature below the real one.",
  },
  {
    qAr: "المطر بيتحوّل لثلج لما…",
    qEn: "Rain turns into snow when…",
    optsAr: ["الرياح تبقى قوية", "حرارة الهواء اللي بيعدي فيه الهطول تبقى تحت الصفر", "الرطوبة تبقى قليلة", "الضغط يبقى مرتفع"],
    optsEn: ["The wind is strong", "The air the precipitation falls through is below zero", "Humidity is low", "Pressure is high"],
    answer: 1,
    whyAr: "لو طبقات الهواء من السحابة للأرض تحت الصفر، قطرات الماء بتتجمد في الطريق وبتوصل الأرض بلورات ثلج سداسية.",
    whyEn: "If the air layers from cloud to ground are below zero, the water droplets freeze on the way down and land as six-sided snow crystals.",
  },
  {
    qAr: "غيوم ركامية ضخمة بتكبر بسرعة ومطر غزير وبرق — التصرف الصح هو…",
    qEn: "Huge growing cumulonimbus clouds, heavy rain and lightning — the right move is…",
    optsAr: ["أستخبى تحت شجرة عالية", "أدخل مكان مغلق وابعد عن المية والأماكن العالية", "أكمل لعب بره عادي", "أقف في مكان مفتوح عالي أتفرج"],
    optsEn: ["Shelter under a tall tree", "Go indoors, away from water and high places", "Keep playing outside as normal", "Stand somewhere high and open to watch"],
    answer: 1,
    whyAr: "البرق بيضرب أعلى نقطة موصّلة قريبة — الشجرة والمكان العالي والمية كلها أهداف. المكان المغلق هو الأمان الحقيقي في العاصفة الرعدية.",
    whyEn: "Lightning strikes the nearest tall conducting point — a tree, a high place and water are all targets. Indoors is the real safety in a thunderstorm.",
  },
  {
    qAr: "جبهة هوائية باردة عدّت على مدينتك — إيه اللي بيحصل بعدها مباشرة؟",
    qEn: "A cold front has just passed over your city — what happens right after?",
    optsAr: ["الحرارة بترتفع والضغط بينزل", "الحرارة بتنزل بوضوح والضغط بيبدأ يرتفع والسما بتصفى", "الشبورة بتتكون فورًا", "المطر بيزيد أكتر"],
    optsEn: ["Temperature rises and pressure falls", "Temperature drops clearly, pressure starts rising and the sky clears", "Fog forms at once", "The rain gets heavier"],
    answer: 1,
    whyAr: "الجبهة الباردة بتزق الهواء الدافئ بعيد وبتدخل وراها هواء بارد أتقل: الحرارة بتنزل (في محاكاتنا بـ١٣ درجة)، والضغط بيرتفع، والرياح بتلف للشمال الغربي والسما بتصفى.",
    whyEn: "A cold front shoves the warm air away and drags heavier cold air in behind it: the temperature drops (by 13° in our simulation), pressure rises, the wind veers north-westerly and the sky clears.",
  },
  {
    qAr: "مرتفع جوي قاعد فوق منطقتك كذا يوم — الجو المتوقع هو…",
    qEn: "A high-pressure system sits over your area for days — the expected weather is…",
    optsAr: ["مطر غزير وعواصف", "سما صافية وجو مستقر وجاف", "شبورة دايمًا", "رياح إعصارية"],
    optsEn: ["Heavy rain and storms", "A clear sky and settled, dry weather", "Fog all the time", "Hurricane winds"],
    answer: 1,
    whyAr: "في المرتفع الجوي الهواء بينزل لتحت فبيسخن وبيجف وهو نازل، فالغيوم بتتفرق والسما بتصفى — عكس المنخفض اللي الهواء فيه بيصعد ويبرد ويتكاثف غيومًا ومطرًا.",
    whyEn: "In a high, air sinks and warms and dries as it descends, so clouds scatter and the sky clears — the opposite of a low, where air rises, cools and condenses into cloud and rain.",
  },
];

const BEST_KEY = "emtehanak-weatherstation-best-v1";
function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY) ?? 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch { return 0; }
}
function saveBest(n: number) {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* private mode */ }
}

// Deterministic pseudo-random, stable between renders.
function rnd(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const RAIN_LABELS = [
  { v: 0, ar: "مفيش مطر", en: "No rain" },
  { v: 1, ar: "رذاذ خفيف", en: "Light drizzle" },
  { v: 2, ar: "مطر خفيف", en: "Light rain" },
  { v: 3, ar: "مطر متوسط", en: "Moderate rain" },
  { v: 4, ar: "مطر غزير", en: "Heavy rain" },
];

export function WeatherStationScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();

  // ---- advanced progress (weatherstation.v2): the fronts
  // observations, the expert challenges, the learn cards and the
  // Weather Expert badge ----
  const [store, setStore] = useState<WsStore>(loadStore);
  const bump = (patch: Partial<WsStore> | ((prev: WsStore) => Partial<WsStore>)) => setStore((prev) => {
    const p = typeof patch === "function" ? patch(prev) : patch;
    const next = withMaster({ ...prev, ...p });
    saveStore(next);
    return next;
  });
  const challengesDone = challengesOf(store);
  const badgeChecks = [
    challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.bestQuiz >= 6,
  ];
  const progressPct = Math.round((badgeChecks.filter(Boolean).length / badgeChecks.length) * 100);
  const [openCard, setOpenCard] = useState<string | null>(null);

  // ---- the station's live readings ----
  const [temp, setTemp] = useState(26);
  const [wind, setWind] = useState(16);
  const [rain, setRain] = useState(0); // 0..4 intensity
  const [humidity, setHumidity] = useState(48);
  const [clouds, setClouds] = useState(25);
  const [pressure, setPressure] = useState(1016);
  const [dirIdx, setDirIdx] = useState(7); // north-westerly by default
  const [tick, setTick] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
  const award = (pts: number) => {
    setScore((s) => {
      const next = s + pts;
      setBest((b) => {
        const nb = Math.max(b, next);
        if (nb !== b) saveBest(nb);
        return nb;
      });
      return next;
    });
  };

  // Animation clock for rain, drifting clouds and wind streaks.
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 130);
    return () => window.clearInterval(id);
  }, []);

  const condition = CONDITIONS[conditionOf(temp, wind, rain, humidity, clouds)] ?? CONDITIONS.sunny!;
  const ConditionIcon = condition.icon;
  const feels = feelsLike(temp, wind, humidity);
  const beau = beaufortOf(wind);
  const dirDef = WIND_DIRS[dirIdx] ?? WIND_DIRS[0]!;
  const raining = rain > 0 && temp > 1;
  const snowing = rain >= 2 && temp <= 1;
  const stormy = condition.id === "storm";
  const foggy = condition.id === "fog";

  // Two expert challenges watch the station's own conditions:
  // the first fog and the first snow the student makes are kept.
  useEffect(() => {
    if (condition.id === "fog" && !store.sawFog) bump({ sawFog: true });
    if (condition.id === "snow" && !store.sawSnow) bump({ sawSnow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [condition.id]);

  const applyPreset = (p: Preset) => {
    setTemp(p.temp); setWind(p.wind); setRain(p.rain);
    setHumidity(p.humidity); setClouds(p.clouds); setPressure(p.pressure);
    const di = WIND_DIRS.findIndex((d) => d.id === p.dir);
    if (di >= 0) setDirIdx(di);
    setPresetNote(p);
    bump((prev) => (prev.presetsSeen.includes(p.nameEn) ? {} : { presetsSeen: [...prev.presetsSeen, p.nameEn] }));
  };
  const [presetNote, setPresetNote] = useState<Preset | null>(null);
  const touch = () => setPresetNote(null);

  // ---- scene particles (derived from the tick) ----
  const cloudDrift = (tick * (1 + wind / 18)) % 460;
  const rainDrops = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const speed = 2.4 + rnd(i * 11 + 3) * 1.8;
    const p = ((tick * speed + i * 9) % 30) / 30;
    return { key: i, x: 14 + rnd(i * 13 + 5) * 330, y: 92 + p * 108, o: 0.3 + (1 - p) * 0.6 };
  }), [tick]);
  const snowFlakes = useMemo(() => Array.from({ length: 20 }, (_, i) => {
    const speed = 0.7 + rnd(i * 17 + 6) * 0.6;
    const p = ((tick * speed + i * 11) % 30) / 30;
    return { key: i, x: 14 + rnd(i * 19 + 7) * 330 + Math.sin((tick + i * 5) * 0.35) * 3, y: 92 + p * 100, o: 0.4 + (1 - p) * 0.55, r: 1.8 + rnd(i * 23 + 8) * 1.7 };
  }), [tick]);
  const windLines = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const speed = 3 + wind / 9 + rnd(i * 7 + 2) * 2;
    const p = ((tick * speed + i * 61) % 380) / 380;
    return { key: i, x: p * 380 - 30, y: 44 + i * 26 + rnd(i * 3 + 1) * 10, len: 16 + wind * 0.55, o: wind < 4 ? 0 : 0.25 + Math.min(0.6, wind / 90) };
  }), [tick, wind]);
  const treeBend = Math.max(-13, Math.min(13, wind / 4.5));
  const skyTint = foggy ? "#b9c4c6" : clouds >= 80 ? "#93a5b5" : clouds >= 35 ? "#a9c6de" : temp >= 35 ? "#ffe3ae" : "#bfe0f2";
  const cloudFill = stormy ? "#5d6d7e" : clouds >= 80 ? "#8fa3b5" : "#ffffff";
  const cloudCount = clouds < 15 ? 1 : clouds < 40 ? 2 : clouds < 75 ? 3 : 4;

  // ---- forecast challenge ----
  const [fcIdx, setFcIdx] = useState(0);
  const [fcPicked, setFcPicked] = useState<ConditionId | null>(null);
  const [fcScore, setFcScore] = useState(0);
  const [fcDone, setFcDone] = useState(false);
  const fc = SCENARIOS[fcIdx] ?? SCENARIOS[0]!;
  // Three distractors rotate deterministically around the answer.
  const fcOptions = useMemo(() => {
    const others = FORECAST_OPTIONS.filter((o) => o !== fc.answer);
    const picks = [0, 3, 6].map((off) => others[(fcIdx * 2 + off) % others.length]!).filter(Boolean);
    const all = [fc.answer, ...picks.slice(0, 3)];
    return all.map((id, i) => ({ id, k: (fcIdx * 7 + i * 31) % 97 })).sort((a, b) => a.k - b.k).map((x) => x.id);
  }, [fc, fcIdx]);
  const pickForecast = (id: ConditionId) => {
    if (fcPicked !== null) return;
    setFcPicked(id);
    if (id === fc.answer) { setFcScore((s) => s + 1); award(25); }
  };
  const nextForecast = () => {
    if (fcIdx + 1 >= SCENARIOS.length) {
      setFcDone(true);
      bump((prev) => ({ bestForecast: Math.max(prev.bestForecast, fcScore) }));
    } else { setFcIdx(fcIdx + 1); setFcPicked(null); }
  };
  const restartForecast = () => { setFcIdx(0); setFcPicked(null); setFcScore(0); setFcDone(false); };

  // ---- weather fronts: a cold or warm front sweeping the map ----
  const [frontKind, setFrontKind] = useState<FrontKind>("cold");
  const [frontPos, setFrontPos] = useState(80); // slider 5..105 → dist −50..+50
  const [frontPlaying, setFrontPlaying] = useState(false);
  useEffect(() => {
    if (!frontPlaying) return;
    const id = window.setInterval(() => {
      setFrontPos((p) => {
        if (p >= 105) { setFrontPlaying(false); return p; }
        return p + 1;
      });
    }, 70);
    return () => window.clearInterval(id);
  }, [frontPlaying]);
  const frontDist = frontPos - 55;
  const fr = frontReadings(frontKind, frontDist);
  const frontCondition = CONDITIONS[conditionOf(fr.temp, fr.wind, fr.rain, fr.humidity, fr.clouds)] ?? CONDITIONS.sunny!;
  const FrontConditionIcon = frontCondition.icon;
  const frontDirDef = WIND_DIRS[Math.round(fr.dirDeg / 45) % 8] ?? WIND_DIRS[0]!;
  const frontPhase: "before" | "at" | "after" = frontDist < -6 ? "before" : frontDist > 6 ? "after" : "at";
  // The front's passage feeds three expert challenges: the warmest
  // reading ahead of a cold front, the coldest behind it, and a
  // storm sitting on the front line itself.
  useEffect(() => {
    if (frontKind !== "cold") return;
    if (frontDist < -2) {
      bump((prev) => (prev.coldBefore !== null && prev.coldBefore >= fr.temp ? {} : { coldBefore: Math.max(prev.coldBefore ?? -Infinity, fr.temp) }));
    }
    if (frontDist > 2) {
      bump((prev) => (prev.coldAfter !== null && prev.coldAfter <= fr.temp ? {} : { coldAfter: Math.min(prev.coldAfter ?? Infinity, fr.temp) }));
    }
    if (Math.abs(frontDist) <= 6 && frontCondition.id === "storm") {
      bump((prev) => (prev.frontStorm ? {} : { frontStorm: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frontKind, frontDist, fr.temp, frontCondition.id]);

  // ---- instruments tab ----
  const [instId, setInstId] = useState("thermo");
  const inst = INSTRUMENTS.find((i) => i.id === instId) ?? INSTRUMENTS[0]!;

  // ---- final quiz (pays real points, kind "weathersim") ----
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const quizStartRef = useRef<number | null>(null);
  const quizRecordedRef = useRef(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;
  const recordQuizM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "weathersim", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => setAwarded(0),
  });
  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    if (quizStartRef.current === null) quizStartRef.current = Date.now();
    setQuizPicked(i);
    if (i === quizQ.answer) { setQuizScore((s) => s + 1); award(10); }
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) {
      setQuizDone(true);
      bump((prev) => ({ bestQuiz: Math.max(prev.bestQuiz, quizScore) }));
      // Pay the round's points once, when the last answer lands.
      if (!quizRecordedRef.current) {
        quizRecordedRef.current = true;
        if (token && quizScore > 0) {
          const dur = quizStartRef.current ? Math.max(1, Math.round((Date.now() - quizStartRef.current) / 1000)) : 0;
          recordQuizM.mutate({ correct: quizScore, durationSec: dur });
        } else {
          setAwarded(0);
        }
      }
    } else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
    setAwarded(null); quizStartRef.current = null; quizRecordedRef.current = false;
  };

  const sliderRow = (
    label: string, icon: typeof Thermometer, value: number, set: (n: number) => void,
    min: number, max: number, step: number, display: string, hint: string, aria: string,
  ) => {
    const Icon = icon;
    return (
      <label className="block">
        <span className="mb-1.5 flex items-center justify-between gap-2 text-sm font-bold text-ink">
          <span className="flex items-center gap-1.5">
            <Icon className="h-4 w-4 shrink-0 text-accent" />
            {label}
          </span>
          <span className="shrink-0 text-xs font-bold text-accent" dir="ltr">{display}</span>
        </span>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => { set(Number(e.target.value)); touch(); }}
          aria-label={aria} className="w-full accent-[var(--accent)]" />
        <span className="mt-0.5 block text-[11px] font-bold leading-snug text-dim">{hint}</span>
      </label>
    );
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <CloudSun className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الطقس المتقدمة", "Advanced Weather Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "دي محطة أرصاد كاملة بين إيديك: غيّر الحرارة والرياح والمطر والرطوبة والغيوم والضغط، وشاهد السما وهي بتتغيّر قدامك لحظة بلحظة — والمحطة هتقرأ أجهزتها وتقولك حالة الجو زي خبراء الأرصاد بالضبط. وبعد ما تتقن القراءة، مرّر جبهة هوائية باردة أو دافئة فوق مدينتك على الخريطة وشاهد الضغط والحرارة والرياح وهم بينقلبوا مع عبورها، واختبر نفسك في تحدي التنبؤ — وخلّص التحديات الستة وبطاقات التعلّم والاختبار الختامي واكسب شارة «خبير الطقس».",
          "This is a complete weather station in your hands: change the temperature, wind, rain, humidity, clouds and pressure, and watch the sky change in front of you moment by moment — the station reads its instruments and names the weather exactly like a forecaster. Once you master reading it, sweep a cold or warm pressure front across the map over your city and watch the pressure, temperature and wind flip as it passes, test yourself in the forecast challenge — and finish the six challenges, the learn cards and the final quiz to earn the “Weather Expert” badge.")}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          {L(lang, `نقاط المحطة: ${score}`, `Station points: ${score}`)}
        </span>
        {best > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-gold">
            <Trophy className="h-3.5 w-3.5" />
            {L(lang, `أفضل نتيجة: ${best}`, `Best: ${best}`)}
          </span>
        )}
        <span className="flex items-center gap-1 rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          <ListChecks className="h-3.5 w-3.5" />
          {L(lang, `التحديات: ${challengesDone.length}/${CHALLENGES.length}`, `Challenges: ${challengesDone.length}/${CHALLENGES.length}`)}
        </span>
        <span className="flex items-center gap-1 rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          <BookOpen className="h-3.5 w-3.5" />
          {L(lang, `البطاقات: ${store.cardsRead.length}/${CARDS.length}`, `Cards: ${store.cardsRead.length}/${CARDS.length}`)}
        </span>
        {store.master && (
          <span className="flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-gold">
            <BadgeCheck className="h-3.5 w-3.5" />
            {L(lang, "خبير الطقس", "Weather Expert")}
          </span>
        )}
      </div>

      {/* ---------- the live sky scene ---------- */}
      <section aria-label={L(lang, "مشهد الطقس الحي", "Live weather scene")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox="0 0 360 225" className="block w-full" role="img"
          aria-label={L(lang, `مشهد طقس: ${condition.nameAr}`, `Weather scene: ${condition.nameEn}`)}>
          <rect x="0" y="0" width="360" height="225" fill={skyTint} opacity={theme === "dark" ? 0.55 : 0.9} />
          {/* sun — shrinks and fades as cloud cover grows */}
          {clouds < 85 && !foggy && (
            <g style={{ transformOrigin: "312px 38px" }} className="anim-wc-sun">
              {Array.from({ length: 8 }).map((_, i) => {
                const a = (i / 8) * Math.PI * 2;
                const r = 15 - clouds * 0.05;
                return <line key={i} x1={312 + Math.cos(a) * (r + 2)} y1={38 + Math.sin(a) * (r + 2)}
                  x2={312 + Math.cos(a) * (r + 8)} y2={38 + Math.sin(a) * (r + 8)}
                  stroke="#e8a20c" strokeWidth="2.4" strokeLinecap="round" opacity={0.9 - clouds * 0.008} />;
              })}
              <circle cx="312" cy="38" r={15 - clouds * 0.05} fill="#f5b81d" opacity={1 - clouds * 0.006} />
              <circle cx="312" cy="38" r={9 - clouds * 0.03} fill="#ffd34d" opacity={1 - clouds * 0.006} />
            </g>
          )}
          {/* wind streaks */}
          {windLines.map((w) => (
            <line key={w.key} x1={w.x} y1={w.y} x2={w.x + w.len} y2={w.y}
              stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity={w.o} />
          ))}
          {/* clouds — drift with the wind, darken with cover/storm */}
          {Array.from({ length: cloudCount }).map((_, i) => {
            const baseX = ((i * 118 + cloudDrift * (0.5 + i * 0.22)) % 460) - 60;
            const y = 34 + (i % 2) * 26;
            const s = 0.72 + (i % 3) * 0.2;
            return (
              <g key={i} transform={`translate(${baseX} ${y}) scale(${s})`} opacity={foggy ? 0.35 : 0.97}>
                <ellipse cx="0" cy="0" rx="40" ry="15" fill={cloudFill} />
                <ellipse cx="-22" cy="5" rx="25" ry="11" fill={cloudFill} />
                <ellipse cx="23" cy="5" rx="27" ry="12" fill={cloudFill} />
              </g>
            );
          })}
          {/* lightning bolt in a storm */}
          {stormy && tick % 14 < 2 && (
            <path d="M 196 74 L 178 112 L 192 112 L 172 148 L 206 104 L 191 104 L 208 74 Z" fill="#ffd34d" stroke="#e8a20c" strokeWidth="1.2" />
          )}
          {/* rain / drizzle */}
          {raining && rainDrops.slice(0, rain * 7).map((d) => (
            <line key={d.key} x1={d.x} y1={d.y} x2={d.x - 2.5} y2={d.y + (rain === 1 ? 6 : 10)}
              stroke="#3f8fd2" strokeWidth={rain === 1 ? 1.4 : 2} strokeLinecap="round" opacity={d.o} />
          ))}
          {/* snow */}
          {snowing && snowFlakes.map((f) => (
            <circle key={f.key} cx={f.x} cy={f.y} r={f.r} fill="#ffffff" opacity={f.o} stroke="#bcd6ea" strokeWidth="0.6" />
          ))}
          {/* fog bands */}
          {foggy && [0, 1, 2].map((i) => (
            <rect key={i} x={-10 + ((tick * (1 + i)) % 30)} y={128 + i * 22} width="390" height="13" rx="7" fill="#eef3f3" opacity={0.55 - i * 0.1} />
          ))}
          {/* ground, trees bending with the wind, and the station mast */}
          <rect x="0" y="192" width="360" height="33" fill={snowing ? "#e8eef2" : "#7d9b76"} />
          {[46, 88].map((x, i) => (
            <g key={i} transform={`rotate(${treeBend} ${x} 192)`} style={{ transition: "transform 500ms ease" }}>
              <rect x={x - 2} y={168} width="4" height="24" fill="#7c4f24" />
              <circle cx={x} cy={158} r={13 - i * 2} fill={snowing ? "#cfe0d4" : "#3e7d4e"} />
            </g>
          ))}
          {/* station mast: wind cups + vane */}
          <line x1="330" y1="192" x2="330" y2="118" stroke="var(--dim)" strokeWidth="3" />
          <g transform={`rotate(${(tick * (2 + wind / 4)) % 360} 330 112)`}>
            {[0, 120, 240].map((a) => {
              const rad = (a * Math.PI) / 180;
              return <circle key={a} cx={330 + Math.cos(rad) * 10} cy={112 + Math.sin(rad) * 10} r="4" fill="var(--dim)" />;
            })}
          </g>
          <circle cx="330" cy="112" r="2.6" fill="var(--gold)" />
          <g transform={`rotate(${dirDef.id + 90} 330 132)`}>
            <path d="M 330 124 L 336 132 L 330 140 L 324 132 Z" fill="var(--bad)" />
          </g>
          {/* rain puddle grows with the rain */}
          {raining && <ellipse cx="200" cy="204" rx={18 + rain * 12} ry="4.5" fill="#3f8fd2" opacity="0.55" />}
          {snowing && <ellipse cx="200" cy="204" rx="46" ry="5" fill="#ffffff" opacity="0.8" />}
          <text x="12" y="216" fontSize="9.5" fontWeight="700" fill={snowing ? "#5d7169" : "#eaf5e8"}>
            {L(lang, "محطة الأرصاد", "Weather station")}
          </text>
        </svg>

        {/* live condition banner */}
        <div className="flex items-center gap-3 border-t border-line px-4 py-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
            <ConditionIcon className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-bold leading-tight text-ink">
              {L(lang, condition.nameAr, condition.nameEn)}
              <span className="ms-2 text-sm font-black text-accent" dir="ltr">{temp}°C</span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-dim">{L(lang, condition.descAr, condition.descEn)}</p>
          </div>
        </div>
        <p className="flex items-start gap-1.5 border-t border-line bg-goldsoft px-4 py-2.5 text-xs leading-relaxed text-gold">
          <Umbrella className="mt-0.5 h-4 w-4 shrink-0" />
          <span><strong>{L(lang, "نصيحة النهاردة: ", "Today's advice: ")}</strong>{L(lang, condition.adviceAr, condition.adviceEn)}</span>
        </p>
      </section>

      {/* ---------- instrument readouts ---------- */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          { icon: Thermometer, label: L(lang, "الحرارة", "Temperature"), value: `${temp}°C`, sub: L(lang, `الإحساس: ${feels}°C`, `Feels like: ${feels}°C`) },
          { icon: Wind, label: L(lang, "الرياح", "Wind"), value: `${wind} ${L(lang, "كم/س", "km/h")}`, sub: L(lang, `قوة ${beau.force}: ${beau.ar}`, `Force ${beau.force}: ${beau.en}`) },
          { icon: CloudRain, label: L(lang, "الهطول", "Precipitation"), value: L(lang, (RAIN_LABELS[rain] ?? RAIN_LABELS[0]!).ar, (RAIN_LABELS[rain] ?? RAIN_LABELS[0]!).en), sub: rain === 0 ? L(lang, "مقياس المطر فاضي", "The rain gauge is empty") : L(lang, `حوالي ${rain * 6} مم`, `About ${rain * 6} mm`) },
          { icon: Droplets, label: L(lang, "الرطوبة", "Humidity"), value: `${humidity}%`, sub: humidity >= 85 ? L(lang, "هواء مشبّع تقريبًا", "Air almost saturated") : humidity <= 25 ? L(lang, "هواء جاف", "Dry air") : L(lang, "رطوبة معتدلة", "Moderate humidity") },
          { icon: Cloud, label: L(lang, "الغيوم", "Cloud cover"), value: `${clouds}%`, sub: clouds >= 80 ? L(lang, "السما مغطاة", "Sky fully covered") : clouds >= 35 ? L(lang, "غيوم متفرقة", "Scattered clouds") : L(lang, "السما شبه صافية", "Sky nearly clear") },
          { icon: Gauge, label: L(lang, "الضغط الجوي", "Air pressure"), value: `${pressure} hPa`, sub: pressure >= 1022 ? L(lang, "مرتفع — جو مستقر", "High — settled weather") : pressure <= 1005 ? L(lang, "منخفض — طقس متقلب", "Low — unsettled weather") : L(lang, "متوسط", "Average") },
        ].map((r) => (
          <div key={r.label} className="rounded-2xl border border-line bg-surface px-3 py-2.5 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-dim">
              <r.icon className="h-3.5 w-3.5 text-accent" /> {r.label}
            </p>
            <p className="mt-0.5 font-display text-base font-black leading-tight text-ink">{r.value}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-snug text-dim">{r.sub}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
        <Eye className="h-4 w-4 shrink-0 text-accent" />
        {L(lang, `الرياح جاية من: ${dirDef.ar} (${dirDef.id}°) — الرياح بتتسمى باسم الجهة اللي جاية منها.`, `Wind coming from: ${dirDef.en} (${dirDef.id}°) — winds are named for where they come FROM.`)}
      </p>

      {/* ---------- controls ---------- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm"
        aria-label={L(lang, "لوحة تحكم المحطة", "Station controls")}>
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Gauge className="h-5 w-5 text-accent" />
          {L(lang, "لوحة التحكم — غيّر الطقس بنفسك", "Control panel — make the weather yourself")}
        </h2>
        <div className="mt-3 grid gap-4">
          {sliderRow(
            L(lang, "درجة الحرارة", "Temperature"), Thermometer, temp, setTemp, -5, 45, 1,
            `${temp}°C`,
            temp <= 1 ? L(lang, "حوالين الصفر: أي مطر هيتحوّل لثلج!", "Around zero: any rain turns to snow!")
              : temp >= 35 ? L(lang, "حر شديد — خلي بالك من ضربات الشمس.", "Severe heat — beware of sunstroke.")
              : L(lang, "حرّكها وشاهد الترمومتر والمشهد.", "Move it and watch the thermometer and the scene."),
            L(lang, "درجة الحرارة", "Temperature"),
          )}
          {sliderRow(
            L(lang, "سرعة الرياح", "Wind speed"), Wind, wind, setWind, 0, 70, 1,
            `${wind} km/h`,
            L(lang, `دلوقتي: قوة ${beau.force} على مقياس بوفورت — ${beau.ar}.`, `Now: force ${beau.force} on the Beaufort scale — ${beau.en}.`),
            L(lang, "سرعة الرياح", "Wind speed"),
          )}
          {sliderRow(
            L(lang, "المطر (الهطول)", "Rain (precipitation)"), CloudRain, rain, setRain, 0, 4, 1,
            L(lang, (RAIN_LABELS[rain] ?? RAIN_LABELS[0]!).ar, (RAIN_LABELS[rain] ?? RAIN_LABELS[0]!).en),
            rain >= 3 && wind >= 45
              ? L(lang, "مطر غزير + رياح قوية = عاصفة رعدية!", "Heavy rain + strong wind = a thunderstorm!")
              : L(lang, "من غير مطر لحد مطر غزير — جرّبه مع حرارة تحت الصفر!", "From no rain to a downpour — try it with sub-zero heat!"),
            L(lang, "شدة المطر", "Rain intensity"),
          )}
          {sliderRow(
            L(lang, "الرطوبة", "Humidity"), Droplets, humidity, setHumidity, 10, 100, 1,
            `${humidity}%`,
            humidity >= 92 ? L(lang, "رطوبة خانقة — مع برد وسكون هتعمل شبورة.", "Suffocating humidity — with cold and calm it makes fog.")
              : L(lang, "بخار الماء اللي الهواء شايله من أقصى طاقته.", "The water vapour the air carries, out of its full capacity."),
            L(lang, "الرطوبة", "Humidity"),
          )}
          {sliderRow(
            L(lang, "غطاء الغيوم", "Cloud cover"), Cloud, clouds, setClouds, 0, 100, 5,
            `${clouds}%`,
            clouds >= 80 ? L(lang, "السما مغطاة كلها — الشمس محجوبة.", "The sky is fully covered — the sun is blocked.")
              : L(lang, "كام في المية من السما مغطى بالغيوم؟", "How much of the sky is covered by cloud?"),
            L(lang, "غطاء الغيوم", "Cloud cover"),
          )}
          {sliderRow(
            L(lang, "الضغط الجوي", "Air pressure"), Gauge, pressure, setPressure, 980, 1040, 1,
            `${pressure} hPa`,
            pressure <= 1005 ? L(lang, "ضغط منخفض: منخفض جوي — طقس متقلب جاي.", "Low pressure: a depression — unsettled weather coming.")
              : pressure >= 1022 ? L(lang, "ضغط مرتفع: مرتفع جوي — جو صافي ومستقر.", "High pressure: an anticyclone — clear, settled weather.")
              : L(lang, "الضغط حوالين المتوسط العالمي ١٠١٣.", "Pressure around the world average of 1013."),
            L(lang, "الضغط الجوي", "Air pressure"),
          )}
        </div>

        {/* wind direction pad */}
        <p className="mb-2 mt-4 text-sm font-bold text-ink">{L(lang, "اتجاه الرياح — جاية منين؟", "Wind direction — where from?")}</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اتجاه الرياح", "Wind direction")}>
          {WIND_DIRS.map((d, i) => (
            <button key={d.id} type="button" onClick={() => { setDirIdx(i); touch(); }} aria-pressed={dirIdx === i}
              className={`rounded-full px-3 py-2 text-xs font-bold transition ${
                dirIdx === i ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              {L(lang, d.ar, d.en)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] font-bold leading-relaxed text-dim">
          {L(lang,
            "قاعدة مصرية ذهبية: الرياح الشمالية الغربية عندنا بتيجي من البحر المتوسط فبتلطّف الحر وبتجيب رطوبة، أما الجنوبية فجاية من الصحرا — حارة وجافة ومحمّلة بالتراب (الخماسين).",
            "A golden Egyptian rule: our north-westerly winds come off the Mediterranean, softening the heat and bringing moisture, while southerly winds come off the desert — hot, dry and dust-loaded (the khamsin).")}
        </p>
      </section>

      {/* ---------- preset days ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Sun className="h-5 w-5 text-accent" />
        {L(lang, "أيام حقيقية من طقس مصر — حمّل أي يوم", "Real days from Egypt's weather — load any day")}
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button key={p.nameEn} type="button" onClick={() => applyPreset(p)}
            className="rounded-2xl border border-line bg-surface px-3 py-3 text-start shadow-sm transition hover:border-accent">
            <span className="block text-sm font-bold leading-snug text-ink">{L(lang, p.nameAr, p.nameEn)}</span>
            <span className="mt-1 block text-[11px] font-bold text-dim" dir="ltr">
              {p.temp}°C · {p.wind} km/h · {p.clouds}% ☁
            </span>
          </button>
        ))}
      </div>
      {presetNote && (
        <p className="pop-in mt-3 flex items-start gap-1.5 rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-accent" role="status">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
          <span><strong>{L(lang, presetNote.nameAr, presetNote.nameEn)}: </strong>{L(lang, presetNote.noteAr, presetNote.noteEn)}</span>
        </p>
      )}

      {/* ---------- weather fronts ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Wind className="h-5 w-5 text-accent" />
        {L(lang, "الجبهات الهوائية — مرّر جبهة فوق مدينتك", "Weather fronts — sweep a front over your city")}
      </h2>
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm"
        aria-label={L(lang, "محاكاة الجبهات الهوائية", "Weather front simulation")}>
        <div className="flex flex-wrap gap-1.5 px-4 pt-4" role="group" aria-label={L(lang, "نوع الجبهة", "Front type")}>
          {([
            { id: "cold" as FrontKind, ar: "جبهة باردة", en: "Cold front" },
            { id: "warm" as FrontKind, ar: "جبهة دافئة", en: "Warm front" },
          ]).map((k) => (
            <button key={k.id} type="button" onClick={() => { setFrontKind(k.id); setFrontPlaying(false); }}
              aria-pressed={frontKind === k.id}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                frontKind === k.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              {L(lang, k.ar, k.en)}
            </button>
          ))}
          <button type="button"
            onClick={() => {
              if (frontPlaying) { setFrontPlaying(false); return; }
              if (frontPos >= 105) setFrontPos(5);
              setFrontPlaying(true);
            }}
            className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-goldsoft px-4 py-2 text-sm font-bold text-gold">
            <Play className="h-4 w-4" />
            {frontPlaying ? L(lang, "إيقاف", "Pause") : L(lang, "مرّر الجبهة", "Sweep the front")}
          </button>
        </div>
        <p className="px-4 pt-2 text-xs leading-relaxed text-dim">
          {frontKind === "cold"
            ? L(lang,
              "الجبهة الباردة: كتلة هواء بارد تقيل بتزق الهواء الدافئ لفوق بسرعة — لاحظ الضغط وهو بينزل وهي بتقرب، وبعدين خط المطر والرياح العنيف عند خط الجبهة نفسه، وبعده سقوط الحرارة وارتفاع الضغط وصفاء السما.",
              "The cold front: a heavy cold air mass shoves the warm air up fast — watch the pressure fall as it nears, then the violent line of rain and wind AT the front line itself, then the temperature drop, rising pressure and clearing sky behind it.")
            : L(lang,
              "الجبهة الدافئة: هواء دافئ خفيف بيزحف فوق الهواء البارد على مهله — غيوم بتزيد ورذاذ طويل وهي بتقرب، وجو هادي ممطر عند خطها، وبعدين قطاع دافئ لطيف وراها.",
              "The warm front: light warm air creeps slowly up over the cold air — thickening cloud and long drizzle as it nears, gentle steady rain at its line, then a mild warm sector behind it.")}
        </p>
        {(() => {
          const frontX = frontPos * 3.6;
          const xAt = (y: number) => frontX - 26 + (y / 200) * 42;
          const frontTint = frontCondition.id === "storm" ? "#8fa0b3"
            : frontCondition.id === "rain" || frontCondition.id === "drizzle" ? "#a9c6de"
            : frontCondition.id === "overcast" ? "#aebfd0" : frontCondition.id === "partly" ? "#bcd9ee" : "#cdebf7";
          const lineColor = frontKind === "cold" ? "#2563eb" : "#dc2626";
          return (
            <svg viewBox="0 0 360 200" className="mt-3 block w-full" role="img"
              aria-label={L(lang, `خريطة جبهة ${frontKind === "cold" ? "باردة" : "دافئة"}: ${frontCondition.nameAr} فوق المدينة`, `Map of a ${frontKind} front: ${frontCondition.nameEn} over the city`)}>
              <rect x="0" y="0" width="360" height="200" fill={frontTint} opacity={theme === "dark" ? 0.55 : 0.95} />
              {/* air-mass labels */}
              <text x={Math.max(34, frontX - 108)} y="20" fontSize="10" fontWeight="800" textAnchor="middle" fill="#41618a">
                {frontKind === "cold" ? L(lang, "هواء بارد", "Cold air") : L(lang, "هواء دافئ", "Warm air")}
              </text>
              <text x={Math.min(326, frontX + 74)} y="20" fontSize="10" fontWeight="800" textAnchor="middle" fill="#8a5a41">
                {frontKind === "cold" ? L(lang, "هواء دافئ", "Warm air") : L(lang, "هواء بارد", "Cold air")}
              </text>
              {/* cloud band riding the front */}
              {[0, 1, 2].map((i) => (
                <g key={i} transform={`translate(${xAt(44) + (i - 1) * 44} ${40 + (i % 2) * 14})`} opacity={0.95}>
                  <ellipse cx="0" cy="0" rx="34" ry="12" fill={frontCondition.id === "storm" ? "#5d6d7e" : "#ffffff"} />
                  <ellipse cx="-18" cy="4" rx="21" ry="9" fill={frontCondition.id === "storm" ? "#5d6d7e" : "#ffffff"} />
                  <ellipse cx="19" cy="4" rx="23" ry="10" fill={frontCondition.id === "storm" ? "#5d6d7e" : "#ffffff"} />
                </g>
              ))}
              {/* rain under the band near the line */}
              {fr.rain >= 2 && Array.from({ length: 12 }).map((_, i) => {
                const p = ((tick * (2 + rnd(i * 7 + 1)) + i * 7) % 26) / 26;
                return (
                  <line key={i} x1={xAt(70) - 44 + i * 8} y1={66 + p * 62} x2={xAt(70) - 46 + i * 8} y2={66 + p * 62 + 9}
                    stroke="#3f8fd2" strokeWidth="1.8" strokeLinecap="round" opacity={0.35 + (1 - p) * 0.55} />
                );
              })}
              {frontCondition.id === "storm" && tick % 14 < 2 && (
                <path d={`M ${xAt(70) + 6} 62 L ${xAt(70) - 8} 94 L ${xAt(70) + 3} 94 L ${xAt(70) - 14} 124 L ${xAt(70) + 14} 88 L ${xAt(70) + 2} 88 L ${xAt(70) + 16} 62 Z`}
                  fill="#ffd34d" stroke="#e8a20c" strokeWidth="1.1" />
              )}
              {/* the low-pressure trough marker riding the front */}
              <circle cx={xAt(16)} cy="16" r="11" fill="#ffffff" opacity="0.9" />
              <text x={xAt(16)} y="20.5" fontSize="12" fontWeight="900" textAnchor="middle" fill="var(--bad)">L</text>
              {/* the front line with its map symbols */}
              <line x1={xAt(6)} y1="6" x2={xAt(168)} y2="168" stroke={lineColor} strokeWidth="3" />
              {[30, 66, 102, 138].map((y) => {
                const x = xAt(y);
                return frontKind === "cold"
                  ? <polygon key={y} points={`${x},${y - 7} ${x},${y + 7} ${x + 11},${y}`} fill={lineColor} />
                  : <path key={y} d={`M ${x} ${y - 7} A 7 7 0 0 1 ${x} ${y + 7} Z`} fill={lineColor} />;
              })}
              {/* ground + the student's city */}
              <rect x="0" y="168" width="360" height="32" fill="#7d9b76" />
              <g>
                <rect x="182" y="150" width="20" height="18" fill="#e8ddc8" stroke="#8a7a5c" strokeWidth="1" />
                <polygon points="180,150 192,140 204,150" fill="#b0562f" />
                <rect x="206" y="154" width="16" height="14" fill="#dfe8ee" stroke="#8a7a5c" strokeWidth="1" />
                <polygon points="204,154 214,146 224,154" fill="#7c4f24" />
                <rect x="189" y="158" width="6" height="10" fill="#7c4f24" />
              </g>
              <text x="198" y="188" fontSize="10" fontWeight="800" textAnchor="middle" fill="#eaf5e8">
                {L(lang, "مدينتك", "Your city")}
              </text>
            </svg>
          );
        })()}
        {/* phase + condition banner */}
        <div className="flex items-center gap-3 border-t border-line px-4 py-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
            <FrontConditionIcon className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-bold leading-tight text-ink">
              {frontPhase === "before"
                ? L(lang, "الجبهة لسه في الطريق…", "The front is still on its way…")
                : frontPhase === "at"
                  ? L(lang, "الجبهة فوق مدينتك دلوقتي!", "The front is over your city right now!")
                  : L(lang, "الجبهة عدّت — وده اللي وراها", "The front has passed — this is what follows it")}
              <span className="ms-2 text-sm font-black text-accent" dir="ltr">{fr.temp}°C</span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-dim">
              {L(lang, `حالة الجو عند المدينة: ${frontCondition.nameAr} — الرياح ${frontDirDef.ar} ${fr.wind} كم/س.`, `Weather at the city: ${frontCondition.nameEn} — wind ${frontDirDef.en.toLowerCase()} at ${fr.wind} km/h.`)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 px-4 pb-2 text-center">
          {[
            { label: L(lang, "الحرارة", "Temp"), value: `${fr.temp}°C` },
            { label: L(lang, "الرياح", "Wind"), value: `${fr.wind} ${L(lang, "كم/س", "km/h")}` },
            { label: L(lang, "الهطول", "Precip."), value: L(lang, (RAIN_LABELS[fr.rain] ?? RAIN_LABELS[0]!).ar, (RAIN_LABELS[fr.rain] ?? RAIN_LABELS[0]!).en) },
            { label: L(lang, "الرطوبة", "Humidity"), value: `${fr.humidity}%` },
            { label: L(lang, "الغيوم", "Clouds"), value: `${fr.clouds}%` },
            { label: L(lang, "الضغط", "Pressure"), value: `${fr.pressure} hPa` },
          ].map((r) => (
            <div key={r.label} className="rounded-2xl bg-surface2 px-2 py-2">
              <p className="text-[11px] font-bold text-dim">{r.label}</p>
              <p className="mt-0.5 text-sm font-black text-ink">{r.value}</p>
            </div>
          ))}
        </div>
        <div className="px-4 pb-4">
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between gap-2 text-sm font-bold text-ink">
              <span>{L(lang, "موضع الجبهة على الخريطة", "The front's position on the map")}</span>
              <span className="shrink-0 text-xs font-bold text-accent">
                {frontPhase === "before" ? L(lang, "بتقرب", "Approaching") : frontPhase === "at" ? L(lang, "فوق المدينة", "Overhead") : L(lang, "عدّت", "Passed")}
              </span>
            </span>
            <input type="range" min={5} max={105} step={1} value={frontPos}
              onChange={(e) => { setFrontPos(Number(e.target.value)); setFrontPlaying(false); }}
              aria-label={L(lang, "موضع الجبهة على الخريطة", "The front's position on the map")}
              className="w-full accent-[var(--accent)]" />
          </label>
          <div className="mt-2 grid gap-1.5 text-[11px] font-bold leading-relaxed text-dim">
            {(frontKind === "cold" ? [
              { ph: L(lang, "قبل الوصول", "Before"), tx: L(lang, "قطاع دافئ: حرارة ٢٨° وضغط بينزل وغيوم بتزيد — الجبهة بتعلن عن نفسها.", "A warm sector: 28°, falling pressure and thickening cloud — the front announces itself.") },
              { ph: L(lang, "عند الخط", "At the line"), tx: L(lang, "خط العاصفة: مطر غزير ورياح ٤٨ كم/س وبرق — أعنف لحظة في العبور كله.", "The squall line: heavy rain, 48 km/h wind and lightning — the wildest moment of the whole passage.") },
              { ph: L(lang, "بعد العبور", "After"), tx: L(lang, "هواء بارد نضيف: الحرارة نزلت لـ١٥° والضغط طلع لـ١٠١٨ والرياح لفت شمالية غربية والسما صفت.", "Clean cold air: the temperature fell to 15°, pressure rose to 1018, the wind veered north-westerly and the sky cleared.") },
            ] : [
              { ph: L(lang, "قبل الوصول", "Before"), tx: L(lang, "غيوم عالية وبعدين طبقية بتغطي السما، والضغط بينزل على مهله ورذاذ بيبدأ.", "High cloud, then a layered sheet covering the sky, pressure falling gently and drizzle beginning.") },
              { ph: L(lang, "عند الخط", "At the line"), tx: L(lang, "مطر هادي منتظم ورطوبة عالية — عبور لطيف من غير عواصف.", "Steady gentle rain and high humidity — a mild passage with no storms.") },
              { ph: L(lang, "بعد العبور", "After"), tx: L(lang, "القطاع الدافئ: الحرارة طلعت لـ٢٣° والغيوم اتفرقت والجو بقى لطيف.", "The warm sector: the temperature climbed to 23°, the clouds scattered and the weather turned mild.") },
            ]).map((row) => (
              <p key={row.ph} className="flex gap-2">
                <span className="shrink-0 rounded-full bg-accentsoft px-2 py-0.5 text-accent">{row.ph}</span>
                <span>{row.tx}</span>
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- forecast challenge ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Target className="h-5 w-5 text-accent" />
        {L(lang, "تحدي التنبؤ — اقرأ الأجهزة وخمّن الجو", "Forecast challenge — read the instruments, guess the sky")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {fcDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `تنبأت صح في ${fcScore} من ${SCENARIOS.length} أيام`, `You forecast ${fcScore} of ${SCENARIOS.length} days right`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {fcScore === SCENARIOS.length
                ? L(lang, "خبير أرصاد حقيقي! بتقرأ الضغط والرطوبة والحرارة زي المحترفين.", "A real weather expert! You read pressure, humidity and heat like the professionals.")
                : L(lang, "ارجع للوحة التحكم وجرّب تركيبات مختلفة، وهتلاقي التنبؤ بقى أسهل.", "Go back to the control panel and try different combinations — forecasting will get easier.")}
            </p>
            <button type="button" onClick={restartForecast}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              <RotateCcw className="h-4 w-4" /> {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, fc.placeAr, fc.placeEn)}</span>
              <span className="rounded-full bg-surface2 px-2.5 py-1 text-xs font-bold text-dim">
                {L(lang, `يوم ${fcIdx + 1} من ${SCENARIOS.length} · صح: ${fcScore}`, `Day ${fcIdx + 1} of ${SCENARIOS.length} · Right: ${fcScore}`)}
              </span>
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { label: L(lang, "الحرارة", "Temp"), value: `${fc.temp}°C` },
                { label: L(lang, "الرياح", "Wind"), value: `${fc.wind} ${L(lang, "كم/س", "km/h")}` },
                { label: L(lang, "الهطول", "Precip."), value: L(lang, (RAIN_LABELS[fc.rain] ?? RAIN_LABELS[0]!).ar, (RAIN_LABELS[fc.rain] ?? RAIN_LABELS[0]!).en) },
                { label: L(lang, "الرطوبة", "Humidity"), value: `${fc.humidity}%` },
                { label: L(lang, "الغيوم", "Clouds"), value: `${fc.clouds}%` },
                { label: L(lang, "الضغط", "Pressure"), value: `${fc.pressure} hPa` },
              ].map((r) => (
                <div key={r.label} className="rounded-2xl bg-surface2 px-2 py-2">
                  <p className="text-[11px] font-bold text-dim">{r.label}</p>
                  <p className="mt-0.5 text-sm font-black text-ink">{r.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 rounded-2xl bg-goldsoft px-3 py-2 text-xs font-bold leading-relaxed text-gold">
              {L(lang, `حركة الضغط: ${fc.trendAr}`, `Pressure trend: ${fc.trendEn}`)}
            </p>
            <p className="mb-2 mt-3 text-sm font-bold text-ink">{L(lang, "الجو هيبقى إيه؟", "What will the weather be?")}</p>
            <div className="grid grid-cols-2 gap-2">
              {fcOptions.map((id) => {
                const def = CONDITIONS[id] ?? CONDITIONS.sunny!;
                const OptIcon = def.icon;
                const picked = fcPicked === id;
                const correct = fcPicked !== null && id === fc.answer;
                const wrong = picked && id !== fc.answer;
                return (
                  <button key={id} type="button" onClick={() => pickForecast(id)} disabled={fcPicked !== null}
                    className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      correct ? "border-good bg-goodsoft text-good"
                        : wrong ? "border-bad bg-badsoft text-bad"
                        : "border-line bg-surface text-ink"}`}>
                    <OptIcon className="h-5 w-5 shrink-0" />
                    <span>{L(lang, def.nameAr, def.nameEn)}</span>
                    {correct && <Check className="ms-auto h-4 w-4 shrink-0" />}
                    {wrong && <X className="ms-auto h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {fcPicked !== null && (
              <div className="pop-in mt-3">
                <p className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${fcPicked === fc.answer ? "bg-goodsoft text-good" : "bg-accentsoft text-accent"}`}>
                  {fcPicked === fc.answer
                    ? L(lang, `تنبؤ صح! +٢٥ نقطة. `, "Correct forecast! +25 points. ")
                    : L(lang, `الصح: ${CONDITIONS[fc.answer]?.nameAr ?? ""}. `, `The answer: ${CONDITIONS[fc.answer]?.nameEn ?? ""}. `)}
                  {L(lang, fc.whyAr, fc.whyEn)}
                </p>
                <button type="button" onClick={nextForecast}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {fcIdx + 1 >= SCENARIOS.length ? L(lang, "النتيجة", "See result") : L(lang, "اليوم اللي بعده", "Next day")}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* ---------- expert challenges & learn cards ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Trophy className="h-5 w-5 text-accent" />
        {L(lang, "تحديات وبطاقات خبير الطقس", "Weather Expert challenges & cards")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="flex items-center gap-1.5 text-ink">
            {store.master
              ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة خبير الطقس — كسبتها!", "Weather Expert badge — earned!")}</>
              : <><Sparkles className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة خبير الطقس", "Your road to the Weather Expert badge")}</>}
          </span>
          <span className="text-dim">{progressPct}٪</span>
        </div>
        <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
          aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
          aria-label={L(lang, "تقدم شارة خبير الطقس", "Weather Expert badge progress")}>
          <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-dim">
          {L(lang, `التحديات: ${challengesDone.length}/${CHALLENGES.length} · بطاقات التعلّم: ${store.cardsRead.length}/${CARDS.length} · أحسن اختبار: ${store.bestQuiz}/${QUIZ.length} (الشارة عند ٦ أو أكثر)`,
            `Challenges: ${challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.bestQuiz}/${QUIZ.length} (the badge needs 6 or more)`)}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {CHALLENGES.map((ch) => {
            const done = challengesDone.includes(ch.id);
            return (
              <p key={ch.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm font-bold"
                style={{ color: done ? "var(--good)" : "var(--text)" }}>
                {done
                  ? <Check className="h-5 w-5 shrink-0" />
                  : <Target className="h-5 w-5 shrink-0 text-dim" />}
                {L(lang, ch.titleAr, ch.titleEn)}
              </p>
            );
          })}
        </div>
        <p className="mt-3 text-xs font-bold leading-relaxed text-dim">
          {L(lang, "التحديات بتتحقق من تجاربك نفسها: اتنبأ في تحدي التنبؤ، وحمّل أيام مصر الجاهزة، واصنع الشبورة والثلج في المحطة، ومرّر الجبهة الباردة فوق مدينتك وراقب حرارة ما قبلها وما بعدها.",
            "The challenges are checked against your own experiments: forecast in the forecast challenge, load the ready Egyptian days, make fog and snow at the station, and sweep the cold front over your city while watching the temperatures before and after it.")}
        </p>
      </section>

      <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <BookOpen className="h-5 w-5 text-accent" />
          {L(lang, "بطاقات تعلّم الطقس", "Weather learn cards")}
        </h3>
        <div className="mt-3 flex flex-col gap-2.5">
          {CARDS.map((card) => {
            const open = openCard === card.id;
            const read = store.cardsRead.includes(card.id);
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

      {/* ---------- instruments ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Thermometer className="h-5 w-5 text-accent" />
        {L(lang, "أجهزة المحطة الخمسة", "The station's five instruments")}
      </h2>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={L(lang, "أجهزة الطقس", "Weather instruments")}>
        {INSTRUMENTS.map((i) => (
          <button key={i.id} type="button" role="tab" aria-selected={instId === i.id}
            onClick={() => setInstId(i.id)}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              instId === i.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
            <i.icon className="h-4 w-4" />
            {L(lang, i.nameAr, i.nameEn)}
          </button>
        ))}
      </div>
      <article key={inst.id} className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accentsoft text-accent">
            <inst.icon className="h-5 w-5" />
          </span>
          {L(lang, inst.nameAr, inst.nameEn)}
          <span className="ms-auto rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold text-dim">
            {L(lang, `الوحدة: ${inst.unitAr}`, `Unit: ${inst.unitEn}`)}
          </span>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-dim">{L(lang, inst.descAr, inst.descEn)}</p>
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
          <Snowflake className="mt-0.5 h-4 w-4 shrink-0" />
          {L(lang,
            "الطقس هو حالة الجو في مكان ما لأيام قليلة، أما المناخ فهو متوسط الطقس في المكان نفسه على سنين طويلة (حوالي ٣٠ سنة) — المحطة بتقيس الطقس، وسجلاتها عبر السنين هي اللي بترسم المناخ.",
            "Weather is the sky over a place for a few days, while climate is that same place's average weather over many years (about 30) — the station measures the weather, and its records across the years are what draw the climate.")}
        </p>
      </article>

      {/* ---------- final quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "Final quiz")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="mb-3 text-xs font-bold leading-relaxed text-dim">
          {L(lang, "٨ أسئلة من كل اللي شفته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "8 questions from everything you met here — and every correct answer earns 2 real points on your account.")}
        </p>
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! بقيت تقرأ الطقس وتتنبأ بيه زي خبراء الأرصاد.", "Excellent! You now read and forecast the weather like the experts.")
                : L(lang, "ارجع جرّب تركيبات تانية في لوحة التحكم وراجع الأجهزة، وبعدين حاول تاني.", "Try more combinations on the control panel, review the instruments, then have another go.")}
            </p>
            <p className="mt-2 text-sm font-bold" role="status" style={{ color: awarded !== null && awarded > 0 ? "var(--good)" : "var(--dim)" }}>
              {token
                ? awarded !== null
                  ? awarded > 0
                    ? L(lang, `كسبت ${awarded} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                    : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
                  : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
                : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-dim">
              {L(lang, `سؤال ${quizIdx + 1} من ${QUIZ.length}`, `Question ${quizIdx + 1} of ${QUIZ.length}`)}
              {" · "}{L(lang, `النقاط: ${quizScore}`, `Score: ${quizScore}`)}
            </p>
            <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
              {lang === "ar" ? quizQ.qAr : quizQ.qEn}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                const picked = quizPicked === i;
                const correct = quizPicked !== null && i === quizQ.answer;
                const wrong = picked && i !== quizQ.answer;
                return (
                  <button key={i} type="button" onClick={() => pickAnswer(i)}
                    disabled={quizPicked !== null}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      correct ? "border-good bg-goodsoft text-good"
                        : wrong ? "border-bad bg-badsoft text-bad"
                        : "border-line bg-surface text-ink"}`}>
                    <span>{opt}</span>
                    {correct && <Check className="h-4 w-4 shrink-0" />}
                    {wrong && <X className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null && (
              <div className="pop-in mt-3">
                <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
