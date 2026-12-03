// محاكاة أطوار القمر — moon phases simulation.
//
// One question drives the whole screen: why does the moon change
// shape every night? Two linked scenes answer it:
//
// 1) The orbit scene (top-down, looking at the Earth–moon system
//    from above the north pole): the sun sits far to the right, its
//    light arriving as parallel rays, and the moon travels its
//    orbit around the Earth over one synodic month (29.53 days).
//    The small moon on the orbit is always lit on its sunward half —
//    the lit half NEVER changes; what changes is where the moon
//    stands relative to us. Four position labels (new / first
//    quarter / full / last quarter) anchor the geometry.
//
// 2) The view from Earth: the big moon disc exactly as an observer
//    in Egypt sees it, drawn with the real terminator geometry —
//    the illuminated fraction k = (1 − cos θ) / 2 for the phase
//    angle θ, the lit limb on the right while waxing and on the
//    left while waning, the terminator a true half-ellipse of
//    semi-axis R·|cos θ|. Eight tappable phase cards (محاق، هلال
//    متزايد، تربيع أول، أحدب متزايد، بدر، أحدب متناقص، تربيع
//    أخير، هلال متناقص) jump the month to each phase, each with
//    its day range, a plain-words explanation, a fact and when to
//    watch for it in the sky.
//
// Concept cards separate the phases from a lunar eclipse (Earth's
// shadow is NOT what makes the crescent — the dark part is the
// moon's own night side; an eclipse needs the full moon and an
// exact alignment the 5°-tilted orbit rarely gives), explain the
// 29.5-day lunar month behind the Hijri calendar, the ~50-minute
// daily moonrise delay, and why we always see the same face
// (synchronous rotation). A 5-question quiz closes the screen.
// All content is standard curriculum astronomy computed locally;
// nothing is fetched.

