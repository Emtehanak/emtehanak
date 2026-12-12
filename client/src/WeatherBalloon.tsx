// إطلاق بالون طقس — Weather balloon launch.
// (Wow queue wave 2, #11 of 14, 2026-12-12.) Equip a radiosonde
// payload (temperature, pressure, humidity, GPS, camera) within a
// weight budget, choose balloon size, and launch it into the
// stratosphere: live telemetry of altitude, temperature, pressure and
// wind drift until the balloon bursts and the parachute brings your
// instruments home. Six learn cards, six challenges, 8-question final
// quiz (kind "weatherballoon"), badge «راصد الغلاف الجوي».
import { useEffect, useRef, useState } from "react";
import {
  Camera, Gauge, MapPin, Rocket, RotateCcw, Thermometer, Wind,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Instrument { id: string; ar: string; en: string; weight: number; glyph: string }
const INSTRUMENTS: Instrument[] = [
  { id: "temp", ar: "حساس حرارة", en: "Temperature sensor", weight: 120, glyph: "🌡" },
  { id: "pressure", ar: "حساس ضغط", en: "Pressure sensor", weight: 110, glyph: "🧭" },
  { id: "humidity", ar: "حساس رطوبة", en: "Humidity sensor", weight: 130, glyph: "💧" },
  { id: "gps", ar: "جهاز GPS وتتبع", en: "GPS tracker", weight: 180, glyph: "📍" },
  { id: "camera", ar: "كاميرا تصوير", en: "Camera", weight: 320, glyph: "📷" },
];
const WEIGHT_LIMIT = 1000;

const LEARN: LearnCard[] = [
  { ar: "راديوسوند: مختبر طائر", en: "Radiosonde: a flying lab",
    bAr: "بالونات الطقس شايلة جهاز صغير اسمه راديوسوند بيقيس الحرارة والضغط والرطوبة وبيبعتها بالراديو لمحطة الأرض. محطات العالم بتطلق بالونات مرتين يوميًا في نفس التوقيت عشان ترسم خرائط الطقس.",
    bEn: "Weather balloons carry a small radiosonde measuring temperature, pressure and humidity, radioing data to the ground. Stations worldwide launch twice daily at the same time to map the weather." },
  { ar: "ليه البالون بيكبر وينفجر؟", en: "Why the balloon grows and bursts",
    bAr: "كل ما البالون يطلع الضغط حواليه يقل، فغاز الهيليوم جواه يتمدد ويكبر البالون من مترين لحوالي ٨ أمتار، لحد ما المطاط ما يستحملش وينفجر على ارتفاع ٣٠ كم تقريبًا.",
    bEn: "As the balloon rises, outside pressure falls, so its helium expands and the balloon grows from ~2 m to about 8 m until the latex bursts around 30 km up." },
  { ar: "طبقات الغلاف الجوي", en: "Layers of the atmosphere",
    bAr: "بنعيش في التروبوسفير (لحد ١٢ كم تقريبًا) وفيها الطقس والسحب، وفوقها الستراتوسفير الهادية وفيها طبقة الأوزون. بالون الطقس بيعدي الطبقتين وبيشوف انحناء الأرض.",
    bEn: "We live in the troposphere (to ~12 km) with weather and clouds; above it lies the calm stratosphere with the ozone layer. A weather balloon crosses both and sees Earth's curve." },
  { ar: "الحرارة بتنزل مع الارتفاع", en: "Temperature falls with height",
    bAr: "في التروبوسفير الحرارة بتنقص حوالي ٦٫٥ درجة كل كيلومتر طلوع، فعلى ارتفاع ١٠ كم ممكن تبقى −٥٥ درجة. في الستراتوسفير الحرارة بترجع تزيد شوية بسبب امتصاص الأوزون لأشعة الشمس.",
    bEn: "In the troposphere temperature drops about 6.5 °C per kilometre, reaching −55 °C at 10 km. In the stratosphere it rises again as ozone absorbs sunlight." },
  { ar: "التيار النفاث", en: "The jet stream",
    bAr: "على ارتفاع ٩–١٢ كم فيه رياح سريعة جدًا اسمها التيار النفاث، سرعتها ممكن تعدي ٢٠٠ كم/ساعة. البالون وهو بيعديها بينجرف بعيد، وعشان كده تتبع GPS مهم لاسترجاع الجهاز.",
    bEn: "At 9–12 km lies the jet stream, winds over 200 km/h. A balloon crossing it drifts far, which is why GPS tracking matters for recovering the payload." },
  { ar: "الباراشوت والاسترجاع", en: "Parachute and recovery",
    bAr: "بعد انفجار البالون، باراشوت صغير بينزّل الجهاز بسلام، وبطاقة مكتوب عليها رقم المحطة بتخلي اللي يلاقيه يرجعه. البيانات اللي اتبعتت بالراديو وصلت خلاص حتى لو الجهاز ضاع.",
    bEn: "After burst, a small parachute lowers the payload safely, and a card with the station's number helps finders return it. Radioed data already arrived even if the box is lost." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الراديوسوند بيقيس إيه؟", qEn: "A radiosonde measures…",
    optsAr: ["الزلازل", "الحرارة والضغط والرطوبة", "عمق البحر", "سرعة السيارات"], optsEn: ["Earthquakes", "Temperature, pressure and humidity", "Sea depth", "Car speeds"],
    answer: 1, whyAr: "وبيبعتها بالراديو لمحطة الأرض.", whyEn: "And radios them to the ground station." },
  { qAr: "البالون بينفجر في الآخر لأنه…", qEn: "The balloon finally bursts because…",
    optsAr: ["بيخبط في طيارة", "الهيليوم بيتمدد مع نقص الضغط لحد ما المطاط يتمزق", "بيتجمد", "الطيور بتنقره"], optsEn: ["It hits a plane", "Helium expands as pressure falls until latex tears", "It freezes", "Birds peck it"],
    answer: 1, whyAr: "بيكبر من مترين لحوالي ٨ أمتار.", whyEn: "Growing from ~2 m to about 8 m." },
  { qAr: "طبقة الطقس والسحب اسمها…", qEn: "The weather-and-clouds layer is the…",
    optsAr: ["الستراتوسفير", "التروبوسفير", "الأيونوسفير", "الثيرموسفير"], optsEn: ["Stratosphere", "Troposphere", "Ionosphere", "Thermosphere"],
    answer: 1, whyAr: "لحد حوالي ١٢ كم فوقنا.", whyEn: "Up to about 12 km above us." },
  { qAr: "الحرارة على ارتفاع ١٠ كم تقريبًا…", qEn: "Temperature at 10 km is about…",
    optsAr: ["٣٠ درجة", "−٥٥ درجة", "صفر", "١٠٠ درجة"], optsEn: ["30 °C", "−55 °C", "0 °C", "100 °C"],
    answer: 1, whyAr: "بتنقص ٦٫٥ درجة كل كيلومتر.", whyEn: "Dropping 6.5 °C per kilometre." },
  { qAr: "التيار النفاث موجود على ارتفاع…", qEn: "The jet stream sits at…",
    optsAr: ["١٠٠ متر", "٩–١٢ كم", "٥٠ كم", "سطح البحر"], optsEn: ["100 m", "9–12 km", "50 km", "Sea level"],
    answer: 1, whyAr: "ورياحه ممكن تعدي ٢٠٠ كم/ساعة.", whyEn: "With winds over 200 km/h." },
  { qAr: "محطات الطقس بتطلق البالونات…", qEn: "Weather stations launch balloons…",
    optsAr: ["مرة في السنة", "مرتين يوميًا في توقيت موحد عالميًا", "عند المطر بس", "بالليل بس"], optsEn: ["Once a year", "Twice daily at a globally synchronised time", "Only in rain", "Only at night"],
    answer: 1, whyAr: "عشان خرائط الطقس تبقى متزامنة.", whyEn: "So weather maps are synchronised." },
  { qAr: "بعد انفجار البالون الجهاز بينزل بـ…", qEn: "After burst, the payload descends by…",
    optsAr: ["بيقع حر", "باراشوت صغير", "صاروخ", "مروحة"], optsEn: ["Free fall", "A small parachute", "Rocket", "Propeller"],
    answer: 1, whyAr: "وبطاقة تعريف بتساعد في استرجاعه.", whyEn: "With an ID card aiding recovery." },
  { qAr: "طبقة الأوزون موجودة في…", qEn: "The ozone layer is in the…",
    optsAr: ["التروبوسفير", "الستراتوسفير", "قاع البحر", "الفضاء الخارجي"], optsEn: ["Troposphere", "Stratosphere", "Sea floor", "Outer space"],
    answer: 1, whyAr: "وبتمتص الأشعة فوق البنفسجية الضارة.", whyEn: "Absorbing harmful ultraviolet rays." },
];

type Phase = "prep" | "rising" | "falling" | "landed";
interface Flight {
  phase: Phase; altKm: number; driftKm: number; data: number;
  maxAlt: number; log: string;
}
const freshFlight = (): Flight => ({
  phase: "prep", altKm: 0, driftKm: 0, data: 0, maxAlt: 0, log: "",
});

export function WeatherBalloonScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-weatherballoon-v1");
  const [equipped, setEquipped] = useState<string[]>(["temp", "pressure", "gps"]);
  const [balloonSize, setBalloonSize] = useState(2); // 1 small, 2 medium, 3 large
  const [f, setF] = useState<Flight>(freshFlight);
  const stateRef = useRef({ f, equipped, balloonSize });
  stateRef.current = { f, equipped, balloonSize };

  const weight = INSTRUMENTS.filter((i) => equipped.includes(i.id))
    .reduce((a, i) => a + i.weight, 0) + 180; // box + parachute + battery
  const overweight = weight > WEIGHT_LIMIT;
  const burstAlt = balloonSize === 1 ? 24 : balloonSize === 2 ? 30 : 34;
  const tempC = f.altKm <= 12 ? 28 - f.altKm * 6.5 : -50 + (f.altKm - 12) * 1.1;
  const pressureHpa = Math.round(1013 * Math.exp(-f.altKm / 7.4));
  const windKmh = f.altKm > 8 && f.altKm < 13 ? 185 : 25 + f.altKm * 2.2;
  const layer = f.altKm < 12
    ? L(lang, "التروبوسفير", "Troposphere")
    : L(lang, "الستراتوسفير", "Stratosphere");

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.f.phase !== "rising" && s.f.phase !== "falling") return;
      setF((prev) => {
        const burst = s.balloonSize === 1 ? 24 : s.balloonSize === 2 ? 30 : 34;
        const w = INSTRUMENTS.filter((i) => s.equipped.includes(i.id))
          .reduce((a, i) => a + i.weight, 0) + 180;
        const climbRate = Math.max(0.55, 1.25 - w / 1600) + s.balloonSize * 0.08;
        let { phase, altKm, driftKm, data, maxAlt, log } = prev;
        const wind = altKm > 8 && altKm < 13 ? 185 : 25 + altKm * 2.2;
        driftKm += (wind / 3600) * 14; // each tick ~14 s of flight... scaled for play
        if (phase === "rising") {
          altKm += climbRate;
          data += s.equipped.length * 2;
          maxAlt = Math.max(maxAlt, altKm);
          if (altKm >= 12 && prev.altKm < 12) {
            log = L(lang, "عدّيت التروبوسفير ودخلت الستراتوسفير! السما بقت غامقة وانحناء الأرض باين.",
              "You crossed into the stratosphere! The sky darkens and Earth's curve shows.");
          }
          if (altKm >= burst) {
            phase = "falling";
            log = L(lang, `انفجر البالون على ارتفاع ${fmtNum(lang, Math.round(altKm))} كم! الباراشوت فتح والجهاز نازل بسلام.`,
              `Balloon burst at ${Math.round(altKm)} km! Parachute open, payload descending safely.`);
          }
        } else {
          altKm -= 2.6;
          if (altKm <= 0) {
            altKm = 0;
            phase = "landed";
            log = L(lang, `هبط الجهاز على بعد ${fmtNum(lang, Math.round(driftKm))} كم من نقطة الإطلاق. البيانات وصلت بالراديو والجهاز جاهز للاسترجاع.`,
              `Payload landed ${Math.round(driftKm)} km from launch. Data arrived by radio and the box is ready for recovery.`);
          }
        }
        return { phase, altKm, driftKm, data, maxAlt, log };
      });
    }, 420);
    return () => window.clearInterval(id);
  }, [lang]);

  useEffect(() => {
    if (f.maxAlt >= 25) mark("strato");
    if (f.phase === "landed") {
      if (equipped.length >= 5) mark("fullpayload");
      if (f.driftKm <= 22) mark("close");
      if (f.data >= 120) mark("data");
    }
  }, [f.maxAlt, f.phase, f.driftKm, f.data, equipped.length, mark]);

  const toggle = (id: string) => {
    if (f.phase === "rising" || f.phase === "falling") return;
    setEquipped((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };
  const launch = () => {
    if (overweight || equipped.length === 0) return;
    setF({ ...freshFlight(), phase: "rising",
      log: L(lang, "انطلق البالون! البيانات بتوصل بالراديو لحظة بلحظة.",
        "Balloon away! Telemetry streaming in by radio.") });
  };
  const reset = () => setF(freshFlight());

  const challenges = [
    flagChallenge("strato", "اوصل لارتفاع ٢٥ كم أو أكثر", "Reach 25 km altitude or more"),
    flagChallenge("fullpayload", "اطلق بالأجهزة الخمسة كلها واهبط بسلام", "Launch with all five instruments and land safely"),
    flagChallenge("close", "اهبط على بعد ٢٢ كم أو أقل من الإطلاق", "Land within 22 km of launch"),
    flagChallenge("data", "اجمع ١٢٠ نقطة بيانات أو أكثر", "Collect 120+ data points"),
    learnChallenge, quizChallenge,
  ];

  const balloonY = 196 - (f.altKm / 36) * 168;
  const balloonR = 13 + (f.altKm / 36) * 17;

  return (
    <WowScreenShell {...props}
      titleAr="إطلاق بالون طقس" titleEn="Weather Balloon Launch"
      icon={<Wind className="h-5 w-5" />}
      introAr="جهّز حمولة الراديوسوند: حساسات حرارة وضغط ورطوبة وGPS وكاميرا في حدود الوزن، اختار حجم البالون، واطلقه للستراتوسفير. تابع البيانات الحية: الارتفاع والحرارة والضغط وانجراف الرياح لحد ما البالون ينفجر والباراشوت ينزّل أجهزتك بسلام. خلّص التحديات الستة واكسب شارة «راصد الغلاف الجوي»."
      introEn="Equip the radiosonde payload — temperature, pressure, humidity, GPS and camera within the weight limit — choose balloon size, and launch into the stratosphere. Follow live telemetry: altitude, temperature, pressure and wind drift until burst and parachute landing. Finish all six challenges and earn the “Atmosphere Observer” badge."
      badgeAr="راصد الغلاف الجوي" badgeEn="Atmosphere Observer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="weatherballoon"
      quizIntroAr="٨ أسئلة عن الراديوسوند وطبقات الغلاف الجوي والتيار النفاث — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on radiosondes, atmosphere layers and the jet stream — every correct answer earns 2 real account points."
      footnoteAr="أرقام الحرارة والضغط والانفجار تقريبات فيزيائية حقيقية؛ زمن الطيران مضغوط للعب."
      footnoteEn="Temperature, pressure and burst figures are real physics approximations; flight time is compressed for play.">
      <StationShell icon={<Wind className="h-5 w-5" />}
        title={L(lang, "محطة إطلاق بالونات الطقس", "Weather Balloon Station")}>
        <svg viewBox="0 0 400 220" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "بالون طقس في السماء", "Weather balloon in the sky")}>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={f.altKm > 18 ? "#16283f" : "#7ec8e3"} />
              <stop offset="100%" stopColor="#dff3fa" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="400" height="220" fill="url(#sky)" />
          <path d="M0 196 Q200 182 400 196 L400 220 L0 220 Z" fill="#7fc46a" />
          {[70, 150, 300].map((x) => (
            <g key={x} opacity={f.altKm > 14 ? 0.35 : 0.9}>
              <ellipse cx={x} cy={58 + (x % 40)} rx="34" ry="12" fill="#ffffff" />
              <ellipse cx={x + 22} cy={52 + (x % 40)} rx="24" ry="10" fill="#ffffff" />
            </g>
          ))}
          <line x1="0" y1={196 - (12 / 36) * 168} x2="400" y2={196 - (12 / 36) * 168}
            stroke="#ffffff" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.7" />
          <text x="392" y={190 - (12 / 36) * 168} textAnchor="end" fontSize="10" fontWeight="800" fill="#ffffff">
            {L(lang, "١٢ كم — بداية الستراتوسفير", "12 km — stratosphere begins")}
          </text>
          {f.phase !== "prep" && (
            <g transform={`translate(${120 + Math.min(220, f.driftKm * 5)} ${balloonY})`}>
              {f.phase === "rising" ? (
                <>
                  <circle cx="0" cy="0" r={balloonR} fill="#f4f1ea" stroke="#c9c2b2" strokeWidth="2" />
                  <line x1="0" y1={balloonR} x2="0" y2={balloonR + 16} stroke="#5d7169" strokeWidth="2" />
                  <rect x="-9" y={balloonR + 16} width="18" height="13" rx="3" fill="#e07b2a" />
                </>
              ) : (
                <>
                  <path d="M-24 0 A24 15 0 0 1 24 0 Z" fill="#c93a3a" />
                  <line x1="-20" y1="0" x2="0" y2="18" stroke="#5d7169" strokeWidth="1.6" />
                  <line x1="20" y1="0" x2="0" y2="18" stroke="#5d7169" strokeWidth="1.6" />
                  <rect x="-9" y="18" width="18" height="13" rx="3" fill="#e07b2a" />
                </>
              )}
            </g>
          )}
          <text x="200" y="24" textAnchor="middle" fontSize="13" fontWeight="900"
            fill={f.altKm > 18 ? "#eaf7fc" : "#17352d"}>
            {f.phase === "prep"
              ? L(lang, "جهّز الحمولة واطلق البالون", "Equip the payload and launch")
              : L(lang, `${layer} · ارتفاع ${fmt1(lang, f.altKm)} كم`,
                  `${layer} · altitude ${f.altKm.toFixed(1)} km`)}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "الارتفاع كم", "Altitude km")} value={fmt1(lang, f.altKm)} />
          <StatCard label={L(lang, "الحرارة °", "Temp °C")} value={fmtNum(lang, Math.round(tempC))}
            color={tempC < -40 ? "#2471a3" : undefined} />
          <StatCard label={L(lang, "الضغط hPa", "Pressure hPa")} value={fmtNum(lang, pressureHpa)} />
          <StatCard label={L(lang, "نقاط البيانات", "Data points")} value={fmtNum(lang, f.data)} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "الارتفاع لحد الانفجار", "Altitude to burst")}
            pct={(f.altKm / burstAlt) * 100} color="#2471a3"
            right={`${fmt1(lang, f.altKm)}/${fmtNum(lang, burstAlt)} ${L(lang, "كم", "km")}`} />
          <Meter label={L(lang, "وزن الحمولة", "Payload weight")}
            pct={(weight / WEIGHT_LIMIT) * 100}
            color={overweight ? "#d64545" : "var(--good)"}
            right={`${fmtNum(lang, weight)}/${fmtNum(lang, WEIGHT_LIMIT)} ${L(lang, "جرام", "g")}`} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-dim">
          <Wind className="h-4 w-4 text-accent" />
          {L(lang, `رياح ${fmtNum(lang, Math.round(windKmh))} كم/ساعة · انجراف ${fmtNum(lang, Math.round(f.driftKm))} كم`,
            `Wind ${Math.round(windKmh)} km/h · drift ${Math.round(f.driftKm)} km`)}
          {f.altKm > 8 && f.altKm < 13 && L(lang, " · التيار النفاث!", " · jet stream!")}
        </p>
        {f.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {f.log}
          </p>
        )}

        <p className="mt-4 text-sm font-bold text-ink">
          {L(lang, "أجهزة الحمولة (كل جهاز بيانات أكتر ووزن أكتر):",
            "Payload instruments (more data, more weight):")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "أجهزة الحمولة", "Payload instruments")}>
          {INSTRUMENTS.map((inst) => {
            const on = equipped.includes(inst.id);
            return (
              <button key={inst.id} type="button" aria-pressed={on}
                onClick={() => toggle(inst.id)}
                className="min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold"
                style={on
                  ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {inst.glyph} {L(lang, inst.ar, inst.en)} · {fmtNum(lang, inst.weight)}g
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "حجم البالون", "Balloon size")}>
          {[
            { v: 1, ar: "بالون صغير (ينفجر ٢٤ كم)", en: "Small balloon (bursts 24 km)" },
            { v: 2, ar: "بالون متوسط (٣٠ كم)", en: "Medium balloon (30 km)" },
            { v: 3, ar: "بالون كبير (٣٤ كم)", en: "Large balloon (34 km)" },
          ].map((o) => (
            <button key={o.v} type="button" aria-pressed={balloonSize === o.v}
              onClick={() => setBalloonSize(o.v)}
              className="min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={balloonSize === o.v
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
              {L(lang, o.ar, o.en)}
            </button>
          ))}
        </div>
        {overweight && (
          <p className="mt-2 rounded-2xl px-3 py-2.5 text-sm font-bold"
            style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
            {L(lang, "الحمولة تقيلة زيادة على البالون! شيل جهاز أو كبّر البالون… الوزن الأقصى ١٠٠٠ جرام.",
              "Payload too heavy! Remove an instrument — limit is 1,000 g.")}
          </p>
        )}
        <button type="button" onClick={launch}
          disabled={overweight || equipped.length === 0 || f.phase === "rising" || f.phase === "falling"}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Rocket className="h-5 w-5" />
          {f.phase === "rising" || f.phase === "falling"
            ? L(lang, "البالون في الجو…", "Balloon airborne…")
            : L(lang, "اطلق بالون الطقس", "Launch the weather balloon")}
        </button>
        <button type="button" onClick={reset}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "تجهيز جديد", "New preparation")}
        </button>
        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Thermometer className="h-3.5 w-3.5 text-accent" /> {L(lang, "الحرارة بتنقص ٦٫٥° كل كم", "−6.5 °C per km")}</span>
          <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5 text-accent" /> {L(lang, "الضغط بيقل مع الارتفاع", "Pressure falls with altitude")}</span>
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-accent" /> {L(lang, "GPS لاسترجاع الجهاز", "GPS recovers the payload")}</span>
          <span className="flex items-center gap-1"><Camera className="h-3.5 w-3.5 text-accent" /> {L(lang, "الكاميرا أتقل جهاز", "Camera is heaviest")}</span>
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
