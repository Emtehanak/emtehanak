// تعلم لغة الإشارة العربية — Arabic Sign Language learning.
//
// A self-contained learning screen in the Knowledge & Skills Banks:
//   • الأبجدية الإشارية (the manual alphabet): all 28 Arabic letters,
//     each with a hand-pose illustration drawn from its finger
//     configuration (extended / bent / folded per finger), a plain
//     step-by-step description of how to shape the hand, and an
//     example word that starts with the letter.
//   • الأرقام (numbers 0–10) taught as finger counting, the way
//     they are actually signed.
//   • كلمات أساسية (16 everyday words): each sign is broken into
//     where the hand goes, how it moves, and numbered steps, with
//     the situation it is used in.
//   • تدريب تفاعلي (interactive training): rounds that show a hand
//     illustration and ask the student to name the letter, number
//     or word — with instant feedback, a streak, a score out of 10
//     rounds, and a personal best kept on this device.
// Signs follow the unified Arabic sign alphabet as taught in
// Egyptian deaf schools; the intro says plainly that some everyday
// word signs vary a little from one Arab country to another.
// Everything is local reference content — no server action.

import { useMemo, useState, type CSSProperties } from "react";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Droplets, GraduationCap,
Hand, Heart, Home, Moon, RotateCcw, School, Smile, Sparkles, Sun,
Trophy, Users, UtensilsCrossed, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Hand-pose illustration
// ------------------------------------------------------------------
// Each finger is 2 = extended, 1 = bent / half, 0 = folded down.
// Order: [thumb, index, middle, ring, pinky]. The illustration is a
// clear diagram (palm + five fingers whose length and bend follow
// the configuration), so every letter looks visibly different.
type Pose = [number, number, number, number, number];

function HandPose({ pose, size = 120, label }: { pose: Pose; size?: number; label: string }) {
  // Finger x positions and base lengths (index..pinky), drawn upright.
  const fingers = [
    { x: 52, len: 44 }, // index
    { x: 70, len: 50 }, // middle
    { x: 88, len: 44 }, // ring
    { x: 104, len: 34 }, // pinky
  ];
  const stateLen = (base: number, s: number) => (s === 2 ? base : s === 1 ? base * 0.55 : base * 0.22);
  const thumb = pose[0];
  return (
    <svg viewBox="0 0 130 130" width={size} height={size} role="img" aria-label={label} className="shrink-0">
      {/* palm */}
      <rect x={44} y={62} width={68} height={52} rx={16} fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />
      {/* fingers index..pinky */}
      {fingers.map((f, i) => {
        const s = pose[i + 1] ?? 0;
        const len = stateLen(f.len, s);
        return (
          <g key={i}>
            <rect x={f.x} y={66 - len} width={13} height={len + 6} rx={6.5}
              fill={s === 0 ? "var(--surface-2)" : "var(--gold-soft)"}
              stroke="var(--gold)" strokeWidth={2.5} />
            {s === 1 && <line x1={f.x + 1} y1={66 - len + 9} x2={f.x + 12} y2={66 - len + 9} stroke="var(--gold)" strokeWidth={2} />}
          </g>
        );
      })}
      {/* thumb: sticks out to the side when extended, folded across the palm when not */}
      {thumb === 2 && (
        <rect x={22} y={52} width={14} height={40} rx={7} transform="rotate(-38 29 72)"
          fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />
      )}
      {thumb === 1 && (
        <rect x={30} y={66} width={13} height={26} rx={6.5} transform="rotate(-55 36 79)"
          fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />
      )}
      {thumb === 0 && (
        <line x1={52} y1={88} x2={100} y2={88} stroke="var(--gold)" strokeWidth={3} strokeLinecap="round" opacity={0.65} />
      )}
    </svg>
  );
}

function poseText(lang: Lang, pose: Pose): string {
  const names = lang === "ar"
    ? ["الإبهام", "السبابة", "الوسطى", "البنصر", "الخنصر"]
    : ["thumb", "index", "middle", "ring", "pinky"];
  const up: string[] = [];
  const bent: string[] = [];
  const down: string[] = [];
  pose.forEach((s, i) => {
    const n = names[i] ?? "";
    if (s === 2) up.push(n); else if (s === 1) bent.push(n); else down.push(n);
  });
  const parts: string[] = [];
  if (up.length) parts.push(`${L(lang, "مفرود", "extended")}: ${up.join("، ")}`);
  if (bent.length) parts.push(`${L(lang, "مثني", "bent")}: ${bent.join("، ")}`);
  if (down.length && down.length < 5) parts.push(`${L(lang, "مضموم", "folded")}: ${down.join("، ")}`);
  return parts.join(" · ");
}

// ------------------------------------------------------------------
// Alphabet — the 28 letters of the Arabic manual alphabet
// ------------------------------------------------------------------
interface LetterSign {
  letter: string;
  nameAr: string; nameEn: string;
  pose: Pose;
  howAr: string; howEn: string;
  exampleAr: string; exampleEn: string;
}

