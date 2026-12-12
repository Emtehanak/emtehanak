// غواصة البحر الأحمر — Red Sea submarine dive.
// (Wow queue wave 2, #5 of 14, 2026-12-12.) Pilot a small research
// submarine off the Red Sea coast: control depth with ballast, watch
// oxygen, battery and hull pressure, sail between coral reefs, a sea
// turtle, a whale shark, a sunken wreck with treasure and the Blue
// Hole, photograph wildlife and surface safely. Six learn cards, six
// challenges, 8-question final quiz (kind "redsea"),
// badge «قبطان الغواصة».
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpFromLine, Camera, Fish, Gauge, RotateCcw, Sailboat,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Site {
  id: string; ar: string; en: string; x: number; depth: number;
  glyph: string; kind: "photo" | "treasure";
  descAr: string; descEn: string;
}
const SITES: Site[] = [
  { id: "reef", ar: "الشعاب المرجانية", en: "Coral reef", x: 18, depth: 30, glyph: "🪸", kind: "photo",
    descAr: "حديقة مرجان ملونة مليانة أسماك مهرج وفراشات بحر.", descEn: "A colourful coral garden full of clownfish and butterflyfish." },
  { id: "turtle", ar: "سلحفاة بحرية", en: "Sea turtle", x: 38, depth: 55, glyph: "🐢", kind: "photo",
    descAr: "سلحفاة خضراء بترعى على أعشاب البحر بهدوء.", descEn: "A green turtle grazing calmly on seagrass." },
  { id: "shark", ar: "قرش الحوت", en: "Whale shark", x: 56, depth: 80, glyph: "🦈", kind: "photo",
    descAr: "أكبر سمكة في العالم، عملاقة لطيفة بتاكل العوالق بس.", descEn: "The world's largest fish, a gentle giant eating only plankton." },
  { id: "wreck", ar: "حطام سفينة الكنز", en: "Treasure wreck", x: 74, depth: 130, glyph: "⚓", kind: "treasure",
    descAr: "سفينة غارقة من مئات السنين وفيها صندوق كنز!", descEn: "A ship sunk centuries ago with a treasure chest aboard!" },
  { id: "bluehole", ar: "الثقب الأزرق", en: "The Blue Hole", x: 92, depth: 190, glyph: "🕳", kind: "photo",
    descAr: "حفرة بحرية عميقة مشهورة قرب دهب، جدرانها مرجان.", descEn: "A famous deep sea sinkhole near Dahab with coral walls." },
];

