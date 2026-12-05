// محاكاة القلب والنبض — Heart & Pulse Simulation.
//
// The student runs a living heart in front of them: a big heart
// that really beats at the chosen rate (lub-dub scale animation
// synced to the BPM), a live ECG trace scrolling on a monitor
// drawn with the true P-QRS-T waveform shape whose speed follows
// the heart rate, and a full vitals board (heart rate, blood
// oxygen SpO2, breathing rate, cardiac output, blood pressure).
// Six effort levels — sleep, rest, walking, jogging, running and
// maximum effort — plus a free effort slider drive everything at
// once: as effort rises the heart beats faster and harder, the
// ECG races, breathing quickens and oxygen dips slightly at the
// extreme, exactly as the real body behaves, with the physiology
// explained in plain words for the chosen level. Around the
// simulation: a tappable heart cross-section (8 parts — chambers,
// valves, aorta, pulmonary artery and the pacemaker node), an
// animated blood journey (body → vena cava → right side → lungs
// → left side → aorta → body) and a 6-question quiz. All values
// are standard school-biology / physiology reference ranges
// written for the platform; nothing is fetched, no server action
// — the same client-only pattern as the computer journey.
// (Second of the seven newly chosen features, 2026-12-05.)

import { useEffect, useRef, useState } from "react";
import {
  Activity, Check, ChevronLeft, ChevronRight, Droplets, Eye, Heart,
  Lightbulb, Moon, Play, Pause, RotateCcw, Route, Sparkles, Sun,
  Target, Trophy, Volume2, VolumeX, Wind, X, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Effort levels — real physiology ranges for a healthy young person.
// bpm = heart rate, spo2 = blood oxygen %, resp = breaths/min,
// co = cardiac output L/min (stroke volume × rate, rounded).
// ------------------------------------------------------------------
interface Effort {
  id: string;
  nameAr: string; nameEn: string;
  bpm: number; spo2: number; resp: number; co: number;
  bpAr: string; bpEn: string;
  descAr: string; descEn: string;
  color: string;
  emoji: string;
}
const EFFORTS: Effort[] = [
  {
    id: "sleep", bpm: 52, spo2: 97, resp: 12, co: 3.6, color: "#5b6abf", emoji: "🌙",
    nameAr: "نوم عميق", nameEn: "Deep Sleep",
    bpAr: "٩٥ / ٦٠", bpEn: "95 / 60",
    descAr: "وانت نايم جسمك بيصلّح نفسه ومش محتاج أكسجين كتير، فالقلب بيهدى لحوالي ٥٢ نبضة وبيوفّر طاقته. ده أبطأ إيقاع صحي للقلب.",
    descEn: "While you sleep your body repairs itself and needs little oxygen, so the heart slows to about 52 beats and saves its energy. This is the heart's slowest healthy rhythm.",
  },
  {
    id: "rest", bpm: 72, spo2: 98, resp: 14, co: 5.0, color: "#2f8f83", emoji: "🪑",
    nameAr: "راحة (قاعد)", nameEn: "Rest (Sitting)",
    bpAr: "١٢٠ / ٨٠", bpEn: "120 / 80",
    descAr: "دي الحالة الطبيعية وانت قاعد مرتاح: القلب بينبض حوالي ٧٢ مرة في الدقيقة وبيضخ ٥ لترات دم — يعني بيضخ دم جسمك كله تقريبًا كل دقيقة!",
    descEn: "This is the normal state while sitting comfortably: the heart beats about 72 times a minute and pumps 5 litres of blood — roughly your whole blood volume every minute!",
  },
  {
    id: "walk", bpm: 96, spo2: 98, resp: 18, co: 7.6, color: "#5d8a3c", emoji: "🚶",
    nameAr: "مشي", nameEn: "Walking",
    bpAr: "١٣٠ / ٨٥", bpEn: "130 / 85",
    descAr: "المشي بيحرّك عضلات رجليك، فبتطلب أكسجين أكتر. القلب بيستجيب فورًا: نبضه يعلى لـ٩٦ وضخّه يزيد، وتنفسك يسرع شوية عشان يجيب أكسجين زيادة.",
    descEn: "Walking moves your leg muscles, so they demand more oxygen. The heart answers at once: its rate rises to 96, its output grows, and your breathing quickens a little to bring in extra oxygen.",
  },
  {
    id: "jog", bpm: 128, spo2: 97, resp: 24, co: 11.2, color: "#b97e10", emoji: "🏃",
    nameAr: "جري خفيف", nameEn: "Jogging",
    bpAr: "١٥٠ / ٩٠", bpEn: "150 / 90",
    descAr: "مع الجري الخفيف عضلاتك بتشتغل بجد وبتحرق أكسجين بسرعة. القلب بيضاعف ضخّه تقريبًا (١١ لتر في الدقيقة) ونبضك يوصل ١٢٨ — وبتعرق عشان جسمك يبرّد نفسه.",
    descEn: "Jogging makes your muscles work hard and burn oxygen fast. The heart nearly doubles its output (11 litres a minute) and your pulse reaches 128 — and you sweat so your body can cool itself.",
  },
  {
    id: "run", bpm: 158, spo2: 96, resp: 32, co: 15.8, color: "#c25e2e", emoji: "💨",
    nameAr: "جري سريع", nameEn: "Fast Running",
    bpAr: "١٧٠ / ٩٥", bpEn: "170 / 95",
    descAr: "الجري السريع مجهود كبير: القلب بينبض ١٥٨ مرة وبيضخ ٣ أضعاف ضخّ الراحة، وتنفسك يوصل ٣٢ مرة في الدقيقة. الأكسجين بيقلّ سنة بسيطة (٩٦٪) لأن العضلات بتسحبه أسرع ما الرئة بتعوّضه.",
    descEn: "Fast running is heavy work: the heart beats 158 times and pumps three times its resting output, and breathing reaches 32 a minute. Oxygen dips slightly (96%) because muscles pull it faster than the lungs can top it up.",
  },
  {
    id: "max", bpm: 182, spo2: 94, resp: 40, co: 19.5, color: "#c93a3a", emoji: "🔥",
    nameAr: "مجهود أقصى", nameEn: "Maximum Effort",
    bpAr: "١٩٠ / ١٠٠", bpEn: "190 / 100",
    descAr: "ده أقصى ما يقدر عليه قلب شاب سليم (حوالي ٢٢٠ ناقص العمر). النبض ١٨٢ والضخّ يقرب من ٢٠ لتر في الدقيقة! الحالة دي تنفع لثواني أو دقايق قليلة بس — بعدها لازم تهدى وتتعافى.",
    descEn: "This is the most a healthy young heart can do (about 220 minus your age). The pulse is 182 and output nears 20 litres a minute! This state is only for seconds or a few minutes — then you must slow down and recover.",
  },
];
const effortOf = (id: string): Effort => EFFORTS.find((e) => e.id === id) ?? EFFORTS[1]!;

// Interpolate vitals for the free slider (0..100 effort).
function sliderVitals(v: number): { bpm: number; spo2: number; resp: number; co: number } {
  const bpm = Math.round(55 + (v / 100) * 130); // 55..185
  const spo2 = v < 70 ? 98 : Math.round(98 - ((v - 70) / 30) * 4); // 98 → 94 at max
  const resp = Math.round(12 + (v / 100) * 28); // 12..40
  const co = Math.round((3.8 + (v / 100) * 15.7) * 10) / 10; // 3.8..19.5
  return { bpm, spo2, resp, co };
}

// ------------------------------------------------------------------
// Heart parts — the tappable cross-section cast.
// ------------------------------------------------------------------
interface Part {
  id: string;
  nameAr: string; nameEn: string;
  nickAr: string; nickEn: string;
  funcAr: string; funcEn: string;
  factAr: string; factEn: string;
  missingAr: string; missingEn: string;
  color: string;
}
const PARTS: Part[] = [
  {
    id: "node", color: "#b97e10",
    nameAr: "العقدة الجيبية (منظّم النبض)", nameEn: "Sinoatrial Node (Pacemaker)",
    nickAr: "قائد أوركسترا القلب", nickEn: "The heart orchestra's conductor",
    funcAr: "مجموعة خلايا صغيرة في الأذين الأيمن بتولّد إشارة كهربائية كل نبضة وتبعتها لباقي القلب فينقبض بانتظام. هي اللي بتحدد سرعة نبضك — وبتسرّع أو تبطّأ حسب أوامر المخ (مجهود أو راحة).",
    funcEn: "A tiny cluster of cells in the right atrium that generates an electrical signal for every beat and sends it through the heart so it contracts in rhythm. It sets your pulse rate — speeding or slowing on the brain's orders (effort or rest).",
    factAr: "الإشارة الكهربائية دي هي اللي بيرسمها جهاز تخطيط القلب (ECG) — كل موجة في الرسم أصلها نبضة من العقدة الجيبية!",
    factEn: "That electrical signal is exactly what an ECG machine draws — every wave on the trace starts as a pulse from this node!",
    missingAr: "لو العقدة تعطّلت يختلّ إيقاع القلب (سريع جدًا أو بطيء جدًا)، وساعتها الأطباء بيركّبوا «منظّم نبض» صناعي صغير يقوم بشغلها.",
    missingEn: "If the node fails, the heart's rhythm breaks down (far too fast or too slow) — doctors then fit a small artificial pacemaker to do its job.",
  },
  {
    id: "ra", color: "#3f7fbf",
    nameAr: "الأذين الأيمن", nameEn: "Right Atrium",
    nickAr: "صالة استقبال الدم المُتعب", nickEn: "The waiting room for tired blood",
    funcAr: "بيستقبل الدم الغامق قليل الأكسجين الراجع من كل الجسم عن طريق الوريدين الأجوفين، وبعدين يضغطه لتحت للبطين الأيمن. الدم هنا لونه أحمر غامق مزرقّ لأنه سلّم أكسجينه للخلايا.",
    funcEn: "It receives the dark, oxygen-poor blood returning from the whole body through the two venae cavae, then squeezes it down into the right ventricle. The blood here is dark bluish-red because it has handed its oxygen to the cells.",
    factAr: "الدم بيكمل دورته في الجسم كله في حوالي دقيقة واحدة بس — يعني الدم اللي في قلبك دلوقتي كان في صباع رجلك من دقيقة!",
    factEn: "Blood completes its full circuit of the body in about one minute — the blood in your heart right now was in your toe a minute ago!",
    missingAr: "من غير الأذين الأيمن مفيش استقبال منظم للدم الراجع، فيتراكم الدم في الأوردة ويتعب الجسم كله.",
    missingEn: "Without the right atrium there is no orderly reception for returning blood — blood would back up in the veins and the whole body would suffer.",
  },
  {
    id: "rv", color: "#2f6fb2",
    nameAr: "البطين الأيمن", nameEn: "Right Ventricle",
    nickAr: "مضخة الرئتين", nickEn: "The lungs' pump",
    funcAr: "بيضخ الدم قليل الأكسجين للرئتين عن طريق الشريان الرئوي — ودي الحالة الوحيدة اللي شريان فيها بيحمل دم قليل الأكسجين! جداره أرقّ من الأيسر لأن الرئتين قريبتين ومش محتاجين ضغط عالي.",
    funcEn: "It pumps the oxygen-poor blood to the lungs through the pulmonary artery — the one case of an artery carrying oxygen-poor blood! Its wall is thinner than the left's because the lungs are close and need no high pressure.",
    factAr: "الشريان الرئوي هو الشريان الوحيد في جسمك اللي شايل دم «مُتعب» قليل الأكسجين — كل الشرايين التانية شايلة دم غني بالأكسجين.",
    factEn: "The pulmonary artery is the only artery in your body carrying “tired”, oxygen-poor blood — every other artery carries oxygen-rich blood.",
    missingAr: "من غير البطين الأيمن الدم مش هيوصل للرئتين أصلًا، فمش هيتحمّل بأكسجين جديد ويموت الجسم اختناقًا.",
    missingEn: "Without the right ventricle blood would never reach the lungs at all, so it could never load fresh oxygen and the body would suffocate.",
  },
  {
    id: "la", color: "#e06a6a",
    nameAr: "الأذين الأيسر", nameEn: "Left Atrium",
    nickAr: "صالة استقبال الدم المنعش", nickEn: "The waiting room for fresh blood",
    funcAr: "بيستقبل الدم الأحمر الفاتح الغني بالأكسجين الراجع من الرئتين عن طريق الأوردة الرئوية الأربعة — ودي أوردة شايلة دم غني بالأكسجين، عكس باقي الأوردة — وبعدين ينزّله للبطين الأيسر.",
    funcEn: "It receives the bright-red, oxygen-rich blood returning from the lungs through the four pulmonary veins — veins carrying oxygen-rich blood, unlike all other veins — then passes it down to the left ventricle.",
    factAr: "الأوردة الرئوية هي الأوردة الوحيدة في الجسم اللي شايلة دم مؤكسج — استثناء مشهور في امتحانات العلوم!",
    factEn: "The pulmonary veins are the only veins in the body carrying oxygenated blood — a famous exam exception!",
    missingAr: "من غير الأذين الأيسر الدم المؤكسج هيتراكم في الرئتين بدل ما يكمل طريقه لباقي الجسم.",
    missingEn: "Without the left atrium, oxygenated blood would pool in the lungs instead of continuing to the rest of the body.",
  },
  {
    id: "lv", color: "#c93a3a",
    nameAr: "البطين الأيسر", nameEn: "Left Ventricle",
    nickAr: "أقوى عضلة في القلب", nickEn: "The heart's strongest muscle",
    funcAr: "أقوى غرفة في القلب: جداره أسمك ٣ مرات من الأيمن لأنه بيضخ الدم لكل الجسم — من مخك لصباع رجلك الصغير — بضغط عالي عن طريق الشريان الأورطي. كل نبضة بتدفع حوالي ٧٠ مل دم.",
    funcEn: "The heart's strongest chamber: its wall is three times thicker than the right's because it pumps blood to the whole body — from your brain to your little toe — at high pressure through the aorta. Each beat pushes out about 70 ml of blood.",
    factAr: "قلبك بينبض حوالي ١٠٠ ألف مرة في اليوم وبيضخ حوالي ٧٥٠٠ لتر دم — كمية تملأ خزان ماء كبير!",
    factEn: "Your heart beats about 100,000 times a day and pumps roughly 7,500 litres of blood — enough to fill a large water tank!",
    missingAr: "البطين الأيسر هو محرك الدورة الدموية الكبرى — من غيره الدم المؤكسج مش هيوصل لأي خلية في الجسم.",
    missingEn: "The left ventricle is the engine of the whole systemic circuit — without it, oxygenated blood would reach no cell in the body.",
  },
  {
    id: "aorta", color: "#d4553a",
    nameAr: "الشريان الأورطي (الأبهر)", nameEn: "Aorta",
    nickAr: "الطريق السريع الرئيسي للدم", nickEn: "The blood's main motorway",
    funcAr: "أكبر شريان في الجسم (قُطره حوالي ٢٫٥ سم): بيستلم الدم المؤكسج من البطين الأيسر وبيتفرع منه كل شرايين الجسم — للمخ والذراعين والبطن والرجلين — زي طريق سريع بتتفرع منه كل الطرق.",
    funcEn: "The body's largest artery (about 2.5 cm across): it receives oxygenated blood from the left ventricle and every artery of the body branches off it — to the brain, arms, abdomen and legs — like a motorway from which all roads branch.",
    factAr: "الأورطي شكله زي عصاية المشي المنحنية (قوس الأورطي) ومن القوس ده بتطلع الشرايين اللي بتغذي المخ والذراعين.",
    factEn: "The aorta is shaped like a curved walking stick (the aortic arch), and the arteries feeding the brain and arms branch off that arch.",
    missingAr: "من غير الأورطي مفيش طريق رئيسي يوزّع الدم على الجسم — هو أول وأهم خطوة بعد القلب نفسه.",
    missingEn: "Without the aorta there is no main road distributing blood to the body — it is the first and most important step after the heart itself.",
  },
  {
    id: "pa", color: "#7a5fb5",
    nameAr: "الشريان الرئوي", nameEn: "Pulmonary Artery",
    nickAr: "طريق الدم للتنفس", nickEn: "The blood's road to breath",
    funcAr: "بياخد الدم قليل الأكسجين من البطين الأيمن وبيتفرع لفرعين — واحد لكل رئة — وهناك الدم بيسلّم ثاني أكسيد الكربون وبيتحمّل بأكسجين جديد ويرجع أحمر فاتح.",
    funcEn: "It takes oxygen-poor blood from the right ventricle and splits into two branches — one to each lung — where the blood hands over its carbon dioxide, loads fresh oxygen and turns bright red again.",
    factAr: "في الرئتين الدم بيعدي في شعيرات دقيقة حوالين حوالي ٤٨٠ مليون حويصلة هوائية — سطح التبادل كله قدّ ملعب تنس!",
    factEn: "In the lungs, blood passes in fine capillaries around some 480 million air sacs (alveoli) — the whole exchange surface is the size of a tennis court!",
    missingAr: "من غير الشريان الرئوي مفيش دم هيوصل للرئتين للتنقية والتحميل بالأكسجين — الدورة الصغرى كلها تقف.",
    missingEn: "Without the pulmonary artery no blood would reach the lungs to be cleaned and loaded with oxygen — the whole lesser circuit stops.",
  },
  {
    id: "valves", color: "#2f8f83",
    nameAr: "صمامات القلب", nameEn: "Heart Valves",
    nickAr: "بوابات في اتجاه واحد", nickEn: "One-way gates",
    funcAr: "أربع بوابات بتفتح في اتجاه واحد بس وتمنع الدم يرجع لورا: الصمام ثلاثي الشرفات (بين الأذين والبطين الأيمن)، والميترالي (الأيسر)، وصماما الأورطي والرئوي عند مخارج القلب. صوت «لب-دب» اللي بتسمعه هو صوت قفلها!",
    funcEn: "Four gates that open one way only and stop blood flowing backwards: the tricuspid valve (right side), the mitral valve (left side), and the aortic and pulmonary valves at the heart's exits. The “lub-dub” you hear is the sound of them closing!",
    factAr: "صوت القلب الحقيقي مش النبض نفسه — هو صوت الصمامات وهي بتقفل: «لب» قفل صمامات الأذينين، و«دب» قفل صمامات الشرايين.",
    factEn: "The heart's sound is not the beat itself — it is the valves snapping shut: “lub” is the atrium valves closing, “dub” the artery valves.",
    missingAr: "لو صمام باظ وبقى يسرّب، الدم يرجع لورا والقلب يتعب عشان يعوّض — وده من أشهر أمراض القلب اللي بيعالجها الأطباء.",
    missingEn: "If a valve fails and leaks, blood flows backwards and the heart strains to compensate — one of the most common heart conditions doctors treat.",
  },
];
const partOf = (id: string): Part => PARTS.find((p) => p.id === id) ?? PARTS[0]!;

// ------------------------------------------------------------------
// Blood journey — one red blood cell's full circuit.
// ------------------------------------------------------------------
interface JourneyStep { partId: string; titleAr: string; titleEn: string; textAr: string; textEn: string; oxygen: number }
const JOURNEY: JourneyStep[] = [
  { partId: "ra", oxygen: 45, titleAr: "١ — الرجوع من الجسم", titleEn: "1 — Back from the body", textAr: "خلية دم حمراء سلّمت أكسجينها لعضلة في رجلك، وراجعة دلوقتي غامقة ومحمّلة بثاني أكسيد الكربون في الوريد الأجوف — داخلة على الأذين الأيمن.", textEn: "A red blood cell has handed its oxygen to a muscle in your leg and now returns, dark and loaded with carbon dioxide, through the vena cava — entering the right atrium." },
  { partId: "rv", oxygen: 45, titleAr: "٢ — ضخّة للرئتين", titleEn: "2 — Pumped to the lungs", textAr: "الأذين الأيمن يضغطها للبطين الأيمن، والبطين ينقبض فيدفعها في الشريان الرئوي في طريقها للرئتين. الصمام ثلاثي الشرفات قفل وراها عشان ما ترجعش.", textEn: "The right atrium squeezes it into the right ventricle, which contracts and pushes it into the pulmonary artery toward the lungs. The tricuspid valve has shut behind it so it cannot slip back." },
  { partId: "pa", oxygen: 98, titleAr: "٣ — الشحن في الرئتين", titleEn: "3 — Reloading in the lungs", textAr: "في حويصلات الرئة الخلية بتسلّم ثاني أكسيد الكربون (هيطلع مع الزفير) وبتتحمّل أكسجين جديد لحد ٩٨٪ — ولونها يرجع أحمر فاتح!", textEn: "In the lung's air sacs the cell hands over its carbon dioxide (it will leave with the breath out) and loads fresh oxygen up to 98% — its colour turns bright red again!" },
  { partId: "la", oxygen: 98, titleAr: "٤ — وصول الأذين الأيسر", titleEn: "4 — Arriving at the left atrium", textAr: "الدم المنعش راجع من الرئة في الأوردة الرئوية وداخل الأذين الأيسر — جاهز للرحلة الكبيرة لباقي الجسم.", textEn: "The refreshed blood returns from the lung through the pulmonary veins and enters the left atrium — ready for the great journey to the rest of the body." },
  { partId: "lv", oxygen: 98, titleAr: "٥ — أقوى ضخّة", titleEn: "5 — The strongest pump", textAr: "البطين الأيسر — أسمك جدار في القلب — بينقبض بقوة ويدفع الخلية في الشريان الأورطي بضغط عالي يكفي يوصلها لآخر صباع في رجلك.", textEn: "The left ventricle — the heart's thickest wall — contracts powerfully and drives the cell into the aorta at a pressure high enough to reach the tip of your toe." },
  { partId: "aorta", oxygen: 75, titleAr: "٦ — التوزيع على الجسم", titleEn: "6 — Delivered to the body", textAr: "من الأورطي الخلية بتتفرع لشريان أصغر فشعيرة دقيقة عند خلية عضلية جعانة أكسجين — تسلّم حمولتها وتبدأ الدورة من أول وجديد. كل ده في حوالي دقيقة!", textEn: "From the aorta the cell branches into a smaller artery, then a fine capillary beside an oxygen-hungry muscle cell — it delivers its load and the circuit begins again. All of it in about a minute!" },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  { qAr: "ما معدل نبض القلب الطبيعي وقت الراحة تقريبًا؟", qEn: "What is a normal resting heart rate, roughly?", optionsAr: ["٣٠ نبضة في الدقيقة", "٧٢ نبضة في الدقيقة", "١٥٠ نبضة في الدقيقة", "٢٥٠ نبضة في الدقيقة"], optionsEn: ["30 beats per minute", "72 beats per minute", "150 beats per minute", "250 beats per minute"], answer: 1, whyAr: "نبض الراحة الطبيعي للشاب حوالي ٦٠–٨٠ نبضة في الدقيقة، و٧٢ هو الرقم المشهور.", whyEn: "A young person's normal resting rate is about 60–80 beats per minute; 72 is the famous figure." },
  { qAr: "ليه نبضك بيعلى وانت بتجري؟", qEn: "Why does your pulse rise while you run?", optionsAr: ["لأن القلب بيخاف", "لأن العضلات محتاجة أكسجين أكتر فالقلب بيضخ أسرع", "لأن الدم بيقلّ", "لأن الرئة بتقف"], optionsEn: ["Because the heart gets scared", "Because the muscles need more oxygen, so the heart pumps faster", "Because there is less blood", "Because the lungs stop"], answer: 1, whyAr: "العضلات العاملة تحرق أكسجين أكثر، فالمخ يأمر القلب يسرّع ويقوّي ضخّه لتوصيل أكسجين وغذاء أكثر.", whyEn: "Working muscles burn more oxygen, so the brain orders the heart to beat faster and stronger to deliver more oxygen and fuel." },
  { qAr: "أي غرفة في القلب جدارها الأسمك والأقوى؟", qEn: "Which heart chamber has the thickest, strongest wall?", optionsAr: ["الأذين الأيمن", "الأذين الأيسر", "البطين الأيمن", "البطين الأيسر"], optionsEn: ["Right atrium", "Left atrium", "Right ventricle", "Left ventricle"], answer: 3, whyAr: "البطين الأيسر يضخ الدم لكل الجسم بضغط عالٍ، فجداره أسمك حوالي ٣ مرات من البطين الأيمن.", whyEn: "The left ventricle pumps blood to the whole body at high pressure, so its wall is about three times thicker than the right ventricle's." },
  { qAr: "ماذا يرسم جهاز تخطيط القلب (ECG)؟", qEn: "What does an ECG machine draw?", optionsAr: ["صوت القلب", "الإشارات الكهربائية التي تنظّم نبض القلب", "ضغط الدم", "حرارة الجسم"], optionsEn: ["The heart's sound", "The electrical signals that organise the heartbeat", "Blood pressure", "Body temperature"], answer: 1, whyAr: "التخطيط يرسم النشاط الكهربائي للقلب — موجات P وQRS وT — وكل موجة تحكي خطوة في النبضة.", whyEn: "The trace draws the heart's electrical activity — the P, QRS and T waves — and each wave tells one step of the beat." },
  { qAr: "أين يحمّل الدم أكسجينًا جديدًا؟", qEn: "Where does blood load fresh oxygen?", optionsAr: ["في الكبد", "في الرئتين", "في العضلات", "في المعدة"], optionsEn: ["In the liver", "In the lungs", "In the muscles", "In the stomach"], answer: 1, whyAr: "في حويصلات الرئتين يسلّم الدم ثاني أكسيد الكربون ويتحمّل بالأكسجين، فتشبّع الأكسجين (SpO2) الطبيعي ٩٥–١٠٠٪.", whyEn: "In the lungs' air sacs blood hands over carbon dioxide and loads oxygen; normal oxygen saturation (SpO2) is 95–100%." },
  { qAr: "ما وظيفة صمامات القلب؟", qEn: "What do the heart valves do?", optionsAr: ["توليد الكهرباء", "منع الدم من الرجوع للخلف", "تصنيع الدم", "تبريد القلب"], optionsEn: ["Generating electricity", "Stopping blood from flowing backwards", "Making blood", "Cooling the heart"], answer: 1, whyAr: "الصمامات بوابات في اتجاه واحد: تفتح لتعدية الدم وتقفل فورًا فتمنع رجوعه — وصوت «لب-دب» هو صوت قفلها.", whyEn: "The valves are one-way gates: they open to let blood through and snap shut to stop it returning — the “lub-dub” sound is them closing." },
];

// ------------------------------------------------------------------
// Device-local progress
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-heartpulse-v1";
interface Progress { visited: string[]; bestQuiz: number; journeyDone: boolean; triedEfforts: string[] }
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { visited: [], bestQuiz: 0, journeyDone: false, triedEfforts: [] };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      visited: Array.isArray(p.visited) ? p.visited.filter((x): x is string => typeof x === "string") : [],
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      journeyDone: p.journeyDone === true,
      triedEfforts: Array.isArray(p.triedEfforts) ? p.triedEfforts.filter((x): x is string => typeof x === "string") : [],
    };
  } catch { return { visited: [], bestQuiz: 0, journeyDone: false, triedEfforts: [] }; }
}
function saveProgress(p: Progress) { try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ } }

// ECG waveform: one beat, phase 0..1 → amplitude.
function ecgAmp(phase: number): number {
  const g = (c: number, w: number, h: number) => {
    let d = Math.abs(phase - c);
    if (d > 0.5) d = 1 - d;
    return h * Math.exp(-(d * d) / (2 * w * w));
  };
  return g(0.14, 0.035, 0.16) + g(0.27, 0.012, -0.12) + g(0.30, 0.010, 1.0) + g(0.335, 0.012, -0.22) + g(0.52, 0.05, 0.26);
}

// ------------------------------------------------------------------
// Live ECG canvas — scrolling trace whose speed follows the BPM.
// ------------------------------------------------------------------
function EcgCanvas({ bpm, beating, theme }: { bpm: number; beating: boolean; theme: "light" | "dark" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let phase = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      phase += dt * (bpmRef.current / 60); // beats per second
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      // grid
      ctx.strokeStyle = theme === "dark" ? "rgba(47,191,163,0.14)" : "rgba(14,107,92,0.14)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 18) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 18) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      // trace: 3 beats visible across the width
      ctx.strokeStyle = theme === "dark" ? "#2fbfa3" : "#0e6b5c";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const beatsVisible = 3;
      for (let x = 0; x <= w; x += 2) {
        const p = ((x / w) * beatsVisible + phase) % 1;
        const y = h * 0.62 - ecgAmp(p) * h * 0.48;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [theme]);
  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: theme === "dark" ? "#0a1f1a" : "#eaf6f1", border: "1.5px solid var(--border)" }}>
      <canvas ref={ref} width={680} height={170} className="block h-[110px] w-full sm:h-[130px]" aria-label={L("ar", "رسم تخطيط قلب حي", "Live ECG trace")} role="img" />
      <span className="absolute end-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: beating ? "var(--bad)" : "var(--dim)" }}>
        <span className="h-1.5 w-1.5 rounded-full bg-white" /> ECG
      </span>
      <span className="absolute start-2 top-2 text-[11px] font-bold" style={{ color: "var(--accent)" }}>{bpm} BPM</span>
    </div>
  );
}