const LETTERS: LetterSign[] = [
  { letter: "أ", nameAr: "ألف", nameEn: "Alif", pose: [2, 0, 0, 0, 0], howAr: "اقبض أصابعك الأربعة على راحة يدك، وارفع الإبهام وحده لأعلى مستقيمًا — كأنك تقول «واحد» بالإبهام.", howEn: "Fold your four fingers into a fist and raise the thumb alone, straight up.", exampleAr: "أسد", exampleEn: "lion (asad)" },
  { letter: "ب", nameAr: "باء", nameEn: "Ba", pose: [1, 2, 2, 2, 2], howAr: "افرد أصابعك الأربعة ملتصقة ومتجهة لأعلى، والإبهام مثني يلامس جانب السبابة — راحة اليد تواجه من أمامك.", howEn: "Extend the four fingers together pointing up, thumb bent against the index side, palm facing forward.", exampleAr: "باب", exampleEn: "door (bab)" },
  { letter: "ت", nameAr: "تاء", nameEn: "Ta", pose: [2, 2, 2, 0, 0], howAr: "ارفع السبابة والوسطى مفرودتين، والإبهام مفرود بجانبهما، واثنِ البنصر والخنصر على الراحة.", howEn: "Raise index and middle extended with the thumb out beside them; fold ring and pinky into the palm.", exampleAr: "تفاح", exampleEn: "apple (tuffah)" },
  { letter: "ث", nameAr: "ثاء", nameEn: "Tha", pose: [1, 2, 2, 2, 0], howAr: "ارفع السبابة والوسطى والبنصر مفرودة متباعدة قليلًا، واثنِ الخنصر، والإبهام مثني على الراحة.", howEn: "Raise index, middle and ring slightly spread; fold the pinky and bend the thumb across the palm.", exampleAr: "ثعلب", exampleEn: "fox (tha'lab)" },
  { letter: "ج", nameAr: "جيم", nameEn: "Jim", pose: [0, 1, 0, 0, 0], howAr: "اثنِ السبابة على شكل خطّاف (نصف دائرة)، وباقي الأصابع مقبوضة والإبهام يثبّتها من الجانب.", howEn: "Bend the index into a hook shape; the rest of the fingers are folded with the thumb bracing the side.", exampleAr: "جمل", exampleEn: "camel (jamal)" },
  { letter: "ح", nameAr: "حاء", nameEn: "Ha", pose: [1, 1, 1, 1, 1], howAr: "اثنِ أصابعك كلها نصف ثنية كأن يدك تمسك كرة صغيرة، والإبهام بجانب السبابة — اليد على شكل مخلب مفتوح.", howEn: "Half-bend all fingers as if holding a small ball, thumb beside the index — an open claw shape.", exampleAr: "حصان", exampleEn: "horse (hisan)" },
  { letter: "خ", nameAr: "خاء", nameEn: "Kha", pose: [2, 1, 1, 1, 1], howAr: "كشكل الحاء لكن الإبهام مفرود لأعلى بعيدًا عن باقي الأصابع المثنية نصف ثنية.", howEn: "Like Ha, but the thumb is extended upward away from the half-bent fingers.", exampleAr: "خبز", exampleEn: "bread (khubz)" },
  { letter: "د", nameAr: "دال", nameEn: "Dal", pose: [0, 2, 0, 0, 0], howAr: "ارفع السبابة وحدها مفرودة لأعلى، وباقي الأصابع مقبوضة يثبّتها الإبهام من الأمام.", howEn: "Raise the index alone, straight up; the other fingers are folded and held by the thumb.", exampleAr: "دجاجة", exampleEn: "hen (dajaja)" },
  { letter: "ذ", nameAr: "ذال", nameEn: "Dhal", pose: [1, 2, 0, 0, 0], howAr: "كالدال: السبابة مفرودة لأعلى، لكن الإبهام يلامس طرفها من الجانب كأنه يقرصها قرصة خفيفة.", howEn: "Like Dal — index up — but the thumb lightly pinches the side of the index tip.", exampleAr: "ذرة", exampleEn: "corn (dhura)" },
  { letter: "ر", nameAr: "راء", nameEn: "Ra", pose: [0, 2, 2, 0, 0], howAr: "ارفع السبابة والوسطى متقاطعتين (الوسطى فوق السبابة قليلًا)، وباقي الأصابع مقبوضة.", howEn: "Raise index and middle crossed over each other; the rest folded.", exampleAr: "رجل", exampleEn: "man (rajul)" },
  { letter: "ز", nameAr: "زاي", nameEn: "Zay", pose: [0, 2, 1, 0, 0], howAr: "السبابة مفرودة لأعلى والوسطى مثنية فوقها تلامسها، وباقي الأصابع مقبوضة والإبهام يثبّتها.", howEn: "Index extended up with the middle bent over touching it; the rest folded, thumb bracing.", exampleAr: "زهرة", exampleEn: "flower (zahra)" },
  { letter: "س", nameAr: "سين", nameEn: "Sin", pose: [0, 0, 0, 0, 0], howAr: "اقبض يدك قبضة كاملة والأصابع الأربعة فوق الإبهام المضموم بداخلها — قبضة مغلقة تمامًا.", howEn: "Close a full fist with the four fingers over the tucked-in thumb — a fully closed fist.", exampleAr: "سمكة", exampleEn: "fish (samaka)" },
  { letter: "ش", nameAr: "شين", nameEn: "Shin", pose: [1, 0, 0, 0, 0], howAr: "قبضة كاملة كالسين، لكن الإبهام مفرود يلامس جانب القبضة من الخارج.", howEn: "A full fist like Sin, but the thumb lies extended along the outside of the fist.", exampleAr: "شمس", exampleEn: "sun (shams)" },
  { letter: "ص", nameAr: "صاد", nameEn: "Sad", pose: [1, 2, 2, 2, 2], howAr: "افرد أصابعك الأربعة متجهة لأسفل (راحة اليد لأسفل)، والإبهام مثني تحت السبابة — كف مفتوح مقلوب.", howEn: "Extend the four fingers pointing down with the palm down, thumb bent under the index — an open, flipped hand.", exampleAr: "صقر", exampleEn: "falcon (saqr)" },
  { letter: "ض", nameAr: "ضاد", nameEn: "Dad", pose: [2, 2, 2, 2, 2], howAr: "كالصاد لكن الإبهام مفرود بعيدًا عن الأصابع الأربعة المتجهة لأسفل — كف مفتوح مقلوب بإبهام مفتوح.", howEn: "Like Sad, but the thumb is spread away from the four downward fingers.", exampleAr: "ضفدع", exampleEn: "frog (difda')" },
  { letter: "ط", nameAr: "طاء", nameEn: "Ta (emphatic)", pose: [0, 2, 0, 0, 1], howAr: "السبابة مفرودة لأعلى والخنصر مثني يلامس طرف الإبهام المضموم، وباقي الأصابع مقبوضة.", howEn: "Index extended up; the pinky bends to touch the tucked thumb's tip; the rest folded.", exampleAr: "طائرة", exampleEn: "aeroplane (ta'ira)" },
  { letter: "ظ", nameAr: "ظاء", nameEn: "Za (emphatic)", pose: [1, 2, 0, 0, 1], howAr: "كالطاء: السبابة لأعلى، لكن الإبهام مثني يخرج من جانب اليد بدل أن يلامس الخنصر.", howEn: "Like the emphatic Ta — index up — but the thumb sticks out bent from the side of the hand.", exampleAr: "ظبي", exampleEn: "gazelle (zaby)" },
  { letter: "ع", nameAr: "عين", nameEn: "Ain", pose: [0, 1, 1, 1, 1], howAr: "اثنِ الأصابع الأربعة نصف ثنية متقاربة كأنها مخلب ينظر لأسفل، والإبهام مضموم تحتها.", howEn: "Half-bend the four fingers close together like a downward claw; the thumb tucked beneath.", exampleAr: "عين", exampleEn: "eye ('ayn)" },
  { letter: "غ", nameAr: "غين", nameEn: "Ghain", pose: [2, 1, 1, 1, 1], howAr: "كشكل العين (أصابع مثنية كمخلب) لكن الإبهام مفرود لأعلى من جانب اليد.", howEn: "The Ain claw shape, but with the thumb extended upward from the side of the hand.", exampleAr: "غيمة", exampleEn: "cloud (ghayma)" },
  { letter: "ف", nameAr: "فاء", nameEn: "Fa", pose: [1, 2, 2, 2, 1], howAr: "ارفع السبابة والوسطى والبنصر مفرودة، واثنِ الخنصر، والإبهام مثني يلامس طرف السبابة من الجانب.", howEn: "Raise index, middle and ring extended; fold the pinky; the thumb bends to touch the index side.", exampleAr: "فيل", exampleEn: "elephant (fil)" },
  { letter: "ق", nameAr: "قاف", nameEn: "Qaf", pose: [0, 1, 1, 0, 0], howAr: "اثنِ السبابة والوسطى معًا نصف ثنية كأنهما خطّافان متجاوران، وباقي الأصابع مقبوضة والإبهام يثبّتها.", howEn: "Bend index and middle together into two side-by-side hooks; the rest folded, thumb bracing.", exampleAr: "قمر", exampleEn: "moon (qamar)" },
  { letter: "ك", nameAr: "كاف", nameEn: "Kaf", pose: [2, 2, 2, 0, 0], howAr: "السبابة والوسطى مفرودتان على شكل حرف V، والإبهام مفرود يلامس قاعدة الوسطى من الأمام.", howEn: "Index and middle form a V, with the thumb extended touching the base of the middle finger from the front.", exampleAr: "كتاب", exampleEn: "book (kitab)" },
  { letter: "ل", nameAr: "لام", nameEn: "Lam", pose: [2, 2, 0, 0, 0], howAr: "السبابة مفرودة لأعلى والإبهام مفرود أفقيًا بزاوية قائمة معها — يدك ترسم حرف L، وباقي الأصابع مقبوضة.", howEn: "Index points up and the thumb points sideways at a right angle — your hand draws an L; the rest folded.", exampleAr: "ليمون", exampleEn: "lemon (laymun)" },
  { letter: "م", nameAr: "ميم", nameEn: "Mim", pose: [0, 0, 0, 0, 2], howAr: "اقبض أصابعك الأربعة وارفع الخنصر وحده مفرودًا لأعلى — أصغر إصبع هو البطل هنا.", howEn: "Fold the four fingers and raise the pinky alone, extended upward.", exampleAr: "موز", exampleEn: "banana (mawz)" },
  { letter: "ن", nameAr: "نون", nameEn: "Nun", pose: [1, 1, 0, 0, 0], howAr: "السبابة مثنية تلامس طرفها طرفَ الإبهام المثني فيشكّلان حلقة صغيرة، وباقي الأصابع مقبوضة.", howEn: "The bent index tip meets the bent thumb tip forming a small ring; the rest folded.", exampleAr: "نحلة", exampleEn: "bee (nahla)" },
  { letter: "هـ", nameAr: "هاء", nameEn: "Ha (soft)", pose: [0, 1, 1, 0, 0], howAr: "السبابة والوسطى مثنيتان معًا لأسفل كأنهما تنقران، والإبهام مضموم يثبّت باقي الأصابع المقبوضة.", howEn: "Index and middle bend down together as if pecking; the thumb holds the other folded fingers.", exampleAr: "هلال", exampleEn: "crescent (hilal)" },
  { letter: "و", nameAr: "واو", nameEn: "Waw", pose: [1, 0, 0, 0, 2], howAr: "الخنصر مفرود لأعلى والإبهام مثني يلامس أطراف الأصابع الثلاثة المقبوضة (السبابة والوسطى والبنصر).", howEn: "Pinky extended up; the bent thumb touches the tips of the three folded fingers (index, middle, ring).", exampleAr: "وردة", exampleEn: "rose (warda)" },
  { letter: "ي", nameAr: "ياء", nameEn: "Ya", pose: [2, 0, 0, 0, 2], howAr: "ارفع الإبهام والخنصر مفرودين وبعيدين عن بعضهما، واقبض الأصابع الثلاثة الوسطى — إشارة «اتصل بي» الشهيرة.", howEn: "Raise thumb and pinky extended and apart, folding the middle three fingers — the famous 'call me' shape.", exampleAr: "يد", exampleEn: "hand (yad)" },
];

