// مطبخ الكيمياء — Chemistry Kitchen.
//
// Safe food science the student runs with their own choices:
//   1) تخمير العجينة — living yeast turns sugar into carbon
//      dioxide bubbles that raise dough. Water temperature,
//      sugar (yeast food) and waiting time drive an honest
//      activity model: cold water only wakes the yeast slowly,
//      warm water around body temperature works best, and water
//      that is too hot kills the yeast so the dough never rises.
//   2) إذابة السكر — sugar dissolving in 100 ml of water.
//      Temperature changes the real solubility limit (about
//      200 g at 20°C, rising with heat), while stirring and
//      crystal size change only the SPEED, never the limit —
//      the difference between dissolving faster and dissolving
//      more is the lesson. Past the limit the extra sugar stays
//      as crystals: a saturated solution.
//   3) ألوان الحمض والقلوي — red-cabbage indicator. Its purple
//      pigment (anthocyanin) changes structure — and colour —
//      with acidity: pink/red in acids, purple when neutral,
//      blue then green in alkalis. The student tests a lemon,
//      vinegar, water, baking-soda solution and soap solution,
//      reads the pH scale, then identifies a mystery liquid
//      from its colour alone.
// A science tab explains the six ideas behind the bench
// (fermentation, temperature & enzymes, dissolving, saturation,
// indicators, kitchen safety) and a 6-question quiz closes the
// screen. Client-only, no server action, no fetched data: all
// content is standard school food-science written for the
// platform. Progress (finished stations + best quiz) is kept on
// the device, like the sibling lab features. (Sixth of the
// seven newly chosen features, 2026-12-05.)

