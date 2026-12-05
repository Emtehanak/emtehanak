// تجربة الطفو والغوص — the buoyancy & diving experiment.
//
// A hands-on physics lab built on one honest rule: a thing floats,
// hovers or sinks by comparing ITS density with the LIQUID's
// density — nothing else. Station 1 is a glass tank the student
// fills with one of four real liquids (olive oil 0.91, fresh water
// 1.00, sea water 1.03, Dead Sea water 1.24 g/cm³) and drops one of
// nine real objects into (cork 0.24, wood 0.60, apple 0.85, an
// orange in its peel 0.90, ice 0.917, an egg 1.03, a peeled orange
// 1.05, stone 2.60, iron 7.80 g/cm³ — school-curriculum values).
// The object settles exactly where physics puts it: floating with
// the submerged share = its density ÷ the liquid's, hovering
// mid-water when the densities match (the egg in sea water), or on
// the tank floor. The readout shows the two real forces — the
// object's weight against Archimedes' push on the same volume —
// and the submerged percentage. A prediction mode (float / hover /
// sink, chosen BEFORE the drop) scores the student's instinct, and
// a discovery counter tracks the object×liquid pairs tried (36).
// The surprises are real physics, not tricks: ice SINKS in olive
// oil, the egg hovers in sea water, the peeled orange sinks where
// the unpeeled one floated. Station 2 is a submarine whose ballast
// tanks the student fills or empties: its average density slides
// from 0.82 to 1.20 g/cm³, so it rises, hovers or sinks in the sea
// scene, with a live depth meter and a «make her hover» challenge.
// Six learn cards (Archimedes, density decides, the steel ship,
// the Dead Sea, swim bladders & ballast tanks, the liquid matters)
// and a 6-question quiz close the screen. All densities are real
// curriculum reference values; nothing is fetched, no server
// action, no points — discoveries, the best prediction streak and
// the submarine badge persist device-locally, like the other labs.
// (Fourth of the seven newly chosen features, 2026-12-05; the
// remaining three land one by one in later edits.)

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Anchor, ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight,
  Droplets, Fish, FlaskConical, Gauge, Lightbulb, Moon,
  MoveVertical, RotateCcw, Scale, Ship, Sun, Trophy, Waves, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// Western digits → Arabic-Indic digits for Arabic labels.
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtRho = (lang: Lang, n: number) => {
  const s = n.toFixed(2);
  return lang === "ar" ? arDigits(s) : s;
};

// ------------------------------------------------------------------
// Liquids & objects — real school-curriculum densities (g/cm³).
// ------------------------------------------------------------------
interface Liquid {
  id: string;
  nameAr: string; nameEn: string;
  rho: number;
  color: string; deep: string;
  noteAr: string; noteEn: string;
}

const LIQUIDS: Liquid[] = [
  {
    id: "oil", nameAr: "زيت الزيتون", nameEn: "Olive oil", rho: 0.91,
    color: "#e3b341", deep: "#c99327",
    noteAr: "الزيت أخف من الماء — كثافته ٠٫٩١ بس، فحاجات بتعوم في الماء ممكن تغوص فيه!",
    noteEn: "Oil is lighter than water — its density is only 0.91, so things that float in water can sink in it!",
  },
  {
    id: "fresh", nameAr: "ماء عذب", nameEn: "Fresh water", rho: 1.0,
    color: "#2f7fc4", deep: "#256aa6",
    noteAr: "ماء الحنفية والبحيرات والأنهار — كثافته ١٫٠٠ بالظبط، وهو المرجع اللي بنقارن بيه كل حاجة.",
    noteEn: "Tap, lake and river water — its density is exactly 1.00, the reference everything is compared with.",
  },
  {
    id: "sea", nameAr: "ماء البحر", nameEn: "Sea water", rho: 1.03,
    color: "#1f6fb2", deep: "#185a94",
    noteAr: "الملح الذائب بيزوّد كثافة ماء البحر لـ١٫٠٣ — عشان كده العوم في البحر أسهل من العوم في حمّام السباحة.",
    noteEn: "Dissolved salt raises sea water's density to 1.03 — that is why floating in the sea is easier than in a pool.",
  },
  {
    id: "deadsea", nameAr: "ماء البحر الميت", nameEn: "Dead Sea water", rho: 1.24,
    color: "#57a8d8", deep: "#3f8fc4",
    noteAr: "أملاح البحر الميت بترفع الكثافة لـ١٫٢٤ — أي إنسان يقدر يطفو على ضهره ويقرأ جريدة من غير ما يغوص!",
    noteEn: "The Dead Sea's salts push its density to 1.24 — anyone can float on their back reading a newspaper without sinking!",
  },
];

type ObjShape = "cork" | "wood" | "orange" | "ice" | "apple" | "egg" | "peeled" | "stone" | "iron";

interface FloatObject {
  id: string;
  shape: ObjShape;
  nameAr: string; nameEn: string;
  rho: number;   // g/cm³
  vol: number;   // cm³
  w: number; h: number; // drawn size in the tank scene (px)
  noteAr: string; noteEn: string;
}