const LEARN: LearnCard[] = [
  { ar: "ليه الغواصة بتغوص وتطفو؟", en: "Why submarines dive and surface",
    bAr: "الغواصة فيها خزانات صابورة: لما تتملي ماء وزنها يزيد فتغوص، ولما تتفضى بهواء مضغوط وزنها يقل فتطفو. الفكرة كلها في الطفو: وزن الغواصة مقابل وزن الماء اللي بتزيحه.",
    bEn: "A submarine has ballast tanks: fill them with water and it grows heavier and dives; blow them out with compressed air and it lightens and surfaces. It is all buoyancy: the sub's weight versus the water it displaces." },
  { ar: "ضغط الماء بيزيد مع العمق", en: "Water pressure grows with depth",
    bAr: "كل ١٠ أمتار نزول الضغط بيزيد حوالي ضغط جوي كامل. على عمق ٢٠٠ متر الضغط ٢١ ضعف ضغط السطح، فجسم الغواصة لازم يبقى كروي وسميك عشان ما ينضغطش.",
    bEn: "Every 10 metres down adds about one full atmosphere of pressure. At 200 m pressure is 21 times the surface, so a sub's hull must be spherical and thick not to be crushed." },
  { ar: "شعاب البحر الأحمر", en: "Red Sea reefs",
    bAr: "البحر الأحمر فيه من أجمل شعاب العالم وأكترها تنوعًا، وفيه أنواع أسماك ومرجان مش موجودة في أي مكان تاني. الشعاب بيت لربع أنواع الكائنات البحرية رغم إنها أقل من ١٪ من قاع المحيطات.",
    bEn: "The Red Sea holds some of the world's finest, most diverse reefs, with fish and corals found nowhere else. Reefs house a quarter of marine species despite covering under 1% of the ocean floor." },
  { ar: "قرش الحوت العملاق اللطيف", en: "The gentle whale shark",
    bAr: "قرش الحوت أكبر سمكة في العالم (لحد ١٢ متر وأكتر) لكنه بياكل العوالق الصغيرة بترشيح الماء، ومش خطر على الإنسان. بيظهر في البحر الأحمر في مواسم معينة.",
    bEn: "The whale shark is the world's largest fish (12 m and more) yet feeds on tiny plankton by filtering water, harmless to humans. It visits the Red Sea in certain seasons." },
  { ar: "الأكسجين والبطارية تحت الماء", en: "Oxygen and battery underwater",
    bAr: "الغواصات الصغيرة بتشيل أكسجين وبطاريات محدودة، فكل غوصة محسوبة بالدقيقة. الغواصات الكبيرة بتولّد أكسجين من ماء البحر بالتحليل الكهربي وبتقعد شهور تحت الماء.",
    bEn: "Small submersibles carry limited oxygen and batteries, so every dive is timed to the minute. Large submarines generate oxygen from seawater by electrolysis and stay down for months." },
  { ar: "حطام السفن: متاحف تحت الماء", en: "Shipwrecks: underwater museums",
    bAr: "حطام السفن في البحر الأحمر زي «ثيستلجورم» بقى شعاب صناعية بتعيش عليها الأسماك والمرجان، وهو كمان وثيقة تاريخية — عشان كده القانون بيحميه وممنوع أخذ أي حاجة منه.",
    bEn: "Red Sea wrecks like the Thistlegorm became artificial reefs covered in fish and coral, and are historical documents too — protected by law, with nothing to be taken from them." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الغواصة بتغوص إزاي؟", qEn: "How does a submarine dive?",
    optsAr: ["بتفتح شبابيك", "بتملى خزانات الصابورة ماء فتتقل", "بتطفي المحرك", "بتنزل مرساة"], optsEn: ["Opens windows", "Fills ballast tanks with water to grow heavier", "Stops the engine", "Drops an anchor"],
    answer: 1, whyAr: "وتطفو لما تفضي الخزانات بهواء مضغوط.", whyEn: "And surfaces by blowing the tanks with compressed air." },
  { qAr: "الضغط على عمق ١٠٠ متر حوالي…", qEn: "Pressure at 100 m depth is about…",
    optsAr: ["نفس السطح", "١١ ضعف ضغط السطح", "ضعفين", "صفر"], optsEn: ["Same as surface", "11 times surface pressure", "Double", "Zero"],
    answer: 1, whyAr: "كل ١٠ أمتار بتزود ضغط جوي كامل تقريبًا.", whyEn: "Every 10 m adds roughly one atmosphere." },
  { qAr: "قرش الحوت بياكل إيه؟", qEn: "A whale shark eats…",
    optsAr: ["الغواصين", "العوالق الصغيرة بترشيح الماء", "السلاحف", "المرجان"], optsEn: ["Divers", "Tiny plankton by filtering water", "Turtles", "Coral"],
    answer: 1, whyAr: "عملاق لطيف رغم حجمه الضخم.", whyEn: "A gentle giant despite its huge size." },
  { qAr: "الشعاب المرجانية مهمة لأنها…", qEn: "Coral reefs matter because they…",
    optsAr: ["بتعمل موج", "بيت لربع أنواع الكائنات البحرية", "بتسخن الماء", "مفيش أهمية"], optsEn: ["Make waves", "House a quarter of marine species", "Heat the water", "No importance"],
    answer: 1, whyAr: "رغم إنها أقل من ١٪ من قاع المحيطات.", whyEn: "Despite covering under 1% of the ocean floor." },
  { qAr: "ليه جسم الغواصة العميقة كروي؟", qEn: "Why is a deep sub's hull spherical?",
    optsAr: ["للشكل", "بيوزع الضغط بالتساوي فما ينضغطش", "أرخص", "بيسرّعها"], optsEn: ["For looks", "It spreads pressure evenly so it is not crushed", "Cheaper", "It speeds it up"],
    answer: 1, whyAr: "الكرة أقوى شكل ضد الضغط من كل الجهات.", whyEn: "A sphere is strongest against all-round pressure." },
  { qAr: "الثقب الأزرق المشهور موجود قرب…", qEn: "The famous Blue Hole is near…",
    optsAr: ["الإسكندرية", "دهب في البحر الأحمر", "بورسعيد", "العريش"], optsEn: ["Alexandria", "Dahab on the Red Sea", "Port Said", "Arish"],
    answer: 1, whyAr: "حفرة بحرية عميقة جدرانها مرجان.", whyEn: "A deep sinkhole with coral walls." },
  { qAr: "غواصة صغيرة لازم تحسب غوصتها بالدقيقة لأن…", qEn: "A small sub times its dive because…",
    optsAr: ["السمك بينام", "الأكسجين والبطارية محدودين", "الماء بيبرد", "الشمس بتغرب"], optsEn: ["Fish sleep", "Oxygen and battery are limited", "Water cools", "Sun sets"],
    answer: 1, whyAr: "السلامة أولًا: لازم يفضل احتياطي للصعود.", whyEn: "Safety first: keep a reserve for surfacing." },
  { qAr: "حطام سفينة «ثيستلجورم» بقى…", qEn: "The Thistlegorm wreck became…",
    optsAr: ["ميناء", "شعاب صناعية ووثيقة تاريخية محمية", "فندق", "مصنع"], optsEn: ["A port", "An artificial reef and protected historical document", "A hotel", "A factory"],
    answer: 1, whyAr: "وممنوع أخذ أي حاجة منه بالقانون.", whyEn: "And taking anything from it is illegal." },
];

