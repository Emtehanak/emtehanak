// مختبر المغناطيس والبوصلة — the magnet & compass lab.
//
// A hands-on magnetism lab built on the real two-pole model —
// nothing is faked: the field at any point is the vector sum of the
// two poles' fields (each pole's field points away from a north
// pole and toward a south pole, weakening with the square of the
// distance), the drawn field lines are that field integrated step
// by step out of the north pole and into the south pole, and the
// compass needle settles along the field vector at its own point —
// so above the magnet's middle the needle really does point back
// toward the south pole, exactly as the curriculum's field-line
// picture says. Three stations: (1) field lines & the compass, with
// two guess-the-needle challenges whose answers are the model's own
// dominant direction at the marked point (above the north pole the
// needle points UP, away from the pole; on the axis beyond the
// south pole it points back INTO the magnet); (2) two bar magnets
// the student flips pole-to-pole and releases — unlike poles
// attract and stick, like poles repel, with the pole force shown
// on the real inverse-square law (halve the gap, four times the
// force); (3) an electromagnet whose strength follows the real
// school rule — proportional to the coil turns × the current, and
// multiplied by the iron core — lifting paper clips by the count
// round(turns × current × core ÷ 6) (iron core ×5, air core ×1),
// and dead the moment the current is cut. Six challenges across
// the stations, six learn cards and a 6-question final quiz that
// pays real account points server-side through
// recordChallengeResult (kind "magnet", the same 2-points-per-
// correct rule as the other timed challenges). Challenges hit,
// cards read, the best quiz score and the experiment counters
// persist on the device; finishing every station earns the Magnet
// Master badge shown on the screen. (Second of the seven newly
// chosen features, 2026-12-05; the remaining five land one by one
// in later edits.)

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, BadgeCheck,
  BatteryCharging, BookOpen, Check, ChevronLeft, ChevronRight, Compass,
  HelpCircle, Lightbulb, ListChecks, Magnet, Moon, MoveHorizontal,
  PlugZap, Power, RotateCcw, Sparkles, Sun, Trophy, Waves, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));
const fmt1 = (lang: Lang, n: number) => {
  const s = n.toFixed(1);
  return lang === "ar" ? arDigits(s) : s;
};

// ------------------------------------------------------------------
// The two-pole field model. Scene units: the magnet's centre is
// (0,0), its poles at (±26, 0); SVG x = x + 50, y = y + 34 in a
// 100×68 viewBox (screen y grows downward, and every computation
// and drawing shares that one system, so the needle is honest).
// ------------------------------------------------------------------
const POLE_X = 26;

function fieldAt(x: number, y: number): { bx: number; by: number } {
  let bx = 0;
  let by = 0;
  const poles: { px: number; m: number }[] = [
    { px: POLE_X, m: 1 },   // north pole: field points away from it
    { px: -POLE_X, m: -1 }, // south pole: field points toward it
  ];
  for (const { px, m } of poles) {
    const dx = x - px;
    const dy = y;
    const r2 = dx * dx + dy * dy;
    const r = Math.sqrt(r2) || 0.0001;
    bx += (m * dx) / (r2 * r);
    by += (m * dy) / (r2 * r);
  }
  return { bx, by };
}

type Dir4 = "up" | "down" | "left" | "right";

function dominantDir(x: number, y: number): Dir4 {
  const { bx, by } = fieldAt(x, y);
  if (Math.abs(bx) >= Math.abs(by)) return bx >= 0 ? "right" : "left";
  return by >= 0 ? "down" : "up";
}

