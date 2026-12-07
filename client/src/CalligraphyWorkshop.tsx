// ورشة الخط العربي — the Arabic calligraphy workshop.
//
// Calligraphy is where the Arabic language becomes drawing: one
// alphabet, written for a thousand years as نسخ (the book hand),
// رقعة (the everyday hand), ثلث (the monumental hand) and
// ديواني (the chancery hand) — each with its own proportions,
// tools and manners. Five stations teach it the way a خطّاط
// actually learns:
//   • Station 1, معرض الخطوط: the same phrase — «العلم نور» —
//     written in the four great scripts side by side, each with
//     its story, its master and where it is used today. The
//     screen fonts approximate each script's spirit (a real
//     thuluth or diwani still needs the calligrapher's reed pen),
//     and the cards say so honestly.
//   • Station 2, ترتيب الحركات: ten letters taken apart stroke
//     by stroke — play the tour and watch each letter built in
//     the order the pen really moves (body first, dots last),
//     with every stroke's instruction in words.
//   • Station 3, لوحة التتبّع: a real tracing canvas — pick a
//     script and a letter or word, trace over the faint guide
//     on ruled practice paper, and get a measured score: how
//     much of the guide your ink covered, and how much ink
//     strayed outside it.
//   • Station 4, خمّن الخط: eight phrases, each in one of the
//     four scripts — name the script from its shapes alone.
// Six learn cards (the dot & the alif — Ibn Muqla's proportion
// system, the four scripts one by one, and the calligrapher's
// tools & training rules), six challenges and an 8-question
// final quiz paying real points through recordChallengeResult
// (kind "calligraphy", 2 points per correct answer like the
// other workshops). Progress persists on the device; finishing
// every challenge earns the Young Calligrapher badge. Opened
// from the homework folder's writing & handwriting sub-folder,
// beside the handwriting trainer. (Thirteenth of the fourteen
// newly chosen features, 2026-12-07.)

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Brush, Check, ChevronLeft, ChevronRight,
  Eraser, Eye, Feather, Gauge, Hand, Landmark, Lightbulb, ListChecks,
  Moon, Pause, PenTool, Play, RotateCcw, ScrollText, Sparkles, Sun,
  Target, Trophy, Undo2, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));

const rnd = (max: number) => Math.floor(Math.random() * max);
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The four scripts (الخطوط الأربعة). `font` is the closest open
// screen font for each hand — Amiri is a true naskh and Aref
// Ruqaa a true ruqaa; Rakkas and Mirza carry the sweeping,
// intertwined spirit of thuluth and diwani on screen.
// ------------------------------------------------------------------
interface ScriptInfo {
  id: string;
  nameAr: string; nameEn: string;
  font: string;
  samplePx: number;
  eraAr: string; eraEn: string;
  masterAr: string; masterEn: string;
  useAr: string; useEn: string;
  featuresAr: string; featuresEn: string;
}

const SCRIPTS: ScriptInfo[] = [
  {
    id: "naskh",
    nameAr: "خط النسخ", nameEn: "Naskh",
    font: "\"Amiri\", \"Noto Naskh Arabic\", serif",
    samplePx: 44,
    eraAr: "أقدم الخطوط المنهجية: تبلور في بغداد في القرن الرابع الهجري على يد ابن مقلة وابن البواب، وسمّي «النسخ» لأنه كان خطّ نسخ الكتب والمخطوطات.",
    eraEn: "The oldest systematic hand: it crystallised in Baghdad in the 4th Islamic century with Ibn Muqla and Ibn al-Bawwab, and is called “naskh” (copying) because it was the hand for copying books and manuscripts.",
    masterAr: "من أعلامه: ابن البواب، وياقوت المستعصمي.",
    masterEn: "Its masters include Ibn al-Bawwab and Yaqut al-Musta'simi.",
    useAr: "خط المصاحف والكتب المطبوعة والصحف حتى اليوم — أوضح الخطوط وأسهلها قراءة.",
    useEn: "The hand of printed Qur'ans, books and newspapers to this day — the clearest and easiest script to read.",
    featuresAr: "حروف متوازنة واضحة، نقاط ظاهرة، وأسنان قصيرة منتظمة على خط الأساس — صُنع ليُقرأ بسرعة ومن غير تعب.",
    featuresEn: "Balanced, clear letters, visible dots and short, regular teeth along the baseline — made to be read quickly and without strain.",
  },
  {
    id: "ruqaa",
    nameAr: "خط الرقعة", nameEn: "Ruqaa",
    font: "\"Aref Ruqaa\", serif",
    samplePx: 40,
    eraAr: "أحدث الخطوط الكبيرة: ظهر في الدولة العثمانية في القرن التاسع عشر الميلادي لكتابة الملاحظات والرسائل اليومية بسرعة، وسمّي بالرقعة لقطع الورق الصغيرة (الرِّقاع) التي كان يُكتب عليها.",
    eraEn: "The newest of the great hands: it appeared in the Ottoman state in the 19th century CE for fast everyday notes and letters, and is named after the small slips of paper (riqāʿ) it was written on.",
    masterAr: "من أعلامه: ممتاز أفندي، ومحمد عزت أفندي صاحب أشهر كراسات تعليم الرقعة.",
    masterEn: "Its masters include Mumtaz Efendi and Muhammad Izzat Efendi, whose ruqaa copybooks became the standard.",
    useAr: "خط اليد اليومي في مصر والشام: الملاحظات والإمضاءات والعناوين السريعة.",
    useEn: "The everyday handwriting of Egypt and the Levant: notes, signatures and quick headings.",
    featuresAr: "حروف قصيرة مائلة قليلًا، بلا زخارف ولا تشكيل، ونقطتان وثلاث تُكتب شرطةً صغيرة — كل شيء فيه مصنوع للسرعة.",
    featuresEn: "Short, slightly slanted letters with no ornament or vowel marks, and double and triple dots written as one small dash — everything in it is built for speed.",
  },
  {
    id: "thuluth",
    nameAr: "خط الثلث", nameEn: "Thuluth",
    font: "\"Rakkas\", \"Aref Ruqaa\", serif",
    samplePx: 46,
    eraAr: "ملك الخطوط وأصعبها: ازدهر من العصر العباسي، والمشهور أن اسمه من سِنّ قلمه التي تعادل ثلث سِنّ قلم الطومار الأكبر. إتقانه يحتاج سنوات، وكان الخطاط يُجاز فيه إجازة خاصة.",
    eraEn: "The king of scripts and the hardest: it flourished from the Abbasid age, and its name is widely said to come from its pen nib being a third of the great ṭūmār pen's. Mastering it takes years, and calligraphers earned a special licence (ijāza) in it.",
    masterAr: "من أعلامه: ابن البواب، وفي العصر العثماني حافظ عثمان وحمد الله الأماسي «قبلة الكتّاب».",
    masterEn: "Its masters include Ibn al-Bawwab, and in the Ottoman age Hafiz Osman and Hamdullah al-Amasi, “the qibla of scribes”.",
    useAr: "عناوين السور في المصاحف، وزخارف المساجد والقباب واللوحات الكبيرة.",
    useEn: "Surah headings in Qur'ans, and the decoration of mosques, domes and great panels.",
    featuresAr: "حروف طويلة مهيبة تتراكب وتتداخل فوق بعضها، وألفات عالية ونهايات ممتدة — لوحة كاملة في السطر الواحد.",
    featuresEn: "Tall, majestic letters that stack and interlace over one another, with high alifs and sweeping tails — a whole painting in a single line.",
  },
  {
    id: "diwani",
    nameAr: "خط الديواني", nameEn: "Diwani",
    font: "\"Mirza\", \"Amiri\", serif",
    samplePx: 42,
    eraAr: "خط الديوان الهمايوني العثماني: ظهر في القرن السادس عشر الميلادي لكتابة المراسلات الرسمية والفرمانات، وتشابك حروفه كان مقصودًا ليصعب تزوير الوثائق أو التلاعب بها.",
    eraEn: "The hand of the Ottoman imperial diwan: it appeared in the 16th century CE for official correspondence and firmans, and its interlaced letters were deliberate — they made documents hard to forge or alter.",
    masterAr: "من أعلامه: إبراهيم منيف أول من وضع قواعده، وفي مصر الخطاط محمد حسني وجلال أمين صالح.",
    masterEn: "Its rules were first set down by Ibrahim Munif; in Egypt its masters include the calligrapher Muhammad Husni and Jalal Amin Salih.",
    useAr: "المراسلات الرسمية قديمًا، واليوم في الشهادات والدعوات والشعارات الأنيقة.",
    useEn: "Official correspondence of old; today it graces certificates, invitations and elegant logos.",
    featuresAr: "حروف منحنية متداخلة كأنها موجة واحدة، ونقاط كثيرة زخرفية، وفراغات قليلة جدًا — جميل جدًا وصعب القراءة على غير أهله.",
    featuresEn: "Curved letters interlaced like a single wave, many decorative dots and almost no empty space — very beautiful, and hard to read for the untrained.",
  },
];