import { useEffect, useRef, useState } from "react";
import {
  Beaker, Check, ChefHat, ChevronLeft, ChevronRight, Citrus, Droplets,
  Eye, FlaskConical, Lightbulb, Moon, Play, RotateCcw, ShieldCheck,
  Sparkles, Sun, Thermometer, Timer, Trophy, Wheat, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ------------------------------------------------------------------
// Stations
// ------------------------------------------------------------------
type StationId = "yeast" | "sugar" | "color";
const STATIONS: { id: StationId; icon: typeof Wheat; color: string; titleAr: string; titleEn: string; goalAr: string; goalEn: string }[] = [
  {
    id: "yeast", icon: Wheat, color: "#b97e10",
    titleAr: "تخمير العجينة بالخميرة", titleEn: "Yeast Dough Fermentation",
    goalAr: "التحدي: اخبز عجينة ترتفع ٦٥٪ على الأقل من غير ما تموّت الخميرة.",
    goalEn: "Challenge: raise a dough by at least 65% without killing the yeast.",
  },
  {
    id: "sugar", icon: Droplets, color: "#2563eb",
    titleAr: "إذابة السكر والتشبّع", titleEn: "Dissolving Sugar & Saturation",
    goalAr: "التحدي: ذوّب ٢٤٠ جم سكر بالكامل في ١٠٠ مل ماء — من غير ما يفضل أي بلّورات.",
    goalEn: "Challenge: dissolve a full 240 g of sugar in 100 ml of water — no crystals left.",
  },
  {
    id: "color", icon: Citrus, color: "#7c4dbd",
    titleAr: "كاشف الكرنب: ألوان الحمض والقلوي", titleEn: "Cabbage Indicator: Acid & Alkali Colours",
    goalAr: "التحدي: اختبر سائلًا حمضيًا ومتعادلًا وقلويًا، وبعدين اعرف السائل الغامض من لونه.",
    goalEn: "Challenge: test an acid, a neutral and an alkali liquid, then identify the mystery liquid by its colour.",
  },
];

// ------------------------------------------------------------------
// Science concepts
// ------------------------------------------------------------------
interface Concept {
  id: string; color: string; icon: typeof Wheat;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  keyAr: string; keyEn: string;
  exampleAr: string; exampleEn: string;
}
const CONCEPTS: Concept[] = [
  {
    id: "fermentation", color: "#b97e10", icon: Wheat,
    titleAr: "التخمير — الخميرة كائن حي جائع", titleEn: "Fermentation — Yeast Is a Hungry Living Thing",
    bodyAr: "الخميرة فطر مجهري حي. لما تلاقي سكر وماء دافئ، بتاكل السكر وبتطلّع غاز ثاني أكسيد الكربون وكحولًا بكمية صغيرة (بيتبخر في الفرن). فقاعات الغاز بتتحبس في شبكة الجلوتين بتاعة الدقيق فتنفخ العجينة وتكبر — ده هو «ارتفاع» العجينة، وده نفس سرّ فقاعات الخبز من جوه.",
    bodyEn: "Yeast is a living microscopic fungus. When it finds sugar and warm water it eats the sugar and releases carbon-dioxide gas (plus a little alcohol, which evaporates in the oven). The gas bubbles get trapped in the flour's gluten net, inflating the dough — that is the dough “rising”, and the same secret behind the holes inside bread.",
    keyAr: "سكر + خميرة حية + دفء ← غاز CO₂ ← عجينة مرتفعة", keyEn: "Sugar + living yeast + warmth → CO₂ gas → risen dough",
    exampleAr: "من غير سكر خالص الخميرة بتشتغل ببطء شديد (بتاكل سكريات الدقيق القليلة)، وبملعقة أو اتنين سكر بتسرع جدًا — جرّب بنفسك في محطة التخمير!",
    exampleEn: "With no sugar at all the yeast works very slowly (it nibbles the flour's own few sugars); with a spoon or two of sugar it speeds right up — try it yourself in the fermentation station!",
  },
  {
    id: "temperature", color: "#c25e2e", icon: Thermometer,
    titleAr: "الحرارة والإنزيمات — منطقة الراحة", titleEn: "Temperature & Enzymes — The Comfort Zone",
    bodyAr: "شغل الخميرة بيتعمل بإنزيمات، والإنزيمات ليها منطقة حرارة مريحة: في البرد بتشتغل ببطء شديد (عشان كده العجينة بتتخمر ببطء في التلاجة)، وفي الدفء حوالين ٣٥–٤٠° بتشتغل بأقصى سرعة، ولو الماء سخن قوي (فوق ٥٠°) الإنزيمات بتتدمر والخميرة بتموت — ومفيش حاجة هترجعها تشتغل تاني.",
    bodyEn: "Yeast works through enzymes, and enzymes have a comfort zone: in the cold they crawl (which is why dough ferments slowly in the fridge), around 35–40°C warmth they work at full speed, and in water that is too hot (above 50°) the enzymes are destroyed and the yeast dies — and nothing can bring it back to work.",
    keyAr: "برد = بطء · ٣٥–٤٠° = أقصى نشاط · فوق ٥٠° = موت الخميرة", keyEn: "Cold = slow · 35–40° = peak activity · above 50° = dead yeast",
    exampleAr: "الخبّازين بيقيسوا ماء العجن على معصمهم: دافئ مريح زي ماء الاستحمام، مش سخن يلسع. «دافئ» عند الخميرة معناها حرارة الجسم تقريبًا.",
    exampleEn: "Bakers test dough water on their wrist: comfortably warm like bath water, never stinging hot. For yeast, “warm” means about body temperature.",
  },
  {
    id: "dissolving", color: "#2563eb", icon: Droplets,
    titleAr: "الإذابة — انتشار مش انصهار", titleEn: "Dissolving — Spreading Out, Not Melting",
    bodyAr: "لما السكر «يدوب» في الماء هو مش بيتحول لسائل: بلّوراته بتتفكك لجزيئات صغيرة جدًا بتتوزع بين جزيئات الماء وبتختفي عن العين، لكنها موجودة — والدليل إنك بتدوق الحلاوة في كل نقطة من الكوباية. الإذابة تغيّر فيزيائي: لو بخّرت الماء هيرجعلك السكر زي ما كان.",
    bodyEn: "When sugar “dissolves” in water it does not turn into a liquid: its crystals break apart into tiny particles that spread out among the water molecules and vanish from sight — but they are still there, as the sweetness in every sip proves. Dissolving is a physical change: evaporate the water and you get your sugar back, unchanged.",
    keyAr: "مذاب + مذيب = محلول · الإذابة تغيّر فيزيائي", keyEn: "Solute + solvent = solution · dissolving is a physical change",
    exampleAr: "السكر «الدايب» في الشاي موجود في كل رشفة بنفس الحلاوة — لو كان انصهر واختفى فعلًا، ماكانش هيبقى ليه طعم!",
    exampleEn: "The “dissolved” sugar in tea is present in every sip with the same sweetness — if it had truly melted away, there would be no taste at all!",
  },
  {
    id: "saturation", color: "#0e6b5c", icon: Beaker,
    titleAr: "التشبّع — لكل كوباية حدّ أقصى", titleEn: "Saturation — Every Cup Has a Limit",
    bodyAr: "الماء يقدر يستوعب كمية محدودة من السكر: في ١٠٠ مل ماء عند ٢٠° حوالي ٢٠٠ جم بس. بعد الحد ده أي سكر زيادة بيقع في القاع ويفضل بلّورات مهما قلّبت — المحلول بقى «مشبّعًا». سخن الماء والحد بيزيد (عند ٨٠° حوالي ٣٦٠ جم)، والتقليب أو تكسير البلّورات بيوصّلك للحد أسرع لكنه مش بيرفع الحد نفسه.",
    bodyEn: "Water can hold only a limited amount of sugar: in 100 ml at 20°C, about 200 g. Past that limit, extra sugar falls to the bottom and stays as crystals no matter how much you stir — the solution is “saturated”. Heat the water and the limit rises (about 360 g at 80°C); stirring or crushing the crystals gets you to the limit faster but never raises the limit itself.",
    keyAr: "الحرارة بترفع الحدّ · التقليب بيسرّع الوصول بس", keyEn: "Heat raises the limit · stirring only speeds the journey",
    exampleAr: "عشان كده الشربات بتتعمل على النار: الماء السخن بيذوّب سكر أكتر بكتير من البارد، ولما يبرد المحلول المشبّع ممكن يبدأ يبلّور السكر الزيادة.",
    exampleEn: "That is why syrup is made on the stove: hot water dissolves far more sugar than cold, and when a saturated solution cools, the extra sugar can start crystallising out.",
  },
  {
    id: "indicator", color: "#7c4dbd", icon: FlaskConical,
    titleAr: "الكاشف — صبغة بتغيّر شكلها", titleEn: "The Indicator — A Pigment That Changes Shape",
    bodyAr: "عصير الكرنب الأحمر فيه صبغة اسمها الأنثوسيانين، لونها الطبيعي بنفسجي. جزيء الصبغة بيغيّر شكله على حسب حمضية اللي حواليه: في الحمض بيبقى وردي/أحمر، وفي المتعادل بنفسجي، وفي القلوي أزرق وبعدين أخضر. الكاشف مش بيغيّر السائل — هو بس «بيقرأ» حمضيته وبيعرضها كلون. مقياس الحمضية pH بيروح من صفر (حمض قوي) لـ١٤ (قلوي قوي) و٧ في النص متعادل.",
    bodyEn: "Red-cabbage juice holds a pigment called anthocyanin, naturally purple. The pigment molecule changes its shape according to the acidity around it: in an acid it turns pink/red, in a neutral liquid it stays purple, and in an alkali it goes blue, then green. The indicator does not change the liquid — it only “reads” its acidity and displays it as a colour. The pH scale runs from 0 (strong acid) to 14 (strong alkali), with 7 neutral in the middle.",
    keyAr: "حمض = وردي · متعادل = بنفسجي · قلوي = أزرق/أخضر", keyEn: "Acid = pink · Neutral = purple · Alkali = blue/green",
    exampleAr: "نفس الصبغة هي اللي بتلوّن الكرنب الأحمر والعنب والتوت — وعشان كده سلطة الكرنب بالخلّ (حمض) لونها بيفتح للوردي!",
    exampleEn: "The same pigment colours red cabbage, grapes and berries — which is why cabbage salad with vinegar (an acid) brightens toward pink!",
  },
  {
    id: "safety", color: "#178a50", icon: ShieldCheck,
    titleAr: "أمان المطبخ — عالم نظيف وآمن", titleEn: "Kitchen Safety — A Clean, Safe Scientist",
    bodyAr: "تجارب المطبخ آمنة لأن موادها أكل وشرب عادي، لكن العالم الحقيقي بيشتغل بقواعد: اغسل إيديك قبل وبعد، ما تدوقش أي تجربة بعد ما دخلت مرحلة الاختبار، الماء السخن والفرن مع كبير دايمًا، ونضّف مكانك أول ما تخلص. وأهم قاعدة: مواد التنظيف والكيماويات مش أكل — ما تتجرّبش ولا تتخلط أبدًا، وتجاربنا هنا بمواد مطبخ معروفة بس.",
    bodyEn: "Kitchen experiments are safe because their materials are ordinary food and drink, but a real scientist works by rules: wash your hands before and after, never taste an experiment once it has reached the testing stage, hot water and ovens are always with an adult, and clean your bench when you finish. And the most important rule: cleaning products and chemicals are NOT food — never experiment with them or mix them; our bench uses known kitchen materials only.",
    keyAr: "إيدين نضيفة · مفيش تذوّق للتجارب · الماء السخن مع كبير", keyEn: "Clean hands · no tasting experiments · hot water with an adult",
    exampleAr: "حتى في محطاتنا الافتراضية هتلاقي تنبيه الأمان تحت كل تجربة — لأنه جزء من العلم نفسه، مش كلام زيادة.",
    exampleEn: "Even in our virtual stations you will find the safety note under every experiment — because safety is part of the science itself, not an extra.",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "إيه الغاز اللي الخميرة بتطلّعه وبيخلي العجينة ترتفع؟",
    qEn: "Which gas does yeast release that makes dough rise?",
    optionsAr: ["الأكسجين", "ثاني أكسيد الكربون", "الهيدروجين", "النيتروجين"],
    optionsEn: ["Oxygen", "Carbon dioxide", "Hydrogen", "Nitrogen"],
    answer: 1,
    whyAr: "الخميرة بتاكل السكر وبتطلّع ثاني أكسيد الكربون، وفقاعاته بتتحبس في العجينة فتنفخها وتكبر.",
    whyEn: "Yeast eats sugar and releases carbon dioxide, whose bubbles get trapped in the dough and inflate it.",
  },
  {
    qAr: "حطيت الخميرة في ماء بيغلي تقريبًا (٩٠°). إيه اللي هيحصل للعجينة؟",
    qEn: "You put the yeast in nearly boiling water (90°). What happens to the dough?",
    optionsAr: ["هترتفع أسرع بكتير", "مش هترتفع — الخميرة ماتت من الحرارة", "هترتفع الضعف", "لونها هيتغير بس"],
    optionsEn: ["It rises much faster", "It never rises — the heat killed the yeast", "It rises twice as much", "Only its colour changes"],
    answer: 1,
    whyAr: "فوق حوالي ٥٠° إنزيمات الخميرة بتتدمر والخميرة بتموت، فمفيش غاز ومفيش ارتفاع — مهما استنيت.",
    whyEn: "Above about 50° the yeast's enzymes are destroyed and the yeast dies, so there is no gas and no rise — however long you wait.",
  },
  {
    qAr: "أحسن حرارة ماء لتنشيط الخميرة حوالين…",
    qEn: "The best water temperature for waking yeast is around…",
    optionsAr: ["٥ درجات (ماء مثلج)", "٢٠ درجة", "٣٥–٤٠ درجة (دافئ زي حرارة الجسم)", "٨٠ درجة"],
    optionsEn: ["5 degrees (iced water)", "20 degrees", "35–40 degrees (warm, like body temperature)", "80 degrees"],
    answer: 2,
    whyAr: "الدفء حوالين حرارة الجسم هو منطقة راحة إنزيمات الخميرة: أسرع نشاط من غير خطر الموت بالحرارة.",
    whyEn: "Warmth around body temperature is the yeast enzymes' comfort zone: peak activity with no risk of heat death.",
  },
  {
    qAr: "فضل عندك بلّورات سكر في قاع الكوباية مهما قلّبت. ده معناه إن المحلول…",
    qEn: "Sugar crystals stay at the bottom of your cup however much you stir. That means the solution is…",
    optionsAr: ["فاضي", "مشبّع — وصل لحدّه الأقصى من السكر", "مغلي", "حمضي"],
    optionsEn: ["Empty", "Saturated — it reached its sugar limit", "Boiling", "Acidic"],
    answer: 1,
    whyAr: "التقليب بيسرّع الإذابة بس مش بيرفع حدّها. المحلول المشبّع مش هيقبل سكر زيادة إلا لو سخنته.",
    whyEn: "Stirring speeds dissolving but never raises its limit. A saturated solution accepts no more sugar unless you heat it.",
  },
  {
    qAr: "إيه اللي بيزوّد فعلًا كمية السكر اللي تقدر تدوب في الماء؟",
    qEn: "What actually increases how much sugar water can dissolve?",
    optionsAr: ["التقليب أسرع", "تسخين الماء", "تكسير البلّورات", "الانتظار أطول"],
    optionsEn: ["Stirring faster", "Heating the water", "Crushing the crystals", "Waiting longer"],
    answer: 1,
    whyAr: "الحرارة بترفع حدّ الذوبان (من ~٢٠٠ جم عند ٢٠° لـ~٣٦٠ جم عند ٨٠° في ١٠٠ مل). التقليب والتكسير والانتظار بيأثروا على السرعة بس.",
    whyEn: "Heat raises the solubility limit (from ~200 g at 20° to ~360 g at 80° per 100 ml). Stirring, crushing and waiting affect only the speed.",
  },
  {
    qAr: "حطيت كاشف الكرنب على عصير ليمون فبقى لونه وردي. الليمون…",
    qEn: "You added cabbage indicator to lemon juice and it turned pink. Lemon juice is…",
    optionsAr: ["قلوي", "متعادل", "حمضي", "مشبّع"],
    optionsEn: ["An alkali", "Neutral", "An acid", "Saturated"],
    answer: 2,
    whyAr: "صبغة الأنثوسيانين في الكرنب بتقلب وردي/أحمر في الأحماض، وبنفسجي في المتعادل، وأزرق/أخضر في القلويات.",
    whyEn: "The anthocyanin pigment in cabbage turns pink/red in acids, stays purple when neutral, and goes blue/green in alkalis.",
  },
];

// ------------------------------------------------------------------
// Progress — device-local, like the sibling simulations.
// ------------------------------------------------------------------
interface Progress { done: string[]; bestQuiz: number }
const KEY = "emtehanak-kitchenchem-v1";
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

// ==================================================================
// Station 1 — yeast fermentation
// ==================================================================
function yeastActivity(temp: number): number {
  if (temp >= 52) return 0; // dead
  if (temp >= 48) return 0.25; // heat-damaged
  const g = Math.exp(-(((temp - 37) ** 2) / (2 * 14 * 14)));
  return Math.max(0.08, g);
}

function YeastStation({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [temp, setTemp] = useState(36);
  const [sugar, setSugar] = useState(2); // teaspoons
  const [minutes, setMinutes] = useState(45);
  const [running, setRunning] = useState(false);
  const [rise, setRise] = useState(0); // displayed rise %
  const [finished, setFinished] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activity = yeastActivity(temp);
  const sugarFactor = sugar <= 0 ? 0.12 : Math.min(1, 0.35 + sugar * 0.22);
  const expectedRise = Math.round(clamp(activity * sugarFactor * (minutes / 60) * 115, 0, 118));
  const dead = temp >= 52;

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const start = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(true);
    setFinished(false);
    setRise(0);
    const target = expectedRise;
    timerRef.current = setInterval(() => {
      setRise((cur) => {
        const next = cur + Math.max(1, target / 22);
        if (next >= target) {
          if (timerRef.current) clearInterval(timerRef.current);
          setRunning(false);
          setFinished(true);
          if (target >= 65) onComplete();
          return target;
        }
        return next;
      });
    }, 110);
  };

  const reset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(false);
    setFinished(false);
    setRise(0);
  };

  const status = dead
    ? { tone: "bad" as const, text: L(lang, "الماء سخن قوي: الخميرة ماتت قبل ما تبدأ. جرّب ماء دافئ حوالين ٣٥–٤٠°.", "The water is too hot: the yeast died before it started. Try warm water around 35–40°.") }
    : !finished && !running
      ? { tone: "info" as const, text: L(lang, "ظبّط حرارة الماء والسكر ووقت الانتظار، وبعدين اضغط «ابدأ التخمير» وشاهد العجينة وهي بتكبر بفقاعات الغاز.", "Set the water temperature, the sugar and the waiting time, then press “Start Fermenting” and watch the dough grow on gas bubbles.") }
      : finished
        ? expectedRise >= 65
          ? { tone: "good" as const, text: L(lang, `نجحت! العجينة ارتفعت ${nf(lang, expectedRise)}٪ — فقاعات ثاني أكسيد الكربون نفخت شبكة الجلوتين زي البالونة. تحدي المحطة اتحقق ✓`, `Success! The dough rose ${expectedRise}% — carbon-dioxide bubbles inflated the gluten net like a balloon. Station challenge complete ✓`) }
          : sugar <= 0
            ? { tone: "warn" as const, text: L(lang, `ارتفاع ضعيف (${nf(lang, expectedRise)}٪): الخميرة جعانة! من غير سكر مفيش أكل، فمفيش غاز تقريبًا. زوّد ملعقة سكر أو اتنين.`, `A weak rise (${expectedRise}%): the yeast is hungry! With no sugar there is no food, so almost no gas. Add a spoon or two of sugar.`) }
            : temp < 22
              ? { tone: "warn" as const, text: L(lang, `ارتفاع بطيء (${nf(lang, expectedRise)}٪): الماء بارد فالإنزيمات شغالة ببطء. قرّب الحرارة من ٣٧° أو استنى وقت أطول.`, `A slow rise (${expectedRise}%): the water is cold, so the enzymes work slowly. Move the temperature toward 37° or wait longer.`) }
              : { tone: "warn" as const, text: L(lang, `ارتفعت ${nf(lang, expectedRise)}٪ بس — قرّب من ٦٥٪: حرارة أقرب لـ٣٧°، سكر كفاية، ووقت انتظار أطول.`, `It rose only ${expectedRise}% — get closer to 65%: temperature nearer 37°, enough sugar, and a longer wait.`) }
        : { tone: "info" as const, text: L(lang, "الخميرة بتاكل السكر وبتطلّع فقاعات غاز… العجينة بتكبر قدامك!", "The yeast is eating the sugar and releasing gas bubbles… the dough is growing in front of you!") };

  const toneStyle = {
    info: { background: "var(--accent-soft)", color: "var(--ink)" },
    good: { background: "var(--good-soft)", color: "var(--ink)" },
    bad: { background: "var(--bad-soft)", color: "var(--ink)" },
    warn: { background: "var(--gold-soft)", color: "var(--ink)" },
  } as const;

  // Dough drawing: the dough block grows with the displayed rise,
  // and bubbles multiply with the yeast activity.
  const doughH = 44 + rise * 0.5;
  const bubbles = Array.from({ length: 12 }, (_, i) => ({
    x: 92 + ((i * 37) % 110),
    y: 196 - ((i * 23) % Math.max(18, Math.round(doughH - 12))),
    r: 2 + (i % 3),
    on: activity > 0.05 && (running || finished) && i < Math.round(activity * 12),
  }));

  return (
    <div>
      <p className="mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" role="status" style={toneStyle[status.tone]}>
        {status.text}
      </p>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm" aria-label={L(lang, "برطمان العجينة وهي بتتخمر", "The dough jar fermenting")}>
        <div dir="ltr">
          <svg viewBox="0 0 320 240" className="block w-full" role="img"
            aria-label={L(lang, `عجينة ارتفعت بنسبة ${nf(lang, Math.round(rise))} في المية`, `Dough risen by ${Math.round(rise)} percent`)}>
            <rect x="0" y="0" width="320" height="240" fill="var(--accent-soft)" opacity="0.5" />
            {/* rising guide marks */}
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line x1="216" y1={204 - 108 * f} x2="230" y2={204 - 108 * f} stroke="var(--dim)" strokeWidth="1.5" opacity="0.6" />
              </g>
            ))}
            {/* jar */}
            <path d="M96 44 L104 204 Q105 216 118 216 L202 216 Q215 216 216 204 L224 44" fill="#ffffff" opacity="0.45" stroke="var(--dim)" strokeWidth="2" />
            {/* dough */}
            <path d={`M104 ${204 - doughH} Q160 ${188 - doughH} 216 ${204 - doughH} L214 204 Q213 212 202 212 L118 212 Q107 212 106 204 Z`}
              fill={dead ? "#b8a888" : "#eed9a4"} stroke="#c9a86a" strokeWidth="2" style={{ transition: "all 120ms linear" }} />
            {/* gas bubbles inside the dough */}
            {bubbles.map((b, i) => b.on ? (
              <circle key={i} cx={b.x + 14} cy={b.y} r={b.r} fill="#fff7dd" stroke="#c9a86a" strokeWidth="0.8" opacity="0.9" />
            ) : null)}
            {/* cloth cover */}
            <path d="M92 44 Q160 26 228 44 L228 54 Q160 40 92 54 Z" fill="var(--gold)" opacity="0.85" />
            <text x="160" y="234" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--dim)">
              {L(lang, `الارتفاع: ${nf(lang, Math.round(rise))}٪`, `Rise: ${Math.round(rise)}%`)}
            </text>
          </svg>
        </div>
        <div className="grid grid-cols-3 gap-2 px-3 pb-3 text-center">
          {[
            { label: L(lang, "نشاط الخميرة", "Yeast activity"), value: `${nf(lang, Math.round(activity * 100))}٪` },
            { label: L(lang, "الارتفاع المتوقع", "Expected rise"), value: `${nf(lang, expectedRise)}٪` },
            { label: L(lang, "الغاز المتكوّن", "Gas made"), value: activity <= 0 ? L(lang, "لا شيء — ماتت", "None — dead") : activity < 0.4 ? L(lang, "قليل", "A little") : activity < 0.75 ? L(lang, "متوسط", "Medium") : L(lang, "كتير", "Plenty") },
          ].map((s, i) => (
            <div key={i} className="rounded-2xl px-2 py-2" style={{ background: "var(--surface-2)" }}>
              <p className="text-[11px] font-bold text-dim">{s.label}</p>
              <p className="mt-0.5 font-display text-sm font-black text-ink">{s.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "أدوات تحكم التخمير", "Fermentation controls")}>
        <div className="space-y-4">
          <div>
            <label htmlFor="kc-temp" className="flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5"><Thermometer className="h-4 w-4 text-accent" /> {L(lang, "حرارة الماء", "Water temperature")}</span>
              <span dir="ltr">{nf(lang, temp)}°C</span>
            </label>
            <input id="kc-temp" type="range" min={10} max={60} step={1} value={temp} disabled={running}
              aria-label={L(lang, "حرارة الماء", "Water temperature")} aria-valuetext={`${temp}`}
              onChange={(e) => { setTemp(Number(e.target.value)); setFinished(false); setRise(0); }}
              className="mt-1.5 w-full accent-[#0e6b5c]" />
            <div className="flex justify-between text-[11px] font-bold text-dim">
              <span>{L(lang, "بارد ١٠°", "Cold 10°")}</span>
              <span style={{ color: "var(--good)" }}>{L(lang, "المثالي ٣٥–٤٠°", "Ideal 35–40°")}</span>
              <span style={{ color: "var(--bad)" }}>{L(lang, "قاتل ٥٢°+", "Deadly 52°+")}</span>
            </div>
          </div>
          <div>
            <label htmlFor="kc-sugar" className="flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-accent" /> {L(lang, "السكر (أكل الخميرة)", "Sugar (yeast food)")}</span>
              <span dir="ltr">{nf(lang, sugar)} {L(lang, "ملعقة صغيرة", "tsp")}</span>
            </label>
            <input id="kc-sugar" type="range" min={0} max={4} step={0.5} value={sugar} disabled={running}
              aria-label={L(lang, "كمية السكر", "Sugar amount")} aria-valuetext={`${sugar}`}
              onChange={(e) => { setSugar(Number(e.target.value)); setFinished(false); setRise(0); }}
              className="mt-1.5 w-full accent-[#0e6b5c]" />
          </div>
          <div>
            <label htmlFor="kc-mins" className="flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5"><Timer className="h-4 w-4 text-accent" /> {L(lang, "وقت الانتظار", "Waiting time")}</span>
              <span dir="ltr">{nf(lang, minutes)} {L(lang, "دقيقة", "min")}</span>
            </label>
            <input id="kc-mins" type="range" min={10} max={60} step={5} value={minutes} disabled={running}
              aria-label={L(lang, "وقت الانتظار", "Waiting time")} aria-valuetext={`${minutes}`}
              onChange={(e) => { setMinutes(Number(e.target.value)); setFinished(false); setRise(0); }}
              className="mt-1.5 w-full accent-[#0e6b5c]" />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={start} disabled={running}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
              <Play className="h-5 w-5" /> {running ? L(lang, "بتتخمر…", "Fermenting…") : L(lang, "ابدأ التخمير", "Start Fermenting")}
            </button>
            <button type="button" onClick={reset} aria-label={L(lang, "عجينة جديدة", "Fresh dough")}
              className="flex min-h-11 w-12 items-center justify-center rounded-2xl border-2 border-line bg-surface text-ink">
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>
        </div>
        <ol className="mt-4 list-decimal space-y-1 ps-5 text-sm leading-relaxed text-dim">
          <li>{L(lang, "اخلط الدقيق والماء والخميرة والسكر واعجنهم عجينة طرية.", "Mix flour, water, yeast and sugar and knead a soft dough.")}</li>
          <li>{L(lang, "غطِّ البرطمان بقماشة وحطه في مكان دافئ بعيد عن التيار.", "Cover the jar with a cloth and put it somewhere warm, away from draughts.")}</li>
          <li>{L(lang, "راقب الارتفاع والفقاعات: دي آثار الغاز اللي الخميرة بتطلّعه وهي بتاكل.", "Watch the rise and the bubbles: traces of the gas the yeast releases as it eats.")}</li>
        </ol>
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, "أمان: الماء الدافئ بس — الماء السخن مع كبير. اغسل إيديك قبل العجن وبعده، وما تدوقش العجينة النيّة.", "Safety: warm water only — hot water is with an adult. Wash your hands before and after kneading, and never taste raw dough.")}
        </p>
        {done && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--good)" }}>
            <Check className="h-4.5 w-4.5" /> {L(lang, "تحدي المحطة اتحقق — عجينة مرتفعة ناجحة!", "Station challenge complete — a successful risen dough!")}
          </p>
        )}
      </section>
    </div>
  );
}