// ------------------------------------------------------------------
// Numbers 0–10 — finger counting signs
// ------------------------------------------------------------------
interface NumSign { n: number; pose: Pose; howAr: string; howEn: string }

const NUMBERS: NumSign[] = [
  { n: 0, pose: [0, 0, 0, 0, 0], howAr: "قبضة مغلقة تمامًا — ولا إصبع مرفوع.", howEn: "A fully closed fist — no finger raised." },
  { n: 1, pose: [0, 2, 0, 0, 0], howAr: "السبابة وحدها مفرودة لأعلى.", howEn: "The index alone, extended up." },
  { n: 2, pose: [0, 2, 2, 0, 0], howAr: "السبابة والوسطى على شكل V.", howEn: "Index and middle in a V shape." },
  { n: 3, pose: [0, 2, 2, 2, 0], howAr: "السبابة والوسطى والبنصر مفرودة.", howEn: "Index, middle and ring extended." },
  { n: 4, pose: [0, 2, 2, 2, 2], howAr: "الأصابع الأربعة مفرودة والإبهام مضموم على الراحة.", howEn: "The four fingers extended, thumb folded across the palm." },
  { n: 5, pose: [2, 2, 2, 2, 2], howAr: "كف مفتوح تمامًا: الأصابع الخمسة مفرودة ومتباعدة.", howEn: "A fully open hand: all five fingers extended and spread." },
  { n: 6, pose: [2, 0, 0, 0, 2], howAr: "كف مفتوح (٥) وارفع الخنصر مرة أخرى بجانب الإبهام — أو اعرض كفًا مفتوحًا وسبابة اليد الأخرى.", howEn: "From the open five, add the pinky emphasis — or show an open hand plus one finger of the other hand." },
  { n: 7, pose: [2, 2, 0, 0, 2], howAr: "إبهام وخنصر وسبابة مفرودة (٥ + ٢ بأصابع اليد الواحدة المفتوحة).", howEn: "Thumb, pinky and index extended (five plus two on one hand)." },
  { n: 8, pose: [2, 2, 2, 0, 2], howAr: "أربعة أصابع مفرودة مع الإبهام — يد شبه مفتوحة بالكامل.", howEn: "Four fingers extended with the thumb — an almost fully open hand." },
  { n: 9, pose: [2, 2, 2, 2, 0], howAr: "الأصابع الأربعة والإبهام مفرودة والخنصر وحده مقبوض.", howEn: "Four fingers and thumb extended; only the pinky folded." },
  { n: 10, pose: [2, 2, 2, 2, 2], howAr: "اليدان معًا مفتوحتان: خمسة وخمسة — اعرض كفيك الاثنين مفتوحين.", howEn: "Both hands open together: five and five — show both palms open." },
];

// ------------------------------------------------------------------
// Everyday words — sign broken into place, movement and steps
// ------------------------------------------------------------------
interface WordSign {
  id: string;
  wordAr: string; wordEn: string;
  icon: typeof Hand;
  placeAr: string; placeEn: string;
  moveAr: string; moveEn: string;
  stepsAr: string[]; stepsEn: string[];
  useAr: string; useEn: string;
  pose: Pose;
}

