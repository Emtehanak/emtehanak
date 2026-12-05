// مغامرة الفضاء العميق — Deep Space Adventure.
//
// A mission aboard a space station, run station by station with
// honest space physics at school level:
//   1) الجاذبية والوزن — mass never changes, weight does:
//      weight = mass × g on the Earth (9.8), the Moon (1.6),
//      Mars (3.7) and Jupiter (24.8), and almost zero aboard the
//      station — not because gravity vanished (at the station's
//      altitude it is still ~90% of the surface value) but because
//      the station and everything in it fall together, endlessly,
//      around the Earth. The same leg muscles that lift the
//      student 0.45 m on Earth lift them metres on the Moon,
//      because jump height grows as gravity shrinks.
//   2) المدارات — a satellite stays up by falling forward:
//      its orbital speed and period come from the real circular-
//      orbit formulas v = √(GM/r) and T = 2πr/v with the Earth's
//      real GM and radius, so the low station orbit (~400 km)
//      really takes ~93 minutes at 7.7 km/s and the geostationary
//      orbit (~35,786 km) really takes one sidereal day.
//   3) الأكسجين ودعم الحياة — every astronaut breathes about
//      0.84 kg of oxygen a day; the station makes oxygen by
//      electrolysing water and stores the surplus in a tank.
//      The student crews the station and sizes its generator so
//      the tank survives a 30-day mission without emptying.
//   4) مركبة الإنقاذ والالتحام — a rescue craft closes on the
//      station under the student's own thrust: distance shrinks
//      by the closing speed, thrust changes that speed, fuel is
//      finite, and contact only counts as a docking at ≤ 1 m/s —
//      faster is a collision, exactly like real rendezvous.
// A science tab explains the six ideas behind the mission
// (gravity & weight, falling around the Earth, orbital speed,
// weightlessness, breathing in space, rendezvous & docking) and
// a 6-question quiz closes the screen. Client-only, no server
// action, no fetched data: all content is standard school space
// science written for the platform. Progress (finished missions
// + best quiz) is kept on the device, like the sibling lab
// features. (Seventh of the seven newly chosen features,
// 2026-12-05 — the set is complete with this one.)

import { useEffect, useRef, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Crosshair, Fuel, Gauge, Globe,
  Lightbulb, Moon, Orbit, Pause, Play, Rocket, RotateCcw, Scale,
  Sparkles, Sun, Timer, Trophy, Wind, X, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);
const nf1 = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1 }).format(n);
const nf2 = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(n);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ------------------------------------------------------------------
// Missions
// ------------------------------------------------------------------
type MissionId = "gravity" | "orbit" | "oxygen" | "rescue";
const MISSIONS: { id: MissionId; icon: typeof Scale; color: string; titleAr: string; titleEn: string; goalAr: string; goalEn: string }[] = [
  {
    id: "gravity", icon: Scale, color: "#2563eb",
    titleAr: "مختبر الجاذبية والوزن", titleEn: "Gravity & Weight Lab",
    goalAr: "التحدي: اقفز بارتفاع ٢٫٥ متر على الأقل — من غير ما تكون على الأرض.",
    goalEn: "Challenge: jump at least 2.5 metres high — somewhere other than Earth.",
  },
  {
    id: "orbit", icon: Orbit, color: "#0e6b5c",
    titleAr: "ضبط المدار", titleEn: "Orbit Tuning",
    goalAr: "التحدي: حط القمر الصناعي في مدار ثابت فوق نفس النقطة — فترة دورانه بين ٢٣ و٢٥ ساعة.",
    goalEn: "Challenge: park the satellite in a geostationary orbit — a period between 23 and 25 hours.",
  },
  {
    id: "oxygen", icon: Wind, color: "#b97e10",
    titleAr: "الأكسجين ودعم الحياة", titleEn: "Oxygen & Life Support",
    goalAr: "التحدي: خلّي طاقمك عايش ٣٠ يوم كاملة من غير ما خزان الأكسجين يفضى.",
    goalEn: "Challenge: keep your crew alive for a full 30 days without the oxygen tank ever emptying.",
  },
  {
    id: "rescue", icon: Crosshair, color: "#c2410c",
    titleAr: "مركبة الإنقاذ والالتحام", titleEn: "Rescue Craft Docking",
    goalAr: "التحدي: التحم بالمحطة بسرعة اقتراب ١ م/ث أو أقل — أسرع من كده يعني اصطدام.",
    goalEn: "Challenge: dock with the station at a closing speed of 1 m/s or less — any faster is a collision.",
  },
];

