// مكافحة وباء في مدينة — epidemic control in a city.
// (Wow queue #11 of 14, 2026-12-11.) A real SIR epidemic model
// over a city of 100,000: every week infections spread by an
// effective R you control with closures, masks & awareness, testing
// & isolation, and vaccination — each measure costs economy and
// public patience, hospitals have a capacity that must not break,
// and the district map and epidemic curve react live. Six learn
// cards, six challenges, 8-question final quiz (kind "epidemic"),
// badge «حامي المدينة».
import { useState } from "react";
import {
  Biohazard, HeartPulse, Megaphone, Play, RotateCcw, ShieldCheck, Syringe,
} from "lucide-react";
import {
  ChipRow, L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const POP = 100000;
const HOSPITAL_CAP = 900; // severe cases the hospitals can hold
interface City {
  week: number; s: number; i: number; r: number; d: number;
  vaccinated: number; economy: number; patience: number;
  peakSevere: number; log: string; history: number[]; over: boolean;
}
const freshCity = (): City => ({
  week: 1, s: POP - 120, i: 120, r: 0, d: 0,
  vaccinated: 0, economy: 100, patience: 100,
  peakSevere: 0, log: "", history: [120], over: false,
});
const STATE_KEY = "emtehanak-epidemic-v1";
function loadCity(): City {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return freshCity();
    const p = JSON.parse(raw) as City;
    if (typeof p.week !== "number") return freshCity();
    return { ...freshCity(), ...p };
  } catch { return freshCity(); }
}
type Measure = "none" | "light" | "strong";
const MEASURES: Record<Measure, { ar: string; en: string; betaCut: number; econ: number; patience: number }> = {
  none: { ar: "من غير إغلاق", en: "No closures", betaCut: 0, econ: 3, patience: 4 },
  light: { ar: "إغلاق جزئي (مدارس وفعاليات)", en: "Partial closures (schools & events)", betaCut: 0.32, econ: -4, patience: -5 },
  strong: { ar: "إغلاق شامل", en: "Full lockdown", betaCut: 0.58, econ: -9, patience: -11 },
};