// ------------------------------------------------------------------
// Beating heart drawing (SVG) — scales on every beat.
// ------------------------------------------------------------------
function BeatingHeart({ bpm, beating, spo2 }: { bpm: number; beating: boolean; spo2: number }) {
  const scale = beating ? 1.13 : 1;
  // Blood colour shifts with oxygen: bright red when high, duskier when low.
  const fill = spo2 >= 97 ? "#e23b3b" : spo2 >= 95 ? "#d13a35" : "#b83a3e";
  return (
    <div className="relative mx-auto flex w-full max-w-[240px] flex-col items-center">
      <svg viewBox="0 0 200 190" className="w-full" role="img" aria-label="Beating heart">
        {/* aorta arch */}
        <path d="M 78 52 C 78 22, 122 22, 122 52 L 122 62 L 78 62 Z" fill="#c93a3a" stroke="#96262b" strokeWidth={3} />
        <rect x={128} y={30} width={16} height={30} rx={7} fill="#c93a3a" stroke="#96262b" strokeWidth={3} transform="rotate(24 136 45)" />
        {/* pulmonary trunk */}
        <path d="M 118 58 C 132 44, 148 46, 154 58 L 138 70 Z" fill="#7a5fb5" stroke="#5a4390" strokeWidth={3} />
        {/* vena cava */}
        <rect x={52} y={18} width={17} height={40} rx={6} fill="#3f7fbf" stroke="#2c5a8c" strokeWidth={3} />
        {/* heart body — the beating group */}
        <g style={{ transform: `scale(${scale})`, transformOrigin: "100px 105px", transition: "transform 130ms ease-out" }}>
          <path d="M 100 172 C 60 140, 28 112, 28 78 C 28 52, 46 40, 66 40 C 82 40, 94 50, 100 62 C 106 50, 118 40, 134 40 C 154 40, 172 52, 172 78 C 172 112, 140 140, 100 172 Z"
            fill={fill} stroke="#96262b" strokeWidth={3.5} />
          {/* chamber shading: right side darker (low oxygen) */}
          <path d="M 100 62 C 94 50, 82 40, 66 40 C 46 40, 28 52, 28 78 C 28 112, 60 140, 100 172 Z" fill="#3f7fbf" opacity={0.28} />
          {/* highlight */}
          <ellipse cx={62} cy={74} rx={14} ry={20} fill="#fff" opacity={0.22} transform="rotate(-18 62 74)" />
          {/* centre line (septum) */}
          <path d="M 100 66 C 98 100, 98 132, 100 166" fill="none" stroke="#96262b" strokeWidth={2} strokeDasharray="5 5" opacity={0.6} />
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
        <p className="font-display text-4xl font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]">{bpm}</p>
        <p className="text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">BPM</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Cross-section diagram for the parts tab — simplified chambers.
// ------------------------------------------------------------------
function HeartDiagram({ selected, onTap, lang, theme }: { selected: string | null; onTap: (id: string) => void; lang: Lang; theme: "light" | "dark" }) {
  const labelFill = theme === "dark" ? "#d7e6dc" : "#33503f";
  const hit = { fill: "transparent", stroke: "none" } as const;
  const gProps = (id: string) => ({
    onClick: () => onTap(id),
    role: "button" as const,
    tabIndex: 0,
    "aria-label": L(lang, partOf(id).nameAr, partOf(id).nameEn),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(id); } },
    style: { cursor: "pointer" },
  });
  const halo = (id: string, x: number, y: number, r: number) => selected === id
    ? <circle cx={x} cy={y} r={r} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" pointerEvents="none" /> : null;
  return (
    <svg viewBox="0 0 360 300" className="mx-auto w-full max-w-md" role="img"
      aria-label={L(lang, "رسم مقطعي للقلب: الأذينان والبطينان والأورطي والشريان الرئوي والصمامات والعقدة الجيبية", "A cross-section of the heart: the atria, ventricles, aorta, pulmonary artery, valves and pacemaker node")}>
      {/* vessels */}
      <g {...gProps("aorta")}>
        {halo("aorta", 180, 34, 30)}
        <path d="M 148 62 C 148 18, 212 18, 212 62 L 212 78 L 148 78 Z" fill="#e0684e" stroke="#b03e24" strokeWidth={2.4} />
        <rect x={140} y={52} width={80} height={34} {...hit} />
        <text x={180} y={40} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={labelFill} pointerEvents="none">{L(lang, "الأورطي", "Aorta")}</text>
      </g>
      <g {...gProps("pa")}>
        {halo("pa", 262, 66, 26)}
        <path d="M 216 84 C 238 62, 268 58, 284 74 L 262 94 C 246 84, 228 88, 216 96 Z" fill="#9a83cc" stroke="#5f4396" strokeWidth={2.4} />
        <rect x={214} y={52} width={76} height={48} {...hit} />
        <text x={272} y={50} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={labelFill} pointerEvents="none">{L(lang, "الشريان الرئوي", "Pulmonary A.")}</text>
      </g>
      {/* vena cava stub */}
      <rect x={86} y={26} width={22} height={52} rx={7} fill="#6d9fd8" stroke="#3c639c" strokeWidth={2.4} />
      {/* heart outline */}
      <path d="M 180 282 C 118 240, 66 196, 66 132 C 66 92, 96 74, 128 74 C 152 74, 170 86, 180 102 C 190 86, 208 74, 232 74 C 264 74, 294 92, 294 132 C 294 196, 242 240, 180 282 Z"
        fill={theme === "dark" ? "#3d2226" : "#fbe9e7"} stroke="#96262b" strokeWidth={2.6} />
      {/* right side (viewer-left in anatomical view is patient's right) */}
      <g {...gProps("ra")}>
        {halo("ra", 122, 128, 34)}
        <ellipse cx={122} cy={128} rx={40} ry={34} fill="#6d9fd8" opacity={0.75} />
        <rect x={78} y={90} width={88} height={76} {...hit} />
        <text x={122} y={132} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#12395e" pointerEvents="none">{L(lang, "أذين أيمن", "Right Atrium")}</text>
      </g>
      <g {...gProps("la")}>
        {halo("la", 238, 128, 34)}
        <ellipse cx={238} cy={128} rx={40} ry={34} fill="#e88a8a" opacity={0.8} />
        <rect x={194} y={90} width={88} height={76} {...hit} />
        <text x={238} y={132} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#6e1420" pointerEvents="none">{L(lang, "أذين أيسر", "Left Atrium")}</text>
      </g>
      <g {...gProps("rv")}>
        {halo("rv", 126, 214, 38)}
        <path d="M 88 168 C 84 214, 118 252, 168 272 C 150 232, 148 200, 152 168 Z" fill="#3f7fbf" opacity={0.85} />
        <rect x={82} y={164} width={76} height={112} {...hit} />
        <text x={122} y={218} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#eaf3ff" pointerEvents="none">{L(lang, "بطين أيمن", "Right Vent.")}</text>
      </g>
      <g {...gProps("lv")}>
        {halo("lv", 228, 212, 42)}
        <path d="M 208 168 C 212 204, 214 236, 196 274 C 244 252, 276 216, 272 168 Z" fill="#e23b3b" opacity={0.9} />
        <rect x={192} y={164} width={86} height={112} {...hit} />
        <text x={234} y={218} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff" pointerEvents="none">{L(lang, "بطين أيسر", "Left Vent.")}</text>
      </g>
      {/* valves: two small gates between atria and ventricles */}
      <g {...gProps("valves")}>
        {halo("valves", 180, 164, 30)}
        <path d="M 96 164 L 152 164 M 208 164 L 264 164" stroke="#2f8f83" strokeWidth={6} strokeLinecap="round" />
        <circle cx={180} cy={164} r={7} fill="#2f8f83" />
        <rect x={90} y={148} width={180} height={32} {...hit} />
        <text x={180} y={186} textAnchor="middle" fontSize={10} fontWeight={700} fill={labelFill} pointerEvents="none">{L(lang, "الصمامات", "Valves")}</text>
      </g>
      {/* pacemaker node */}
      <g {...gProps("node")}>
        {halo("node", 92, 96, 16)}
        <circle cx={92} cy={96} r={9} fill="#e9c46a" stroke="#b8860b" strokeWidth={2.2} />
        <path d="M 92 88 V 84 M 92 108 V 104 M 84 96 H 80 M 104 96 H 100" stroke="#b8860b" strokeWidth={2} />
        <circle cx={92} cy={96} r={14} {...hit} />
        <text x={62} y={86} textAnchor="middle" fontSize={10} fontWeight={700} fill={labelFill} pointerEvents="none">{L(lang, "منظّم النبض", "Pacemaker")}</text>
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function HeartPulseScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"sim" | "parts" | "journey" | "quiz">("sim");
  const [progress, setProgress] = useState<Progress>(loadProgress);

  // ---- simulation state ----
  const [effortId, setEffortId] = useState<string>("rest");
  const [custom, setCustom] = useState<number | null>(null); // slider 0..100 when used
  const [soundOn, setSoundOn] = useState(false);
  const [beating, setBeating] = useState(false);
  const [beatCount, setBeatCount] = useState(0);
  const [simSeconds, setSimSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const audioRef = useRef<AudioContext | null>(null);

  const preset = effortOf(effortId);
  const vitals = custom !== null ? sliderVitals(custom) : { bpm: preset.bpm, spo2: preset.spo2, resp: preset.resp, co: preset.co };
  const bpm = vitals.bpm;

  // Beat loop — one visual beat (and optional beep) per cardiac cycle.
  useEffect(() => {
    if (!running) { setBeating(false); return; }
    let alive = true;
    let t2 = 0;
    const tick = () => {
      if (!alive) return;
      setBeating(true);
      setBeatCount((c) => c + 1);
      if (soundOn) {
        try {
          if (!audioRef.current) audioRef.current = new AudioContext();
          const ac = audioRef.current;
          const o = ac.createOscillator();
          const gnode = ac.createGain();
          o.frequency.value = 55;
          o.type = "sine";
          gnode.gain.setValueAtTime(0.22, ac.currentTime);
          gnode.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
          o.connect(gnode); gnode.connect(ac.destination);
          o.start(); o.stop(ac.currentTime + 0.15);
        } catch { /* audio unavailable */ }
      }
      t2 = window.setTimeout(() => { if (alive) setBeating(false); }, 150);
    };
    tick();
    const id = window.setInterval(tick, Math.round(60000 / bpm));
    return () => { alive = false; window.clearInterval(id); window.clearTimeout(t2); };
  }, [bpm, running, soundOn]);

  // Session timer while the simulation runs.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSimSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const pickEffort = (id: string) => {
    setEffortId(id);
    setCustom(null);
    setProgress((p) => {
      if (p.triedEfforts.includes(id)) return p;
      const next = { ...p, triedEfforts: [...p.triedEfforts, id] };
      saveProgress(next);
      return next;
    });
  };

  // ---- parts state ----
  const [selected, setSelected] = useState<string | null>(null);
  const sel = selected ? partOf(selected) : null;
  const markVisited = (id: string) => {
    setProgress((p) => {
      if (p.visited.includes(id)) return p;
      const next = { ...p, visited: [...p.visited, id] };
      saveProgress(next);
      return next;
    });
  };
  const pickPart = (id: string) => { setSelected(id); markVisited(id); };

  // ---- journey state ----
  const [jStep, setJStep] = useState(0);
  const [jPlaying, setJPlaying] = useState(false);
  const jCurrent = JOURNEY[jStep] ?? JOURNEY[0]!;
  useEffect(() => {
    if (!jPlaying) return;
    const id = window.setInterval(() => {
      setJStep((s) => {
        if (s + 1 >= JOURNEY.length) {
          setJPlaying(false);
          setProgress((p) => { const next = { ...p, journeyDone: true }; saveProgress(next); return next; });
          return s;
        }
        return s + 1;
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [jPlaying]);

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

  const spo2Color = vitals.spo2 >= 97 ? "var(--good)" : vitals.spo2 >= 95 ? "var(--gold)" : "var(--bad)";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Heart className="h-5 w-5 shrink-0" style={{ color: "#c93a3a" }} />
          <span className="truncate">{L(lang, "محاكاة القلب والنبض", "Heart & Pulse Simulation")}</span>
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
            "قلبك مش بيقف لحظة — بينبض حوالي ١٠٠ ألف مرة في اليوم! في المحاكاة دي هتشغّل قلبًا حيًا قدامك: اختر مجهودك (نوم، راحة، مشي، جري…) وشاهد القلب وهو بينبض أسرع أو أبطأ، ورسم تخطيط القلب (ECG) وهو بيجري بسرعة نبضك الحقيقية، والأكسجين والتنفس والضخّ وهم بيتغيروا مع المجهود — زي ما بيحصل جواك بالضبط.",
            "Your heart never stops for a moment — it beats about 100,000 times a day! In this simulation you run a living heart in front of you: pick your effort (sleep, rest, walking, running…) and watch the heart beat faster or slower, the ECG trace racing at your real pulse speed, and oxygen, breathing and output changing with effort — exactly as happens inside you.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Sparkles className="h-4 w-4" />
            {L(lang, `جرّبت ${progress.triedEfforts.length} من ${EFFORTS.length} مجهودات`, `Tried ${progress.triedEfforts.length} of ${EFFORTS.length} efforts`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Heart className="h-4 w-4" />
            {L(lang, `اكتشفت ${progress.visited.length} من ${PARTS.length} أجزاء`, `Discovered ${progress.visited.length} of ${PARTS.length} parts`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${progress.bestQuiz}/${QUIZ.length}`, `Best quiz: ${progress.bestQuiz}/${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-2" role="tablist" aria-label={L(lang, "أقسام المحاكاة", "Simulation sections")}>
        {([
          { id: "sim" as const, ar: "المحاكاة الحية", en: "Live Sim", icon: Activity },
          { id: "parts" as const, ar: "أجزاء القلب", en: "Heart Parts", icon: Eye },
          { id: "journey" as const, ar: "رحلة الدم", en: "Blood Journey", icon: Route },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "#c93a3a", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "sim" && (
        <>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "القلب النابض وتخطيط القلب", "The beating heart and ECG")}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <BeatingHeart bpm={bpm} beating={beating} spo2={vitals.spo2} />
                <p className="mt-1 text-center text-xs font-bold text-dim" role="status">
                  {L(lang, `نبضات الجلسة: ${beatCount} · الوقت: ${Math.floor(simSeconds / 60)}:${String(simSeconds % 60).padStart(2, "0")}`, `Session beats: ${beatCount} · Time: ${Math.floor(simSeconds / 60)}:${String(simSeconds % 60).padStart(2, "0")}`)}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <EcgCanvas bpm={bpm} beating={beating} theme={theme} />
              <p className="mt-1.5 text-center text-xs leading-relaxed text-dim">
                {L(lang, "كل قمة حادة (R) في الرسم هي نبضة قلب كاملة — عدّ القمم في ١٠ ثواني واضرب في ٦ يطلع نبضك في الدقيقة!", "Every sharp peak (R) on the trace is one full heartbeat — count the peaks in 10 seconds and multiply by 6 to get the rate per minute!")}
              </p>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setRunning((v) => !v)} aria-pressed={running}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
                {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                {running ? L(lang, "إيقاف النبض مؤقتًا", "Pause the beat") : L(lang, "تشغيل النبض", "Resume the beat")}
              </button>
              <button type="button" onClick={() => setSoundOn((v) => !v)} aria-pressed={soundOn}
                aria-label={L(lang, "صوت النبض", "Heartbeat sound")}
                className="flex h-11 w-11 items-center justify-center rounded-2xl"
                style={soundOn ? { background: "#c93a3a", color: "#fff" } : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
              </button>
              <button type="button" onClick={() => { setBeatCount(0); setSimSeconds(0); }}
                aria-label={L(lang, "تصفير العدادات", "Reset the counters")}
                className="flex h-11 w-11 items-center justify-center rounded-2xl"
                style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                <RotateCcw className="h-5 w-5" />
              </button>
            </div>
          </section>

          {/* Vitals board */}
          <section className="mt-3 grid grid-cols-2 gap-2.5" aria-label={L(lang, "لوحة العلامات الحيوية", "Vitals board")}>
            {[
              { icon: Heart, label: L(lang, "نبض القلب", "Heart rate"), value: `${bpm}`, unit: L(lang, "نبضة/دقيقة", "bpm"), color: "#c93a3a" },
              { icon: Droplets, label: L(lang, "أكسجين الدم SpO₂", "Blood oxygen SpO₂"), value: `${vitals.spo2}%`, unit: vitals.spo2 >= 95 ? L(lang, "طبيعي", "Normal") : L(lang, "منخفض", "Low"), color: spo2Color },
              { icon: Wind, label: L(lang, "معدل التنفس", "Breathing rate"), value: `${vitals.resp}`, unit: L(lang, "نَفَس/دقيقة", "breaths/min"), color: "#3f7fbf" },
              { icon: Zap, label: L(lang, "ضخّ القلب", "Cardiac output"), value: `${vitals.co}`, unit: L(lang, "لتر/دقيقة", "L/min"), color: "#b97e10" },
            ].map((v) => (
              <div key={v.label} className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                <p className="flex items-center gap-1.5 text-xs font-bold text-dim"><v.icon className="h-4 w-4" style={{ color: v.color }} />{v.label}</p>
                <p className="mt-1 font-display text-3xl font-black" style={{ color: v.color }}>{v.value} <span className="text-sm font-bold text-dim">{v.unit}</span></p>
              </div>
            ))}
            <div className="col-span-2 flex items-center justify-between rounded-3xl border border-line bg-surface px-4 py-3 shadow-sm">
              <span className="flex items-center gap-1.5 text-sm font-bold text-dim"><Activity className="h-4.5 w-4.5 text-accent" />{L(lang, "ضغط الدم التقديري", "Estimated blood pressure")}</span>
              <span className="font-display text-lg font-bold text-ink">{custom !== null ? L(lang, "حسب المجهود", "By effort") : L(lang, preset.bpAr, preset.bpEn)} mmHg</span>
            </div>
            {/* Oxygen bar */}
            <div className="col-span-2 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-ink">{L(lang, "تشبّع الأكسجين في الدم", "Blood oxygen saturation")}</span>
                <span style={{ color: spo2Color }}>{vitals.spo2}%</span>
              </div>
              <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={vitals.spo2} aria-valuemin={0} aria-valuemax={100} aria-label={L(lang, "تشبع الأكسجين", "Oxygen saturation")}>
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${vitals.spo2}%`, background: spo2Color }} />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-dim">{L(lang, "الطبيعي من ٩٥٪ لـ١٠٠٪ — أقل من ٩٠٪ خطر ويحتاج طبيب فورًا.", "Normal is 95% to 100% — below 90% is dangerous and needs a doctor at once.")}</p>
            </div>
          </section>

          {/* Effort picker */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "اختر مجهودك", "Choose your effort")}>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Target className="h-5 w-5 text-accent" /> {L(lang, "غيّر المجهود وشاهد جسمك بيستجيب", "Change the effort and watch your body respond")}
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {EFFORTS.map((e) => {
                const active = custom === null && effortId === e.id;
                return (
                  <button key={e.id} type="button" onClick={() => pickEffort(e.id)} aria-pressed={active}
                    className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-center"
                    style={active ? { background: e.color, color: "#fff" } : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                    <span className="text-xl leading-none" aria-hidden>{e.emoji}</span>
                    <span className="text-xs font-bold leading-tight">{L(lang, e.nameAr, e.nameEn)}</span>
                    <span className="text-[11px] font-bold opacity-80">{e.bpm} BPM</span>
                    {progress.triedEfforts.includes(e.id) && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-4">
              <label htmlFor="heart-effort-slider" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "أو حرّك منزلق المجهود بنفسك", "Or drag the effort slider yourself")}</span>
                <span className="text-accent">{custom !== null ? `${custom}%` : L(lang, "جاهز", "Preset")}</span>
              </label>
              <input id="heart-effort-slider" type="range" min={0} max={100} step={1}
                value={custom ?? Math.round(((preset.bpm - 55) / 130) * 100)}
                onChange={(e) => setCustom(Number(e.target.value))}
                className="mt-2 w-full accent-[#c93a3a]" aria-label={L(lang, "منزلق المجهود", "Effort slider")} />
              <div className="flex justify-between text-[11px] font-bold text-dim">
                <span>{L(lang, "نوم", "Sleep")}</span><span>{L(lang, "راحة", "Rest")}</span><span>{L(lang, "مشي", "Walk")}</span><span>{L(lang, "جري", "Run")}</span><span>{L(lang, "أقصى", "Max")}</span>
              </div>
              {custom !== null && (
                <button type="button" onClick={() => setCustom(null)} className="mt-2 text-sm font-bold text-accent underline">
                  {L(lang, "ارجع للمستويات الجاهزة", "Back to the preset levels")}
                </button>
              )}
            </div>
            <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-ink" role="status">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              {custom !== null
                ? L(lang, `بمجهود ${custom}٪ قلبك بينبض ${bpm} مرة في الدقيقة وبيضخ ${vitals.co} لتر دم، وأكسجينك ${vitals.spo2}٪ وتنفسك ${vitals.resp} في الدقيقة — جسمك بيظبط كل ده لوحده في ثواني من غير ما تحس!`, `At ${custom}% effort your heart beats ${bpm} times a minute, pumps ${vitals.co} litres of blood, your oxygen is ${vitals.spo2}% and you breathe ${vitals.resp} times a minute — your body tunes all of this by itself in seconds without you noticing!`)
                : L(lang, preset.descAr, preset.descEn)}
            </p>
          </section>

          {/* How the ECG works */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "قراءة تخطيط القلب", "Reading the ECG")}>
            <h3 className="font-display text-base font-bold text-ink">{L(lang, "إزاي تقرأ تخطيط القلب؟", "How do you read an ECG?")}</h3>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
              <li className="flex gap-2"><span className="font-black text-accent">P</span>{L(lang, "موجة صغيرة: انقباض الأذينين واستقبال الدم.", "A small wave: the atria contract as blood is received.")}</li>
              <li className="flex gap-2"><span className="font-black" style={{ color: "#c93a3a" }}>QRS</span>{L(lang, "القمة الحادة الكبيرة: انقباض البطينين وضخّ الدم — دي النبضة اللي بتحسها.", "The big sharp spike: the ventricles contract and pump — this is the beat you feel.")}</li>
              <li className="flex gap-2"><span className="font-black text-accent">T</span>{L(lang, "موجة هادية بعدها: البطينان بيستريحوا وبيستعدوا للنبضة الجاية.", "A calm wave after it: the ventricles relax and get ready for the next beat.")}</li>
            </ul>
          </section>
        </>
      )}

      {tab === "parts" && (
        <>
          <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "رسم القلب المقطعي", "The heart cross-section")}>
            <HeartDiagram selected={selected} onTap={pickPart} lang={lang} theme={theme} />
            <p className="mt-1 text-center text-xs leading-relaxed text-dim">
              {L(lang, "اضغط على أي جزء في الرسم — أو على اسمه تحت — عشان تفتح بطاقته. الجانب الأزرق دم قليل الأكسجين، والأحمر دم غني بالأكسجين.", "Tap any part in the drawing — or its name below — to open its card. The blue side is oxygen-poor blood; the red side is oxygen-rich.")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "أجزاء القلب", "Heart parts")}>
              {PARTS.map((p) => {
                const active = selected === p.id;
                return (
                  <button key={p.id} type="button" onClick={() => pickPart(p.id)} aria-pressed={active}
                    className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
                    style={active ? { background: "#c93a3a", color: "#fff" } : { background: "var(--surface-2)", color: "var(--ink)" }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                    {L(lang, p.nameAr, p.nameEn)}
                    {progress.visited.includes(p.id) && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </section>
          {sel ? (
            <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: sel.color, color: "#fff" }}>
                  <Heart className="h-5 w-5" />
                </span>
                {L(lang, sel.nameAr, sel.nameEn)}
              </h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold" style={{ color: sel.color }}>
                <Zap className="h-4 w-4" /> {L(lang, sel.nickAr, sel.nickEn)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, sel.funcAr, sel.funcEn)}</p>
              <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, sel.factAr, sel.factEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-badsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />
                <span><strong>{L(lang, "ماذا لو غاب؟ ", "What if it were missing? ")}</strong>{L(lang, sel.missingAr, sel.missingEn)}</span>
              </p>
            </article>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-dim">
              {L(lang, "لسه ما اخترتش جزء — اضغط على أي جزء في القلب فوق عشان تتعرف عليه!", "No part picked yet — tap any part of the heart above to meet it!")}
            </p>
          )}
        </>
      )}

      {tab === "journey" && (
        <>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
            <p className="rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
              {L(lang, jCurrent.titleAr, jCurrent.titleEn)}
              <span className="mt-0.5 block text-sm font-normal text-dim">
                {L(lang, `المحطة ${jStep + 1} من ${JOURNEY.length} · أكسجين الدم: ${jCurrent.oxygen}٪`, `Stop ${jStep + 1} of ${JOURNEY.length} · Blood oxygen: ${jCurrent.oxygen}%`)}
              </span>
            </p>
            {/* Journey progress: dots coloured by oxygen */}
            <div className="mt-4 flex items-center justify-between px-1" aria-hidden>
              {JOURNEY.map((s, i) => (
                <span key={i} className="flex flex-col items-center gap-1">
                  <span className="block rounded-full transition-all duration-500"
                    style={{ width: i === jStep ? 22 : 13, height: i === jStep ? 22 : 13, background: s.oxygen >= 90 ? "#e23b3b" : "#3f7fbf", border: i === jStep ? "3px solid var(--gold)" : "2px solid var(--border)" }} />
                  <span className="text-[10px] font-bold text-dim">{i + 1}</span>
                </span>
              ))}
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={jCurrent.oxygen} aria-valuemin={0} aria-valuemax={100} aria-label={L(lang, "أكسجين الدم في الرحلة", "Blood oxygen on the journey")}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${jCurrent.oxygen}%`, background: jCurrent.oxygen >= 90 ? "#e23b3b" : "#3f7fbf" }} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink">{L(lang, jCurrent.textAr, jCurrent.textEn)}</p>
            <p className="mt-2 text-sm font-bold" style={{ color: partOf(jCurrent.partId).color }}>
              {L(lang, `أنت الآن عند: ${partOf(jCurrent.partId).nameAr}`, `You are now at: ${partOf(jCurrent.partId).nameEn}`)}
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => { setJPlaying(false); setJStep((s) => Math.max(0, s - 1)); }} disabled={jStep <= 0}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold disabled:opacity-40"
                style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                <BackIcon className="h-4.5 w-4.5" /> {L(lang, "السابقة", "Previous")}
              </button>
              <button type="button" onClick={() => { if (jStep >= JOURNEY.length - 1) setJStep(0); setJPlaying((v) => !v); }} aria-pressed={jPlaying}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
                {jPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                {jPlaying ? L(lang, "إيقاف", "Pause") : L(lang, "شغّل الرحلة", "Play journey")}
              </button>
              <button type="button" onClick={() => { setJPlaying(false); setJStep((s) => Math.min(JOURNEY.length - 1, s + 1)); }} disabled={jStep >= JOURNEY.length - 1}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "var(--accent)" }}>
                {L(lang, "الجاية", "Next")} <span className="inline-block -scale-x-100"><BackIcon className="h-4.5 w-4.5" /></span>
              </button>
            </div>
            {jStep === JOURNEY.length - 1 && (
              <p className="mt-3 rounded-xl bg-goldsoft px-3 py-2 text-center text-sm font-bold text-ink" role="status">
                {L(lang, "كملت الدورة الدموية الكاملة — الصغرى والكبرى مع بعض! 🎉", "You completed the full blood circuit — lesser and greater together! 🎉")}
              </p>
            )}
          </section>
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الدورتان الدمويتان", "The two circuits")}>
            <h3 className="font-display text-base font-bold text-ink">{L(lang, "دورتان في رحلة واحدة", "Two circuits in one journey")}</h3>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
              <li className="flex gap-2"><Droplets className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#3f7fbf" }} />{L(lang, "الدورة الصغرى: قلب → رئتين → قلب. شغلها تنقية الدم وتحميله بالأكسجين.", "The lesser (pulmonary) circuit: heart → lungs → heart. Its job is cleaning the blood and loading it with oxygen.")}</li>
              <li className="flex gap-2"><Droplets className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#c93a3a" }} />{L(lang, "الدورة الكبرى: قلب → كل الجسم → قلب. شغلها توصيل الأكسجين والغذاء لكل خلية وجمع الفضلات.", "The greater (systemic) circuit: heart → the whole body → heart. Its job is delivering oxygen and food to every cell and collecting waste.")}</li>
            </ul>
          </section>
        </>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار القلب السريع", "The quick heart quiz")}>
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
                  ? L(lang, "علامة كاملة! قلبك فخور بيك 🏆", "Full marks! Your heart is proud of you 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — نبضك ثابت ومعلوماتك قوية`, `Well done! ${quizScore} of ${QUIZ.length} — steady pulse, strong knowledge`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع للمحاكاة والأجزاء وحاول تاني`, `${quizScore} of ${QUIZ.length} — revisit the simulation and parts and try again`)}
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