const scriptById = (id: string): ScriptInfo => SCRIPTS.find((s) => s.id === id) ?? SCRIPTS[0]!;

// ------------------------------------------------------------------
// Stroke order (ترتيب الحركات). Each letter is a list of strokes
// in the order the pen really travels: body strokes first, dots
// last. Points live in a 0–100 box whose dashed line at y=78 is
// the baseline (خط الأساس) the letters sit on. `path` strokes are
// polylines the stage smooths into curves; `dots` strokes stamp
// their points at once.
// ------------------------------------------------------------------
interface StrokeDef {
  kind: "path" | "dots";
  pts: [number, number][];
  labelAr: string; labelEn: string;
}
interface LetterDef {
  id: string;
  letter: string;
  nameAr: string; nameEn: string;
  strokes: StrokeDef[];
}

const LETTERS: LetterDef[] = [
  {
    id: "alif", letter: "ا", nameAr: "الألف", nameEn: "Alif",
    strokes: [
      { kind: "path", pts: [[50, 14], [50, 44], [50, 78]], labelAr: "اسحب القلم من أعلى لأسفل بخط مستقيم واقف على خط الأساس — الألف أبسط الحروف وأساس قياسها كلها.", labelEn: "Pull the pen straight down from the top to rest on the baseline — the alif is the simplest letter, and the measure of all the others." },
    ],
  },
  {
    id: "ba", letter: "ب", nameAr: "الباء", nameEn: "Ba",
    strokes: [
      { kind: "path", pts: [[82, 46], [80, 58], [64, 67], [40, 67], [22, 59]], labelAr: "ابدأ من اليمين: سَنّة صغيرة نازلة، ثم اسحب صحنًا واسعًا ضحلًا ماشيًا على خط الأساس لليسار.", labelEn: "Start on the right: a small downward tooth, then sweep a wide, shallow bowl travelling left along the baseline." },
      { kind: "dots", pts: [[50, 88]], labelAr: "النقطة تحت الحرف — وتُكتب دائمًا بعد جسم الحرف.", labelEn: "The dot goes under the letter — and dots are always written after the body." },
    ],
  },
  {
    id: "ta", letter: "ت", nameAr: "التاء", nameEn: "Ta",
    strokes: [
      { kind: "path", pts: [[82, 46], [80, 58], [64, 67], [40, 67], [22, 59]], labelAr: "نفس صحن الباء بالظبط: سَنّة من اليمين ثم سحبة واسعة على خط الأساس.", labelEn: "Exactly the ba's bowl: a tooth from the right, then the wide sweep along the baseline." },
      { kind: "dots", pts: [[38, 28], [62, 28]], labelAr: "نقطتان فوق الحرف جنب بعض — في الرقعة تُرسمان شرطةً واحدة صغيرة.", labelEn: "Two dots side by side above the letter — in ruqaa they are drawn as one small dash." },
    ],
  },
  {
    id: "nun", letter: "ن", nameAr: "النون", nameEn: "Nun",
    strokes: [
      { kind: "path", pts: [[80, 36], [79, 55], [68, 74], [50, 84], [31, 75], [21, 53]], labelAr: "صحن عميق: انزل من اليمين بقوس كبير تحت خط الأساس واطلع من الناحية التانية — النون أعمق صحون الحروف.", labelEn: "A deep bowl: descend on the right in a big arc below the baseline and rise on the other side — the nun is the deepest of the bowls." },
      { kind: "dots", pts: [[50, 20]], labelAr: "نقطة واحدة فوق الحرف في نص الصحن.", labelEn: "One dot above the letter, centred over the bowl." },
    ],
  },
  {
    id: "sin", letter: "س", nameAr: "السين", nameEn: "Sin",
    strokes: [
      { kind: "path", pts: [[85, 50], [78, 63], [70, 50], [62, 63], [54, 50], [46, 63], [38, 51]], labelAr: "ثلاث أسنان متساوية على خط الأساس: انزل واطلع، انزل واطلع، انزل واطلع — بإيقاع منتظم.", labelEn: "Three equal teeth on the baseline: down and up, down and up, down and up — in a steady rhythm." },
      { kind: "path", pts: [[38, 51], [26, 58], [27, 75], [43, 85], [63, 79]], labelAr: "ثم ذيل السين: قوس واسع ينزل تحت خط الأساس ويختم الحرف لليسار.", labelEn: "Then the sin's tail: a wide arc dipping below the baseline to close the letter on the left." },
    ],
  },
  {
    id: "shin", letter: "ش", nameAr: "الشين", nameEn: "Shin",
    strokes: [
      { kind: "path", pts: [[85, 50], [78, 63], [70, 50], [62, 63], [54, 50], [46, 63], [38, 51]], labelAr: "نفس أسنان السين الثلاثة على خط الأساس.", labelEn: "The same three teeth as the sin, on the baseline." },
      { kind: "path", pts: [[38, 51], [26, 58], [27, 75], [43, 85], [63, 79]], labelAr: "ونفس الذيل النازل تحت خط الأساس.", labelEn: "And the same tail dipping below the baseline." },
      { kind: "dots", pts: [[46, 22], [62, 14], [76, 24]], labelAr: "ثلاث نقط فوق الحرف على شكل مثلث صغير — في الرقعة تُكتب شرطةً معقوفة.", labelEn: "Three dots above the letter in a small triangle — in ruqaa they become one hooked dash." },
    ],
  },
  {
    id: "ayn", letter: "ع", nameAr: "العين", nameEn: "Ayn",
    strokes: [
      { kind: "path", pts: [[73, 33], [60, 23], [44, 26], [36, 39]], labelAr: "ابدأ بالرأس الصغير: هلال قصير مفتوح لليسار فوق خط الأساس.", labelEn: "Begin with the small head: a short crescent open to the left, above the baseline." },
      { kind: "path", pts: [[71, 43], [77, 60], [66, 79], [44, 87], [22, 74]], labelAr: "ثم البطن الكبير: قوس واسع ينزل تحت خط الأساس ويجمع الحرف كله.", labelEn: "Then the big belly: a wide arc descending below the baseline, gathering the whole letter." },
    ],
  },
  {
    id: "mim", letter: "م", nameAr: "الميم", nameEn: "Mim",
    strokes: [
      { kind: "path", pts: [[67, 33], [63, 25], [53, 23], [46, 29], [47, 38], [55, 42], [64, 39]], labelAr: "ابدأ بالرأس: دائرة صغيرة مغلقة قاعدة على خط الأساس.", labelEn: "Begin with the head: a small closed circle sitting on the baseline." },
      { kind: "path", pts: [[57, 42], [57, 58], [50, 76], [33, 86]], labelAr: "ثم الذيل: خط نازل من الرأس ينزل تحت خط الأساس وينحني لليسار في آخره.", labelEn: "Then the tail: a line dropping from the head below the baseline, curving left at its end." },
    ],
  },
  {
    id: "ha", letter: "هـ", nameAr: "الهاء", nameEn: "Ha",
    strokes: [
      { kind: "path", pts: [[62, 34], [56, 25], [45, 24], [38, 31], [39, 41], [48, 46], [58, 43]], labelAr: "الحلقة العليا أولًا: دائرة صغيرة فوق خط الأساس.", labelEn: "The upper loop first: a small circle above the baseline." },
      { kind: "path", pts: [[40, 48], [31, 62], [38, 76], [54, 79], [66, 68], [64, 55]], labelAr: "ثم الحلقة السفلى: قوس أوسع يلف تحتها ويرجع يقفل الحرف.", labelEn: "Then the lower loop: a wider arc wrapping beneath it and closing the letter." },
    ],
  },
  {
    id: "ra", letter: "ر", nameAr: "الراء", nameEn: "Ra",
    strokes: [
      { kind: "path", pts: [[73, 40], [68, 58], [54, 76], [30, 86]], labelAr: "حركة واحدة: سحبة منحنية من فوق خط الأساس تنزل تحته وتنتهي مدببة لليسار — الراء لا تتصل بما بعدها.", labelEn: "One movement: a curved sweep from above the baseline down below it, ending in a point to the left — the ra never joins the letter after it." },
    ],
  },
];