const WORDS: WordSign[] = [
  { id: "hello", wordAr: "مرحبًا", wordEn: "Hello", icon: Hand, pose: [2, 2, 2, 2, 2],
    placeAr: "بجانب الرأس", placeEn: "Beside the head",
    moveAr: "تلويح خفيف يمينًا ويسارًا", moveEn: "A gentle wave side to side",
    stepsAr: ["ارفع يدك المفتوحة بجانب رأسك وراحتها للأمام.", "لوّح بها مرتين يمينًا ويسارًا مع ابتسامة."],
    stepsEn: ["Raise your open hand beside your head, palm forward.", "Wave it twice side to side with a smile."],
    useAr: "أول كلمة في أي لقاء — التحية العامة في أي وقت.", useEn: "The first word of any meeting — the all-day greeting." },
  { id: "peace", wordAr: "السلام عليكم", wordEn: "Peace be upon you", icon: Sparkles, pose: [1, 2, 2, 2, 2],
    placeAr: "من الصدر إلى الأمام", placeEn: "From the chest forward",
    moveAr: "حركة ممتدة هادئة للأمام", moveEn: "A calm extending movement forward",
    stepsAr: ["ضع يدك المفتوحة على صدرك.", "مدّها للأمام ولأعلى قليلًا كأنك تقدّم السلام لمن أمامك."],
    stepsEn: ["Place your open hand on your chest.", "Extend it forward and slightly up, as if offering peace to the person facing you."],
    useAr: "تحية المسلمين الرسمية — تُقال عند الدخول واللقاء.", useEn: "The formal Muslim greeting — said on entering and meeting." },
  { id: "thanks", wordAr: "شكرًا", wordEn: "Thank you", icon: Heart, pose: [1, 2, 2, 2, 2],
    placeAr: "من الذقن إلى الأمام", placeEn: "From the chin forward",
    moveAr: "حركة واحدة ناعمة للأمام ولأسفل", moveEn: "One soft movement forward and down",
    stepsAr: ["لامس بأطراف أصابع يدك المفتوحة ذقنك.", "ابعد يدك للأمام ولأسفل قليلًا كأنك ترسل الشكر."],
    stepsEn: ["Touch your chin with the fingertips of your open hand.", "Move the hand forward and slightly down, as if sending your thanks."],
    useAr: "بعد أي مساعدة أو هدية أو معروف.", useEn: "After any help, gift or favour." },
  { id: "please", wordAr: "من فضلك", wordEn: "Please", icon: Hand, pose: [1, 2, 2, 2, 2],
    placeAr: "أمام الصدر", placeEn: "In front of the chest",
    moveAr: "دوائر صغيرة على الصدر", moveEn: "Small circles on the chest",
    stepsAr: ["ضع كفك المفتوح على صدرك.", "حرّكه في دوائر صغيرة مرتين وأنت تطلب بأدب."],
    stepsEn: ["Place your open palm on your chest.", "Rub it in small circles twice as you ask politely."],
    useAr: "قبل أي طلب — كلمة الأدب الأولى.", useEn: "Before any request — the first word of politeness." },
  { id: "yes", wordAr: "نعم", wordEn: "Yes", icon: Check, pose: [0, 0, 0, 0, 0],
    placeAr: "أمام الوجه", placeEn: "In front of the face",
    moveAr: "إيماء لأسفل مرتين", moveEn: "Two nods downward",
    stepsAr: ["اقبض يدك أمامك.", "حرّك القبضة لأسفل مرتين كأن رأسك يومئ بالموافقة."],
    stepsEn: ["Make a fist in front of you.", "Nod the fist downward twice, like a head agreeing."],
    useAr: "للموافقة والإجابة بنعم.", useEn: "For agreeing and answering yes." },
  { id: "no", wordAr: "لا", wordEn: "No", icon: X, pose: [0, 2, 2, 0, 0],
    placeAr: "أمام الوجه", placeEn: "In front of the face",
    moveAr: "اهتزاز يمينًا ويسارًا", moveEn: "A shake side to side",
    stepsAr: ["ارفع السبابة والوسطى معًا.", "حرّكهما يمينًا ويسارًا مرتين كأنك تهز رأسك رفضًا."],
    stepsEn: ["Raise index and middle together.", "Shake them side to side twice, like shaking your head in refusal."],
    useAr: "للرفض والإجابة بلا.", useEn: "For refusing and answering no." },
  { id: "sorry", wordAr: "آسف", wordEn: "Sorry", icon: Heart, pose: [0, 0, 0, 0, 0],
    placeAr: "على الصدر", placeEn: "On the chest",
    moveAr: "دوائر بقبضة مغلقة", moveEn: "Circles with a closed fist",
    stepsAr: ["اقبض يدك وضعها على صدرك.", "حرّكها في دوائر صغيرة وأنت تعتذر."],
    stepsEn: ["Make a fist and place it on your chest.", "Move it in small circles as you apologise."],
    useAr: "عند الاعتذار عن خطأ أو تأخير.", useEn: "When apologising for a mistake or a delay." },
  { id: "love", wordAr: "أحبك", wordEn: "I love you", icon: Heart, pose: [2, 2, 0, 0, 2],
    placeAr: "أمام الصدر باتجاه من تحب", placeEn: "In front of the chest, toward your loved one",
    moveAr: "ثابتة مع ابتسامة", moveEn: "Held steady with a smile",
    stepsAr: ["ارفع الإبهام والسبابة والخنصر معًا.", "اقبض الوسطى والبنصر — هذه إشارة الحب العالمية."],
    stepsEn: ["Raise thumb, index and pinky together.", "Fold the middle and ring fingers — this is the universal sign of love."],
    useAr: "للعائلة والأصدقاء المقربين.", useEn: "For family and close friends." },
  { id: "water", wordAr: "ماء", wordEn: "Water", icon: Droplets, pose: [0, 2, 2, 2, 0],
    placeAr: "بجانب الفم", placeEn: "Beside the mouth",
    moveAr: "نقرتان خفيفتان", moveEn: "Two light taps",
    stepsAr: ["شكّل بأصابعك الثلاثة (سبابة ووسطى وبنصر) شكل W.", "انقر بها جانب فمك مرتين — إشارة الشرب والعطش."],
    stepsEn: ["Form a W with three fingers (index, middle, ring).", "Tap the side of your mouth twice — the sign of drinking and thirst."],
    useAr: "عند طلب الماء أو الشعور بالعطش.", useEn: "When asking for water or feeling thirsty." },
  { id: "eat", wordAr: "أكل / جوعان", wordEn: "Food / Hungry", icon: UtensilsCrossed, pose: [1, 1, 1, 1, 1],
    placeAr: "أمام الفم", placeEn: "In front of the mouth",
    moveAr: "حركات متكررة نحو الفم", moveEn: "Repeated movements toward the mouth",
    stepsAr: ["اجمع أطراف أصابعك كلها في نقطة واحدة كأنك تمسك لقمة.", "قرّبها من فمك مرتين كأنك تأكل."],
    stepsEn: ["Pinch all your fingertips together as if holding a bite.", "Bring them to your mouth twice, as if eating."],
    useAr: "للكلام عن الأكل أو الجوع أو وقت الطعام.", useEn: "For talking about food, hunger or mealtime." },
  { id: "school", wordAr: "مدرسة", wordEn: "School", icon: School, pose: [1, 2, 2, 2, 2],
    placeAr: "أمام الصدر", placeEn: "In front of the chest",
    moveAr: "تصفيق خفيف بكفين متقابلين", moveEn: "A gentle clap of facing palms",
    stepsAr: ["واجه كفيك المفتوحين ببعضهما أمام صدرك.", "صفّق بهما تصفيقًا خفيفًا مرتين — حركة التعلم والتصفيق المدرسي."],
    stepsEn: ["Face your open palms toward each other in front of your chest.", "Clap them gently twice — the school applause movement."],
    useAr: "للكلام عن المدرسة والذهاب إليها.", useEn: "For talking about school and going to it." },
  { id: "book", wordAr: "كتاب", wordEn: "Book", icon: BookOpen, pose: [1, 2, 2, 2, 2],
    placeAr: "أمامك على مستوى البطن", placeEn: "In front of you at waist level",
    moveAr: "فتح الكفين كفتح كتاب", moveEn: "Opening the palms like a book",
    stepsAr: ["الصق كفيك المفتوحين ببعضهما ككتاب مغلق.", "افتحهما من جهة الأصابع كأنك تفتح كتابًا وتقرأ."],
    stepsEn: ["Press your open palms together like a closed book.", "Open them from the fingers' side, as if opening a book to read."],
    useAr: "لطلب كتاب أو الكلام عن القراءة والمذاكرة.", useEn: "For asking for a book or talking about reading and study." },
  { id: "friend", wordAr: "صديق", wordEn: "Friend", icon: Users, pose: [0, 1, 1, 0, 0],
    placeAr: "أمام الصدر", placeEn: "In front of the chest",
    moveAr: "تشابك السبابتين بالتبادل", moveEn: "Hooking the two index fingers in turn",
    stepsAr: ["اثنِ سبابتي يديك كخطافين.", "شبّكهما ببعضهما ثم بدّل — إشارة الارتباط والصداقة."],
    stepsEn: ["Bend both index fingers into hooks.", "Hook them together, then switch — the sign of bonding and friendship."],
    useAr: "للكلام عن صديقك أو تقديمه للآخرين.", useEn: "For talking about your friend or introducing them." },
  { id: "family", wordAr: "عائلة / بيت", wordEn: "Family / Home", icon: Home, pose: [1, 1, 1, 1, 1],
    placeAr: "أمام الصدر", placeEn: "In front of the chest",
    moveAr: "دائرة واسعة باليدين معًا", moveEn: "A wide circle with both hands",
    stepsAr: ["اجمع أطراف أصابع يديك معًا أمامك.", "ارسم بهما دائرة واسعة تجمع الكل — كأنها دائرة العائلة."],
    stepsEn: ["Bring both hands' fingertips together in front of you.", "Draw a wide circle gathering everyone — the family circle."],
    useAr: "للكلام عن عائلتك أو بيتك.", useEn: "For talking about your family or your home." },
  { id: "happy", wordAr: "سعيد", wordEn: "Happy", icon: Smile, pose: [1, 2, 2, 2, 2],
    placeAr: "أمام الصدر", placeEn: "In front of the chest",
    moveAr: "صعود الكفين لأعلى مرتين", moveEn: "Both palms rising upward twice",
    stepsAr: ["ضع كفيك المفتوحين أمام صدرك.", "ارفعهما لأعلى مرتين بحماس — السعادة طالعة لفوق."],
    stepsEn: ["Place your open palms in front of your chest.", "Lift them upward twice with energy — happiness rises up."],
    useAr: "للتعبير عن الفرح والنجاح.", useEn: "For expressing joy and success." },
  { id: "learn", wordAr: "أتعلّم", wordEn: "I am learning", icon: GraduationCap, pose: [1, 1, 1, 1, 1],
    placeAr: "من الكتاب إلى الجبهة", placeEn: "From the book to the forehead",
    moveAr: "حركة صاعدة واحدة", moveEn: "One upward movement",
    stepsAr: ["اجمع أطراف أصابعك كأنك تأخذ معلومة من كتاب أمامك.", "ارفع يدك إلى جبهتك وافتح أصابعك — المعلومة دخلت العقل."],
    stepsEn: ["Pinch your fingertips as if taking information from a book in front of you.", "Raise your hand to your forehead and open the fingers — the knowledge entered the mind."],
    useAr: "للكلام عن التعلم والمذاكرة والفهم.", useEn: "For talking about learning, studying and understanding." },
];

