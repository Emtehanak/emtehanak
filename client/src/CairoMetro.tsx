// قيادة مترو القاهرة — Cairo Metro driver.
// (Wow queue wave 2, #1 of 14, 2026-12-12.) Drive a Line 1 train from
// Helwan to New El-Marg through real stations: throttle and brake,
// obey signals (green/yellow/red), stop inside the platform zone,
// open the doors for boarding crowds, keep to the timetable and deal
// with a breakdown on the way. Six learn cards, six challenges,
// 8-question final quiz (kind "cairometro"), badge «سائق مترو القاهرة».
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, DoorOpen, Gauge, OctagonPause, Play, RotateCcw,
  TrainFront, Users,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

// Real Line 1 stations (a teaching subset) with approximate gaps in km.
const STATIONS: { ar: string; en: string; gapKm: number; crowd: number }[] = [
  { ar: "حلوان", en: "Helwan", gapKm: 0, crowd: 420 },
  { ar: "المعادي", en: "Maadi", gapKm: 13, crowd: 380 },
  { ar: "دار السلام", en: "Dar El Salam", gapKm: 3, crowd: 520 },
  { ar: "مار جرجس", en: "Mar Girgis", gapKm: 3.5, crowd: 300 },
  { ar: "السيدة زينب", en: "Sayeda Zeinab", gapKm: 2.5, crowd: 560 },
  { ar: "السادات", en: "Sadat", gapKm: 2, crowd: 850 },
  { ar: "الشهداء", en: "Al-Shohadaa", gapKm: 2.5, crowd: 900 },
  { ar: "غمرة", en: "Ghamra", gapKm: 2, crowd: 480 },
  { ar: "كوبري القبة", en: "Kobri El Qobba", gapKm: 4, crowd: 350 },
  { ar: "حدائق الزيتون", en: "Hadayeq El-Zaitoun", gapKm: 3, crowd: 430 },
  { ar: "المطرية", en: "El-Matareyya", gapKm: 3, crowd: 610 },
  { ar: "المرج الجديدة", en: "New El-Marg", gapKm: 6, crowd: 0 },
];
const POS: number[] = [];
STATIONS.reduce((acc, s, i) => { POS[i] = acc + s.gapKm; return POS[i] ?? acc; }, 0);
const TOTAL_KM = POS[POS.length - 1] ?? 44.5;
const CAPACITY = 1000;
type Signal = "green" | "yellow" | "red";