const OBJECTS: FloatObject[] = [
  {
    id: "cork", shape: "cork", nameAr: "سدادة فلين", nameEn: "Cork stopper",
    rho: 0.24, vol: 100, w: 52, h: 34,
    noteAr: "الفلين مليان جيوب هواء صغيرة، فكثافته ربع كثافة الماء تقريبًا — بيعوم وربعُه بس تحت الماء.",
    noteEn: "Cork is full of tiny air pockets, so its density is about a quarter of water's — it floats with only a quarter of it underwater.",
  },
  {
    id: "wood", shape: "wood", nameAr: "مكعب خشب", nameEn: "Wooden block",
    rho: 0.6, vol: 120, w: 64, h: 40,
    noteAr: "كثافة الخشب ٠٫٦٠ — بيعوم في الماء و٦٠٪ منه تحت السطح و٤٠٪ فوقه.",
    noteEn: "Wood's density is 0.60 — it floats in water with 60% of it below the surface and 40% above.",
  },
  {
    id: "apple", shape: "apple", nameAr: "تفاحة", nameEn: "Apple",
    rho: 0.85, vol: 180, w: 50, h: 48,
    noteAr: "ربع التفاحة تقريبًا هواء محبوس بين خلاياها، فكثافتها ٠٫٨٥ وبتعوم بصعوبة — أغلبها تحت الماء.",
    noteEn: "About a quarter of an apple is air trapped between its cells, so its density is 0.85 and it floats low — most of it underwater.",
  },
  {
    id: "orange", shape: "orange", nameAr: "برتقالة بقشرها", nameEn: "Orange in its peel",
    rho: 0.9, vol: 200, w: 52, h: 52,
    noteAr: "قشرة البرتقالة إسفنجية ومليانة هواء — هي «طوق النجاة» بتاعها، وبيخلي كثافتها ٠٫٩٠ فبتعوم.",
    noteEn: "The orange's peel is spongy and full of air — it is the fruit's own life ring, bringing its density to 0.90 so it floats.",
  },
  {
    id: "ice", shape: "ice", nameAr: "مكعب ثلج", nameEn: "Ice cube",
    rho: 0.917, vol: 100, w: 48, h: 48,
    noteAr: "الماء لما بيتجمد بيتمدّد، فالثلج أخف من الماء السائل (٠٫٩١٧) وبيعوم — وجبل الثلج بيخفي نحو ٩٠٪ منه تحت الماء!",
    noteEn: "Water expands as it freezes, so ice is lighter than liquid water (0.917) and floats — an iceberg hides about 90% of itself underwater!",
  },
  {
    id: "egg", shape: "egg", nameAr: "بيضة", nameEn: "Egg",
    rho: 1.03, vol: 55, w: 40, h: 52,
    noteAr: "كثافة البيضة ١٫٠٣: بتغوص في الماء العذب بالراحة، لكنها بتساوي كثافة ماء البحر بالظبط فبتحوم في وسطه!",
    noteEn: "An egg's density is 1.03: it sinks easily in fresh water, but it exactly matches sea water — so it hovers in mid-water!",
  },
  {
    id: "peeled", shape: "peeled", nameAr: "برتقالة مقشّرة", nameEn: "Peeled orange",
    rho: 1.05, vol: 170, w: 52, h: 52,
    noteAr: "شيلنا «طوق النجاة»! من غير القشرة الهوائية كثافة البرتقالة بقت ١٫٠٥ — أتقل من الماء، فبتغوص.",
    noteEn: "We removed the life ring! Without its airy peel the orange's density is 1.05 — heavier than water, so it sinks.",
  },
  {
    id: "stone", shape: "stone", nameAr: "حجر", nameEn: "Stone",
    rho: 2.6, vol: 100, w: 58, h: 38,
    noteAr: "الحجر كثافته ٢٫٦ ضعف كثافة الماء — دفع الماء عليه مهما كبُر مش هيعادل وزنه، فبيغوص للقاع.",
    noteEn: "Stone's density is 2.6 times water's — the water's push, however big, can never match its weight, so it sinks to the bottom.",
  },
  {
    id: "iron", shape: "iron", nameAr: "كرة حديد", nameEn: "Iron ball",
    rho: 7.8, vol: 65, w: 46, h: 46,
    noteAr: "الحديد كثافته ٧٫٨! الكرة الصلبة بتغوص فورًا — ومع ذلك السفن الحديدية العملاقة بتعوم… السر في بطاقات التعلّم تحت.",
    noteEn: "Iron's density is 7.8! The solid ball sinks at once — yet giant steel ships float… the secret is in the learn cards below.",
  },
];

type Verdict = "float" | "hover" | "sink";

function verdictOf(objRho: number, liqRho: number): Verdict {
  const diff = objRho - liqRho;
  if (Math.abs(diff) < 0.005) return "hover";
  return diff < 0 ? "float" : "sink";
}

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface LearnCard {
  icon: typeof Waves;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
}

