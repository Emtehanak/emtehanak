// رحلة منطاد حول مصر — Hot-air balloon journey over Egypt.
// (Wow queue wave 2, #14 of 14, 2026-12-12.) Fly a balloon from the
// Giza pyramids over the Nile to Luxor and Aswan: burners heat the air
// to climb, venting cools it to descend, and wind layers at different
// altitudes blow in different directions — pick your height to steer,
// watch the fuel, and land gently at every stop. Six learn cards, six
// challenges, 8-question final quiz (kind "hotairballoon"),
// badge «طيّار المنطاد».
import { useEffect, useRef, useState } from "react";
import {
  Flame, Landmark, MapPin, RotateCcw, Wind,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const STOPS: { ar: string; en: string; glyph: string; descAr: string; descEn: string }[] = [
  { ar: "أهرامات الجيزة", en: "Giza Pyramids", glyph: "🔺",
    descAr: "أهرامات خوفو وخفرع ومنقرع وأبو الهول تحتك مباشرة.", descEn: "Khufu, Khafre, Menkaure and the Sphinx right below you." },
  { ar: "نيل القاهرة", en: "Cairo Nile", glyph: "🌉",
    descAr: "النيل بيلف بين الجزر والكباري وبرج القاهرة.", descEn: "The Nile winding between islands, bridges and Cairo Tower." },
  { ar: "الأقصر", en: "Luxor", glyph: "🏛",
    descAr: "معابد الكرنك والأقصر ووادي الملوك على الضفة الغربية.", descEn: "Karnak and Luxor temples, Valley of the Kings on the west bank." },
  { ar: "أسوان", en: "Aswan", glyph: "⛵",
    descAr: "جزر النيل والمراكب الشراعية والسد العالي في الجنوب.", descEn: "Nile islands, feluccas and the High Dam in the south." },
];
// Wind by altitude band: direction +1 helps toward next stop, -1 hinders.
function windAt(altM: number): { dir: number; speed: number; ar: string; en: string } {
  if (altM < 250) return { dir: 1, speed: 9, ar: "رياح أرضية هادية مع اتجاه الرحلة", en: "Gentle ground wind with your route" };
  if (altM < 600) return { dir: -1, speed: 16, ar: "رياح عكسية في الطبقة الوسطى!", en: "Headwind in the middle layer!" };
  if (altM < 1000) return { dir: 1, speed: 24, ar: "رياح سريعة مع اتجاه الرحلة", en: "Fast wind with your route" };
  return { dir: 1, speed: 34, ar: "رياح قوية جدًا في الأعالي", en: "Very strong winds aloft" };
}

const LEARN: LearnCard[] = [
  { ar: "ليه المنطاد بيطير؟", en: "Why balloons fly",
    bAr: "الهواء السخن أخف من البارد، فالمنطاد المليان هواء سخن بيطفو لفوق زي ما الخشب بيطفو على الماء. الشعلة بتسخن الهواء جوه الغلاف فيصعد، وفتح صمام فوق بيطلع هواء سخن فينزل.",
    bEn: "Hot air is lighter than cold, so a balloon full of heated air floats up like wood on water. The burner heats air in the envelope to climb; opening a top vent lets hot air out to descend." },
  { ar: "المنطاد ما بيتلقش… بيختار ارتفاعه", en: "Balloons steer by altitude",
    bAr: "المنطاد مفيهوش دفة ولا محرك أفقي: الطيار بيطلع وينزل بين طبقات رياح مختلفة الاتجاه عشان يختار اتجاهه. عشان كده رحلات المنطاد بتتعمل الفجر لما الرياح هادية.",
    bEn: "A balloon has no rudder or horizontal engine: the pilot climbs and descends between wind layers blowing different ways to choose direction. Hence balloon flights happen at dawn when winds are calm." },
  { ar: "منطاد الأقصر المشهور", en: "Luxor's famous balloons",
    bAr: "الأقصر من أشهر أماكن رحلات المنطاد في العالم: عشرات المناطيد بتطلع الفجر فوق معابد الفراعنة والنيل والحقول الخضراء، ومنظرها من فوق لا يُنسى.",
    bEn: "Luxor is one of the world's most famous ballooning spots: dozens of balloons rise at dawn over pharaonic temples, the Nile and green fields — an unforgettable view." },
  { ar: "أول طيران بشري ١٧٨٣", en: "First human flight, 1783",
    bAr: "الأخوان مونتجولفييه في فرنسا عملوا أول منطاد هواء ساخن، وفي ١٧٨٣ طار أول إنسان في التاريخ فوق باريس لمدة ٢٥ دقيقة — قبل الطائرات بأكتر من ١٠٠ سنة.",
    bEn: "France's Montgolfier brothers built the first hot-air balloon; in 1783 the first human flew over Paris for 25 minutes — over a century before aeroplanes." },
  { ar: "الوقود والهبوط الآمن", en: "Fuel and safe landing",
    bAr: "الطيار بيحسب وقود البروبان عشان يكفي الرحلة والهبوط، وبيختار أرض مفتوحة بعيدة عن الأسلاك والماء. الهبوط الناعم محتاج نزول بطيء ودفعة شعلة أخيرة قبل لمس الأرض.",
    bEn: "Pilots budget propane for flight and landing, choosing open ground away from wires and water. A soft landing needs a slow descent and a final burner blast before touchdown." },
  { ar: "الهواء بيبرد مع الارتفاع", en: "Air cools with altitude",
    bAr: "كل ما المنطاد يطلع الهواء حواليه بيبرد ويقل ضغطه، ففرق الحرارة بين جوه وبره هو اللي بيحدد قوة الرفع. في الأعالي الباردة المنطاد بيحتاج تسخين أقل عشان يفضل طاير.",
    bEn: "As a balloon climbs, outside air cools and thins; the temperature difference inside vs outside sets lift. In cold upper air, less heating keeps it aloft." },
];
const QUIZ: QuizQ[] = [
  { qAr: "المنطاد بيصعد لأن…", qEn: "A balloon climbs because…",
    optsAr: ["فيه محرك", "الهواء السخن أخف من البارد فيطفو لفوق", "الرياح بترفعه", "الغلاف خفيف بس"], optsEn: ["It has an engine", "Hot air is lighter than cold and floats up", "Wind lifts it", "The envelope is just light"],
    answer: 1, whyAr: "نفس مبدأ طفو الخشب على الماء.", whyEn: "The same principle as wood floating on water." },
  { qAr: "الطيار بيوجّه المنطاد إزاي؟", qEn: "How does a pilot steer a balloon?",
    optsAr: ["بدفة", "بيطلع وينزل بين طبقات رياح مختلفة الاتجاه", "بمروحة", "بحبل"], optsEn: ["With a rudder", "By climbing/descending between wind layers", "With a propeller", "With a rope"],
    answer: 1, whyAr: "مفيش محرك أفقي أصلًا.", whyEn: "There is no horizontal engine at all." },
  { qAr: "رحلات المنطاد بتتعمل الفجر لأن…", qEn: "Balloon flights happen at dawn because…",
    optsAr: ["الشمس حلوة", "الرياح هادية ومستقرة", "الوقود أرخص", "الطيور نايمة"], optsEn: ["Pretty sun", "Winds are calm and stable", "Fuel is cheaper", "Birds sleep"],
    answer: 1, whyAr: "الهواء السخن من الشمس بيعمل اضطراب بعد كده.", whyEn: "Later solar heating creates turbulence." },
  { qAr: "الأقصر مشهورة عالميًا بـ…", qEn: "Luxor is world-famous for…",
    optsAr: ["التزلج", "رحلات المنطاد فوق المعابد والنيل", "الغوص", "سباقات السيارات"], optsEn: ["Skiing", "Balloon flights over temples and the Nile", "Diving", "Car racing"],
    answer: 1, whyAr: "عشرات المناطيد بتطلع كل فجر.", whyEn: "Dozens of balloons rise every dawn." },
  { qAr: "أول طيران بشري بالمنطاد كان…", qEn: "The first human balloon flight was in…",
    optsAr: ["١٩٠٣", "١٧٨٣ فوق باريس", "١٩٦٩", "١٨٦٩"], optsEn: ["1903", "1783 over Paris", "1969", "1869"],
    answer: 1, whyAr: "الأخوان مونتجولفييه، قبل الطائرات بقرن.", whyEn: "The Montgolfier brothers, a century before planes." },
  { qAr: "فتح الصمام اللي فوق الغلاف بيعمل إيه؟", qEn: "Opening the top vent…",
    optsAr: ["بيسرّع المنطاد", "بيطلع هواء سخن فينزل المنطاد", "بيبرد الركاب", "بيعمل صوت"], optsEn: ["Speeds it up", "Releases hot air so the balloon descends", "Cools passengers", "Makes noise"],
    answer: 1, whyAr: "دي طريقة النزول والهبوط.", whyEn: "That is how you descend and land." },
  { qAr: "الهبوط الناعم محتاج…", qEn: "A soft landing needs…",
    optsAr: ["نزول سريع", "نزول بطيء ودفعة شعلة أخيرة قبل الأرض", "إطفاء الشعلة بدري", "رياح قوية"], optsEn: ["Fast descent", "Slow descent and a final burner blast", "Burner off early", "Strong wind"],
    answer: 1, whyAr: "وأرض مفتوحة بعيدة عن الأسلاك والماء.", whyEn: "And open ground away from wires and water." },
  { qAr: "وقود منطاد الهواء الساخن عادة…", qEn: "Hot-air balloons usually burn…",
    optsAr: ["بنزين", "غاز البروبان", "فحم", "كهرباء"], optsEn: ["Petrol", "Propane gas", "Coal", "Electricity"],
    answer: 1, whyAr: "شعلة قوية بتسخن الهواء في ثواني.", whyEn: "A powerful burner heating air in seconds." },
];

interface Trip {
  leg: number; progress: number; altM: number; fuel: number;
  log: string; landedStops: number; gentle: number; done: boolean;
}
const fresh = (): Trip => ({
  leg: 0, progress: 0, altM: 120, fuel: 100, log: "",
  landedStops: 0, gentle: 0, done: false,
});

export function HotAirBalloonScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-hotairballoon-v1");
  const [t, setT] = useState<Trip>(fresh);
  const [burning, setBurning] = useState(false);
  const [venting, setVenting] = useState(false);
  const [flying, setFlying] = useState(false);
  const stateRef = useRef({ t, burning, venting, flying });
  stateRef.current = { t, burning, venting, flying };

  const wind = windAt(t.altM);
  const dest = STOPS[Math.min(t.leg + 1, STOPS.length - 1)]!;
  const origin = STOPS[Math.min(t.leg, STOPS.length - 1)]!;

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (!s.flying || s.t.done) return;
      setT((prev) => {
        if (prev.done) return prev;
        let { altM, progress, fuel, log } = prev;
        if (s.burning && fuel > 0) {
          altM += 55;
          fuel = Math.max(0, fuel - 1.6);
        } else if (s.venting) {
          altM -= 65;
        } else {
          altM -= 12; // natural cooling
        }
        altM = Math.max(0, Math.min(1400, altM));
        const w = windAt(altM);
        if (altM > 30) {
          progress = Math.max(0, Math.min(112, progress + w.dir * w.speed * 0.11));
        }
        if (fuel <= 0 && altM > 60) {
          log = L(lang, "الوقود خلص! المنطاد هينزل تدريجيًا — استعد لهبوط اضطراري ناعم قدر الإمكان.",
            "Fuel exhausted! The balloon will sink gradually — prepare for the softest possible landing.");
        }
        if (altM <= 0 && progress < 92) {
          log = L(lang, "لمست الأرض قبل المحطة! سخّن بالشعلة واطلع تاني (لو لسه فيه وقود).",
            "You touched down short of the stop! Burn and climb again (if fuel remains).");
          altM = 0;
        }
        return { ...prev, altM, progress, fuel: Math.round(fuel * 10) / 10, log };
      });
    }, 450);
    return () => window.clearInterval(id);
  }, [lang]);

  const land = () => {
    if (t.done || t.progress < 92) return;
    const gentleLanding = t.altM <= 320;
    const landedStops = t.landedStops + 1;
    const gentle = t.gentle + (gentleLanding ? 1 : 0);
    const isFinal = t.leg >= STOPS.length - 2;
    mark("firststop");
    if (gentle >= 3) mark("gentle");
    if (isFinal) {
      mark("allstops");
      if (t.fuel >= 25) mark("fuelsaver");
    }
    setFlying(false);
    setBurning(false);
    setVenting(false);
    setT((prev) => ({
      ...prev,
      leg: isFinal ? prev.leg : prev.leg + 1,
      progress: 0,
      altM: 120,
      landedStops, gentle,
      done: isFinal,
      log: isFinal
        ? L(lang, `وصلت أسوان! رحلة المنطاد حول مصر اكتملت بوقود متبقي ${fmtNum(lang, Math.round(prev.fuel))}٪.`,
            `You reached Aswan! The balloon journey over Egypt is complete with ${Math.round(prev.fuel)}% fuel left.`)
        : L(lang, `${gentleLanding ? "هبوط ناعم" : "هبوط خشن شوية"} في ${dest.ar}! ${dest.descAr} المحطة الجاية: ${STOPS[prev.leg + 2]?.ar}.`,
            `${gentleLanding ? "Soft landing" : "A bumpy landing"} at ${dest.en}! ${dest.descEn} Next stop: ${STOPS[prev.leg + 2]?.en}.`),
    }));
  };

  const restart = () => {
    setT(fresh()); setFlying(false); setBurning(false); setVenting(false);
  };

  const challenges = [
    flagChallenge("firststop", "اهبط في أول محطة بسلام", "Land safely at the first stop"),
    flagChallenge("allstops", "كمّل الرحلة كلها لحد أسوان", "Complete the whole journey to Aswan"),
    flagChallenge("gentle", "اعمل ٣ هبوطات ناعمة (من ارتفاع قليل)", "Make 3 gentle landings (from low altitude)"),
    flagChallenge("fuelsaver", "اخلص الرحلة ووقودك ٢٥٪ أو أكثر", "Finish with 25% fuel or more"),
    learnChallenge, quizChallenge,
  ];

  const balloonY = 188 - (t.altM / 1400) * 150;
  const balloonX = 60 + (Math.min(100, t.progress) / 100) * 280;

  return (
    <WowScreenShell {...props}
      titleAr="رحلة منطاد حول مصر" titleEn="Balloon Journey over Egypt"
      icon={<Wind className="h-5 w-5" />}
      introAr="طير بمنطاد هواء ساخن من أهرامات الجيزة فوق نيل القاهرة للأقصر وأسوان: الشعلة بتسخن فتطلع، والصمام بيبرد فتنزل، وطبقات الرياح على الارتفاعات المختلفة بتمشي باتجاهات مختلفة — اختار ارتفاعك عشان توجّه المنطاد، وراقب الوقود واهبط بنعومة في كل محطة. خلّص التحديات الستة واكسب شارة «طيّار المنطاد»."
      introEn="Fly a hot-air balloon from the Giza pyramids over the Cairo Nile to Luxor and Aswan: the burner heats to climb, the vent cools to descend, and wind layers at different altitudes blow different ways — choose your height to steer, watch fuel, and land gently at every stop. Finish all six challenges and earn the “Balloon Pilot” badge."
      badgeAr="طيّار المنطاد" badgeEn="Balloon Pilot"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="hotairballoon"
      quizIntroAr="٨ أسئلة عن فيزياء المنطاد والتوجيه بالارتفاع ومنطاد الأقصر وأول طيران بشري — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on balloon physics, steering by altitude, Luxor balloons and the first human flight — every correct answer earns 2 real account points."
      footnoteAr="المحطات والمناظر حقيقية؛ طبقات الرياح والوقود نموذج تعليمي مبسط لقيادة المنطاد الحقيقية."
      footnoteEn="Stops and sights are real; wind layers and fuel simplify real balloon piloting.">
      <StationShell icon={<Wind className="h-5 w-5" />}
        title={t.done
          ? L(lang, "الرحلة اكتملت — أسوان", "Journey complete — Aswan")
          : L(lang, `من ${origin.ar} إلى ${dest.ar}`, `${origin.en} → ${dest.en}`)}>
        <svg viewBox="0 0 400 220" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "منطاد فوق مصر", "Balloon over Egypt")}>
          <defs>
            <linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f7c98a" />
              <stop offset="60%" stopColor="#fdeeda" />
              <stop offset="100%" stopColor="#e8f3ee" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="400" height="220" fill="url(#dawn)" />
          <circle cx="352" cy="42" r="20" fill="#ffc53d" />
          {/* Nile */}
          <path d="M0 196 Q120 182 210 194 T400 190 L400 220 L0 220 Z" fill="#3593bd" />
          <rect x="0" y="176" width="400" height="18" fill="#7fc46a" />
          {/* pyramids at origin side, temple at destination side */}
          <polygon points="14,178 52,128 90,178" fill="#d9b878" />
          <polygon points="58,178 86,142 114,178" fill="#c9a86a" />
          <g fill="#c9a86a">
            <rect x="318" y="138" width="12" height="40" />
            <rect x="340" y="132" width="12" height="46" />
            <rect x="362" y="138" width="12" height="40" />
            <rect x="312" y="126" width="70" height="9" />
          </g>
          <text x="52" y="196" textAnchor="middle" fontSize="17">{origin.glyph}</text>
          <text x="348" y="196" textAnchor="middle" fontSize="17">{dest.glyph}</text>
          {/* wind layer bands */}
          {[250, 600, 1000].map((a) => (
            <line key={a} x1="0" y1={188 - (a / 1400) * 150} x2="400" y2={188 - (a / 1400) * 150}
              stroke="#ffffff" strokeWidth="1.4" strokeDasharray="6 7" opacity="0.75" />
          ))}
          <g transform={`translate(${balloonX} ${balloonY})`}>
            <path d="M0 -34 C22 -34 30 -14 22 4 C16 16 7 22 0 22 C-7 22 -16 16 -22 4 C-30 -14 -22 -34 0 -34 Z"
              fill="#c93a3a" />
            <path d="M0 -34 C9 -34 13 -14 9 4 C6 16 3 22 0 22 C-3 22 -6 16 -9 4 C-13 -14 -9 -34 0 -34 Z"
              fill="#e0a83a" />
            <line x1="-9" y1="20" x2="-7" y2="32" stroke="#7a4a12" strokeWidth="2" />
            <line x1="9" y1="20" x2="7" y2="32" stroke="#7a4a12" strokeWidth="2" />
            <rect x="-9" y="32" width="18" height="13" rx="2" fill="#8a5a2a" />
            {burning && flying && (
              <polygon points="-4,32 4,32 0,16" fill="#ff8a2a" />
            )}
          </g>
          <text x="200" y="24" textAnchor="middle" fontSize="13" fontWeight="900" fill="#7a4a12">
            {L(lang, `ارتفاع ${fmtNum(lang, Math.round(t.altM))} متر · ${wind.ar}`,
              `Altitude ${Math.round(t.altM)} m · ${wind.en}`)}
          </text>
        </svg>

        <div className="mt-3 flex items-center gap-1.5" aria-label={L(lang, "محطات الرحلة", "Journey stops")}>
          {STOPS.map((s, i) => (
            <div key={s.en} className="flex flex-1 items-center gap-1.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base"
                style={{
                  background: i <= t.landedStops ? "var(--good-soft)" : "var(--surface-2)",
                  border: `2px solid ${i === t.leg + 1 && !t.done ? "var(--accent)" : "var(--border)"}`,
                }}>
                {s.glyph}
              </span>
              <span className="hidden text-[11px] font-bold text-ink sm:block">{L(lang, s.ar, s.en)}</span>
              {i < STOPS.length - 1 && <span className="h-0.5 flex-1 rounded bg-[var(--border)]" />}
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "الارتفاع متر", "Altitude m")} value={fmtNum(lang, Math.round(t.altM))} />
          <StatCard label={L(lang, "التقدم للمحطة", "To next stop")} value={`${fmtNum(lang, Math.round(Math.min(100, t.progress)))}٪`} />
          <StatCard label={L(lang, "الوقود", "Fuel")} value={`${fmtNum(lang, Math.round(t.fuel))}٪`}
            color={t.fuel < 25 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "هبوطات ناعمة", "Gentle landings")} value={fmtNum(lang, t.gentle)} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, `التقدم إلى ${dest.ar}`, `Progress to ${dest.en}`)}
            pct={Math.min(100, t.progress)} color="#c93a3a"
            right={`${fmtNum(lang, Math.round(Math.min(100, t.progress)))}٪`} />
          <Meter label={L(lang, "وقود البروبان", "Propane fuel")} pct={t.fuel}
            color={t.fuel < 25 ? "#d64545" : "#e07b2a"} right={`${fmtNum(lang, Math.round(t.fuel))}٪`} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-dim">
          <Wind className="h-4 w-4 text-accent" />
          {L(lang, `طبقة الرياح الحالية: ${wind.ar} (${fmtNum(lang, wind.speed)} كم/ساعة)`,
            `Current wind layer: ${wind.en} (${wind.speed} km/h)`)}
        </p>
        {t.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {t.log}
          </p>
        )}

        {!t.done && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={burning}
                onClick={() => { setBurning((b) => !b); setVenting(false); setFlying(true); }}
                className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
                style={{ background: burning ? "#c95a1a" : "#8a6d4a" }}>
                <Flame className="h-5 w-5" />
                {burning ? L(lang, "الشعلة شغالة — بنطلع", "Burner on — climbing")
                  : L(lang, "شغّل الشعلة واطلع", "Burn & climb")}
              </button>
              <button type="button" aria-pressed={venting}
                onClick={() => { setVenting((v) => !v); setBurning(false); setFlying(true); }}
                className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
                style={{ background: venting ? "#2471a3" : "#3c4a42" }}>
                <Wind className="h-5 w-5" />
                {venting ? L(lang, "الصمام مفتوح — بننزل", "Venting — descending")
                  : L(lang, "افتح الصمام وانزل", "Vent & descend")}
              </button>
            </div>
            <button type="button" onClick={land} disabled={t.progress < 92}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
              <MapPin className="h-5 w-5" />
              {t.progress >= 92
                ? L(lang, `اهبط في ${dest.ar}${t.altM <= 320 ? " (هبوط ناعم)" : " (عالي — هيبقى خشن)"}`,
                    `Land at ${dest.en}${t.altM <= 320 ? " (gentle)" : " (high — bumpy)"}`)
                : L(lang, `اهبط في ${dest.ar} (قرّب أكتر الأول)`, `Land at ${dest.en} (get closer first)`)}
            </button>
          </>
        )}
        <button type="button" onClick={restart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "رحلة جديدة من الجيزة", "New journey from Giza")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Landmark className="h-3.5 w-3.5 text-accent" />
          {L(lang, "طبقات الرياح: تحت ٢٥٠م معاك ببطء، ٢٥٠–٦٠٠م ضدك، فوق ٦٠٠م معاك بسرعة. اختار ارتفاعك عشان توجّه المنطاد.",
            "Wind layers: below 250 m slow tailwind, 250–600 m headwind, above 600 m fast tailwind. Choose altitude to steer.")}
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
