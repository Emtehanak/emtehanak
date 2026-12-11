// هندسة سيارة سباق — race-car engineering.
// (Wow queue #13 of 14, 2026-12-11.) Tune a race car like an
// engineer under a points budget: engine power, tyre compound,
// aerodynamic downforce vs drag, weight reduction and gearing —
// then run a timed lap on three tracks (speed oval, technical
// circuit, mountain climb) where physics decides top speed,
// acceleration, cornering grip and fuel burn, with sector times
// and a live car animation. Six learn cards, six challenges,
// 8-question final quiz (kind "racecar"), badge «مهندس السرعة».
import { useEffect, useRef, useState } from "react";
import {
  Car, Flag, Fuel, Gauge, RotateCcw, Timer, Wind, Wrench,
} from "lucide-react";
import {
  ChipRow, L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Track = "oval" | "circuit" | "mountain";
const TRACKS: Record<Track, {
  ar: string; en: string; lengthKm: number; corners: number;
  straightShare: number; climb: number; targetSec: number;
}> = {
  oval: { ar: "حلبة السرعة البيضاوية", en: "Speed oval", lengthKm: 4.2, corners: 4, straightShare: 0.82, climb: 0, targetSec: 62 },
  circuit: { ar: "حلبة فنية ملتوية", en: "Technical circuit", lengthKm: 5.1, corners: 16, straightShare: 0.45, climb: 40, targetSec: 98 },
  mountain: { ar: "صعود الجبل", en: "Mountain climb", lengthKm: 6.4, corners: 22, straightShare: 0.35, climb: 620, targetSec: 150 },
};
interface BestLaps { [track: string]: number }
const BEST_KEY = "emtehanak-racecar-best-v1";
function loadBest(): BestLaps {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) as BestLaps : {};
  } catch { return {}; }
}