const LEARN: LearnCard[] = [
  {
    icon: Anchor,
    titleAr: "قاعدة أرخميدس", titleEn: "Archimedes' principle",
    bodyAr: "من أكتر من ٢٢٠٠ سنة، لاحظ العالم أرخميدس إن أي جسم محطوط في سائل بيتدفع لفوق بقوة بتساوي وزن السائل اللي أزاحه (اللي أخد مكانه). لو الدفع ده قدّ الوزن أو أكبر، الجسم يعوم؛ ولو الوزن أكبر، يغوص. ولاحظ كمان إن مستوى الماء في البانيو بيعلى لما بينزل فيه — دي الإزاحة بعينها!",
    bodyEn: "More than 2,200 years ago, Archimedes saw that any object placed in a liquid is pushed upward by a force equal to the weight of the liquid it displaced (took the place of). If that push matches or beats the weight, the object floats; if the weight is bigger, it sinks. He also noticed the bath water rising as he got in — that is displacement itself!",
  },
  {
    icon: Scale,
    titleAr: "الكثافة هي الحكم", titleEn: "Density is the judge",
    bodyAr: "الكثافة = الكتلة ÷ الحجم، وبتتقاس بالجرام لكل سنتيمتر مكعب. المقارنة بسيطة: كثافتك أقل من كثافة السائل؟ تعوم، والجزء الغاطس منك نسبته = كثافتك ÷ كثافة السائل بالظبط. قدّها؟ تحوم في النص. أكبر منها؟ تغوص. الحجم والشكل لوحدهم مش بيقرروا حاجة — كرة حديد صغيرة بتغوص وسفينة حديد عملاقة بتعوم.",
    bodyEn: "Density = mass ÷ volume, measured in grams per cubic centimetre. The comparison is simple: your density below the liquid's? You float, and the submerged share is exactly your density ÷ the liquid's. Equal to it? You hover in the middle. Above it? You sink. Size and shape alone decide nothing — a small iron ball sinks while a giant steel ship floats.",
  },
  {
    icon: Ship,
    titleAr: "سر السفينة الحديدية", titleEn: "The steel ship's secret",
    bodyAr: "السفينة مش كتلة حديد مصمتة — هي هيكل مجوّف مليان هواء وغرف وممرات. الكثافة اللي بتتحسب هي الكثافة المتوسطة: كتلة السفينة كلها (حديد + هواء + حمولة) ÷ حجمها الكلي الغاطس. ودي بتطلع أقل من كثافة الماء، فالسفينة بتعوم وبتزيح ماء وزنه قد وزنها بالظبط. لو الهيكل اتخرم ودخلت الماء وطردت الهواء، الكثافة المتوسطة بتزيد… وبتغوص.",
    bodyEn: "A ship is not a solid block of steel — it is a hollow hull full of air, rooms and corridors. The density that counts is the AVERAGE density: the whole ship's mass (steel + air + cargo) ÷ its total submerged volume. That comes out below water's density, so the ship floats, displacing water whose weight exactly equals its own. If the hull is holed and water rushes in and pushes the air out, the average density rises… and down she goes.",
  },
  {
    icon: Sun,
    titleAr: "ليه البحر الميت بيطفّيك؟", titleEn: "Why the Dead Sea floats you",
    bodyAr: "البحر الميت أملح بحر على الأرض تقريبًا: الشمس القوية بتبخّر ماءه والملح بيتراكم، فكثافة ماءه ١٫٢٤ جم/سم³ بينما كثافة جسم الإنسان نحو ١٫٠١ بس. الفرق كبير لدرجة إن دفع الماء بيزيد عن وزن أي سبّاح، فبيطفو على ضهره من غير أي مجهود — ومش بيعرف يغوص أصلًا إلا بصعوبة!",
    bodyEn: "The Dead Sea is about the saltiest sea on Earth: the strong sun evaporates its water and the salt piles up, so its water's density is 1.24 g/cm³ while a human body's is only about 1.01. The gap is so big that the water's push beats any swimmer's weight, so you float on your back with no effort at all — and you can barely dive even if you try!",
  },
  {
    icon: Fish,
    titleAr: "مثانة السمكة وخزانات الغواصة", titleEn: "Swim bladders & ballast tanks",
    bodyAr: "السمكة عندها كيس هواء داخلي اسمه مثانة العوم: تنفخه فكثافتها المتوسطة تقل فتطلع لفوق، وتفضّيه فتغوص — من غير ما تزق بزعانفها. الغواصة بتعمل نفس الفكرة بخزانات صابورة: تملها ماء فتتقل وتغوص، وتطرد الماء بهواء مضغوط فتخف وتطلع. ولما الكثافتين يتساووا بالظبط، الغواصة بتحوم في عمقها ثابتة — وده تحدي المحطة التانية!",
    bodyEn: "A fish has an inner air sac called a swim bladder: it inflates it and its average density drops so it rises, empties it and it sinks — without beating its fins. A submarine does the same trick with ballast tanks: flood them and she grows heavier and dives; blow the water out with compressed air and she lightens and rises. And when the two densities match exactly, the submarine hovers at its depth — the challenge of station 2!",
  },
  {
    icon: Droplets,
    titleAr: "السائل نفسه بيفرق", titleEn: "The liquid itself matters",
    bodyAr: "الطفو مش صفة في الجسم لوحده — هو مقارنة بين كثافتين. مكعب الثلج بيعوم في الماء (٠٫٩١٧ < ١٫٠٠) لكنه بيغوص في زيت الزيتون (٠٫٩١٧ > ٠٫٩١)! والبيضة بتغوص في الماء العذب وبتعوم في الماء المالح. عشان كده السؤال الصح مش «هل الجسم ده بيعوم؟» بل «بيعوم في أنهي سائل؟».",
    bodyEn: "Floating is not a property of the object alone — it is a comparison of two densities. An ice cube floats in water (0.917 < 1.00) but sinks in olive oil (0.917 > 0.91)! And an egg sinks in fresh water yet floats in salty water. So the right question is never «does this object float?» but «in which liquid does it float?».",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "جسم كثافته ٠٫٦٠ جم/سم³ اتحط في ماء عذب (١٫٠٠). هيعمل إيه؟",
    qEn: "An object with density 0.60 g/cm³ is placed in fresh water (1.00). What happens?",
    optsAr: ["يغوص للقاع", "يعوم و٦٠٪ منه تحت الماء", "يعوم وكله فوق الماء", "يحوم في نص الماء"],
    optsEn: ["It sinks to the bottom", "It floats with 60% of it underwater", "It floats completely above the water", "It hovers in mid-water"],
    answer: 1,
    whyAr: "كثافته أقل من الماء فيعوم، والجزء الغاطس نسبته = ٠٫٦٠ ÷ ١٫٠٠ = ٦٠٪ بالظبط.",
    whyEn: "Its density is below water's so it floats, and the submerged share is exactly 0.60 ÷ 1.00 = 60%.",
  },
  {
    qAr: "مكعب ثلج (٠٫٩١٧) اتحط في زيت زيتون (٠٫٩١). النتيجة؟",
    qEn: "An ice cube (0.917) is placed in olive oil (0.91). The result?",
    optsAr: ["يعوم زي ما بيعوم في الماء", "يحوم في نص الزيت", "يغوص في الزيت", "يطفو كله فوق الزيت"],
    optsEn: ["It floats just like in water", "It hovers in mid-oil", "It sinks in the oil", "It sits fully on top of the oil"],
    answer: 2,
    whyAr: "الطفو مقارنة بين كثافتين: ٠٫٩١٧ أكبر من ٠٫٩١ ولو بفرق صغير، فالثلج أتقل من الزيت وبيغوص فيه.",
    whyEn: "Floating is a comparison of two densities: 0.917 is greater than 0.91, even by a little, so the ice is heavier than the oil and sinks in it.",
  },
  {
    qAr: "إزاي سفينة حديد عملاقة بتعوم رغم إن الحديد كثافته ٧٫٨؟",
    qEn: "How does a giant steel ship float when steel's density is 7.8?",
    optsAr: ["لأن محركها قوي", "لأن كثافتها المتوسطة (هيكل مجوّف مليان هواء) أقل من الماء", "لأن الماء المالح بيحملها", "لأن شكلها مسطّح"],
    optsEn: ["Because its engine is powerful", "Because its average density (a hollow hull full of air) is below water's", "Because salty water carries it", "Because its shape is flat"],
    answer: 1,
    whyAr: "السفينة هيكل مجوّف مليان هواء، فكثافتها المتوسطة — كتلتها كلها على حجمها الكلي — أقل من كثافة الماء، فبتعوم وبتزيح ماء بوزنها بالظبط.",
    whyEn: "The ship is a hollow hull full of air, so its average density — its whole mass over its whole volume — is below water's, and it floats, displacing exactly its own weight in water.",
  },
  {
    qAr: "بيضة غاصت في كوباية ماء عذب. إزاي تخليها تعوم من غير ما تلمسها؟",
    qEn: "An egg sank in a glass of fresh water. How can you make it float without touching it?",
    optsAr: ["تسخّن الماء", "تذوّب ملح كتير في الماء", "تحط الكوباية في التلاجة", "تزوّد ماء عذب"],
    optsEn: ["Heat the water", "Dissolve plenty of salt in the water", "Put the glass in the fridge", "Add more fresh water"],
    answer: 1,
    whyAr: "الملح بيزوّد كثافة الماء. لما كثافة الماء تعدي كثافة البيضة (١٫٠٣)، دفع الماء بيكبر عن وزنها فبتطلع وتعوم — تجربة المطبخ الشهيرة!",
    whyEn: "Salt raises the water's density. Once the water's density passes the egg's (1.03), the water's push beats its weight and it rises and floats — the famous kitchen experiment!",
  },
  {
    qAr: "الغواصة بتغوص تحت الماء لما…",
    qEn: "A submarine dives underwater when it…",
    optsAr: ["تطفي محركها", "تملى خزانات الصابورة بالماء فتزيد كثافتها المتوسطة", "تفتح شبابيكها", "تمشي بسرعة كبيرة"],
    optsEn: ["Switches its engine off", "Fills its ballast tanks with water, raising its average density", "Opens its windows", "Moves very fast"],
    answer: 1,
    whyAr: "ماء الصابورة بيزوّد كتلة الغواصة من غير ما يغيّر حجمها، فكثافتها المتوسطة بتعدي كثافة الماء وبتغوص. وللطلوع بتطرد الماء بهواء مضغوط.",
    whyEn: "Ballast water adds to the submarine's mass without changing its volume, so its average density passes the water's and it dives. To rise, it blows the water out with compressed air.",
  },
  {
    qAr: "ليه السباحة والطفو على ضهرك في البحر الميت أسهل من أي بحر تاني؟",
    qEn: "Why is floating on your back in the Dead Sea easier than in any other sea?",
    optsAr: ["لأن ماءه أدفى", "لأن ماءه أعمق", "لأن كثافة ماءه (١٫٢٤) أكبر بكتير من كثافة جسمك", "لأن مفيهوش موج"],
    optsEn: ["Because its water is warmer", "Because its water is deeper", "Because its water's density (1.24) is far above your body's", "Because it has no waves"],
    answer: 2,
    whyAr: "دفع الماء بيتناسب مع كثافته: عند ١٫٢٤ الدفع بيزيد بكتير عن وزن الجسم (كثافته نحو ١٫٠١)، فبيطفو السباح على ضهره من غير مجهود.",
    whyEn: "The water's push grows with its density: at 1.24 the push far exceeds the body's weight (body density ≈ 1.01), so the swimmer floats on their back with no effort.",
  },
];