// ==================================================================
// Station 2 — dissolving sugar & saturation
// ==================================================================
function SugarStation({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [temp, setTemp] = useState(30);
  const [grams, setGrams] = useState(180);
  const [form, setForm] = useState<"granules" | "cubes">("granules");
  const [stir, setStir] = useState(2); // 0..3
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1 of the dissolvable amount
  const [finished, setFinished] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Real solubility of sucrose in 100 ml water, approximated:
  // ~200 g at 20°C rising to ~360 g at 80°C.
  const capacity = Math.round(199 + 2.7 * (temp - 20));
  const dissolvable = Math.min(grams, capacity);
  const dissolved = Math.round(dissolvable * progress);
  const remaining = grams - dissolved;
  const saturated = grams > capacity;
  // Stirring + crystal size + warmth change the speed only.
  const rateFactor = (0.45 + temp / 110) * (0.4 + stir * 0.4) * (form === "granules" ? 1.3 : 0.75);
  const estMinutes = Math.max(1, Math.round(dissolvable / (16 * rateFactor)));

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const start = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(true);
    setFinished(false);
    setProgress(0);
    const step = 0.02 + rateFactor * 0.012;
    timerRef.current = setInterval(() => {
      setProgress((cur) => {
        const next = cur + step;
        if (next >= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setRunning(false);
          setFinished(true);
          if (grams >= 240 && grams <= capacity) onComplete();
          return 1;
        }
        return next;
      });
    }, 100);
  };

  const reset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRunning(false);
    setFinished(false);
    setProgress(0);
  };

  const status = !finished && !running
    ? { tone: "info" as const, text: L(lang, "عندك ١٠٠ مل ماء. ظبّط حرارته وكمية السكر وشكله وسرعة تقليبك، وبعدين اضغط «ابدأ الإذابة» — وراقب إيه اللي بيغيّر السرعة وإيه اللي بيغيّر الكمية.", "You have 100 ml of water. Set its temperature, the sugar amount and form and your stirring speed, then press “Start Dissolving” — and watch what changes the speed and what changes the amount.") }
    : running
      ? { tone: "info" as const, text: L(lang, "البلّورات بتتفكك وبتتوزع بين جزيئات الماء…", "The crystals are breaking apart and spreading among the water molecules…") }
      : saturated
        ? { tone: "warn" as const, text: L(lang, `المحلول تشبّع! ذاب ${nf(lang, dissolvable)} جم بس (حدّ الماء عند الحرارة دي)، وفضل ${nf(lang, remaining)} جم بلّورات في القاع مهما قلّبت. الحل: سخّن الماء عشان ترفع الحدّ.`, `The solution is saturated! Only ${dissolvable} g dissolved (the water's limit at this temperature), and ${remaining} g of crystals stay at the bottom however much you stir. The fix: heat the water to raise the limit.`) }
        : grams >= 240
          ? { tone: "good" as const, text: L(lang, `ذاب السكر كله (${nf(lang, grams)} جم)! مفيش بلّورات فاضلة — تحدي المحطة اتحقق ✓`, `All the sugar dissolved (${grams} g)! No crystals left — station challenge complete ✓`) }
          : { tone: "good" as const, text: L(lang, `ذاب السكر كله (${nf(lang, grams)} جم) في حوالي ${nf(lang, estMinutes)} دقيقة بمعدلاتك. فاضل على التحدي: جرّب ${nf(lang, 240)} جم وشوف هتحتاج حرارة قد إيه.`, `All the sugar dissolved (${grams} g) in about ${estMinutes} minutes at your rates. Still to go for the challenge: try 240 g and see how much heat you need.`) };

  const toneStyle = {
    info: { background: "var(--accent-soft)", color: "var(--ink)" },
    good: { background: "var(--good-soft)", color: "var(--ink)" },
    warn: { background: "var(--gold-soft)", color: "var(--ink)" },
  } as const;

  const crystalCount = Math.round(clamp(remaining / 14, 0, 16));
  const crystals = Array.from({ length: crystalCount }, (_, i) => ({
    x: 118 + ((i * 29) % 84),
    y: 196 - (i % 3) * 5,
  }));

  return (
    <div>
      <p className="mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" role="status" style={toneStyle[status.tone]}>
        {status.text}
      </p>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm" aria-label={L(lang, "كوباية الإذابة", "The dissolving cup")}>
        <div dir="ltr">
          <svg viewBox="0 0 320 240" className="block w-full" role="img"
            aria-label={L(lang, `ذاب ${nf(lang, dissolved)} جم سكر من ${nf(lang, grams)}`, `${dissolved} grams of sugar dissolved out of ${grams}`)}>
            <rect x="0" y="0" width="320" height="240" fill="var(--accent-soft)" opacity="0.5" />
            {/* cup */}
            <path d="M104 40 L112 204 Q113 214 124 214 L196 214 Q207 214 208 204 L216 40" fill="#ffffff" opacity="0.45" stroke="var(--dim)" strokeWidth="2" />
            {/* water — sweeter = deeper tint */}
            <path d={`M108 78 L113 202 Q114 209 124 209 L196 209 Q206 209 207 202 L212 78 Z`}
              fill="#7cc4e8" opacity={0.35 + (dissolved / Math.max(1, grams)) * 0.4} style={{ transition: "opacity 150ms linear" }} />
            {/* swirl lines while stirring */}
            {running && stir > 0 && (
              <g stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.75">
                <path d="M122 110 Q160 96 198 110" />
                <path d="M124 142 Q160 130 196 142" />
                <path d="M126 172 Q160 162 194 172" />
              </g>
            )}
            {/* undissolved crystals at the bottom */}
            {crystals.map((c, i) => (
              <rect key={i} x={c.x} y={c.y} width="7" height="7" rx="1.5" fill="#ffffff" stroke="#b9c8d2" strokeWidth="1" transform={`rotate(${i * 23} ${c.x + 3} ${c.y + 3})`} />
            ))}
            {/* spoon */}
            <g transform={`rotate(${running && stir > 0 ? -14 : -6} 226 60)`}>
              <rect x="222" y="18" width="7" height="96" rx="3.5" fill="#9fb2bf" />
              <ellipse cx="225.5" cy="122" rx="10" ry="13" fill="#9fb2bf" />
            </g>
            <text x="160" y="234" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--dim)">
              {L(lang, `ذاب: ${nf(lang, dissolved)} جم · فاضل: ${nf(lang, remaining)} جم`, `Dissolved: ${dissolved} g · Left: ${remaining} g`)}
            </text>
          </svg>
        </div>
        <div className="grid grid-cols-3 gap-2 px-3 pb-3 text-center">
          {[
            { label: L(lang, "حدّ الذوبان عند حرارتك", "Solubility limit at your heat"), value: `${nf(lang, capacity)} ${L(lang, "جم", "g")}` },
            { label: L(lang, "ذاب فعليًا", "Actually dissolved"), value: `${nf(lang, dissolved)} ${L(lang, "جم", "g")}` },
            { label: L(lang, "وقت الإذابة التقديري", "Estimated dissolving time"), value: `${nf(lang, estMinutes)} ${L(lang, "دقائق", "min")}` },
          ].map((s, i) => (
            <div key={i} className="rounded-2xl px-2 py-2" style={{ background: "var(--surface-2)" }}>
              <p className="text-[11px] font-bold text-dim">{s.label}</p>
              <p className="mt-0.5 font-display text-sm font-black text-ink">{s.value}</p>
            </div>
          ))}
        </div>
        <div className="px-3 pb-3">
          <div className="h-3 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} dir="ltr">
            <div className="h-full rounded-full transition-all duration-150" style={{ width: `${clamp((grams / capacity) * 100, 0, 100)}%`, background: saturated ? "var(--bad)" : "var(--accent)" }} />
          </div>
          <p className="mt-1 text-[11px] font-bold text-dim">
            {saturated
              ? L(lang, "كمية السكر عدّت حدّ الماء عند الحرارة دي — المحلول مشبّع.", "The sugar passed the water's limit at this temperature — the solution is saturated.")
              : L(lang, `كمية السكر ${nf(lang, Math.round((grams / capacity) * 100))}٪ من حدّ الماء عند الحرارة دي.`, `The sugar is ${Math.round((grams / capacity) * 100)}% of the water's limit at this temperature.`)}
          </p>
        </div>
      </section>

      <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "أدوات تحكم الإذابة", "Dissolving controls")}>
        <div className="space-y-4">
          <div>
            <label htmlFor="kc-wtemp" className="flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5"><Thermometer className="h-4 w-4 text-accent" /> {L(lang, "حرارة الماء", "Water temperature")}</span>
              <span dir="ltr">{nf(lang, temp)}°C</span>
            </label>
            <input id="kc-wtemp" type="range" min={5} max={90} step={1} value={temp} disabled={running}
              aria-label={L(lang, "حرارة الماء", "Water temperature")} aria-valuetext={`${temp}`}
              onChange={(e) => { setTemp(Number(e.target.value)); reset(); }}
              className="mt-1.5 w-full accent-[#0e6b5c]" />
            <div className="flex justify-between text-[11px] font-bold text-dim">
              <span>{L(lang, "بارد ٥°", "Cold 5°")}</span><span>{L(lang, "دافئ", "Warm")}</span><span>{L(lang, "سخن ٩٠°", "Hot 90°")}</span>
            </div>
          </div>
          <div>
            <label htmlFor="kc-grams" className="flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-accent" /> {L(lang, "كمية السكر", "Sugar amount")}</span>
              <span dir="ltr">{nf(lang, grams)} {L(lang, "جم", "g")}</span>
            </label>
            <input id="kc-grams" type="range" min={40} max={360} step={10} value={grams} disabled={running}
              aria-label={L(lang, "كمية السكر", "Sugar amount")} aria-valuetext={`${grams}`}
              onChange={(e) => { setGrams(Number(e.target.value)); reset(); }}
              className="mt-1.5 w-full accent-[#0e6b5c]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1.5 text-sm font-bold text-ink">{L(lang, "شكل السكر", "Sugar form")}</p>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={L(lang, "اختر شكل السكر", "Choose the sugar form")}>
                {[
                  { v: "granules" as const, ar: "حبيبات صغيرة", en: "Granules" },
                  { v: "cubes" as const, ar: "مكعبات كبيرة", en: "Big cubes" },
                ].map((f) => (
                  <button key={f.v} type="button" aria-pressed={form === f.v} disabled={running}
                    onClick={() => { setForm(f.v); reset(); }}
                    className="min-h-11 rounded-xl px-1 text-xs font-bold disabled:opacity-50"
                    style={form === f.v ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                    {L(lang, f.ar, f.en)}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] font-bold text-dim">{L(lang, "الحبيبات سطحها أكبر فبتدوب أسرع — لكن الحدّ الأقصى واحد.", "Granules have more surface, so they dissolve faster — but the limit is the same.")}</p>
            </div>
            <div>
              <label htmlFor="kc-stir" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "سرعة التقليب", "Stirring speed")}</span>
                <span>{stir === 0 ? L(lang, "من غير تقليب", "No stirring") : `${nf(lang, stir)}/٣`}</span>
              </label>
              <input id="kc-stir" type="range" min={0} max={3} step={1} value={stir} disabled={running}
                aria-label={L(lang, "سرعة التقليب", "Stirring speed")} aria-valuetext={`${stir}`}
                onChange={(e) => { setStir(Number(e.target.value)); reset(); }}
                className="mt-2.5 w-full accent-[#0e6b5c]" />
              <p className="mt-1 text-[11px] font-bold text-dim">{L(lang, "التقليب بيسرّع الإذابة بس — عمره ما بيرفع الحدّ.", "Stirring only speeds dissolving — it never raises the limit.")}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={start} disabled={running}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-bold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
              <Play className="h-5 w-5" /> {running ? L(lang, "بيذوب…", "Dissolving…") : L(lang, "ابدأ الإذابة", "Start Dissolving")}
            </button>
            <button type="button" onClick={reset} aria-label={L(lang, "كوباية جديدة", "Fresh cup")}
              className="flex min-h-11 w-12 items-center justify-center rounded-2xl border-2 border-line bg-surface text-ink">
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, "أمان: الماء السخن (فوق ٦٠°) مع كبير دايمًا، وخلي بالك من البخار. ما تدوقش محلول التجارب بعد ما يبدأ الاختبار.", "Safety: hot water (above 60°) is always with an adult, and mind the steam. Never taste an experiment solution once testing has begun.")}
        </p>
        {done && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--good)" }}>
            <Check className="h-4.5 w-4.5" /> {L(lang, "تحدي المحطة اتحقق — ذوّبت ٢٤٠ جم بالكامل!", "Station challenge complete — a full 240 g dissolved!")}
          </p>
        )}
      </section>
    </div>
  );
}