const LEARN: LearnCard[] = [
  { ar: "القوة مقابل الوزن", en: "Power-to-weight",
    bAr: "تسارع العربية مش بالقوة بس، لكن بنسبة القوة للوزن: محرك ٥٠٠ حصان في عربية ١٠٠٠ كجم أسرع من نفس المحرك في عربية ١٥٠٠ كجم. عشان كده فرق السباق بتصرف ملايين تخفف جرامات.",
    bEn: "Acceleration is not just power but power-to-weight: 500 hp in a 1,000 kg car beats the same engine in a 1,500 kg car. That is why race teams spend millions shaving grams." },
  { ar: "الديناميكا الهوائية", en: "Aerodynamics",
    bAr: "الجناح بيضغط العربية على الأرض (قوة ضاغطة) فتلف أسرع في المنعطفات، بس بيقاوم الهواء (سحب) وبيبطأها في الخطوط المستقيمة. المهندس بيوازن بين الاتنين حسب الحلبة.",
    bEn: "A wing presses the car into the ground (downforce) so it corners faster, but it resists the air (drag) and slows straights. Engineers balance the two for each track." },
  { ar: "الإطارات والتماسك", en: "Tyres and grip",
    bAr: "إطار لين بيلزق في الأسفلت ويدي تماسك عالي بس بيخلص بسرعة، وإطار ناشف بيعيش أطول بتماسك أقل. التماسك هو اللي بيحدد سرعة المنعطف والفرملة، مش المحرك.",
    bEn: "A soft tyre sticks to asphalt for high grip but wears fast; a hard tyre lasts longer with less grip. Grip — not the engine — limits cornering and braking speed." },
  { ar: "نسب التروس", en: "Gear ratios",
    bAr: "تروس قصيرة بتدي تسارع ناري بس سرعة قصوى أقل، وتروس طويلة بتوصل لسرعة أعلى بتسارع أهدى. اختيار النسبة حسب أطول خط مستقيم في الحلبة.",
    bEn: "Short gearing gives fierce acceleration but lower top speed; long gearing reaches higher speed with calmer acceleration. The choice follows the track's longest straight." },
  { ar: "الفرامل والحرارة", en: "Brakes and heat",
    bAr: "الفرملة بتحول طاقة الحركة لحرارة. فرامل السباق بتسخن لمئات الدرجات ولو زادت عن حدها بتفقد قوتها — عشان كده فيه فتحات تبريد ومواد كربونية خاصة.",
    bEn: "Braking turns motion energy into heat. Race brakes reach hundreds of degrees and fade past their limit — hence cooling ducts and special carbon materials." },
  { ar: "الوقود والاستراتيجية", en: "Fuel and strategy",
    bAr: "كل لتر وقود زيادة وزن بيبطأ العربية، بس الوقود القليل يعني وقفة صيانة إضافية. فرق السباق بتحسب الاستهلاك بالمللي وبتختار توقيت الوقفات زي لعبة شطرنج بسرعة ٣٠٠ كم/س.",
    bEn: "Every extra litre is weight slowing the car, but too little fuel means an extra pit stop. Race teams calculate consumption to the millilitre and time stops like chess at 300 km/h." },
];
const QUIZ: QuizQ[] = [
  { qAr: "نسبة القوة للوزن بتأثر أساسًا على…", qEn: "Power-to-weight mainly affects…",
    optsAr: ["لون العربية", "التسارع", "صوت المحرك", "حجم الإطارات"], optsEn: ["Car colour", "Acceleration", "Engine sound", "Tyre size"],
    answer: 1, whyAr: "قوة أكبر ووزن أقل يعني انطلاق أسرع.", whyEn: "More power and less weight mean quicker launches." },
  { qAr: "الجناح الخلفي بيعمل إيه؟", qEn: "What does a rear wing do?",
    optsAr: ["بيزود الوزن بس", "قوة ضاغطة للمنعطفات وسحب بيبطأ المستقيم", "بيبرد المحرك", "زينة"], optsEn: ["Only adds weight", "Downforce for corners, drag slowing straights", "Cools the engine", "Decoration"],
    answer: 1, whyAr: "مقايضة هندسية: تماسك مقابل سرعة قصوى.", whyEn: "An engineering trade-off: grip versus top speed." },
  { qAr: "إطار لين مقابل ناشف؟", qEn: "Soft tyre versus hard tyre?",
    optsAr: ["اللين تماسك أعلى وعمر أقصر", "الناشف تماسك أعلى دايمًا", "زي بعض", "اللين للشتا بس"], optsEn: ["Soft: more grip, shorter life", "Hard always grips more", "Identical", "Soft only for winter"],
    answer: 0, whyAr: "عشان كده الفرق بتغير إطارات حسب الاستراتيجية.", whyEn: "That is why teams change tyres by strategy." },
  { qAr: "تروس قصيرة بتدي…", qEn: "Short gearing gives…",
    optsAr: ["تسارع أقوى وسرعة قصوى أقل", "سرعة قصوى أعلى", "استهلاك صفر", "فرملة أقوى"], optsEn: ["Stronger acceleration, lower top speed", "Higher top speed", "Zero consumption", "Stronger braking"],
    answer: 0, whyAr: "مفيدة في الحلبات الملتوية قصيرة المستقيمات.", whyEn: "Useful on twisty tracks with short straights." },
  { qAr: "الفرملة بتحول طاقة الحركة لـ…", qEn: "Braking converts motion energy into…",
    optsAr: ["ضوء", "حرارة", "صوت بس", "كهرباء دايمًا"], optsEn: ["Light", "Heat", "Only sound", "Always electricity"],
    answer: 1, whyAr: "وعشان كده الفرامل بتسخن وبتحتاج تبريد.", whyEn: "Which is why brakes heat up and need cooling." },
  { qAr: "حلبة كلها خطوط مستقيمة طويلة محتاجة…", qEn: "A track of long straights needs…",
    optsAr: ["جناح ضخم", "سحب هواء قليل وتروس طويلة", "إطارات ناشفة جدًا بس", "وزن زيادة"], optsEn: ["A huge wing", "Low drag and long gearing", "Only very hard tyres", "Extra weight"],
    answer: 1, whyAr: "السرعة القصوى هي الملكة على المستقيمات.", whyEn: "Top speed is king on straights." },
  { qAr: "ليه الوقود الزيادة بيبطأ العربية؟", qEn: "Why does extra fuel slow the car?",
    optsAr: ["بيغير اللون", "وزنه بيقلل نسبة القوة للوزن", "بيسخن المحرك", "بيزود السحب"], optsEn: ["It changes colour", "Its weight lowers power-to-weight", "It heats the engine", "It adds drag"],
    answer: 1, whyAr: "كل كيلو زيادة بيكلف زمن في كل لفة.", whyEn: "Every extra kilo costs time every lap." },
  { qAr: "سرعة المنعطف بيحددها أساسًا…", qEn: "Cornering speed is mainly limited by…",
    optsAr: ["قوة المحرك", "تماسك الإطارات والقوة الضاغطة", "صوت العربية", "عدد التروس"], optsEn: ["Engine power", "Tyre grip and downforce", "Car sound", "Number of gears"],
    answer: 1, whyAr: "من غير تماسك، القوة الزيادة بتلف العجل على الفاضي.", whyEn: "Without grip, extra power just spins the wheels." },
];