interface Dive {
  x: number; depth: number; oxygen: number; battery: number;
  photos: string[]; treasure: boolean; log: string; surfaced: boolean;
}
const fresh = (): Dive => ({
  x: 4, depth: 0, oxygen: 100, battery: 100, photos: [],
  treasure: false, log: "", surfaced: false,
});

export function RedSeaSubScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-redsea-v1");
  const [d, setD] = useState<Dive>(fresh);
  const [targetDepth, setTargetDepth] = useState(0);
  const [sailing, setSailing] = useState(false);
  const stateRef = useRef({ d, targetDepth, sailing });
  stateRef.current = { d, targetDepth, sailing };

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.d.surfaced) return;
      setD((prev) => {
        if (prev.surfaced) return prev;
        const depth = prev.depth + Math.max(-9, Math.min(9, s.targetDepth - prev.depth));
        const x = s.sailing && depth > 8 ? Math.min(98, prev.x + 2.2) : prev.x;
        const oxygen = Math.max(0, prev.oxygen - (depth > 5 ? 0.55 + depth / 260 : 0.05));
        const battery = Math.max(0, prev.battery - (s.sailing ? 0.8 : 0.25));
        let log = prev.log;
        let surfaced = false;
        if (oxygen <= 12 && depth > 5) {
          log = L(lang, "تحذير: الأكسجين بيخلص! اطلع للسطح فورًا (العمق المستهدف صفر).",
            "Warning: oxygen running out! Surface now (target depth zero).");
        }
        if (oxygen <= 0 || battery <= 0) {
          surfaced = true;
          log = L(lang, "نفدت الموارد فطلعت الغواصة اضطراريًا للسطح. الغوصة انتهت — خطط أحسن المرة الجاية.",
            "Resources exhausted: emergency surfacing. Dive over — plan better next time.");
        }
        if (depth <= 2 && prev.depth > 20) {
          surfaced = true;
          log = L(lang, "طلعت للسطح بسلام! الغوصة اكتملت.", "Surfaced safely! Dive complete.");
        }
        return { ...prev, x, depth: Math.max(0, depth), oxygen, battery, log, surfaced };
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [lang]);

  useEffect(() => {
    if (d.treasure) mark("treasure");
    if (d.photos.length >= 3) mark("photos");
    if (d.depth >= 180) mark("deep");
    if (d.surfaced && d.treasure && d.oxygen > 15) mark("safereturn");
  }, [d.treasure, d.photos.length, d.depth, d.surfaced, d.oxygen, mark]);

  const nearSite = SITES.find((s) => Math.abs(s.x - d.x) <= 7 && Math.abs(s.depth - d.depth) <= 32);
  const pressure = 1 + d.depth / 10;
  const hullStress = Math.min(100, Math.round((d.depth / 240) * 100));

  const interact = () => {
    if (!nearSite || d.surfaced) return;
    if (nearSite.kind === "treasure") {
      if (d.treasure) return;
      setD((p) => ({ ...p, treasure: true,
        log: L(lang, "لقيت صندوق الكنز في الحطام! صوّرته ووثقته — وفي الحقيقة الحطام محمي وممنوع أخذ حاجة منه.",
          "You found the treasure chest in the wreck! Photographed and documented — in reality wrecks are protected and nothing may be taken.") }));
    } else {
      if (d.photos.includes(nearSite.id)) return;
      setD((p) => ({ ...p, photos: [...p.photos, nearSite.id],
        log: L(lang, `صورة رائعة: ${nearSite.ar}. ${nearSite.descAr}`,
          `Great photo: ${nearSite.en}. ${nearSite.descEn}`) }));
    }
  };

  const restart = () => {
    setD(fresh()); setTargetDepth(0); setSailing(false);
  };

  const challenges = [
    flagChallenge("treasure", "اوصل لحطام سفينة الكنز على عمق ١٣٠ متر", "Reach the treasure wreck at 130 m"),
    flagChallenge("photos", "صوّر ٣ مواقع بحرية مختلفة", "Photograph 3 different sea sites"),
    flagChallenge("deep", "انزل لعمق ١٨٠ متر أو أكثر", "Descend to 180 m or deeper"),
    flagChallenge("safereturn", "ارجع للسطح بالكنز وأكسجينك فوق ١٥٪", "Surface with the treasure and oxygen above 15%"),
    learnChallenge, quizChallenge,
  ];

  const subX = 20 + (d.x / 100) * 360;
  const subY = 34 + (d.depth / 230) * 190;

  return (
    <WowScreenShell {...props}
      titleAr="غواصة البحر الأحمر" titleEn="Red Sea Submarine"
      icon={<Fish className="h-5 w-5" />}
      introAr="قود غواصة أبحاث صغيرة في البحر الأحمر: اتحكم في العمق بخزانات الصابورة، راقب الأكسجين والبطارية وضغط الماء على جسم الغواصة، وابحر بين الشعاب المرجانية وسلحفاة وقرش حوت وحطام سفينة كنز والثقب الأزرق. صوّر ووثّق وارجع للسطح بسلام. خلّص التحديات الستة واكسب شارة «قبطان الغواصة»."
      introEn="Pilot a small research submarine in the Red Sea: control depth with ballast tanks, watch oxygen, battery and hull pressure, and sail between coral reefs, a turtle, a whale shark, a treasure wreck and the Blue Hole. Photograph, document and surface safely. Finish all six challenges and earn the “Submarine Captain” badge."
      badgeAr="قبطان الغواصة" badgeEn="Submarine Captain"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="redsea"
      quizIntroAr="٨ أسئلة عن الطفو والضغط والشعاب وقرش الحوت والثقب الأزرق — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on buoyancy, pressure, reefs, whale sharks and the Blue Hole — every correct answer earns 2 real account points."
      footnoteAr="المواقع والكائنات حقيقية من البحر الأحمر؛ أرقام الأكسجين والبطارية والضغط مبسطة للتعليم، والحطام الحقيقي محمي قانونًا."
      footnoteEn="Sites and creatures are real Red Sea features; oxygen, battery and pressure figures are teaching simplifications, and real wrecks are legally protected.">
      <StationShell icon={<Fish className="h-5 w-5" />}
        title={L(lang, "غوصة البحر الأحمر", "Red Sea Dive")}>
        <svg viewBox="0 0 400 250" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "الغواصة تحت الماء", "Submarine underwater")}>
          <defs>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d9db8" />
              <stop offset="55%" stopColor="#1d6a8a" />
              <stop offset="100%" stopColor="#0b3550" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="400" height="250" fill="url(#sea)" />
          <rect x="0" y="0" width="400" height="16" fill="#bfe8f2" opacity="0.8" />
          {[60, 130, 200, 270, 340].map((x) => (
            <polygon key={x} points={`${x},16 ${x + 26},16 ${x + 8},150`} fill="#ffffff" opacity="0.07" />
          ))}
          <path d="M0 236 Q80 220 160 234 T400 230 L400 250 L0 250 Z" fill="#8a7a52" />
          {SITES.map((s) => {
            const sx = 20 + (s.x / 100) * 360;
            const sy = 34 + (s.depth / 230) * 190;
            const done = d.photos.includes(s.id) || (s.kind === "treasure" && d.treasure);
            return (
              <g key={s.id}>
                <circle cx={sx} cy={sy} r="17" fill={done ? "#2e9e5b" : "#ffffff"} opacity="0.22" />
                <text x={sx} y={sy + 6} textAnchor="middle" fontSize="19">{s.glyph}</text>
                <text x={sx} y={sy + 30} textAnchor="middle" fontSize="9" fontWeight="800" fill="#dff3fa">
                  {lang === "ar" ? s.ar : s.en}
                </text>
              </g>
            );
          })}
          <g transform={`translate(${subX} ${subY})`}>
            <ellipse cx="0" cy="0" rx="30" ry="13" fill="#e0a83a" />
            <rect x="-8" y="-20" width="18" height="10" rx="4" fill="#c98f22" />
            <polygon points="-30,0 -42,-9 -42,9" fill="#c98f22" />
            {[-14, 0, 14].map((x) => (
              <circle key={x} cx={x} cy="-1" r="4.5" fill="#bfe3f2" stroke="#8a6d2f" strokeWidth="1.5" />
            ))}
            <polygon points="30,0 86,-13 86,13" fill="#fff7c8" opacity="0.35" />
            {[0, 1, 2].map((i) => (
              <circle key={i} cx={-38 - i * 7} cy={-8 - i * 9} r={2.4 + i} fill="#dff3fa" opacity="0.7" />
            ))}
          </g>
          <text x="200" y="30" textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#eaf7fc">
            {d.surfaced
              ? L(lang, "الغوصة انتهت — على السطح", "Dive over — on the surface")
              : nearSite
                ? L(lang, `قربت من: ${nearSite.ar} (عمق ${fmtNum(lang, nearSite.depth)} م)`,
                    `Near: ${nearSite.en} (depth ${nearSite.depth} m)`)
                : L(lang, `العمق ${fmtNum(lang, Math.round(d.depth))} متر · الضغط ${fmtNum(lang, Math.round(pressure))} ضغط جوي`,
                    `Depth ${Math.round(d.depth)} m · pressure ${Math.round(pressure)} atm`)}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "العمق م", "Depth m")} value={fmtNum(lang, Math.round(d.depth))} />
          <StatCard label={L(lang, "صور", "Photos")} value={`${fmtNum(lang, d.photos.length)}/${fmtNum(lang, 4)}`} />
          <StatCard label={L(lang, "الكنز", "Treasure")} value={d.treasure ? "✓" : "—"}
            color={d.treasure ? "var(--gold)" : undefined} />
          <StatCard label={L(lang, "ضغط الجسم", "Hull stress")} value={`${fmtNum(lang, hullStress)}٪`}
            color={hullStress > 85 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "الأكسجين", "Oxygen")} pct={d.oxygen}
            color={d.oxygen < 25 ? "#d64545" : "#2471a3"} right={`${fmtNum(lang, Math.round(d.oxygen))}٪`} />
          <Meter label={L(lang, "البطارية", "Battery")} pct={d.battery}
            color={d.battery < 25 ? "#d64545" : "#b97e10"} right={`${fmtNum(lang, Math.round(d.battery))}٪`} />
        </div>
        {d.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {d.log}
          </p>
        )}

        <div className="mt-4">
          <SliderRow label={L(lang, "العمق المستهدف (خزانات الصابورة)", "Target depth (ballast tanks)")}
            value={`${fmtNum(lang, targetDepth)} ${L(lang, "متر", "m")}`}
            min={0} max={220} step={10} val={targetDepth} set={setTargetDepth}
            ariaLabel={L(lang, "العمق المستهدف", "Target depth")} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={sailing} disabled={d.surfaced}
            onClick={() => setSailing((s) => !s)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white disabled:opacity-40"
            style={{ background: sailing ? "#2471a3" : "#3c4a42" }}>
            <Sailboat className="h-5 w-5" />
            {sailing ? L(lang, "بنبحر… دوس للوقوف", "Sailing… tap to stop")
              : L(lang, "ابحر لقدام", "Sail forward")}
          </button>
          <button type="button" onClick={interact} disabled={!nearSite || d.surfaced}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white disabled:opacity-40">
            <Camera className="h-5 w-5" />
            {nearSite
              ? nearSite.kind === "treasure"
                ? L(lang, "افتح صندوق الكنز", "Open the treasure chest")
                : L(lang, `صوّر ${nearSite.ar}`, `Photograph ${nearSite.en}`)
              : L(lang, "صوّر (قرّب من موقع)", "Photograph (approach a site)")}
          </button>
        </div>
        <button type="button" disabled={d.surfaced}
          onClick={() => { setTargetDepth(0); setSailing(false); }}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink disabled:opacity-40">
          <ArrowUpFromLine className="h-4 w-4" /> {L(lang, "اطلع للسطح واخلص الغوصة", "Surface and end the dive")}
        </button>
        <button type="button" onClick={restart}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "غوصة جديدة", "New dive")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Gauge className="h-3.5 w-3.5 text-accent" />
          {L(lang, "المواقع على أعماق مختلفة: شعاب ٣٠م، سلحفاة ٥٥م، قرش حوت ٨٠م، حطام ١٣٠م، ثقب أزرق ١٩٠م. كل ما تعمق، الأكسجين والضغط يزيدوا خطر.",
            "Sites sit at different depths: reef 30 m, turtle 55 m, whale shark 80 m, wreck 130 m, Blue Hole 190 m. Deeper means faster oxygen use and more pressure.")}
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