// ------------------------------------------------------------------
// Science concepts
// ------------------------------------------------------------------
interface Concept {
  id: string; color: string; icon: typeof Scale;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  keyAr: string; keyEn: string;
  exampleAr: string; exampleEn: string;
}
const CONCEPTS: Concept[] = [
  {
    id: "weight", color: "#2563eb", icon: Scale,
    titleAr: "الكتلة والوزن مش نفس الحاجة", titleEn: "Mass and weight are not the same thing",
    bodyAr: "الكتلة هي كمية المادة في جسمك — بتتقاس بالكيلوجرام ومش بتتغير أبدًا مهما سافرت. أما الوزن فهو قوة جذب الكوكب ليك، وبيتقاس بالنيوتن وبيساوي الكتلة × عجلة الجاذبية. على الأرض الجاذبية ٩٫٨ م/ث²، وعلى القمر ١٫٦ بس (سدسها تقريبًا)، فوزنك هناك سدس وزنك هنا — وكتلتك هي هي.",
    bodyEn: "Mass is the amount of matter in you — measured in kilograms, and it never changes wherever you travel. Weight is the force of a planet pulling on you, measured in newtons, and it equals mass × the local gravity. On Earth gravity is 9.8 m/s²; on the Moon only 1.6 (about a sixth), so your weight there is a sixth of here — while your mass stays exactly the same.",
    keyAr: "الوزن (نيوتن) = الكتلة (كجم) × الجاذبية (م/ث²)", keyEn: "Weight (N) = mass (kg) × gravity (m/s²)",
    exampleAr: "مثال: كتلة ٦٠ كجم وزنها على الأرض ٦٠ × ٩٫٨ = ٥٨٨ نيوتن، وعلى القمر ٦٠ × ١٫٦ = ٩٦ نيوتن بس.", exampleEn: "Example: a 60 kg mass weighs 60 × 9.8 = 588 N on Earth, but only 60 × 1.6 = 96 N on the Moon.",
  },
  {
    id: "falling", color: "#0e6b5c", icon: Orbit,
    titleAr: "المدار: سقوط لا ينتهي حول الأرض", titleEn: "An orbit is falling around the Earth, forever",
    bodyAr: "القمر الصناعي مش بيطير لفوق ويثبت — هو بيقع ناحية الأرض طول الوقت، لكنه بيتحرك لقدام بسرعة كبيرة لدرجة إن الأرض بتنحني تحته بنفس معدل سقوطه، فعمره ما بيقرب منها. عشان كده المحطة الفضائية على ارتفاع ٤٠٠ كم بتلف الأرض كل ٩٣ دقيقة تقريبًا بسرعة ٧٫٧ كم في الثانية.",
    bodyEn: "A satellite does not fly up and stay — it falls toward the Earth the whole time, but it moves forward so fast that the Earth's surface curves away beneath it at the same rate it falls, so it never gets closer. That is why the space station at 400 km circles the Earth every ~93 minutes at 7.7 km per second.",
    keyAr: "سرعة المدار = √(ثابت الجذب × كتلة الأرض ÷ نصف قطر المدار)", keyEn: "Orbital speed = √(G × Earth's mass ÷ orbit radius)",
    exampleAr: "مثال: كل ما المدار علا، السرعة المطلوبة قلّت والفترة طالت: المحطة ٩٣ دقيقة، وأقمار GPS على ٢٠٬٢٠٠ كم ١٢ ساعة، والمدار الثابت على ٣٥٬٧٨٦ كم يوم كامل.", exampleEn: "Example: the higher the orbit, the slower the required speed and the longer the period: the station takes 93 minutes, GPS satellites at 20,200 km take 12 hours, and the geostationary orbit at 35,786 km takes a full day.",
  },
  {
    id: "weightless", color: "#7c4dbd", icon: Rocket,
    titleAr: "انعدام الوزن مش انعدام الجاذبية", titleEn: "Weightlessness is not zero gravity",
    bodyAr: "على ارتفاع المحطة (٤٠٠ كم) جاذبية الأرض لسه حوالي ٩٠٪ من قيمتها على السطح! رواد الفضاء بيطفوا مش عشان مفيش جاذبية، لكن عشانهم هم والمحطة وكل حاجة فيها بيقعوا مع بعض بنفس العجلة — زي ما تحس في مصعد بيقع: مفيش حاجة تدوس عليها فتحس إن وزنك اختفى.",
    bodyEn: "At the station's altitude (400 km) Earth's gravity is still about 90% of its surface value! Astronauts float not because there is no gravity, but because they, the station and everything in it are all falling together with the same acceleration — like in a falling lift: there is nothing pressing up on you, so your weight feels gone.",
    keyAr: "الطفو = سقوط حر مشترك، مش غياب الجاذبية", keyEn: "Floating = shared free fall, not missing gravity",
    exampleAr: "مثال: لو وقفت على ميزان جوه المحطة هيقرأ صفر — الميزان نفسه بيقع معاك فمش بيدوس على رجليك بأي قوة.", exampleEn: "Example: stand on a scale inside the station and it reads zero — the scale is falling with you, so it pushes on your feet with no force at all.",
  },
  {
    id: "oxygen", color: "#b97e10", icon: Wind,
    titleAr: "التنفس في الفضاء: كل جرام محسوب", titleEn: "Breathing in space: every gram counts",
    bodyAr: "رائد الفضاء بيستهلك حوالي ٠٫٨٤ كجم أكسجين في اليوم، والمحطة مش بتشيل أكسجين يكفي شهور — هي بتصنعه: التحليل الكهربي بيقسّم الماء لأكسجين بيتنفسه الطاقم وهيدروجين بيروح للوقود أو بيتصرف. والزفير (ثاني أكسيد الكربون) لازم يتنضف طول الوقت، وإلا بقى سام. إدارة الأكسجين هي أهم حسابات أي مهمة طويلة.",
    bodyEn: "An astronaut uses about 0.84 kg of oxygen a day, and the station cannot carry months of it — it makes it: electrolysis splits water into oxygen for the crew and hydrogen for fuel or disposal. Exhaled carbon dioxide must be scrubbed out constantly, or it turns poisonous. Managing oxygen is the most important arithmetic of any long mission.",
    keyAr: "التوازن اليومي = الأكسجين المُنتَج − (٠٫٨٤ × عدد الطاقم)", keyEn: "Daily balance = oxygen made − (0.84 × crew size)",
    exampleAr: "مثال: طاقم ٤ بيستهلك ٣٫٣٦ كجم في اليوم؛ مولّد بينتج ٤ كجم بيخلي الخزان يزيد ٠٫٦٤ كجم كل يوم — أمان. ومولّد بينتج ٢ كجم بيفرّغ خزان ٦٠ كجم في حوالي ٤٤ يوم.", exampleEn: "Example: a crew of 4 uses 3.36 kg a day; a generator making 4 kg grows the tank by 0.64 kg daily — safe. A generator making 2 kg empties a 60 kg tank in about 44 days.",
  },
  {
    id: "docking", color: "#c2410c", icon: Crosshair,
    titleAr: "الالتحام: الاقتراب فنّ البطء", titleEn: "Docking: approaching is the art of slowness",
    bodyAr: "مركبة الإنقاذ والمحطة الاتنين بيتحركوا حوالين الأرض بسرعة ٧٫٧ كم/ث — لكن اللي بيهم عند الالتحام هو السرعة النسبية بينهم: الفرق الصغير اللي بيقرّبهم من بعض. الالتحام الآمن بيكون بسرعة نسبية حوالي ٠٫١–١ م/ث بس. القاعدة: اقرّب بسرعة وانت بعيد، وفرمل بدري، والمس المحطة كأنك بتحط كوباية ماء على طاولة.",
    bodyEn: "The rescue craft and the station are both circling the Earth at 7.7 km/s — but what matters at docking is the relative speed between them: the small difference that closes the gap. A safe docking happens at a relative speed of only about 0.1–1 m/s. The rule: close fast while far away, brake early, and touch the station like setting down a glass of water.",
    keyAr: "المسافة الجاية = المسافة − السرعة النسبية × الزمن", keyEn: "New distance = distance − relative speed × time",
    exampleAr: "مثال: على بعد ١٢٠ م وبسرعة اقتراب ٤ م/ث هتوصل في ٣٠ ثانية — لو ما فرملتش لحد ١ م/ث أو أقل قبل اللمس، ده مش التحام، ده اصطدام.", exampleEn: "Example: 120 m away at a 4 m/s closing speed you arrive in 30 seconds — if you have not braked to 1 m/s or less before contact, that is not a docking, it is a collision.",
  },
  {
    id: "station", color: "#0369a1", icon: Globe,
    titleAr: "محطة الفضاء الدولية بالأرقام", titleEn: "The International Space Station in numbers",
    bodyAr: "أكبر جسم صنعه الإنسان في الفضاء: على ارتفاع حوالي ٤٠٠ كم، بسرعة ٢٧٬٦٠٠ كم/ساعة، بتلف الأرض ١٦ مرة في اليوم — فطاقمها بيشوف ١٦ شروق و١٦ غروب كل يوم! طولها قد ملعب كرة قدم، وشغالة ومسكونة من غير انقطاع من سنة ٢٠٠٠، وطاقمها بيعمل مئات التجارب في الجاذبية الصغرى.",
    bodyEn: "The largest object humans have built in space: about 400 km up, travelling at 27,600 km/h, circling the Earth 16 times a day — so its crew watches 16 sunrises and 16 sunsets daily! It is as long as a football pitch, has been continuously crewed since the year 2000, and hosts hundreds of microgravity experiments.",
    keyAr: "٤٠٠ كم ارتفاع · ٢٧٬٦٠٠ كم/ساعة · ١٦ لفة في اليوم", keyEn: "400 km up · 27,600 km/h · 16 orbits a day",
    exampleAr: "مثال: تقدر تشوف المحطة بعينك من مصر لما تعدي فوقنا بعد الغروب — نقطة نور سريعة وثابتة اللمعان بتقطع السما في دقائق.", exampleEn: "Example: you can see the station with your own eyes from Egypt when it passes overhead after sunset — a fast, steady bright dot crossing the sky in minutes.",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "كتلتك ٥٠ كجم على الأرض. كام كتلتك على القمر؟",
    qEn: "Your mass is 50 kg on Earth. What is your mass on the Moon?",
    optionsAr: ["٥٠ كجم — الكتلة لا تتغير", "حوالي ٨ كجم", "٣٠٠ كجم", "صفر"],
    optionsEn: ["50 kg — mass never changes", "About 8 kg", "300 kg", "Zero"],
    answer: 0,
    whyAr: "الكتلة كمية المادة في جسمك وثابتة في أي مكان؛ اللي بيتغير هو الوزن (قوة الجذب)، فعلى القمر وزنك سدس وزنك هنا وكتلتك ٥٠ كجم زي ما هي.",
    whyEn: "Mass is the amount of matter in you and is constant everywhere; what changes is weight (the pull of gravity) — on the Moon your weight is a sixth of here, and your mass is still 50 kg.",
  },
  {
    qAr: "ليه رواد الفضاء بيطفوا جوه المحطة الفضائية؟",
    qEn: "Why do astronauts float inside the space station?",
    optionsAr: ["لأن مفيش جاذبية في الفضاء", "لأنهم والمحطة بيقعوا حوالين الأرض مع بعض بنفس العجلة", "لأن الهواء جوه المحطة بيرفعهم", "لأن المحطة بتلف بسرعة فبتطيرّهم لبره"],
    optionsEn: ["Because there is no gravity in space", "Because they and the station fall around the Earth together with the same acceleration", "Because the air inside the station lifts them", "Because the station spins fast and flings them outward"],
    answer: 1,
    whyAr: "جاذبية الأرض عند المحطة لسه ~٩٠٪ من قيمتها على السطح؛ الطفو سببه السقوط الحر المشترك: الرائد والمحطة وكل شيء حوله يسقط بنفس العجلة، فلا شيء يضغط عليه.",
    whyEn: "Earth's gravity at the station is still ~90% of its surface value; floating comes from shared free fall: the astronaut, the station and everything around fall with the same acceleration, so nothing presses on them.",
  },
  {
    qAr: "المحطة على ارتفاع ٤٠٠ كم بتلف الأرض في حوالي كام؟",
    qEn: "The station at 400 km altitude circles the Earth in about how long?",
    optionsAr: ["٢٤ ساعة", "٩٣ دقيقة", "٢٧ يوم", "ساعة واحدة بالضبط"],
    optionsEn: ["24 hours", "93 minutes", "27 days", "Exactly one hour"],
    answer: 1,
    whyAr: "بسرعة مدارية ٧٫٧ كم/ث ومحيط مدار حوالي ٤٢٬٦٠٠ كم، اللفة بتاخد ~٩٣ دقيقة — عشان كده الطاقم بيشوف ١٦ شروق في اليوم.",
    whyEn: "At an orbital speed of 7.7 km/s around a ~42,600 km orbit, one lap takes ~93 minutes — which is why the crew sees 16 sunrises a day.",
  },
  {
    qAr: "إيه المدار اللي فترته ٢٤ ساعة والقمر فيه بيبان ثابت فوق نفس المكان؟",
    qEn: "Which orbit has a 24-hour period, so the satellite appears fixed over one place?",
    optionsAr: ["مدار المحطة على ٤٠٠ كم", "المدار الثابت جغرافيًا على ~٣٥٬٧٨٦ كم", "مدار القمر", "أي مدار منخفض"],
    optionsEn: ["The station's orbit at 400 km", "The geostationary orbit at ~35,786 km", "The Moon's orbit", "Any low orbit"],
    answer: 1,
    whyAr: "كل ما المدار علا طالت فترته؛ عند ٣٥٬٧٨٦ كم الفترة بتساوي يومًا كاملًا، فالقمر بيلف مع الأرض بنفس السرعة ويبان ثابت — وده مدار أقمار البث التلفزيوني.",
    whyEn: "The higher the orbit, the longer its period; at 35,786 km the period equals a full day, so the satellite turns with the Earth and appears fixed — that is the orbit of TV broadcast satellites.",
  },
  {
    qAr: "طاقم من ٣ رواد بيستهلك حوالي كام أكسجين في اليوم؟",
    qEn: "A crew of 3 astronauts uses about how much oxygen per day?",
    optionsAr: ["٠٫٢٥ كجم", "٢٫٥ كجم", "٢٥ كجم", "٢٥٠ كجم"],
    optionsEn: ["0.25 kg", "2.5 kg", "25 kg", "250 kg"],
    answer: 1,
    whyAr: "كل رائد بيستهلك حوالي ٠٫٨٤ كجم أكسجين في اليوم، فالثلاثة بيستهلكوا ٣ × ٠٫٨٤ ≈ ٢٫٥ كجم — وده اللي لازم المولّد يعوّضه بالتحليل الكهربي للماء.",
    whyEn: "Each astronaut uses about 0.84 kg of oxygen a day, so three use 3 × 0.84 ≈ 2.5 kg — exactly what the generator must replace by electrolysing water.",
  },
  {
    qAr: "مركبة إنقاذ بتقرب من المحطة بسرعة نسبية ٥ م/ث وهي على بعد مترين. إيه اللي هيحصل لو لمستها بالسرعة دي؟",
    qEn: "A rescue craft closes on the station at a relative 5 m/s and is two metres away. What happens if it touches at that speed?",
    optionsAr: ["التحام ناعم وآمن", "اصطدام خطير — الالتحام الآمن بيكون عند ١ م/ث أو أقل", "هترتد وتلف حوالين المحطة", "هتقف لوحدها قبل اللمس"],
    optionsEn: ["A soft, safe docking", "A dangerous collision — safe docking is at 1 m/s or less", "It bounces off and orbits the station", "It stops by itself before contact"],
    answer: 1,
    whyAr: "السرعة النسبية الآمنة للالتحام حوالي ٠٫١–١ م/ث؛ ٥ م/ث يعني ضرب المحطة بجسم سريع — لازم الفرملة بدري لحد ما الاقتراب يبقى أبطأ من خطوة مشي.",
    whyEn: "The safe relative speed for docking is about 0.1–1 m/s; 5 m/s means slamming a fast body into the station — you must brake early until the approach is slower than walking pace.",
  },
];