// ------------------------------------------------------------------
// Tracing targets (أهداف التتبّع): single letters, then short
// words once the hand warms up.
// ------------------------------------------------------------------
const TRACE_TARGETS: { text: string; labelAr: string; labelEn: string }[] = [
  { text: "ب", labelAr: "حرف الباء", labelEn: "The letter Ba" },
  { text: "ن", labelAr: "حرف النون", labelEn: "The letter Nun" },
  { text: "س", labelAr: "حرف السين", labelEn: "The letter Sin" },
  { text: "ع", labelAr: "حرف العين", labelEn: "The letter Ayn" },
  { text: "م", labelAr: "حرف الميم", labelEn: "The letter Mim" },
  { text: "هـ", labelAr: "حرف الهاء", labelEn: "The letter Ha" },
  { text: "نور", labelAr: "كلمة: نور", labelEn: "The word: Noor (light)" },
  { text: "قلم", labelAr: "كلمة: قلم", labelEn: "The word: Qalam (pen)" },
  { text: "كتاب", labelAr: "كلمة: كتاب", labelEn: "The word: Kitab (book)" },
  { text: "سلام", labelAr: "كلمة: سلام", labelEn: "The word: Salam (peace)" },
];

// ------------------------------------------------------------------
// Learn cards (بطاقات التعلّم)
// ------------------------------------------------------------------
interface LearnCard {
  id: string;
  icon: typeof Feather;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: LearnCard[] = [
  {
    id: "nuqta",
    icon: Target,
    titleAr: "النقطة والألف: نظام النسب",
    titleEn: "The Dot & the Alif: The Proportion System",
    bodyAr: "في القرن الرابع الهجري وضع الوزير الخطاط ابن مقلة نظامًا عبقريًا اسمه «الخط المنسوب»: كل حرف يُقاس بالنقطة — وهي معيّن صغير (◆) يرسمه الخطاط بضغطة واحدة من قلمه المقطوط بزاوية. الألف طولها عدد معلوم من النقط (خمس أو سبع حسب الخط)، وكل حرف تاني يتناسب مع الألف ومع دائرة قطرها الألف نفسها. كده بقى للجمال «مقاس» يقدر أي طالب يقيس بيه شغله.",
    bodyEn: "In the 4th Islamic century the vizier-calligrapher Ibn Muqla set down a brilliant system called “proportioned script”: every letter is measured in dots — a small rhombus (◆) stamped by one press of the angle-cut reed pen. The alif is a fixed number of dots tall (five or seven, by script), and every other letter is proportioned to the alif and to a circle whose diameter is that alif. Beauty gained a ruler any student can measure their work against.",
    ruleAr: "القاعدة الذهبية: قبل ما تحكم على حرفك، قارنه بالألف — هي ميزان الحروف كلها.",
    ruleEn: "Golden rule: before judging your letter, compare it with the alif — it is the balance of all letters.",
  },
  {
    id: "naskh-card",
    icon: BookOpen,
    titleAr: "خط النسخ: خط الكتب",
    titleEn: "Naskh: The Book Hand",
    bodyAr: "النسخ هو خط القراءة: وُلد في بغداد ليكون خط نسخ المخطوطات، فصار حروفه واضحة متوازنة ونقطه ظاهرة وأسنانه قصيرة منتظمة. ابن البواب أتقن قواعده، وياقوت المستعصمي زادها رقة، ولما جت المطابع اختارته لأنه أوضح خط يُقرأ لساعات — وعشان كده المصاحف والكتب المدرسية اللي في إيدك مطبوعة بيه.",
    bodyEn: "Naskh is the reading hand: born in Baghdad as the hand for copying manuscripts, its letters are clear and balanced, its dots visible and its teeth short and regular. Ibn al-Bawwab perfected its rules and Yaqut al-Musta'simi refined it further; when printing arrived it was chosen because it is the clearest hand to read for hours — which is why the Qur'ans and school books in your hands are printed in it.",
    ruleAr: "القاعدة الذهبية: النسخ يُقاس بالوضوح — لو حرفك احتاج شرح، فهو مش نسخ.",
    ruleEn: "Golden rule: naskh is judged by clarity — if your letter needs explaining, it is not naskh.",
  },
  {
    id: "ruqaa-card",
    icon: Feather,
    titleAr: "خط الرقعة: خط كل يوم",
    titleEn: "Ruqaa: The Everyday Hand",
    bodyAr: "الرقعة أصغر الخطوط الكبيرة سنًا وأقربها ليدك: ظهر في الدولة العثمانية في القرن التاسع عشر ليكتب الناس ملاحظاتهم ورسائلهم بسرعة على رِقاع (قصاصات) صغيرة. حروفه قصيرة مائلة ميلًا خفيفًا، بلا تشكيل ولا زخرفة، والنقطتان والثلاث فيه تُكتب شرطةً واحدة — حتى الامتدادات الطويلة ممنوعة، لأن الوقت أهم من الزينة.",
    bodyEn: "Ruqaa is the youngest of the great hands and the closest to your own hand: it appeared in the Ottoman state in the 19th century so people could write notes and letters quickly on small slips (riqāʿ). Its letters are short and slightly slanted, with no vowel marks or ornament, its double and triple dots written as a single dash — even long flourishes are banned, because time matters more than decoration.",
    ruleAr: "القاعدة الذهبية: في الرقعة، اختصر ولا تزوّد — أسرع حرف صحيح أحسن من حرف جميل بطيء.",
    ruleEn: "Golden rule: in ruqaa, shorten and never add — the fastest correct letter beats a beautiful slow one.",
  },
  {
    id: "thuluth-card",
    icon: Landmark,
    titleAr: "خط الثلث: ملك الخطوط",
    titleEn: "Thuluth: The King of Scripts",
    bodyAr: "الثلث هو خط اللوحات والمساجد: ألفاته عالية كالأعلام، وحروفه تتراكب فوق بعضها وتتداخل حتى يصير السطر لوحة واحدة، ونهاياته تمتد وتتشابك مع التشكيل والزخارف. صعوبته مشهورة: كان الخطاط يدرس سنين ولا يُجاز في الثلث إلا بعد أن يعرض لوحته على شيخ الخطاطين. المشهور أن اسمه من سِنّ قلمه التي تعادل ثلث سِنّ قلم الطومار، أكبر الأقلام.",
    bodyEn: "Thuluth is the hand of panels and mosques: its alifs rise like banners, its letters stack and interlace until the line becomes a single painting, and its tails stretch and weave through vowel marks and ornament. Its difficulty is famous: a calligrapher studied for years and was licensed in thuluth only after showing his panel to the master of calligraphers. Its name is widely said to come from its pen nib equalling a third of the ṭūmār pen, the largest of pens.",
    ruleAr: "القاعدة الذهبية: الثلث لا يُستعجل — ارسم الحرف في ذهنك كاملًا قبل ما القلم يلمس الورق.",
    ruleEn: "Golden rule: thuluth is never rushed — draw the letter fully in your mind before the pen touches the paper.",
  },
  {
    id: "diwani-card",
    icon: ScrollText,
    titleAr: "خط الديواني: خط الأسرار الرسمية",
    titleEn: "Diwani: The Hand of Official Secrets",
    bodyAr: "وُلد الديواني في ديوان الدولة العثمانية في القرن السادس عشر ليكون خط الفرمانات والمراسلات بين السلاطين. حروفه منحنية متلاصقة تتداخل كالموج، وفراغاته مليانة نقط وحركات زخرفية — والتشابك ده كان أمنًا مقصودًا: الوثيقة المكتوبة بالديواني يصعب تزويرها أو إضافة كلمة عليها من غير ما يبان. له أخ أصغر وأوضح اسمه «الديواني الجلي» بحروف أكبر للعناوين.",
    bodyEn: "Diwani was born in the Ottoman state's diwan in the 16th century as the hand of firmans and correspondence between sultans. Its letters are curved, packed and interlaced like waves, its gaps filled with decorative dots and marks — and that interlacing was deliberate security: a diwani document is hard to forge or to slip an extra word into unnoticed. It has a bigger, clearer sibling, Jali Diwani, for headings.",
    ruleAr: "القاعدة الذهبية: في الديواني لا ترفع القلم وسط الكلمة — الحروف موجة واحدة متصلة.",
    ruleEn: "Golden rule: in diwani, never lift the pen mid-word — the letters are one connected wave.",
  },
  {
    id: "tools-card",
    icon: PenTool,
    titleAr: "أدوات الخطاط وقواعد التدريب",
    titleEn: "The Calligrapher's Tools & Training Rules",
    bodyAr: "أدوات الخطاط بسيطة: قلم من القصب أو الخيزران يُقطّ طرفه بزاوية (هي اللي بتصنع سُمك الحرف ورفعه)، وحبر، وورق مصقول لا يشرب الحبر. وقواعد التدريب ثابتة من ألف سنة: اكتب على خط أساس مرسوم، ابدأ جسم الحرف قبل نقطه دائمًا، تحرّك من اليمين لليسار بهدوء، وكرّر الحرف الواحد صفحة كاملة قبل ما تنتقل لغيره — فاليد تتعلم بالتكرار قبل العين.",
    bodyEn: "The calligrapher's tools are simple: a reed or bamboo pen whose tip is cut at an angle (that angle is what makes a stroke thick or thin), ink, and burnished paper that does not drink the ink. And the training rules have been fixed for a thousand years: write on a drawn baseline, always draw the letter's body before its dots, move slowly from right to left, and repeat one letter for a whole page before moving on — the hand learns by repetition before the eye does.",
    ruleAr: "القاعدة الذهبية: صفحة كاملة من حرف واحد أحسن من عشرة حروف في سطرين.",
    ruleEn: "Golden rule: a full page of one letter is better than ten letters in two lines.",
  },
];

// ------------------------------------------------------------------
// Guess-the-script bank (خمّن الخط): real short phrases, each
// rendered in one of the four scripts per round.
// ------------------------------------------------------------------
const GUESS_PHRASES: string[] = [
  "العلم نور",
  "اقرأ وتعلّم",
  "الخط العربي",
  "مدرستي جميلة",
  "القاهرة عاصمة مصر",
  "الصبر مفتاح الفرج",
  "خير الكلام ما قل ودل",
  "النيل هبة مصر",
  "الكتاب خير جليس",
  "من جدّ وجد",
];

// ------------------------------------------------------------------
// Final quiz (الاختبار الختامي) — eight questions over the
// whole workshop.
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "مين الخطاط اللي وضع نظام نسب الحروف بالنقطة والألف (الخط المنسوب)؟",
    qEn: "Which calligrapher set down the proportion system of letters measured by the dot and the alif?",
    optionsAr: ["ابن مقلة", "حمد الله الأماسي", "جلال أمين صالح", "ممتاز أفندي"],
    optionsEn: ["Ibn Muqla", "Hamdullah al-Amasi", "Jalal Amin Salih", "Mumtaz Efendi"],
    answer: 0,
    whyAr: "ابن مقلة، الوزير الخطاط في القرن الرابع الهجري، هو صاحب «الخط المنسوب»: قياس كل حرف بالنقطة وبالألف والدائرة.",
    whyEn: "Ibn Muqla, the vizier-calligrapher of the 4th Islamic century, authored “proportioned script”: every letter measured by the dot, the alif and the circle.",
  },
  {
    qAr: "أنهي خط مكتوب بيه المصاحف والكتب المطبوعة غالبًا لحد النهاردة؟",
    qEn: "Which script are printed Qur'ans and books still mostly written in today?",
    optionsAr: ["الديواني", "الرقعة", "النسخ", "الثلث"],
    optionsEn: ["Diwani", "Ruqaa", "Naskh", "Thuluth"],
    answer: 2,
    whyAr: "النسخ: أوضح الخطوط وأسهلها قراءة لساعات طويلة، فاختارته المطابع للكتب والمصاحف.",
    whyEn: "Naskh: the clearest hand and the easiest to read for hours, so printing chose it for books and Qur'ans.",
  },
  {
    qAr: "خط الرقعة بيتميّز بإيه أكتر حاجة؟",
    qEn: "What is ruqaa's most defining trait?",
    optionsAr: ["تراكب الحروف فوق بعضها", "السرعة والبساطة في الكتابة اليومية", "النقط الزخرفية الكتير", "الألفات العالية كالأعلام"],
    optionsEn: ["Letters stacked over one another", "Speed and simplicity for everyday writing", "Lots of decorative dots", "Alifs rising like banners"],
    answer: 1,
    whyAr: "الرقعة صُنع للسرعة: حروف قصيرة بلا زخرفة ولا تشكيل، ونقطه تُكتب شرطةً واحدة.",
    whyEn: "Ruqaa was made for speed: short letters, no ornament or vowel marks, and its dots written as a single dash.",
  },
  {
    qAr: "المشهور إن خط الثلث اتسمّى كده ليه؟",
    qEn: "Why is thuluth widely said to carry its name?",
    optionsAr: ["لأنه ثالث خط ظهر في التاريخ", "لأنه بيُكتب في ثلث الصفحة بس", "لأن سِنّ قلمه تعادل ثلث سِنّ قلم الطومار الأكبر", "لأن حروفه تلات حركات بس"],
    optionsEn: ["It was the third script in history", "It is written in a third of the page only", "Its pen nib equals a third of the great ṭūmār pen's nib", "Its letters are only three strokes"],
    answer: 2,
    whyAr: "المشهور عند الخطاطين أن الاسم من سِنّ القلم: قلم الثلث سِنّه ثلث سِنّ قلم الطومار، أكبر الأقلام.",
    whyEn: "Calligraphers widely hold the name comes from the pen: the thuluth nib is a third of the ṭūmār pen, the largest of pens.",
  },
  {
    qAr: "خط الديواني ظهر أصلًا فين وليه؟",
    qEn: "Where did diwani originally appear, and why?",
    optionsAr: ["في ديوان الدولة العثمانية لكتابة المراسلات الرسمية", "في مدارس الأندلس لتعليم الأطفال", "في مساجد القاهرة للزخرفة بس", "في مطابع بغداد لنشر الكتب"],
    optionsEn: ["In the Ottoman state's diwan, for official correspondence", "In Andalusian schools, for teaching children", "In Cairo's mosques, for decoration only", "In Baghdad's presses, for publishing books"],
    answer: 0,
    whyAr: "الديواني خط الديوان الهمايوني العثماني من القرن السادس عشر، وتشابك حروفه صعّب تزوير الفرمانات والمراسلات.",
    whyEn: "Diwani is the hand of the Ottoman imperial diwan from the 16th century, and its interlaced letters made firmans and letters hard to forge.",
  },
  {
    qAr: "وإنت بتكتب حرف الباء، ترتيب الحركات الصحيح إيه؟",
    qEn: "Writing the letter Ba, what is the correct stroke order?",
    optionsAr: ["النقطة الأول وبعدين الصحن", "الصحن من الشمال لليمين وبعدين النقطة", "الصحن من اليمين لليسار على خط الأساس، وبعدين النقطة تحت", "السنّة اللي في النص وبعدين باقي الحرف"],
    optionsEn: ["The dot first, then the bowl", "The bowl from left to right, then the dot", "The bowl from right to left along the baseline, then the dot below", "The middle tooth, then the rest of the letter"],
    answer: 2,
    whyAr: "العربي يُكتب من اليمين: صحن الباء يبدأ بسَنّة من اليمين ويمشي على خط الأساس، والنقط دائمًا بعد جسم الحرف.",
    whyEn: "Arabic is written from the right: the ba's bowl starts with a tooth on the right and travels the baseline, and dots always come after the body.",
  },
  {
    qAr: "أنهي خط مشهور بتراكب حروفه وتداخلها وبيزيّن المساجد واللوحات؟",
    qEn: "Which script is famous for stacked, interlaced letters and decorates mosques and panels?",
    optionsAr: ["الرقعة", "الثلث", "النسخ", "الديواني الجلي"],
    optionsEn: ["Ruqaa", "Thuluth", "Naskh", "Jali Diwani"],
    answer: 1,
    whyAr: "الثلث: حروف مهيبة تتراكب وتتداخل حتى يصير السطر لوحة — خط عناوين السور وقباب المساجد.",
    whyEn: "Thuluth: majestic letters that stack and interlace until the line is a painting — the hand of surah headings and mosque domes.",
  },
  {
    qAr: "«النقطة» اللي بيقيس بيها الخطاط حروفه شكلها إيه؟",
    qEn: "What shape is the “dot” a calligrapher measures letters with?",
    optionsAr: ["دائرة كاملة", "مربع", "معيّن (◆) من ضغطة القلم المقطوط بزاوية", "مثلث"],
    optionsEn: ["A full circle", "A square", "A rhombus (◆) from one press of the angle-cut pen", "A triangle"],
    answer: 2,
    whyAr: "نقطة القياس معيّنة الشكل لأنها أثر ضغطة واحدة من سِنّ القلم المقطوط بزاوية — وهي وحدة قياس الخط المنسوب.",
    whyEn: "The measuring dot is a rhombus because it is the mark of one press of the angle-cut nib — the unit of proportioned script.",
  },
];

