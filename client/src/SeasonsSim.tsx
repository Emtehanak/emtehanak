// محاكاة الفصول والظلال — seasons & shadows simulation.
//
// Two linked interactive scenes that answer one question together:
// why do the seasons change, and why does a shadow grow and shrink?
//
// 1) The orbit scene: the Earth travels around the Sun over twelve
// months while its axis keeps the same 23.5° tilt, always pointing
// at the same fixed star. The student drives the month (slider or
// play) and watches the northern hemisphere lean toward the Sun in
// June and away in December — while the seasons panel reports the
// live season in Egypt, the opposite season in the southern
// hemisphere, Cairo's day length, the noon sun altitude and the
// Earth's distance from the Sun (which is at its SMALLEST in
// January, in the middle of the northern winter — the fact that
// kills the "seasons are caused by distance" myth).
//
// 2) The shadow lab: a one-metre stick on the ground under a sun
// whose altitude is computed with the real solar formulas for
// Cairo's latitude (30°N): declination from the day of the year,
// hour angle from the time of day. The student picks a season
// (summer solstice / equinox / winter solstice) and a time of day,
// and the shadow stretches and shrinks exactly as the real one
// does — long and low in winter mornings, a short stub at summer
// noon.
//
// Four season cards explain each season with its dates and a fact,
// and a quick quiz checks the ideas. All content is built-in
// curriculum astronomy; the numbers are computed, not fetched.