// ------------------------------------------------------------------
// Progress — device-local, like the sibling simulations.
// ------------------------------------------------------------------
interface Progress { done: string[]; bestQuiz: number }
const KEY = "emtehanak-spaceadventure-v1";
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { done: [], bestQuiz: 0 };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      done: Array.isArray(p.done) ? p.done.filter((x): x is string => typeof x === "string") : [],
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
    };
  } catch { return { done: [], bestQuiz: 0 }; }
}
function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// Deterministic star field for the drawn space scenes.
const STARS: { x: number; y: number; r: number; o: number }[] = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 67.3 + 13) % 100,
  y: (i * 41.7 + 7) % 100,
  r: 0.6 + ((i * 29) % 10) / 9,
  o: 0.35 + ((i * 53) % 10) / 16,
}));
function StarField() {
  return (
    <>
      {STARS.map((s, i) => (
        <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#ffffff" opacity={s.o} />
      ))}
    </>
  );
}

// ==================================================================
// Mission 1 — gravity & weight
// ==================================================================
const WORLDS: { id: string; g: number; color: string; nameAr: string; nameEn: string; noteAr: string; noteEn: string }[] = [
  { id: "moon", g: 1.6, color: "#9aa7b4", nameAr: "القمر", nameEn: "The Moon", noteAr: "جاذبية القمر سدس الأرض تقريبًا — خطواتك هتبقى قفزات.", noteEn: "The Moon's gravity is about a sixth of Earth's — your steps become leaps." },
  { id: "mars", g: 3.7, color: "#d1603d", nameAr: "المريخ", nameEn: "Mars", noteAr: "المريخ أصغر من الأرض، فجاذبيته حوالي ٣٨٪ منها.", noteEn: "Mars is smaller than Earth, so its gravity is about 38% of ours." },
  { id: "earth", g: 9.8, color: "#2f7fd1", nameAr: "الأرض", nameEn: "Earth", noteAr: "بيتك: الجاذبية اللي جسمك اتبنى عليها.", noteEn: "Home: the gravity your body was built for." },
  { id: "jupiter", g: 24.8, color: "#c99a5b", nameAr: "المشتري", nameEn: "Jupiter", noteAr: "عملاق المجموعة: جاذبيته ٢٫٥ ضعف الأرض — هتحس إنك شايل نفسك مرتين فوق ضهرك.", noteEn: "The giant of the system: 2.5 times Earth's gravity — like carrying yourself twice over on your back." },
  { id: "station", g: 0, color: "#38b6a5", nameAr: "المحطة الفضائية", nameEn: "The Space Station", noteAr: "الجاذبية هنا ~٩٠٪ من الأرض، لكنك بتقع مع المحطة — فالوزن المحسوس صفر.", noteEn: "Gravity here is ~90% of Earth's, but you fall with the station — so felt weight is zero." },
];
const EARTH_JUMP_M = 0.45; // the student's standing jump at home