// ==================================================================
// Station 3 — red-cabbage indicator
// ==================================================================
interface Liquid {
  id: string;
  nameAr: string; nameEn: string;
  ph: number;
  color: string;
  kind: "acid" | "neutral" | "alkali";
  noteAr: string; noteEn: string;
}
const LIQUIDS: Liquid[] = [
  { id: "lemon", nameAr: "عصير ليمون", nameEn: "Lemon juice", ph: 2, color: "#e84393", kind: "acid",
    noteAr: "الليمون فيه حمض الستريك، فهو حمضي بوضوح — والكاشف قلبه وردي قوي.",
    noteEn: "Lemon holds citric acid, so it is clearly acidic — the indicator turned it a strong pink." },
  { id: "vinegar", nameAr: "خلّ أبيض", nameEn: "White vinegar", ph: 3, color: "#ef6aa5", kind: "acid",
    noteAr: "الخلّ فيه حمض الخليك (الأسيتيك) — حمضي، لكن أخف من الليمون فالوردي أفتح.",
    noteEn: "Vinegar holds acetic acid — acidic, but milder than lemon, so the pink is lighter." },
  { id: "water", nameAr: "ماء نقي", nameEn: "Pure water", ph: 7, color: "#7c5cd6", kind: "neutral",
    noteAr: "الماء النقي متعادل: لا حمضي ولا قلوي، فالصبغة فضلت على لونها الطبيعي البنفسجي.",
    noteEn: "Pure water is neutral: neither acid nor alkali, so the pigment kept its natural purple." },
  { id: "soda", nameAr: "محلول بيكربونات الصودا", nameEn: "Baking-soda solution", ph: 9, color: "#2f80ed", kind: "alkali",
    noteAr: "بيكربونات الصودا قلوية خفيفة — نفس سبب استخدامها في تهدئة حموضة المعدة أحيانًا — والكاشف قلبه أزرق.",
    noteEn: "Baking soda is mildly alkaline — the same reason it is sometimes used to calm stomach acidity — and the indicator turned it blue." },
  { id: "soap", nameAr: "ماء بصابون", nameEn: "Soapy water", ph: 11, color: "#27ae60", kind: "alkali",
    noteAr: "الصابون قلوي أقوى، فاللون كمّل للأخضر. القلويات القوية خطر على الجلد والعين — عشان كده بنختبر بمحلول صابون خفيف بس.",
    noteEn: "Soap is a stronger alkali, so the colour went on to green. Strong alkalis are dangerous for skin and eyes — which is why we test with a mild soap solution only." },
];