export function RaceCarScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-racecar-v1");
  const [power, setPower] = useState(520); // hp
  const [tyre, setTyre] = useState(60); // 0 hard .. 100 soft
  const [downforce, setDownforce] = useState(55);
  const [weight, setWeight] = useState(1080); // kg
  const [gearing, setGearing] = useState(50); // 0 short .. 100 long
  const [track, setTrack] = useState<Track>("circuit");
  const [racing, setRacing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lapResult, setLapResult] = useState("");
  const [best, setBest] = useState<BestLaps>(() => loadBest());
  const timerRef = useRef<number | null>(null);

  const points = Math.round((power - 350) / 12 + tyre * 0.35 + downforce * 0.3
    + (1350 - weight) / 9 + Math.abs(gearing - 50) * 0.2);
  const budget = 120;
  const overBudget = points > budget;

  const drag = 0.32 + downforce / 100 * 0.42;
  const topSpeed = Math.min(352,
    118 + Math.cbrt(power / drag) * 21.5 + (gearing - 50) * 0.55
    - Math.max(0, weight - 1100) * 0.02);
  const accel0100 = Math.max(1.9,
    5.6 - (power / weight) * 5.4 + (gearing - 50) * 0.012);
  const grip = 0.72 + tyre / 100 * 0.55 + downforce / 100 * 0.5;
  const cornerSpeed = Math.min(238, 74 + grip * 78);
  const fuelPerLap = (2.1 + power / 420 + (1350 - weight) / 2600
    + drag * 1.6) * TRACKS[track].lengthKm / 5;

  const computeLap = (t: Track) => {
    const tr = TRACKS[t];
    const straightKm = tr.lengthKm * tr.straightShare;
    const cornerKm = tr.lengthKm - straightKm;
    const avgStraight = topSpeed * (0.62 + gearing / 100 * 0.16)
      - tr.climb * 0.012;
    const avgCorner = cornerSpeed * (0.8 + tyre / 100 * 0.14)
      - tr.corners * 0.35;
    const sec = (straightKm / Math.max(60, avgStraight)
      + cornerKm / Math.max(38, avgCorner)) * 3600
      + tr.corners * (2.6 - grip) * 0.55
      + tr.climb * 0.018 * (weight / 1000);
    return sec;
  };
  const predictedLap = computeLap(track);

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const race = () => {
    if (racing || overBudget) return;
    setRacing(true);
    setProgress(0);
    setLapResult("");
    const start = Date.now();
    const durationMs = 5200;
    timerRef.current = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / durationMs);
      setProgress(p);
      if (p >= 1) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRacing(false);
        const jitter = 0.985 + Math.random() * 0.03;
        const lap = predictedLap * jitter;
        const tr = TRACKS[track];
        const prevBest = best[track];
        const isBest = prevBest === undefined || lap < prevBest;
        if (isBest) {
          const next = { ...best, [track]: Math.round(lap * 10) / 10 };
          setBest(next);
          try { localStorage.setItem(BEST_KEY, JSON.stringify(next)); } catch { /* private mode */ }
        }
        setLapResult(L(lang,
          `زمن اللفة: ${fmt1(lang, lap)} ثانية على ${tr.ar}${isBest ? " — رقم قياسي شخصي جديد!" : ""} ${lap <= tr.targetSec ? "وكسرت الزمن المستهدف!" : `المستهدف ${fmtNum(lang, tr.targetSec)} ثانية.`}`,
          `Lap time: ${lap.toFixed(1)}s on the ${tr.en}${isBest ? " — new personal best!" : ""} ${lap <= tr.targetSec ? "You beat the target time!" : `Target is ${tr.targetSec}s.`}`));
        if (lap <= tr.targetSec) mark("target");
        if (topSpeed >= 320) mark("speed320");
        if (fuelPerLap <= 3.4 && lap <= tr.targetSec * 1.08) mark("efficient");
        const beaten = (Object.keys(TRACKS) as Track[]).filter((id) =>
          id === track ? lap <= TRACKS[id].targetSec
            : (best[id] ?? Infinity) <= TRACKS[id].targetSec);
        if (beaten.length >= 3) mark("allTracks");
        if (Object.keys(best).length >= 2 || isBest) mark("raced");
      }
    }, 60);
  };

  const challenges = [
    flagChallenge("target", "اكسر الزمن المستهدف في أي حلبة", "Beat the target time on any track"),
    flagChallenge("allTracks", "اكسر الزمن المستهدف في الحلبات التلاتة", "Beat the target time on all three tracks"),
    flagChallenge("speed320", "اوصل لسرعة قصوى ٣٢٠ كم/س أو أكثر ولف بيها", "Reach a top speed of 320 km/h or more and lap with it"),
    flagChallenge("efficient", "لفة قريبة من المستهدف باستهلاك وقود ٣٫٤ لتر أو أقل", "A near-target lap using 3.4 litres of fuel or less"),
    learnChallenge, quizChallenge,
  ];

  const carX = 30 + progress * 330;
  const carY = 128 - Math.sin(progress * Math.PI * (track === "oval" ? 2 : 6)) * 16;

  return (
    <WowScreenShell {...props}
      titleAr="هندسة سيارة سباق" titleEn="Race-Car Engineering"
      icon={<Car className="h-5 w-5" />}
      introAr="إنت مهندس سباقات بميزانية نقاط محدودة: اضبط قوة المحرك وليونة الإطارات والقوة الضاغطة مقابل السحب والوزن ونسب التروس، وبعدين جرّب عربيتك في لفة موقوتة على ٣ حلبات — فيزياء حقيقية بتقرر السرعة القصوى والتسارع وتماسك المنعطفات واستهلاك الوقود. خلّص التحديات الستة واكسب شارة «مهندس السرعة»."
      introEn="You are a race engineer on a points budget: tune engine power, tyre softness, downforce versus drag, weight and gearing, then run a timed lap on three tracks — real physics decides top speed, acceleration, cornering grip and fuel burn. Finish all six challenges and earn the “Speed Engineer” badge."
      badgeAr="مهندس السرعة" badgeEn="Speed Engineer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="racecar"
      quizIntroAr="٨ أسئلة عن القوة للوزن والديناميكا الهوائية والإطارات والتروس — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on power-to-weight, aerodynamics, tyres and gearing — every correct answer earns 2 real account points."
      footnoteAr="النموذج تبسيط هندسي تعليمي لعلاقات حقيقية (سحب هوائي وتماسك وقوة لوزن)؛ أزمنة اللفات تقديرية للمقارنة بين إعداداتك."
      footnoteEn="The model is a teaching simplification of real relationships (drag, grip, power-to-weight); lap times are estimates for comparing your setups.">
      <StationShell icon={<Flag className="h-5 w-5" />}
        title={L(lang, "الحلبة واللفة الموقوتة", "Track & Timed Lap")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={track}
            set={(v) => { setTrack(v); setProgress(0); setLapResult(""); }}
            ariaLabel={L(lang, "الحلبة", "Track")}
            options={(Object.keys(TRACKS) as Track[]).map((id) => ({
              id, ar: TRACKS[id].ar, en: TRACKS[id].en }))} />
        </div>
        <svg viewBox="0 0 400 185" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "سيارة سباق على الحلبة", "Race car on track")}>
          <rect x="0" y="0" width="400" height="185" fill={track === "mountain" ? "#cfe5d8" : "#bfe3f5"} />
          {track === "mountain" && (
            <g fill="#7fa88f">
              <polygon points="0,150 80,55 160,150" />
              <polygon points="120,150 220,38 320,150" fill="#6b9678" />
              <polygon points="260,150 340,70 400,150" />
            </g>
          )}
          <rect x="0" y="140" width="400" height="45" fill="#4a4a52" />
          <line x1="0" y1="162" x2="400" y2="162" stroke="#fff" strokeWidth="3" strokeDasharray="22 16" />
          <g transform={`translate(${carX} ${carY})`}>
            <path d="M-34 14 L-26 2 Q-8 -6 12 -4 L30 4 L38 12 L36 18 L-32 18Z"
              fill="#c93a3a" />
            <path d="M-12 0 Q2 -14 16 -2Z" fill="#17352d" />
            <rect x="-40" y="-8" width="26" height="5" rx="2" fill="#17352d"
              transform={`rotate(${-downforce / 6} -27 -6)`} />
            <circle cx="-20" cy="19" r="9" fill="#1c1c22" />
            <circle cx="-20" cy="19" r="4" fill="#cfd6dd" />
            <circle cx="24" cy="19" r="9" fill="#1c1c22" />
            <circle cx="24" cy="19" r="4" fill="#cfd6dd" />
            {racing && (
              <path d="M-42 10 L-72 6 M-42 16 L-66 16" stroke="#ffffff"
                strokeWidth="3" strokeLinecap="round" opacity="0.8" />
            )}
          </g>
          <text x="200" y="24" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#17352d">
            {L(lang,
              `${TRACKS[track].ar} · ${fmt1(lang, TRACKS[track].lengthKm)} كم · ${fmtNum(lang, TRACKS[track].corners)} منعطف · المستهدف ${fmtNum(lang, TRACKS[track].targetSec)} ث`,
              `${TRACKS[track].en} · ${TRACKS[track].lengthKm} km · ${TRACKS[track].corners} corners · target ${TRACKS[track].targetSec}s`)}
          </text>
          {best[track] !== undefined && (
            <text x="200" y="42" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0e6b5c">
              {L(lang, `أحسن لفة ليك: ${fmt1(lang, best[track] ?? 0)} ثانية`,
                `Your best lap: ${(best[track] ?? 0).toFixed(1)}s`)}
            </text>
          )}
        </svg>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatCard label={L(lang, "سرعة قصوى", "Top speed")}
            value={`${fmtNum(lang, topSpeed)} ${L(lang, "كم/س", "km/h")}`} />
          <StatCard label={L(lang, "٠–١٠٠ كم/س", "0–100 km/h")}
            value={`${fmt1(lang, accel0100)} ${L(lang, "ث", "s")}`} />
          <StatCard label={L(lang, "سرعة منعطف", "Corner speed")}
            value={`${fmtNum(lang, cornerSpeed)} ${L(lang, "كم/س", "km/h")}`} />
          <StatCard label={L(lang, "وقود اللفة", "Fuel per lap")}
            value={`${fmt1(lang, fuelPerLap)} ${L(lang, "لتر", "L")}`} />
        </div>
        {lapResult && (
          <p className="pop-in mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-center text-sm font-bold text-accent" role="status">
            {lapResult}
          </p>
        )}
        <button type="button" onClick={race} disabled={racing || overBudget}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Timer className="h-5 w-5" />
          {racing ? L(lang, "اللفة شغالة…", "Lap running…")
            : overBudget ? L(lang, "عدّيت ميزانية النقاط!", "Over the points budget!")
            : L(lang, `جرّب لفة موقوتة (متوقع ~${fmt1(lang, predictedLap)} ث)`,
                `Run a timed lap (predicted ~${predictedLap.toFixed(1)}s)`)}
        </button>
      </StationShell>

      <StationShell icon={<Wrench className="h-5 w-5" />}
        title={L(lang, "ضبط العربية — ميزانية النقاط", "Car Setup — Points Budget")}>
        <div className="mt-2.5">
          <Meter label={L(lang, "نقاط الضبط المستخدمة", "Setup points used")}
            pct={Math.min(100, (points / budget) * 100)}
            color={overBudget ? "var(--bad)" : "var(--accent)"}
            right={`${fmtNum(lang, points)}/${fmtNum(lang, budget)}`} />
        </div>
        <div className="mt-4 grid gap-4">
          <SliderRow label={L(lang, "قوة المحرك", "Engine power")}
            value={`${fmtNum(lang, power)} ${L(lang, "حصان", "hp")}`}
            min={350} max={900} step={10} val={power} set={setPower}
            ariaLabel={L(lang, "قوة المحرك", "Engine power")} />
          <SliderRow label={L(lang, "ليونة الإطارات", "Tyre softness")}
            value={tyre >= 70 ? L(lang, "لينة جدًا", "Very soft")
              : tyre >= 45 ? L(lang, "متوسطة", "Medium") : L(lang, "ناشفة", "Hard")}
            min={0} max={100} step={5} val={tyre} set={setTyre}
            ariaLabel={L(lang, "ليونة الإطارات", "Tyre softness")} />
          <SliderRow label={L(lang, "القوة الضاغطة (الجناح)", "Downforce (wing)")}
            value={`${fmtNum(lang, downforce)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={100} step={5} val={downforce} set={setDownforce}
            ariaLabel={L(lang, "القوة الضاغطة", "Downforce")} />
          <SliderRow label={L(lang, "وزن العربية", "Car weight")}
            value={`${fmtNum(lang, weight)} ${L(lang, "كجم", "kg")}`}
            min={820} max={1350} step={10} val={weight} set={setWeight}
            ariaLabel={L(lang, "وزن العربية", "Car weight")} />
          <SliderRow label={L(lang, "نسب التروس", "Gear ratios")}
            value={gearing >= 65 ? L(lang, "طويلة (سرعة قصوى)", "Long (top speed)")
              : gearing <= 35 ? L(lang, "قصيرة (تسارع)", "Short (acceleration)")
              : L(lang, "متوازنة", "Balanced")}
            min={0} max={100} step={5} val={gearing} set={setGearing}
            ariaLabel={L(lang, "نسب التروس", "Gear ratios")} />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5 text-accent" />
            {L(lang, `قوة/وزن: ${fmtNum(lang, (power / weight) * 1000)} حصان/طن`,
              `Power/weight: ${Math.round((power / weight) * 1000)} hp/tonne`)}</span>
          <span className="flex items-center gap-1"><Wind className="h-3.5 w-3.5 text-accent" />
            {L(lang, "جناح أكبر = منعطفات أسرع ومستقيمات أبطأ",
              "Bigger wing = faster corners, slower straights")}</span>
          <span className="flex items-center gap-1"><Fuel className="h-3.5 w-3.5 text-accent" />
            {L(lang, "قوة وسحب أعلى = وقود أكتر", "More power & drag = more fuel")}</span>
        </p>
        <button type="button" onClick={() => {
          setPower(520); setTyre(60); setDownforce(55); setWeight(1080); setGearing(50);
        }}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "إعدادات المصنع", "Factory setup")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