// ------------------------------------------------------------------
// Persistence — discoveries, best prediction streak, submarine badge
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak-buoyancy-v1";

interface SavedState { found: string[]; predBest: number; subMastered: boolean }

function loadSaved(): SavedState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { found: [], predBest: 0, subMastered: false };
    const p = JSON.parse(raw) as Partial<SavedState>;
    return {
      found: Array.isArray(p.found) ? p.found.filter((x): x is string => typeof x === "string") : [],
      predBest: typeof p.predBest === "number" && p.predBest > 0 ? Math.floor(p.predBest) : 0,
      subMastered: p.subMastered === true,
    };
  } catch {
    return { found: [], predBest: 0, subMastered: false };
  }
}

function saveSaved(s: SavedState) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Drawn objects (centred on 0,0 in their own w×h box)
// ------------------------------------------------------------------
function ObjectArt({ obj }: { obj: FloatObject }) {
  const { w, h } = obj;
  switch (obj.shape) {
    case "cork":
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={9} fill="#d9a45b" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h * 0.34} rx={9} fill="#c08c3e" />
          {[-0.28, 0.02, 0.3].map((f, i) => (
            <line key={i} x1={w * f} y1={-h / 2 + 5} x2={w * f} y2={h / 2 - 5} stroke="#a8742c" strokeWidth="2" opacity="0.6" />
          ))}
        </g>
      );
    case "wood":
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill="#b07a3f" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill="none" stroke="#8a5a28" strokeWidth="2.5" />
          {[-0.22, 0.08, 0.34].map((f, i) => (
            <path key={i} d={`M ${-w / 2 + 5} ${h * f} q ${w / 4} ${i % 2 ? 3 : -3} ${w / 2} 0 t ${w / 2 - 10} 0`}
              fill="none" stroke="#8a5a28" strokeWidth="1.8" opacity="0.65" />
          ))}
          <circle cx={w * 0.22} cy={-h * 0.1} r={3.4} fill="none" stroke="#8a5a28" strokeWidth="1.8" opacity="0.8" />
        </g>
      );
    case "orange":
      return (
        <g>
          <circle cx={0} cy={1} r={w / 2 - 1} fill="#f08c1e" />
          <circle cx={-w * 0.16} cy={-h * 0.14} r={w * 0.2} fill="#f7a845" opacity="0.8" />
          <path d="M 0 -24 q 2 -6 8 -7 q 1 6 -3 9 q -4 2 -5 -2 Z" fill="#3e7d4e" />
          <rect x={-1.6} y={-h / 2 - 1} width={3.2} height={7} rx={1.6} fill="#7c4f24" />
        </g>
      );
    case "peeled":
      return (
        <g>
          <circle cx={0} cy={1} r={w / 2 - 1} fill="#f5a83d" />
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <line key={i} x1={Math.cos(a) * 5} y1={1 + Math.sin(a) * 5}
              x2={Math.cos(a) * (w / 2 - 4)} y2={1 + Math.sin(a) * (h / 2 - 4)}
              stroke="#e08a1e" strokeWidth="2" opacity="0.75" />;
          })}
          <circle cx={0} cy={1} r={4.6} fill="#fbd38a" />
        </g>
      );
    case "ice":
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={8} fill="#cfeafb" opacity="0.92" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={8} fill="none" stroke="#9cc8e8" strokeWidth="2" />
          <path d={`M ${-w * 0.28} ${h * 0.18} l ${w * 0.2} ${-h * 0.34} l ${w * 0.16} ${h * 0.2}`} fill="none" stroke="#ffffff" strokeWidth="2.4" opacity="0.9" />
          <circle cx={w * 0.18} cy={h * 0.16} r={2.6} fill="#ffffff" opacity="0.85" />
          <circle cx={-w * 0.05} cy={-h * 0.22} r={1.8} fill="#ffffff" opacity="0.8" />
        </g>
      );
    case "apple":
      return (
        <g>
          <path d={`M 0 ${-h * 0.3} C ${-w * 0.52} ${-h * 0.34}, ${-w * 0.5} ${h * 0.28}, ${-w * 0.2} ${h * 0.44}
            C ${-w * 0.08} ${h * 0.5}, ${w * 0.08} ${h * 0.5}, ${w * 0.2} ${h * 0.44}
            C ${w * 0.5} ${h * 0.28}, ${w * 0.52} ${-h * 0.34}, 0 ${-h * 0.3} Z`} fill="#d63c30" />
          <ellipse cx={-w * 0.16} cy={-h * 0.05} rx={w * 0.13} ry={h * 0.2} fill="#ef7a6d" opacity="0.75" />
          <path d={`M 0 ${-h * 0.3} q 1 ${-h * 0.16} 5 ${-h * 0.22}`} fill="none" stroke="#7c4f24" strokeWidth="3" strokeLinecap="round" />
          <path d={`M 4 ${-h * 0.46} q 10 -4 13 3 q -8 5 -13 -3 Z`} fill="#3e7d4e" />
        </g>
      );
    case "egg":
      return (
        <g>
          <path d={`M 0 ${-h / 2} C ${w * 0.34} ${-h / 2}, ${w / 2} ${-h * 0.08}, ${w / 2} ${h * 0.14}
            C ${w / 2} ${h * 0.4}, ${w * 0.3} ${h / 2}, 0 ${h / 2}
            C ${-w * 0.3} ${h / 2}, ${-w / 2} ${h * 0.4}, ${-w / 2} ${h * 0.14}
            C ${-w / 2} ${-h * 0.08}, ${-w * 0.34} ${-h / 2}, 0 ${-h / 2} Z`} fill="#f6ead2" />
          <path d={`M ${-w * 0.22} ${-h * 0.18} q ${-w * 0.08} ${h * 0.2} ${w * 0.02} ${h * 0.34}`} fill="none" stroke="#e3d0a8" strokeWidth="2.4" opacity="0.9" />
        </g>
      );
    case "stone":
      return (
        <g>
          <path d={`M ${-w / 2} ${h * 0.22} L ${-w * 0.3} ${-h * 0.3} L ${w * 0.08} ${-h / 2} L ${w * 0.42} ${-h * 0.12} L ${w / 2} ${h * 0.26} L ${w * 0.18} ${h / 2} L ${-w * 0.24} ${h * 0.42} Z`}
            fill="#8d9299" />
          <path d={`M ${-w * 0.3} ${-h * 0.3} L ${w * 0.08} ${-h / 2} L ${w * 0.42} ${-h * 0.12} L ${w * 0.05} ${h * 0.02} Z`} fill="#a7adb5" opacity="0.85" />
        </g>
      );
    case "iron":
      return (
        <g>
          <circle cx={0} cy={0} r={w / 2 - 1} fill="#4a5058" />
          <circle cx={-w * 0.14} cy={-h * 0.16} r={w * 0.17} fill="#79828e" opacity="0.9" />
          <circle cx={-w * 0.14} cy={-h * 0.16} r={w * 0.07} fill="#aeb7c2" opacity="0.9" />
        </g>
      );
  }
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
const SURFACE_Y = 94;   // water surface inside the tank (scene px)
const TANK_FLOOR = 282; // inner bottom of the tank