const LEARN: LearnCard[] = [
  { ar: "أول مترو في أفريقيا والشرق الأوسط", en: "First metro in Africa & the Middle East",
    bAr: "مترو القاهرة افتُتح في ٢٧ سبتمبر ١٩٨٧ وكان أول مترو أنفاق في أفريقيا والشرق الأوسط. الخط الأول من حلوان للمرج الجديدة طوله حوالي ٤٤ كم وفيه ٣٥ محطة.",
    bEn: "Cairo Metro opened on 27 September 1987 as the first metro in Africa and the Middle East. Line 1 from Helwan to New El-Marg is about 44 km with 35 stations." },
  { ar: "ثلاثة خطوط ومحطات تبديل", en: "Three lines and interchanges",
    bAr: "الشبكة فيها ٣ خطوط شغالة: الأول (حلوان–المرج)، والتاني (شبرا الخيمة–المنيب)، والتالت (عدلي منصور–جامعة القاهرة والكيت كات). محطات زي السادات والشهداء والعتبة بتربط الخطوط ببعض.",
    bEn: "The network has three operating lines: Line 1 (Helwan–El-Marg), Line 2 (Shubra El-Kheima–El-Mounib) and Line 3 (Adly Mansour–Cairo University / Kit Kat). Stations like Sadat, Al-Shohadaa and Attaba connect the lines." },
  { ar: "الإشارات ومسافة الأمان", en: "Signals and safe spacing",
    bAr: "الإشارة الخضراء يعني الطريق فاضي، والصفراء يعني خفف واستعد تقف لأن اللي قدامك قريب، والحمراء وقوف إجباري. أنظمة حماية تلقائية بتفرمل القطر لو السائق عدى إشارة حمراء، عشان القطارات ما تقربش من بعضها زيادة.",
    bEn: "Green means clear, yellow means slow down and prepare to stop because a train is ahead, red means stop. Automatic protection brakes the train if a driver passes a red signal, keeping safe spacing between trains." },
  { ar: "ليه الفرملة بدري؟", en: "Why brake early?",
    bAr: "قطر المترو تقيل (مئات الأطنان بالركاب) فمسافة وقوفه طويلة: من سرعة ٨٠ كم/ساعة محتاج مئات الأمتار عشان يقف براحة وأمان. عشان كده السائق بيهدّي قبل المحطة بمسافة وبيظبط وقوفه على علامات الرصيف.",
    bEn: "A metro train is heavy (hundreds of tonnes with passengers), so its stopping distance is long: from 80 km/h it needs hundreds of metres to stop smoothly and safely. Drivers ease off well before the station and align with platform markers." },
  { ar: "الكهرباء: سلك علوي وقضيب ثالث", en: "Power: overhead wire & third rail",
    bAr: "الخط الأول بيشتغل بسلك كهرباء علوي (١٥٠٠ فولت تيار مستمر)، أما الخطين التاني والتالت فبيشتغلوا بقضيب ثالث جنب القضبان (٧٥٠ فولت). عشان كده النزول على القضبان خطر قاتل وممنوع تمامًا.",
    bEn: "Line 1 runs on an overhead wire (1500 V DC), while Lines 2 and 3 use a third rail beside the tracks (750 V). That is why stepping onto the tracks is lethal and strictly forbidden." },
  { ar: "الزحمة ووقت الوقوف", en: "Crowds and dwell time",
    bAr: "في ساعة الذروة بيعدي قطر كل ٣–٤ دقايق تقريبًا، ووقوف القطر في المحطة (فتح الأبواب ونزول وركوب الناس) لازم يبقى قصير ومنظم، لأن تأخير دقيقة واحدة في محطة زحمة بيتراكم على الخط كله.",
    bEn: "At peak hours a train comes roughly every 3–4 minutes, and dwell time at a station (doors open, people alighting and boarding) must stay short and organised, because one minute lost at a crowded station cascades along the whole line." },
];
const QUIZ: QuizQ[] = [
  { qAr: "مترو القاهرة افتُتح سنة كام؟", qEn: "When did Cairo Metro open?",
    optsAr: ["١٩٥٢", "١٩٨٧", "٢٠٠٥", "٢٠٢٠"], optsEn: ["1952", "1987", "2005", "2020"],
    answer: 1, whyAr: "افتُتح ٢٧ سبتمبر ١٩٨٧ وكان الأول في أفريقيا والشرق الأوسط.", whyEn: "It opened on 27 September 1987, the first in Africa and the Middle East." },
  { qAr: "الخط الأول بيربط بين…", qEn: "Line 1 connects…",
    optsAr: ["شبرا والمنيب", "حلوان والمرج الجديدة", "عدلي منصور وجامعة القاهرة", "المطار والجيزة"], optsEn: ["Shubra and El-Mounib", "Helwan and New El-Marg", "Adly Mansour and Cairo University", "The airport and Giza"],
    answer: 1, whyAr: "الخط الأول من حلوان جنوبًا للمرج الجديدة شمالًا.", whyEn: "Line 1 runs from Helwan in the south to New El-Marg in the north." },
  { qAr: "الإشارة الصفراء معناها إيه للسائق؟", qEn: "What does a yellow signal mean?",
    optsAr: ["زوّد السرعة", "خفف واستعد للوقوف", "افتح الأبواب", "غيّر الخط"], optsEn: ["Speed up", "Slow down, prepare to stop", "Open the doors", "Change lines"],
    answer: 1, whyAr: "الصفراء تحذير: فيه قطر قدامك قريب.", whyEn: "Yellow is a warning: a train is close ahead." },
  { qAr: "ليه السائق بيفرمل قبل المحطة بمسافة؟", qEn: "Why brake well before the station?",
    optsAr: ["للتوفير بس", "لأن القطر تقيل ومسافة وقوفه طويلة", "عشان الركاب تنام", "مفيش سبب"], optsEn: ["Only to save power", "The train is heavy and needs a long stopping distance", "So passengers sleep", "No reason"],
    answer: 1, whyAr: "من ٨٠ كم/ساعة الوقوف المريح محتاج مئات الأمتار.", whyEn: "From 80 km/h a smooth stop needs hundreds of metres." },
  { qAr: "محطة السادات مهمة لأنها…", qEn: "Sadat station matters because it…",
    optsAr: ["آخر الخط", "محطة تبديل بين الخطين الأول والتاني", "فيها ورشة بس", "أقدم محطة في العالم"], optsEn: ["Ends the line", "Interchanges Lines 1 and 2", "Only has a depot", "Is the world's oldest station"],
    answer: 1, whyAr: "السادات بتربط الخط الأول بالتاني تحت ميدان التحرير.", whyEn: "Sadat links Line 1 and Line 2 under Tahrir Square." },
  { qAr: "النزول على قضبان المترو خطر لأن…", qEn: "Stepping on the tracks is deadly because…",
    optsAr: ["القضبان سخنة", "فيه كهرباء عالية الجهد (سلك علوي أو قضيب ثالث)", "فيه ماء", "الضلمة بس"], optsEn: ["Rails are hot", "High-voltage power (overhead wire or third rail)", "There is water", "Only the darkness"],
    answer: 1, whyAr: "الخط الأول ١٥٠٠ فولت علوي، والتاني والتالت قضيب ثالث ٧٥٠ فولت.", whyEn: "Line 1 is 1500 V overhead; Lines 2–3 use a 750 V third rail." },
  { qAr: "تأخير القطر دقيقة في محطة زحمة بيأثر إزاي؟", qEn: "A one-minute delay at a busy station…",
    optsAr: ["مالوش تأثير", "بيتراكم وبيأخر القطارات اللي وراه على الخط", "بيسرّع الخط", "بيقفل المحطة"], optsEn: ["Has no effect", "Cascades and delays following trains", "Speeds the line up", "Closes the station"],
    answer: 1, whyAr: "عشان كده وقت الوقوف وفتح الأبواب لازم يبقى منظم وقصير.", whyEn: "That is why dwell time must stay short and organised." },
  { qAr: "في ساعة الذروة بييجي قطر كل…", qEn: "At peak hour a train comes every…",
    optsAr: ["ساعة", "٣–٤ دقايق تقريبًا", "نص ساعة", "يوم"], optsEn: ["An hour", "About 3–4 minutes", "Half an hour", "A day"],
    answer: 1, whyAr: "التقاطر القصير ده هو اللي بيخلي المترو يشيل ملايين الركاب.", whyEn: "That short headway lets the metro carry millions." },
];