function ColorStation({ lang, done, onComplete }: { lang: Lang; done: boolean; onComplete: () => void }) {
  const [selectedId, setSelectedId] = useState("lemon");
  const [mixed, setMixed] = useState(false);
  const [tested, setTested] = useState<string[]>([]);
  const [mystery, setMystery] = useState<Liquid | null>(null);
  const [mysteryMixed, setMysteryMixed] = useState(false);
  const [guess, setGuess] = useState<"acid" | "neutral" | "alkali" | null>(null);
  const [mysterySolved, setMysterySolved] = useState(false);

  const selected = LIQUIDS.find((x) => x.id === selectedId) ?? LIQUIDS[0]!;
  const displayColor = mixed ? selected.color : "#7c5cd6";

  const testLiquid = (liq: Liquid) => {
    setMixed(true);
    setTested((prev) => {
      const next = prev.includes(liq.kind) ? prev : [...prev, liq.kind];
      if (next.includes("acid") && next.includes("neutral") && next.includes("alkali") && mysterySolved) onComplete();
      return next;
    });
  };

  const newMystery = () => {
    const pool = LIQUIDS.filter((x) => x.id === "lemon" || x.id === "water" || x.id === "soda");
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? LIQUIDS[0]!;
    setMystery(pick);
    setMysteryMixed(false);
    setGuess(null);
    setMysterySolved(false);
  };

  const checkGuess = (g: "acid" | "neutral" | "alkali") => {
    setGuess(g);
    if (mystery && g === mystery.kind) {
      setMysterySolved(true);
      if (tested.includes("acid") && tested.includes("neutral") && tested.includes("alkali")) onComplete();
    }
  };

  const kindLabel = (k: Liquid["kind"]) => k === "acid"
    ? L(lang, "حمضي", "Acid")
    : k === "neutral" ? L(lang, "متعادل", "Neutral") : L(lang, "قلوي", "Alkali");

  return (
    <div>
      <p className="mb-3 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold leading-relaxed text-ink" role="status">
        {L(lang,
          "عصير الكرنب الأحمر صبغته بنفسجية وبتتغيّر مع الحمضية. اختر سائلًا واضغط «ضيف الكاشف» وشاهد اللون، واقرأ مكانه على مقياس pH. اختبر حمضًا ومتعادلًا وقلويًا، وبعدين حلّ لغز السائل الغامض.",
          "Red-cabbage juice has a purple pigment that changes with acidity. Pick a liquid, press “Add the Indicator” and watch the colour, then read its place on the pH scale. Test an acid, a neutral and an alkali, then solve the mystery liquid.")}
      </p>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm" aria-label={L(lang, "كأس الكاشف", "The indicator beaker")}>
        <div dir="ltr">
          <svg viewBox="0 0 320 230" className="block w-full" role="img"
            aria-label={L(lang, `لون المحلول الآن ${mixed ? "بعد إضافة الكاشف" : "قبل إضافة الكاشف"}`, `The solution colour ${mixed ? "after adding the indicator" : "before adding the indicator"}`)}>
            <rect x="0" y="0" width="320" height="230" fill="var(--accent-soft)" opacity="0.5" />
            {/* dropper */}
            <g transform="rotate(24 236 34)">
              <rect x="231" y="6" width="10" height="58" rx="5" fill="#8fa3b0" />
              <path d="M231 64 L236 84 L241 64 Z" fill="#7c5cd6" />
            </g>
            {mixed && <circle cx="252" cy="96" r="4" fill="#7c5cd6" />}
            {/* beaker */}
            <path d="M104 56 L114 188 Q115 200 128 200 L192 200 Q205 200 206 188 L216 56" fill="#ffffff" opacity="0.45" stroke="var(--dim)" strokeWidth="2" />
            <path d="M109 92 L114 186 Q115 195 128 195 L192 195 Q205 195 206 186 L211 92 Z"
              fill={displayColor} opacity="0.88" style={{ transition: "fill 700ms ease" }} />
            {/* cabbage leaves beside the beaker */}
            <g>
              <ellipse cx="66" cy="176" rx="26" ry="20" fill="#7c5cd6" opacity="0.85" />
              <ellipse cx="66" cy="176" rx="17" ry="13" fill="#9a7fe0" opacity="0.9" />
              <ellipse cx="66" cy="176" rx="9" ry="7" fill="#c4b2f2" />
            </g>
            <text x="160" y="222" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--dim)">
              {mixed
                ? `${L(lang, selected.nameAr, selected.nameEn)} · pH ${nf(lang, selected.ph)} · ${kindLabel(selected.kind)}`
                : L(lang, "الكاشف جاهز — لونه الطبيعي بنفسجي", "The indicator is ready — naturally purple")}
            </text>
          </svg>
        </div>
        {/* pH scale */}
        <div className="px-3 pb-3">
          <div className="relative h-4 rounded-full" dir="ltr" role="img"
            aria-label={L(lang, "مقياس الحمضية من صفر لحمض قوي إلى ١٤ لقلوي قوي، و٧ متعادل", "The pH scale from 0 strong acid to 14 strong alkali, with 7 neutral")}
            style={{ background: "linear-gradient(to right, #d43d2a, #ef7d32, #f2c21b, #7cb342, #2f9e6e, #2f80ed, #7c4dbd)" }}>
            {mixed && (
              <span className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow"
                style={{ left: `${(selected.ph / 14) * 100}%`, background: selected.color }} />
            )}
          </div>
          <div className="mt-1 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
            <span>0 {L(lang, "حمض قوي", "strong acid")}</span>
            <span>7 {L(lang, "متعادل", "neutral")}</span>
            <span>14 {L(lang, "قلوي قوي", "strong alkali")}</span>
          </div>
        </div>
      </section>

      <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "اختبار السوائل بالكاشف", "Testing liquids with the indicator")}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={L(lang, "اختر سائلًا للاختبار", "Choose a liquid to test")}>
          {LIQUIDS.map((liq) => (
            <button key={liq.id} type="button" aria-pressed={selectedId === liq.id}
              onClick={() => { setSelectedId(liq.id); setMixed(false); }}
              className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-start text-sm font-bold"
              style={selectedId === liq.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <span className="h-4 w-4 shrink-0 rounded-full border border-white/60" style={{ background: liq.color }} aria-hidden />
              {L(lang, liq.nameAr, liq.nameEn)}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => testLiquid(selected)} disabled={mixed}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
          <Eye className="h-5 w-5" /> {mixed ? L(lang, "اتضاف الكاشف — اختر سائلًا تاني للتجربة الجاية", "Indicator added — pick another liquid for the next test") : L(lang, "ضيف الكاشف وشاهد اللون", "Add the Indicator & Watch the Colour")}
        </button>
        {mixed && (
          <p className="mt-3 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
            <strong>{L(lang, selected.nameAr, selected.nameEn)}:</strong> pH {nf(lang, selected.ph)} — {kindLabel(selected.kind)}. {L(lang, selected.noteAr, selected.noteEn)}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2" aria-label={L(lang, "أنواع السوائل اللي اختبرتها", "Kinds of liquids you have tested")}>
          {(["acid", "neutral", "alkali"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={tested.includes(k) ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--surface-2)", color: "var(--dim)" }}>
              {tested.includes(k) ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
              {kindLabel(k)}
            </span>
          ))}
        </div>

        {/* Mystery liquid */}
        <div className="mt-4 rounded-2xl px-3.5 py-3" style={{ background: "var(--surface-2)" }}>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Sparkles className="h-4.5 w-4.5 text-accent" /> {L(lang, "السائل الغامض", "The Mystery Liquid")}
          </h3>
          {!mystery ? (
            <button type="button" onClick={newMystery}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl font-bold text-white" style={{ background: "var(--gold)" }}>
              {L(lang, "هات سائلًا غامضًا", "Bring a Mystery Liquid")}
            </button>
          ) : (
            <>
              <div className="mt-2 flex items-center gap-3">
                <span className="h-12 w-12 shrink-0 rounded-2xl border-2 border-line" style={{ background: mysteryMixed ? mystery.color : "#7c5cd6", transition: "background 700ms ease" }} aria-hidden />
                <p className="text-sm leading-relaxed text-ink">
                  {mysteryMixed
                    ? L(lang, "الكاشف اتضاف. من اللون ده، السائل الغامض يبقى…؟", "The indicator is in. From this colour, the mystery liquid is…?")
                    : L(lang, "سائل من غير اسم واصل المحطة. ضيف الكاشف الأول وبعدين خمّن نوعه من لونه.", "An unnamed liquid arrived at the bench. Add the indicator first, then guess its kind from the colour.")}
                </p>
              </div>
              {!mysteryMixed ? (
                <button type="button" onClick={() => setMysteryMixed(true)}
                  className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl font-bold text-white" style={{ background: "var(--accent)" }}>
                  <Eye className="h-5 w-5" /> {L(lang, "ضيف الكاشف للسائل الغامض", "Add Indicator to the Mystery Liquid")}
                </button>
              ) : (
                <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={L(lang, "خمّن نوع السائل الغامض", "Guess the mystery liquid kind")}>
                  {(["acid", "neutral", "alkali"] as const).map((k) => (
                    <button key={k} type="button" disabled={mysterySolved} onClick={() => checkGuess(k)} aria-pressed={guess === k}
                      className="min-h-11 rounded-xl px-1 text-sm font-bold disabled:cursor-default"
                      style={mysterySolved && k === mystery.kind
                        ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                        : guess === k && !mysterySolved
                          ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                          : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                      {kindLabel(k)}
                    </button>
                  ))}
                </div>
              )}
              {guess && !mysterySolved && (
                <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="status">
                  {L(lang, "مش هو — بص على اللون تاني وقارنه بمقياس pH.", "Not it — look at the colour again and compare it with the pH scale.")}
                </p>
              )}
              {mysterySolved && mystery && (
                <p className="mt-2 text-sm font-bold" style={{ color: "var(--good)" }} role="status">
                  {L(lang, `صح! السائل الغامض كان ${mystery.nameAr} (pH ${nf(lang, mystery.ph)}).`, `Correct! The mystery liquid was ${mystery.nameEn} (pH ${mystery.ph}).`)}
                </p>
              )}
              <button type="button" onClick={newMystery}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface font-bold text-ink">
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "سائل غامض جديد", "New Mystery Liquid")}
              </button>
            </>
          )}
        </div>

        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, "أمان: اختبر بمواد المطبخ المعروفة بس (ليمون وخلّ وماء وبيكربونات وماء صابون خفيف). ممنوع تمامًا تجربة أو خلط أي منظّفات أو كيماويات — دي مش مواد اختبار.", "Safety: test only with the known kitchen materials (lemon, vinegar, water, baking soda and mild soapy water). Never test or mix any cleaners or chemicals — they are not test materials.")}
        </p>
        {done && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--good)" }}>
            <Check className="h-4.5 w-4.5" /> {L(lang, "تحدي المحطة اتحقق — قارئ ألوان pH حقيقي!", "Station challenge complete — a true pH colour reader!")}
          </p>
        )}
      </section>
    </div>
  );
}

