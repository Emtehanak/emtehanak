// إدارة مدينة ملاهي — Amusement park & rollercoaster physics.
// (Wow queue wave 2, #6 of 14, 2026-12-12.) Design a rollercoaster
// with real physics — height becomes speed (v = √(2gh)), loops create
// g-forces, hills give airtime — test-ride it, then run the park for a
// day: ticket price, visitors, maintenance, safety inspections and
// profit. Six learn cards, six challenges, 8-question final quiz
// (kind "amusement"), badge «مدير مدينة الملاهي».
import { useEffect, useRef, useState } from "react";
import {
  FerrisWheel, Play, RotateCcw, ShieldCheck, Ticket,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const LEARN: LearnCard[] = [
  { ar: "طاقة الوضع بتتحول لسرعة", en: "Height becomes speed",
    bAr: "العربية بتطلع ببطء لأعلى نقطة (طاقة وضع) وبعدين تنزل بسرعة (طاقة حركة). السرعة عند أسفل النزلة v = √(2gh): نزلة ٤٥ متر توصّل لحوالي ١٠٧ كم/ساعة من غير موتور خالص!",
    bEn: "The car climbs slowly to the top (potential energy) then dives fast (kinetic energy). Speed at the bottom is v = √(2gh): a 45 m drop reaches about 107 km/h with no engine at all!" },
  { ar: "قوى الجي في الحلقات", en: "G-forces in loops",
    bAr: "في الحلقة (اللوب) جسمك بيحس بوزن مضاعف: قوة الجي = v²/(g·r) + 1. المصممين بيخلوها بين ٣ و٥ جي تقريبًا — أكتر من كده خطر على الرقبة والدماغ، وأقل من كده ممل.",
    bEn: "In a loop your body feels multiplied weight: g-force = v²/(g·r) + 1. Designers keep it around 3–5 g — more endangers neck and brain, less is boring." },
  { ar: "الطفو على القمم (إيرتايم)", en: "Airtime over hills",
    bAr: "لما العربية تعدي قمة تل بسرعة، جسمك بيحاول يكمل في خط مستقيم فبيترفع عن الكرسي لحظة — الإحساس ده اسمه «إيرتايم» وهو سر متعة الأفعوانيات الخشبية والحديثة.",
    bEn: "Cresting a hill fast, your body tries to continue straight and lifts off the seat for a moment — that floating feeling is 'airtime', the secret joy of coasters." },
  { ar: "الفرامل المغناطيسية", en: "Magnetic brakes",
    bAr: "الأفعوانيات الحديثة بتفرمل بمغناطيسات: صفائح معدنية تعدي بين مغناطيسات فتتولد تيارات دوامية تبطئ العربية بنعومة ومن غير احتكاك ولا تآكل — وبتشتغل حتى لو الكهرباء قطعت.",
    bEn: "Modern coasters brake with magnets: metal fins pass between magnets, eddy currents slow the car smoothly with no friction or wear — and they work even if power fails." },
  { ar: "السلامة قبل الإثارة", en: "Safety before thrills",
    bAr: "كل لعبة بتتفحص يوميًا قبل الفتح: مسامير، عجلات، أحزمة، حساسات. أنظمة الأمان مزدوجة (حزام + قضيب تثبيت) والكمبيوتر بيمنع عربيتين يبقوا في نفس القطاع من المسار.",
    bEn: "Every ride is inspected daily before opening: bolts, wheels, restraints, sensors. Safety systems are doubled (belt + lap bar) and computers keep two trains out of the same track block." },
  { ar: "اقتصاد مدينة الملاهي", en: "Theme-park economics",
    bAr: "سعر التذكرة لو غلي قوي الزوار يقلّوا، ولو رخّص قوي المدينة تخسر وتتزحم. الإدارة الشاطرة بتوازن السعر والزحمة والصيانة ورضا الزوار عشان الربح يستمر موسم بعد موسم.",
    bEn: "Price tickets too high and visitors vanish; too low and the park loses money and overcrowds. Smart management balances price, crowds, maintenance and satisfaction so profit lasts season after season." },
];
const QUIZ: QuizQ[] = [
  { qAr: "سرعة العربية عند أسفل نزلة ارتفاعها h بتتحسب بـ…", qEn: "Speed at the bottom of a drop of height h is…",
    optsAr: ["v = gh", "v = √(2gh)", "v = h/g", "v = 2h"], optsEn: ["v = gh", "v = √(2gh)", "v = h/g", "v = 2h"],
    answer: 1, whyAr: "طاقة الوضع mgh بتتحول لطاقة حركة ½mv².", whyEn: "Potential energy mgh becomes kinetic ½mv²." },
  { qAr: "نزلة ٤٥ متر توصّل سرعة حوالي…", qEn: "A 45 m drop reaches about…",
    optsAr: ["٢٠ كم/ساعة", "١٠٧ كم/ساعة", "٣٠٠ كم/ساعة", "٥ كم/ساعة"], optsEn: ["20 km/h", "107 km/h", "300 km/h", "5 km/h"],
    answer: 1, whyAr: "√(2×9.8×45) ≈ ٣٠ م/ث ≈ ١٠٧ كم/ساعة.", whyEn: "√(2×9.8×45) ≈ 30 m/s ≈ 107 km/h." },
  { qAr: "قوة الجي الآمنة في الحلقات تقريبًا…", qEn: "Safe loop g-force is roughly…",
    optsAr: ["٠٫٥ جي", "٣–٥ جي", "٢٠ جي", "١٠٠ جي"], optsEn: ["0.5 g", "3–5 g", "20 g", "100 g"],
    answer: 1, whyAr: "أكتر من كده خطر على الجسم.", whyEn: "More than that endangers the body." },
  { qAr: "«الإيرتايم» بيحصل إمتى؟", qEn: "Airtime happens when…",
    optsAr: ["العربية تقف", "تعدي قمة تل بسرعة فجسمك يترفع عن الكرسي", "في الحلقة بس", "عند الفرملة"], optsEn: ["The car stops", "Cresting a hill fast lifts you off the seat", "Only in loops", "When braking"],
    answer: 1, whyAr: "جسمك بيكمل في خط مستقيم بالقصور الذاتي.", whyEn: "Your body continues straight by inertia." },
  { qAr: "الفرامل المغناطيسية مميزة لأنها…", qEn: "Magnetic brakes are special because they…",
    optsAr: ["بتحتاج بنزين", "بتفرمل من غير احتكاك وبتشتغل من غير كهرباء", "بتعمل صوت عالي", "أرخص بس"], optsEn: ["Need fuel", "Brake without friction and work without power", "Are loud", "Are just cheaper"],
    answer: 1, whyAr: "التيارات الدوامية بتبطئ العربية بنعومة.", whyEn: "Eddy currents slow the car smoothly." },
  { qAr: "ليه الألعاب بتتفحص كل يوم قبل الفتح؟", qEn: "Why inspect rides daily before opening?",
    optsAr: ["للزينة", "اكتشاف أي تآكل أو عطل قبل ما يبقى خطر", "عشان الزوار تشوف", "قانون بس"], optsEn: ["For decoration", "To catch wear or faults before they become danger", "For visitors to watch", "Just a rule"],
    answer: 1, whyAr: "السلامة قبل الإثارة دايمًا.", whyEn: "Safety before thrills, always." },
  { qAr: "سعر تذكرة غالي قوي نتيجته…", qEn: "Ticket prices far too high cause…",
    optsAr: ["زوار أكتر", "زوار أقل وربح أقل", "زحمة", "صيانة أقل"], optsEn: ["More visitors", "Fewer visitors and less profit", "Crowds", "Less maintenance"],
    answer: 1, whyAr: "التوازن بين السعر والطلب هو سر الإدارة.", whyEn: "Balancing price and demand is the management secret." },
  { qAr: "طاقة العربية عند أعلى نقطة اسمها…", qEn: "Energy at the highest point is…",
    optsAr: ["طاقة حركة", "طاقة وضع", "طاقة صوتية", "طاقة حرارية"], optsEn: ["Kinetic", "Potential", "Sound", "Heat"],
    answer: 1, whyAr: "وبتتحول لحركة وهي نازلة.", whyEn: "And it converts to motion on the way down." },
];

export function AmusementParkScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-amusement-v1");
  const [height, setHeight] = useState(45);
  const [loopR, setLoopR] = useState(12);
  const [hills, setHills] = useState(4);
  const [hasLoop, setHasLoop] = useState(true);
  const [rideT, setRideT] = useState<number | null>(null);
  const [rideLog, setRideLog] = useState("");
  const [price, setPrice] = useState(120);
  const [maintenance, setMaintenance] = useState(60);
  const [staff, setStaff] = useState(50);
  const [day, setDay] = useState(0);
  const [money, setMoney] = useState(50000);
  const [dayLog, setDayLog] = useState("");
  const [lastVisitors, setLastVisitors] = useState(0);
  const [satisfaction, setSatisfaction] = useState(0);
  const rafRef = useRef<number | null>(null);

  const vBottom = Math.sqrt(2 * 9.8 * height); // m/s
  const kmh = vBottom * 3.6;
  const gForce = hasLoop ? (vBottom * vBottom * 0.62) / (9.8 * loopR) + 1 : 1.8;
  const thrill = Math.min(100, Math.round(
    height * 0.9 + hills * 6 + (hasLoop ? 18 : 0) + kmh * 0.18));
  const safe = gForce <= 5.2 && height <= 85;
  const safetyScore = Math.max(0, Math.min(100, Math.round(
    100 - Math.max(0, gForce - 4) * 22 - Math.max(0, height - 70) * 1.2)));

  useEffect(() => () => {
    if (rafRef.current) window.clearInterval(rafRef.current);
  }, []);

  const testRide = () => {
    if (rideT !== null) return;
    setRideT(0);
    let t = 0;
    rafRef.current = window.setInterval(() => {
      t += 0.022;
      setRideT(t >= 1 ? null : t);
      if (t >= 1) {
        if (rafRef.current) window.clearInterval(rafRef.current);
        if (!safe) {
          setRideLog(L(lang, `قوة الجي ${fmt1(lang, gForce)} خطيرة! كبّر نصف قطر الحلقة أو قلّل الارتفاع.`,
            `${gForce.toFixed(1)} g is dangerous! Enlarge the loop radius or lower the height.`));
        } else {
          setRideLog(L(lang, `ركبة ناجحة! سرعة قصوى ${fmtNum(lang, Math.round(kmh))} كم/ساعة، قوة جي ${fmt1(lang, gForce)}، إثارة ${fmtNum(lang, thrill)}٪.`,
            `Great ride! Top speed ${Math.round(kmh)} km/h, ${gForce.toFixed(1)} g, thrill ${thrill}%.`));
          if (thrill >= 75) mark("thrill");
          if (hasLoop && gForce >= 3 && gForce <= 5) mark("loop");
          if (safetyScore >= 90 && thrill >= 60) mark("safefun");
        }
      }
    }, 50);
  };

  const runDay = () => {
    const demand = 2600 * Math.exp(-price / 190) * (0.55 + thrill / 130);
    const visitors = Math.max(60, Math.round(demand * (0.85 + Math.random() * 0.3)));
    const revenue = visitors * price;
    const costs = 9000 + maintenance * 160 + staff * 140;
    const incidentRisk = Math.max(0, (55 - maintenance) / 220) + (safe ? 0 : 0.12);
    const incident = Math.random() < incidentRisk;
    const crowdPenalty = visitors > 1900 ? 18 : visitors > 1400 ? 8 : 0;
    let sat = Math.round(45 + thrill * 0.35 + staff * 0.22 + maintenance * 0.15
      - crowdPenalty - Math.max(0, price - 220) * 0.08 - (incident ? 35 : 0));
    sat = Math.max(5, Math.min(99, sat));
    const profit = revenue - costs - (incident ? 15000 : 0);
    setDay((d) => d + 1);
    setMoney((m) => m + profit);
    setLastVisitors(visitors);
    setSatisfaction(sat);
    if (profit > 0) mark("profit");
    if (visitors >= 1500 && sat >= 70) mark("crowd");
    setDayLog(incident
      ? L(lang, `يوم صعب: عطل أوقف لعبة ساعتين (الصيانة ${fmtNum(lang, maintenance)}٪ قليلة). زوار ${fmtNum(lang, visitors)}، رضا ${fmtNum(lang, sat)}٪، صافي ${fmtNum(lang, profit)} جنيه.`,
          `Hard day: a breakdown stopped a ride for two hours (maintenance ${maintenance}% is low). ${visitors} visitors, ${sat}% satisfaction, net ${profit} EGP.`)
      : L(lang, `يوم جميل! زوار ${fmtNum(lang, visitors)}، إيراد ${fmtNum(lang, revenue)} جنيه، مصاريف ${fmtNum(lang, costs)}، صافي ربح ${fmtNum(lang, profit)} جنيه، رضا الزوار ${fmtNum(lang, sat)}٪.`,
          `Great day! ${visitors} visitors, revenue ${revenue} EGP, costs ${costs}, net profit ${profit} EGP, satisfaction ${sat}%.`));
  };

  const challenges = [
    flagChallenge("thrill", "صمّم أفعوانية إثارتها ٧٥٪ أو أكثر وجرّبها بأمان", "Design and safely test a coaster with 75%+ thrill"),
    flagChallenge("loop", "اعمل حلقة بقوة جي بين ٣ و٥", "Build a loop with g-force between 3 and 5"),
    flagChallenge("profit", "حقّق ربحًا في يوم تشغيل", "Make a profit on an operating day"),
    flagChallenge("crowd", "استقبل ١٥٠٠ زائر أو أكثر برضا ٧٠٪ أو أكثر", "Host 1,500+ visitors with 70%+ satisfaction"),
    learnChallenge, quizChallenge,
  ];

  // Track path + cart position
  const trackPath = `M20 150 L70 ${150 - height * 1.55} Q95 ${150 - height * 1.55} 110 138`
    + ` Q135 96 165 132 Q190 158 215 118 Q240 84 262 124`
    + (hasLoop ? ` a${loopR * 1.15} ${loopR * 1.15} 0 1 1 0.1 0` : ` Q290 150 315 128`)
    + ` Q350 100 382 146`;
  const cartPos = (() => {
    if (rideT === null) return { x: 70, y: 150 - height * 1.55 - 8 };
    const t = rideT;
    const x = 20 + t * 362;
    const y = 150 - Math.sin(t * Math.PI * (2 + hills * 0.55)) * (height * 0.85) * (1 - t * 0.55) - 14;
    return { x, y: Math.max(18, y) };
  })();

  return (
    <WowScreenShell {...props}
      titleAr="إدارة مدينة ملاهي" titleEn="Amusement Park Manager"
      icon={<FerrisWheel className="h-5 w-5" />}
      introAr="صمّم أفعوانية بفيزياء حقيقية: الارتفاع بيتحول لسرعة v = √(2gh)، والحلقات بتعمل قوى جي، والقمم بتعمل إحساس الطفو. جرّب الركبة، وبعدين شغّل المدينة يوم بيوم: سعر التذكرة والزوار والصيانة والسلامة والربح. خلّص التحديات الستة واكسب شارة «مدير مدينة الملاهي»."
      introEn="Design a rollercoaster with real physics: height becomes speed v = √(2gh), loops create g-forces, hills give airtime. Test-ride it, then run the park day by day: ticket price, visitors, maintenance, safety and profit. Finish all six challenges and earn the “Amusement Park Manager” badge."
      badgeAr="مدير مدينة الملاهي" badgeEn="Amusement Park Manager"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="amusement"
      quizIntroAr="٨ أسئلة عن طاقة الوضع والسرعة وقوى الجي والإيرتايم والفرامل المغناطيسية — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on potential energy, speed, g-forces, airtime and magnetic brakes — every correct answer earns 2 real account points."
      footnoteAr="معادلات السرعة وقوى الجي حقيقية؛ أرقام الزوار والربح نموذج تعليمي مبسط لاقتصاد مدن الملاهي."
      footnoteEn="Speed and g-force equations are real; visitor and profit figures are a teaching model of park economics.">
      <StationShell icon={<FerrisWheel className="h-5 w-5" />}
        title={L(lang, "صمّم الأفعوانية", "Design the Rollercoaster")}>
        <svg viewBox="0 0 400 175" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "مسار الأفعوانية", "Rollercoaster track")}>
          <rect x="0" y="0" width="400" height="175" fill="#fdf3e0" />
          <circle cx="352" cy="30" r="17" fill="#ffc53d" />
          <rect x="0" y="152" width="400" height="23" fill="#bfe3c8" />
          {[70, 135, 200, 262, 330].map((x) => (
            <line key={x} x1={x} y1="152" x2={x} y2="118" stroke="#9b8f7d" strokeWidth="4" />
          ))}
          <path d={trackPath} fill="none" stroke="#c93a3a" strokeWidth="5" strokeLinecap="round" />
          <g transform={`translate(${cartPos.x} ${cartPos.y})`}>
            <rect x="-17" y="-9" width="34" height="13" rx="5" fill="#2471a3" />
            <circle cx="-8" cy="-13" r="5" fill="#f2c99a" />
            <circle cx="7" cy="-13" r="5" fill="#e0a878" />
            <circle cx="-10" cy="6" r="4" fill="#26352f" />
            <circle cx="10" cy="6" r="4" fill="#26352f" />
          </g>
          <text x="200" y="24" textAnchor="middle" fontSize="13" fontWeight="900" fill="#7a4a12">
            {L(lang, `ارتفاع ${fmtNum(lang, height)}م · سرعة قصوى ${fmtNum(lang, Math.round(kmh))} كم/ساعة · ${fmt1(lang, gForce)} جي`,
              `Height ${height} m · top speed ${Math.round(kmh)} km/h · ${gForce.toFixed(1)} g`)}
          </text>
        </svg>
        <div className="mt-3 grid gap-3">
          <SliderRow label={L(lang, "ارتفاع النزلة الأولى (متر)", "First drop height (m)")}
            value={`${fmtNum(lang, height)}م`} min={15} max={95} step={5}
            val={height} set={setHeight}
            ariaLabel={L(lang, "ارتفاع النزلة", "Drop height")} />
          <SliderRow label={L(lang, "عدد التلال (إيرتايم)", "Hills (airtime)")}
            value={fmtNum(lang, hills)} min={1} max={8} step={1}
            val={hills} set={setHills}
            ariaLabel={L(lang, "عدد التلال", "Hills")} />
          {hasLoop && (
            <SliderRow label={L(lang, "نصف قطر الحلقة (متر)", "Loop radius (m)")}
              value={`${fmtNum(lang, loopR)}م`} min={6} max={22} step={1}
              val={loopR} set={setLoopR}
              ariaLabel={L(lang, "نصف قطر الحلقة", "Loop radius")} />
          )}
        </div>
        <button type="button" aria-pressed={hasLoop} onClick={() => setHasLoop((v) => !v)}
          className="mt-3 min-h-11 w-full rounded-2xl border px-4 text-sm font-bold"
          style={hasLoop
            ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
            : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
          {hasLoop ? L(lang, "الحلقة (اللوب) موجودة ✓", "Loop included ✓")
            : L(lang, "ضيف حلقة (لوب)", "Add a loop")}
        </button>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "الإثارة", "Thrill")} value={`${fmtNum(lang, thrill)}٪`} />
          <StatCard label={L(lang, "قوة الجي", "G-force")} value={fmt1(lang, gForce)}
            color={gForce > 5.2 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "السلامة", "Safety")} value={`${fmtNum(lang, safetyScore)}٪`}
            color={safetyScore < 60 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "الإثارة", "Thrill")} pct={thrill} color="#c93a3a"
            right={`${fmtNum(lang, thrill)}٪`} />
          <Meter label={L(lang, "السلامة", "Safety")} pct={safetyScore} color="var(--good)"
            right={`${fmtNum(lang, safetyScore)}٪`} />
        </div>
        {rideLog && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {rideLog}
          </p>
        )}
        <button type="button" onClick={testRide} disabled={rideT !== null}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Play className="h-5 w-5" />
          {rideT !== null ? L(lang, "العربية ماشية…", "Car running…")
            : L(lang, "جرّب الركبة", "Test ride")}
        </button>
      </StationShell>

      <StationShell icon={<Ticket className="h-5 w-5" />}
        title={L(lang, `تشغيل المدينة — يوم ${fmtNum(lang, day + 1)}`, `Run the Park — Day ${day + 1}`)}>
        <div className="mt-3 grid gap-3">
          <SliderRow label={L(lang, "سعر التذكرة (جنيه)", "Ticket price (EGP)")}
            value={`${fmtNum(lang, price)} ${L(lang, "جنيه", "EGP")}`}
            min={40} max={400} step={10} val={price} set={setPrice}
            ariaLabel={L(lang, "سعر التذكرة", "Ticket price")} />
          <SliderRow label={L(lang, "الصيانة والفحص اليومي", "Maintenance & daily inspection")}
            value={`${fmtNum(lang, maintenance)}٪`} min={0} max={100} step={5}
            val={maintenance} set={setMaintenance}
            ariaLabel={L(lang, "الصيانة", "Maintenance")} />
          <SliderRow label={L(lang, "عدد العاملين والخدمة", "Staff & service")}
            value={`${fmtNum(lang, staff)}٪`} min={0} max={100} step={5}
            val={staff} set={setStaff}
            ariaLabel={L(lang, "العاملون", "Staff")} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "خزنة المدينة", "Park funds")} value={`${fmtNum(lang, money)} ${L(lang, "ج", "EGP")}`}
            color={money < 0 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "زوار آخر يوم", "Last visitors")} value={fmtNum(lang, lastVisitors)} />
          <StatCard label={L(lang, "رضا الزوار", "Satisfaction")} value={satisfaction ? `${fmtNum(lang, satisfaction)}٪` : "—"} />
        </div>
        {dayLog && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {dayLog}
          </p>
        )}
        <button type="button" onClick={runDay}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
          style={{ background: "#b97e10" }}>
          <ShieldCheck className="h-5 w-5" />
          {L(lang, "افتح المدينة ليوم كامل", "Open the park for a day")}
        </button>
        <button type="button" onClick={() => {
          setDay(0); setMoney(50000); setDayLog(""); setLastVisitors(0); setSatisfaction(0);
        }}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "موسم جديد", "New season")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