const LEARN: LearnCard[] = [
  { ar: "رقم التكاثر R", en: "The reproduction number R",
    bAr: "R يعني كل مصاب بيعدي كام شخص في المتوسط. لو R أكبر من ١ الوباء بيكبر، ولو أقل من ١ بيصغر ويموت تدريجيًا. كل إجراءات المكافحة هدفها تنزّل R تحت الواحد.",
    bEn: "R is how many people each case infects on average. Above 1 the epidemic grows; below 1 it shrinks and dies out. Every control measure aims to push R under one." },
  { ar: "تسطيح المنحنى", en: "Flattening the curve",
    bAr: "حتى لو عدد الإصابات الكلي ثابت، توزيعها على وقت أطول بيمنع المستشفيات من الانهيار. الذروة الحادة تعني مرضى من غير سرير ولا أكسجين، ووفيات كان ممكن تتفادى.",
    bEn: "Even with the same total cases, spreading them over more time stops hospitals collapsing. A sharp peak means patients without beds or oxygen, and preventable deaths." },
  { ar: "مناعة القطيع والتطعيم", en: "Herd immunity and vaccination",
    bAr: "لما نسبة كفاية من الناس تبقى عندها مناعة (بتطعيم أو إصابة سابقة)، الفيروس بيلاقي طرق مسدودة وانتشاره بيبطأ حتى لحماية اللي مش قادرين يتطعموا. النسبة المطلوبة بتتوقف على سرعة انتشار المرض.",
    bEn: "When enough people are immune (by vaccination or past infection), the virus hits dead ends and spread slows, protecting even those who cannot be vaccinated. The needed share depends on how fast the disease spreads." },
  { ar: "الفحص والعزل", en: "Testing and isolation",
    bAr: "اكتشاف المصاب بدري وعزله بيقطع سلسلة العدوى قبل ما ينقل لغيره. من غير فحص، المصابين من غير أعراض بينشروا المرض وهم مش عارفين — عشان كده الفحص الواسع سلاح أساسي.",
    bEn: "Finding cases early and isolating them cuts the chain before they infect others. Without testing, symptom-free carriers spread disease unknowingly — which is why wide testing is a core weapon." },
  { ar: "الكمامات والتهوية", en: "Masks and ventilation",
    bAr: "أمراض الجهاز التنفسي بتنتقل برذاذ النفس، خصوصًا في الأماكن المغلقة المزدحمة. الكمامة والتهوية والمسافة بيقللوا كمية الفيروس اللي بتوصل للآخرين، وبيشتغلوا أحسن مع بعض.",
    bEn: "Respiratory diseases spread through breath droplets, especially in crowded indoor spaces. Masks, ventilation and distance reduce the virus reaching others, and work best combined." },
  { ar: "توازن الصحة والاقتصاد", en: "Health–economy balance",
    bAr: "الإغلاق بيحمي الأرواح بس بيكلف وظائف ودخل وصبر الناس. إدارة الوباء الحكيمة بتستخدم أخف إجراءات فعالة، وبتدعم المتضررين، وبتشرح للناس بوضوح عشان يتعاونوا.",
    bEn: "Closures protect lives but cost jobs, income and public patience. Wise epidemic management uses the lightest effective measures, supports those harmed, and explains clearly so people cooperate." },
];
const QUIZ: QuizQ[] = [
  { qAr: "لو R = ٢، ده معناه إيه؟", qEn: "If R = 2, what does it mean?",
    optsAr: ["كل مصاب بيعدي شخصين في المتوسط", "المرض بيختفي", "شخصين بس مصابين", "التطعيم خلص"], optsEn: ["Each case infects two people on average", "The disease vanishes", "Only two people are infected", "Vaccination is done"],
    answer: 0, whyAr: "R أكبر من ١ يعني الوباء بيكبر بسرعة.", whyEn: "R above 1 means the epidemic grows fast." },
  { qAr: "الوباء بيبدأ يموت لما R يبقى…", qEn: "An epidemic starts dying when R is…",
    optsAr: ["أكبر من ٢", "أقل من ١", "يساوي ١٠", "صفر من أول يوم"], optsEn: ["Above 2", "Below 1", "Equal to 10", "Zero from day one"],
    answer: 1, whyAr: "كل مصاب بيعدي أقل من شخص، فالأعداد بتقل جيل بعد جيل.", whyEn: "Each case infects under one person, so numbers fall generation by generation." },
  { qAr: "تسطيح المنحنى هدفه الأساسي؟", qEn: "The main goal of flattening the curve?",
    optsAr: ["منع المستشفيات من الانهيار", "إخفاء الأرقام", "تسريع الانتشار", "إلغاء التطعيم"], optsEn: ["Preventing hospital collapse", "Hiding numbers", "Speeding spread", "Cancelling vaccination"],
    answer: 0, whyAr: "توزيع الحالات على وقت أطول بيحافظ على سرير لكل مريض.", whyEn: "Spreading cases over time keeps a bed for every patient." },
  { qAr: "مناعة القطيع بتحمي مين؟", qEn: "Who does herd immunity protect?",
    optsAr: ["المتطعمين بس", "المجتمع كله ومنهم اللي مش قادر يتطعم", "الأطباء بس", "محدش"], optsEn: ["Only the vaccinated", "The whole community, including those who cannot vaccinate", "Only doctors", "Nobody"],
    answer: 1, whyAr: "الفيروس بيلاقي طرق مسدودة فانتشاره بيبطأ على الكل.", whyEn: "The virus hits dead ends, slowing spread for everyone." },
  { qAr: "ليه الفحص الواسع مهم؟", qEn: "Why is wide testing important?",
    optsAr: ["للزينة", "اكتشاف المصابين من غير أعراض وعزلهم بدري", "بيعالج المرض", "بيغني عن الكمامات دايمًا"], optsEn: ["For show", "Finding symptom-free cases and isolating them early", "It cures the disease", "It always replaces masks"],
    answer: 1, whyAr: "قطع سلسلة العدوى قبل الانتشار الصامت.", whyEn: "Cutting the chain before silent spread." },
  { qAr: "أخطر أماكن انتشار أمراض التنفس؟", qEn: "The riskiest places for respiratory spread?",
    optsAr: ["الهواء الطلق", "الأماكن المغلقة المزدحمة ضعيفة التهوية", "الشواطئ الفاضية", "الجبال"], optsEn: ["Open air", "Crowded, poorly ventilated indoor spaces", "Empty beaches", "Mountains"],
    answer: 1, whyAr: "رذاذ النفس بيتراكم في الهواء المغلق.", whyEn: "Breath droplets accumulate in enclosed air." },
  { qAr: "الإغلاق الشامل تكلفته إيه؟", qEn: "What does a full lockdown cost?",
    optsAr: ["مفيش تكلفة", "وظائف ودخل وصبر المجتمع", "بيزود الاقتصاد فورًا", "بيقضي على كل الأمراض"], optsEn: ["Nothing", "Jobs, income and public patience", "Instantly boosts the economy", "Ends all diseases"],
    answer: 1, whyAr: "عشان كده بيستخدم بحذر ومع دعم للمتضررين.", whyEn: "Which is why it is used carefully with support for those harmed." },
  { qAr: "أنفع مزيج لمكافحة وباء تنفسي؟", qEn: "The most effective mix against a respiratory epidemic?",
    optsAr: ["إجراء واحد بس", "تطعيم وفحص وعزل وكمامات وتهوية معًا", "تجاهل كامل", "إغلاق دائم"], optsEn: ["One measure only", "Vaccination, testing, isolation, masks and ventilation together", "Complete ignoring", "Permanent lockdown"],
    answer: 1, whyAr: "طبقات الحماية بتكمل بعضها وكل طبقة بتنزّل R.", whyEn: "Layers of protection complement each other, each lowering R." },
];