// ==================================================================
// The screen
// ==================================================================
export function KitchenChemistryScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"lab" | "learn" | "quiz">("lab");
  const [station, setStation] = useState<StationId>("yeast");
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});

  const completeStation = (id: StationId) => {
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
          <ChefHat className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مطبخ الكيمياء", "Chemistry Kitchen")}</span>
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
            "المطبخ هو أول معمل كيمياء دخلته في حياتك! هنا هتخمّر عجينة بخميرة حية بتاكل سكر وبتطلّع غاز، وهتكتشف إن للسكر حدًّا أقصى بيذوب في الماء مهما قلّبت، وهتصنع كاشف ألوان من الكرنب الأحمر بيقرأ حمضية أي سائل من لونه. كل تجربة آمنة بمواد أكل عادية — والعلم اللي وراها هو نفس علم المعامل الكبيرة.",
            "The kitchen is the first chemistry lab you ever entered! Here you will ferment dough with living yeast that eats sugar and releases gas, discover that sugar has a maximum it can dissolve in water however much you stir, and make a colour indicator from red cabbage that reads any liquid's acidity from its colour. Every experiment is safe with ordinary food materials — and the science behind it is the same science as the big laboratories.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <FlaskConical className="h-4 w-4" />
            {L(lang, `خلّصت ${nf(lang, progress.done.length)} من ${nf(lang, STATIONS.length)} محطات`, `Finished ${progress.done.length} of ${STATIONS.length} stations`)}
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
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام مطبخ الكيمياء", "Chemistry kitchen sections")}>
        {([
          { id: "lab" as const, ar: "مطبخ التجارب", en: "Experiment Kitchen", icon: ChefHat },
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

      {tab === "lab" && (
        <>
          {/* Station selector */}
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label={L(lang, "اختر محطة التجربة", "Choose the experiment station")}>
            {STATIONS.map((s) => {
              const isDone = progress.done.includes(s.id);
              const active = station === s.id;
              return (
                <button key={s.id} type="button" aria-pressed={active} onClick={() => setStation(s.id)}
                  className="flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-start"
                  style={active
                    ? { background: s.color, color: "#fff" }
                    : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                  <s.icon className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{L(lang, s.titleAr, s.titleEn)}</span>
                    <span className="block text-[11px] font-bold" style={{ color: active ? "#ffffffcc" : "var(--dim)" }}>
                      {isDone ? L(lang, "التحدي اتحقق ✓", "Challenge complete ✓") : L(lang, "التحدي لسه مفتوح", "Challenge open")}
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
              (STATIONS.find((s) => s.id === station) ?? STATIONS[0]!).goalAr,
              (STATIONS.find((s) => s.id === station) ?? STATIONS[0]!).goalEn)}
          </p>

          {station === "yeast" && (
            <YeastStation lang={lang} done={progress.done.includes("yeast")} onComplete={() => completeStation("yeast")} />
          )}
          {station === "sugar" && (
            <SugarStation lang={lang} done={progress.done.includes("sugar")} onComplete={() => completeStation("sugar")} />
          )}
          {station === "color" && (
            <ColorStation lang={lang} done={progress.done.includes("color")} onComplete={() => completeStation("color")} />
          )}
        </>
      )}

      {tab === "learn" && (
        <section className="space-y-3" aria-label={L(lang, "العلم ورا تجارب المطبخ", "The science behind the kitchen experiments")}>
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
          <button type="button" onClick={() => setTab("lab")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
            <ChefHat className="h-5 w-5" /> {L(lang, "ارجع لمطبخ التجارب وجرّب بنفسك", "Back to the kitchen — try it yourself")}
          </button>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار مطبخ الكيمياء السريع", "The quick chemistry kitchen quiz")}>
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
                  ? L(lang, "علامة كاملة! انت شيف كيمياء حقيقي 🏆", "Full marks! You are a true chemistry chef 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — مطبخك بقى معمل`, `Well done! ${quizScore} of ${QUIZ.length} — your kitchen became a lab`)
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