// ------------------------------------------------------------------
// Challenges (التحديات)
// ------------------------------------------------------------------
const CHALLENGES: { id: string; nameAr: string; nameEn: string; hintAr: string; hintEn: string }[] = [
  { id: "c1", nameAr: "قارئ البطاقات", nameEn: "Card Reader", hintAr: "اقرأ بطاقات التعلّم الست كلها — فيها نظام النسب والخطوط الأربعة وأدوات الخطاط.", hintEn: "Read all six learn cards — the proportion system, the four scripts and the calligrapher's tools." },
  { id: "c2", nameAr: "زائر المعرض", nameEn: "Gallery Visitor", hintAr: "افتح الخطوط الأربعة في معرض الخطوط وقارن شكل «العلم نور» في كل خط.", hintEn: "Open all four scripts in the gallery and compare “Knowledge is light” in each hand." },
  { id: "c3", nameAr: "متقن الترتيب", nameEn: "Order Master", hintAr: "خلّص جولة ترتيب الحركات كاملة لثلاثة حروف مختلفة من محطة الحركات.", hintEn: "Finish the full stroke-order tour for three different letters at the stroke station." },
  { id: "c4", nameAr: "يد ثابتة", nameEn: "Steady Hand", hintAr: "هات ٧٠٪ أو أكثر في أي هدف على لوحة التتبّع.", hintEn: "Score 70% or more on any target at the tracing board." },
  { id: "c5", nameAr: "عين خبيرة", nameEn: "Expert Eye", hintAr: "هات ٦ من ٨ أو أكثر في لعبة «خمّن الخط».", hintEn: "Score 6 of 8 or more in the Guess-the-Script game." },
  { id: "c6", nameAr: "خريج الورشة", nameEn: "Workshop Graduate", hintAr: "هات ٦ من ٨ أو أكثر في الاختبار الختامي.", hintEn: "Score 6 of 8 or more in the final quiz." },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "calligraphyworkshop.v1";

interface CalliStore {
  cardsRead: string[];
  scriptsViewed: string[];
  toursDone: string[];
  traceBest: number;
  tracedTargets: string[];
  guessBest: number;
  quizBest: number;
  challengesDone: string[];
  master: boolean;
}

const EMPTY_STORE: CalliStore = {
  cardsRead: [], scriptsViewed: [], toursDone: [], traceBest: 0, tracedTargets: [],
  guessBest: 0, quizBest: 0, challengesDone: [], master: false,
};

function loadStore(): CalliStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<CalliStore>;
    return {
      cardsRead: p.cardsRead ?? [], scriptsViewed: p.scriptsViewed ?? [],
      toursDone: p.toursDone ?? [], traceBest: p.traceBest ?? 0,
      tracedTargets: p.tracedTargets ?? [], guessBest: p.guessBest ?? 0,
      quizBest: p.quizBest ?? 0, challengesDone: p.challengesDone ?? [],
      master: p.master ?? false,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: CalliStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Station 1 — the scripts gallery (معرض الخطوط).
// ------------------------------------------------------------------
function ScriptsGallery({ lang, store, onView }: {
  lang: Lang;
  store: CalliStore;
  onView: (id: string) => void;
}) {
  const [activeId, setActiveId] = useState<string>(SCRIPTS[0]!.id);
  const script = scriptById(activeId);

  useEffect(() => { onView(activeId); }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Eye className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: معرض الخطوط الأربعة", "Station 1: The Gallery of the Four Scripts")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, store.scriptsViewed.length)}/{fmtNum(lang, SCRIPTS.length)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "نفس الجملة — «العلم نور» — مكتوبة بأربعة خطوط عظيمة. اختار خطًا واقرأ قصته وخصائصه، وقارن شكل الجملة من خط لخط. ملحوظة صادقة: خطوط الشاشة دي أقرب تمثيل متاح لكل خط، لكن الثلث والديواني الحقيقيين لا يرسمهما إلا قلم الخطاط.",
          "The same phrase — “Knowledge is light” — written in four great scripts. Pick a script, read its story and features, and compare the phrase's shape from hand to hand. An honest note: these screen fonts are the closest available rendering of each script, but true thuluth and diwani are drawn only by the calligrapher's pen.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SCRIPTS.map((s) => {
          const active = s.id === activeId;
          const viewed = store.scriptsViewed.includes(s.id);
          return (
            <button key={s.id} type="button" onClick={() => setActiveId(s.id)} aria-pressed={active}
              className="flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-sm font-bold transition"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, s.nameAr, s.nameEn)}
              {viewed && <Check className="h-4 w-4" style={{ color: "var(--good)" }} aria-label={L(lang, "اتشاف", "Viewed")} />}
            </button>
          );
        })}
      </div>
      <div key={script.id} className="pop-in mt-3">
        <div className="rounded-2xl border border-line px-4 py-5 text-center" style={{ background: "#fffdf6" }}>
          <p dir="rtl" lang="ar" style={{ fontFamily: script.font, fontSize: script.samplePx, lineHeight: 1.9, color: "#2b2118" }}>
            العلم نور
          </p>
          <p className="mt-1 text-xs font-bold" style={{ color: "#8a7a5c" }}>
            {L(lang, `بخط ${script.nameAr.replace("خط ", "")}`, `In ${script.nameEn}`)}
          </p>
        </div>
        <div className="mt-3 flex flex-col gap-2 text-sm leading-relaxed">
          <p className="text-ink">{L(lang, script.eraAr, script.eraEn)}</p>
          <p className="flex items-start gap-1.5 text-dim">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
            {L(lang, script.featuresAr, script.featuresEn)}
          </p>
          <p className="flex items-start gap-1.5 text-dim">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(lang, script.useAr, script.useEn)}
          </p>
          <p className="flex items-start gap-1.5 text-dim">
            <Feather className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(lang, script.masterAr, script.masterEn)}
          </p>
        </div>
        {/* All four side by side for a direct comparison. */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {SCRIPTS.map((s) => (
            <button key={s.id} type="button" onClick={() => setActiveId(s.id)}
              className="rounded-2xl border-2 px-2 py-3 text-center transition"
              style={{
                borderColor: s.id === activeId ? "var(--accent)" : "var(--border)",
                background: "#fffdf6",
              }}
              aria-label={L(lang, `افتح ${s.nameAr}`, `Open ${s.nameEn}`)}>
              <span dir="rtl" lang="ar" className="block" style={{ fontFamily: s.font, fontSize: 26, lineHeight: 1.8, color: "#2b2118" }}>
                العلم نور
              </span>
              <span className="mt-0.5 block text-xs font-bold" style={{ color: "#8a7a5c" }}>
                {L(lang, s.nameAr, s.nameEn)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — stroke order (ترتيب الحركات). The letter is drawn
// on an SVG stage over its baseline; strokes before the current
// one are solid, the current one sweeps in gold, and the tour
// can play itself or step by hand.
// ------------------------------------------------------------------
function smoothPath(pts: [number, number][]): string {
  if (pts.length === 0) return "";
  const first = pts[0]!;
  let d = `M ${first[0]} ${first[1]}`;
  if (pts.length < 3) {
    for (let i = 1; i < pts.length; i++) d += ` L ${pts[i]![0]} ${pts[i]![1]}`;
    return d;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const n = pts[i + 1]!;
    d += ` Q ${p[0]} ${p[1]} ${(p[0] + n[0]) / 2} ${(p[1] + n[1]) / 2}`;
  }
  const last = pts[pts.length - 1]!;
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

function StrokeOrder({ lang, store, onTourDone }: {
  lang: Lang;
  store: CalliStore;
  onTourDone: (letterId: string) => void;
}) {
  const [letterId, setLetterId] = useState<string>(LETTERS[1]!.id);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const letter = LETTERS.find((x) => x.id === letterId) ?? LETTERS[0]!;
  const total = letter.strokes.length;
  const current = letter.strokes[step];

  const choose = (id: string) => {
    setLetterId(id);
    setStep(0);
    setPlaying(false);
  };

  const advance = (from: number) => {
    if (from + 1 >= total) {
      setPlaying(false);
      onTourDone(letter.id);
      return;
    }
    setStep(from + 1);
  };

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => advance(step), 1700);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, step, letterId]);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Hand className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثانية: ترتيب حركات الحرف", "Station 2: Stroke Order")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, store.toursDone.length)}/{fmtNum(lang, LETTERS.length)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "كل حرف له ترتيب حركات لا يتغيّر: جسم الحرف أولًا والنقط آخرًا، والقلم يمشي من اليمين لليسار. اختار حرفًا وشغّل الجولة أو امشِ خطوة خطوة، واقرأ شرح كل حركة — الخط المتقطع هو خط الأساس اللي الحروف قاعدة عليه.",
          "Every letter has a fixed stroke order: the body first and the dots last, with the pen travelling right to left. Pick a letter and play the tour or step through it, reading each stroke's instruction — the dashed line is the baseline the letters sit on.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {LETTERS.map((x) => {
          const active = x.id === letterId;
          const done = store.toursDone.includes(x.id);
          return (
            <button key={x.id} type="button" onClick={() => choose(x.id)} aria-pressed={active}
              className="flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 font-display text-base font-bold transition"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {x.letter}
              {done && <Check className="h-4 w-4" style={{ color: "var(--good)" }} aria-label={L(lang, "اتخلّصت جولته", "Tour finished")} />}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-col items-center">
        <svg viewBox="0 0 100 100" className="w-full max-w-70" role="img"
          aria-label={L(lang, `رسم حرف ${letter.nameAr} خطوة بخطوة`, `Step-by-step drawing of ${letter.nameEn}`)}>
          <line x1="4" y1="78" x2="96" y2="78" stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3 2.4" />
          {letter.strokes.map((s, i) => {
            const state = i < step ? "done" : i === step ? "current" : "todo";
            const color = state === "done" ? "var(--accent)" : state === "current" ? "var(--gold)" : "var(--border)";
            if (s.kind === "dots") {
              return (
                <g key={i} opacity={state === "todo" ? 0.45 : 1}>
                  {s.pts.map(([x, y], j) => (
                    <circle key={j} cx={x} cy={y} r="2.7" fill={color}
                      className={state === "current" ? "anim-dot-pop" : undefined} />
                  ))}
                </g>
              );
            }
            return (
              <path key={`${letter.id}-${i}-${state === "current" ? step : "static"}`}
                d={smoothPath(s.pts)} fill="none" stroke={color}
                strokeWidth={state === "current" ? 3.6 : 3.1}
                strokeLinecap="round" strokeLinejoin="round"
                pathLength={state === "current" ? 100 : undefined}
                className={state === "current" ? "anim-draw-stroke" : undefined}
                opacity={state === "todo" ? 0.5 : 1} />
            );
          })}
          {letter.strokes.map((s, i) => {
            const p = s.pts[0];
            if (!p) return null;
            const state = i < step ? "done" : i === step ? "current" : "todo";
            return (
              <g key={`badge-${i}`}>
                <circle cx={p[0]} cy={p[1]} r="4.4"
                  fill={state === "done" ? "var(--accent)" : state === "current" ? "var(--gold)" : "var(--surface-2)"}
                  stroke="var(--surface)" strokeWidth="1" />
                <text x={p[0]} y={p[1] + 2.6} textAnchor="middle" fontSize="6.4" fontWeight="800"
                  fill={state === "todo" ? "var(--dim)" : "#fff"}>
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="mt-1 font-display text-sm font-bold text-ink">
          {L(lang, `حرف ${letter.nameAr} — الحركة ${fmtNum(lang, step + 1)} من ${fmtNum(lang, total)}`,
            `${letter.nameEn} — stroke ${step + 1} of ${total}`)}
        </p>
        {current && (
          <p key={`${letter.id}-${step}`} className="pop-in mt-1 max-w-md text-center text-sm leading-relaxed text-dim" role="status">
            {L(lang, current.labelAr, current.labelEn)}
          </p>
        )}
        <div className="mt-3 grid w-full max-w-md grid-cols-3 gap-2">
          <button type="button" disabled={step === 0}
            onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-line px-2 font-display text-sm font-bold text-ink disabled:opacity-40">
            {lang === "ar" ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {L(lang, "اللي قبلها", "Previous")}
          </button>
          <button type="button" onClick={() => {
            if (step + 1 >= total && !playing) { setStep(0); setPlaying(true); return; }
            setPlaying((p) => !p);
          }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-accent px-2 font-display text-sm font-bold text-white">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? L(lang, "وقّف", "Pause") : step + 1 >= total ? L(lang, "عيد الجولة", "Replay") : L(lang, "شغّل", "Play")}
          </button>
          <button type="button"
            onClick={() => { setPlaying(false); advance(step); }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-line px-2 font-display text-sm font-bold text-ink">
            {step + 1 >= total ? L(lang, "إنهاء الجولة", "Finish tour") : L(lang, "اللي بعدها", "Next")}
            {lang === "ar" ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
        {store.toursDone.includes(letter.id) && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--good)" }} role="status">
            <Check className="h-4 w-4" /> {L(lang, "خلّصت جولة الحرف ده", "You finished this letter's tour")}
          </p>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — the tracing board (لوحة التتبّع). A canvas of
// ruled practice paper: the chosen letter or word is printed
// faintly in the chosen script, the student traces over it with
// finger or mouse, and «قيّم» measures the result honestly —
// guide coverage (how much of the letter the ink reached) and
// stray ink (how much ink landed outside the letter).
// ------------------------------------------------------------------
const CW = 660;
const CH = 420;
const TEXT_Y = 218;

type Pt = { x: number; y: number };

function fitFontPx(ctx: CanvasRenderingContext2D, text: string, family: string, maxW: number): number {
  let px = 190;
  while (px > 34) {
    ctx.font = `700 ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    px -= 6;
  }
  return px;
}

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  return c;
}

/** A fattened copy of a mask canvas, so near-misses still count. */
function dilated(src: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const out = makeCanvas();
  const ctx = out.getContext("2d");
  if (!ctx) return out;
  const d = Math.round(r * 0.7);
  const offsets: [number, number][] = [
    [0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [d, d], [d, -d], [-d, d], [-d, -d],
  ];
  for (const [dx, dy] of offsets) ctx.drawImage(src, dx, dy);
  return out;
}

function drawStrokesOn(ctx: CanvasRenderingContext2D, strokes: Pt[][]) {
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of strokes) {
    if (s.length === 0) continue;
    ctx.beginPath();
    const p0 = s[0]!;
    ctx.moveTo(p0.x, p0.y);
    if (s.length === 1) ctx.lineTo(p0.x + 0.1, p0.y + 0.1);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i]!.x, s[i]!.y);
    ctx.stroke();
  }
}

function scoreTrace(text: string, family: string, strokes: Pt[][]): number {
  const guide = makeCanvas();
  const g = guide.getContext("2d");
  if (!g) return 0;
  const px = fitFontPx(g, text, family, CW - 110);
  g.font = `700 ${px}px ${family}`;
  g.fillStyle = "#000";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, CW / 2, TEXT_Y);

  const ink = makeCanvas();
  const ictx = ink.getContext("2d");
  if (!ictx) return 0;
  drawStrokesOn(ictx, strokes);

  const dilInk = dilated(ink, 10).getContext("2d");
  const dilGuide = dilated(guide, 10).getContext("2d");
  if (!dilInk || !dilGuide) return 0;
  const gd = g.getImageData(0, 0, CW, CH).data;
  const id = ictx.getImageData(0, 0, CW, CH).data;
  const dd = dilInk.getImageData(0, 0, CW, CH).data;
  const dg = dilGuide.getImageData(0, 0, CW, CH).data;
  let guidePx = 0, covered = 0, inkPx = 0, stray = 0;
  for (let i = 3; i < gd.length; i += 16) {
    const onGuide = gd[i]! > 90;
    const onInk = id[i]! > 90;
    if (onGuide) {
      guidePx++;
      if (dd[i]! > 90) covered++;
    }
    if (onInk) {
      inkPx++;
      if (dg[i]! <= 90) stray++;
    }
  }
  if (guidePx === 0 || inkPx === 0) return 0;
  const coverage = covered / guidePx;
  const strayRatio = stray / inkPx;
  return Math.max(0, Math.min(100, Math.round(100 * (0.78 * coverage + 0.22 * (1 - strayRatio)))));
}

function TracingBoard({ lang, store, onScore }: {
  lang: Lang;
  store: CalliStore;
  onScore: (targetText: string, score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [scriptId, setScriptId] = useState<string>("ruqaa");
  const [target, setTarget] = useState<string>(TRACE_TARGETS[0]!.text);
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [fontsReady, setFontsReady] = useState(0);
  const script = scriptById(scriptId);

  // Load the calligraphy fonts so the canvas guide uses them,
  // then redraw once they arrive.
  useEffect(() => {
    let alive = true;
    const loads = [
      "700 60px \"Aref Ruqaa\"", "700 60px \"Amiri\"",
      "60px \"Rakkas\"", "600 60px \"Mirza\"",
    ].map((f) => document.fonts.load(f).catch(() => []));
    void Promise.all(loads).then(() => { if (alive) setFontsReady((n) => n + 1); });
    return () => { alive = false; };
  }, []);

  // Redraw paper + guide + ink whenever anything changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Practice paper.
    ctx.fillStyle = "#fffdf6";
    ctx.fillRect(0, 0, CW, CH);
    // Ruled lines: top guide, mid line, the baseline, descender line.
    const lines: { y: number; strong: boolean }[] = [
      { y: 96, strong: false }, { y: 176, strong: false },
      { y: 268, strong: true }, { y: 344, strong: false },
    ];
    for (const ln of lines) {
      ctx.strokeStyle = ln.strong ? "rgba(178, 60, 48, 0.5)" : "rgba(90, 110, 160, 0.28)";
      ctx.lineWidth = ln.strong ? 2 : 1.2;
      ctx.setLineDash(ln.strong ? [] : [7, 6]);
      ctx.beginPath();
      ctx.moveTo(14, ln.y);
      ctx.lineTo(CW - 14, ln.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // The faint guide.
    const px = fitFontPx(ctx, target, script.font, CW - 110);
    ctx.font = `700 ${px}px ${script.font}`;
    ctx.fillStyle = "rgba(122, 96, 48, 0.30)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(target, CW / 2, TEXT_Y);
    // The student's ink.
    ctx.strokeStyle = "#274b73";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of strokes) {
      if (s.length === 0) continue;
      ctx.beginPath();
      const p0 = s[0]!;
      ctx.moveTo(p0.x, p0.y);
      if (s.length === 1) ctx.lineTo(p0.x + 0.1, p0.y + 0.1);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i]!.x, s[i]!.y);
      ctx.stroke();
    }
  }, [target, scriptId, strokes, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const toLocal = (e: ReactPointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CW,
      y: ((e.clientY - rect.top) / rect.height) * CH,
    };
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setScore(null);
    setStrokes((prev) => [...prev, [toLocal(e)]]);
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const p = toLocal(e);
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      next[next.length - 1] = [...next[next.length - 1]!, p];
      return next;
    });
  };
  const onUp = () => { drawingRef.current = false; };

  const pickTarget = (text: string) => {
    setTarget(text);
    setStrokes([]);
    setScore(null);
  };
  const pickScript = (id: string) => {
    setScriptId(id);
    setStrokes([]);
    setScore(null);
  };

  const evaluate = () => {
    if (strokes.length === 0) return;
    const s = scoreTrace(target, script.font, strokes);
    setScore(s);
    onScore(target, s);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Brush className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثالثة: لوحة التتبّع", "Station 3: The Tracing Board")}
        {store.traceBest > 0 && (
          <span className="ms-auto text-sm font-bold text-dim">
            {L(lang, `الأحسن: ${fmtNum(lang, store.traceBest)}٪`, `Best: ${store.traceBest}%`)}
          </span>
        )}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "اختار خطًا وحرفًا أو كلمة، واكتب بإصبعك أو الفأرة فوق الدليل الباهت على ورق التدريب المسطّر — الخط الأحمر هو خط الأساس. وبعد ما تخلّص اضغط «قيّم كتابتي»: الدرجة بتقيس كام من الحرف غطّاه حبرك، وكام من حبرك طلع برّه الحرف.",
          "Pick a script and a letter or word, and write with your finger or mouse over the faint guide on the ruled practice paper — the red line is the baseline. When you finish, press “Grade my writing”: the score measures how much of the letter your ink covered, and how much of your ink strayed outside it.")}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-dim">{L(lang, "الخط:", "Script:")}</span>
        {SCRIPTS.map((s) => {
          const active = s.id === scriptId;
          return (
            <button key={s.id} type="button" onClick={() => pickScript(s.id)} aria-pressed={active}
              className="min-h-9 rounded-full border-2 px-3 py-1 text-sm font-bold transition"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, s.nameAr, s.nameEn)}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-dim">{L(lang, "الهدف:", "Target:")}</span>
        {TRACE_TARGETS.map((tg) => {
          const active = tg.text === target;
          const traced = store.tracedTargets.includes(tg.text);
          return (
            <button key={tg.text} type="button" onClick={() => pickTarget(tg.text)} aria-pressed={active}
              aria-label={L(lang, tg.labelAr, tg.labelEn)}
              className="flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 font-display text-base font-bold transition"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {tg.text}
              {traced && <Check className="h-4 w-4" style={{ color: "var(--good)" }} aria-label={L(lang, "اتتبّع بنجاح", "Traced well")} />}
            </button>
          );
        })}
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border-2 border-line">
        <canvas ref={canvasRef} width={CW} height={CH}
          className="block h-auto w-full"
          style={{ touchAction: "none", background: "#fffdf6" }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          aria-label={L(lang, `لوحة تتبّع حرف أو كلمة ${target} بخط ${script.nameAr}`, `Tracing board for ${target} in ${script.nameEn}`)} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" disabled={strokes.length === 0}
          onClick={() => { setStrokes((p) => p.slice(0, -1)); setScore(null); }}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-line px-2 font-display text-sm font-bold text-ink disabled:opacity-40">
          <Undo2 className="h-4 w-4" /> {L(lang, "تراجع", "Undo")}
        </button>
        <button type="button" disabled={strokes.length === 0}
          onClick={() => { setStrokes([]); setScore(null); }}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-line px-2 font-display text-sm font-bold text-ink disabled:opacity-40">
          <Eraser className="h-4 w-4" /> {L(lang, "امسح", "Clear")}
        </button>
        <button type="button" disabled={strokes.length === 0} onClick={evaluate}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-accent px-2 font-display text-sm font-bold text-white disabled:opacity-40">
          <Target className="h-4 w-4" /> {L(lang, "قيّم كتابتي", "Grade me")}
        </button>
      </div>

      {score !== null && (
        <div className="pop-in mt-3 rounded-2xl border border-line bg-bg px-4 py-3 text-center" role="status">
          <p className="font-display text-2xl font-black" style={{ color: score >= 70 ? "var(--good)" : score >= 45 ? "var(--gold)" : "var(--bad)" }}>
            {fmtNum(lang, score)}٪
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {score >= 85
              ? L(lang, "يد خطّاط! غطّيت الحرف كله تقريبًا من غير ما تطلع برّه — جرّب هدفًا أصعب أو خطًا تاني.", "A calligrapher's hand! You covered nearly the whole letter without straying — try a harder target or another script.")
              : score >= 70
                ? L(lang, "شغل جميل — قريب جدًا من الدليل. كرّر نفس الهدف مرة كمان وخلّي إيدك أهدى عند المنحنيات.", "Beautiful work — very close to the guide. Repeat the same target once more and slow down at the curves.")
                : score >= 45
                  ? L(lang, "بداية طيبة. ركّز على الأماكن اللي حبرك ما وصلش لها، وامشِ على الدليل ببطء — الخطاطون بيقولوا: البطء نصف الجمال.", "A good start. Focus on the spots your ink missed, and follow the guide slowly — calligraphers say slowness is half of beauty.")
                  : L(lang, "لسه بنسخّن! شغّل جولة ترتيب الحركات للحرف ده الأول، وبعدين ارجع تتبّعه وانت عارف القلم بيمشي إزاي.", "Still warming up! Play this letter's stroke-order tour first, then come back and trace it knowing how the pen travels.")}
          </p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — guess the script (خمّن الخط). Eight phrases, each
// rendered in one of the four scripts; name the script from its
// shapes. The four scripts rotate evenly through the rounds.
// ------------------------------------------------------------------
interface GuessRound { phrase: string; scriptId: string; order: number[] }

function GuessScript({ lang, best, onFinished }: {
  lang: Lang;
  best: number;
  onFinished: (correct: number) => void;
}) {
  const [rounds, setRounds] = useState<GuessRound[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = rounds?.[idx];
  const currentScript = current ? scriptById(current.scriptId) : null;

  const start = () => {
    const phrases = shuffle(GUESS_PHRASES).slice(0, 8);
    const scriptSeq = shuffle([0, 1, 2, 3, 0, 1, 2, 3]);
    setRounds(phrases.map((phrase, i) => ({
      phrase,
      scriptId: SCRIPTS[scriptSeq[i] ?? 0]!.id,
      order: shuffle(SCRIPTS.map((_, j) => j)),
    })));
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setFinished(false);
  };

  const pick = (scriptIdx: number) => {
    if (picked !== null || !current) return;
    setPicked(scriptIdx);
    if (SCRIPTS[scriptIdx]?.id === current.scriptId) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (!rounds) return;
    if (idx + 1 >= rounds.length) {
      setFinished(true);
      onFinished(correct);
      return;
    }
    setIdx(idx + 1);
    setPicked(null);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Eye className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الرابعة: خمّن الخط", "Station 4: Guess the Script")}
        {rounds && !finished && (
          <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, rounds.length)}</span>
        )}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "جملة مكتوبة قدامك — بأي خط؟ دور على العلامات: وضوح النسخ وبساطة الرقعة وهيبة الثلث المتراكبة وتموّج الديواني المتشابك.",
          "A written phrase in front of you — in which script? Hunt the signs: naskh's clarity, ruqaa's simplicity, thuluth's stacked majesty and diwani's interlaced waves.")}
      </p>

      {!rounds && (
        <div className="mt-3">
          {best > 0 && (
            <p className="mb-2 text-sm font-bold text-dim">
              {L(lang, `أحسن نتيجة: ${fmtNum(lang, best)}/${fmtNum(lang, 8)}`, `Best score: ${best}/8`)}
            </p>
          )}
          <button type="button" onClick={start}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ اللعب", "Start playing")}
          </button>
        </div>
      )}

      {rounds && finished && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, rounds.length)}`, `You scored ${correct} of ${rounds.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {correct >= 6
              ? L(lang, "عين خبيرة — بقيت تفرّق الخطوط من شكلها!", "An expert eye — you can tell the scripts apart by shape alone!")
              : L(lang, "ارجع لمعرض الخطوط وقارن الجمل الأربع جنب بعض، وحاول تاني.", "Go back to the gallery, compare the four phrases side by side, and try again.")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={start}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display font-bold text-ink">
              <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
            </button>
            <button type="button" onClick={() => setRounds(null)}
              className="min-h-12 rounded-2xl bg-accent px-3 font-display font-bold text-white">
              {L(lang, "رجوع للمحطة", "Back to the station")}
            </button>
          </div>
        </div>
      )}

      {rounds && !finished && current && currentScript && (
        <div key={idx} className="pop-in mt-3">
          <div className="rounded-2xl border border-line px-4 py-5 text-center" style={{ background: "#fffdf6" }}>
            <p dir="rtl" lang="ar" style={{ fontFamily: currentScript.font, fontSize: 38, lineHeight: 1.9, color: "#2b2118" }}>
              {current.phrase}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {current.order.map((scriptIdx) => {
              const s = SCRIPTS[scriptIdx]!;
              const isPicked = picked === scriptIdx;
              const isAnswer = s.id === current.scriptId;
              const revealed = picked !== null;
              return (
                <button key={s.id} type="button" disabled={revealed} onClick={() => pick(scriptIdx)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 font-display text-base font-bold transition"
                  style={{
                    borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                    color: "var(--text)",
                  }}>
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {L(lang, s.nameAr, s.nameEn)}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="text-sm leading-relaxed text-dim" role="status">
                {L(lang, `ده خط ${currentScript.nameAr.replace("خط ", "")}: ${currentScript.featuresAr}`,
                  `This is ${currentScript.nameEn}: ${currentScript.featuresEn}`)}
              </p>
              <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= rounds.length ? L(lang, "النتيجة", "See the result") : L(lang, "الجولة اللي بعدها", "Next round")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "calligraphy").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "calligraphy", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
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
      if (token && correct > 0) recordM.mutate({ correct, durationSec: Math.max(1, elapsed) });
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
          {L(lang, "٨ أسئلة من كل اللي اتعلمته هنا — ابن مقلة ونظام النسب والخطوط الأربعة وترتيب حركات الحروف — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "8 questions from everything you learned here — Ibn Muqla and the proportion system, the four scripts and stroke order — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { setElapsed(0); setStarted(true); }}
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
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)}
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
export function CalligraphyWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<CalliStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<string | null>(null);

  const withMaster = (s: CalliStore): CalliStore => ({
    ...s,
    master: s.challengesDone.length >= CHALLENGES.length,
  });

  const update = (patch: Partial<CalliStore>) => {
    setStore((prev) => {
      const next = withMaster({ ...prev, ...patch });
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

  // Auto challenges: cards read (c1) and gallery complete (c2).
  useEffect(() => {
    if (store.cardsRead.length >= CARDS.length) markDone("c1");
    if (store.scriptsViewed.length >= SCRIPTS.length) markDone("c2");
    if (store.toursDone.length >= 3) markDone("c3");
    if (store.traceBest >= 70) markDone("c4");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.cardsRead.length, store.scriptsViewed.length, store.toursDone.length, store.traceBest]);

  const progressPct = Math.round((store.challengesDone.length / CHALLENGES.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <PenTool className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الخط العربي", "The Arabic Calligraphy Workshop")}</span>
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
            {L(lang, "الخط العربي هو المكان اللي اللغة فيه بتتحول لرسم: نفس الحروف اتكتبت ألف سنة بالنسخ خط الكتب، وبالرقعة خط كل يوم، وبالثلث ملك الخطوط، وبالديواني خط المراسلات الرسمية. في الورشة دي هتقارن الخطوط الأربعة على نفس الجملة، وتفكك عشرة حروف حركةً حركة بترتيب القلم الحقيقي، وتتدرّب على لوحة تتبّع حقيقية بتقيس كتابتك، وتدرّب عينك على تمييز الخطوط — مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي بنقاط حقيقية، وخلّص التحديات كلها واكسب شارة «الخطّاط الصغير».",
              "Arabic calligraphy is where the language becomes drawing: the same letters have been written for a thousand years in naskh, the book hand; ruqaa, the everyday hand; thuluth, the king of scripts; and diwani, the hand of official correspondence. In this workshop you will compare the four scripts on the same phrase, take ten letters apart stroke by stroke in the pen's real order, train on a real tracing board that measures your writing, and train your eye to tell the scripts apart — with 6 learn cards, 6 challenges and a points-paying final quiz. Finish every challenge and earn the “Young Calligrapher” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة الخطّاط الصغير — كسبتها!", "Young Calligrapher badge — earned!")}</>
                  : <><PenTool className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة الخطّاط الصغير", "Your road to the Young Calligrapher badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة الخطّاط الصغير", "Young Calligrapher badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · خطوط المعرض: ${fmtNum(lang, store.scriptsViewed.length)}/${fmtNum(lang, SCRIPTS.length)} · جولات الحركات: ${fmtNum(lang, store.toursDone.length)}/${fmtNum(lang, LETTERS.length)} · أهداف اتتبّعت كويس: ${fmtNum(lang, store.tracedTargets.length)}/${fmtNum(lang, TRACE_TARGETS.length)} · أحسن تتبّع: ${fmtNum(lang, store.traceBest)}٪ · أحسن تخمين: ${fmtNum(lang, store.guessBest)}/${fmtNum(lang, 8)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)}`,
                `Challenges: ${store.challengesDone.length}/${CHALLENGES.length} · gallery scripts: ${store.scriptsViewed.length}/${SCRIPTS.length} · stroke tours: ${store.toursDone.length}/${LETTERS.length} · targets traced well: ${store.tracedTargets.length}/${TRACE_TARGETS.length} · best tracing: ${store.traceBest}% · best guessing: ${store.guessBest}/8 · best quiz: ${store.quizBest}/${QUIZ.length}`)}
            </p>
          </div>
        </section>

        {/* challenges board */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Gauge className="h-5 w-5 text-accent" />
            {L(lang, "تحديات الورشة الستة", "The Workshop's Six Challenges")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CHALLENGES.map((c) => {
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
                </div>
              );
            })}
          </div>
        </section>

        <ScriptsGallery lang={lang} store={store} onView={(id) => {
          setStore((prev) => {
            if (prev.scriptsViewed.includes(id)) return prev;
            const next = withMaster({ ...prev, scriptsViewed: [...prev.scriptsViewed, id] });
            saveStore(next);
            return next;
          });
        }} />

        <StrokeOrder lang={lang} store={store} onTourDone={(letterId) => {
          setStore((prev) => {
            if (prev.toursDone.includes(letterId)) return prev;
            const next = withMaster({ ...prev, toursDone: [...prev.toursDone, letterId] });
            saveStore(next);
            return next;
          });
        }} />

        <TracingBoard lang={lang} store={store} onScore={(targetText, s) => {
          setStore((prev) => {
            const traced = s >= 60 && !prev.tracedTargets.includes(targetText)
              ? [...prev.tracedTargets, targetText]
              : prev.tracedTargets;
            const next = withMaster({
              ...prev,
              traceBest: Math.max(prev.traceBest, s),
              tracedTargets: traced,
            });
            saveStore(next);
            return next;
          });
        }} />

        <GuessScript lang={lang} best={store.guessBest} onFinished={(correct) => {
          if (correct > store.guessBest) update({ guessBest: correct });
          if (correct >= 6) markDone("c5");
        }} />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم الخط العربي", "Arabic Calligraphy Learn Cards")}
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
          if (correct >= 6) markDone("c6");
        }} />
      </div>
    </main>
  );
}