export function EpidemicControlScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-epidemic-v1");
  const [city, setCity] = useState<City>(() => loadCity());
  const [measure, setMeasure] = useState<Measure>("light");
  const [masks, setMasks] = useState(50); // awareness %
  const [testing, setTesting] = useState(40);
  const [vaccination, setVaccination] = useState(30); // weekly effort

  const R0 = 2.6;
  const betaCut = MEASURES[measure].betaCut + masks / 100 * 0.22 + testing / 100 * 0.2;
  const effectiveR = Math.max(0.15, R0 * (1 - Math.min(0.88, betaCut))
    * (city.s / POP));
  const severe = Math.round(city.i * 0.06);
  const vaccPct = Math.round((city.vaccinated / POP) * 100);

  const save = (c: City) => {
    setCity(c);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(c)); } catch { /* private mode */ }
  };

  const advanceWeek = () => {
    if (city.over) return;
    const c: City = { ...city, history: [...city.history] };
    // Vaccination moves S -> R (immune)
    const newVacc = Math.min(c.s, Math.round(vaccination * 55));
    c.s -= newVacc; c.r += newVacc; c.vaccinated += newVacc;
    // SIR step (one week, infectious period ~1 week)
    const cut = Math.min(0.88, MEASURES[measure].betaCut + masks / 100 * 0.22
      + testing / 100 * 0.2);
    const beta = R0 * (1 - cut);
    const newInfections = Math.min(c.s,
      Math.round(beta * c.i * (c.s / POP) * (0.9 + Math.random() * 0.2)));
    const severeNow = Math.round(c.i * 0.06);
    const overflow = Math.max(0, severeNow - HOSPITAL_CAP);
    const deathRate = overflow > 0 ? 0.02 + overflow / 20000 : 0.008;
    const deaths = Math.min(c.i, Math.round(c.i * deathRate));
    const recovered = Math.max(0, c.i - deaths);
    c.s -= newInfections;
    c.i = newInfections;
    c.r += recovered;
    c.d += deaths;
    c.peakSevere = Math.max(c.peakSevere, severeNow);
    c.economy = Math.max(5, Math.min(115, c.economy + MEASURES[measure].econ
      - Math.round(vaccination / 25) - Math.round(testing / 30)));
    c.patience = Math.max(5, Math.min(100, c.patience + MEASURES[measure].patience
      + (deaths > 60 ? -6 : deaths < 10 ? 3 : 0)));
    if (c.patience < 30) {
      c.i = Math.round(c.i * 1.18);
    }
    c.week += 1;
    c.history = [...c.history, c.i].slice(-26);
    const notes: string[] = [];
    notes.push(L(lang,
      `إصابات جديدة الأسبوع ده: ${fmtNum(lang, newInfections)} · وفيات: ${fmtNum(lang, deaths)} · حالات خطيرة: ${fmtNum(lang, severeNow)}`,
      `New infections this week: ${fmtNum(lang, newInfections)} · deaths: ${deaths} · severe cases: ${severeNow}`));
    if (overflow > 0) notes.push(L(lang,
      "المستشفيات فوق طاقتها! الوفيات بتزيد — سطّح المنحنى فورًا.",
      "Hospitals over capacity! Deaths are rising — flatten the curve now."));
    if (c.patience < 30) notes.push(L(lang,
      "صبر الناس خلص والالتزام وقع، فالانتشار زاد.", "Public patience ran out and compliance fell, so spread rose."));
    if (c.i < 25 && c.week > 4) {
      c.over = true;
      mark("ended");
      notes.push(L(lang, "الوباء انتهى عمليًا في مدينتك!", "The epidemic is effectively over in your city!"));
    }
    c.log = notes.join(" ");
    save(c);
    if (c.vaccinated >= POP * 0.7) mark("vacc70");
    if (c.over && c.d <= 400) mark("lowdeaths");
    if (c.over && c.peakSevere <= HOSPITAL_CAP) mark("flattened");
  };

  const challenges = [
    flagChallenge("ended", "أنهِ الوباء في مدينتك (إصابات نشطة أقل من ٢٥)", "End the epidemic in your city (under 25 active cases)"),
    flagChallenge("lowdeaths", "أنهِ الوباء بوفيات ٤٠٠ أو أقل", "End the epidemic with 400 deaths or fewer"),
    flagChallenge("flattened", "سطّح المنحنى: ذروة الحالات الخطيرة تحت طاقة المستشفيات", "Flatten the curve: peak severe cases under hospital capacity"),
    flagChallenge("vacc70", "طعّم ٧٠٪ من سكان المدينة", "Vaccinate 70% of the city's population"),
    learnChallenge, quizChallenge,
  ];

  const histMax = Math.max(...city.history, HOSPITAL_CAP / 0.06 * 0.2, 1);
  const districts = Array.from({ length: 12 }, (_, i) => {
    const seed = Math.sin(i * 37.7 + city.week * 0.7) * 0.5 + 0.5;
    const density = Math.min(1, (city.i / POP) * 14 * (0.45 + seed));
    return density;
  });

  return (
    <WowScreenShell {...props}
      titleAr="مكافحة وباء في مدينة" titleEn="Epidemic Control"
      icon={<Biohazard className="h-5 w-5" />}
      introAr="وباء بيضرب مدينة ١٠٠ ألف نسمة وإنت مسؤول الصحة: نموذج انتشار حقيقي (SIR) بيتحرك أسبوع بأسبوع، وقراراتك — إغلاق وكمامات وتوعية وفحص وعزل وتطعيم — بتنزّل رقم التكاثر R وبتكلف الاقتصاد وصبر الناس. حافظ على المستشفيات من الانهيار وقلّل الوفيات. خلّص التحديات الستة واكسب شارة «حامي المدينة»."
      introEn="An epidemic hits a city of 100,000 and you are its health chief: a real SIR spread model moves week by week, and your decisions — closures, masks and awareness, testing and isolation, vaccination — push R down while costing economy and public patience. Keep hospitals from collapsing and minimise deaths. Finish all six challenges and earn the “City Guardian” badge."
      badgeAr="حامي المدينة" badgeEn="City Guardian"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="epidemic"
      quizIntroAr="٨ أسئلة عن رقم R وتسطيح المنحنى ومناعة القطيع والفحص — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on R, flattening the curve, herd immunity and testing — every correct answer earns 2 real account points."
      footnoteAr="نموذج SIR تبسيط تعليمي لديناميكيات أوبئة حقيقية؛ القرارات الصحية الحقيقية بتتبني على بيانات وخبراء وصحة عامة، مش لعبة."
      footnoteEn="The SIR model is a teaching simplification of real epidemic dynamics; real health decisions rest on data, experts and public health, not a game.">
      <StationShell icon={<HeartPulse className="h-5 w-5" />}
        title={L(lang, `المدينة — الأسبوع ${fmtNum(lang, city.week)}`,
          `The City — Week ${city.week}`)}>
        <div className="mt-3 grid grid-cols-4 gap-1.5" role="img"
          aria-label={L(lang, "خريطة أحياء المدينة وكثافة الإصابة", "City districts infection map")}>
          {districts.map((d, i) => (
            <div key={i} className="flex aspect-[4/3] items-center justify-center rounded-xl text-[10px] font-black"
              style={{
                background: `rgba(201,58,58,${0.08 + d * 0.82})`,
                color: d > 0.45 ? "#fff" : "var(--dim)",
              }}>
              {fmtNum(lang, i + 1)}
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-center text-[11px] font-bold text-dim">
          {L(lang, "أحياء المدينة — الأحمر الأقوى يعني إصابات أكتر",
            "City districts — stronger red means more infections")}
        </p>
        <svg viewBox="0 0 400 110" className="mt-2 block w-full" role="img"
          aria-label={L(lang, "منحنى الإصابات النشطة", "Active infections curve")}>
          <line x1="8" y1={100 - (HOSPITAL_CAP / 0.06 / histMax) * 88}
            x2="392" y2={100 - (HOSPITAL_CAP / 0.06 / histMax) * 88}
            stroke="var(--bad)" strokeWidth="1.6" strokeDasharray="5 4" />
          <text x="392" y={94 - (HOSPITAL_CAP / 0.06 / histMax) * 88}
            textAnchor="end" fontSize="10.5" fontWeight="800" fill="var(--bad)">
            {L(lang, "طاقة المستشفيات", "Hospital capacity")}
          </text>
          <polyline fill="none" stroke="#c93a3a" strokeWidth="3" strokeLinejoin="round"
            points={city.history.map((v, i) =>
              `${14 + (i / Math.max(1, city.history.length - 1)) * 372},${100 - (v / histMax) * 88}`).join(" ")} />
        </svg>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatCard label={L(lang, "إصابات نشطة", "Active cases")} value={fmtNum(lang, city.i)}
            color="var(--bad)" />
          <StatCard label={L(lang, "حالات خطيرة", "Severe cases")}
            value={`${fmtNum(lang, severe)}/${fmtNum(lang, HOSPITAL_CAP)}`}
            color={severe > HOSPITAL_CAP ? "var(--bad)" : "var(--gold)"} />
          <StatCard label={L(lang, "وفيات", "Deaths")} value={fmtNum(lang, city.d)} />
          <StatCard label={L(lang, "R الفعّال", "Effective R")} value={fmt1(lang, effectiveR)}
            color={effectiveR < 1 ? "var(--good)" : "var(--bad)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "نسبة التطعيم", "Vaccination coverage")}
            pct={vaccPct} color="var(--good)"
            right={`${fmtNum(lang, vaccPct)}${lang === "ar" ? "٪" : "%"}`} />
          <Meter label={L(lang, "الاقتصاد", "Economy")} pct={city.economy}
            color="var(--gold)" right={`${fmtNum(lang, city.economy)}${lang === "ar" ? "٪" : "%"}`} />
          <Meter label={L(lang, "صبر الناس والتزامهم", "Public patience & compliance")}
            pct={city.patience} color="var(--accent)"
            right={`${fmtNum(lang, city.patience)}${lang === "ar" ? "٪" : "%"}`} />
        </div>
        {city.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {city.log}
          </p>
        )}
      </StationShell>

      <StationShell icon={<ShieldCheck className="h-5 w-5" />}
        title={L(lang, "قرارات المكافحة الأسبوع ده", "This Week's Control Decisions")}>
        <p className="mt-2.5 text-xs font-bold text-dim">{L(lang, "الإغلاق", "Closures")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={measure} set={setMeasure}
            ariaLabel={L(lang, "الإغلاق", "Closures")}
            options={(Object.keys(MEASURES) as Measure[]).map((id) => ({
              id, ar: MEASURES[id].ar, en: MEASURES[id].en }))} />
        </div>
        <div className="mt-4 grid gap-4">
          <SliderRow label={L(lang, "كمامات وتوعية وتهوية", "Masks, awareness & ventilation")}
            value={`${fmtNum(lang, masks)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={100} step={10} val={masks} set={setMasks}
            ariaLabel={L(lang, "الكمامات والتوعية", "Masks and awareness")} />
          <SliderRow label={L(lang, "فحص وعزل المصابين", "Testing & isolation")}
            value={`${fmtNum(lang, testing)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={100} step={10} val={testing} set={setTesting}
            ariaLabel={L(lang, "الفحص والعزل", "Testing and isolation")} />
          <SliderRow label={L(lang, "حملة التطعيم الأسبوعية", "Weekly vaccination drive")}
            value={`${fmtNum(lang, vaccination)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={100} step={10} val={vaccination} set={setVaccination}
            ariaLabel={L(lang, "حملة التطعيم", "Vaccination drive")} />
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Syringe className="h-3.5 w-3.5 text-accent" />
          {L(lang,
            `بقراراتك دي R الفعّال حوالي ${fmt1(lang, effectiveR)} — ${effectiveR < 1 ? "الوباء بيصغر، كمّل!" : "الوباء لسه بيكبر، شدّد الإجراءات أو طعّم أسرع."}`,
            `With these decisions effective R is about ${effectiveR.toFixed(1)} — ${effectiveR < 1 ? "the epidemic is shrinking, keep going!" : "still growing; tighten measures or vaccinate faster."}`)}
          <Megaphone className="h-3.5 w-3.5 text-accent" />
        </p>
        <button type="button" disabled={city.over} onClick={advanceWeek}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Play className="h-5 w-5" />
          {city.over
            ? L(lang, "الوباء انتهى — مبروك يا حامي المدينة", "Epidemic over — well done, City Guardian")
            : L(lang, "نفّذ قرارات الأسبوع", "Apply this week's decisions")}
        </button>
        <button type="button" onClick={() => save(freshCity())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "مدينة جديدة ووباء جديد", "New city, new epidemic")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