import { useEffect, useState } from "react";
import {
CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Eye, Moon,
Pause, Play, RotateCcw, Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const DEG = Math.PI / 180;

// The synodic month: new moon to new moon.
const SYNODIC = 29.53;

// Illuminated fraction of the disc for a phase angle in degrees
// (0° = new, 90° = first quarter, 180° = full, 270° = last quarter).
function illumination(thetaDeg: number): number {
  return (1 - Math.cos(thetaDeg * DEG)) / 2;
}

// SVG path of the LIT part of a moon disc of radius R centred on
// (0,0), as seen from Earth (northern hemisphere): the lit limb is
// the right semicircle while waxing (θ < 180°) and the left one
// while waning; the terminator is a half-ellipse whose semi-axis is
// R·|cos θ|, bulging toward the lit limb for a crescent and away
// from it for a gibbous moon. At θ = 0 the two arcs coincide (new
// moon, nothing lit); at θ = 180° they complete the full disc.
function litPath(R: number, thetaDeg: number): string {
  const th = ((thetaDeg % 360) + 360) % 360;
  const c = Math.cos(th * DEG);
  const rx = Math.max(0.01, R * Math.abs(c));
  const waxing = th <= 180;
  const limbSweep = waxing ? 1 : 0;
  const termSweep = c > 0 ? (waxing ? 0 : 1) : waxing ? 1 : 0;
  return `M 0 ${-R} A ${R} ${R} 0 0 ${limbSweep} 0 ${R} A ${rx.toFixed(2)} ${R} 0 0 ${termSweep} 0 ${-R} Z`;
}

// ------------------------------------------------------------------
// The eight phases
// ------------------------------------------------------------------
interface PhaseDef {
  id: string;
  nameAr: string; nameEn: string;
  daysAr: string; daysEn: string;
  descAr: string; descEn: string;
  factAr: string; factEn: string;
  watchAr: string; watchEn: string;
}

const PHASES: PhaseDef[] = [
  {
    id: "new",
    nameAr: "المحاق", nameEn: "New Moon",
    daysAr: "اليوم ٠ – ١", daysEn: "Day 0 – 1",
    descAr: "القمر واقف بين الأرض والشمس بالضبط: وجهه المضيء مواجه للشمس وبعيد عنا، والوجه اللي بيبصّ علينا في عزّ ليله — فلا نرى من القمر شيئًا أصلًا.",
    descEn: "The moon stands exactly between the Earth and the sun: its lit face points at the sun, away from us, and the face turned toward us is in deep night — so we see no moon at all.",
    factAr: "في المحاق يشرق القمر مع الشمس ويغرب معها تقريبًا، فلا يظهر في سماء الليل أبدًا — ولو صادف المحاذاة تمامًا حصل كسوف للشمس.",
    factEn: "At new moon the moon rises and sets with the sun, so it never appears in the night sky — and if the alignment is exact, a solar eclipse happens.",
    watchAr: "لا يُرى ليلًا — قريب من الشمس نهارًا",
    watchEn: "Not visible at night — near the sun by day",
  },
  {
    id: "waxing-crescent",
    nameAr: "الهلال المتزايد", nameEn: "Waxing Crescent",
    daysAr: "اليوم ١ – ٦", daysEn: "Day 1 – 6",
    descAr: "يبدأ القمر يبعد عن الشمس في مداره، فنلمح خيطًا رفيعًا مضيئًا من جهته الغربية (اليمين وانت باصص لجهة الجنوب)، وكل ليلة الخيط يعرض أكثر ويتأخر غروبه.",
    descEn: "The moon starts moving away from the sun along its orbit, so we glimpse a thin lit thread on its western side (the right as you face south), and every night the thread widens and sets later.",
    factAr: "هلال أول الشهر هو علامة بداية الشهر الهجري: برؤيته يبدأ رمضان، وبرؤية هلال شوال يأتي العيد.",
    factEn: "The first crescent marks the start of a Hijri month: Ramadan begins at its sighting, and Shawwal's crescent brings Eid.",
    watchAr: "يُرى بعد غروب الشمس بقليل في جهة الغرب",
    watchEn: "Seen shortly after sunset in the west",
  },
  {
    id: "first-quarter",
    nameAr: "التربيع الأول", nameEn: "First Quarter",
    daysAr: "حوالي اليوم ٧٫٤", daysEn: "Around day 7.4",
    descAr: "بعد أسبوع من المحاق قطع القمر ربع مداره حول الأرض، فصارت الشمس تضيء نصفه اللي بنشوفه بالضبط: نصف قرص مضيء ونصف مظلم، والخط الفاصل بينهما مستقيم.",
    descEn: "A week after new moon the moon has covered a quarter of its orbit, so the sun lights exactly half of the face we see: half the disc bright, half dark, with a straight dividing line.",
    factAr: "اسمه «تربيع» لأن القمر قطع ربع مداره، ولأن زاوية الشمس–الأرض–القمر صارت قائمة (٩٠°). يشرق وقت الظهر ويغرب وقت منتصف الليل.",
    factEn: "It is called a “quarter” because the moon has covered a quarter of its orbit and the sun–Earth–moon angle is a right angle (90°). It rises around noon and sets around midnight.",
    watchAr: "يظهر من بعد الظهر ويبقى حتى منتصف الليل",
    watchEn: "Up from the afternoon until midnight",
  },
  {
    id: "waxing-gibbous",
    nameAr: "الأحدب المتزايد", nameEn: "Waxing Gibbous",
    daysAr: "اليوم ٨ – ١٤", daysEn: "Day 8 – 14",
    descAr: "أكثر من نصف الوجه مضيء والجزء المضيء منتفخ ومنحنٍ كسنام الجمل — ومن هنا جاء اسم «الأحدب» — وكل ليلة يقترب القمر من الامتلاء الكامل.",
    descEn: "More than half the face is lit and the lit part bulges like a camel's hump — that is where “gibbous” (humped) comes from — and every night the moon draws closer to full.",
    factAr: "في هذا الطور يظهر القمر في السماء من العصر تقريبًا ويظل مضيئًا حتى ساعة متأخرة من الليل، فينفع للمذاكرة والمشي ليلًا قبل أيام البدر.",
    factEn: "In this phase the moon is in the sky from about mid-afternoon until late at night, lighting the way in the run-up to the full moon.",
    watchAr: "يُرى من بعد العصر حتى ساعة متأخرة من الليل",
    watchEn: "Seen from mid-afternoon until late at night",
  },
  {
    id: "full",
    nameAr: "البدر", nameEn: "Full Moon",
    daysAr: "حوالي اليوم ١٤٫٨", daysEn: "Around day 14.8",
    descAr: "الأرض واقفة بين الشمس والقمر: الشمس تضيء وجه القمر المواجه لنا كله، فنراه قرصًا كاملًا منوّرًا. قطع القمر نصف مداره منذ المحاق.",
    descEn: "The Earth stands between the sun and the moon: the sun lights the moon's whole Earth-facing side, so we see a complete bright disc. The moon has covered half its orbit since new moon.",
    factAr: "البدر يشرق مع غروب الشمس بالضبط ويغرب مع شروقها، فينوّر الليل كله. وليالي ١٣ و١٤ و١٥ من الشهر الهجري تُسمى «الأيام البيض» لبياض لياليها بنور القمر.",
    factEn: "The full moon rises exactly at sunset and sets at sunrise, lighting the whole night. The nights of the 13th, 14th and 15th of a Hijri month are called “the white days” for their moonlit brightness.",
    watchAr: "يشرق عند الغروب ويبقى طول الليل",
    watchEn: "Rises at sunset and stays all night",
  },
  {
    id: "waning-gibbous",
    nameAr: "الأحدب المتناقص", nameEn: "Waning Gibbous",
    daysAr: "اليوم ١٦ – ٢١", daysEn: "Day 16 – 21",
    descAr: "بعد البدر يبدأ النور ينقص من الجهة الغربية للقمر (اليمين كما نراه)، لكن أكثر من نصفه لسه مضيء — القمر دلوقتي في رحلة الرجوع نحو الشمس.",
    descEn: "After the full moon the light starts shrinking from the moon's western side (the right as we see it), though more than half is still lit — the moon is now on its way back toward the sun.",
    factAr: "كل ليلة يتأخر شروق القمر حوالي ٥٠ دقيقة عن الليلة اللي قبلها، ففي هذا الطور يشرق بعد الغروب بساعات ويظل في السماء لما بعد الفجر.",
    factEn: "Each night the moon rises about 50 minutes later than the night before, so in this phase it rises hours after sunset and stays in the sky past dawn.",
    watchAr: "يُرى من الليل المتأخر حتى الصباح",
    watchEn: "Seen from late night into the morning",
  },
  {
    id: "last-quarter",
    nameAr: "التربيع الأخير", nameEn: "Last Quarter",
    daysAr: "حوالي اليوم ٢٢٫١", daysEn: "Around day 22.1",
    descAr: "قطع القمر ثلاثة أرباع مداره، ونرى نصفه مضيئًا من جديد — لكن النصف المضيء المرة دي هو الشرقي (اليسار كما نراه)، عكس التربيع الأول تمامًا.",
    descEn: "The moon has covered three quarters of its orbit and we see half of it lit again — but this time the lit half is the eastern one (the left as we see it), the exact mirror of the first quarter.",
    factAr: "يشرق التربيع الأخير حوالي منتصف الليل ويُرى عاليًا في سماء الصباح — لو صحيت بدري هتلاقيه فوق راسك تقريبًا وقت الشروق.",
    factEn: "The last quarter rises around midnight and is seen high in the morning sky — wake up early and you will find it almost overhead at sunrise.",
    watchAr: "يشرق حوالين منتصف الليل ويُرى في الصباح",
    watchEn: "Rises around midnight; seen in the morning",
  },
  {
    id: "waning-crescent",
    nameAr: "الهلال المتناقص", nameEn: "Waning Crescent",
    daysAr: "اليوم ٢٣ – ٢٩", daysEn: "Day 23 – 29",
    descAr: "رجع القمر يقترب من الشمس، فلم يبقَ من نوره إلا خيط رفيع مضيء من جهته الشرقية (اليسار)، يرفعّ كل ليلة حتى يختفي في المحاق ويبدأ شهر قمري جديد.",
    descEn: "The moon has come back near the sun, and all that remains of its light is a thin thread on its eastern side (the left), thinning every night until it vanishes into the new moon and a new lunar month begins.",
    factAr: "هلال آخر الشهر يُرى قبل شروق الشمس في جهة الشرق، وقد شبّهه القرآن الكريم بـ«العُرجون القديم» — عذق النخل اليابس المنحني.",
    factEn: "The old crescent is seen before sunrise in the east; the Qur'an likens it to “the old date-stalk” — the withered, curved palm frond.",
    watchAr: "يُرى قبل الفجر في جهة الشرق",
    watchEn: "Seen before dawn in the east",
  },
];

// Phase index (0..7) for a phase angle: each phase spans 45° of
// the orbit, centred on its classic position.
function phaseIndex(thetaDeg: number): number {
  const th = ((thetaDeg % 360) + 360) % 360;
  return Math.floor(((th + 22.5) % 360) / 45);
}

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
    qAr: "إيه السبب الحقيقي لتغيّر شكل القمر من ليلة للتانية (أطواره)؟",
    qEn: "What is the real reason the moon's shape changes from night to night (its phases)?",
    optsAr: ["ظل الأرض بيقع عليه كل شهر", "دوران القمر حول الأرض فبنرى أجزاء مختلفة من نصفه المضيء", "القمر بيكبر ويصغر فعلًا", "السحاب بيغطي أجزاء مختلفة منه"],
    optsEn: ["The Earth's shadow falls on it every month", "The moon orbits the Earth, so we see different parts of its lit half", "The moon really grows and shrinks", "Clouds cover different parts of it"],
    answer: 1,
    whyAr: "الشمس بتضيء نصف القمر دائمًا — النصف المواجه لها. وبدوران القمر حول الأرض بتتغير الزاوية اللي بنشوفه منها، فبنرى مرة النصف المضيء كله (بدر) ومرة ولا حتة منه (محاق) ومرة خليط بينهما (هلال وأحدب وتربيع). أما ظل الأرض فده الخسوف، وبيحصل نادرًا.",
    whyEn: "The sun always lights the moon's sunward half. As the moon orbits the Earth, the angle we view it from changes, so we see all of the lit half (full), none of it (new), or a mix (crescent, gibbous, quarter). The Earth's shadow is an eclipse — and that is rare.",
  },
  {
    qAr: "في ليلة البدر، ترتيب الشمس والأرض والقمر بيكون…",
    qEn: "On the night of the full moon, the order of sun, Earth and moon is…",
    optsAr: ["القمر بين الأرض والشمس", "الأرض بين الشمس والقمر", "الشمس بين الأرض والقمر", "القمر خلف الشمس"],
    optsEn: ["The moon between the Earth and the sun", "The Earth between the sun and the moon", "The sun between the Earth and the moon", "The moon behind the sun"],
    answer: 1,
    whyAr: "في البدر الأرض في المنتصف: الشمس تضيء وجه القمر المواجه لنا كله. أما القمر بين الأرض والشمس فده المحاق.",
    whyEn: "At full moon the Earth is in the middle, so the sun lights the moon's whole Earth-facing side. The moon between Earth and sun is the new moon instead.",
  },
  {
    qAr: "الجزء المظلم اللي بنشوفه من القمر في طور الهلال هو…",
    qEn: "The dark part we see on the crescent moon is…",
    optsAr: ["ظل الأرض واقع عليه", "الجانب الليلي من القمر نفسه — الجزء غير المواجه للشمس", "حفرة عملاقة على سطح القمر", "ظل الشمس"],
    optsEn: ["The Earth's shadow on it", "The moon's own night side — the part not facing the sun", "A giant crater on its surface", "The sun's shadow"],
    answer: 1,
    whyAr: "القمر كرة زي الأرض: نصفه المواجه للشمس «نهار» والنصف التاني «ليل». في الهلال بنشوف حتة صغيرة من نصفه النهاري وجزءًا من نصفه الليلي باين غامق جنبها.",
    whyEn: "The moon is a ball like the Earth: its sunward half is “day” and the other half is “night”. In the crescent we see a small piece of its day side, with part of its night side showing dark beside it.",
  },
  {
    qAr: "خسوف القمر بيحصل لما…",
    qEn: "A lunar eclipse happens when…",
    optsAr: ["القمر يعدي قدام الشمس", "ظل الأرض يقع على القمر — ولا يحدث إلا في طور البدر", "القمر يدخل طور المحاق", "السحاب الكثيف يغطي القمر"],
    optsEn: ["The moon passes in front of the sun", "The Earth's shadow falls on the moon — and it can only happen at full moon", "The moon enters the new-moon phase", "Thick clouds cover the moon"],
    answer: 1,
    whyAr: "الخسوف محتاج الأرض بين الشمس والقمر (طور البدر) وعلى خط مستقيم واحد تمامًا. ومدار القمر مائل حوالي ٥° عن مدار الأرض، فالمحاذاة الدقيقة دي نادرة — عشان كده الخسوف مش بيحصل كل بدر.",
    whyEn: "An eclipse needs the Earth between the sun and the moon (full moon) in one exact straight line. The moon's orbit is tilted about 5° to the Earth's, so that exact alignment is rare — which is why there is no eclipse at every full moon.",
  },
  {
    qAr: "ليه بنشوف نفس وجه القمر دائمًا ولا نرى وجهه التاني أبدًا من الأرض؟",
    qEn: "Why do we always see the same face of the moon and never its other side from Earth?",
    optsAr: ["لأن القمر لا يدور حول نفسه أصلًا", "لأنه يدور حول نفسه في نفس المدة اللي بيدور فيها حول الأرض", "لأن الوجه التاني مظلم على طول", "لأن الجاذبية مخبية الوجه التاني"],
    optsEn: ["Because the moon does not rotate at all", "Because it rotates on its axis in exactly the time it takes to orbit the Earth", "Because the other side is always dark", "Because gravity hides the other side"],
    answer: 1,
    whyAr: "القمر بيدور حول نفسه مرة كل ٢٧٫٣ يوم — وهي نفس مدة دورته حول الأرض بالضبط — فالوجه نفسه بيقابلنا دائمًا. دي اسمها «الدوران المتزامن»، والوجه البعيد لم يُصوَّر إلا بمركبات فضائية.",
    whyEn: "The moon rotates once every 27.3 days — exactly the time of one orbit around the Earth — so the same face always points at us. This is called synchronous rotation, and the far side was only photographed by spacecraft.",
  },
];