const BEST_KEY = "emtehanak-signlang-best-v1";
const LEARNED_KEY = "emtehanak-signlang-learned-v1";
function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
}
function loadLearned(): string[] {
  try {
    const raw = localStorage.getItem(LEARNED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
type Tab = "letters" | "numbers" | "words" | "train";

interface TrainItem {
  kind: "letter" | "number" | "word";
  pose: Pose;
  answer: string;
  options: string[];
  promptAr: string; promptEn: string;
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = a[i]!; a[i] = a[j]!; a[j] = tmp;
  }
  return a;
}

export function SignLanguageScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<Tab>("letters");
  const [selLetter, setSelLetter] = useState<LetterSign>(LETTERS[0]!);
  const [selNum, setSelNum] = useState<NumSign>(NUMBERS[1]!);
  const [selWord, setSelWord] = useState<WordSign>(WORDS[0]!);
  const [learned, setLearned] = useState<string[]>(loadLearned);

  const markLearned = (key: string) => {
    setLearned((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try { localStorage.setItem(LEARNED_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  // ---- interactive training ----
  const [round, setRound] = useState(0);
  const [trainSeed, setTrainSeed] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [trainScore, setTrainScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [trainDone, setTrainDone] = useState(false);
  const [best, setBest] = useState<number>(loadBest);
  const ROUNDS = 10;

  const trainItem: TrainItem = useMemo(() => {
    const pool: TrainItem[] = [
      ...LETTERS.map((x) => ({ kind: "letter" as const, pose: x.pose, answer: x.letter, options: [] as string[], promptAr: "إيه الحرف ده؟", promptEn: "Which letter is this?" })),
      ...NUMBERS.map((x) => ({ kind: "number" as const, pose: x.pose, answer: String(x.n), options: [] as string[], promptAr: "إيه الرقم ده؟", promptEn: "Which number is this?" })),
      ...WORDS.map((x) => ({ kind: "word" as const, pose: x.pose, answer: L(lang, x.wordAr, x.wordEn), options: [] as string[], promptAr: "إيه الكلمة دي؟", promptEn: "Which word is this?" })),
    ];
    const ordered = shuffle(pool, trainSeed * 31 + 7);
    const item = ordered[round % ordered.length]!;
    const sameKind = pool.filter((p) => p.kind === item.kind && p.answer !== item.answer);
    const distractors = shuffle(sameKind, trainSeed * 17 + round * 13 + 3).slice(0, 3).map((p) => p.answer);
    const options = shuffle([item.answer, ...distractors], trainSeed * 7 + round * 5 + 11);
    return { ...item, options };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, trainSeed]);

  const pickOption = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    if (opt === trainItem.answer) {
      setTrainScore((s) => s + 1);
      setStreak((s) => {
        const ns = s + 1;
        setBestStreak((b) => Math.max(b, ns));
        return ns;
      });
    } else {
      setStreak(0);
    }
  };

  const nextRound = () => {
    if (round + 1 >= ROUNDS) {
      setTrainDone(true);
      setBest((b) => {
        const nb = Math.max(b, trainScore);
        try { localStorage.setItem(BEST_KEY, String(nb)); } catch { /* private mode */ }
        return nb;
      });
    } else {
      setRound((r) => r + 1);
      setPicked(null);
    }
  };

  const restartTrain = () => {
    setTrainSeed((s) => s + 1);
    setRound(0);
    setPicked(null);
    setTrainScore(0);
    setStreak(0);
    setBestStreak(0);
    setTrainDone(false);
  };

  const totalLearnable = LETTERS.length + NUMBERS.length + WORDS.length;
  const learnedCount = learned.length;

  const tabs: { id: Tab; labelAr: string; labelEn: string }[] = [
    { id: "letters", labelAr: `الحروف (${LETTERS.length})`, labelEn: `Letters (${LETTERS.length})` },
    { id: "numbers", labelAr: `الأرقام (٠–١٠)`, labelEn: "Numbers (0–10)" },
    { id: "words", labelAr: `كلمات أساسية (${WORDS.length})`, labelEn: `Key words (${WORDS.length})` },
    { id: "train", labelAr: "تدريب تفاعلي", labelEn: "Interactive training" },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Hand className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تعلّم لغة الإشارة العربية", "Learn Arabic Sign Language")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "لغة الإشارة هي لغة الصم وضعاف السمع — لغة كاملة تُرى بالعين وتُقال باليدين والوجه. هنا هتتعلم الأبجدية الإشارية العربية الموحّدة (٢٨ حرفًا) زي ما بتتعلّم في مدارس الصم في مصر، والأرقام من صفر لعشرة، و١٦ كلمة أساسية بتتفكك لمكان اليد وحركتها وخطواتها — وبعدين تدرّب نفسك في اختبار تفاعلي. ملحوظة صادقة: الحروف موحّدة عربيًا، لكن بعض كلمات الحياة اليومية بتختلف حركتها اختلافًا بسيطًا من بلد عربي لآخر.",
          "Sign language is the language of deaf and hard-of-hearing people — a complete language seen with the eyes and spoken with the hands and face. Here you will learn the unified Arabic manual alphabet (28 letters) as taught in Egypt's deaf schools, the numbers 0–10, and 16 key everyday words broken down into hand place, movement and steps — then train yourself in an interactive quiz. An honest note: the letters are unified across the Arab world, but some everyday word signs vary slightly from one Arab country to another.")}
      </p>

      {/* progress */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="text-ink">{L(lang, "تقدّمك في التعلم", "Your learning progress")}</span>
          <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs text-accent">
            {learnedCount} / {totalLearnable} {L(lang, "إشارة فتحتها", "signs opened")}
          </span>
        </div>
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar" aria-valuenow={learnedCount} aria-valuemax={totalLearnable}>
          <div className="h-full rounded-full transition-all" style={{ width: `${(learnedCount / totalLearnable) * 100}%`, background: "var(--accent)" }} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang, "اضغط على أي حرف أو رقم أو كلمة عشان تشوف شرح إشارتها بالتفصيل — وكل إشارة تفتحها بتتحسب في تقدمك على الجهاز ده.",
            "Tap any letter, number or word to see its sign explained in detail — every sign you open counts toward your progress on this device.")}
          {best > 0 && <> · <Trophy className="inline h-3.5 w-3.5 text-gold" /> {L(lang, `أفضل نتيجة تدريب: ${best} من ${ROUNDS}`, `Best training score: ${best} of ${ROUNDS}`)}</>}
        </p>
      </div>

      {/* tabs */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={L(lang, "أقسام لغة الإشارة", "Sign language sections")}>
        {tabs.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id} onClick={() => setTab(tb.id)}
            className="min-h-11 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap"
            style={tab === tb.id
              ? { background: "var(--accent)", color: "#fff" }
              : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            {L(lang, tb.labelAr, tb.labelEn)}
          </button>
        ))}
      </div>

      {/* ---------------- letters ---------------- */}
      {tab === "letters" && (
        <div className="flex flex-col gap-4">
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الإشارة المختارة", "Selected sign")}>
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center rounded-2xl px-3 py-2" style={{ background: "var(--bg)" }}>
                <HandPose pose={selLetter.pose} size={118} label={L(lang, `إشارة حرف ${selLetter.nameAr}`, `Sign for the letter ${selLetter.nameEn}`)} />
                <span className="mt-1 text-[11px] font-bold text-dim">{poseText(lang, selLetter.pose)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-4xl font-black leading-none text-ink">{selLetter.letter}
                  <span className="ms-2 align-middle font-display text-base font-bold text-accent">{L(lang, selLetter.nameAr, selLetter.nameEn)}</span>
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-ink">{L(lang, selLetter.howAr, selLetter.howEn)}</p>
                <p className="mt-2.5 flex items-start gap-2 rounded-2xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-accent">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{L(lang, "كلمة تبدأ بالحرف: ", "A word starting with the letter: ")}<strong>{L(lang, selLetter.exampleAr, selLetter.exampleEn)}</strong></span>
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-4 gap-2" role="list" aria-label={L(lang, "كل الحروف", "All letters")}>
            {LETTERS.map((x) => {
              const isSel = selLetter.letter === x.letter;
              const isLearned = learned.includes(`L:${x.letter}`);
              return (
                <button key={x.letter} type="button" onClick={() => { setSelLetter(x); markLearned(`L:${x.letter}`); }}
                  aria-pressed={isSel} aria-label={L(lang, `حرف ${x.nameAr}`, `Letter ${x.nameEn}`)}
                  className="relative flex flex-col items-center rounded-2xl border bg-surface px-1 py-2.5 shadow-sm transition active:scale-[0.97]"
                  style={{ borderColor: isSel ? "var(--accent)" : "var(--border)", borderWidth: isSel ? 2 : 1 }}>
                  <HandPose pose={x.pose} size={52} label="" />
                  <span className="mt-0.5 font-display text-xl font-black leading-none text-ink">{x.letter}</span>
                  <span className="text-[10px] font-bold text-dim">{L(lang, x.nameAr, x.nameEn)}</span>
                  {isLearned && <Check className="absolute end-1.5 top-1.5 h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-dim">
            {L(lang, "ازاي تحفظ الأبجدية بسرعة؟ اتعلمها في مجموعات من ٤ حروف وسمّعها على نفسك قدام المراية — إيدك لازم تبان كاملة للي قدامك، وراحة اليد في معظم الحروف بتواجه الشخص اللي بتكلمه.",
              "How to memorise the alphabet fast? Learn it in groups of four letters and practise in a mirror — your whole hand must be visible to the person facing you, and in most letters the palm faces them.")}
          </p>
        </div>
      )}

      {/* ---------------- numbers ---------------- */}
      {tab === "numbers" && (
        <div className="flex flex-col gap-4">
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الرقم المختار", "Selected number")}>
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center rounded-2xl px-3 py-2" style={{ background: "var(--bg)" }}>
                <HandPose pose={selNum.pose} size={118} label={L(lang, `إشارة الرقم ${selNum.n}`, `Sign for the number ${selNum.n}`)} />
                <span className="mt-1 text-[11px] font-bold text-dim">{poseText(lang, selNum.pose)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-4xl font-black leading-none text-ink" dir="ltr">{selNum.n}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-ink">{L(lang, selNum.howAr, selNum.howEn)}</p>
                <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-accent">
                  {selNum.n === 10
                    ? L(lang, "العشرة هي الإشارة الوحيدة هنا اللي بتستخدم اليدين معًا.", "Ten is the only sign here that uses both hands together.")
                    : L(lang, "الأرقام من صفر لتسعة بتتعمل بيد واحدة — عدّ على أصابعك وانت بتتعلمها.", "Numbers from zero to nine are made with one hand — count on your fingers as you learn them.")}
                </p>
              </div>
            </div>
          </section>
          <div className="grid grid-cols-4 gap-2" role="list" aria-label={L(lang, "كل الأرقام", "All numbers")}>
            {NUMBERS.map((x) => {
              const isSel = selNum.n === x.n;
              const isLearned = learned.includes(`N:${x.n}`);
              return (
                <button key={x.n} type="button" onClick={() => { setSelNum(x); markLearned(`N:${x.n}`); }}
                  aria-pressed={isSel} aria-label={L(lang, `رقم ${x.n}`, `Number ${x.n}`)}
                  className="relative flex flex-col items-center rounded-2xl border bg-surface px-1 py-2.5 shadow-sm transition active:scale-[0.97]"
                  style={{ borderColor: isSel ? "var(--accent)" : "var(--border)", borderWidth: isSel ? 2 : 1 }}>
                  <HandPose pose={x.pose} size={52} label="" />
                  <span className="mt-0.5 font-display text-xl font-black leading-none text-ink" dir="ltr">{x.n}</span>
                  {isLearned && <Check className="absolute end-1.5 top-1.5 h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- words ---------------- */}
      {tab === "words" && (
        <div className="flex flex-col gap-4">
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الكلمة المختارة", "Selected word")}>
            <div className="flex items-center gap-3">
              <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-accentsoft p-3 text-accent">
                <selWord.icon className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-black leading-snug text-ink">{L(lang, selWord.wordAr, selWord.wordEn)}</h2>
                <p className="text-sm text-dim">{L(lang, selWord.wordEn, selWord.wordAr)}</p>
              </div>
              <div className="ms-auto"><HandPose pose={selWord.pose} size={76} label={L(lang, `شكل اليد في إشارة ${selWord.wordAr}`, `Hand shape in the sign for ${selWord.wordEn}`)} /></div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl px-2 py-2.5" style={{ background: "var(--bg)" }}>
                <p className="text-[11px] font-bold text-dim">{L(lang, "مكان اليد", "Hand place")}</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{L(lang, selWord.placeAr, selWord.placeEn)}</p>
              </div>
              <div className="rounded-2xl px-2 py-2.5" style={{ background: "var(--bg)" }}>
                <p className="text-[11px] font-bold text-dim">{L(lang, "الحركة", "Movement")}</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{L(lang, selWord.moveAr, selWord.moveEn)}</p>
              </div>
            </div>
            <ol className="mt-3 flex list-none flex-col gap-2">
              {(lang === "ar" ? selWord.stepsAr : selWord.stepsEn).map((s, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-display text-xs font-black text-white">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 rounded-2xl bg-goldsoft px-3 py-2 text-sm leading-relaxed" style={{ color: "var(--gold)" }}>
              <strong>{L(lang, "بتتقال إمتى؟ ", "When is it used? ")}</strong>{L(lang, selWord.useAr, selWord.useEn)}
            </p>
          </section>

          <div className="grid grid-cols-2 gap-2" role="list" aria-label={L(lang, "كل الكلمات", "All words")}>
            {WORDS.map((x) => {
              const isSel = selWord.id === x.id;
              const isLearned = learned.includes(`W:${x.id}`);
              return (
                <button key={x.id} type="button" onClick={() => { setSelWord(x); markLearned(`W:${x.id}`); }}
                  aria-pressed={isSel}
                  className="relative flex items-center gap-2.5 rounded-2xl border bg-surface p-3 text-start shadow-sm transition active:scale-[0.98]"
                  style={{ borderColor: isSel ? "var(--accent)" : "var(--border)", borderWidth: isSel ? 2 : 1 }}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                    <x.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-base font-bold text-ink">{L(lang, x.wordAr, x.wordEn)}</span>
                    <span className="block truncate text-[11px] text-dim">{L(lang, x.placeAr, x.placeEn)}</span>
                  </span>
                  {isLearned && <Check className="absolute end-2 top-2 h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
                </button>
              );
            })}
          </div>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <BookOpen className="h-5 w-5 text-accent" /> {L(lang, "كلماتك الأولى في جملة", "Your first words in a sentence")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-dim">
              {L(lang, "جرّب تقول الجملة دي بالإشارة: «مرحبًا — أنا صديقك، أتعلّم لغة الإشارة، شكرًا!» — اعمل إشارات: مرحبًا، صديق، أتعلّم، شكرًا، واحدة ورا التانية. في لغة الإشارة ترتيب الكلمات أبسط من الكلام، وتعابير وشّك جزء من الجملة: ارفع حواجبك مع السؤال، وابتسم مع الكلمات الحلوة.",
                "Try signing this sentence: 'Hello — I am your friend, I am learning sign language, thank you!' — make the signs for hello, friend, learn and thank-you one after another. In sign language the word order is simpler than speech, and your facial expression is part of the sentence: raise your eyebrows for a question and smile with kind words.")}
            </p>
          </section>
        </div>
      )}

      {/* ---------------- training ---------------- */}
      {tab === "train" && (
        <div className="flex flex-col gap-4">
          {!trainDone ? (
            <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "جولة تدريب", "Training round")}>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-accentsoft px-3 py-1 text-xs font-bold text-accent">
                  {L(lang, `الجولة ${round + 1} من ${ROUNDS}`, `Round ${round + 1} of ${ROUNDS}`)}
                </span>
                <span className="flex items-center gap-2 text-xs font-bold text-dim">
                  <span>{L(lang, `النقاط: ${trainScore}`, `Score: ${trainScore}`)}</span>
                  {streak >= 2 && <span style={{ color: "var(--gold)" }}>🔥 {streak}</span>}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${((round) / ROUNDS) * 100}%`, background: "var(--accent)" }} />
              </div>
              <div className="mt-4 flex flex-col items-center">
                <div className="rounded-3xl px-6 py-3" style={{ background: "var(--bg)" }}>
                  <HandPose pose={trainItem.pose} size={140} label={L(lang, "إشارة للتعرف عليها", "A sign to identify")} />
                </div>
                <p className="mt-1 text-xs font-bold text-dim">{poseText(lang, trainItem.pose)}</p>
                <h2 className="mt-3 font-display text-lg font-bold text-ink">
                  {trainItem.kind === "letter" ? L(lang, "إيه الحرف ده؟", "Which letter is this?")
                    : trainItem.kind === "number" ? L(lang, "إيه الرقم ده؟", "Which number is this?")
                    : L(lang, "إيه الكلمة اللي شكل إيدها كده؟", "Which word has this hand shape?")}
                </h2>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label={L(lang, "اختر الإجابة", "Choose the answer")}>
                {trainItem.options.map((opt) => {
                  const isAnswer = opt === trainItem.answer;
                  const isPicked = picked === opt;
                  let style: CSSProperties = { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" };
                  if (picked !== null && isAnswer) style = { border: "2px solid var(--good)", color: "var(--good)", background: "var(--good-soft)" };
                  else if (isPicked) style = { border: "2px solid var(--bad)", color: "var(--bad)", background: "var(--bad-soft)" };
                  return (
                    <button key={opt} type="button" role="radio" aria-checked={isPicked} disabled={picked !== null}
                      onClick={() => pickOption(opt)}
                      className="flex min-h-13 items-center justify-center gap-2 rounded-2xl px-3 py-3 font-display text-lg font-black disabled:opacity-90" style={style}>
                      {opt}
                      {picked !== null && isAnswer && <Check className="h-5 w-5" />}
                      {isPicked && !isAnswer && <X className="h-5 w-5" />}
                    </button>
                  );
                })}
              </div>
              {picked !== null && (
                <div className="pop-in mt-4">
                  <p className="rounded-2xl px-3.5 py-2.5 text-center text-sm font-bold leading-relaxed"
                    style={picked === trainItem.answer
                      ? { background: "var(--good-soft)", color: "var(--good)" }
                      : { background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
                    {picked === trainItem.answer
                      ? L(lang, "صح! إشارة مضبوطة — كمّل كده.", "Correct! A spot-on sign — keep going.")
                      : L(lang, `مش دي — الإجابة الصح: ${trainItem.answer}. بص على شكل الأصابع وقارنه ببطاقة الإشارة في قسم التعلم.`, `Not this one — the correct answer is: ${trainItem.answer}. Look at the finger shape and compare it with the sign's card in the learning sections.`)}
                  </p>
                  <button type="button" onClick={nextRound}
                    className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                    {round + 1 >= ROUNDS ? L(lang, "شوف النتيجة", "See the result") : L(lang, "الجولة اللي بعدها", "Next round")}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm" aria-label={L(lang, "نتيجة التدريب", "Training result")}>
              <Trophy className="mx-auto h-11 w-11" style={{ color: "var(--gold)" }} />
              <p className="mt-2 font-display text-2xl font-black text-ink">
                {L(lang, `جبت ${trainScore} من ${ROUNDS}`, `You scored ${trainScore} of ${ROUNDS}`)}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-dim">
                {trainScore === ROUNDS
                  ? L(lang, "علامة كاملة! بقيت تقرا الإشارات زي المترجمين.", "A perfect score! You read signs like an interpreter.")
                  : trainScore >= 7
                    ? L(lang, "ممتاز — عينك بقت تلقط شكل الإشارة بسرعة. راجع اللي غلطت فيه وجرّب تاني.", "Excellent — your eye now catches sign shapes quickly. Review your misses and try again.")
                    : L(lang, "بداية كويسة! ارجع لقسم الحروف والكلمات، بص على كل إشارة بتركيز، وبعدين تعالى درّب نفسك تاني.", "A good start! Go back to the letters and words, study each sign carefully, then come back and train again.")}
              </p>
              <p className="mx-auto mt-3 w-fit rounded-full bg-accentsoft px-3.5 py-1.5 text-sm font-bold text-accent">
                {L(lang, `أطول سلسلة صح: ${bestStreak}`, `Longest correct streak: ${bestStreak}`)}
                {best > 0 && <> · {L(lang, `الأفضل على الجهاز: ${best}`, `Device best: ${best}`)}</>}
              </p>
              <button type="button" onClick={restartTrain}
                className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                <RotateCcw className="h-5 w-5" /> {L(lang, "تدريب جديد", "New training")}
              </button>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <GraduationCap className="h-5 w-5 text-accent" /> {L(lang, "آداب الكلام مع شخص أصم", "Etiquette with a deaf person")}
            </h2>
            <ul className="mt-2 flex list-none flex-col gap-1.5 text-sm leading-relaxed text-dim">
              <li>• {L(lang, "بص في عينه وانت بتكلّمه — التواصل البصري هو «الإنصات» في لغة الإشارة.", "Look them in the eye as you sign — eye contact is 'listening' in sign language.")}</li>
              <li>• {L(lang, "لو عايز تناديه، لوّح بيدك أو اضغط على كتفه بلطف — مش بالصوت.", "To get their attention, wave your hand or tap their shoulder gently — not your voice.")}</li>
              <li>• {L(lang, "اتكلم بجمل قصيرة وواضحة وخلي وشّك معبّر — الوش بيحمل نص المعنى.", "Use short, clear sentences and keep your face expressive — the face carries half the meaning.")}</li>
              <li>• {L(lang, "ما تقاطعش إيدين حد بيوقّع — زي ما بتقاطعش كلام حد بيتكلم.", "Don't interrupt the hands of someone signing — just as you wouldn't interrupt someone speaking.")}</li>
            </ul>
          </section>
        </div>
      )}
    </main>
  );
}
