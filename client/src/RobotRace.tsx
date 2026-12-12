// سباق روبوتات — Robot race builder & programmer.
// (Wow queue wave 2, #4 of 14, 2026-12-12.) Build your robot within a
// budget (motor, wheels, battery, gyro), program its moves as a command
// sequence (boost, jump, balance, turn), then race three rival robots
// over bumps, curves, sand, a slope and a barrier — physics decides:
// power vs weight, grip, stability and battery drain. Six learn cards,
// six challenges, 8-question final quiz (kind "robotrace"),
// badge «مهندس الروبوتات».
import { useEffect, useRef, useState } from "react";
import {
  Bot, Flag, Play, RotateCcw, Trash2, Trophy,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Cmd = "boost" | "jump" | "balance" | "turn" | "cruise";
const CMDS: Record<Cmd, { ar: string; en: string; glyph: string }> = {
  cruise: { ar: "امشِ بثبات", en: "Cruise steady", glyph: "➡" },
  boost: { ar: "دفعة سرعة", en: "Speed boost", glyph: "⚡" },
  jump: { ar: "اقفز", en: "Jump", glyph: "⤴" },
  balance: { ar: "ثبّت التوازن", en: "Stabilise", glyph: "⚖" },
  turn: { ar: "لفّ بذكاء", en: "Smart turn", glyph: "↪" },
};
const OBSTACLES: { at: number; ar: string; en: string; need: Cmd }[] = [
  { at: 18, ar: "مطبّات", en: "Bumps", need: "balance" },
  { at: 38, ar: "منحنى حاد", en: "Sharp curve", need: "turn" },
  { at: 55, ar: "رمل ناعم", en: "Soft sand", need: "boost" },
  { at: 72, ar: "منحدر صاعد", en: "Uphill slope", need: "boost" },
  { at: 88, ar: "حاجز", en: "Barrier", need: "jump" },
];
const RIVALS = [
  { ar: "صاروخ", en: "Rocket", color: "#c93a3a", base: 2.55 },
  { ar: "سلحفاة ذكية", en: "Smart Turtle", color: "#178a50", base: 2.3 },
  { ar: "برق", en: "Lightning", color: "#b97e10", base: 2.75 },
];

const LEARN: LearnCard[] = [
  { ar: "الموتور والعزم", en: "Motors and torque",
    bAr: "موتور الروبوت بيحوّل الكهرباء لحركة، وقوته بتتقاس بالعزم (قوة اللف). موتور أقوى يعني تسارع أسرع وصعود أسهل، بس بيستهلك بطارية أكتر وبيسخن.",
    bEn: "A robot motor turns electricity into motion; its strength is torque (turning force). A stronger motor accelerates faster and climbs better, but drains the battery and heats up." },
  { ar: "العجلات والاحتكاك", en: "Wheels and friction",
    bAr: "العجلات الكبيرة بتعدي المطبّات والرمل أسهل لكنها أبطأ في التسارع، والصغيرة أسرع على الأرض الناعمة. الاحتكاك بين العجلة والأرض هو اللي بيدفع الروبوت — من غيره العجلة تلف على الفاضي.",
    bEn: "Big wheels cross bumps and sand more easily but accelerate slower; small wheels are quicker on smooth ground. Friction between wheel and ground is what pushes the robot — without it wheels just spin." },
  { ar: "الجيروسكوب والتوازن", en: "Gyroscope and balance",
    bAr: "الجيروسكوب حساس بيقيس ميلان الروبوت وسرعة دورانه، فالمعالج يقدر يصحح التوازن في أجزاء من الثانية قبل ما الروبوت يقع — نفس فكرة توازن الموبايل والطيارات المسيّرة.",
    bEn: "A gyroscope measures tilt and rotation speed, so the processor can correct balance in fractions of a second before the robot falls — the same idea that stabilises phones and drones." },
  { ar: "البرمجة بالتسلسل", en: "Programming by sequence",
    bAr: "الروبوت بينفذ أوامرك بالترتيب اللي كتبته بالضبط: لو أمر القفز جه بعد الحاجز مش قبله، هيخبط. عشان كده المبرمج بيفكر في ترتيب الخطوات وتوقيتها قبل ما يشغّل.",
    bEn: "A robot executes your commands in exactly the order written: if the jump comes after the barrier instead of before, it crashes. Programmers think about step order and timing before pressing run." },
  { ar: "البطارية والطاقة", en: "Battery and energy",
    bAr: "كل حركة بتستهلك طاقة: السرعة العالية والصعود والقفز أغلى من المشي الثابت. مهندس الروبوتات بيوازن بين الأداء وعمر البطارية عشان الروبوت يكمّل السباق.",
    bEn: "Every move costs energy: high speed, climbing and jumping cost more than steady cruising. Robot engineers balance performance against battery life so the robot finishes the race." },
  { ar: "الحساسات: عيون الروبوت", en: "Sensors: the robot's eyes",
    bAr: "حساسات المسافة (بالموجات فوق الصوتية أو الليزر) بتخلي الروبوت «يشوف» الحواجز ويتفاداها، وحساسات الخط بتتبع المسار على الأرض. من غير حساسات الروبوت أعمى مهما كان سريع.",
    bEn: "Distance sensors (ultrasonic or laser) let a robot 'see' obstacles and avoid them, and line sensors follow a track. Without sensors a robot is blind, however fast it is." },
];
const QUIZ: QuizQ[] = [
  { qAr: "عزم الموتور معناه إيه؟", qEn: "Motor torque means…",
    optsAr: ["لونه", "قوة اللف اللي بتحرك العجلات", "وزنه", "صوته"], optsEn: ["Its colour", "The turning force that drives the wheels", "Its weight", "Its sound"],
    answer: 1, whyAr: "عزم أكبر يعني تسارع وصعود أقوى.", whyEn: "More torque means stronger acceleration and climbing." },
  { qAr: "العجلات الكبيرة مميزة في إيه؟", qEn: "Big wheels are better at…",
    optsAr: ["التسارع على الناعم", "عدّي المطبّات والرمل", "توفير البطارية دايمًا", "اللف في المكان"], optsEn: ["Smooth-ground acceleration", "Crossing bumps and sand", "Always saving battery", "Spinning in place"],
    answer: 1, whyAr: "قطرها الكبير بيعدي العوائق أسهل.", whyEn: "Their large diameter rolls over obstacles." },
  { qAr: "الجيروسكوب بيقيس إيه؟", qEn: "A gyroscope measures…",
    optsAr: ["الحرارة", "الميلان وسرعة الدوران للتوازن", "المسافة", "اللون"], optsEn: ["Temperature", "Tilt and rotation for balance", "Distance", "Colour"],
    answer: 1, whyAr: "بيصحح التوازن قبل ما الروبوت يقع.", whyEn: "It corrects balance before the robot falls." },
  { qAr: "لو أمر القفز اتكتب بعد الحاجز…", qEn: "If the jump command comes after the barrier…",
    optsAr: ["الروبوت هيقفز بدري", "هيخبط في الحاجز لأن التنفيذ بالترتيب", "هيطير", "مفيش فرق"], optsEn: ["It jumps early", "It crashes — execution follows order", "It flies", "No difference"],
    answer: 1, whyAr: "البرمجة تسلسل وتوقيت.", whyEn: "Programming is sequence and timing." },
  { qAr: "أغلى حركة في استهلاك البطارية؟", qEn: "The most battery-hungry move is…",
    optsAr: ["الوقوف", "السرعة العالية والصعود", "اللف البطيء", "الإضاءة"], optsEn: ["Standing still", "High speed and climbing", "Slow turning", "Lights"],
    answer: 1, whyAr: "الطاقة بتتصرف على مقاومة الجاذبية والاحتكاك.", whyEn: "Energy fights gravity and friction." },
  { qAr: "حساس المسافة بيشتغل غالبًا بـ…", qEn: "Distance sensors often use…",
    optsAr: ["الموجات فوق الصوتية أو الليزر", "المغناطيس بس", "الحرارة", "الصوت العالي"], optsEn: ["Ultrasound or laser", "Magnets only", "Heat", "Loud sound"],
    answer: 0, whyAr: "بيقيس زمن رجوع الموجة فيحسب المسافة.", whyEn: "They time the echo to compute distance." },
  { qAr: "من غير احتكاك بين العجلة والأرض…", qEn: "Without wheel-ground friction…",
    optsAr: ["الروبوت يسرع", "العجلة تلف على الفاضي ومفيش دفع", "البطارية تتشحن", "الروبوت يطير"], optsEn: ["The robot speeds up", "Wheels spin with no push", "The battery charges", "The robot flies"],
    answer: 1, whyAr: "الاحتكاك هو اللي بيحوّل لف العجلة لحركة لقدام.", whyEn: "Friction turns wheel spin into forward motion." },
  { qAr: "روبوت تقيل بموتور ضعيف هيحصل إيه؟", qEn: "A heavy robot with a weak motor will…",
    optsAr: ["يطير", "يتسارع ببطء ويعاني في الصعود", "يسبق الكل", "يستهلك صفر بطارية"], optsEn: ["Fly", "Accelerate slowly and struggle uphill", "Beat everyone", "Use no battery"],
    answer: 1, whyAr: "القوة لازم تكفي الوزن — دي معادلة المهندس.", whyEn: "Power must match weight — the engineer's equation." },
];

export function RobotRaceScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-robotrace-v1");
  const [motor, setMotor] = useState(6);
  const [wheels, setWheels] = useState(5);
  const [battery, setBattery] = useState(6);
  const [gyro, setGyro] = useState(5);
  const [program, setProgram] = useState<Cmd[]>(["cruise", "balance", "turn", "boost", "jump"]);
  const [racing, setRacing] = useState(false);
  const [pos, setPos] = useState<number[]>([0, 0, 0, 0]); // player + 3 rivals
  const [charge, setCharge] = useState(100);
  const [falls, setFalls] = useState(0);
  const [result, setResult] = useState("");
  const [log, setLog] = useState("");
  const tickRef = useRef<number | null>(null);

  const cost = motor * 3 + wheels * 2 + battery * 2 + gyro * 2;
  const budget = 60;
  const overBudget = cost > budget;
  const weight = 4 + motor * 0.4 + wheels * 0.5 + battery * 0.6;
  const topSpeed = (motor * 0.55) / (weight / 8) + wheels * 0.08;
  const stability = gyro * 11 + wheels * 4 - motor * 2;

  useEffect(() => () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
  }, []);

  const startRace = () => {
    if (overBudget || racing) return;
    setRacing(true); setResult(""); setLog("");
    setPos([0, 0, 0, 0]); setCharge(100); setFalls(0);
    let positions = [0, 0, 0, 0];
    let batt = 100;
    let fallCount = 0;
    const cmdAt = (pct: number): Cmd => {
      const idx = Math.min(program.length - 1, Math.floor((pct / 100) * program.length));
      return program[idx] ?? "cruise";
    };
    tickRef.current = window.setInterval(() => {
      const next = [...positions];
      // Player physics
      const p = positions[0] ?? 0;
      const cmd = cmdAt(p);
      let speed = topSpeed * 0.62;
      let drain = 1.1;
      if (cmd === "boost") { speed *= 1.45; drain = 3.2; }
      if (cmd === "jump") { speed *= 0.92; drain = 2.4; }
      if (cmd === "balance" || cmd === "turn") speed *= 0.94;
      for (const ob of OBSTACLES) {
        if (Math.abs(p - ob.at) < 3.5) {
          const ready = cmd === ob.need
            || (ob.need === "balance" && stability >= 55)
            || (ob.need === "boost" && motor >= 8)
            || (ob.need === "jump" && wheels >= 8);
          if (!ready) {
            speed *= 0.38;
            if (ob.need === "balance" && stability < 35 && Math.random() < 0.4) {
              fallCount += 1;
              setLog(L(lang, "الروبوت وقع عند المطبّات! جيروسكوب أقوى أو أمر تثبيت هيساعد.",
                "Your robot fell at the bumps! A stronger gyro or a stabilise command helps."));
            } else {
              setLog(L(lang, `تباطأ الروبوت عند «${ob.ar}» — الأمر المناسب هناك: ${CMDS[ob.need].ar}.`,
                `Slowed at the ${ob.en} — the right command there: ${CMDS[ob.need].en}.`));
            }
          }
        }
      }
      if (batt <= 0) speed *= 0.35;
      batt = Math.max(0, batt - drain);
      next[0] = Math.min(100, p + speed);
      // Rivals
      RIVALS.forEach((r, i) => {
        const rp = positions[i + 1] ?? 0;
        let rs = r.base * (0.9 + Math.random() * 0.25);
        for (const ob of OBSTACLES) {
          if (Math.abs(rp - ob.at) < 3.5 && Math.random() < 0.55) rs *= 0.55;
        }
        next[i + 1] = Math.min(100, rp + rs);
      });
      positions = next;
      setPos(next); setCharge(Math.round(batt)); setFalls(fallCount);
      const finished = next.some((v) => v >= 100);
      if (finished) {
        if (tickRef.current) window.clearInterval(tickRef.current);
        setRacing(false);
        const rank = 1 + next.slice(1).filter((v) => v > (next[0] ?? 0)).length;
        const playerDone = (next[0] ?? 0) >= 100;
        if (playerDone && rank === 1) {
          mark("win");
          if (cost <= 48) mark("budget");
          if (program.length >= 6) mark("program");
        }
        if (playerDone && fallCount === 0) mark("nofall");
        setResult(playerDone
          ? L(lang, `خلّصت السباق في المركز ${fmtNum(lang, rank)} من ٤!`,
              `You finished in position ${rank} of 4!`)
          : L(lang, "منافس وصل الأول — عدّل البناء أو ترتيب الأوامر وجرّب تاني.",
              "A rival finished first — adjust the build or command order and retry."));
      }
    }, 220);
  };

  const challenges = [
    flagChallenge("win", "اكسب سباق الروبوتات", "Win the robot race"),
    flagChallenge("nofall", "اخلص السباق من غير ولا وقعة", "Finish the race with zero falls"),
    flagChallenge("program", "اكسب ببرنامج من ٦ أوامر أو أكثر", "Win with a program of 6+ commands"),
    flagChallenge("budget", "اكسب ببناء اقتصادي (٤٨ نقطة أو أقل)", "Win with an economical build (48 points or less)"),
    learnChallenge, quizChallenge,
  ];

  const lanes = [
    { ar: "روبوتك", en: "Your robot", color: "#2471a3" },
    ...RIVALS,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="سباق روبوتات" titleEn="Robot Race"
      icon={<Bot className="h-5 w-5" />}
      introAr="ابنِ روبوتك في حدود الميزانية: موتور وعجلات وبطارية وجيروسكوب، وبعدين برمج حركاته بسلسلة أوامر وسابق ٣ روبوتات منافسة على مضمار فيه مطبّات ومنحنى ورمل ومنحدر وحاجز. القوة والوزن والتوازن والبطارية هي اللي هتحسم. خلّص التحديات الستة واكسب شارة «مهندس الروبوتات»."
      introEn="Build your robot within budget — motor, wheels, battery and gyro — then program its moves as a command sequence and race three rivals over bumps, a curve, sand, a slope and a barrier. Power, weight, balance and battery decide. Finish all six challenges and earn the “Robot Engineer” badge."
      badgeAr="مهندس الروبوتات" badgeEn="Robot Engineer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="robotrace"
      quizIntroAr="٨ أسئلة عن الموتور والعزم والعجلات والجيروسكوب والبرمجة والبطارية — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on motors, torque, wheels, gyros, programming and batteries — every correct answer earns 2 real account points."
      footnoteAr="أرقام الأداء تبسيط تعليمي لفيزياء حقيقية: العزم والاحتكاك والتوازن واستهلاك الطاقة."
      footnoteEn="Performance figures simplify real physics: torque, friction, balance and energy use.">
      <StationShell icon={<Bot className="h-5 w-5" />}
        title={L(lang, "ابنِ روبوتك", "Build Your Robot")}>
        <svg viewBox="0 0 400 150" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "روبوتك", "Your robot")}>
          <rect x="0" y="0" width="400" height="150" fill="#eef4f1" />
          <line x1="20" y1="128" x2="380" y2="128" stroke="#b9cdc2" strokeWidth="4" />
          <g transform="translate(200 66)">
            <line x1="0" y1="-38" x2="0" y2="-56" stroke="#3c4a42" strokeWidth="4" />
            <circle cx="0" cy="-60" r="6" fill="#e0a83a" />
            <rect x="-34" y="-40" width="68" height="46" rx="14" fill="#2471a3" />
            <circle cx="-14" cy="-22" r="7" fill="#bfe3f2" />
            <circle cx="14" cy="-22" r="7" fill="#bfe3f2" />
            <rect x="-16" y="-6" width="32" height="6" rx="3" fill="#bfe3f2" />
            <rect x="-52" y="-30" width="16" height="40" rx="8" fill="#1d5a85" />
            <rect x="36" y="-30" width="16" height="40" rx="8" fill="#1d5a85" />
            <rect x="-28" y="6" width="56" height="26" rx="8" fill="#3c4a42" />
            <rect x="-22" y="12" width={Math.max(4, battery * 4.4)} height="8" rx="3" fill="#3fce8b" />
            <circle cx="-30" cy={52 - wheels * 1.6} r={8 + wheels * 1.6} fill="#26352f" />
            <circle cx="30" cy={52 - wheels * 1.6} r={8 + wheels * 1.6} fill="#26352f" />
            <circle cx="-30" cy={52 - wheels * 1.6} r="4" fill="#e8f3ee" />
            <circle cx="30" cy={52 - wheels * 1.6} r="4" fill="#e8f3ee" />
          </g>
          <text x="200" y="24" textAnchor="middle" fontSize="13" fontWeight="900" fill="#17352d">
            {L(lang, `التكلفة ${fmtNum(lang, cost)} / الميزانية ${fmtNum(lang, budget)}`,
              `Cost ${cost} / budget ${budget}`)}
          </text>
        </svg>
        <div className="mt-3 grid gap-3">
          <SliderRow label={L(lang, "قوة الموتور", "Motor power")} value={fmtNum(lang, motor)}
            min={1} max={10} step={1} val={motor} set={setMotor}
            ariaLabel={L(lang, "قوة الموتور", "Motor power")} />
          <SliderRow label={L(lang, "حجم العجلات", "Wheel size")} value={fmtNum(lang, wheels)}
            min={1} max={10} step={1} val={wheels} set={setWheels}
            ariaLabel={L(lang, "حجم العجلات", "Wheel size")} />
          <SliderRow label={L(lang, "حجم البطارية", "Battery size")} value={fmtNum(lang, battery)}
            min={1} max={10} step={1} val={battery} set={setBattery}
            ariaLabel={L(lang, "حجم البطارية", "Battery size")} />
          <SliderRow label={L(lang, "الجيروسكوب (التوازن)", "Gyro (balance)")} value={fmtNum(lang, gyro)}
            min={1} max={10} step={1} val={gyro} set={setGyro}
            ariaLabel={L(lang, "الجيروسكوب", "Gyro")} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "السرعة القصوى", "Top speed")} value={fmtNum(lang, Math.round(topSpeed * 10) / 10)} />
          <StatCard label={L(lang, "الثبات", "Stability")} value={fmtNum(lang, Math.round(stability))}
            color={stability < 35 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "التكلفة", "Cost")} value={`${fmtNum(lang, cost)}/${fmtNum(lang, budget)}`}
            color={overBudget ? "var(--bad)" : "var(--good)"} />
        </div>
        {overBudget && (
          <p className="mt-2 rounded-2xl px-3 py-2.5 text-sm font-bold"
            style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
            {L(lang, "عدّيت الميزانية! قلّل حاجة عشان تقدر تسابق.",
              "Over budget! Reduce something to race.")}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Flag className="h-5 w-5" />}
        title={L(lang, "برمج حركات الروبوت", "Program the Moves")}>
        <p className="mt-2 text-sm leading-relaxed text-dim">
          {L(lang, "المضمار: مطبّات ثم منحنى ثم رمل ثم منحدر ثم حاجز. رتّب الأوامر بحيث الأمر المناسب ييجي عند العائق المناسب (لحد ٨ أوامر).",
            "Track: bumps, curve, sand, slope, barrier. Order commands so the right one lands at the right obstacle (up to 8).")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "إضافة أمر", "Add a command")}>
          {(Object.keys(CMDS) as Cmd[]).map((c) => (
            <button key={c} type="button" disabled={program.length >= 8 || racing}
              onClick={() => setProgram((p) => [...p, c])}
              className="min-h-10 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-40">
              {CMDS[c].glyph} {L(lang, CMDS[c].ar, CMDS[c].en)}
            </button>
          ))}
        </div>
        <ol className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={L(lang, "برنامجك", "Your program")}>
          {program.map((c, i) => (
            <li key={i} className="flex items-center gap-1">
              <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                {fmtNum(lang, i + 1)}. {CMDS[c].glyph} {L(lang, CMDS[c].ar, CMDS[c].en)}
              </span>
              {i < program.length - 1 && <span className="text-dim">←</span>}
            </li>
          ))}
          {program.length === 0 && (
            <li className="text-sm font-bold text-dim">
              {L(lang, "البرنامج فاضي — ضيف أوامر.", "Program is empty — add commands.")}
            </li>
          )}
        </ol>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={program.length === 0 || racing}
            onClick={() => setProgram((p) => p.slice(0, -1))}
            className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-bold text-ink disabled:opacity-40">
            <Trash2 className="h-3.5 w-3.5" /> {L(lang, "احذف آخر أمر", "Remove last")}
          </button>
          <button type="button" disabled={racing}
            onClick={() => setProgram(["cruise", "balance", "turn", "boost", "jump"])}
            className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-bold text-ink disabled:opacity-40">
            <RotateCcw className="h-3.5 w-3.5" /> {L(lang, "برنامج جاهز", "Preset program")}
          </button>
        </div>
      </StationShell>

      <StationShell icon={<Trophy className="h-5 w-5" />}
        title={L(lang, "المضمار والسباق", "Track & Race")}>
        <div className="mt-3 grid gap-2.5">
          {lanes.map((lane, i) => (
            <div key={lane.en}>
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-ink">{i === 0 ? "🤖 " : "🦾 "}{L(lang, lane.ar, lane.en)}</span>
                <span className="text-dim">{fmtNum(lang, Math.round(pos[i] ?? 0))}٪</span>
              </div>
              <div className="relative h-6 rounded-full" style={{ background: "var(--surface-2)" }}>
                {OBSTACLES.map((ob) => (
                  <span key={ob.en} title={L(lang, ob.ar, ob.en)}
                    className="absolute top-0 h-full w-1 rounded"
                    style={{ insetInlineStart: `${ob.at}%`, background: "var(--gold)" }} />
                ))}
                <span className="absolute top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs transition-all duration-200"
                  style={{
                    insetInlineStart: `calc(${pos[i] ?? 0}% - ${(pos[i] ?? 0) * 0.24}px)`,
                    background: lane.color, color: "#fff",
                  }}>
                  🤖
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {OBSTACLES.map((ob) => `${L(lang, ob.ar, ob.en)} ${fmtNum(lang, ob.at)}٪`).join(" · ")}
        </p>
        <div className="mt-3">
          <Meter label={L(lang, "شحن البطارية", "Battery charge")} pct={charge}
            color={charge < 25 ? "#d64545" : "var(--good)"} right={`${fmtNum(lang, charge)}٪`} />
        </div>
        {log && racing && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {log}
          </p>
        )}
        {result && (
          <p className="pop-in mt-2.5 rounded-2xl p-3 font-display text-sm font-black text-ink"
            style={{ background: "var(--gold-soft)" }} role="status">
            🏁 {result} {falls > 0 && L(lang, `(وقعات: ${fmtNum(lang, falls)})`, `(falls: ${falls})`)}
          </p>
        )}
        <button type="button" onClick={startRace} disabled={racing || overBudget || program.length === 0}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Play className="h-5 w-5" />
          {racing ? L(lang, "السباق شغال…", "Racing…") : L(lang, "ابدأ السباق", "Start the race")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