// Fixed star field for the two night-sky scenes (deterministic
// pseudo-random from the index, so it never reshuffles on render).
const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 67.3 + 23) % 360,
  y: (i * 41.7 + 11) % 250,
  r: 0.7 + ((i * 13) % 10) / 9,
  o: 0.25 + ((i * 29) % 10) / 14,
}));

export function MoonPhasesScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [playing, setPlaying] = useState(true);
  const [day, setDay] = useState(3.2); // start on a young crescent

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setDay((d) => {
        const next = d + 0.22;
        return next >= SYNODIC ? next - SYNODIC : next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  const theta = (day / SYNODIC) * 360;
  const illum = illumination(theta);
  const idx = phaseIndex(theta);
  const phase = PHASES[idx] ?? PHASES[0]!;

  // Moon position on the orbit (viewed from above the north pole:
  // the moon travels counter-clockwise, starting toward the sun).
  const orbitCx = 168;
  const orbitCy = 125;
  const orbitR = 76;
  const moonX = orbitCx + orbitR * Math.cos(theta * DEG);
  const moonY = orbitCy - orbitR * Math.sin(theta * DEG);

  const jumpToPhase = (i: number) => {
    setDay((i * SYNODIC) / 8 + 0.01);
    setPlaying(false);
  };

  // ---- quiz -------------------------------------------------------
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
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Moon className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة أطوار القمر", "Moon Phases Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "ليه القمر بيبان هلال وبعدين بدر وبعدين يرجع هلال تاني؟ الحقيقة إنه ما بيتغيرش أصلًا: الشمس بتضيء نصفه المواجه لها دائمًا، وهو بيلف حول الأرض في ٢٩٫٥ يوم، فكل ليلة بنشوف جزءًا مختلفًا من نصفه المضيء. شغّل الشهر القمري وشاهد المدار من فوق — وبعدين بص على القمر زي ما بيبان من الأرض.",
          "Why does the moon look like a crescent, then a full disc, then a crescent again? The truth is that it never changes: the sun always lights the half facing it, and as the moon orbits the Earth in 29.5 days we see a different part of that lit half every night. Run the lunar month and watch the orbit from above — then look at the moon as it appears from Earth.")}
      </p>

      {/* ---------- Scene 1: the orbit from above ---------- */}
      <section aria-label={L(lang, "مدار القمر حول الأرض", "The moon's orbit around the Earth")}
        className="overflow-hidden rounded-3xl border border-line shadow-sm" style={{ background: "#0c1425" }}>
        <svg viewBox="0 0 360 250" className="block w-full" role="img"
          aria-label={L(lang, "رسم من أعلى: الشمس على اليمين وأشعتها متوازية، الأرض في المنتصف، والقمر يدور حولها", "Top-down diagram: the sun on the right with parallel rays, the Earth in the centre, and the moon orbiting it")}>
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#dbe7ff" opacity={s.o} />
          ))}
          {/* Sunlight: parallel rays arriving from the right. */}
          {[45, 90, 125, 160, 205].map((y) => (
            <line key={y} x1={352} y1={y} x2={262} y2={y} stroke="#f5c542" strokeWidth={1.4}
              strokeDasharray="5 5" opacity={0.45} />
          ))}
          {/* The sun */}
          <circle cx={338} cy={125} r={30} fill="#f5c542" opacity={0.16} />
          <circle cx={338} cy={125} r={21} fill="#ffd94d" />
          <circle cx={338} cy={125} r={21} fill="none" stroke="#f5c542" strokeWidth={2} />
          <text x={338} y={170} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ffd94d">
            {L(lang, "الشمس", "Sun")}
          </text>
          {/* The orbit */}
          <circle cx={orbitCx} cy={orbitCy} r={orbitR} fill="none" stroke="#5b729e" strokeWidth={1.2} strokeDasharray="3 4" />
          {/* Position labels */}
          <text x={orbitCx + orbitR - 2} y={orbitCy - 20} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#aebfe0">
            {L(lang, "المحاق", "New")}
          </text>
          <text x={orbitCx} y={orbitCy - orbitR - 8} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#aebfe0">
            {L(lang, "التربيع الأول", "First quarter")}
          </text>
          <text x={orbitCx - orbitR - 4} y={orbitCy - 14} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#aebfe0">
            {L(lang, "البدر", "Full")}
          </text>
          <text x={orbitCx} y={orbitCy + orbitR + 16} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#aebfe0">
            {L(lang, "التربيع الأخير", "Last quarter")}
          </text>
          {/* The Earth: lit half toward the sun (right). */}
          <circle cx={orbitCx} cy={orbitCy} r={15} fill="#274b73" />
          <path d={`M ${orbitCx} ${orbitCy - 15} A 15 15 0 0 1 ${orbitCx} ${orbitCy + 15} Z`} fill="#3f7fbf" />
          <circle cx={orbitCx} cy={orbitCy} r={15} fill="none" stroke="#7fa8d9" strokeWidth={1.2} />
          <text x={orbitCx} y={orbitCy + 30} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#aebfe0">
            {L(lang, "الأرض", "Earth")}
          </text>
          {/* Line of sight Earth → moon */}
          <line x1={orbitCx} y1={orbitCy} x2={moonX} y2={moonY} stroke="#8fa8cc" strokeWidth={1} strokeDasharray="2 3" opacity={0.7} />
          {/* The moon on its orbit: dark disc + the sunward half lit. */}
          <circle cx={moonX} cy={moonY} r={9.5} fill="#454f63" />
          <path d={`M ${moonX} ${moonY - 9.5} A 9.5 9.5 0 0 1 ${moonX} ${moonY + 9.5} Z`} fill="#f2ead2" />
          <circle cx={moonX} cy={moonY} r={9.5} fill="none" stroke="#cfd8ea" strokeWidth={1} />
        </svg>
        <p className="px-4 pb-3 text-xs leading-relaxed" style={{ color: "#aebfe0" }}>
          {L(lang,
            "بص على القمر الصغير وهو بيلف: نصفه المواجه للشمس مضيء دائمًا (الأبيض جهة اليمين ناحية الشمس) — اللي بيتغير هو مكان القمر حوالين الأرض، فبننظر له من زاوية مختلفة كل ليلة. الخط المتقطع هو خط نظرنا من الأرض للقمر.",
            "Watch the little moon as it travels: its sunward half is ALWAYS lit (the white side faces right, toward the sun) — what changes is where the moon stands around the Earth, so we look at it from a different angle each night. The dashed line is our line of sight from Earth to the moon.")}
        </p>
      </section>

      {/* Controls */}
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "تشغيل", "Play")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
          style={{ background: "var(--accent)" }}>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button type="button" onClick={() => { setDay(0); setPlaying(false); }}
          aria-label={L(lang, "من أول الشهر (المحاق)", "Back to the new moon")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <RotateCcw className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <label htmlFor="moon-day" className="mb-1 flex items-center justify-between text-xs font-bold text-dim">
            <span>{L(lang, "يوم الشهر القمري", "Day of the lunar month")}</span>
            <span>{L(lang, `اليوم ${day.toFixed(1)} من ٢٩٫٥`, `Day ${day.toFixed(1)} of 29.5`)}</span>
          </label>
          <input id="moon-day" type="range" min={0} max={SYNODIC} step={0.05} value={day}
            onChange={(e) => { setDay(Number(e.target.value)); setPlaying(false); }}
            className="w-full" style={{ accentColor: "var(--accent)" }} aria-label={L(lang, "يوم الشهر القمري", "Day of the lunar month")} />
        </div>
      </div>

      {/* ---------- Scene 2: the view from Earth ---------- */}
      <section aria-label={L(lang, "القمر كما يظهر من الأرض", "The moon as seen from Earth")}
        className="mt-4 overflow-hidden rounded-3xl border border-line shadow-sm" style={{ background: "#0c1425" }}>
        <div className="flex items-center gap-4 px-4 pt-4">
          <svg viewBox="-90 -90 180 180" className="h-32 w-32 shrink-0" role="img"
            aria-label={L(lang, `القمر في طور ${phase.nameAr}، مضيء بنسبة ${Math.round(illum * 100)}٪`, `The moon in its ${phase.nameEn} phase, ${Math.round(illum * 100)}% lit`)}>
            <circle cx={0} cy={0} r={86} fill="#f7e8b0" opacity={0.10} />
            <circle cx={0} cy={0} r={72} fill="#39415a" />
            {/* Craters on the night side, faintly visible. */}
            <circle cx={-26} cy={-18} r={10} fill="#2f3752" />
            <circle cx={18} cy={26} r={13} fill="#2f3752" />
            <circle cx={30} cy={-30} r={7} fill="#2f3752" />
            <circle cx={-8} cy={40} r={6} fill="#2f3752" />
            <path d={litPath(72, theta)} fill="#f6efdb" />
            {/* Craters on the lit side. */}
            <g opacity={0.16} fill="#8a7f5c">
              <circle cx={-20} cy={-24} r={9} />
              <circle cx={24} cy={18} r={12} />
              <circle cx={36} cy={-22} r={6} />
              <circle cx={-2} cy={34} r={5} />
            </g>
            <circle cx={0} cy={0} r={72} fill="none" stroke="#cfd8ea" strokeWidth={1.4} />
          </svg>
          <div className="min-w-0">
            <p className="text-[11px] font-bold" style={{ color: "#8fa8cc" }}>
              {L(lang, "اللي بتشوفه من الأرض دلوقتي", "What you see from Earth now")}
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-black" style={{ color: "#f6efdb" }}>
              {L(lang, phase.nameAr, phase.nameEn)}
            </h2>
            <p className="mt-1 text-sm font-bold" style={{ color: "#ffd94d" }}>
              {L(lang, `مضيء بنسبة ${Math.round(illum * 100)}٪`, `${Math.round(illum * 100)}% lit`)}
              {" · "}{L(lang, phase.daysAr, phase.daysEn)}
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed" style={{ color: "#aebfe0" }}>
              <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {L(lang, phase.watchAr, phase.watchEn)}
            </p>
          </div>
        </div>
        <p className="px-4 pb-4 pt-2 text-sm leading-relaxed" style={{ color: "#dbe4f5" }}>
          {L(lang, phase.descAr, phase.descEn)}
        </p>
        <p className="mx-4 mb-4 flex items-start gap-1.5 rounded-xl px-3 py-2 text-xs leading-relaxed"
          style={{ background: "rgba(245,197,66,0.12)", color: "#ffd94d" }}>
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          {L(lang, phase.factAr, phase.factEn)}
        </p>
      </section>

      {/* ---------- The eight phases ---------- */}
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-ink">
        {L(lang, "الأطوار الثمانية — اضغط على أي طور عشان تروح له", "The eight phases — tap one to jump to it")}
      </h2>
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={L(lang, "أطوار القمر", "Moon phases")}>
        {PHASES.map((p, i) => {
          const active = i === idx;
          const centerTheta = i * 45;
          return (
            <button key={p.id} type="button" onClick={() => jumpToPhase(i)}
              aria-pressed={active}
              className="flex items-center gap-3 rounded-2xl border p-3 text-start transition"
              style={active
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--surface)" }}>
              <svg viewBox="-24 -24 48 48" className="h-11 w-11 shrink-0 rounded-full" style={{ background: "#0c1425" }} aria-hidden="true">
                <circle cx={0} cy={0} r={19} fill="#39415a" />
                <path d={litPath(19, centerTheta)} fill="#f6efdb" />
                <circle cx={0} cy={0} r={19} fill="none" stroke="#5b729e" strokeWidth={1} />
              </svg>
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-bold text-ink">
                  {L(lang, p.nameAr, p.nameEn)}
                </span>
                <span className="block text-[11px] font-bold text-dim">
                  {L(lang, p.daysAr, p.daysEn)}
                  {" · "}{Math.round(illumination(centerTheta) * 100)}٪
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- Concept cards ---------- */}
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-ink">
        {L(lang, "أفكار هتفرّق معاك", "Ideas that matter")}
      </h2>
      <div className="grid gap-2.5">
        <article className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Eye className="h-4 w-4 text-accent" />
            {L(lang, "الأطوار مش خسوف!", "Phases are NOT an eclipse!")}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {L(lang,
              "أشهر غلطة: الظن إن الهلال سببه ظل الأرض. الحقيقة إن الجزء المظلم من القمر هو جانبه الليلي نفسه، والأطوار بتحصل كل شهر بانتظام. أما خسوف القمر فهو لما ظل الأرض يقع فعلًا على القمر، ولا يحدث إلا في طور البدر وبمحاذاة دقيقة نادرة — لأن مدار القمر مائل حوالي ٥° عن مدار الأرض، ففي معظم الشهور يمر ظل الأرض فوق القمر أو تحته.",
              "The most common mistake: thinking the crescent is caused by the Earth's shadow. In fact the moon's dark part is its own night side, and the phases happen every month like clockwork. A lunar eclipse is when the Earth's shadow really does fall on the moon — only at full moon and only in a rare exact alignment, because the moon's orbit is tilted about 5° to the Earth's, so most months the shadow passes above or below the moon.")}
          </p>
        </article>
        <article className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <CalendarDays className="h-4 w-4 text-accent" />
            {L(lang, "القمر هو تقويمنا الهجري", "The moon is our Hijri calendar")}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {L(lang,
              "الشهر القمري (من محاق لمحاق) ٢٩٫٥ يوم، فالشهور الهجرية بتتناوب ٢٩ و٣٠ يومًا، والسنة الهجرية ٣٥٤ يومًا — أقصر من الميلادية بحوالي ١١ يومًا. عشان كده رمضان بيتنقل بين فصول السنة: بييجي في الشتاء سنين وفي الصيف سنين، ويلف على الفصول كلها في حوالي ٣٣ سنة.",
              "The lunar month (new moon to new moon) is 29.5 days, so Hijri months alternate 29 and 30 days and the Hijri year is 354 days — about 11 days shorter than the solar year. That is why Ramadan moves through the seasons: it falls in winter for some years and in summer for others, cycling through all of them in about 33 years.")}
          </p>
        </article>
        <article className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Clock3 className="h-4 w-4 text-accent" />
            {L(lang, "نفس الوجه دائمًا… وبيتأخر كل ليلة", "The same face forever… and later every night")}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {L(lang,
              "القمر بيدور حول نفسه مرة كل ٢٧٫٣ يوم — نفس مدة دورته حول الأرض بالضبط — فبنفس الوجه بيقابلنا دائمًا، ووجهه البعيد ما حد شافه إلا مركبات الفضاء. وبسبب حركته شرقًا في مداره، شروقه بيتأخر حوالي ٥٠ دقيقة كل ليلة: عشان كده البدر بيشرق مع الغروب، والتربيع الأخير بيشرق نص الليل.",
              "The moon rotates on its axis once every 27.3 days — exactly the length of one orbit around the Earth — so the same face always points at us, and its far side was seen only by spacecraft. And because it keeps moving eastward along its orbit, it rises about 50 minutes later each night: that is why the full moon rises at sunset and the last quarter at midnight.")}
          </p>
        </article>
      </div>

      {/* ---------- Quiz ---------- */}
      <section aria-label={L(lang, "اختبار سريع", "Quick quiz")}
        className="mt-6 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Trophy className="h-5 w-5 text-gold" style={{ color: "var(--gold)" }} />
          {L(lang, "اختبر فهمك للأطوار", "Quiz: the moon's phases")}
        </h2>
        {quizDone ? (
          <div className="pop-in mt-3 text-center">
            <p className="font-display text-lg font-black text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! فهمت سر القمر: النصف المضيء ثابت، واللي بيتغير هو زاوية نظرنا له.", "Excellent! You got the moon's secret: the lit half never changes — our viewing angle does.")
                : L(lang, "ارجع شغّل الشهر القمري وراقب القمر الصغير في المدار وكبيره تحت، وبعدين حاول تاني.", "Run the lunar month again and watch the little moon on its orbit and the big one below, then have another go.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-2 text-xs font-bold text-dim">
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