/** The 8-wind name of the field direction at a point. */
function windName(lang: Lang, x: number, y: number): string {
  const { bx, by } = fieldAt(x, y);
  const deg = ((Math.atan2(by, bx) * 180) / Math.PI + 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  const names: { ar: string; en: string }[] = [
    { ar: "الشرق", en: "east" },
    { ar: "الجنوب الشرقي", en: "south-east" },
    { ar: "الجنوب", en: "south" },
    { ar: "الجنوب الغربي", en: "south-west" },
    { ar: "الغرب", en: "west" },
    { ar: "الشمال الغربي", en: "north-west" },
    { ar: "الشمال", en: "north" },
    { ar: "الشمال الشرقي", en: "north-east" },
  ];
  const n = names[idx] ?? names[0]!;
  return L(lang, n.ar, n.en);
}

interface FieldLine { points: string; arrow: { x: number; y: number; angle: number } | null }

/** Integrate the field out of the north pole, one line per 30°. */
function computeFieldLines(): FieldLine[] {
  const lines: FieldLine[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    let x = POLE_X + 3.4 * Math.cos(a);
    let y = 3.4 * Math.sin(a);
    const pts: { x: number; y: number }[] = [{ x, y }];
    for (let s = 0; s < 420; s++) {
      const { bx, by } = fieldAt(x, y);
      const m = Math.hypot(bx, by);
      if (m === 0) break;
      x += (bx / m) * 1.0;
      y += (by / m) * 1.0;
      pts.push({ x, y });
      if (Math.hypot(x + POLE_X, y) < 3.6) break; // reached the south pole
      if (Math.abs(x) > 49.5 || Math.abs(y) > 33.5) break; // left the scene
    }
    if (pts.length < 4) continue;
    const mid = pts[Math.floor(pts.length * 0.5)]!;
    const prev = pts[Math.max(0, Math.floor(pts.length * 0.5) - 1)]!;
    const next = pts[Math.min(pts.length - 1, Math.floor(pts.length * 0.5) + 1)]!;
    lines.push({
      points: pts.map((p) => `${(p.x + 50).toFixed(1)},${(p.y + 34).toFixed(1)}`).join(" "),
      arrow: { x: mid.x + 50, y: mid.y + 34, angle: (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI },
    });
  }
  return lines;
}

// ------------------------------------------------------------------
// Compass resting points around the magnet.
// ------------------------------------------------------------------
interface CompassSpot { id: string; x: number; y: number; nameAr: string; nameEn: string }

const SPOTS: CompassSpot[] = [
  { id: "axisN", x: 44, y: 0, nameAr: "بعد الشمالي على المحور", nameEn: "Beyond N, on the axis" },
  { id: "aboveN", x: 26, y: -20, nameAr: "فوق القطب الشمالي", nameEn: "Above the north pole" },
  { id: "aboveMid", x: 0, y: -22, nameAr: "فوق منتصف المغناطيس", nameEn: "Above the magnet's middle" },
  { id: "aboveS", x: -26, y: -20, nameAr: "فوق القطب الجنوبي", nameEn: "Above the south pole" },
  { id: "axisS", x: -44, y: 0, nameAr: "بعد الجنوبي على المحور", nameEn: "Beyond S, on the axis" },
  { id: "belowS", x: -26, y: 20, nameAr: "تحت القطب الجنوبي", nameEn: "Below the south pole" },
  { id: "belowMid", x: 0, y: 22, nameAr: "تحت منتصف المغناطيس", nameEn: "Below the magnet's middle" },
  { id: "belowN", x: 26, y: 20, nameAr: "تحت القطب الشمالي", nameEn: "Below the north pole" },
];

// ------------------------------------------------------------------
// Challenges — the two compass answers are the field model's own
// dominant directions at those points (verified against the model:
// above the north pole the needle points UP, away from the pole;
// beyond the south pole on the axis it points RIGHT, back into the
// magnet). The electromagnet counts follow clipsFor() below and
// were checked across the whole slider grid.
// ------------------------------------------------------------------
interface Challenge { id: string; nameAr: string; nameEn: string; hintAr: string; hintEn: string }

const CHALLENGES: Challenge[] = [
  {
    id: "a1", nameAr: "خمّن الإبرة: فوق القطب الشمالي", nameEn: "Guess the Needle: Above the North Pole",
    hintAr: "خطوط القوة بتخرج من القطب الشمالي — الإبرة بتبعد عنه لفوق.",
    hintEn: "Field lines leave the north pole — the needle points up, away from it.",
  },
  {
    id: "a2", nameAr: "خمّن الإبرة: ورا القطب الجنوبي", nameEn: "Guess the Needle: Beyond the South Pole",
    hintAr: "الإبرة شمالها بينجذب للقطب الجنوبي — بتشاور ناحية المغناطيس نفسه.",
    hintEn: "The needle's north is pulled toward the south pole — it points back at the magnet.",
  },
  {
    id: "b1", nameAr: "خلّي المغناطيسين يلزقوا", nameEn: "Make the Two Magnets Stick",
    hintAr: "الأقطاب المختلفة بتتجاذب: خَلِّ القطبين المتقابلين مختلفين وحرّر المغناطيس.",
    hintEn: "Unlike poles attract: face two different poles at each other and release.",
  },
  {
    id: "b2", nameAr: "الدفعة القوية", nameEn: "The Strong Push",
    hintAr: "الأقطاب المتشابهة بتتنافر — وقرّب المسافة لـ٥ سم أو أقل عشان الدفعة تبقى قوية.",
    hintEn: "Like poles repel — and close the gap to 5 cm or less for a strong push.",
  },
  {
    id: "c1", nameAr: "ارفع ١٢ مشبك ورق على الأقل", nameEn: "Lift at Least 12 Paper Clips",
    hintAr: "القلب الحديدي بيضاعف القوة خمس مرات: لفات ٢٠ وتيار ١٫٥ أمبير مع المسمار الحديدي بيرفعوا ٢٥ مشبك.",
    hintEn: "The iron core multiplies the strength fivefold: 20 turns at 1.5 A with the iron nail lifts 25 clips.",
  },
  {
    id: "c2", nameAr: "اللمسة الخفيفة: ٤–٦ مشابك بس", nameEn: "The Gentle Touch: Only 4–6 Clips",
    hintAr: "من غير قلب حديدي: لفات ١٥ وتيار ١٫٥ أمبير بيرفعوا ٤ مشابك بالظبط.",
    hintEn: "With the air core: 15 turns at 1.5 A lifts exactly 4 clips.",
  },
];

// ------------------------------------------------------------------
// The electromagnet's real school rule: strength ∝ turns × current,
// the iron core multiplies it (×5 against the air core's ×1), and
// the lifted clips are round(strength ÷ 6), capped by the pile.
// ------------------------------------------------------------------
const CORE_FACTOR = { iron: 5, air: 1 } as const;
type CoreKind = keyof typeof CORE_FACTOR;
const CLIP_PILE = 30;

function clipsFor(turns: number, current: number, core: CoreKind): number {
  return Math.min(CLIP_PILE, Math.round((turns * current * CORE_FACTOR[core]) / 6));
}

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Magnet;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "poles", icon: Magnet,
    titleAr: "كل مغناطيس له قطبان — دايمًا", titleEn: "Every Magnet Has Two Poles — Always",
    bodyAr: "المغناطيس بيجذب المواد المغناطيسية (الحديد والنيكل والكوبالت) بقوة مركّزة عند طرفيه: القطب الشمالي (N) والقطب الجنوبي (S). ولو كسرت المغناطيس نصين، كل نص بيبقى مغناطيس كامل بقطبين — مفيش حاجة اسمها قطب لوحده في الطبيعة، مهما صغّرت القطعة.",
    bodyEn: "A magnet pulls magnetic materials (iron, nickel and cobalt) with a force concentrated at its two ends: the north pole (N) and the south pole (S). Break a magnet in half and each half is a complete magnet with two poles — a lone pole does not exist in nature, however small you cut the piece.",
    ruleAr: "القاعدة الذهبية: قطبان دايمًا — الشمالي والجنوبي وجهان لعملة واحدة.",
    ruleEn: "Golden rule: always two poles — north and south are two faces of one coin.",
  },
  {
    id: "lines", icon: Waves,
    titleAr: "خطوط القوة: خريطة المجال", titleEn: "Field Lines: the Map of the Field",
    bodyAr: "المجال المغناطيسي حوالين المغناطيس بنرسمه بخطوط قوة: بتخرج من القطب الشمالي وتلف برّه المغناطيس وتدخل القطب الجنوبي (وجوه المغناطيس بتكمل من الجنوبي للشمالي). الخطوط ما بتتقاطعش أبدًا، وكل ما كانت متقاربة كان المجال أقوى — عشان كده هي أكتر عند القطبين.",
    bodyEn: "The field around a magnet is drawn with field lines: they leave the north pole, loop around outside the magnet and enter the south pole (inside the magnet they continue from south to north). The lines never cross, and the closer together they are, the stronger the field — which is why they crowd at the poles.",
    ruleAr: "القاعدة الذهبية: من الشمالي للجنوبي برّه المغناطيس، والتقارب يعني قوة.",
    ruleEn: "Golden rule: north to south outside the magnet, and crowding means strength.",
  },
  {
    id: "force", icon: ArrowLeftRight,
    titleAr: "التجاذب والتنافر وقانون المسافة", titleEn: "Attraction, Repulsion and the Distance Law",
    bodyAr: "القطبان المختلفان (شمالي مع جنوبي) بيتجاذبوا، والمتشابهان (شمالي مع شمالي أو جنوبي مع جنوبي) بيتنافروا. والقوة بين القطبين بتتبع قانون التربيع العكسي: لو قرّبت المسافة للنص، القوة بتبقى أربع أضعاف — عشان كده المغناطيس بيشد بقوة فجأة لما يقرب من الحديد.",
    bodyEn: "Unlike poles (north with south) attract; like poles (north with north, or south with south) repel. And the force between poles follows the inverse-square law: halve the distance and the force becomes four times stronger — which is why a magnet suddenly grips the iron as it gets close.",
    ruleAr: "القاعدة الذهبية: المختلفة تتجاذب والمتشابهة تتنافر، والقرب بيضاعف القوة بسرعة.",
    ruleEn: "Golden rule: unlike attracts, like repels, and closeness multiplies the force fast.",
  },
  {
    id: "compass", icon: Compass,
    titleAr: "البوصلة والأرض المغناطيس العملاق", titleEn: "The Compass and Earth the Giant Magnet",
    bodyAr: "إبرة البوصلة مغناطيس صغير حر الحركة، بيستقر على اتجاه خطوط مجال الأرض. والأرض نفسها مغناطيس عملاق: شمال الإبرة بينجذب ناحية الشمال الجغرافي (لأن قرب الشمال الجغرافي فيه قطب مغناطيسي جنوبي بيجذبه). عشان كده البوصلة نفعَت الملاحين آلاف السنين قبل أي خريطة حديثة.",
    bodyEn: "A compass needle is a tiny free-turning magnet that settles along the lines of Earth's field. And Earth itself is a giant magnet: the needle's north is pulled toward geographic north (because a magnetic south pole sits near geographic north and attracts it). That is why the compass served sailors for thousands of years before any modern map.",
    ruleAr: "القاعدة الذهبية: الإبرة بتمشي مع مجال الأرض — شمالها دايمًا ناحية الشمال الجغرافي.",
    ruleEn: "Golden rule: the needle follows Earth's field — its north always settles toward geographic north.",
  },
  {
    id: "electro", icon: PlugZap,
    titleAr: "المغناطيس الكهربي: مغناطيس بمفتاح", titleEn: "The Electromagnet: a Magnet with a Switch",
    bodyAr: "لف سلك حوالين مسمار حديد ووصّله ببطارية: التيار اللي بيجري في اللفات بيحوّل المسمار لمغناطيس! قوته بتزيد بزيادة عدد اللفات وشدة التيار، والقلب الحديدي بيضاعفها أضعاف. وأجمل ما فيه إنه بيختفي فورًا لما تقطع التيار — عشان كده بيستخدم في رافعات الخردة (بتمسك الحديد وتسيبه) والجرس الكهربي والمحركات.",
    bodyEn: "Wind a wire around an iron nail and connect a battery: the current running through the coils turns the nail into a magnet! Its strength grows with more turns and more current, and the iron core multiplies it many times over. Best of all, it vanishes the instant you cut the current — which is why electromagnets run scrapyard cranes (grip the iron, then let go), electric bells and motors.",
    ruleAr: "القاعدة الذهبية: لفات أكتر + تيار أقوى + قلب حديدي = مغناطيس كهربي أقوى — وبمفتاح يطفيه.",
    ruleEn: "Golden rule: more turns + more current + an iron core = a stronger electromagnet — with an off switch.",
  },
  {
    id: "materials", icon: Sparkles,
    titleAr: "إيه اللي بيشدّه المغناطيس؟", titleEn: "What Does a Magnet Actually Pull?",
    bodyAr: "المغناطيس مش بيشد أي حاجة معدنية وخلاص: بيشد المواد المغناطيسية بس — الحديد والصلب والنيكل والكوبالت. الألومنيوم والنحاس والخشب والبلاستيك والمطاط ما بيتحركوش ناحيته مهما قوّي. والمواد المغناطيسية نفسها ممكن تتمغنط: مشبك الورق اللي لمس مغناطيس قوي بيبقى مغناطيس صغير مؤقت يقدر يشد مشبك تاني!",
    bodyEn: "A magnet does not pull just any metal: it pulls magnetic materials only — iron, steel, nickel and cobalt. Aluminium, copper, wood, plastic and rubber do not move toward it however strong it is. And magnetic materials can themselves become magnetised: a paper clip that touched a strong magnet becomes a small temporary magnet that can pull another clip!",
    ruleAr: "القاعدة الذهبية: الحديد وأخواته بس — والمشبك اللي اتمغنط بيشد اللي بعده.",
    ruleEn: "Golden rule: iron and its family only — and a magnetised clip pulls the next one.",
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "خطوط القوة المغناطيسية خارج المغناطيس تخرج من القطب…",
    qEn: "Outside the magnet, field lines leave the… pole",
    optionsAr: ["الجنوبي وتدخل الشمالي", "الشمالي وتدخل الجنوبي", "الشمالي وتدخل الشمالي", "المنتصف وتروح للطرفين"],
    optionsEn: ["South pole and enter the north", "North pole and enter the south", "North pole and enter the north", "Middle and go to both ends"],
    answer: 1,
    whyAr: "اتجاه المجال خارج المغناطيس من القطب الشمالي إلى القطب الجنوبي دايمًا، وداخل المغناطيس بيكمل من الجنوبي للشمالي.",
    whyEn: "Outside the magnet the field always runs from the north pole to the south pole, and inside the magnet it continues from south to north.",
  },
  {
    qAr: "قرّبنا قطبًا شماليًا من قطب شمالي آخر. اللي بيحصل…",
    qEn: "We bring a north pole near another north pole. What happens?",
    optionsAr: ["بيتجاذبوا بقوة", "بيتنافروا ويدفعوا بعض بعيد", "بيتلغوا ويختفي المجال", "بيندمجوا في قطب واحد"],
    optionsEn: ["They attract strongly", "They repel and push each other away", "They cancel and the field vanishes", "They merge into one pole"],
    answer: 1,
    whyAr: "الأقطاب المتشابهة تتنافر دايمًا — الشمالي مع الشمالي والجنوبي مع الجنوبي.",
    whyEn: "Like poles always repel — north with north and south with south.",
  },
  {
    qAr: "إبرة البوصلة بتشاور دايمًا ناحية الشمال الجغرافي لأنها…",
    qEn: "A compass needle always settles toward geographic north because it…",
    optionsAr: ["مربوطة بخيط خفي", "مغناطيس صغير بيستقر مع مجال الأرض المغناطيسي", "بتتأثر بجاذبية القمر", "فيها بطارية صغيرة"],
    optionsEn: ["Is tied by an invisible thread", "Is a small magnet settling along Earth's magnetic field", "Is pulled by the Moon's gravity", "Has a tiny battery inside"],
    answer: 1,
    whyAr: "الإبرة مغناطيس حر الحركة، ومجال الأرض المغناطيسي بيوجّهها — شمالها بينجذب ناحية الشمال الجغرافي.",
    whyEn: "The needle is a free-turning magnet, and Earth's magnetic field guides it — its north is pulled toward geographic north.",
  },
  {
    qAr: "أي اختيار يقوّي المغناطيس الكهربي؟",
    qEn: "Which choice makes an electromagnet stronger?",
    optionsAr: ["تقليل عدد اللفات", "قطع التيار", "زيادة عدد اللفات وشدة التيار مع قلب حديدي", "استبدال الحديد بقطعة خشب"],
    optionsEn: ["Fewer coil turns", "Cutting the current", "More turns and more current with an iron core", "Replacing the iron with a piece of wood"],
    answer: 2,
    whyAr: "قوة المغناطيس الكهربي بتزيد مع اللفات والتيار، والقلب الحديدي بيضاعفها — والخشب مش مادة مغناطيسية أصلًا.",
    whyEn: "An electromagnet's strength grows with turns and current, and the iron core multiplies it — and wood is not a magnetic material at all.",
  },
  {
    qAr: "المغناطيس الكهربي بيفقد مغناطيسيته فورًا عندما…",
    qEn: "An electromagnet loses its magnetism at once when…",
    optionsAr: ["نقرّبه من مغناطيس دائم", "ينقطع التيار الكهربي عنه", "نلمسه بإيدنا", "نعلّقه بخيط"],
    optionsEn: ["We bring it near a permanent magnet", "The electric current is cut off", "We touch it with our hand", "We hang it by a thread"],
    answer: 1,
    whyAr: "مغناطيسيته جاية من التيار نفسه — التيار وقف، المغناطيسية راحت. دي ميزته الكبيرة في رافعات الخردة.",
    whyEn: "Its magnetism comes from the current itself — stop the current and the magnetism is gone. That is its great advantage in scrapyard cranes.",
  },
  {
    qAr: "لو قرّبنا قطبين مغناطيسيين من بعض للنصف المسافة، قوة التجاذب أو التنافر بينهما…",
    qEn: "If we halve the distance between two magnetic poles, the attraction or repulsion force between them…",
    optionsAr: ["بتتضاعف مرتين", "بتبقى أربع أضعاف", "بتقل للنصف", "بتفضل زي ما هي"],
    optionsEn: ["Doubles", "Becomes four times as strong", "Drops to half", "Stays the same"],
    answer: 1,
    whyAr: "القوة بتتبع قانون التربيع العكسي: المسافة للنص يعني القوة ×(٢)² = أربع أضعاف.",
    whyEn: "The force follows the inverse-square law: half the distance means the force × 2² = four times as strong.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "magnetlab.v1";

interface MagnetStore {
  challengesDone: string[];
  cardsRead: string[];
  quizBest: number;
  compassMoves: number;
  releases: number;
  emTrials: number;
  master: boolean;
}

function loadStore(): MagnetStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { challengesDone: [], cardsRead: [], quizBest: 0, compassMoves: 0, releases: 0, emTrials: 0, master: false };
    const p = JSON.parse(raw) as Partial<MagnetStore>;
    return {
      challengesDone: p.challengesDone ?? [], cardsRead: p.cardsRead ?? [],
      quizBest: p.quizBest ?? 0, compassMoves: p.compassMoves ?? 0,
      releases: p.releases ?? 0, emTrials: p.emTrials ?? 0, master: p.master ?? false,
    };
  } catch {
    return { challengesDone: [], cardsRead: [], quizBest: 0, compassMoves: 0, releases: 0, emTrials: 0, master: false };
  }
}