function GravityMission({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [worldId, setWorldId] = useState("earth");
  const [mass, setMass] = useState(50);
  const [jumpKey, setJumpKey] = useState(0);
  const [jumped, setJumped] = useState(false);
  const world = WORLDS.find((w) => w.id === worldId) ?? WORLDS[2]!;
  const weight = mass * world.g;
  const jumpM = world.g > 0 ? EARTH_JUMP_M * (9.8 / world.g) : 0;
  const jumpPx = world.g > 0 ? clamp(jumpM * 26, 8, 118) : 0;

  const doJump = () => {
    setJumpKey((k) => k + 1);
    setJumped(true);
    if (world.g > 0 && jumpM >= 2.5 && world.id !== "earth") onComplete();
  };

  return (
    <div className="space-y-3">
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "اختر العالم وكتلتك", "Choose the world and your mass")}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label={L(lang, "العوالم", "Worlds")}>
          {WORLDS.map((w) => (
            <button key={w.id} type="button" aria-pressed={worldId === w.id} onClick={() => { setWorldId(w.id); setJumped(false); }}
              className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2 text-center"
              style={worldId === w.id ? { background: w.color, color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <span className="text-sm font-bold">{L(lang, w.nameAr, w.nameEn)}</span>
              <span className="text-[11px] font-bold" style={{ color: worldId === w.id ? "#ffffffcc" : "var(--dim)" }}>
                {w.g > 0 ? `${L(lang, "الجاذبية", "g")} ${nf1(lang, w.g)}` : L(lang, "سقوط حر", "Free fall")}
              </span>
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-bold text-ink" htmlFor="space-mass">
          {L(lang, `كتلتك: ${nf(lang, mass)} كجم (ثابتة في كل مكان)`, `Your mass: ${nf(lang, mass)} kg (the same everywhere)`)}
        </label>
        <input id="space-mass" type="range" min={25} max={100} step={1} value={mass}
          aria-label={L(lang, "كتلتك بالكيلوجرام", "Your mass in kilograms")}
          onChange={(e) => setMass(Number(e.target.value))} className="mt-1.5 w-full accent-[#2563eb]" />
        <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-dim">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, world.noteAr, world.noteEn)}
        </p>
      </section>

      <section className="overflow-hidden rounded-3xl border border-line shadow-sm" aria-label={L(lang, "مشهد القفز", "The jumping scene")}>
        <div className="relative" style={{ background: "linear-gradient(180deg,#0b1026 0%,#16213f 78%,#1d2a4a 100%)" }}>
          <svg viewBox="0 0 320 190" className="block w-full" role="img" aria-label={L(lang, "رائد فضاء يقفز على سطح العالم المختار", "An astronaut jumping on the chosen world")}>
            <StarField />
            {/* surface */}
            <rect x="0" y="158" width="320" height="32" fill={world.color} opacity="0.85" />
            <ellipse cx="52" cy="170" rx="20" ry="4" fill="#00000033" />
            <ellipse cx="262" cy="176" rx="26" ry="5" fill="#00000033" />
            <ellipse cx="150" cy="182" rx="15" ry="3.5" fill="#00000033" />
            {/* jump height marker */}
            {world.g > 0 && (
              <>
                <line x1="286" y1="158" x2="286" y2={158 - jumpPx} stroke="#ffd166" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="286" cy={158 - jumpPx} r="3" fill="#ffd166" />
              </>
            )}
            {/* astronaut */}
            <g key={jumpKey} style={jumpKey > 0 ? { transform: `translateY(${-jumpPx}px)`, transition: "transform 550ms cubic-bezier(.2,.7,.3,1)" } : undefined}>
              <g transform="translate(160 118)">
                <rect x="-11" y="14" width="8" height="20" rx="3.5" fill="#dfe7ee" />
                <rect x="3" y="14" width="8" height="20" rx="3.5" fill="#dfe7ee" />
                <rect x="-13" y="36" width="11" height="5" rx="2" fill="#8fa3b5" />
                <rect x="2" y="36" width="11" height="5" rx="2" fill="#8fa3b5" />
                <rect x="-13" y="-12" width="26" height="28" rx="8" fill="#f2f6fa" />
                <rect x="-20" y="-8" width="6" height="18" rx="3" fill="#dfe7ee" transform="rotate(18 -17 0)" />
                <rect x="14" y="-8" width="6" height="18" rx="3" fill="#dfe7ee" transform="rotate(-18 17 0)" />
                <circle cx="0" cy="-24" r="13" fill="#f2f6fa" />
                <circle cx="0" cy="-24" r="9" fill="#7ec3e8" />
                <rect x="-6" y="-30" width="12" height="5" rx="2.5" fill="#ffd166" opacity="0.85" />
                <rect x="-4" y="-4" width="8" height="6" rx="1.5" fill={world.color} />
              </g>
            </g>
            {/* Earth in the sky for the Moon/Mars scenes */}
            {(world.id === "moon" || world.id === "mars") && (
              <>
                <circle cx="46" cy="36" r="13" fill="#2f7fd1" />
                <path d="M36 30 q6 -5 12 -1 q-3 5 -9 5 q-4 -1 -3 -4 Z" fill="#3fae6a" />
                <path d="M42 42 q7 -3 11 2 q-5 4 -11 1 Z" fill="#3fae6a" />
              </>
            )}
            {world.id === "station" && (
              <>
                <circle cx="262" cy="148" r="34" fill="#2f7fd1" opacity="0.9" />
                <path d="M238 138 q12 -9 26 -3 q-5 9 -17 10 q-9 -1 -9 -7 Z" fill="#3fae6a" opacity="0.9" />
              </>
            )}
          </svg>
          {world.id === "station" && (
            <p className="absolute inset-x-3 top-3 rounded-xl bg-black/45 px-3 py-2 text-center text-sm font-bold text-white">
              {L(lang, "في المحطة مفيش «قفز» — دفعة صغيرة من الحائط بتطيرّك للنهاية التانية!", "On the station there is no “jump” — one small push off the wall flies you to the other end!")}
            </p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 bg-surface p-3 text-center">
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Scale className="h-3.5 w-3.5" /> {L(lang, "وزنك هنا", "Your weight here")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{world.g > 0 ? `${nf(lang, Math.round(weight))} ${L(lang, "نيوتن", "N")}` : L(lang, "صفر محسوس", "Zero, felt")}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Globe className="h-3.5 w-3.5" /> {L(lang, "يعادل على الأرض", "Feels like on Earth")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{world.g > 0 ? `${nf1(lang, weight / 9.8)} ${L(lang, "كجم", "kg")}` : L(lang, "تطير!", "Floating!")}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Zap className="h-3.5 w-3.5" /> {L(lang, "قفزتك هنا", "Your jump here")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{world.g > 0 ? `${nf2(lang, jumpM)} ${L(lang, "م", "m")}` : "—"}</p>
          </div>
        </div>
      </section>

      <button type="button" onClick={doJump} disabled={world.g === 0}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white disabled:opacity-45" style={{ background: "#2563eb" }}>
        <Rocket className="h-5 w-5" /> {L(lang, "اقفز بنفس قوة رجليك على الأرض", "Jump with the same leg power as on Earth")}
      </button>
      {jumped && world.g > 0 && (
        <p className="rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold leading-relaxed text-ink" role="status">
          {jumpM >= 2.5 && world.id !== "earth"
            ? L(lang, `قفزة ${nf2(lang, jumpM)} متر! نفس عضلات رجليك اللي بتقفز بيها ٠٫٤٥ م على الأرض — الجاذبية الأضعف خلّت نفس الدفعة تطير بيك أعلى.`, `A ${nf2(lang, jumpM)} m jump! The same leg muscles that lift you 0.45 m on Earth — weaker gravity turned the same push into a much higher leap.`)
            : jumpM >= 1
              ? L(lang, `قفزة ${nf2(lang, jumpM)} متر — أعلى من الأرض، لكن التحدي عايز ٢٫٥ م. جرّب عالم جاذبيته أضعف.`, `A ${nf2(lang, jumpM)} m jump — higher than Earth, but the challenge wants 2.5 m. Try a world with weaker gravity.`)
              : L(lang, `قفزة ${nf2(lang, jumpM)} متر بس — الجاذبية هنا قوية وبتشدّك لتحت بسرعة.`, `Only a ${nf2(lang, jumpM)} m jump — gravity here is strong and pulls you back down fast.`)}
        </p>
      )}
      {done && (
        <p className="flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-ink" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          <Check className="h-4.5 w-4.5" /> {L(lang, "مهمة الجاذبية اتحققت — قفزت ٢٫٥ متر أو أكثر بعيدًا عن الأرض!", "Gravity mission complete — you jumped 2.5 m or more away from Earth!")}
        </p>
      )}
    </div>
  );
}

// ==================================================================
// Mission 2 — orbit tuning (real circular-orbit physics)
// ==================================================================
const GM_KM3_S2 = 398_600; // Earth's gravitational parameter, km^3/s^2
const EARTH_R_KM = 6_371;
function orbitOf(altKm: number) {
  const r = EARTH_R_KM + altKm;
  const v = Math.sqrt(GM_KM3_S2 / r); // km/s
  const periodMin = (2 * Math.PI * r) / v / 60;
  return { v, periodMin };
}
const ORBIT_PRESETS: { alt: number; nameAr: string; nameEn: string; useAr: string; useEn: string }[] = [
  { alt: 400, nameAr: "مدار المحطة", nameEn: "Station orbit", useAr: "محطة الفضاء الدولية", useEn: "The International Space Station" },
  { alt: 20200, nameAr: "مدار GPS", nameEn: "GPS orbit", useAr: "أقمار الملاحة والخرائط", useEn: "Navigation & map satellites" },
  { alt: 35786, nameAr: "المدار الثابت", nameEn: "Geostationary", useAr: "أقمار البث التلفزيوني والطقس", useEn: "TV broadcast & weather satellites" },
];

function OrbitMission({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [alt, setAlt] = useState(400);
  const [angle, setAngle] = useState(0);
  const [playing, setPlaying] = useState(true);
  const { v, periodMin } = orbitOf(alt);
  const periodH = periodMin / 60;
  const isGeo = periodH >= 23 && periodH <= 25;

  useEffect(() => {
    if (!playing) return;
    // Visual speed: a full lap in ~6–20 s on screen, faster for low
    // orbits — the RATIO between orbits stays honest.
    const lapSec = clamp(periodMin / 14, 6, 20);
    const id = window.setInterval(() => setAngle((a) => (a + 360 / (lapSec * 10)) % 360), 100);
    return () => window.clearInterval(id);
  }, [playing, periodMin]);

  useEffect(() => { if (isGeo) onComplete(); }, [isGeo, onComplete]);

  const orbitR = 44 + clamp(Math.log10(alt + 200) - 2.3, 0, 2.3) * 26; // px-ish in viewBox units
  const sx = 160 + orbitR * Math.cos((angle * Math.PI) / 180);
  const sy = 105 + orbitR * Math.sin((angle * Math.PI) / 180);

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-3xl border border-line shadow-sm" aria-label={L(lang, "مشهد المدار", "The orbit scene")}>
        <div style={{ background: "linear-gradient(180deg,#0b1026,#141f3d)" }}>
          <svg viewBox="0 0 320 210" className="block w-full" role="img" aria-label={L(lang, "قمر صناعي يدور حول الأرض", "A satellite orbiting the Earth")}>
            <StarField />
            <circle cx="160" cy="105" r={orbitR} fill="none" stroke="#7ec3e8" strokeWidth="1.4" strokeDasharray="5 4" opacity="0.75" />
            {/* Earth */}
            <circle cx="160" cy="105" r="34" fill="#2f7fd1" />
            <path d="M138 88 q12 -10 26 -4 q-4 10 -18 11 q-10 -1 -8 -7 Z" fill="#3fae6a" />
            <path d="M146 122 q14 -6 26 2 q-7 9 -20 6 q-8 -2 -6 -8 Z" fill="#3fae6a" />
            <path d="M172 96 q8 -2 12 4 q-6 5 -13 2 Z" fill="#3fae6a" />
            {/* satellite */}
            <g transform={`translate(${sx} ${sy})`}>
              <rect x="-16" y="-3" width="11" height="6" rx="1" fill="#5b8fd6" />
              <rect x="5" y="-3" width="11" height="6" rx="1" fill="#5b8fd6" />
              <rect x="-5" y="-5" width="10" height="10" rx="2" fill="#f2f6fa" />
              <circle cx="0" cy="0" r="2" fill="#ffd166" />
            </g>
          </svg>
        </div>
        <div className="flex items-center justify-between gap-2 bg-surface px-3 py-2.5">
          <p className="text-sm font-bold text-ink">
            {L(lang, `الارتفاع: ${nf(lang, alt)} كم`, `Altitude: ${nf(lang, alt)} km`)}
          </p>
          <button type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}
            className="flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm font-bold text-ink">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? L(lang, "إيقاف", "Pause") : L(lang, "تشغيل", "Play")}
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "ضبط الارتفاع", "Tune the altitude")}>
        <label className="block text-sm font-bold text-ink" htmlFor="space-alt">
          {L(lang, "حرّك ارتفاع المدار", "Slide the orbit altitude")}
        </label>
        <input id="space-alt" type="range" min={300} max={36000} step={50} value={alt}
          aria-label={L(lang, "ارتفاع المدار بالكيلومتر", "Orbit altitude in kilometres")}
          onChange={(e) => setAlt(Number(e.target.value))} className="mt-1.5 w-full accent-[#0e6b5c]" />
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label={L(lang, "مدارات جاهزة", "Preset orbits")}>
          {ORBIT_PRESETS.map((p) => (
            <button key={p.alt} type="button" aria-pressed={alt === p.alt} onClick={() => setAlt(p.alt)}
              className="flex min-h-11 flex-col items-center justify-center rounded-2xl px-2 py-2 text-center"
              style={alt === p.alt ? { background: "#0e6b5c", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <span className="text-sm font-bold">{L(lang, p.nameAr, p.nameEn)}</span>
              <span className="text-[11px] font-bold" style={{ color: alt === p.alt ? "#ffffffcc" : "var(--dim)" }}>{nf(lang, p.alt)} {L(lang, "كم", "km")}</span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-dim">
          {L(lang, (ORBIT_PRESETS.find((p) => p.alt === alt)?.useAr) ?? "ارتفاع حر — جرّب توصل لليوم الكامل.", (ORBIT_PRESETS.find((p) => p.alt === alt)?.useEn) ?? "A free altitude — try reaching the full day.")}
        </p>
      </section>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-3xl border border-line bg-surface px-2 py-3 shadow-sm">
          <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Gauge className="h-3.5 w-3.5" /> {L(lang, "السرعة المدارية", "Orbital speed")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{nf2(lang, v)} {L(lang, "كم/ث", "km/s")}</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface px-2 py-3 shadow-sm">
          <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Timer className="h-3.5 w-3.5" /> {L(lang, "فترة اللفة", "Period per lap")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">
            {periodMin < 180 ? `${nf(lang, Math.round(periodMin))} ${L(lang, "دقيقة", "min")}` : `${nf1(lang, periodH)} ${L(lang, "ساعة", "h")}`}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface px-2 py-3 shadow-sm">
          <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Orbit className="h-3.5 w-3.5" /> {L(lang, "لفات في اليوم", "Laps per day")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{nf1(lang, 1440 / periodMin)}</p>
        </div>
      </div>

      <p className="rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold leading-relaxed text-ink" role="status">
        {isGeo
          ? L(lang, "ده المدار الثابت جغرافيًا! القمر بيلف مع الأرض بنفس السرعة، فبيبان واقف فوق نفس المكان — عشان كده أطباق البث بتتثبت في اتجاه واحد.", "That is the geostationary orbit! The satellite turns with the Earth at the same rate, so it appears parked over one spot — that is why broadcast dishes point in one fixed direction.")
          : periodMin < 200
            ? L(lang, "مدار منخفض: سرعة عالية ولفات كتير في اليوم — زي المحطة اللي بتشوف ١٦ شروق.", "A low orbit: high speed and many laps a day — like the station, which sees 16 sunrises.")
            : L(lang, "كل ما تعلى بالمدار السرعة المطلوبة تقل والفترة تطول. اليوم الكامل بييجي عند ~٣٥٬٧٨٦ كم.", "The higher the orbit, the slower the required speed and the longer the period. The full day arrives at ~35,786 km.")}
      </p>
      {done && (
        <p className="flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          <Check className="h-4.5 w-4.5" /> {L(lang, "مهمة المدار اتحققت — وصلت للمدار الثابت جغرافيًا!", "Orbit mission complete — you reached the geostationary orbit!")}
        </p>
      )}
    </div>
  );
}

// ==================================================================
// Mission 3 — oxygen & life support (30-day balance simulation)
// ==================================================================
const O2_PER_ASTRONAUT = 0.84; // kg per day — the real planning figure
const TANK_CAP = 120; // kg
const TANK_START = 60; // kg
const MISSION_DAYS = 30;
const GENERATORS: { id: string; kg: number; nameAr: string; nameEn: string }[] = [
  { id: "low", kg: 1.8, nameAr: "مولّد صغير", nameEn: "Small generator" },
  { id: "mid", kg: 3.6, nameAr: "مولّد قياسي", nameEn: "Standard generator" },
  { id: "high", kg: 6.0, nameAr: "مولّد مزدوج", nameEn: "Double generator" },
];

function OxygenMission({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [crew, setCrew] = useState(4);
  const [genId, setGenId] = useState("mid");
  const [day, setDay] = useState(0);
  const [tank, setTank] = useState(TANK_START);
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<"none" | "survived" | "empty">("none");
  const gen = GENERATORS.find((g) => g.id === genId) ?? GENERATORS[1]!;
  const dailyUse = O2_PER_ASTRONAUT * crew;
  const dailyNet = gen.kg - dailyUse;
  const tankPct = clamp((tank / TANK_CAP) * 100, 0, 100);
  const stateRef = useRef({ day, tank });
  stateRef.current = { day, tank };

  const reset = (c = crew, g = genId) => {
    setCrew(c); setGenId(g); setDay(0); setTank(TANK_START); setRunning(false); setOutcome("none");
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const { day: d, tank: tk } = stateRef.current;
      if (d >= MISSION_DAYS) { setRunning(false); return; }
      const next = clamp(tk + dailyNet, 0, TANK_CAP);
      const nd = d + 1;
      setTank(next); setDay(nd);
      if (next <= 0) { setOutcome("empty"); setRunning(false); }
      else if (nd >= MISSION_DAYS) { setOutcome("survived"); setRunning(false); onComplete(); }
    }, 420);
    return () => window.clearInterval(id);
  }, [running, dailyNet, onComplete]);

  return (
    <div className="space-y-3">
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "إعدادات الطاقم والمولّد", "Crew and generator settings")}>
        <p className="text-sm font-bold text-ink">{L(lang, "عدد الطاقم", "Crew size")}</p>
        <div className="mt-1.5 grid grid-cols-5 gap-2" role="group" aria-label={L(lang, "عدد الطاقم", "Crew size")}>
          {[2, 3, 4, 5, 6].map((c) => (
            <button key={c} type="button" aria-pressed={crew === c} onClick={() => reset(c, genId)} disabled={running}
              className="flex min-h-11 items-center justify-center rounded-2xl text-sm font-bold disabled:opacity-50"
              style={crew === c ? { background: "#b97e10", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              {nf(lang, c)}
            </button>
          ))}
        </div>
        <p className="mt-3.5 text-sm font-bold text-ink">{L(lang, "مولّد الأكسجين (تحليل كهربي للماء)", "Oxygen generator (water electrolysis)")}</p>
        <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label={L(lang, "مولّد الأكسجين", "Oxygen generator")}>
          {GENERATORS.map((g) => (
            <button key={g.id} type="button" aria-pressed={genId === g.id} onClick={() => reset(crew, g.id)} disabled={running}
              className="flex min-h-11 flex-col items-center justify-center rounded-2xl px-2 py-2 text-center disabled:opacity-50"
              style={genId === g.id ? { background: "#b97e10", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <span className="text-sm font-bold">{L(lang, g.nameAr, g.nameEn)}</span>
              <span className="text-[11px] font-bold" style={{ color: genId === g.id ? "#ffffffcc" : "var(--dim)" }}>{nf1(lang, g.kg)} {L(lang, "كجم/يوم", "kg/day")}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "استهلاك الطاقم", "Crew use")}</p>
            <p className="mt-0.5 font-display text-sm font-bold text-ink">{nf2(lang, dailyUse)} {L(lang, "كجم/يوم", "kg/day")}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "إنتاج المولّد", "Generator makes")}</p>
            <p className="mt-0.5 font-display text-sm font-bold text-ink">{nf1(lang, gen.kg)} {L(lang, "كجم/يوم", "kg/day")}</p>
          </div>
          <div className="rounded-2xl px-2 py-2" style={{ background: dailyNet >= 0 ? "var(--good-soft)" : "var(--bad-soft)" }}>
            <p className="text-[11px] font-bold text-dim">{L(lang, "الصافي اليومي", "Daily balance")}</p>
            <p className="mt-0.5 font-display text-sm font-bold" style={{ color: dailyNet >= 0 ? "var(--good)" : "var(--bad)" }}>
              {dailyNet >= 0 ? "+" : "−"}{nf2(lang, Math.abs(dailyNet))} {L(lang, "كجم", "kg")}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "خزان الأكسجين وأيام المهمة", "The oxygen tank and mission days")}>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <Wind className="h-4.5 w-4.5" style={{ color: "#b97e10" }} />
            {L(lang, `اليوم ${nf(lang, day)} من ${nf(lang, MISSION_DAYS)}`, `Day ${nf(lang, day)} of ${nf(lang, MISSION_DAYS)}`)}
          </p>
          <p className="text-sm font-bold text-dim">{L(lang, `الخزان: ${nf1(lang, tank)} / ${nf(lang, TANK_CAP)} كجم`, `Tank: ${nf1(lang, tank)} / ${nf(lang, TANK_CAP)} kg`)}</p>
        </div>
        <div className="mt-2 h-6 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} role="img"
          aria-label={L(lang, `خزان الأكسجين ممتلئ بنسبة ${nf(lang, Math.round(tankPct))}٪`, `Oxygen tank at ${nf(lang, Math.round(tankPct))}%`)}>
          <div className="h-full rounded-full" style={{
            width: `${tankPct}%`,
            background: tankPct > 35 ? "#38b6a5" : tankPct > 12 ? "#e0a83a" : "#c93a3a",
            transition: "width 400ms ease",
          }} />
        </div>
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {Array.from({ length: MISSION_DAYS }, (_, i) => (
            <span key={i} className="h-2 flex-1 rounded-full" style={{ background: i < day ? (outcome === "empty" && i === day - 1 ? "#c93a3a" : "#38b6a5") : "var(--surface-2)" }} />
          ))}
        </div>
        {outcome === "survived" && (
          <p className="mt-3 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
            {L(lang, `نجت المهمة! الطاقم عاش ${nf(lang, MISSION_DAYS)} يوم كاملة والخزان لسه فيه ${nf1(lang, tank)} كجم — إدارة أكسجين مظبوطة.`, `Mission survived! The crew lived the full ${nf(lang, MISSION_DAYS)} days with ${nf1(lang, tank)} kg still in the tank — oxygen management done right.`)}
          </p>
        )}
        {outcome === "empty" && (
          <p className="mt-3 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
            {L(lang, `فضي الخزان في اليوم ${nf(lang, day)}! الاستهلاك (${nf2(lang, dailyUse)} كجم/يوم) كان أكبر من الإنتاج (${nf1(lang, gen.kg)} كجم/يوم). قلّل الطاقم أو كبّر المولّد وحاول تاني.`, `The tank emptied on day ${nf(lang, day)}! Use (${nf2(lang, dailyUse)} kg/day) beat production (${nf1(lang, gen.kg)} kg/day). Shrink the crew or grow the generator and try again.`)}
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => { if (outcome !== "none") reset(); setRunning((r) => !r); }} aria-pressed={running}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "#b97e10" }}>
            {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {running ? L(lang, "إيقاف مؤقت", "Pause") : outcome !== "none" ? L(lang, "مهمة جديدة", "New mission") : day > 0 ? L(lang, "كمّل الأيام", "Continue the days") : L(lang, "ابدأ مهمة الـ٣٠ يوم", "Start the 30-day mission")}
          </button>
          <button type="button" onClick={() => reset()} aria-label={L(lang, "إعادة الضبط", "Reset")}
            className="flex min-h-11 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-ink">
            <RotateCcw className="h-5 w-5" />
          </button>
        </div>
      </section>
      {done && (
        <p className="flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          <Check className="h-4.5 w-4.5" /> {L(lang, "مهمة الأكسجين اتحققت — طاقمك عاش ٣٠ يوم كاملة!", "Oxygen mission complete — your crew survived the full 30 days!")}
        </p>
      )}
    </div>
  );
}

// ==================================================================
// Mission 4 — rescue craft docking (relative-speed physics)
// ==================================================================
const DOCK_START_M = 120;
const DOCK_SAFE = 1.0; // m/s
const DOCK_TICK = 0.25; // s per step

function RescueMission({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [dist, setDist] = useState(DOCK_START_M);
  const [speed, setSpeed] = useState(0); // closing speed, m/s
  const [thrust, setThrust] = useState(0); // m/s^2, + closes faster, − brakes
  const [fuel, setFuel] = useState(100);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<"none" | "docked" | "crash" | "stranded">("none");
  const simRef = useRef({ dist, speed, thrust, fuel });
  simRef.current = { dist, speed, thrust, fuel };

  const reset = () => {
    setDist(DOCK_START_M); setSpeed(0); setThrust(0); setFuel(100); setRunning(false); setResult("none");
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const s = simRef.current;
      const burn = Math.abs(s.thrust) * DOCK_TICK * 1.6;
      const fuelNow = Math.max(0, s.fuel - burn);
      const thrustNow = fuelNow > 0 ? s.thrust : 0;
      const v = Math.max(0, s.speed + thrustNow * DOCK_TICK);
      const d = s.dist - v * DOCK_TICK;
      setFuel(fuelNow); setSpeed(v);
      if (d <= 0) {
        setDist(0); setRunning(false);
        if (v <= DOCK_SAFE) { setResult("docked"); onComplete(); }
        else setResult("crash");
        return;
      }
      setDist(d);
      if (fuelNow <= 0 && v <= 0.01) { setRunning(false); setResult("stranded"); }
    }, 130);
    return () => window.clearInterval(id);
  }, [running, onComplete]);

  const eta = speed > 0.05 ? dist / speed : null;
  const craftPct = clamp(100 - (dist / DOCK_START_M) * 100, 0, 100);
  const speedColor = speed <= DOCK_SAFE ? "var(--good)" : speed <= 3 ? "var(--gold)" : "var(--bad)";

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-3xl border border-line shadow-sm" aria-label={L(lang, "مشهد الاقتراب من المحطة", "The approach scene")}>
        <div style={{ background: "linear-gradient(180deg,#0b1026,#182747)" }}>
          <svg viewBox="0 0 320 150" className="block w-full" role="img" aria-label={L(lang, "مركبة إنقاذ تقترب من محطة فضائية", "A rescue craft approaching a space station")}>
            <StarField />
            {/* station (right) */}
            <g transform="translate(282 75)">
              <rect x="-4" y="-26" width="8" height="52" rx="3" fill="#f2f6fa" />
              <rect x="-34" y="-6" width="26" height="12" rx="2" fill="#5b8fd6" />
              <rect x="8" y="-6" width="26" height="12" rx="2" fill="#5b8fd6" />
              <circle cx="0" cy="-30" r="6" fill="#dfe7ee" />
              <rect x="-7" y="20" width="14" height="7" rx="2" fill="#ffd166" />
            </g>
            {/* docking line */}
            <line x1="30" y1="75" x2="252" y2="75" stroke="#7ec3e8" strokeWidth="1.2" strokeDasharray="4 5" opacity="0.6" />
            {/* rescue craft moving along the line */}
            <g transform={`translate(${30 + (craftPct / 100) * 218} 75)`}>
              <path d="M-14 -6 L4 -6 L12 0 L4 6 L-14 6 L-9 0 Z" fill="#f2f6fa" />
              <circle cx="2" cy="0" r="3.4" fill="#7ec3e8" />
              <rect x="-18" y="-2.5" width="4" height="5" rx="1" fill="#c2410c" />
              {thrust > 0 && running && <path d="M-19 -3 L-27 0 L-19 3 Z" fill="#ffb020" />}
              {thrust < 0 && running && <path d="M13 -3 L20 0 L13 3 Z" fill="#ffb020" transform="translate(2 0)" />}
            </g>
            {/* Earth below */}
            <circle cx="52" cy="196" r="62" fill="#2f7fd1" />
            <path d="M6 168 q22 -14 44 -6 q-7 13 -28 14 q-15 -1 -16 -8 Z" fill="#3fae6a" />
          </svg>
        </div>
        <div className="grid grid-cols-3 gap-2 bg-surface p-3 text-center">
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="text-[11px] font-bold text-dim">{L(lang, "المسافة للمحطة", "Distance to station")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{nf1(lang, dist)} {L(lang, "م", "m")}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="text-[11px] font-bold text-dim">{L(lang, "سرعة الاقتراب", "Closing speed")}</p>
            <p className="mt-0.5 font-display text-base font-bold" style={{ color: speedColor }}>{nf2(lang, speed)} {L(lang, "م/ث", "m/s")}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-dim"><Fuel className="h-3.5 w-3.5" /> {L(lang, "الوقود", "Fuel")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{nf(lang, Math.round(fuel))}٪</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "التحكم في الدفع", "Thrust control")}>
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="text-ink">{L(lang, "الدفع", "Thrust")}</span>
          <span style={{ color: thrust > 0 ? "var(--bad)" : thrust < 0 ? "var(--good)" : "var(--dim)" }}>
            {thrust > 0 ? L(lang, `تسريع +${nf1(lang, thrust)} م/ث²`, `Accelerating +${nf1(lang, thrust)} m/s²`)
              : thrust < 0 ? L(lang, `فرملة ${nf1(lang, thrust)} م/ث²`, `Braking ${nf1(lang, thrust)} m/s²`)
                : L(lang, "انجراف — دفع صفر", "Drifting — zero thrust")}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1.5" role="group" aria-label={L(lang, "مستوى الدفع", "Thrust level")}>
          {[-1.2, -0.6, 0, 0.6, 1.2].map((v) => (
            <button key={v} type="button" aria-pressed={thrust === v} onClick={() => setThrust(v)} disabled={result !== "none"}
              className="flex min-h-11 items-center justify-center rounded-xl px-1 text-xs font-bold disabled:opacity-50"
              style={thrust === v
                ? { background: v > 0 ? "#c2410c" : v < 0 ? "var(--good)" : "var(--dim)", color: "#fff" }
                : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              {v > 0 ? `+${nf1(lang, v)}` : v < 0 ? nf1(lang, v) : L(lang, "٠", "0")}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] font-bold text-dim">
          {L(lang, "الأزرار الحمرا بتسرّع الاقتراب، والخضرا فرامل عكسية، والصفر انجراف بلا وقود.", "Red buttons speed the approach, green ones are reverse braking, zero drifts for free.")}
        </p>
        {eta !== null && result === "none" && (
          <p className="mt-2 rounded-xl bg-goldsoft px-3 py-2 text-sm font-bold text-ink" role="status">
            {L(lang, `بالسرعة دي هتوصل المحطة بعد ~${nf(lang, Math.ceil(eta))} ثانية — لازم سرعة اللمس تكون ١ م/ث أو أقل!`, `At this speed you reach the station in ~${nf(lang, Math.ceil(eta))} s — contact speed must be 1 m/s or less!`)}
          </p>
        )}
        {result === "docked" && (
          <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
            {L(lang, `التحام ناعم! لمست المحطة بسرعة ${nf2(lang, speed)} م/ث — الطاقم وصل سالم. دي هي حرفة الالتحام الحقيقية: بطء محسوب.`, `Soft docking! You touched the station at ${nf2(lang, speed)} m/s — the crew arrived safely. That is real rendezvous craft: calculated slowness.`)}
          </p>
        )}
        {result === "crash" && (
          <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
            {L(lang, `اصطدام! لمست المحطة بسرعة ${nf2(lang, speed)} م/ث — أسرع بكتير من حد الأمان (١ م/ث). فرمل بدري المرة الجاية: اقرّب بسرعة وانت بعيد، وبطّأ وانت قريب.`, `Collision! You hit the station at ${nf2(lang, speed)} m/s — far above the safe limit (1 m/s). Brake earlier next time: close fast while far, crawl when close.`)}
          </p>
        )}
        {result === "stranded" && (
          <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
            {L(lang, "خلص الوقود والمركبة واقفة بعيد عن المحطة! وفّر وقودك: دفعة محسوبة في الأول، وفرملة محسوبة في الآخر.", "Out of fuel and stopped short of the station! Budget your fuel: one measured burn at the start, one measured brake at the end.")}
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => { if (result !== "none") reset(); setRunning((r) => !r); }} aria-pressed={running}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "#c2410c" }}>
            {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {running ? L(lang, "إيقاف مؤقت", "Pause") : result !== "none" ? L(lang, "محاولة إنقاذ جديدة", "New rescue attempt") : dist < DOCK_START_M ? L(lang, "كمّل الاقتراب", "Continue approach") : L(lang, "ابدأ الاقتراب", "Start the approach")}
          </button>
          <button type="button" onClick={reset} aria-label={L(lang, "إعادة المحاولة", "Reset the attempt")}
            className="flex min-h-11 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-ink">
            <RotateCcw className="h-5 w-5" />
          </button>
        </div>
      </section>
      {done && (
        <p className="flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          <Check className="h-4.5 w-4.5" /> {L(lang, "مهمة الإنقاذ اتحققت — التحام ناعم وآمن بالمحطة!", "Rescue mission complete — a soft, safe docking with the station!")}
        </p>
      )}
    </div>
  );
}

// ==================================================================
// The screen
// ==================================================================
export function SpaceAdventureScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"mission" | "learn" | "quiz">("mission");
  const [mission, setMission] = useState<MissionId>("gravity");
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});

  const completeMission = (id: MissionId) => {
    setProgress((prev) => {
      if (prev.done.includes(id)) return prev;
      const next = { ...prev, done: [...prev.done, id] };
      saveProgress(next);
      return next;
    });
  };

  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((acc, q, i) => acc + (quizPicks[i] === q.answer ? 1 : 0), 0);
  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((acc, q, i) => acc + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((prev) => {
        const merged = { ...prev, bestQuiz: Math.max(prev.bestQuiz, score) };
        saveProgress(merged);
        return merged;
      });
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Rocket className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مغامرة الفضاء العميق", "Deep Space Adventure")}</span>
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
            "أهلًا بيك على متن المحطة الفضائية! مهمتك أربع محطات: هتكتشف إن وزنك بيتغير من عالم لعالم وكتلتك ثابتة، وهتظبط قمر صناعي في مداره بقوانين المدار الحقيقية لحد ما توصله للمدار الثابت، وهتدير أكسجين طاقمك ٣٠ يوم بالتحليل الكهربي للماء، وفي الآخر هتقود مركبة إنقاذ وتلتحم بالمحطة بسرعة لمس أبطأ من خطوة مشي. فيزياء فضاء حقيقية — بأرقام المحطة الحقيقية.",
            "Welcome aboard the space station! Your mission has four stations: discover that your weight changes from world to world while your mass never does, tune a satellite into its orbit with the real orbital formulas until you park it in the geostationary orbit, manage your crew's oxygen for 30 days by electrolysing water, and finally fly a rescue craft and dock with the station at a contact speed slower than walking pace. Real space physics — with the real station's numbers.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Rocket className="h-4 w-4" />
            {L(lang, `خلّصت ${nf(lang, progress.done.length)} من ${nf(lang, MISSIONS.length)} مهمات`, `Finished ${progress.done.length} of ${MISSIONS.length} missions`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${nf(lang, progress.bestQuiz)}/${nf(lang, QUIZ.length)}`, `Best quiz: ${progress.bestQuiz}/${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام مغامرة الفضاء", "Deep space adventure sections")}>
        {([
          { id: "mission" as const, ar: "محطات المهمة", en: "Mission Stations", icon: Rocket },
          { id: "learn" as const, ar: "العلم وراها", en: "The Science Behind It", icon: Lightbulb },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Trophy },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "mission" && (
        <>
          {/* Mission selector */}
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={L(lang, "اختر محطة المهمة", "Choose the mission station")}>
            {MISSIONS.map((m) => {
              const isDone = progress.done.includes(m.id);
              const active = mission === m.id;
              return (
                <button key={m.id} type="button" aria-pressed={active} onClick={() => setMission(m.id)}
                  className="flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-start"
                  style={active
                    ? { background: m.color, color: "#fff" }
                    : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                  <m.icon className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{L(lang, m.titleAr, m.titleEn)}</span>
                    <span className="block text-[11px] font-bold" style={{ color: active ? "#ffffffcc" : "var(--dim)" }}>
                      {isDone ? L(lang, "المهمة اتحققت ✓", "Mission complete ✓") : L(lang, "المهمة لسه مفتوحة", "Mission open")}
                    </span>
                  </span>
                  {isDone && <Check className="h-4.5 w-4.5 shrink-0" />}
                </button>
              );
            })}
          </div>
          <p className="mb-3 flex items-start gap-1.5 rounded-2xl bg-goldsoft px-3.5 py-2.5 text-sm font-bold leading-relaxed text-ink">
            <Trophy className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
            {L(lang,
              (MISSIONS.find((m) => m.id === mission) ?? MISSIONS[0]!).goalAr,
              (MISSIONS.find((m) => m.id === mission) ?? MISSIONS[0]!).goalEn)}
          </p>

          {mission === "gravity" && (
            <GravityMission lang={lang} done={progress.done.includes("gravity")} onComplete={() => completeMission("gravity")} />
          )}
          {mission === "orbit" && (
            <OrbitMission lang={lang} done={progress.done.includes("orbit")} onComplete={() => completeMission("orbit")} />
          )}
          {mission === "oxygen" && (
            <OxygenMission lang={lang} done={progress.done.includes("oxygen")} onComplete={() => completeMission("oxygen")} />
          )}
          {mission === "rescue" && (
            <RescueMission lang={lang} done={progress.done.includes("rescue")} onComplete={() => completeMission("rescue")} />
          )}
        </>
      )}

      {tab === "learn" && (
        <section className="space-y-3" aria-label={L(lang, "العلم ورا مغامرة الفضاء", "The science behind the space adventure")}>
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
                {L(lang, c.keyAr, c.keyEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.exampleAr, c.exampleEn)}
              </p>
            </article>
          ))}
          <button type="button" onClick={() => setTab("mission")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
            <Rocket className="h-5 w-5" /> {L(lang, "ارجع لمحطات المهمة وجرّب بنفسك", "Back to the mission stations — try it yourself")}
          </button>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار مغامرة الفضاء السريع", "The quick deep space quiz")}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">{L(lang, `أجبت ${nf(lang, quizAnswered)} من ${nf(lang, QUIZ.length)}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}</span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${nf(lang, quizScore)}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${nf(lang, progress.bestQuiz)}`, `Best: ${progress.bestQuiz}`)}</span>}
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
                  ? L(lang, "علامة كاملة! انت رائد فضاء حقيقي 🏆", "Full marks! You are a true astronaut 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — جاهز للمهمة الجاية`, `Well done! ${quizScore} of ${QUIZ.length} — ready for the next mission`)
                    : L(lang, `${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — راجع «العلم وراها» وحاول تاني`, `${quizScore} of ${QUIZ.length} — review “The Science Behind It” and try again`)}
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