export function BuoyancyLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [saved, setSaved] = useState<SavedState>(loadSaved);
  const found = useMemo(() => new Set(saved.found), [saved.found]);

  // ---- station 1: the tank ----
  const [liquidId, setLiquidId] = useState("fresh");
  const [objectId, setObjectId] = useState("wood");
  const [phase, setPhase] = useState<"ready" | "falling" | "settled">("ready");
  const [prediction, setPrediction] = useState<Verdict | null>(null);
  const [lastPrediction, setLastPrediction] = useState<{ pick: Verdict; right: boolean } | null>(null);
  const [predTried, setPredTried] = useState(0);
  const [predRight, setPredRight] = useState(0);
  const streakRef = useRef(0);
  const [dropCount, setDropCount] = useState(0);
  const timerRef = useRef<number | null>(null);

  const liquid = LIQUIDS.find((x) => x.id === liquidId) ?? LIQUIDS[1]!;
  const object = OBJECTS.find((x) => x.id === objectId) ?? OBJECTS[1]!;
  const verdict = verdictOf(object.rho, liquid.rho);
  const submergedPct = verdict === "float" ? Math.round((object.rho / liquid.rho) * 100) : 100;
  const mass = Math.round(object.rho * object.vol);
  const weight = object.rho * object.vol;          // gram-force
  const pushMax = liquid.rho * object.vol;         // gram-force, fully submerged
  const barMax = Math.max(weight, pushMax, 1);

  const centerY = phase === "ready"
    ? SURFACE_Y - object.h / 2 - 12
    : verdict === "float"
      ? SURFACE_Y + object.h * ((object.rho / liquid.rho) - 0.5)
      : verdict === "hover"
        ? 190
        : TANK_FLOOR - object.h / 2 - 2;

  const clearTimer = () => {
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  };
  useEffect(() => clearTimer, []);

  const resetTank = () => {
    clearTimer();
    setPhase("ready");
    setPrediction(null);
    setLastPrediction(null);
  };

  const pickLiquid = (id: string) => { setLiquidId(id); resetTank(); };
  const pickObject = (id: string) => { setObjectId(id); resetTank(); };

  const drop = () => {
    if (phase !== "ready") return;
    setPhase("falling");
    setDropCount((c) => c + 1);
    const pick = prediction;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPhase("settled");
      // discovery log: this object×liquid pair has been tried
      const key = `${object.id}:${liquid.id}`;
      setSaved((s) => {
        if (s.found.includes(key)) return s;
        const next = { ...s, found: [...s.found, key] };
        saveSaved(next);
        return next;
      });
      if (pick) {
        const right = pick === verdict;
        setLastPrediction({ pick, right });
        setPredTried((n) => n + 1);
        if (right) {
          setPredRight((n) => n + 1);
          streakRef.current += 1;
          const ns = streakRef.current;
          setSaved((s) => {
            if (ns <= s.predBest) return s;
            const next = { ...s, predBest: ns };
            saveSaved(next);
            return next;
          });
        } else {
          streakRef.current = 0;
        }
      }
    }, 1250);
  };

  // ---- station 2: the submarine ----
  const [ballast, setBallast] = useState(20); // % of the ballast tanks filled
  const subRho = 0.82 + ballast * 0.0038;      // average density 0.82..1.20
  const subVerdict: Verdict = subRho < 0.98 ? "float" : subRho > 1.02 ? "sink" : "hover";
  const subY = subVerdict === "float" ? 66 : subVerdict === "hover" ? 140 : 208;
  const subDepth = Math.round(((subY - 66) / (208 - 66)) * 30);

  useEffect(() => {
    if (subVerdict === "hover" && !saved.subMastered) {
      setSaved((s) => {
        if (s.subMastered) return s;
        const next = { ...s, subMastered: true };
        saveSaved(next);
        return next;
      });
    }
  }, [subVerdict, saved.subMastered]);

  // ---- quiz ----
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;
  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => { setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false); };

  const verdictWord = (v: Verdict) => v === "float"
    ? L(lang, "بيعوم", "It floats")
    : v === "hover"
      ? L(lang, "بيحوم في النص", "It hovers mid-water")
      : L(lang, "بيغوص", "It sinks");

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Waves className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تجربة الطفو والغوص", "The Buoyancy & Diving Experiment")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "ليه الحجر بيغوص والخشب بيعوم؟ وليه الثلج بيغوص في الزيت والبيضة بتحوم في ماء البحر؟ السر كله في مقارنة واحدة: كثافة الجسم ضد كثافة السائل. املأ الحوض، توقّع، أسقط، وشاهد الفيزياء الحقيقية — وبعدها قُد غواصة بخزانات الصابورة وخلّيها تحوم في عمقها.",
          "Why does a stone sink and wood float? Why does ice sink in oil and an egg hover in sea water? The whole secret is one comparison: the object's density against the liquid's. Fill the tank, predict, drop, and watch real physics — then command a submarine's ballast tanks and make her hover at her depth.")}
      </p>

      {/* ================= station 1: the tank ================= */}
      <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold text-ink">
        <FlaskConical className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: حوض الطفو", "Station 1: The buoyancy tank")}
      </h2>
      <section aria-label={L(lang, "حوض الطفو", "Buoyancy tank")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox="0 0 360 300" className="block w-full" role="img"
          aria-label={L(lang, "حوض زجاجي فيه سائل وجسم بيطفو أو بيغوص حسب كثافته", "A glass tank with a liquid and an object floating or sinking by its density")}>
          {/* bench */}
          <rect x="0" y="286" width="360" height="14" fill="var(--surface-2)" />
          {/* liquid */}
          <rect x="36" y={SURFACE_Y} width="288" height={TANK_FLOOR - SURFACE_Y} fill={liquid.color} opacity="0.82" />
          <path d={`M 36 ${SURFACE_Y} Q 81 ${SURFACE_Y - 5} 126 ${SURFACE_Y} T 216 ${SURFACE_Y} T 306 ${SURFACE_Y} T 324 ${SURFACE_Y} L 324 ${SURFACE_Y + 7} L 36 ${SURFACE_Y + 7} Z`}
            fill={liquid.deep} opacity="0.85" className="anim-wc-wave" style={{ transformOrigin: "180px 94px" }} />
          {/* depth ruler on the glass */}
          {[0.25, 0.5, 0.75].map((f, i) => (
            <line key={i} x1="36" y1={SURFACE_Y + (TANK_FLOOR - SURFACE_Y) * f} x2="48" y2={SURFACE_Y + (TANK_FLOOR - SURFACE_Y) * f}
              stroke="#ffffff" strokeWidth="1.6" opacity="0.55" />
          ))}
          {/* tank glass */}
          <path d="M 30 58 L 30 286 Q 30 292 36 292 L 324 292 Q 330 292 330 286 L 330 58"
            fill="none" stroke="var(--dim)" strokeWidth="3" opacity="0.55" />
          <line x1="24" y1="58" x2="336" y2="58" stroke="var(--dim)" strokeWidth="3" opacity="0.55" strokeLinecap="round" />
          {/* liquid label */}
          <text x="180" y="272" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffffff" opacity="0.9">
            {lang === "ar" ? liquid.nameAr : liquid.nameEn} · {fmtRho(lang, liquid.rho)} {L(lang, "جم/سم³", "g/cm³")}
          </text>

          {/* bubbles while the object is on its way down */}
          {phase === "falling" && verdict !== "float" && (
            <g key={dropCount} fill="#ffffff">
              {[{ x: 158, y: 250, r: 3.4, d: "0s" }, { x: 196, y: 262, r: 2.6, d: "0.3s" },
                { x: 176, y: 238, r: 2.2, d: "0.55s" }, { x: 206, y: 246, r: 3, d: "0.15s" },
                { x: 148, y: 266, r: 2.4, d: "0.7s" }].map((b, i) => (
                <circle key={i} cx={b.x} cy={b.y} r={b.r} opacity="0.75" className="anim-chem-bubble"
                  style={{ animationDelay: b.d }} />
              ))}
            </g>
          )}

          {/* the object: outer g glides (CSS transition), inner g bobs once settled afloat */}
          <g style={{
            transform: `translate(180px, ${centerY}px)`,
            transition: phase === "ready" ? "transform 450ms ease" : "transform 1150ms cubic-bezier(0.3, 0.7, 0.4, 1)",
          }}>
            <g className={phase === "settled" && verdict === "float" ? "anim-boat-bob" : undefined}>
              <ObjectArt obj={object} />
            </g>
          </g>
          {phase === "ready" && (
            <text x="180" y="30" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--dim)">
              {lang === "ar" ? object.nameAr : object.nameEn} · {fmtRho(lang, object.rho)} {L(lang, "جم/سم³", "g/cm³")}
            </text>
          )}
        </svg>

        {/* live verdict banner */}
        <div className="flex items-center gap-3 border-t border-line px-4 py-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
            phase !== "settled" ? "bg-accentsoft text-accent"
              : verdict === "float" ? "bg-goodsoft text-good"
              : verdict === "hover" ? "bg-goldsoft text-gold" : "bg-badsoft text-bad"}`}>
            {phase !== "settled" ? <MoveVertical className="h-5 w-5" />
              : verdict === "float" ? <ArrowUp className="h-5 w-5" />
              : verdict === "hover" ? <MoveVertical className="h-5 w-5" /> : <ArrowDown className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-bold text-ink">
              {phase === "ready"
                ? L(lang, "جاهز للإسقاط — توقّع الأول وبعدين دوس «أسقط»", "Ready to drop — predict first, then press “Drop it”")
                : phase === "falling"
                  ? L(lang, "بينزل… راقب هيقف فين", "Going down… watch where it settles")
                  : `${lang === "ar" ? object.nameAr : object.nameEn}: ${verdictWord(verdict)}`}
            </p>
            {phase === "settled" && (
              <p className="mt-0.5 text-xs leading-relaxed text-dim">
                {verdict === "float"
                  ? L(lang,
                    `كثافته (${fmtRho(lang, object.rho)}) أقل من كثافة السائل (${fmtRho(lang, liquid.rho)})، فاستقر و${fmtNum(lang, submergedPct)}٪ منه تحت السطح.`,
                    `Its density (${fmtRho(lang, object.rho)}) is below the liquid's (${fmtRho(lang, liquid.rho)}), so it settled with ${fmtNum(lang, submergedPct)}% of it below the surface.`)
                  : verdict === "hover"
                    ? L(lang,
                      `كثافته (${fmtRho(lang, object.rho)}) بتساوي كثافة السائل (${fmtRho(lang, liquid.rho)}) بالظبط — الوزن والدفع متعادلان، فبيحوم في مكانه من غير ما يطلع ولا يغوص!`,
                      `Its density (${fmtRho(lang, object.rho)}) exactly equals the liquid's (${fmtRho(lang, liquid.rho)}) — weight and push balance, so it hovers in place, neither rising nor sinking!`)
                    : L(lang,
                      `كثافته (${fmtRho(lang, object.rho)}) أكبر من كثافة السائل (${fmtRho(lang, liquid.rho)})، فدفع السائل مهما كبُر مش هيعادل وزنه — غاص للقاع.`,
                      `Its density (${fmtRho(lang, object.rho)}) is above the liquid's (${fmtRho(lang, liquid.rho)}), so the liquid's push can never match its weight — it sank to the floor.`)}
              </p>
            )}
          </div>
          {phase === "settled" && verdict === "float" && (
            <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
              {fmtNum(lang, submergedPct)}٪ {L(lang, "غاطس", "submerged")}
            </span>
          )}
        </div>
      </section>

      {/* forces, once settled */}
      {phase === "settled" && (
        <section className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm"
          aria-label={L(lang, "القوى المؤثرة", "The forces at play")}>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Scale className="h-4 w-4 text-accent" />
            {L(lang, "معركة القوتين", "The battle of the two forces")}
          </h3>
          <div className="mt-3 space-y-2.5">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-bad">{L(lang, "الوزن (الجاذبية بتشد لتحت)", "Weight (gravity pulls down)")}</span>
                <span className="text-dim">{fmtNum(lang, Math.round(weight))} {L(lang, "جم-قوة", "gf")}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full bg-bad transition-all duration-500" style={{ width: `${(weight / barMax) * 100}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-accent">{L(lang, "أقصى دفع للسائل لو غُطس كله (أرخميدس)", "The liquid's max push if fully submerged (Archimedes)")}</span>
                <span className="text-dim">{fmtNum(lang, Math.round(pushMax))} {L(lang, "جم-قوة", "gf")}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${(pushMax / barMax) * 100}%` }} />
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-dim">
            {pushMax >= weight
              ? L(lang, "الدفع الأقصى أكبر من الوزن أو قدّه، فالجسم مش محتاج يغطس كله: بيغطس بس لحد ما الدفع يعادل وزنه ويقف.",
                "The maximum push is at least the weight, so the object never needs to submerge fully: it sinks only until the push matches its weight, then stops.")
              : L(lang, "حتى وهو غاطس كله، الدفع أقل من الوزن — فمفيش نقطة توازن فوق القاع، وبيكمل نزول لحد ما يستقر عليه.",
                "Even fully submerged, the push is less than the weight — there is no balance point above the floor, so it keeps going down until it rests on it.")}
          </p>
          <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
            {L(lang, "عن الجسم ده: ", "About this object: ")}{lang === "ar" ? object.noteAr : object.noteEn}
          </p>
          {lastPrediction && (
            <p className={`mt-3 rounded-2xl px-3 py-2 text-xs font-bold leading-relaxed ${
              lastPrediction.right ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
              {lastPrediction.right
                ? L(lang, "توقعك صح! برافو — حدسك الفيزيائي بيقوى.", "Your prediction was right! Well done — your physics instinct is growing.")
                : L(lang, `توقعك كان «${verdictWord(lastPrediction.pick)}» لكن اللي حصل «${verdictWord(verdict)}» — قارن الكثافتين وهتعرف ليه.`,
                  `You predicted “${verdictWord(lastPrediction.pick)}” but what happened was “${verdictWord(verdict)}” — compare the two densities and you'll see why.`)}
            </p>
          )}
        </section>
      )}

      {/* ---- tank controls ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="font-display text-sm font-bold text-ink">
          {L(lang, "١ · اختر السائل", "1 · Choose the liquid")}
        </h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={L(lang, "اختيار السائل", "Choose the liquid")}>
          {LIQUIDS.map((lq) => (
            <button key={lq.id} type="button" onClick={() => pickLiquid(lq.id)} aria-pressed={liquidId === lq.id}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                liquidId === lq.id ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
              <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: lq.color }} />
              {lang === "ar" ? lq.nameAr : lq.nameEn} · {fmtRho(lang, lq.rho)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-dim">{lang === "ar" ? liquid.noteAr : liquid.noteEn}</p>

        <h3 className="mt-4 font-display text-sm font-bold text-ink">
          {L(lang, "٢ · اختر الجسم", "2 · Choose the object")}
        </h3>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={L(lang, "اختيار الجسم", "Choose the object")}>
          {OBJECTS.map((ob) => (
            <button key={ob.id} type="button" onClick={() => pickObject(ob.id)} aria-pressed={objectId === ob.id}
              className={`rounded-2xl border px-2 py-2 text-center transition ${
                objectId === ob.id ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
              <span className="block text-xs font-bold leading-tight text-ink">{lang === "ar" ? ob.nameAr : ob.nameEn}</span>
              <span className="mt-0.5 block text-[11px] font-bold text-dim">
                {fmtRho(lang, ob.rho)} {L(lang, "جم/سم³", "g/cm³")}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang,
            `${lang === "ar" ? object.nameAr : object.nameEn}: الكتلة ${fmtNum(lang, mass)} جم · الحجم ${fmtNum(lang, object.vol)} سم³ · الكثافة = الكتلة ÷ الحجم = ${fmtRho(lang, object.rho)} جم/سم³`,
            `${lang === "ar" ? object.nameAr : object.nameEn}: mass ${fmtNum(lang, mass)} g · volume ${fmtNum(lang, object.vol)} cm³ · density = mass ÷ volume = ${fmtRho(lang, object.rho)} g/cm³`)}
        </p>

        <h3 className="mt-4 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
          <Lightbulb className="h-4 w-4 text-gold" />
          {L(lang, "٣ · توقّع قبل ما تسقط (اختياري)", "3 · Predict before you drop (optional)")}
        </h3>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={L(lang, "توقعك", "Your prediction")}>
          {(["float", "hover", "sink"] as Verdict[]).map((v) => (
            <button key={v} type="button" disabled={phase !== "ready"}
              onClick={() => setPrediction(prediction === v ? null : v)} aria-pressed={prediction === v}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-xs font-bold transition disabled:opacity-50 ${
                prediction === v ? "border-gold bg-goldsoft text-gold" : "border-line bg-surface text-ink"}`}>
              {v === "float" ? <ArrowUp className="h-4 w-4" /> : v === "hover" ? <MoveVertical className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
              {v === "float" ? L(lang, "هيعوم", "Floats") : v === "hover" ? L(lang, "هيحوم", "Hovers") : L(lang, "هيغوص", "Sinks")}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {phase !== "settled" ? (
            <button type="button" onClick={drop} disabled={phase === "falling"}
              className="flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-60">
              <ArrowDown className="h-4 w-4" />
              {phase === "falling" ? L(lang, "بينزل…", "Dropping…") : L(lang, "أسقط الجسم", "Drop it")}
            </button>
          ) : (
            <button type="button" onClick={resetTank}
              className="flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              <RotateCcw className="h-4 w-4" />
              {L(lang, "طلّع الجسم وجرّب تاني", "Lift it out & try again")}
            </button>
          )}
          {phase === "ready" && (
            <button type="button" onClick={resetTank}
              className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
              <RotateCcw className="h-4 w-4" />
              {L(lang, "صفّر التوقع", "Clear prediction")}
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span>{L(lang, `اكتشافاتك: ${fmtNum(lang, found.size)} من ${fmtNum(lang, OBJECTS.length * LIQUIDS.length)} تركيبة`, `Your discoveries: ${fmtNum(lang, found.size)} of ${fmtNum(lang, OBJECTS.length * LIQUIDS.length)} combinations`)}</span>
          {predTried > 0 && (
            <span>{L(lang, `توقعات صح: ${fmtNum(lang, predRight)} من ${fmtNum(lang, predTried)}`, `Correct predictions: ${fmtNum(lang, predRight)} of ${fmtNum(lang, predTried)}`)}</span>
          )}
          {saved.predBest > 0 && (
            <span className="flex items-center gap-1 text-gold">
              <Trophy className="h-3.5 w-3.5" />
              {L(lang, `أطول سلسلة توقعات صح: ${fmtNum(lang, saved.predBest)}`, `Best prediction streak: ${fmtNum(lang, saved.predBest)}`)}
            </span>
          )}
        </div>
      </section>

      {/* ================= station 2: the submarine ================= */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Anchor className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثانية: غواصة الصابورة", "Station 2: The ballast submarine")}
      </h2>
      <section aria-label={L(lang, "غواصة الصابورة", "Ballast submarine")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox="0 0 360 260" className="block w-full" role="img"
          aria-label={L(lang, "غواصة في البحر تطلع وتحوم وتغوص حسب ماء الصابورة", "A submarine in the sea rising, hovering and diving by its ballast water")}>
          <rect x="0" y="0" width="360" height="38" fill="var(--accent-soft)" opacity="0.6" />
          <rect x="0" y="38" width="360" height="194" fill="#1f6fb2" opacity="0.85" />
          <path d="M 0 38 Q 45 33 90 38 T 180 38 T 270 38 T 360 38 L 360 46 L 0 46 Z" fill="#4b9bd8" className="anim-wc-wave" style={{ transformOrigin: "180px 38px" }} />
          {/* seabed */}
          <path d="M 0 232 Q 60 224 120 232 T 240 232 T 360 230 L 360 260 L 0 260 Z" fill="#c9b083" />
          <path d="M 306 232 q 3 -16 -3 -24 M 318 232 q 6 -13 2 -22 M 294 232 q -2 -12 -8 -18" stroke="#3e7d4e" strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M 40 234 q 3 -13 -2 -20 M 52 234 q 5 -10 2 -17" stroke="#3e7d4e" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* fish */}
          <g fill="#f5b81d" opacity="0.9">
            <path d="M 66 150 q 10 -7 20 0 q -10 7 -20 0 Z" />
            <path d="M 86 150 l 7 -5 v 10 Z" />
            <path d="M 282 108 q 8 -6 16 0 q -8 6 -16 0 Z" fill="#ef7a6d" />
            <path d="M 298 108 l 6 -4 v 8 Z" fill="#ef7a6d" />
          </g>
          {/* depth ruler */}
          {[0, 10, 20, 30].map((m) => {
            const y = 66 + (m / 30) * (208 - 66);
            return (
              <g key={m}>
                <line x1="330" y1={y} x2="342" y2={y} stroke="#ffffff" strokeWidth="1.6" opacity="0.7" />
                <text x="326" y={y + 3.5} textAnchor="end" fontSize="9" fontWeight="700" fill="#ffffff" opacity="0.85">
                  {fmtNum(lang, m)}{L(lang, "م", "m")}
                </text>
              </g>
            );
          })}
          {/* the submarine */}
          <g style={{ transform: `translate(172px, ${subY}px)`, transition: "transform 1400ms cubic-bezier(0.3, 0.7, 0.4, 1)" }}>
            {/* propeller */}
            <path d="M -62 -7 q -7 7 0 14 q 3 -7 0 -14 Z" fill="#8d9299" />
            <rect x={-58} y={-2.4} width={10} height={4.8} fill="#6d7278" />
            {/* hull */}
            <ellipse cx="0" cy="0" rx="56" ry="17" fill="#e8a20c" />
            <ellipse cx="0" cy="-4" rx="50" ry="11" fill="#f5b81d" opacity="0.85" />
            {/* conning tower + periscope */}
            <rect x={-8} y={-27} width={24} height={12} rx={4} fill="#e8a20c" />
            <rect x={6} y={-35} width={3.4} height={9} fill="#8d9299" />
            <rect x={6} y={-35} width={9} height={3.4} fill="#8d9299" />
            {/* tail fin */}
            <path d="M -48 -14 L -62 -24 L -60 -8 Z" fill="#d18f0a" />
            {/* windows */}
            {[-26, -6, 14, 32].map((x, i) => (
              <circle key={i} cx={x} cy={-2} r={4.6} fill="#bfe3f7" stroke="#b97e10" strokeWidth="1.6" />
            ))}
            {/* ballast tank gauge on the hull */}
            <rect x={-30} y={8} width={60} height={6} rx={3} fill="#7c4f24" opacity="0.55" />
            <rect x={-30} y={8} width={60 * (ballast / 100)} height={6} rx={3} fill="#2f7fc4" />
          </g>
          <text x="14" y="24" fontSize="10" fontWeight="800" fill="var(--text)" opacity="0.75">
            {L(lang, "سطح البحر", "Sea surface")}
          </text>
        </svg>

        <div className="border-t border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              subVerdict === "float" ? "bg-goodsoft text-good" : subVerdict === "hover" ? "bg-goldsoft text-gold" : "bg-badsoft text-bad"}`}>
              {subVerdict === "float" ? <ArrowUp className="h-3.5 w-3.5" /> : subVerdict === "hover" ? <MoveVertical className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
              {subVerdict === "float" ? L(lang, "بتطلع لفوق", "Rising") : subVerdict === "hover" ? L(lang, "بتحوم ثابتة في عمقها!", "Hovering steady at her depth!") : L(lang, "بتغوص لتحت", "Diving down")}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-dim">
              <Gauge className="h-4 w-4 text-accent" />
              {L(lang, `العمق: نحو ${fmtNum(lang, subDepth)} متر`, `Depth: about ${fmtNum(lang, subDepth)} metres`)}
            </span>
            {saved.subMastered && (
              <span className="flex items-center gap-1.5 text-xs font-bold text-gold">
                <Trophy className="h-4 w-4" />
                {L(lang, "شارة قائد الغواصة: حققت الحومان", "Submarine captain's badge: hover achieved")}
              </span>
            )}
          </div>

          <label className="mt-3 block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5">
                <Droplets className="h-4 w-4 text-accent" />
                {L(lang, "ماء الصابورة في الخزانات", "Ballast water in the tanks")}
              </span>
              <span className="text-xs font-bold text-dim">
                {fmtNum(lang, ballast)}٪ · {L(lang, "الكثافة المتوسطة:", "Average density:")} {fmtRho(lang, subRho)} {L(lang, "جم/سم³", "g/cm³")}
              </span>
            </span>
            <input type="range" min={0} max={100} step={1} value={ballast}
              onChange={(e) => setBallast(Number(e.target.value))}
              aria-label={L(lang, "ماء الصابورة في الخزانات", "Ballast water in the tanks")}
              className="w-full accent-[var(--accent)]" />
          </label>
          <p className="mt-2 text-xs leading-relaxed text-dim">
            {L(lang,
              "التحدي: خلّي الكثافة المتوسطة للغواصة تساوي كثافة الماء (١٫٠٠) بالظبط — جرّب توقف المؤشر حوالين ٤٧٪. لما تحوم الغواصة ثابتة في عمقها هتكسب شارة القائد.",
              "The challenge: make the submarine's average density exactly equal the water's (1.00) — try stopping the slider near 47%. When she hovers steady at her depth you earn the captain's badge.")}
          </p>
          <p className="mt-2 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
            {subVerdict === "float"
              ? L(lang, "الخزانات فاضية تقريبًا: الغواصة خفيفة (كثافتها أقل من الماء) فدفع الماء بيطلع بيها للسطح.", "The tanks are nearly empty: the submarine is light (her density is below the water's), so the water's push carries her up to the surface.")
              : subVerdict === "hover"
                ? L(lang, "توازن تام! الوزن = الدفع بالظبط، فالغواصة واقفة في عمقها من غير ما تطلع ولا تنزل — كده بتشتغل الغواصات الحقيقية لما بتثبت في عمقها.", "Perfect balance! Weight exactly equals the push, so the submarine holds her depth without rising or sinking — that is how real submarines hold a depth.")
                : L(lang, "الخزانات مليانة: الغواصة تقيلة (كثافتها أكبر من الماء) فبتغوص. عشان تطلع، القائد بيطرد الماء بهواء مضغوط.", "The tanks are full: the submarine is heavy (her density is above the water's), so she dives. To rise, the captain blows the water out with compressed air.")}
          </p>
        </div>
      </section>

      {/* ================= learn cards ================= */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Lightbulb className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {LEARN.map((c) => {
          const Icon = c.icon;
          return (
            <article key={c.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                {lang === "ar" ? c.titleAr : c.titleEn}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-dim">{lang === "ar" ? c.bodyAr : c.bodyEn}</p>
            </article>
          );
        })}
      </div>

      {/* ================= quiz ================= */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع", "Quick quiz")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${fmtNum(lang, quizScore)} من ${fmtNum(lang, QUIZ.length)}`, `Your score: ${fmtNum(lang, quizScore)} of ${fmtNum(lang, QUIZ.length)}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! بقيت خبير طفو وغوص.", "Excellent! You are a buoyancy & diving expert now.")
                : L(lang, "ارجع للحوض والغواصة وجرّب بإيدك، وبعدين حاول تاني.", "Go back to the tank and the submarine, try with your own hands, then have another go.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-dim">
              {L(lang, `سؤال ${fmtNum(lang, quizIdx + 1)} من ${fmtNum(lang, QUIZ.length)}`, `Question ${fmtNum(lang, quizIdx + 1)} of ${fmtNum(lang, QUIZ.length)}`)}
              {" · "}{L(lang, `النقاط: ${fmtNum(lang, quizScore)}`, `Score: ${fmtNum(lang, quizScore)}`)}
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