function saveStore(s: MagnetStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Station 1 — field lines & the compass.
// ------------------------------------------------------------------
function FieldStation({ lang, store, markDone, bump }: {
  lang: Lang;
  store: MagnetStore;
  markDone: (id: string) => void;
  bump: (patch: Partial<MagnetStore>) => void;
}) {
  const lines = useMemo(() => computeFieldLines(), []);
  const [spotId, setSpotId] = useState("aboveMid");
  const [predictId, setPredictId] = useState<string | null>(null);
  const [picked, setPicked] = useState<Dir4 | null>(null);
  const [revealed, setRevealed] = useState(false);

  const predictSpot = predictId === "a1" ? SPOTS.find((s) => s.id === "aboveN")! : predictId === "a2" ? SPOTS.find((s) => s.id === "axisS")! : null;
  const spot = predictSpot ?? SPOTS.find((s) => s.id === spotId) ?? SPOTS[2]!;
  const { bx, by } = fieldAt(spot.x, spot.y);
  const angle = Math.atan2(by, bx);
  const strengthPct = Math.min(100, Math.round((Math.hypot(bx, by) / 0.003) * 100));
  const expected: Dir4 | null = predictSpot ? dominantDir(predictSpot.x, predictSpot.y) : null;

  const needleTip = { x: spot.x + 50 + 4.4 * Math.cos(angle), y: spot.y + 34 + 4.4 * Math.sin(angle) };
  const needleTail = { x: spot.x + 50 - 3.2 * Math.cos(angle), y: spot.y + 34 - 3.2 * Math.sin(angle) };
  const perp = { x: -Math.sin(angle), y: Math.cos(angle) };

  const dirOptions: { id: Dir4; icon: typeof ArrowUp; labelAr: string; labelEn: string }[] = [
    { id: "up", icon: ArrowUp, labelAr: "لفوق", labelEn: "Up" },
    { id: "down", icon: ArrowDown, labelAr: "لتحت", labelEn: "Down" },
    { id: "left", icon: ArrowLeft, labelAr: "لليسار", labelEn: "Left" },
    { id: "right", icon: ArrowRight, labelAr: "لليمين", labelEn: "Right" },
  ];

  const startPredict = (id: string) => {
    setPredictId(id);
    setPicked(null);
    setRevealed(false);
  };

  const pick = (d: Dir4) => {
    if (revealed || !predictId || !expected) return;
    setPicked(d);
    setRevealed(true);
    if (d === expected) markDone(predictId);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Compass className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: خطوط القوة والبوصلة", "Station 1: Field Lines & the Compass")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "الخطوط اللي شايفها مرسومة من المجال الحقيقي للمغناطيس: بتخرج من القطب الشمالي وتدخل الجنوبي. حرّك البوصلة بين النقاط الثمانية وشاهد إبرتها — شمالها الأحمر — وهي بتستقر على اتجاه المجال في كل نقطة.",
          "The lines you see are drawn from the magnet's real field: they leave the north pole and enter the south. Move the compass between the eight points and watch its needle — the red end is its north — settle along the field at every point.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 80%)" }}>
        <svg viewBox="0 0 100 68" className="block w-full" role="img"
          aria-label={L(lang, "مشهد مغناطيس قضيبي بخطوط قوة تخرج من قطبه الشمالي وتدخل قطبه الجنوبي وبوصلة حوله", "A bar magnet with field lines leaving its north pole and entering its south pole, and a compass around it")}>
          {/* field lines */}
          {lines.map((ln, i) => (
            <g key={i}>
              <polyline points={ln.points} fill="none" stroke="var(--accent)" strokeWidth="0.45" opacity="0.55" />
              {ln.arrow && (
                <polygon
                  points="0,-1.15 3.1,0 0,1.15"
                  fill="var(--accent)" opacity="0.75"
                  transform={`translate(${ln.arrow.x} ${ln.arrow.y}) rotate(${ln.arrow.angle})`}
                />
              )}
            </g>
          ))}
          {/* the bar magnet: south (blue) left, north (red) right */}
          <rect x="24" y="28.5" width="26" height="11" fill="#2f6fd0" />
          <rect x="50" y="28.5" width="26" height="11" fill="var(--bad)" />
          <rect x="24" y="28.5" width="52" height="11" fill="none" stroke="var(--text)" strokeWidth="0.5" />
          <text x="37" y="36.6" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff">S</text>
          <text x="63" y="36.6" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff">N</text>
          {/* compass resting points */}
          {SPOTS.map((s) => (
            <circle key={s.id} cx={s.x + 50} cy={s.y + 34} r="1.1"
              fill={spot.id === s.id ? "var(--gold)" : "var(--dim)"} opacity={spot.id === s.id ? 1 : 0.45} />
          ))}
          {/* the compass */}
          <g className="pop-in" key={spot.id}>
            <circle cx={spot.x + 50} cy={spot.y + 34} r="6.6" fill="var(--surface)" stroke="var(--text)" strokeWidth="0.55" />
            {predictSpot && !revealed ? (
              <>
                <circle cx={spot.x + 50} cy={spot.y + 34} r="4.6" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="0.4" strokeDasharray="1.2 1" />
                <text x={spot.x + 50} y={spot.y + 36.4} textAnchor="middle" fontSize="6.5" fontWeight="800" fill="var(--dim)">?</text>
              </>
            ) : (
              <>
                <polygon
                  points={`${needleTip.x},${needleTip.y} ${spot.x + 50 + 1.5 * perp.x},${spot.y + 34 + 1.5 * perp.y} ${spot.x + 50 - 1.5 * perp.x},${spot.y + 34 - 1.5 * perp.y}`}
                  fill="var(--bad)"
                />
                <polygon
                  points={`${needleTail.x},${needleTail.y} ${spot.x + 50 + 1.5 * perp.x},${spot.y + 34 + 1.5 * perp.y} ${spot.x + 50 - 1.5 * perp.x},${spot.y + 34 - 1.5 * perp.y}`}
                  fill="var(--dim)"
                />
                <circle cx={spot.x + 50} cy={spot.y + 34} r="0.9" fill="var(--text)" />
              </>
            )}
          </g>
        </svg>
      </div>

      {/* live readout */}
      {predictSpot && !revealed ? (
        <p className="mt-3 text-center text-sm font-bold leading-relaxed text-ink" role="status">
          {L(lang, "الإبرة مستخبية! خمّن: شمال الإبرة هيشاور لفين في النقطة دي؟", "The needle is hidden! Guess: where will the needle's north point at this spot?")}
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Compass className="h-3.5 w-3.5" />{L(lang, "شمال الإبرة يشير إلى", "The needle's north points")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{windName(lang, spot.x, spot.y)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Zap className="h-3.5 w-3.5" />{L(lang, "قوة المجال هنا", "Field strength here")}</p>
            <p className="mt-0.5 font-display text-base font-bold text-ink">{fmtNum(lang, strengthPct)}٪</p>
          </div>
        </div>
      )}

      {/* prediction challenge controls */}
      {predictSpot ? (
        <div className="mt-3">
          <div className="grid grid-cols-4 gap-2">
            {dirOptions.map((o) => {
              const Icon = o.icon;
              const isPicked = picked === o.id;
              const isExpected = expected === o.id;
              return (
                <button key={o.id} type="button" disabled={revealed} onClick={() => pick(o.id)}
                  aria-label={L(lang, `تخمين: الإبرة تشير ${o.labelAr}`, `Guess: the needle points ${o.labelEn}`)}
                  className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-1.5 font-display text-xs font-bold transition disabled:opacity-90"
                  style={{
                    borderColor: revealed && isExpected ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: revealed && isExpected ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                    color: "var(--text)",
                  }}>
                  <Icon className="h-5 w-5" />
                  {L(lang, o.labelAr, o.labelEn)}
                </button>
              );
            })}
          </div>
          {revealed && (
            <div className="pop-in mt-2.5">
              <p className="text-center text-sm font-bold leading-relaxed" role="status"
                style={{ color: picked === expected ? "var(--good)" : "var(--bad)" }}>
                {picked === expected
                  ? L(lang, "تخمين صح! بص على الإبرة — ده اتجاه المجال الحقيقي في النقطة دي.", "Right guess! Look at the needle — that is the field's real direction at this point.")
                  : L(lang, "مش كده — بص على الإبرة الحقيقية: خطوط القوة هي اللي بتوجّهها.", "Not quite — look at the real needle: the field lines are what guide it.")}
              </p>
              <button type="button" onClick={() => { setPredictId(null); setPicked(null); setRevealed(false); }}
                className="mt-2 min-h-11 w-full rounded-xl border-2 border-line px-3 font-display text-sm font-bold text-ink">
                {L(lang, "ارجع للاستكشاف الحر", "Back to free exploring")}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {SPOTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={spotId === s.id}
              onClick={() => { setSpotId(s.id); bump({ compassMoves: store.compassMoves + 1 }); }}
              className="min-h-11 rounded-xl border-2 px-2.5 py-1.5 font-display text-xs font-bold transition"
              style={{
                borderColor: spotId === s.id ? "var(--accent)" : "var(--border)",
                background: spotId === s.id ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, s.nameAr, s.nameEn)}
            </button>
          ))}
        </div>
      )}

      {/* the two guess challenges */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHALLENGES.slice(0, 2).map((c) => {
          const done = store.challengesDone.includes(c.id);
          const active = predictId === c.id;
          return (
            <div key={c.id} className="rounded-2xl border-2 px-3.5 py-2.5"
              style={{ borderColor: active ? "var(--accent)" : "var(--border)", background: active ? "var(--accent-soft)" : "var(--bg)" }}>
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <HelpCircle className="h-4.5 w-4.5 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">{L(lang, c.nameAr, c.nameEn)}</span>
                {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتحل", "Solved")} />}
              </p>
              <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.hintAr, c.hintEn)}
              </p>
              {!active && (
                <button type="button" onClick={() => startPredict(c.id)}
                  className="mt-2 min-h-10 w-full rounded-xl bg-accent px-3 font-display text-sm font-bold text-white">
                  {done ? L(lang, "العب التحدي تاني", "Play it again") : L(lang, "ابدأ التحدي", "Start the challenge")}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — two magnets: attract & repel.
// ------------------------------------------------------------------
function PolesStation({ lang, store, markDone, bump }: {
  lang: Lang;
  store: MagnetStore;
  markDone: (id: string) => void;
  bump: (patch: Partial<MagnetStore>) => void;
}) {
  const [leftFacesN, setLeftFacesN] = useState(true);  // left magnet's right-hand pole
  const [rightFacesN, setRightFacesN] = useState(false); // right magnet's left-hand pole
  const [gap, setGap] = useState(6); // cm
  const [outcome, setOutcome] = useState<"attract" | "repel" | null>(null);
  const [slide, setSlide] = useState(0); // px the right magnet has slid

  const gapPx = gap * 1.6;
  const force = Math.round(100 * Math.pow(3 / gap, 2)); // inverse-square, relative units
  const attracting = leftFacesN !== rightFacesN;

  const reset = () => { setOutcome(null); setSlide(0); };

  const release = () => {
    if (outcome) return;
    const kind = attracting ? "attract" : "repel";
    setOutcome(kind);
    setSlide(kind === "attract" ? -(gapPx - 1) : 11);
    bump({ releases: store.releases + 1 });
    if (kind === "attract") markDone("b1");
    if (kind === "repel" && gap <= 5) markDone("b2");
  };

  const halfColors = (facesNRight: boolean) => ({
    leftFill: facesNRight ? "#2f6fd0" : "var(--bad)",
    leftLabel: facesNRight ? "S" : "N",
    rightFill: facesNRight ? "var(--bad)" : "#2f6fd0",
    rightLabel: facesNRight ? "N" : "S",
  });
  const lm = halfColors(leftFacesN);
  const rm = halfColors(!rightFacesN); // right magnet drawn by its right-hand pole

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <MoveHorizontal className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثانية: التجاذب والتنافر", "Station 2: Attraction & Repulsion")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "المغناطيس اللي على الشمال مثبّت، واللي على اليمين حر. اقلب أي واحد فيهم عشان تختار القطبين المتقابلين، وقرّب أو بعّد المسافة، وبعدين حرّر المغناطيس وشاهد النتيجة — القوة بتتحسب بقانون التربيع العكسي الحقيقي.",
          "The left magnet is fixed; the right one is free. Flip either magnet to choose the facing poles, set the gap, then release the magnet and watch — the force follows the real inverse-square law.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 82%)" }}>
        <svg viewBox="0 0 100 40" className="block w-full" role="img"
          aria-label={L(lang, "مغناطيسان قضيبيان على مسار واحد، الأيمن حر الحركة", "Two bar magnets on one track, the right one free to move")}>
          <line x1="3" y1="31" x2="97" y2="31" stroke="var(--dim)" strokeWidth="0.7" />
          {/* left magnet (fixed) */}
          <g>
            <rect x="6" y="19" width="14" height="11" fill={lm.leftFill} />
            <rect x="20" y="19" width="14" height="11" fill={lm.rightFill} />
            <rect x="6" y="19" width="28" height="11" fill="none" stroke="var(--text)" strokeWidth="0.5" />
            <text x="13" y="27.1" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#fff">{lm.leftLabel}</text>
            <text x="27" y="27.1" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#fff">{lm.rightLabel}</text>
            <rect x="4" y="30" width="4" height="3.4" fill="var(--dim)" />
          </g>
          {/* right magnet (free, slides) */}
          <g style={{ transform: `translateX(${slide}px)`, transition: "transform 850ms cubic-bezier(0.3, 0.7, 0.3, 1)" }}>
            <rect x={38 + gapPx} y="19" width="14" height="11" fill={rm.leftFill} />
            <rect x={52 + gapPx} y="19" width="14" height="11" fill={rm.rightFill} />
            <rect x={38 + gapPx} y="19" width="28" height="11" fill="none" stroke="var(--text)" strokeWidth="0.5" />
            <text x={45 + gapPx} y="27.1" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#fff">{rm.leftLabel}</text>
            <text x={59 + gapPx} y="27.1" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#fff">{rm.rightLabel}</text>
          </g>
          {/* gap label */}
          <text x={36 + gapPx / 2} y="14.5" textAnchor="middle" fontSize="3.6" fill="var(--dim)">
            {gap} cm
          </text>
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "القطبان المتقابلان", "The facing poles")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink" dir="ltr">
            {leftFacesN ? "N" : "S"} · {rightFacesN ? "N" : "S"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="text-xs font-bold text-dim">{L(lang, "قوة القطبين (نسبية)", "Pole force (relative)")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmtNum(lang, force)} {L(lang, "وحدة", "units")}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setLeftFacesN((v) => !v); reset(); }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink">
            <ArrowLeftRight className="h-4 w-4 text-accent" />
            {L(lang, "اقلب المغناطيس الشمال", "Flip the left magnet")}
          </button>
          <button type="button" onClick={() => { setRightFacesN((v) => !v); reset(); }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink">
            <ArrowLeftRight className="h-4 w-4 text-accent" />
            {L(lang, "اقلب المغناطيس اليمين", "Flip the right magnet")}
          </button>
        </div>
        <div>
          <label htmlFor="mag-gap" className="flex items-center justify-between text-sm font-bold text-ink">
            <span>{L(lang, "المسافة بين القطبين", "Gap between the poles")}</span>
            <span className="text-accent">{fmtNum(lang, gap)} {L(lang, "سم", "cm")}</span>
          </label>
          <input id="mag-gap" type="range" min={2} max={12} step={1} value={gap}
            onChange={(e) => { setGap(Number(e.target.value)); reset(); }}
            className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "المسافة بين القطبين بالسنتيمتر", "Gap between the poles in centimetres")} />
        </div>
        <button type="button" onClick={outcome ? reset : release}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {outcome ? <><RotateCcw className="h-5 w-5" />{L(lang, "رجّع المغناطيس وحاول تاني", "Reset the magnet and try again")}</>
            : <><MoveHorizontal className="h-5 w-5" />{L(lang, "حرّر المغناطيس اليمين!", "Release the right magnet!")}</>}
        </button>
        {outcome && (
          <p className="pop-in text-center text-sm font-bold leading-relaxed" role="status"
            style={{ color: outcome === "attract" ? "var(--good)" : "var(--bad)" }}>
            {outcome === "attract"
              ? L(lang, "التصقا! القطبان المختلفان بيتجاذبوا — وكل ما كانوا أقرب كانت الشدة أقوى.", "They stuck! Unlike poles attract — and the closer they were, the harder the pull.")
              : L(lang, "اتدفع بعيد! القطبان المتشابهان بيتنافروا — الدفعة بتوصل لآخر المسار.", "Pushed away! Like poles repel — the push carried it to the end of the track.")}
          </p>
        )}
      </div>

      {/* the two poles challenges */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHALLENGES.slice(2, 4).map((c) => {
          const done = store.challengesDone.includes(c.id);
          return (
            <div key={c.id} className="rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <Magnet className="h-4.5 w-4.5 shrink-0 text-accent" />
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
  );
}

// ------------------------------------------------------------------
// Station 3 — the electromagnet.
// ------------------------------------------------------------------
function ElectromagnetStation({ lang, store, markDone, bump }: {
  lang: Lang;
  store: MagnetStore;
  markDone: (id: string) => void;
  bump: (patch: Partial<MagnetStore>) => void;
}) {
  const [turns, setTurns] = useState(20);
  const [dial, setDial] = useState(1.5); // the current dial, amperes
  const [core, setCore] = useState<CoreKind>("iron");
  const [on, setOn] = useState(false);

  const current = on ? dial : 0;
  const clips = on ? clipsFor(turns, dial, core) : 0;
  const strength = Math.round(turns * current * CORE_FACTOR[core]);
  const loops = Math.max(2, Math.min(14, Math.round(turns / 4)));

  useEffect(() => {
    if (!on) return;
    if (clips >= 12) markDone("c1");
    if (clips >= 4 && clips <= 6) markDone("c2");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, clips]);

  const togglePower = () => {
    if (!on) bump({ emTrials: store.emTrials + 1 });
    setOn((v) => !v);
  };

  const clipPositions = useMemo(() => {
    const arr: { x: number; y: number }[] = [];
    for (let i = 0; i < clips; i++) {
      arr.push({ x: 52 + (i % 6) * 3.6, y: 30.5 + Math.floor(i / 6) * 4.8 });
    }
    return arr;
  }, [clips]);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <PlugZap className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الثالثة: المغناطيس الكهربي", "Station 3: The Electromagnet")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "سلك ملفوف حوالين مسمار — والتيار هو اللي بيصنع المغناطيس. زوّد اللفات والتيار، وجرّب الفرق بين القلب الحديدي والقلب الهوائي، وشاهد مشابك الورق وهي بتترفع. اقطع التيار وشوف المغناطيسية وهي بتختفي فورًا.",
          "A wire wound around a nail — and the current is what makes the magnet. Add turns and current, feel the difference between the iron core and the air core, and watch the paper clips lift. Cut the current and see the magnetism vanish at once.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 82%)" }}>
        <svg viewBox="0 0 100 58" className="block w-full" role="img"
          aria-label={L(lang, "مغناطيس كهربي: ملف سلك حول مسمار حديدي موصّل ببطارية ويرفع مشابك ورق", "An electromagnet: a wire coil around an iron nail connected to a battery, lifting paper clips")}>
          {/* wires */}
          <polyline points="30,30 30,44 78,44" fill="none" stroke={on ? "var(--accent)" : "var(--dim)"} strokeWidth="0.8" />
          <polyline points="56,30 56,40 86,40" fill="none" stroke={on ? "var(--accent)" : "var(--dim)"} strokeWidth="0.8" />
          {/* battery */}
          <g>
            <rect x="78" y="38" width="16" height="11" rx="1.6" fill={on ? "var(--gold-soft)" : "var(--surface-2)"} stroke="var(--text)" strokeWidth="0.5" />
            <rect x="83.5" y="35.8" width="5" height="2.4" fill="var(--dim)" />
            <text x="86" y="46.2" textAnchor="middle" fontSize="4.6" fontWeight="800" fill="var(--text)">+ −</text>
          </g>
          {/* the core: iron nail or air-core tube */}
          {core === "iron" ? (
            <g>
              <rect x="14" y="20.5" width="52" height="5.5" fill="#8a97a5" stroke="var(--text)" strokeWidth="0.4" />
              <polygon points="66,20.5 74,23.2 66,26" fill="#8a97a5" stroke="var(--text)" strokeWidth="0.4" />
              <rect x="10.5" y="19.4" width="4.5" height="7.7" rx="1" fill="#6d7a88" stroke="var(--text)" strokeWidth="0.4" />
            </g>
          ) : (
            <rect x="14" y="19.8" width="56" height="6.9" rx="1.4" fill="var(--surface)" stroke="var(--dim)" strokeWidth="0.55" strokeDasharray="2 1.4" />
          )}
          {/* coil windings */}
          {Array.from({ length: loops }, (_, i) => {
            const cx = 21 + i * (36 / Math.max(1, loops - 1 || 1));
            return <ellipse key={i} cx={loops === 1 ? 39 : cx} cy="23.2" rx="2.9" ry="7.6" fill="none" stroke={on ? "var(--gold)" : "var(--accent)"} strokeWidth="1.05" />;
          })}
          {/* lifted clips hanging from the nail */}
          {clipPositions.map((p, i) => (
            <g key={i} className="pop-in">
              <rect x={p.x} y={p.y} width="2.3" height="3.8" rx="1.1" fill="none" stroke="var(--text)" strokeWidth="0.55" />
              <rect x={p.x + 0.65} y={p.y + 0.7} width="1" height="2.4" rx="0.5" fill="none" stroke="var(--dim)" strokeWidth="0.4" />
            </g>
          ))}
          {/* the clip pile on the table when off / the rest */}
          <line x1="6" y1="54" x2="96" y2="54" stroke="var(--dim)" strokeWidth="0.7" />
          {Array.from({ length: on ? CLIP_PILE - clips : 8 }, (_, i) => (
            <rect key={i} x={10 + i * 3.1} y="50.6" width="2.3" height="3.8" rx="1.1" fill="none"
              stroke="var(--dim)" strokeWidth="0.5" opacity={on ? 0.4 : 0.85} transform={`rotate(${i % 2 === 0 ? -14 : 10} ${11 + i * 3.1} 52.5)`} />
          ))}
          {on && clips === 0 && (
            <text x="50" y="47" textAnchor="middle" fontSize="3.8" fontWeight="700" fill="var(--bad)">
              {L(lang, "التيار ماشي بس القوة صفر — زوّد اللفات أو التيار", "Current flows but the strength is zero — add turns or current")}
            </text>
          )}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Zap className="h-3.5 w-3.5" />{L(lang, "قوة المجال النسبية", "Relative field strength")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmtNum(lang, strength)} {L(lang, "وحدة", "units")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Magnet className="h-3.5 w-3.5" />{L(lang, "مشابك مرفوعة", "Clips lifted")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmtNum(lang, clips)} / {fmtNum(lang, CLIP_PILE)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <div>
          <label htmlFor="em-turns" className="flex items-center justify-between text-sm font-bold text-ink">
            <span>{L(lang, "عدد لفات السلك", "Coil turns")}</span>
            <span className="text-accent">{fmtNum(lang, turns)} {L(lang, "لفة", "turns")}</span>
          </label>
          <input id="em-turns" type="range" min={5} max={60} step={5} value={turns}
            onChange={(e) => setTurns(Number(e.target.value))}
            className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "عدد لفات السلك حول المسمار", "Number of wire turns around the nail")} />
        </div>
        <div>
          <label htmlFor="em-current" className="flex items-center justify-between text-sm font-bold text-ink">
            <span>{L(lang, "شدة التيار", "Current")}</span>
            <span className="text-accent">{fmt1(lang, dial)} {L(lang, "أمبير", "A")}</span>
          </label>
          <input id="em-current" type="range" min={0} max={3} step={0.5} value={dial}
            onChange={(e) => setDial(Number(e.target.value))}
            className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "شدة التيار بالأمبير", "Current in amperes")} />
        </div>
        <div>
          <p className="text-sm font-bold text-ink">{L(lang, "قلب الملف", "The coil's core")}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {([
              { id: "iron" as CoreKind, nameAr: "مسمار حديدي (×٥)", nameEn: "Iron nail (×5)" },
              { id: "air" as CoreKind, nameAr: "قلب هوائي (×١)", nameEn: "Air core (×1)" },
            ]).map((c) => (
              <button key={c.id} type="button" aria-pressed={core === c.id} onClick={() => setCore(c.id)}
                className="min-h-11 rounded-xl border-2 px-2 py-1.5 font-display text-sm font-bold transition"
                style={{
                  borderColor: core === c.id ? "var(--accent)" : "var(--border)",
                  background: core === c.id ? "var(--accent-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                {L(lang, c.nameAr, c.nameEn)}
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={togglePower} aria-pressed={on}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
          style={{ background: on ? "var(--bad)" : "var(--accent)" }}>
          <Power className="h-5 w-5" />
          {on ? L(lang, "اقطع التيار", "Cut the current") : L(lang, "شغّل التيار", "Switch the current on")}
        </button>
        <p className="text-center text-sm leading-relaxed text-dim" role="status">
          {on
            ? clips > 0
              ? L(lang, `المغناطيس الكهربي شغال ورفع ${fmtNum(lang, clips)} مشبك — القوة = اللفات × التيار × معامل القلب.`, `The electromagnet is on and lifting ${clips} clips — strength = turns × current × the core factor.`)
              : L(lang, "التيار وصل بس مفيش قوة لسه: التيار صفر أو اللفات قليلة قوي.", "The current is connected but there is no strength yet: the current is zero or the turns are too few.")
            : L(lang, "التيار مقطوع — المغناطيس الكهربي من غير تيار مش مغناطيس خالص.", "The current is off — an electromagnet without current is no magnet at all.")}
        </p>
      </div>

      {/* the two electromagnet challenges */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHALLENGES.slice(4, 6).map((c) => {
          const done = store.challengesDone.includes(c.id);
          return (
            <div key={c.id} className="rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <BatteryCharging className="h-4.5 w-4.5 shrink-0 text-accent" />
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
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "magnet").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useRef(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "magnet", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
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
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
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
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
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
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt} dir={/^[A-Za-z0-9]/.test(opt) ? "ltr" : undefined}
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
export function MagnetLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<MagnetStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<string | null>(null);

  const update = (patch: Partial<MagnetStore>) => {
    setStore((prev) => {
      const next = { ...prev, ...patch };
      next.master =
        next.challengesDone.length >= CHALLENGES.length &&
        next.cardsRead.length >= CARDS.length &&
        next.quizBest >= 5;
      saveStore(next);
      return next;
    });
  };

  const markDone = (id: string) => {
    if (!store.challengesDone.includes(id)) {
      update({ challengesDone: [...store.challengesDone, id] });
    }
  };

  const milestones = [
    store.challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 5,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Magnet className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر المغناطيس والبوصلة", "Magnet & Compass Lab")}</span>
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
            {L(lang, "ثلاث محطات على مغناطيسية حقيقية: خطوط قوة مرسومة من مجال مغناطيس فعلي وبوصلة بتستقر إبرتها على اتجاهه، ومغناطيسان حرّان بيتجاذبوا أو يتنافروا بقانون التربيع العكسي، ومغناطيس كهربي قوته = اللفات × التيار × القلب الحديدي وبيموت لما التيار يقطع. ستة تحديات مستنياك عبر المحطات — خلّصها كلها مع البطاقات والاختبار واكسب شارة «خبير المغناطيس».",
              "Three stations of real magnetism: field lines drawn from an actual magnet's field with a compass whose needle settles along it, two free magnets that attract or repel by the inverse-square law, and an electromagnet whose strength = turns × current × the iron core and dies when the current is cut. Six challenges wait across the stations — finish them all with the cards and the quiz to earn the “Magnet Master” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة خبير المغناطيس — كسبتها!", "Magnet Master badge — earned!")}</>
                  : <><Magnet className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة خبير المغناطيس", "Your road to the Magnet Master badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة خبير المغناطيس", "Magnet Master badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر) · تحركات بوصلتك: ${fmtNum(lang, store.compassMoves)} · تحريرات المغناطيس: ${fmtNum(lang, store.releases)} · تشغيلات المغناطيس الكهربي: ${fmtNum(lang, store.emTrials)}`,
                `Challenges: ${store.challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more) · your compass moves: ${store.compassMoves} · magnet releases: ${store.releases} · electromagnet switch-ons: ${store.emTrials}`)}
            </p>
          </div>
        </section>

        <FieldStation lang={lang} store={store} markDone={markDone} bump={update} />
        <PolesStation lang={lang} store={store} markDone={markDone} bump={update} />
        <ElectromagnetStation lang={lang} store={store} markDone={markDone} bump={update} />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم المغناطيسية", "Magnetism Learn Cards")}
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
        }} />
      </div>
    </main>
  );
}