import { useEffect, useMemo, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Clock3, Compass, Moon, Pause, Play,
RotateCcw, Ruler, Sparkles, Sun, Sunrise, Sunset, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Real solar maths (Cairo, latitude 30°N)
// ------------------------------------------------------------------
const LAT = 30; // Cairo's latitude in degrees
const DEG = Math.PI / 180;

// Solar declination for a day of the year (1..365): the latitude
// where the noon sun is exactly overhead, swinging ±23.44°.
function declination(doy: number): number {
  return -23.44 * Math.cos(((doy + 10) / 365) * 2 * Math.PI);
}

// Length of the day in hours at Cairo for a given declination.
function dayLengthHours(dec: number): number {
  const cosH = -Math.tan(LAT * DEG) * Math.tan(dec * DEG);
  const clamped = Math.max(-1, Math.min(1, cosH));
  return (2 * (Math.acos(clamped) / DEG)) / 15;
}

// The sun's altitude in degrees at a given hour (solar time).
function sunAltitude(dec: number, hour: number): number {
  const hourAngle = 15 * (hour - 12) * DEG;
  const sinAlt =
    Math.sin(LAT * DEG) * Math.sin(dec * DEG) +
    Math.cos(LAT * DEG) * Math.cos(dec * DEG) * Math.cos(hourAngle);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / DEG;
}

// Approximate Earth–Sun distance in million km (perihelion ≈147.1
// on 3 January, aphelion ≈152.1 on 4 July).
function earthDistance(doy: number): number {
  return 149.6 - 2.5 * Math.cos(((doy - 3) / 365) * 2 * Math.PI);
}

type SeasonId = "spring" | "summer" | "autumn" | "winter";

function seasonOf(doy: number): SeasonId {
  if (doy >= 79 && doy < 172) return "spring";
  if (doy >= 172 && doy < 266) return "summer";
  if (doy >= 266 && doy < 355) return "autumn";
  return "winter";
}

const OPPOSITE: Record<SeasonId, SeasonId> = {
  spring: "autumn", summer: "winter", autumn: "spring", winter: "summer",
};

interface SeasonDef {
  id: SeasonId;
  nameAr: string; nameEn: string;
  datesAr: string; datesEn: string;
  descAr: string; descEn: string;
  factAr: string; factEn: string;
}

const SEASONS: SeasonDef[] = [
  {
    id: "spring",
    nameAr: "الربيع", nameEn: "Spring",
    datesAr: "٢٠ مارس – ٢١ يونيو", datesEn: "20 March – 21 June",
    descAr: "يبدأ الربيع بيوم الاعتدال الربيعي (٢٠ مارس): أشعة الشمس عمودية على خط الاستواء، فلا يميل أي قطب نحو الشمس، ويتساوى الليل والنهار في كل الأرض تقريبًا. بعدها يبدأ نصف الكرة الشمالي يميل تدريجيًا نحو الشمس، فتطول الأيام وتدفأ.",
    descEn: "Spring opens with the spring equinox (20 March): the sun's rays fall vertically on the equator, neither pole leans toward the sun, and day and night are nearly equal all over the Earth. After that the northern hemisphere starts leaning gradually toward the sun, so the days lengthen and warm up.",
    factAr: "كلمة «اعتدال» معناها التساوي: في يوم الاعتدال تشرق الشمس من الشرق تمامًا وتغرب في الغرب تمامًا.",
    factEn: "“Equinox” means equal night: on that day the sun rises exactly in the east and sets exactly in the west.",
  },
  {
    id: "summer",
    nameAr: "الصيف", nameEn: "Summer",
    datesAr: "٢١ يونيو – ٢٣ سبتمبر", datesEn: "21 June – 23 September",
    descAr: "في الانقلاب الصيفي (٢١ يونيو) يميل القطب الشمالي نحو الشمس بأقصى درجة (٢٣٫٥°)، فتسقط الأشعة شبه عمودية علينا وتطول ساعات النهار: نهار القاهرة يقارب ١٤ ساعة، والشمس ظهرًا في أعلى نقطة لها طول السنة (حوالي ٨٣°) — فظلّك وقت الظهر أقصر ما يكون.",
    descEn: "At the summer solstice (21 June) the north pole leans toward the sun at its maximum (23.5°), so the rays fall almost vertically on us and the daylight hours stretch: Cairo's day is nearly 14 hours, and the noon sun reaches its highest point of the year (about 83°) — your noon shadow is the shortest of the year.",
    factAr: "المفاجأة: الأرض تكون أبعد ما تكون عن الشمس في يوليو — في عزّ الصيف عندنا! فالمسافة ليست سبب الفصول، بل ميل المحور.",
    factEn: "The surprise: the Earth is FARTHEST from the sun in July — in the middle of our summer! So distance is not what makes the seasons; the axial tilt is.",
  },
  {
    id: "autumn",
    nameAr: "الخريف", nameEn: "Autumn",
    datesAr: "٢٣ سبتمبر – ٢١ ديسمبر", datesEn: "23 September – 21 December",
    descAr: "يبدأ الخريف بالاعتدال الخريفي (٢٣ سبتمبر): الشمس عمودية على خط الاستواء من جديد، والليل والنهار متساويان. بعدها يميل نصف الكرة الشمالي بعيدًا عن الشمس شيئًا فشيئًا، فتقصر الأيام وتبرد، وتطول الظلال.",
    descEn: "Autumn opens with the autumn equinox (23 September): the sun is vertical over the equator again, and day and night are equal. After that the northern hemisphere leans away from the sun bit by bit, so the days shorten and cool, and the shadows lengthen.",
    factAr: "في الخريف والربيع معًا (الاعتدالين) تتعامد الشمس على خط الاستواء — وهما اليومان الوحيدان في السنة اللذان يتساوى فيهما الليل والنهار في كل مكان تقريبًا.",
    factEn: "In both equinoxes the sun stands vertical over the equator — the only two days of the year when day and night are nearly equal everywhere.",
  },
  {
    id: "winter",
    nameAr: "الشتاء", nameEn: "Winter",
    datesAr: "٢١ ديسمبر – ٢٠ مارس", datesEn: "21 December – 20 March",
    descAr: "في الانقلاب الشتوي (٢١ ديسمبر) يميل القطب الشمالي بعيدًا عن الشمس بأقصى درجة، فتصلنا الأشعة مائلة ومنتشرة على مساحة أكبر، ويقصر النهار إلى حوالي ١٠ ساعات في القاهرة، والشمس ظهرًا منخفضة (حوالي ٣٦٫٥°) — فظلّك وقت الظهر أطول ما يكون طول السنة.",
    descEn: "At the winter solstice (21 December) the north pole leans away from the sun at its maximum, so the rays reach us slanted and spread over a wider area, the day shrinks to about 10 hours in Cairo, and the noon sun hangs low (about 36.5°) — your noon shadow is the longest of the year.",
    factAr: "الأعجب: الأرض تكون أقرب ما تكون إلى الشمس في ٣ يناير — في عزّ الشتاء عندنا! لأن القطب الشمالي مائل بعيدًا عنها رغم القرب.",
    factEn: "Stranger still: the Earth is CLOSEST to the sun on 3 January — in the middle of our winter! Because the north pole is tilted away from it despite the closeness.",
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
    qAr: "إيه السبب الحقيقي لحدوث الفصول الأربعة؟",
    qEn: "What is the real cause of the four seasons?",
    optsAr: ["قرب الأرض من الشمس وبعدها عنها", "ميل محور الأرض ٢٣٫٥° أثناء دورانها حول الشمس", "دوران الأرض حول نفسها", "حركة القمر حول الأرض"],
    optsEn: ["The Earth moving nearer to and farther from the sun", "The 23.5° tilt of Earth's axis as it orbits the sun", "The Earth spinning on its axis", "The moon orbiting the Earth"],
    answer: 1,
    whyAr: "المحور مائل وثابت الاتجاه: فمرة يميل نصف الكرة الشمالي نحو الشمس (صيفنا) ومرة بعيدًا عنها (شتاؤنا). أما المسافة فالأرض أقرب للشمس في يناير أصلًا!",
    whyEn: "The axis is tilted and keeps its direction: sometimes the northern hemisphere leans toward the sun (our summer), sometimes away (our winter). As for distance — the Earth is actually closest to the sun in January!",
  },
  {
    qAr: "لما يكون الصيف في مصر، بيكون الفصل في أستراليا (نصف الكرة الجنوبي)…",
    qEn: "When it is summer in Egypt, the season in Australia (southern hemisphere) is…",
    optsAr: ["الصيف برضه", "الربيع", "الشتاء", "الخريف"],
    optsEn: ["Summer too", "Spring", "Winter", "Autumn"],
    answer: 2,
    whyAr: "النصفان متعاكسان دائمًا: لما الشمالي يميل نحو الشمس، الجنوبي يميل بعيدًا عنها في نفس اللحظة.",
    whyEn: "The two hemispheres are always opposite: when the north leans toward the sun, the south leans away at the very same moment.",
  },
  {
    qAr: "أطول نهار في مصر بيكون حوالين يوم…",
    qEn: "The longest day in Egypt falls around…",
    optsAr: ["٢١ ديسمبر", "٢١ يونيو", "٢١ مارس", "١ يناير"],
    optsEn: ["21 December", "21 June", "21 March", "1 January"],
    answer: 1,
    whyAr: "٢١ يونيو هو الانقلاب الصيفي: أقصى ميل نحو الشمس، فنهار القاهرة يقارب ١٤ ساعة.",
    whyEn: "21 June is the summer solstice: the maximum lean toward the sun, so Cairo's day is nearly 14 hours.",
  },
  {
    qAr: "ظل عصا طولها متر وقت الظهر بيكون أقصر ما يمكن في…",
    qEn: "The noon shadow of a one-metre stick is shortest in…",
    optsAr: ["الشتاء، لأن الشمس بعيدة", "الصيف، لأن الشمس أعلى في السماء", "الربيع، لأن النهار أطول", "كل الفصول زي بعض"],
    optsEn: ["Winter, because the sun is far", "Summer, because the sun is highest in the sky", "Spring, because the day is longer", "All seasons are the same"],
    answer: 1,
    whyAr: "كل ما الشمس علت في السماء قصر الظل: ظهرًا في الصيف ارتفاعها ~٨٣° فالظل ~١٢ سم بس، وفي الشتاء ~٣٦٫٥° فالظل ~١٣٥ سم.",
    whyEn: "The higher the sun climbs, the shorter the shadow: at summer noon it is ~83° up and the shadow is only ~12 cm, while at winter noon it is ~36.5° and the shadow is ~135 cm.",
  },
  {
    qAr: "في يومي الاعتدال (٢٠ مارس و٢٣ سبتمبر)…",
    qEn: "On the two equinox days (20 March and 23 September)…",
    optsAr: ["الليل أطول من النهار بكثير", "النهار أطول من الليل بكثير", "الليل والنهار متساويان تقريبًا في كل الأرض", "الشمس لا تشرق"],
    optsEn: ["The night is much longer than the day", "The day is much longer than the night", "Day and night are nearly equal all over the Earth", "The sun does not rise"],
    answer: 2,
    whyAr: "في الاعتدال لا يميل أي قطب نحو الشمس، والشمس عمودية على خط الاستواء، فيتساوى الليل والنهار (~١٢ ساعة لكل منهما).",
    whyEn: "At an equinox neither pole leans toward the sun and the sun is vertical over the equator, so day and night are equal (about 12 hours each).",
  },
];

function fmtHours(lang: Lang, h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const m2 = mm === 60 ? 0 : mm;
  const h2 = mm === 60 ? hh + 1 : hh;
  return L(lang, `${h2} ساعة و${m2} دقيقة`, `${h2} h ${m2} min`);
}

function fmtClock(hour: number): string {
  const hh = Math.floor(hour);
  const mm = Math.round((hour - hh) * 60);
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm.toString().padStart(2, "0")}`;
}

export function SeasonsScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  // ---- orbit state: the day of the year drives everything -------
  const [playing, setPlaying] = useState(true);
  const [doy, setDoy] = useState(172); // start at the summer solstice
  const [pickedSeason, setPickedSeason] = useState<SeasonId | null>(null);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setDoy((d) => (d + 1.5 > 365 ? d + 1.5 - 365 : d + 1.5));
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  const dec = declination(doy);
  const season = seasonOf(doy);
  const noonAlt = 90 - Math.abs(LAT - dec);
  const dayLen = dayLengthHours(dec);
  const dist = earthDistance(doy);
  const monthFloat = (doy - 1) / 30.44 + 1; // 1 = January … ~12.9 = late December
  const shownSeason = SEASONS.find((s) => s.id === (pickedSeason ?? season)) ?? SEASONS[1]!;

  // Earth position on its elliptical orbit. Angle chosen so that
  // June (doy≈172) puts the Earth on the side where its fixed
  // up-right axis tilt leans TOWARD the sun (northern summer),
  // December on the far side (northern winter), and the two
  // equinoxes at the front and back of the ellipse.
  const orbit = useMemo(() => {
    const a = Math.PI + (2 * Math.PI * ((doy - 172) / 365));
    const ex = 180 + 138 * Math.cos(a);
    const ey = 118 + 76 * Math.sin(a);
    // Direction from the Earth to the sun (for the day/night shade).
    const sunAng = Math.atan2(118 - ey, 180 - ex);
    return { ex, ey, sunAng };
  }, [doy]);

  // The axis tilt: one fixed direction all year (pointing up-right
  // toward the pole star) — the whole point of the simulation.
  const TILT = { x: Math.sin(23.5 * DEG), y: -Math.cos(23.5 * DEG) };
  const earthR = 15;
  const axisTop = { x: orbit.ex + TILT.x * (earthR + 11), y: orbit.ey + TILT.y * (earthR + 11) };
  const axisBot = { x: orbit.ex - TILT.x * (earthR + 6), y: orbit.ey - TILT.y * (earthR + 6) };
  // Day/night terminator: the half of the disc facing away from the sun.
  const term1 = {
    x: orbit.ex + earthR * Math.cos(orbit.sunAng + Math.PI / 2),
    y: orbit.ey + earthR * Math.sin(orbit.sunAng + Math.PI / 2),
  };
  const term2 = {
    x: orbit.ex + earthR * Math.cos(orbit.sunAng - Math.PI / 2),
    y: orbit.ey + earthR * Math.sin(orbit.sunAng - Math.PI / 2),
  };

  const monthNames = lang === "ar"
    ? ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
    : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthName = monthNames[Math.min(11, Math.floor(monthFloat) - 1)] ?? "";

  // ---- shadow lab ------------------------------------------------
  type LabSeason = "summer" | "equinox" | "winter";
  const [labSeason, setLabSeason] = useState<LabSeason>("summer");
  const [hour, setHour] = useState(10);
  const labDec = labSeason === "summer" ? 23.44 : labSeason === "winter" ? -23.44 : 0;
  const labDayLen = dayLengthHours(labDec);
  const sunrise = 12 - labDayLen / 2;
  const sunset = 12 + labDayLen / 2;
  const alt = sunAltitude(labDec, hour);
  const sunUp = alt > 0;
  const shadowM = sunUp ? 1 / Math.tan(Math.max(alt, 1) * DEG) : 0;
  // Sun screen position: travels an arc from sunrise (left) to
  // sunset (right); its height follows the real altitude.
  const dayFrac = Math.max(0, Math.min(1, (hour - sunrise) / labDayLen));
  const sunX = 36 + dayFrac * 288;
  const sunY = sunUp ? 178 - Math.sin(Math.max(alt, 0) * DEG) * 148 : 196;
  const stickTop = 108; // a 70px stick = 1 metre
  const shadowPx = sunUp ? Math.min(150, (70 / Math.tan(Math.max(alt, 1) * DEG))) : 0;
  const shadowDir = hour < 12 ? 1 : -1; // morning shadows fall west, evening east
  const shadowTipX = 180 + shadowDir * shadowPx;

  const labSeasons: { id: LabSeason; ar: string; en: string }[] = [
    { id: "summer", ar: "الانقلاب الصيفي", en: "Summer solstice" },
    { id: "equinox", ar: "الاعتدال", en: "Equinox" },
    { id: "winter", ar: "الانقلاب الشتوي", en: "Winter solstice" },
  ];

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
          <Sun className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الفصول والظلال", "Seasons & Shadows Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "ليه الصيف حر والشتاء برد؟ وليه ظلّك الظهر في الصيف قصير وفي الشتاء طويل؟ السر كله في ميل محور الأرض ٢٣٫٥° وهو ثابت الاتجاه طول ما الأرض بتلف حول الشمس. شغّل السنة وشاهد بنفسك — وبعدين انزل لمختبر الظلال وجرّب بإيدك.",
          "Why is summer hot and winter cold? And why is your noon shadow short in summer and long in winter? The whole secret is the 23.5° tilt of Earth's axis, which keeps one fixed direction while the Earth travels around the sun. Run the year and watch for yourself — then go down to the shadow lab and try it with your own hands.")}
      </p>

      {/* ---------- the orbit scene ---------- */}
      <section aria-label={L(lang, "مشهد دوران الأرض حول الشمس", "Earth orbiting the sun scene")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox="0 0 360 250" className="block w-full" role="img"
          aria-label={L(lang, "الأرض تدور حول الشمس ومحورها مائل ٢٣٫٥ درجة في اتجاه ثابت نحو النجم القطبي", "The Earth orbits the sun with its axis tilted 23.5 degrees in one fixed direction toward the pole star")}>
          <rect x="0" y="0" width="360" height="250" fill="#101c2e" />
          {/* background stars */}
          {[[30, 30], [70, 200], [120, 24], [300, 210], [338, 60], [52, 120], [330, 150], [210, 18], [150, 226], [262, 232]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1} fill="#ffffff" opacity="0.5" />
          ))}
          {/* the pole star the axis always points to */}
          <g>
            <circle cx="330" cy="26" r="3.2" fill="#ffe9a8" />
            <path d="M 330 16 v 20 M 320 26 h 20" stroke="#ffe9a8" strokeWidth="1.4" opacity="0.8" />
            <text x="330" y="48" fontSize="8.5" fontWeight="700" fill="#ffe9a8" textAnchor="middle">
              {L(lang, "النجم القطبي", "Pole star")}
            </text>
          </g>

          {/* orbit path */}
          <ellipse cx="180" cy="118" rx="138" ry="76" fill="none" stroke="#5b7ba6" strokeWidth="1.4" strokeDasharray="5 5" opacity="0.8" />

          {/* position labels */}
          <text x="42" y="104" fontSize="9" fontWeight="800" fill="#ffd34d" textAnchor="middle">
            {L(lang, "يونيو: صيف الشمال", "June: northern summer")}
          </text>
          <text x="318" y="104" fontSize="9" fontWeight="800" fill="#9fd0ff" textAnchor="middle">
            {L(lang, "ديسمبر: شتاء الشمال", "Dec: northern winter")}
          </text>
          <text x="180" y="216" fontSize="9" fontWeight="700" fill="#cfe3f7" textAnchor="middle">
            {L(lang, "مارس: اعتدال", "March: equinox")}
          </text>
          <text x="180" y="30" fontSize="9" fontWeight="700" fill="#cfe3f7" textAnchor="middle">
            {L(lang, "سبتمبر: اعتدال", "Sept: equinox")}
          </text>

          {/* the sun */}
          <g className="anim-wc-sun" style={{ transformOrigin: "180px 118px" }}>
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i / 8) * Math.PI * 2;
              return <line key={i} x1={180 + Math.cos(a) * 30} y1={118 + Math.sin(a) * 30}
                x2={180 + Math.cos(a) * 38} y2={118 + Math.sin(a) * 38}
                stroke="#e8a20c" strokeWidth="2.6" strokeLinecap="round" opacity="0.9" />;
            })}
            <circle cx="180" cy="118" r="24" fill="#f5b81d" />
            <circle cx="180" cy="118" r="16" fill="#ffd34d" />
          </g>
          <text x="180" y="122" fontSize="10" fontWeight="900" fill="#7a4d00" textAnchor="middle">
            {L(lang, "الشمس", "Sun")}
          </text>

          {/* the Earth: lit half, night half, fixed-tilt axis */}
          <g>
            <line x1={axisBot.x} y1={axisBot.y} x2={axisTop.x} y2={axisTop.y}
              stroke="#ff8a7a" strokeWidth="2" strokeLinecap="round" />
            {/* dashed guide from the north pole toward the pole star:
                the axis direction never changes all year */}
            <line x1={axisTop.x} y1={axisTop.y}
              x2={axisTop.x + TILT.x * 34} y2={axisTop.y + TILT.y * 34}
              stroke="#ff8a7a" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.75" />
            <circle cx={orbit.ex} cy={orbit.ey} r={earthR} fill="#3f8fd2" />
            <path d={`M ${term1.x} ${term1.y} A ${earthR} ${earthR} 0 0 1 ${term2.x} ${term2.y} Z`}
              fill="#0b1c33" opacity="0.55" />
            <ellipse cx={orbit.ex - 4} cy={orbit.ey - 3} rx="6" ry="3.6" fill="#3e9e5f" opacity="0.9" />
            <ellipse cx={orbit.ex + 5} cy={orbit.ey + 5} rx="4.4" ry="2.8" fill="#3e9e5f" opacity="0.9" />
            <text x={axisTop.x + 4} y={axisTop.y - 2} fontSize="9" fontWeight="900" fill="#ff8a7a">
              {L(lang, "شمال", "N")}
            </text>
          </g>
        </svg>

        {/* live season banner */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3">
          <span className="font-display text-sm font-bold text-ink">
            {monthName} — {L(lang, "الفصل في مصر: ", "Season in Egypt: ")}
            <span className="text-accent">{lang === "ar" ? seasonNameAr(season) : seasonNameEn(season)}</span>
          </span>
          <span className="text-xs font-bold text-dim">
            {L(lang, "وفي نصف الكرة الجنوبي: ", "In the southern hemisphere: ")}
            {lang === "ar" ? seasonNameAr(OPPOSITE[season]) : seasonNameEn(OPPOSITE[season])}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 border-t border-line px-4 py-3 text-center">
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "طول نهار القاهرة", "Cairo day length")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">{fmtHours(lang, dayLen)}</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "ارتفاع الشمس ظهرًا", "Noon sun altitude")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">{noonAlt.toFixed(1)}°</p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "بعد الأرض عن الشمس", "Distance from the sun")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">
              {dist.toFixed(1)} {L(lang, "مليون كم", "M km")}
            </p>
          </div>
        </div>
      </section>

      {/* orbit controls */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPlaying((p) => !p)}
            className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "شغّل السنة", "Run the year")}
          </button>
          <button type="button" onClick={() => { setDoy(172); setPlaying(false); }}
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "ارجع للانقلاب الصيفي", "Back to the summer solstice")}
          </button>
        </div>
        <label className="mt-4 block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
            <span className="flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-accent" />
              {L(lang, "شهر السنة", "Month of the year")}
            </span>
            <span className="text-xs font-bold text-dim">{monthName}</span>
          </span>
          <input type="range" min={1} max={12} step={1} value={Math.min(12, Math.round(monthFloat))}
            onChange={(e) => { setPlaying(false); setDoy((Number(e.target.value) - 1) * 30.44 + 15); }}
            aria-label={L(lang, "شهر السنة", "Month of the year")}
            className="w-full accent-[var(--accent)]" />
        </label>
        <p className="mt-3 rounded-2xl bg-goldsoft px-3 py-2 text-xs leading-relaxed text-gold">
          {L(lang,
            "ركّز في الخط الأحمر (محور الأرض): اتجاهه ثابت طول السنة وبيشاور دايمًا على النجم القطبي نفسه. الفصول بتتغير لأن مكان الأرض حول الشمس هو اللي بيتغير — فمرة الميل يكون نحو الشمس ومرة بعيدًا عنها. ولاحظ الرقم تحت: الأرض أقرب للشمس في يناير (عزّ الشتاء عندنا) وأبعد في يوليو (عزّ الصيف)!",
            "Watch the red line (Earth's axis): its direction stays fixed all year, always pointing at the same pole star. The seasons change because the Earth's PLACE around the sun changes — sometimes the tilt faces the sun, sometimes away. And notice the number below: the Earth is closest to the sun in January (our mid-winter) and farthest in July (our mid-summer)!")}
        </p>
      </section>

      {/* ---------- the four seasons ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Sparkles className="h-5 w-5 text-accent" />
        {L(lang, "الفصول الأربعة في مصر", "The four seasons in Egypt")}
      </h2>
      <div className="grid grid-cols-4 gap-2" role="tablist"
        aria-label={L(lang, "الفصول الأربعة", "The four seasons")}>
        {SEASONS.map((s) => {
          const active = season === s.id;
          const shown = shownSeason.id === s.id;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={shown}
              onClick={() => setPickedSeason(s.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-center transition ${
                shown ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
              <span className="text-xs font-bold leading-tight text-ink">
                {lang === "ar" ? s.nameAr : s.nameEn}
              </span>
              <span className="text-[10px] font-bold leading-tight text-dim">
                {lang === "ar" ? s.datesAr : s.datesEn}
              </span>
              {active && (
                <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {L(lang, "دلوقتي", "Now")}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div key={shownSeason.id} className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="font-display text-base font-bold text-ink">
          {lang === "ar" ? shownSeason.nameAr : shownSeason.nameEn}
          <span className="ms-2 text-xs font-bold text-dim">{lang === "ar" ? shownSeason.datesAr : shownSeason.datesEn}</span>
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {lang === "ar" ? shownSeason.descAr : shownSeason.descEn}
        </p>
        <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
          {L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? shownSeason.factAr : shownSeason.factEn}
        </p>
        <button type="button" onClick={() => setPickedSeason(null)}
          className="mt-3 text-xs font-bold text-accent">
          {L(lang, "تابع فصل الشهر الحالي تلقائيًا", "Follow the current month's season automatically")}
        </button>
      </div>

      {/* ---------- the shadow lab ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Ruler className="h-5 w-5 text-accent" />
        {L(lang, "مختبر الظلال", "The shadow lab")}
      </h2>
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap gap-2 px-4 pt-4" role="tablist"
          aria-label={L(lang, "اختر فصل مختبر الظلال", "Choose the shadow lab season")}>
          {labSeasons.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={labSeason === s.id}
              onClick={() => setLabSeason(s.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                labSeason === s.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              {lang === "ar" ? s.ar : s.en}
            </button>
          ))}
        </div>

        <svg viewBox="0 0 360 210" className="mt-2 block w-full" role="img"
          aria-label={L(lang, "عصا طولها متر وظلها على الأرض والشمس تتحرك في السماء", "A one-metre stick, its shadow on the ground, and the sun moving across the sky")}>
          {/* sky */}
          <rect x="0" y="0" width="360" height="210" fill="var(--accent-soft)" opacity="0.45" />
          {/* the sun's arc path */}
          <path d="M 36 178 A 150 148 0 0 1 324 178" fill="none" stroke="var(--dim)" strokeWidth="1.2" strokeDasharray="4 5" opacity="0.55" />
          {/* sun rays from the sun to the top of the stick */}
          {sunUp && (
            <g stroke="#e8a20c" strokeWidth="1.6" opacity="0.65">
              <line x1={sunX} y1={sunY} x2={180} y2={stickTop} />
              <line x1={sunX} y1={sunY} x2={shadowTipX} y2={178} strokeDasharray="4 4" opacity="0.7" />
            </g>
          )}
          {/* the sun */}
          <g className="anim-wc-sun" style={{ transformOrigin: `${sunX}px ${sunY}px` }}>
            <circle cx={sunX} cy={sunY} r="13" fill="#f5b81d" />
            <circle cx={sunX} cy={sunY} r="8" fill="#ffd34d" />
          </g>
          {/* ground */}
          <rect x="0" y="178" width="360" height="32" fill="#8a6b46" opacity="0.5" />
          <line x1="0" y1="178" x2="360" y2="178" stroke="#8a6b46" strokeWidth="2" />
          {/* the shadow on the ground + its slant sheet */}
          {sunUp && shadowPx > 1 && (
            <>
              <polygon points={`180,${stickTop} 180,178 ${shadowTipX},178`} fill="#33475e" opacity="0.18" />
              <line x1={Math.min(180, shadowTipX)} y1="180" x2={Math.max(180, shadowTipX)} y2="180"
                stroke="#33475e" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
            </>
          )}
          {/* the one-metre stick */}
          <line x1="180" y1="178" x2="180" y2={stickTop} stroke="#7c4f24" strokeWidth="5" strokeLinecap="round" />
          <circle cx="180" cy={stickTop} r="4" fill="#7c4f24" />
          <text x="188" y={stickTop + 34} fontSize="9" fontWeight="800" fill="var(--text)">
            {L(lang, "عصا: ١ متر", "Stick: 1 m")}
          </text>
          {/* sunrise / sunset markers */}
          <g fontSize="9" fontWeight="700" fill="var(--dim)">
            <text x="36" y="200" textAnchor="middle">{L(lang, "شروق", "Sunrise")} {fmtClock(sunrise)}</text>
            <text x="324" y="200" textAnchor="middle">{L(lang, "غروب", "Sunset")} {fmtClock(sunset)}</text>
          </g>
          {!sunUp && (
            <text x="180" y="60" fontSize="12" fontWeight="800" fill="var(--text)" textAnchor="middle">
              {L(lang, "الشمس تحت الأفق — لا ظل الآن", "The sun is below the horizon — no shadow now")}
            </text>
          )}
        </svg>

        <div className="grid grid-cols-3 gap-2 border-t border-line px-4 py-3 text-center">
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "ارتفاع الشمس", "Sun altitude")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">
              {sunUp ? `${alt.toFixed(1)}°` : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "طول الظل", "Shadow length")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">
              {sunUp ? `${Math.round(shadowM * 100)} ${L(lang, "سم", "cm")}` : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-surface2 px-2 py-2">
            <p className="text-[11px] font-bold text-dim">{L(lang, "طول النهار", "Day length")}</p>
            <p className="mt-0.5 font-display text-sm font-black text-ink">{fmtHours(lang, labDayLen)}</p>
          </div>
        </div>

        <div className="border-t border-line px-4 py-4">
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-4 w-4 text-accent" />
                {L(lang, "وقت اليوم", "Time of day")}
              </span>
              <span className="flex items-center gap-2 text-xs font-bold text-dim">
                <span className="flex items-center gap-1"><Sunrise className="h-3.5 w-3.5" />{fmtClock(hour)}</span>
                <span className="flex items-center gap-1"><Sunset className="h-3.5 w-3.5" />{hour < 12 ? L(lang, "صباحًا", "AM") : L(lang, "مساءً", "PM")}</span>
              </span>
            </span>
            <input type="range" min={5} max={19} step={0.25} value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
              aria-label={L(lang, "وقت اليوم", "Time of day")}
              className="w-full accent-[var(--accent)]" />
          </label>
          <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
            {labSeason === "summer"
              ? L(lang, "جرّب الظهر (١٢) في الانقلاب الصيفي: الشمس شبه عمودية (٨٣٫٤°) والظل ١٢ سم بس — أصغر ظل في السنة. وجرّب ٨ الصبح هتلاقي الظل أطول من العصا نفسها ومتجه للغرب.", "Try noon (12) at the summer solstice: the sun is almost overhead (83.4°) and the shadow is just 12 cm — the smallest of the year. Try 8 AM and the shadow is longer than the stick itself, pointing west.")
              : labSeason === "winter"
                ? L(lang, "في الانقلاب الشتوي الشمس ما بتعلاش عن ٣٦٫٥° حتى في الظهر، فالظل وقتها ١٣٥ سم — أطول من العصا! والنهار كله ١٠ ساعات بس، عشان كده الشروق متأخر والغروب بدري.", "At the winter solstice the sun never climbs above 36.5°, even at noon, so the noon shadow is 135 cm — longer than the stick! And the whole day is only 10 hours, which is why sunrise is late and sunset early.")
                : L(lang, "في الاعتدال النهار ١٢ ساعة بالضبط، والشمس ظهرًا على ارتفاع ٦٠° فالظل ٥٨ سم. قارن بين الفصول التلاتة في نفس الساعة وهتشوف الفرق بنفسك.", "At the equinox the day is exactly 12 hours, the noon sun is 60° up and the shadow is 58 cm. Compare the three seasons at the same hour and see the difference yourself.")}
          </p>
        </div>
      </section>

      {/* ---------- quick quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع", "Quick quiz")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! فهمت سر الفصول والظلال: الميل مش المسافة.", "Excellent! You got the secret of seasons and shadows: the tilt, not the distance.")
                : L(lang, "ارجع شغّل السنة وراقب اتجاه المحور الأحمر، وجرّب مختبر الظلال، وبعدين حاول تاني.", "Run the year again and watch the red axis's direction, try the shadow lab, then have another go.")}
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

function seasonNameAr(id: SeasonId): string {
  return { spring: "الربيع", summer: "الصيف", autumn: "الخريف", winter: "الشتاء" }[id];
}
function seasonNameEn(id: SeasonId): string {
  return { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" }[id];
}
