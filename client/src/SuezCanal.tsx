// عبور قناة السويس — Suez Canal transit pilot.
// (Wow queue wave 2, #9 of 14, 2026-12-12.) Pilot a giant container
// ship from Suez to Port Said through the 193 km canal: control speed
// in knots, steer against wind gusts and currents to stay off the
// banks, keep safe spacing in the convoy, obey slow zones near the
// lakes and bridges, and complete the transit in good time. Six learn
// cards, six challenges, 8-question final quiz (kind "suez"),
// badge «ربّان قناة السويس».
import { useEffect, useRef, useState } from "react";
import {
  Anchor, Gauge, RotateCcw, Ship, Wind,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const CANAL_KM = 193;
const LANDMARKS: { km: number; ar: string; en: string; slow?: boolean }[] = [
  { km: 0, ar: "السويس", en: "Suez" },
  { km: 45, ar: "البحيرات المرة", en: "Bitter Lakes", slow: true },
  { km: 85, ar: "الإسماعيلية", en: "Ismailia" },
  { km: 120, ar: "قناة السويس الجديدة", en: "New Suez Canal", slow: true },
  { km: 160, ar: "القنطرة وكوبري السلام", en: "Qantara & Peace Bridge", slow: true },
  { km: 193, ar: "بورسعيد", en: "Port Said" },
];

const LEARN: LearnCard[] = [
  { ar: "أقصر طريق بين بحرين", en: "Shortest route between two seas",
    bAr: "قناة السويس بتربط البحر الأحمر بالبحر المتوسط وبتختصر رحلة السفن بين آسيا وأوروبا حوالي ٧٠٠٠ كم بدل اللف حوالين أفريقيا. افتُتحت سنة ١٨٦٩ وطولها الحالي حوالي ١٩٣ كم.",
    bEn: "The Suez Canal links the Red Sea to the Mediterranean, cutting about 7,000 km off the Asia–Europe voyage instead of rounding Africa. Opened in 1869, it is now about 193 km long." },
  { ar: "من غير أهوسة", en: "No locks needed",
    bAr: "على عكس قناة بنما، قناة السويس مفيهاش أهوسة (أقفال مائية) لأن مستوى البحرين متقارب جدًا، فالسفن بتمشي في مستوى واحد من السويس لبورسعيد.",
    bEn: "Unlike the Panama Canal, Suez has no locks because the two seas are at nearly the same level, so ships sail on one level from Suez to Port Said." },
  { ar: "نظام القوافل", en: "The convoy system",
    bAr: "السفن بتعبر في قوافل منظمة بمواعيد ثابتة: قافلة الشمال وقافلة الجنوب، وبين كل سفينة والتانية مسافة أمان. مرشدو هيئة قناة السويس بيطلعوا على كل سفينة ويقودوها في العبور.",
    bEn: "Ships transit in organised convoys on fixed schedules — northbound and southbound — with safe spacing between vessels. Suez Canal Authority pilots board every ship and guide it through." },
  { ar: "القناة الجديدة ٢٠١٥", en: "The New Suez Canal, 2015",
    bAr: "في ٢٠١٥ افتُتحت قناة موازية جديدة بطول ٣٥ كم مع تعميق وتوسيع أجزاء تانية، فبقت السفن تقدر تعدي في الاتجاهين في أجزاء كبيرة وقلّ زمن العبور والانتظار.",
    bEn: "In 2015 a new parallel channel of 35 km opened, with deepening and widening elsewhere, letting ships pass in both directions over long stretches and cutting transit and waiting time." },
  { ar: "ليه السرعة محدودة؟", en: "Why speed is limited",
    bAr: "السفينة العملاقة وهي ماشية بسرعة بتعمل موجات وشفط على الضفاف (تأثير الضفة) ممكن يزقها للشط ويآكل جوانب القناة. عشان كده السرعة المعتادة حوالي ٨–٩ عقدة بس رغم إن السفينة تقدر أسرع بكتير في البحر المفتوح.",
    bEn: "A giant ship at speed creates waves and bank suction that can pull it ashore and erode the canal sides. So normal speed is only about 8–9 knots, though the ship could go far faster in open sea." },
  { ar: "درس إيفر جيفن ٢٠٢١", en: "The Ever Given lesson, 2021",
    bAr: "في مارس ٢٠٢١ سفينة الحاويات العملاقة «إيفر جيفن» جنحت بالعرض في القناة وسدّتها ٦ أيام، وعلّمت العالم قد إيه القناة شريان للتجارة العالمية — واتحررت بالقاطرات والحفر مع مدّ البحر.",
    bEn: "In March 2021 the giant container ship Ever Given grounded sideways and blocked the canal for six days, teaching the world how vital the canal is to global trade — freed by tugboats, dredging and the tide." },
];
const QUIZ: QuizQ[] = [
  { qAr: "قناة السويس بتربط بين…", qEn: "The Suez Canal connects…",
    optsAr: ["النيل والبحر الأحمر", "البحر الأحمر والبحر المتوسط", "البحرين الأحمر والعربي", "المحيطين الأطلسي والهادي"], optsEn: ["Nile and Red Sea", "Red Sea and Mediterranean", "Red and Arabian Seas", "Atlantic and Pacific"],
    answer: 1, whyAr: "وبتختصر حوالي ٧٠٠٠ كم من رحلة آسيا لأوروبا.", whyEn: "Cutting about 7,000 km off Asia–Europe voyages." },
  { qAr: "قناة السويس افتُتحت سنة…", qEn: "The canal opened in…",
    optsAr: ["١٨٦٩", "١٩٥٦", "٢٠١٥", "١٧٩٨"], optsEn: ["1869", "1956", "2015", "1798"],
    answer: 0, whyAr: "وفي ٢٠١٥ افتُتحت القناة الموازية الجديدة.", whyEn: "And the new parallel channel opened in 2015." },
  { qAr: "ليه مفيش أهوسة في قناة السويس؟", qEn: "Why are there no locks in Suez?",
    optsAr: ["نسيوها", "مستوى البحرين متقارب فالماء في مستوى واحد", "الأهوسة غالية", "السفن صغيرة"], optsEn: ["Forgotten", "The two seas are at nearly the same level", "Locks are costly", "Ships are small"],
    answer: 1, whyAr: "على عكس قناة بنما اللي بترفع السفن فوق جبال.", whyEn: "Unlike Panama, which lifts ships over mountains." },
  { qAr: "السفن بتعبر القناة إزاي؟", qEn: "Ships transit the canal…",
    optsAr: ["كل واحدة لوحدها أي وقت", "في قوافل منظمة وبمرشدين من الهيئة", "بالليل بس", "ورا بعض من غير مسافات"], optsEn: ["Alone, any time", "In organised convoys with Authority pilots", "Only at night", "Bumper to bumper"],
    answer: 1, whyAr: "قافلة شمال وقافلة جنوب بمواعيد ثابتة.", whyEn: "Northbound and southbound convoys on schedule." },
  { qAr: "السرعة المعتادة في القناة حوالي…", qEn: "Normal canal speed is about…",
    optsAr: ["٣٠ عقدة", "٨–٩ عقدة", "٥٠ عقدة", "عقدة واحدة"], optsEn: ["30 knots", "8–9 knots", "50 knots", "1 knot"],
    answer: 1, whyAr: "السرعة العالية بتعمل شفط ضفاف وموجات خطيرة.", whyEn: "High speed causes bank suction and dangerous waves." },
  { qAr: "«تأثير الضفة» معناه…", qEn: "Bank effect means…",
    optsAr: ["البنك بياخد رسوم", "شفط الماء بيزق السفينة ناحية الشط", "الضفة بتتحرك", "موج عالي من البحر"], optsEn: ["The bank charges fees", "Water suction pulls the ship toward the bank", "The bank moves", "High sea waves"],
    answer: 1, whyAr: "وعشان كده السرعة والمسافة من الضفة محسوبة.", whyEn: "Hence speed and distance from banks are calculated." },
  { qAr: "سفينة «إيفر جيفن» سدّت القناة سنة…", qEn: "Ever Given blocked the canal in…",
    optsAr: ["٢٠١٥", "٢٠٢١ لمدة ٦ أيام", "١٩٦٧", "٢٠٢٤"], optsEn: ["2015", "2021 for six days", "1967", "2024"],
    answer: 1, whyAr: "واتحررت بالقاطرات والحفر والمد.", whyEn: "Freed by tugs, dredging and tide." },
  { qAr: "طول قناة السويس الحالي حوالي…", qEn: "The canal's current length is about…",
    optsAr: ["٥٠ كم", "١٩٣ كم", "٥٠٠ كم", "٢٠ كم"], optsEn: ["50 km", "193 km", "500 km", "20 km"],
    answer: 1, whyAr: "من السويس جنوبًا لبورسعيد شمالًا.", whyEn: "From Suez in the south to Port Said in the north." },
];

interface Transit {
  km: number; offset: number; hours: number; groundings: number;
  warnings: number; log: string; done: boolean;
}
const fresh = (): Transit => ({
  km: 0, offset: 0, hours: 0, groundings: 0, warnings: 0, log: "", done: false,
});

export function SuezCanalScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-suez-v1");
  const [t, setT] = useState<Transit>(fresh);
  const [knots, setKnots] = useState(8);
  const [wind, setWind] = useState(0); // -3..3 gust strength
  const [running, setRunning] = useState(false);
  const stateRef = useRef({ t, knots, wind, running });
  stateRef.current = { t, knots, wind, running };

  const inSlowZone = LANDMARKS.some((l) => l.slow && Math.abs(l.km - t.km) < 14);
  const speedLimit = inSlowZone ? 7 : 10;
  const nextMark = LANDMARKS.find((l) => l.km > t.km + 1);

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (!s.running || s.t.done) return;
      // Wind gusts evolve.
      if (Math.random() < 0.3) {
        setWind(Math.max(-3, Math.min(3, s.wind + (Math.random() < 0.5 ? -1 : 1))));
      }
      setT((prev) => {
        if (prev.done) return prev;
        const kmh = s.knots * 1.852;
        const dtHours = 0.28; // each tick ~17 min of transit
        let km = prev.km + kmh * dtHours;
        // Drift: wind + bank suction at high speed.
        const suction = s.knots > 9 ? Math.sign(prev.offset || 1) * (s.knots - 9) * 0.55 : 0;
        let offset = prev.offset + s.wind * 0.85 + suction + (Math.random() - 0.5) * 0.7;
        let { groundings, warnings } = prev;
        let log = prev.log;
        if (Math.abs(offset) >= 10) {
          groundings += 1;
          offset = Math.sign(offset) * 4;
          km = Math.max(0, km - 2);
          log = L(lang, "جنحت على الضفة! القاطرات شدّتك ورجعتك للمجرى — خسرت وقت. راقب الرياح وخفف السرعة.",
            "You grounded on the bank! Tugs pulled you back — time lost. Watch the wind and slow down.");
        } else if (Math.abs(offset) >= 7.5) {
          warnings += 1;
          log = L(lang, "تحذير: قربت قوي من الضفة وتأثير الشفط بيشدّك!", "Warning: too close to the bank, suction is pulling you!");
        }
        const slowHere = LANDMARKS.some((l) => l.slow && Math.abs(l.km - km) < 14);
        if (slowHere && s.knots > 7.5) {
          warnings += 1;
          log = L(lang, "منطقة سرعة منخفضة! المرشد بيطلب تخفيف السرعة لـ٧ عقدة أو أقل.",
            "Slow zone! The pilot orders speed down to 7 knots or less.");
        }
        const done = km >= CANAL_KM;
        if (done) {
          km = CANAL_KM;
          log = L(lang, `وصلت بورسعيد! العبور خلص في ${fmt1(lang, prev.hours + dtHours)} ساعة.`,
            `Arrived at Port Said! Transit completed in ${(prev.hours + dtHours).toFixed(1)} hours.`);
        }
        return {
          km, offset, hours: prev.hours + dtHours + (groundings > prev.groundings ? 1.6 : 0),
          groundings, warnings, log, done,
        };
      });
    }, 550);
    return () => window.clearInterval(id);
  }, [lang]);

  useEffect(() => {
    if (!t.done) return;
    setRunning(false);
    mark("complete");
    if (t.groundings === 0) mark("noground");
    if (t.hours <= 13.5) mark("fast");
    if (t.warnings <= 3) mark("discipline");
  }, [t.done, t.groundings, t.hours, t.warnings, mark]);

  const steer = (dir: number) => {
    if (t.done) return;
    setT((prev) => ({ ...prev, offset: Math.max(-11, Math.min(11, prev.offset + dir * 2.4)) }));
  };
  const restart = () => {
    setT(fresh()); setKnots(8); setWind(0); setRunning(false);
  };

  const challenges = [
    flagChallenge("complete", "اعبر القناة كلها من السويس لبورسعيد", "Transit the whole canal from Suez to Port Said"),
    flagChallenge("noground", "اعبر من غير ولا جنوح على الضفاف", "Transit with zero groundings"),
    flagChallenge("fast", "اخلص العبور في ١٣٫٥ ساعة أو أقل", "Complete the transit in 13.5 hours or less"),
    flagChallenge("discipline", "اخلص بتحذيرات ٣ أو أقل (سرعة وضفاف)", "Finish with 3 warnings or fewer (speed & banks)"),
    learnChallenge, quizChallenge,
  ];

  const shipX = 200 + t.offset * 11;
  const progress = (t.km / CANAL_KM) * 100;

  return (
    <WowScreenShell {...props}
      titleAr="عبور قناة السويس" titleEn="Suez Canal Transit"
      icon={<Ship className="h-5 w-5" />}
      introAr="إنت ربّان سفينة حاويات عملاقة بتعبر قناة السويس من السويس لبورسعيد (١٩٣ كم): اتحكم في السرعة بالعقدة، وجّه الدفة ضد هبّات الرياح والتيارات عشان ما تجنحش على الضفاف، واحترم مناطق السرعة المنخفضة عند البحيرات والكباري، واخلص العبور في وقت كويس. خلّص التحديات الستة واكسب شارة «ربّان قناة السويس»."
      introEn="You captain a giant container ship transiting the Suez Canal from Suez to Port Said (193 km): control speed in knots, steer against wind gusts and currents to stay off the banks, obey slow zones near the lakes and bridges, and finish in good time. Finish all six challenges and earn the “Suez Canal Captain” badge."
      badgeAr="ربّان قناة السويس" badgeEn="Suez Canal Captain"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="suez"
      quizIntroAr="٨ أسئلة عن تاريخ القناة والقوافل وتأثير الضفة وإيفر جيفن — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on canal history, convoys, bank effect and Ever Given — every correct answer earns 2 real account points."
      footnoteAr="المعالم والمسافات والسرعات حقيقية تقريبًا؛ الرياح والانحراف نموذج تعليمي مبسط لقيادة السفن العملاقة في ممر ضيق."
      footnoteEn="Landmarks, distances and speeds are approximately real; wind and drift simplify steering a giant ship in a narrow channel.">
      <StationShell icon={<Ship className="h-5 w-5" />}
        title={L(lang, "قناة السويس — من السويس لبورسعيد", "Suez Canal — Suez to Port Said")}>
        <svg viewBox="0 0 400 230" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "سفينة في قناة السويس", "Ship in the Suez Canal")}>
          <rect x="0" y="0" width="400" height="230" fill="#e8d9ae" />
          <polygon points="118,0 282,0 312,230 88,230" fill="#2e7fa8" />
          <polygon points="150,0 250,0 272,230 128,230" fill="#3593bd" />
          <line x1="200" y1="0" x2="200" y2="230" stroke="#bfe3f2" strokeWidth="2" strokeDasharray="9 8" />
          {/* convoy ship ahead */}
          <g transform="translate(206 34)" opacity="0.75">
            <polygon points="0,-22 13,10 8,22 -8,22 -13,10" fill="#5d7169" />
            <rect x="-9" y="-8" width="18" height="20" fill="#8a4a12" />
          </g>
          <text x="206" y="72" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#dff3fa">
            {L(lang, "سفينة القافلة اللي قدامك", "Convoy ship ahead")}
          </text>
          {/* your ship */}
          <g transform={`translate(${shipX} 158)`}>
            <polygon points="0,-46 20,22 13,42 -13,42 -20,22" fill="#26352f" />
            <rect x="-16" y="-30" width="32" height="16" fill="#c93a3a" />
            <rect x="-16" y="-13" width="32" height="16" fill="#2471a3" />
            <rect x="-16" y="4" width="32" height="16" fill="#e0a83a" />
            <rect x="-11" y="24" width="22" height="13" rx="2" fill="#f4f1ea" />
            <path d="M-20 30 Q-38 52 -30 72" stroke="#dff3fa" strokeWidth="3" fill="none" opacity="0.8" />
            <path d="M20 30 Q38 52 30 72" stroke="#dff3fa" strokeWidth="3" fill="none" opacity="0.8" />
          </g>
          {Math.abs(t.offset) >= 7.5 && !t.done && (
            <text x="200" y="24" textAnchor="middle" fontSize="14" fontWeight="900" fill="#c93a3a">
              {L(lang, "⚠ قريب من الضفة!", "⚠ Close to the bank!")}
            </text>
          )}
          <text x="52" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#7a5c22">
            {L(lang, "ضفة غربية", "West bank")}
          </text>
          <text x="350" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#7a5c22">
            {L(lang, "ضفة شرقية", "East bank")}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "المسافة كم", "Distance km")} value={`${fmtNum(lang, Math.round(t.km))}/${fmtNum(lang, CANAL_KM)}`} />
          <StatCard label={L(lang, "زمن العبور", "Transit time")} value={`${fmt1(lang, t.hours)} ${L(lang, "ساعة", "h")}`} />
          <StatCard label={L(lang, "الرياح", "Wind")}
            value={wind === 0 ? L(lang, "هادية", "Calm") : `${wind > 0 ? "→" : "←"} ${fmtNum(lang, Math.abs(wind))}`} />
          <StatCard label={L(lang, "جنوح", "Groundings")} value={fmtNum(lang, t.groundings)}
            color={t.groundings > 0 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "تقدم العبور", "Transit progress")} pct={progress}
            color="#2471a3" right={`${fmtNum(lang, Math.round(progress))}٪`} />
          <Meter label={L(lang, "البعد عن منتصف المجرى", "Off-centre drift")}
            pct={Math.abs(t.offset) * 10}
            color={Math.abs(t.offset) >= 7.5 ? "#d64545" : "var(--good)"}
            right={Math.abs(t.offset) < 3 ? L(lang, "في المنتصف ✓", "Centred ✓") : L(lang, "منحرف", "Drifting")} />
        </div>
        <p className="mt-2 text-sm font-bold text-dim">
          {nextMark
            ? L(lang, `المعلم الجاي: ${nextMark.ar} بعد ${fmtNum(lang, Math.round(nextMark.km - t.km))} كم${nextMark.slow ? " (منطقة سرعة منخفضة)" : ""} · حد السرعة هنا ${fmtNum(lang, speedLimit)} عقدة`,
                `Next landmark: ${nextMark.en} in ${Math.round(nextMark.km - t.km)} km${nextMark.slow ? " (slow zone)" : ""} · speed limit here ${speedLimit} knots`)
            : L(lang, "بورسعيد قدامك!", "Port Said ahead!")}
        </p>
        {t.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {t.log}
          </p>
        )}

        <div className="mt-4">
          <SliderRow label={L(lang, "السرعة (عقدة)", "Speed (knots)")}
            value={`${fmtNum(lang, knots)} ${L(lang, "عقدة", "kn")}`}
            min={4} max={13} step={1} val={knots} set={setKnots}
            ariaLabel={L(lang, "السرعة بالعقدة", "Speed in knots")} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => steer(-1)} disabled={t.done}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink disabled:opacity-40">
            <Wind className="h-5 w-5 text-accent" /> {L(lang, "دفة شمال ←", "Rudder port ←")}
          </button>
          <button type="button" onClick={() => steer(1)} disabled={t.done}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink disabled:opacity-40">
            {L(lang, "دفة يمين →", "Rudder starboard →")} <Wind className="h-5 w-5 text-accent" />
          </button>
        </div>
        <button type="button" disabled={t.done}
          onClick={() => setRunning((r) => !r)}
          className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Anchor className="h-5 w-5" />
          {running ? L(lang, "وقف مؤقتًا (رسو)", "Pause (anchor)")
            : t.km === 0 ? L(lang, "ابدأ العبور من السويس", "Start transit from Suez")
              : L(lang, "كمّل العبور", "Resume transit")}
        </button>
        <button type="button" onClick={restart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "عبور جديد", "New transit")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Gauge className="h-3.5 w-3.5 text-accent" />
          {L(lang, "السرعة العالية بتوفّر وقت لكن تأثير الضفة بيشدّك للشط، والرياح بتزقك طول الطريق — وازن بينهم.",
            "High speed saves time but bank suction pulls you ashore, and wind pushes you all the way — balance them.")}
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
