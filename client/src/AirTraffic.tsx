// برج مراقبة جوية — Air traffic control tower.
// (Wow queue wave 2, #3 of 14, 2026-12-12.) You are the controller:
// arrivals stream toward the airport and departures wait for release.
// Select a plane and give it altitude, heading and speed instructions,
// keep every pair safely separated, bring arrivals down to landing
// altitude in time and release departures into clear sky. Six learn
// cards, six challenges, 8-question final quiz (kind "atc"),
// badge «مراقب جوي محترف».
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, Plane, PlaneLanding, PlaneTakeoff,
  RotateCcw, TriangleAlert,
} from "lucide-react";
import {
  L, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Jet {
  id: number; call: string; x: number; y: number;
  heading: number; // degrees, 0 = east, math convention flipped for screen
  alt: number; speed: number; kind: "arr" | "dep";
}
const CALLS = ["MSR101", "MSR204", "UAE925", "QTR1301", "SVA312", "DLH582", "BAW155", "AFR508", "KLM553", "THY690"];
const CX = 200, CY = 150;
let nextId = 1;

function spawnArrival(): Jet {
  const ang = Math.random() * Math.PI * 2;
  const x = CX + Math.cos(ang) * 195;
  const y = CY + Math.sin(ang) * 145;
  const heading = Math.atan2(CY - y, CX - x) * 180 / Math.PI;
  return {
    id: nextId++, call: CALLS[Math.floor(Math.random() * CALLS.length)] ?? "MSR101",
    x, y, heading, alt: 4000 + Math.floor(Math.random() * 5) * 1000,
    speed: 3.2, kind: "arr",
  };
}
function spawnDeparture(): Jet {
  const heading = [0, 45, 90, 135, 180, 225, 270, 315][Math.floor(Math.random() * 8)] ?? 0;
  return {
    id: nextId++, call: CALLS[Math.floor(Math.random() * CALLS.length)] ?? "MSR204",
    x: CX, y: CY, heading, alt: 1000, speed: 3.6, kind: "dep",
  };
}

const LEARN: LearnCard[] = [
  { ar: "شغل المراقب الجوي", en: "What controllers do",
    bAr: "المراقب الجوي بينظم حركة الطيارات في الجو وعلى الأرض: بيدي تصاريح إقلاع وهبوط، وبيوجه الطيارات لمسارات وارتفاعات آمنة، وبيمنع أي اقتراب خطير بين طيارتين.",
    bEn: "Air traffic controllers organise aircraft in the air and on the ground: clearances for takeoff and landing, safe routes and altitudes, and preventing any dangerous proximity between two planes." },
  { ar: "مسافة الفصل الآمنة", en: "Safe separation",
    bAr: "في الجو لازم يبقى بين الطيارات فصل أفقي (حوالي ٥ أميال بحرية في الرادار) أو رأسي (١٠٠٠ قدم بين المستويات). لو الفصل قلّ عن كده، المراقب لازم يتدخل فورًا بتغيير ارتفاع أو اتجاه.",
    bEn: "Aircraft need horizontal separation (about 5 nautical miles on radar) or vertical separation (1,000 feet between levels). If it shrinks, the controller must act at once with a new altitude or heading." },
  { ar: "مستويات الطيران", en: "Flight levels",
    bAr: "الارتفاعات في الطيران بتتقاس بالقدم، وفوق ارتفاع معين بتتسمى «مستويات طيران»: FL350 يعني ٣٥ ألف قدم. الطيارات المتجهة شرقًا بتطير على مستويات فردية والغرب على زوجية عشان ما تتقابلش وجهًا لوجه.",
    bEn: "Aviation altitudes are in feet; above a transition altitude they become flight levels: FL350 means 35,000 feet. Eastbound planes fly odd levels, westbound even ones, so they never meet head-on." },
  { ar: "الرادار وشاشة المراقب", en: "Radar and the controller's screen",
    bAr: "الرادار بيبعت موجات وبيستقبل صداها من الطيارات، والطيارة نفسها بتبعت هويتها وارتفاعها بجهاز اسمه الترانسبوندر. على الشاشة كل طيارة نقطة ومعاها اسمها وارتفاعها وسرعتها.",
    bEn: "Radar sends pulses and receives echoes; each aircraft also broadcasts its identity and altitude via a transponder. On screen every plane is a blip with its callsign, altitude and speed." },
  { ar: "TCAS: الحارس الأخير", en: "TCAS: the last guardian",
    bAr: "لو طيارتين قربوا زيادة رغم كل حاجة، نظام TCAS في قمرة القيادة بيحذر الطيارين ويدي كل واحد أمر معاكس: واحدة تطلع والتانية تنزل، عشان يبعدوا عن بعض في ثواني.",
    bEn: "If two planes still get too close, the TCAS system in the cockpit warns both pilots with opposite commands — one climbs, the other descends — separating them within seconds." },
  { ar: "لغة الطيران العالمية", en: "Aviation's world language",
    bAr: "كل الطيارين والمراقبين في العالم بيتكلموا إنجليزي بمصطلحات موحدة وأبجدية خاصة (ألفا، برافو، تشارلي…) وأرقام بتتنطق بوضوح، عشان مفيش سوء فهم في لحظة خطيرة.",
    bEn: "Pilots and controllers worldwide speak English with standard phrases and a special alphabet (Alpha, Bravo, Charlie…) and clearly pronounced numbers, so nothing is misunderstood at a critical moment." },
];
const QUIZ: QuizQ[] = [
  { qAr: "شغل المراقب الجوي الأساسي إيه؟", qEn: "A controller's main job is…",
    optsAr: ["بيع التذاكر", "تنظيم الحركة ومنع الاقتراب الخطر بين الطيارات", "قيادة الطيارة", "تحميل الشنط"], optsEn: ["Selling tickets", "Organising traffic and preventing dangerous proximity", "Flying the plane", "Loading bags"],
    answer: 1, whyAr: "تصاريح ومسارات وارتفاعات آمنة لكل طيارة.", whyEn: "Clearances, routes and safe altitudes for every plane." },
  { qAr: "الفصل الرأسي القياسي بين الطيارات؟", qEn: "Standard vertical separation is…",
    optsAr: ["١٠ أقدام", "١٠٠٠ قدم", "١٠٠ ألف قدم", "مفيش فصل"], optsEn: ["10 feet", "1,000 feet", "100,000 feet", "None"],
    answer: 1, whyAr: "كل مستوى طيران بعيد عن اللي فوقه ١٠٠٠ قدم.", whyEn: "Each flight level is 1,000 feet from the next." },
  { qAr: "FL350 معناها ارتفاع…", qEn: "FL350 means an altitude of…",
    optsAr: ["٣٥٠ قدم", "٣٥ ألف قدم", "٣٥٠٠ قدم", "٣٥ كم"], optsEn: ["350 feet", "35,000 feet", "3,500 feet", "35 km"],
    answer: 1, whyAr: "مستوى الطيران = الارتفاع بالقدم مقسوم على ١٠٠.", whyEn: "Flight level = altitude in feet divided by 100." },
  { qAr: "الترانسبوندر بيعمل إيه؟", qEn: "A transponder…",
    optsAr: ["بيشغل المحرك", "بيبعت هوية الطيارة وارتفاعها للرادار", "بيفتح الباب", "بيقيس الوقود"], optsEn: ["Starts the engine", "Broadcasts identity and altitude to radar", "Opens the door", "Measures fuel"],
    answer: 1, whyAr: "عشان كده المراقب شايف اسم كل طيارة وارتفاعها.", whyEn: "That is how controllers see each callsign and altitude." },
  { qAr: "نظام TCAS بيتدخل إمتى؟", qEn: "TCAS intervenes when…",
    optsAr: ["عند الإقلاع بس", "لما طيارتين يقربوا من بعض زيادة", "في المطر", "عند الهبوط بس"], optsEn: ["Only at takeoff", "Two planes get dangerously close", "In rain", "Only at landing"],
    answer: 1, whyAr: "بيدي أمر صعود لواحدة ونزول للتانية.", whyEn: "It commands one to climb and the other to descend." },
  { qAr: "ليه الطيارات شرقًا وغربًا على مستويات مختلفة؟", qEn: "Why do eastbound/westbound planes use different levels?",
    optsAr: ["للتوفير", "عشان ما تتقابلش وجهًا لوجه على نفس الارتفاع", "عشان الشمس", "قاعدة قديمة بس"], optsEn: ["To save fuel", "So they never meet head-on at the same altitude", "Because of the sun", "Just an old rule"],
    answer: 1, whyAr: "شرق فردي وغرب زوجي.", whyEn: "Odd levels east, even levels west." },
  { qAr: "لغة التواصل العالمية في الطيران؟", qEn: "Aviation's global language is…",
    optsAr: ["لغة كل بلد", "الإنجليزية بمصطلحات موحدة", "الإشارات بس", "الفرنسية"], optsEn: ["Each country's language", "English with standard phrases", "Signals only", "French"],
    answer: 1, whyAr: "مع أبجدية ألفا برافو تشارلي.", whyEn: "With the Alpha Bravo Charlie alphabet." },
  { qAr: "طيارتين قربوا على نفس الارتفاع، الحل؟", qEn: "Two planes converge at the same altitude — solution?",
    optsAr: ["نستنى", "نغير ارتفاع أو اتجاه واحدة فورًا", "نطفي الرادار", "نسرّع الاتنين"], optsEn: ["Wait", "Change one's altitude or heading at once", "Turn off radar", "Speed both up"],
    answer: 1, whyAr: "الفصل الآمن مسؤولية المراقب لحظة بلحظة.", whyEn: "Safe separation is the controller's moment-by-moment duty." },
];

export function AirTrafficScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-atc-v1");
  const [jets, setJets] = useState<Jet[]>(() => [spawnArrival(), spawnArrival(), spawnArrival()]);
  const [selected, setSelected] = useState<number | null>(null);
  const [landed, setLanded] = useState(0);
  const [departed, setDeparted] = useState(0);
  const [incidents, setIncidents] = useState(0);
  const [goArounds, setGoArounds] = useState(0);
  const [log, setLog] = useState("");
  const conflictRef = useRef<Set<string>>(new Set());
  const resolvedRef = useRef(false);

  const conflicts: [Jet, Jet][] = [];
  for (let i = 0; i < jets.length; i++) {
    for (let j = i + 1; j < jets.length; j++) {
      const a = jets[i]!, b = jets[j]!;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 46 && Math.abs(a.alt - b.alt) < 1000) conflicts.push([a, b]);
    }
  }
  const conflictIds = new Set(conflicts.flatMap(([a, b]) => [a.id, b.id]));

  useEffect(() => {
    const id = window.setInterval(() => {
      setJets((prev) => {
        const next: Jet[] = [];
        for (const jet of prev) {
          const rad = jet.heading * Math.PI / 180;
          const x = jet.x + Math.cos(rad) * jet.speed;
          const y = jet.y + Math.sin(rad) * jet.speed;
          const distCenter = Math.hypot(x - CX, y - CY);
          if (jet.kind === "arr" && distCenter < 16) {
            if (jet.alt <= 2500) {
              setLanded((n) => n + 1);
              setLog(L(lang, `${jet.call} هبطت بسلام. أحسنت يا مراقب!`,
                `${jet.call} landed safely. Well done, controller!`));
            } else {
              setGoArounds((n) => n + 1);
              setLog(L(lang, `${jet.call} وصلت عالية (${fmtNum(lang, jet.alt)} قدم) فعملت إعادة اقتراب — نزّلها بدري المرة الجاية.`,
                `${jet.call} arrived too high (${jet.alt} ft) and went around — descend it earlier next time.`));
              next.push(spawnArrival());
            }
            continue;
          }
          if (jet.kind === "dep" && (x < -20 || x > 420 || y < -20 || y > 320)) {
            setDeparted((n) => n + 1);
            setLog(L(lang, `${jet.call} غادرت المجال الجوي بأمان.`, `${jet.call} left the airspace safely.`));
            continue;
          }
          if (jet.kind === "arr" && (x < -30 || x > 430 || y < -30 || y > 330)) {
            // Flew past the airport: turn it back as a fresh arrival.
            next.push(spawnArrival());
            continue;
          }
          next.push({ ...jet, x, y });
        }
        // Keep traffic flowing.
        const arrivals = next.filter((j) => j.kind === "arr").length;
        if (arrivals < 3 && Math.random() < 0.5) next.push(spawnArrival());
        return next;
      });
    }, 450);
    return () => window.clearInterval(id);
  }, [lang]);

  // Conflict tracking: warning, resolution, incident.
  useEffect(() => {
    const keys = new Set(conflicts.map(([a, b]) => `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`));
    for (const k of conflictRef.current) {
      if (!keys.has(k) && !resolvedRef.current) {
        resolvedRef.current = true;
        mark("resolve");
        setLog(L(lang, "فضيت الاقتراب الخطر ورجعت المسافة الآمنة. برافو!",
          "You resolved the conflict and restored safe separation. Bravo!"));
      }
    }
    conflictRef.current = keys;
    for (const [a, b] of conflicts) {
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 20) {
        setIncidents((n) => n + 1);
        setLog(L(lang, `اقتراب خطير جدًا بين ${a.call} و${b.call}! نظام TCAS تدخل وفرّقهم.`,
          `Dangerous proximity between ${a.call} and ${b.call}! TCAS intervened and separated them.`));
        setJets((prev) => prev.map((j) =>
          j.id === a.id ? { ...j, alt: j.alt + 2000 }
            : j.id === b.id ? { ...j, alt: Math.max(1000, j.alt - 2000) } : j));
      }
    }
    if (jets.length >= 6) mark("busy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jets]);

  useEffect(() => {
    if (landed >= 5) mark("land5");
    if (landed + departed >= 8 && incidents === 0) mark("clean");
  }, [landed, departed, incidents, mark]);

  const sel = jets.find((j) => j.id === selected) ?? null;
  const instruct = (patch: Partial<Jet>, msgAr: string, msgEn: string) => {
    if (!sel) return;
    setJets((prev) => prev.map((j) => (j.id === sel.id ? { ...j, ...patch } : j)));
    setLog(L(lang, `${sel.call}: ${msgAr}`, `${sel.call}: ${msgEn}`));
  };

  const restart = () => {
    setJets([spawnArrival(), spawnArrival(), spawnArrival()]);
    setSelected(null); setLanded(0); setDeparted(0);
    setIncidents(0); setGoArounds(0); setLog("");
    resolvedRef.current = false; conflictRef.current = new Set();
  };

  const challenges = [
    flagChallenge("land5", "هبّط ٥ طيارات بسلام", "Land 5 planes safely"),
    flagChallenge("clean", "حرّك ٨ طيارات (هبوط وإقلاع) من غير أي حادث اقتراب", "Move 8 planes (landings + departures) with zero proximity incidents"),
    flagChallenge("resolve", "فضّ اقترابًا خطرًا بتغيير ارتفاع أو اتجاه", "Resolve a conflict by changing altitude or heading"),
    flagChallenge("busy", "دير ٦ طيارات في الجو في نفس الوقت", "Handle 6 planes airborne at once"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="برج مراقبة جوية" titleEn="Air Traffic Control Tower"
      icon={<Plane className="h-5 w-5" />}
      introAr="إنت المراقب الجوي: طيارات جاية للهبوط وطيارات مستنية تصريح إقلاع. اختار أي طيارة وادّيها تعليمات ارتفاع واتجاه وسرعة، حافظ على مسافة أمان بين كل طيارتين، نزّل الواصلة لارتفاع الهبوط في وقتها، وطلّع المغادرة في سما فاضية. خلّص التحديات الستة واكسب شارة «مراقب جوي محترف»."
      introEn="You are the controller: arrivals stream in to land and departures await release. Select any plane and instruct its altitude, heading and speed, keep safe separation between every pair, descend arrivals to landing altitude in time, and release departures into clear sky. Finish all six challenges and earn the “Professional Controller” badge."
      badgeAr="مراقب جوي محترف" badgeEn="Professional Controller"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="atc"
      quizIntroAr="٨ أسئلة عن الفصل الآمن ومستويات الطيران والرادار وTCAS — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on separation, flight levels, radar and TCAS — every correct answer earns 2 real account points."
      footnoteAr="أسماء الرحلات توضيحية والمسافات والسرعات مبسطة للتعليم؛ قواعد الفصل ومستويات الطيران وTCAS حقيقية."
      footnoteEn="Callsigns are illustrative and distances/speeds are teaching simplifications; separation rules, flight levels and TCAS are real.">
      <StationShell icon={<Plane className="h-5 w-5" />}
        title={L(lang, "شاشة الرادار", "Radar Screen")}>
        <svg viewBox="0 0 400 300" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "رادار المراقبة الجوية", "Air traffic radar")}>
          <rect x="0" y="0" width="400" height="300" fill="#0a1f16" />
          {[45, 90, 135].map((r) => (
            <circle key={r} cx={CX} cy={CY} r={r} fill="none" stroke="#1d4a33" strokeWidth="1.5" />
          ))}
          <line x1={CX} y1="0" x2={CX} y2="300" stroke="#1d4a33" strokeWidth="1" />
          <line x1="0" y1={CY} x2="400" y2={CY} stroke="#1d4a33" strokeWidth="1" />
          {/* runway */}
          <g transform={`translate(${CX} ${CY}) rotate(-18)`}>
            <rect x="-46" y="-6" width="92" height="12" rx="3" fill="#33473c" />
            {[-36, -18, 0, 18, 36].map((x) => (
              <rect key={x} x={x - 5} y="-1.5" width="10" height="3" fill="#e8f3ee" />
            ))}
          </g>
          <text x={CX} y={CY + 30} textAnchor="middle" fontSize="11" fontWeight="900" fill="#9fd8bb">
            {L(lang, "المطار", "AIRPORT")}
          </text>
          {conflicts.map(([a, b], i) => (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke="#ff5a4e" strokeWidth="2" strokeDasharray="5 4" />
          ))}
          {jets.map((jet) => {
            const danger = conflictIds.has(jet.id);
            const isSel = jet.id === selected;
            return (
              <g key={jet.id} transform={`translate(${jet.x} ${jet.y})`}>
                {isSel && <circle r="17" fill="none" stroke="#ffc53d" strokeWidth="2" />}
                {danger && <circle r="14" fill="none" stroke="#ff5a4e" strokeWidth="2" />}
                <g transform={`rotate(${jet.heading + 90})`}>
                  <path d="M0 -10 L4 6 L0 3 L-4 6 Z"
                    fill={jet.kind === "arr" ? "#7ec8e3" : "#ffc53d"} />
                </g>
                <text x="12" y="-4" fontSize="10" fontWeight="900"
                  fill={danger ? "#ff8a7a" : "#cfe6da"}>{jet.call}</text>
                <text x="12" y="8" fontSize="9" fontWeight="700" fill="#9fd8bb">
                  {Math.round(jet.alt / 100)}00ft
                </text>
              </g>
            );
          })}
        </svg>
        {/* tap targets over planes */}
        <div className="relative -mt-[75%] hidden" aria-hidden="true" />
        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "اختيار طيارة", "Select a plane")}>
          {jets.map((jet) => (
            <button key={jet.id} type="button" aria-pressed={selected === jet.id}
              onClick={() => setSelected(jet.id)}
              className="min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={selected === jet.id
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                : conflictIds.has(jet.id)
                  ? { background: "var(--bad-soft)", color: "var(--bad)", borderColor: "var(--bad)" }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
              {jet.kind === "arr" ? "🛬" : "🛫"} {jet.call} · {fmtNum(lang, jet.alt)}ft
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "هبطت", "Landed")} value={fmtNum(lang, landed)} />
          <StatCard label={L(lang, "أقلعت وغادرت", "Departed")} value={fmtNum(lang, departed)} />
          <StatCard label={L(lang, "حوادث اقتراب", "Incidents")} value={fmtNum(lang, incidents)}
            color={incidents > 0 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "إعادة اقتراب", "Go-arounds")} value={fmtNum(lang, goArounds)} />
        </div>
        {conflicts.length > 0 && (
          <p className="mt-2 flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold"
            style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
            <TriangleAlert className="h-4 w-4 shrink-0" />
            {L(lang, "تحذير اقتراب! غيّر ارتفاع أو اتجاه إحدى الطيارتين الحمراوين فورًا.",
              "Proximity warning! Change altitude or heading of one red plane now.")}
          </p>
        )}
        {log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {log}
          </p>
        )}

        {sel ? (
          <div className="mt-4">
            <p className="text-sm font-bold text-ink">
              {L(lang, `تعليمات لـ${sel.call} — الارتفاع ${fmtNum(lang, sel.alt)} قدم`,
                `Instruct ${sel.call} — altitude ${sel.alt} ft`)}
              {sel.kind === "arr" && L(lang, " (للهبوط: ٢٥٠٠ قدم أو أقل عند الوصول)",
                " (to land: 2,500 ft or below on arrival)")}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button type="button" onClick={() => instruct(
                { alt: sel.alt + 1000 }, "اصعدي ١٠٠٠ قدم", "climb 1,000 ft")}
                className="flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                <ArrowUp className="h-4 w-4 text-accent" /> {L(lang, "اصعد", "Climb")}
              </button>
              <button type="button" onClick={() => instruct(
                { alt: Math.max(1000, sel.alt - 1000) }, "انزلي ١٠٠٠ قدم", "descend 1,000 ft")}
                className="flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                <ArrowDown className="h-4 w-4 text-accent" /> {L(lang, "انزل", "Descend")}
              </button>
              <button type="button" onClick={() => instruct(
                { speed: sel.speed > 2.4 ? 2.2 : 3.6 },
                sel.speed > 2.4 ? "خففي السرعة" : "زوّدي السرعة",
                sel.speed > 2.4 ? "reduce speed" : "increase speed")}
                className="flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                {sel.speed > 2.4 ? L(lang, "خفف السرعة", "Slow down") : L(lang, "زوّد السرعة", "Speed up")}
              </button>
              <button type="button" onClick={() => instruct(
                { heading: sel.heading - 30 }, "لفّي شمال ٣٠ درجة", "turn left 30°")}
                className="min-h-11 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                {L(lang, "↩ لف شمال", "↩ Turn left")}
              </button>
              <button type="button" onClick={() => instruct(
                { heading: Math.atan2(CY - sel.y, CX - sel.x) * 180 / Math.PI },
                "اتجهي للمطار مباشرة", "head direct to the airport")}
                className="flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-accent px-2 text-sm font-bold text-white">
                <PlaneLanding className="h-4 w-4" /> {L(lang, "للمطار", "To airport")}
              </button>
              <button type="button" onClick={() => instruct(
                { heading: sel.heading + 30 }, "لفّي يمين ٣٠ درجة", "turn right 30°")}
                className="min-h-11 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                {L(lang, "لف يمين ↪", "Turn right ↪")}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm font-bold text-dim">
            {L(lang, "اختار طيارة من الأزرار عشان تديها تعليمات.",
              "Select a plane above to give it instructions.")}
          </p>
        )}

        <button type="button" onClick={() => {
          const dep = spawnDeparture();
          setJets((prev) => [...prev, dep]);
          setSelected(dep.id);
          setLog(L(lang, `${dep.call} أقلعت — وجّهها لبره المجال الجوي بأمان.`,
            `${dep.call} took off — guide it out of the airspace safely.`));
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
          style={{ background: "#b97e10" }}>
          <PlaneTakeoff className="h-5 w-5" />
          {L(lang, "صّرح بإقلاع طيارة مغادرة", "Clear a departure for takeoff")}
        </button>
        <button type="button" onClick={restart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "وردية جديدة", "New shift")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