interface Drive {
  posKm: number; speed: number; onboard: number; served: number;
  delayMin: number; violations: number; redsStopped: number;
  log: string; finished: boolean;
}
const fresh = (): Drive => ({
  posKm: 0, speed: 0, onboard: 0, served: 0, delayMin: 0,
  violations: 0, redsStopped: 0, log: "", finished: false,
});

export function CairoMetroScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-cairometro-v1");
  const [d, setD] = useState<Drive>(fresh);
  const [throttle, setThrottle] = useState(0);
  const [braking, setBraking] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [signal, setSignal] = useState<Signal>("green");
  const [signalAtKm, setSignalAtKm] = useState(6);
  const [breakdown, setBreakdown] = useState(false);
  const stateRef = useRef({ d, throttle, braking, doorsOpen, signal, signalAtKm, breakdown });
  stateRef.current = { d, throttle, braking, doorsOpen, signal, signalAtKm, breakdown };

  const nextIdx = POS.findIndex((p) => p > d.posKm + 0.05);
  const nextStation = nextIdx === -1 ? STATIONS.length - 1 : nextIdx;
  const atStationIdx = POS.findIndex((p) => Math.abs(p - d.posKm) <= 0.12);
  const crowdPct = Math.round((d.onboard / CAPACITY) * 100);

  // Simulation tick: 400 ms real = ~20 s of driving.
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.d.finished || s.doorsOpen) return;
      setD((prev) => {
        if (prev.finished) return prev;
        let speed = prev.speed;
        const target = s.breakdown ? 0 : s.throttle;
        if (s.braking) speed = Math.max(0, speed - 14);
        else if (speed < target) speed = Math.min(target, speed + 5);
        else speed = Math.max(target, speed - 4);
        // Yellow signal zone: cap speed.
        const distToSignal = s.signalAtKm - prev.posKm;
        let log = prev.log;
        let violations = prev.violations;
        let redsStopped = prev.redsStopped;
        if (s.signal === "yellow" && distToSignal < 1.2 && distToSignal > 0 && speed > 35) {
          speed = 35;
          log = L(lang, "إشارة صفراء: النظام هدّى سرعتك لـ٣٥ كم/ساعة.", "Yellow signal: speed capped at 35 km/h.");
        }
        let pos = prev.posKm + (speed / 3600) * 20;
        // Passing a red signal.
        if (s.signal === "red" && prev.posKm < s.signalAtKm && pos >= s.signalAtKm) {
          if (speed > 5) {
            violations += 1;
            speed = 0; pos = s.signalAtKm;
            log = L(lang, "عدّيت إشارة حمراء! الفرملة التلقائية وقفت القطر — مخالفة أمان.",
              "You passed a red signal! Automatic braking stopped the train — safety violation.");
          }
        }
        if (s.signal === "red" && speed === 0 && Math.abs(pos - s.signalAtKm) < 0.35 && distToSignal > 0) {
          redsStopped = Math.max(redsStopped, prev.redsStopped + 0); // counted on clear below
        }
        // Overshoot a station without stopping.
        const skipped = POS.findIndex((p, i) => i > 0 && prev.posKm < p - 0.12 && pos > p + 0.12
          && prev.served < i);
        let delay = prev.delayMin + (speed === 0 && !s.doorsOpen && pos > 0.1 ? 0.08 : 0);
        if (skipped !== -1) {
          delay += 2;
          log = L(lang, `عدّيت محطة ${STATIONS[skipped]?.ar} من غير ما تقف! الركاب زعلوا والتأخير زاد.`,
            `You skipped ${STATIONS[skipped]?.en} without stopping! Passengers are angry and delay grew.`);
        }
        const finished = pos >= TOTAL_KM - 0.05 && speed === 0;
        if (pos >= TOTAL_KM) { pos = TOTAL_KM; }
        return { ...prev, posKm: pos, speed, log, violations, redsStopped, delayMin: delay, finished };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [lang]);

  // Signal lifecycle: when stopped at red for a while, it clears;
  // new signals appear ahead at random.
  useEffect(() => {
    if (signal !== "red") return;
    if (d.speed === 0 && Math.abs(signalAtKm - d.posKm) < 0.4) {
      const id = window.setTimeout(() => {
        setSignal("green");
        setD((p) => ({ ...p, redsStopped: p.redsStopped + 1,
          log: L(lang, "الإشارة بقت خضراء، الطريق فاضي. كمّل!", "Signal is green, track clear. Proceed!") }));
        mark("signals");
        setSignalAtKm(d.posKm + 4 + Math.random() * 6);
      }, 2600);
      return () => window.clearTimeout(id);
    }
  }, [signal, d.speed, d.posKm, signalAtKm, lang, mark]);

  useEffect(() => {
    if (d.finished) {
      mark("finish");
      if (d.delayMin <= 4 && d.violations === 0) mark("punctual");
    }
    if (crowdPct >= 85) mark("crowd");
  }, [d.finished, d.delayMin, d.violations, crowdPct, mark]);

  const openDoors = () => {
    if (d.speed > 0 || atStationIdx === -1 || doorsOpen) return;
    const st = STATIONS[atStationIdx];
    if (!st) return;
    setDoorsOpen(true);
    const alighting = atStationIdx === STATIONS.length - 1
      ? d.onboard : Math.round(d.onboard * (0.18 + Math.random() * 0.25));
    const room = CAPACITY - (d.onboard - alighting);
    const boarding = Math.min(room, Math.round(st.crowd * (0.55 + Math.random() * 0.5)));
    const leftBehind = Math.max(0, st.crowd - boarding);
    window.setTimeout(() => {
      setDoorsOpen(false);
      setD((p) => ({
        ...p,
        onboard: p.onboard - alighting + boarding,
        served: Math.max(p.served, atStationIdx),
        delayMin: p.delayMin + (leftBehind > 250 ? 1 : 0.3),
        finished: atStationIdx === STATIONS.length - 1,
        log: L(lang,
          `${st.ar}: نزل ${fmtNum(lang, alighting)} وركب ${fmtNum(lang, boarding)}${leftBehind > 0 ? `، وفضل ${fmtNum(lang, leftBehind)} على الرصيف` : ""}.`,
          `${st.en}: ${alighting} alighted, ${boarding} boarded${leftBehind > 0 ? `, ${leftBehind} left on the platform` : ""}.`),
      }));
      // Random events after leaving a station.
      const r = Math.random();
      if (r < 0.22 && atStationIdx < STATIONS.length - 2) {
        setSignal("red");
        setSignalAtKm((POS[atStationIdx] ?? 0) + 1 + Math.random() * 1.5);
      } else if (r < 0.4) {
        setSignal("yellow");
        setSignalAtKm((POS[atStationIdx] ?? 0) + 1.5 + Math.random() * 2);
        window.setTimeout(() => setSignal("green"), 9000);
      } else if (r < 0.5 && atStationIdx > 1 && atStationIdx < STATIONS.length - 2) {
        setBreakdown(true);
        setD((p) => ({ ...p, delayMin: p.delayMin + 2,
          log: L(lang, "عطل في القطر! وقفنا للإصلاح السريع — اضغط «إصلاح ومتابعة» بعد ما تقف تمامًا.",
            "Train breakdown! Stopped for a quick repair — press “Repair & continue” once fully stopped.") }));
      }
    }, 1800);
  };

  const restart = () => {
    setD(fresh()); setThrottle(0); setBraking(false);
    setDoorsOpen(false); setSignal("green"); setSignalAtKm(6); setBreakdown(false);
  };

  const challenges = [
    flagChallenge("finish", "وصّل القطر من حلوان للمرج الجديدة", "Drive the full line from Helwan to New El-Marg"),
    flagChallenge("punctual", "اخلص بتأخير ٤ دقايق أو أقل ومن غير مخالفات إشارة", "Finish within 4 minutes' delay and no signal violations"),
    flagChallenge("signals", "اقف صح عند إشارة حمراء واستنى الخضراء", "Stop correctly at a red signal and wait for green"),
    flagChallenge("crowd", "شيل قطر زحمة ٨٥٪ أو أكتر في ساعة الذروة", "Carry a train loaded to 85% or more at peak hour"),
    learnChallenge, quizChallenge,
  ];

  const sigColor = signal === "green" ? "#2e9e5b" : signal === "yellow" ? "#e0a83a" : "#d64545";
  const trainX = 24 + (d.posKm / TOTAL_KM) * 352;

  return (
    <WowScreenShell {...props}
      titleAr="قيادة مترو القاهرة" titleEn="Cairo Metro Driver"
      icon={<TrainFront className="h-5 w-5" />}
      introAr="إنت سائق قطر الخط الأول من حلوان للمرج الجديدة: اتحكم في السرعة والفرامل، احترم الإشارات الخضراء والصفراء والحمراء، اقف جوه منطقة الرصيف وافتح الأبواب لزحمة الركاب، وحافظ على مواعيدك رغم الأعطال. خلّص التحديات الستة واكسب شارة «سائق مترو القاهرة»."
      introEn="You drive a Line 1 train from Helwan to New El-Marg: control speed and braking, obey green, yellow and red signals, stop inside the platform zone and open the doors for the crowds, and keep your timetable despite breakdowns. Finish all six challenges and earn the “Cairo Metro Driver” badge."
      badgeAr="سائق مترو القاهرة" badgeEn="Cairo Metro Driver"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="cairometro"
      quizIntroAr="٨ أسئلة عن تاريخ المترو وخطوطه والإشارات والفرملة والكهرباء — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the metro's history, lines, signals, braking and power — every correct answer earns 2 real account points."
      footnoteAr="المحطات حقيقية من الخط الأول والمسافات بينها تقريبية للتعليم؛ أرقام الركاب والزحمة تبسيط لمحاكاة ساعة الذروة."
      footnoteEn="Stations are real Line 1 stops with approximate teaching distances; passenger and crowding figures simplify the rush hour.">
      <StationShell icon={<TrainFront className="h-5 w-5" />}
        title={L(lang, "كابينة القيادة — الخط الأول", "Driver's Cab — Line 1")}>
        <svg viewBox="0 0 400 170" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "خط المترو والمحطات", "Metro line and stations")}>
          <rect x="0" y="0" width="400" height="170" fill="#12211c" />
          <line x1="24" y1="96" x2="376" y2="96" stroke="#8fa89c" strokeWidth="4" />
          {STATIONS.map((st, i) => {
            const x = 24 + ((POS[i] ?? 0) / TOTAL_KM) * 352;
            const served = i <= d.served;
            return (
              <g key={st.en}>
                <circle cx={x} cy="96" r={i === nextStation ? 7 : 5}
                  fill={served ? "#2fbfa3" : "#e8f3ee"} stroke="#0e6b5c" strokeWidth="2" />
                <text x={x} y={i % 2 === 0 ? 74 : 126} textAnchor="middle" fontSize="9.5"
                  fontWeight="800" fill="#cfe6da">
                  {lang === "ar" ? st.ar : st.en}
                </text>
              </g>
            );
          })}
          {/* signal */}
          <g transform={`translate(${24 + (signalAtKm / TOTAL_KM) * 352} 52)`}>
            <rect x="-6" y="-16" width="12" height="34" rx="4" fill="#26352f" />
            <circle cx="0" cy="-8" r="4.5" fill={signal === "red" ? "#ff5a4e" : "#4a2c28"} />
            <circle cx="0" cy="2" r="4.5" fill={signal === "yellow" ? "#ffc53d" : "#4a4028"} />
            <circle cx="0" cy="12" r="4.5" fill={signal === "green" ? "#3fce8b" : "#28402f"} />
          </g>
          {/* train */}
          <g transform={`translate(${trainX} 96)`}>
            <rect x="-26" y="-24" width="52" height="20" rx="6" fill="#c93a3a" />
            <rect x="-26" y="-24" width="52" height="7" rx="3" fill="#f4f1ea" />
            {[-18, -6, 6, 18].map((x) => (
              <rect key={x} x={x - 4} y="-15" width="8" height="8" rx="1.5"
                fill={doorsOpen ? "#ffe9a8" : "#bfe3f2"} />
            ))}
            <circle cx="-16" cy="-1" r="4" fill="#26352f" />
            <circle cx="16" cy="-1" r="4" fill="#26352f" />
          </g>
          <text x="200" y="24" textAnchor="middle" fontSize="13" fontWeight="900" fill="#e8f3ee">
            {d.finished
              ? L(lang, "وصلت المرج الجديدة — نهاية الخط!", "Arrived at New El-Marg — end of the line!")
              : L(lang,
                  `المحطة الجاية: ${STATIONS[nextStation]?.ar} · الإشارة ${signal === "green" ? "خضراء" : signal === "yellow" ? "صفراء — هدّي" : "حمراء — اقف"}`,
                  `Next: ${STATIONS[nextStation]?.en} · Signal ${signal}`)}
          </text>
          <circle cx="382" cy="24" r="7" fill={sigColor} />
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "السرعة كم/س", "Speed km/h")} value={fmtNum(lang, d.speed)}
            color={d.speed > 70 ? "var(--bad)" : undefined} />
          <StatCard label={L(lang, "الركاب", "Passengers")} value={fmtNum(lang, d.onboard)} />
          <StatCard label={L(lang, "التأخير دقيقة", "Delay min")} value={fmtNum(lang, Math.round(d.delayMin * 10) / 10)}
            color={d.delayMin > 4 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "مخالفات", "Violations")} value={fmtNum(lang, d.violations)}
            color={d.violations > 0 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3">
          <Meter label={L(lang, "زحمة القطر", "Train crowding")} pct={crowdPct}
            color={crowdPct >= 85 ? "#d64545" : crowdPct >= 60 ? "#e0a83a" : "var(--good)"}
            right={`${fmtNum(lang, crowdPct)}٪`} />
        </div>
        {d.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {d.log}
          </p>
        )}
        {breakdown && (
          <p className="mt-2 flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold"
            style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {L(lang, "عطل فني: القطر مش هيتحرك لحد الإصلاح.", "Breakdown: the train will not move until repaired.")}
          </p>
        )}

        <div className="mt-4">
          <SliderRow label={L(lang, "السرعة المستهدفة", "Target speed")}
            value={`${fmtNum(lang, throttle)} ${L(lang, "كم/ساعة", "km/h")}`}
            min={0} max={80} step={5} val={throttle} set={setThrottle}
            ariaLabel={L(lang, "السرعة المستهدفة", "Target speed")} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={braking}
            onClick={() => setBraking((b) => !b)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
            style={{ background: braking ? "#d64545" : "#7a4a12" }}>
            <OctagonPause className="h-5 w-5" />
            {braking ? L(lang, "الفرامل شغالة…", "Braking…") : L(lang, "فرامل", "Brake")}
          </button>
          <button type="button" onClick={openDoors}
            disabled={d.speed > 0 || atStationIdx === -1 || doorsOpen}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white disabled:opacity-40">
            <DoorOpen className="h-5 w-5" />
            {doorsOpen
              ? L(lang, "الأبواب مفتوحة…", "Doors open…")
              : atStationIdx !== -1 && d.speed === 0
                ? L(lang, `افتح أبواب ${STATIONS[atStationIdx]?.ar}`, `Open doors at ${STATIONS[atStationIdx]?.en}`)
                : L(lang, "افتح الأبواب (اقف في محطة)", "Open doors (stop at a station)")}
          </button>
        </div>
        {breakdown && d.speed === 0 && (
          <button type="button" onClick={() => {
            setBreakdown(false);
            setD((p) => ({ ...p, log: L(lang, "اتصلح العطل! كمّل الرحلة.", "Repaired! Continue the trip.") }));
          }}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
            style={{ background: "#b97e10" }}>
            <Gauge className="h-5 w-5" /> {L(lang, "إصلاح ومتابعة", "Repair & continue")}
          </button>
        )}
        <button type="button" onClick={restart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "رحلة جديدة من حلوان", "New trip from Helwan")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Users className="h-3.5 w-3.5 text-accent" />
          {L(lang, "هدّي بدري قبل المحطة واقف جوه منطقة الرصيف، وبعدين افتح الأبواب. السرعة القصوى ٨٠ كم/ساعة.",
            "Ease off early, stop inside the platform zone, then open the doors. Max speed 80 km/h.")}
          <Play className="hidden h-3 w-3" />
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
