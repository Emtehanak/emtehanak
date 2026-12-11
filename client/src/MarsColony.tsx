// بناء مستعمرة على المريخ — Mars colony builder.
// (Wow queue #8 of 14, 2026-12-11.) Land a crew on Mars and keep
// them alive sol by sol: build solar arrays, oxygen generators,
// water recyclers, greenhouses and habitats; every module produces
// and consumes real resource flows (energy, oxygen, water, food),
// dust storms cut solar power, breakdowns hit modules, supply ships
// arrive from Earth, and the colony grows when life is stable.
// Six learn cards, six challenges, 8-question final quiz
// (kind "mars"), badge «قائد مستعمرة المريخ».
import { useState } from "react";
import {
  Battery, Droplet, Factory, Leaf, Orbit, Play, RotateCcw, Users, Wind,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type ModuleId = "solar" | "oxygen" | "water" | "greenhouse" | "habitat";
const MODULES: Record<ModuleId, {
  ar: string; en: string; cost: number; glyph: string;
  descAr: string; descEn: string;
}> = {
  solar: { ar: "ألواح شمسية", en: "Solar arrays", cost: 30, glyph: "☀",
    descAr: "+٤٠ طاقة/يوم مريخي (أقل في العواصف)", descEn: "+40 energy/sol (less in storms)" },
  oxygen: { ar: "مولّد أكسجين", en: "Oxygen generator", cost: 35, glyph: "O₂",
    descAr: "+٣٠ أكسجين، −١٥ طاقة", descEn: "+30 oxygen, −15 energy" },
  water: { ar: "معالج ماء وجليد", en: "Water & ice processor", cost: 35, glyph: "💧",
    descAr: "+٣٠ ماء، −١٢ طاقة", descEn: "+30 water, −12 energy" },
  greenhouse: { ar: "صوبة زراعية", en: "Greenhouse", cost: 40, glyph: "🌱",
    descAr: "+٢٨ غذاء، −١٠ طاقة، −٨ ماء", descEn: "+28 food, −10 energy, −8 water" },
  habitat: { ar: "وحدة سكن", en: "Habitat module", cost: 45, glyph: "⌂",
    descAr: "سكن +٨ مستعمرين، −٨ طاقة", descEn: "Housing +8 colonists, −8 energy" },
};
interface Colony {
  sol: number; pop: number; credits: number;
  oxygen: number; water: number; food: number; energyStore: number;
  modules: Record<ModuleId, number>; log: string; stormsSurvived: number;
}
const freshColony = (): Colony => ({
  sol: 1, pop: 6, credits: 120,
  oxygen: 120, water: 110, food: 100, energyStore: 60,
  modules: { solar: 2, oxygen: 1, water: 1, greenhouse: 1, habitat: 1 },
  log: "", stormsSurvived: 0,
});
const STATE_KEY = "emtehanak-mars-v1";
function loadColony(): Colony {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return freshColony();
    const p = JSON.parse(raw) as Colony;
    if (!p.modules || typeof p.sol !== "number") return freshColony();
    return { ...freshColony(), ...p };
  } catch { return freshColony(); }
}

const LEARN: LearnCard[] = [
  { ar: "يوم المريخ (سول)", en: "A Martian day (sol)",
    bAr: "يوم المريخ اسمه «سول» وطوله ٢٤ ساعة و٣٧ دقيقة — أطول من يوم الأرض بحوالي ٤٠ دقيقة. والسنة المريخية ٦٨٧ يوم أرضي، فالفصول أطول بكتير.",
    bEn: "A Martian day is called a sol and lasts 24 hours 37 minutes — about 40 minutes longer than Earth's day. A Martian year is 687 Earth days, so seasons are far longer." },
  { ar: "هوا المريخ", en: "Mars' air",
    bAr: "غلاف المريخ الجوي رقيق جدًا (أقل من ١٪ من ضغط الأرض) ومعظمه ثاني أكسيد كربون، فمفيش تنفس من غير بدلة. أجهزة زي MOXIE على مركبة بيرسيفيرانس أثبتت إننا نقدر نصنع أكسجين من هوا المريخ نفسه.",
    bEn: "Mars' atmosphere is extremely thin (under 1% of Earth's pressure) and mostly carbon dioxide, so no breathing without a suit. Devices like MOXIE on Perseverance proved we can make oxygen from Martian air itself." },
  { ar: "الماء على المريخ", en: "Water on Mars",
    bAr: "الماء السائل مش مستقر على سطح المريخ دلوقتي، لكن فيه جليد ماء في القطبين وتحت السطح. المستعمرة هتذوّب الجليد وتنقّي الماء وتعيد تدوير كل نقطة — حتى رطوبة النفس والعرق.",
    bEn: "Liquid water is not stable on Mars' surface today, but water ice exists at the poles and underground. A colony would melt ice, purify water and recycle every drop — even breath and sweat moisture." },
  { ar: "الجاذبية والإشعاع", en: "Gravity and radiation",
    bAr: "جاذبية المريخ ٣٨٪ من جاذبية الأرض: هتنط أعلى وتحمل أكتر، بس عضلاتك وعظمك بيضعفوا مع الوقت من غير تمرين. وغياب مجال مغناطيسي قوي بيعرّض المستعمرين لإشعاع فضائي خطير.",
    bEn: "Mars gravity is 38% of Earth's: you jump higher and carry more, but muscles and bones weaken over time without exercise. And with no strong magnetic field, colonists face dangerous space radiation." },
  { ar: "العواصف الترابية", en: "Dust storms",
    bAr: "عواصف المريخ الترابية ممكن تغطي الكوكب كله لأسابيع وتحجب الشمس عن الألواح الشمسية — ده اللي أنهى مهمة المركبة أوبورتيونيتي سنة ٢٠١٨ بعد ١٥ سنة شغل.",
    bEn: "Martian dust storms can cover the whole planet for weeks and block sunlight from solar panels — that is what ended the Opportunity rover's mission in 2018 after 15 years of work." },
  { ar: "تأخير الاتصال", en: "Communication delay",
    bAr: "إشارة الراديو بين الأرض والمريخ بتاخد من ٣ لـ٢٢ دقيقة حسب المسافة، فمفيش مكالمة مباشرة ولا تحكم لحظي. المستعمرون لازم يقرروا بنفسهم في الطوارئ — استقلالية كاملة تقريبًا.",
    bEn: "Radio signals between Earth and Mars take 3 to 22 minutes depending on distance, so no live calls or real-time control. Colonists must decide emergencies themselves — near-total independence." },
];
const QUIZ: QuizQ[] = [
  { qAr: "يوم المريخ (سول) طوله قد إيه؟", qEn: "How long is a Martian sol?",
    optsAr: ["١٢ ساعة", "٢٤ ساعة و٣٧ دقيقة", "٤٨ ساعة", "سنة"], optsEn: ["12 hours", "24 hours 37 minutes", "48 hours", "A year"],
    answer: 1, whyAr: "أطول من يوم الأرض بحوالي ٤٠ دقيقة.", whyEn: "About 40 minutes longer than an Earth day." },
  { qAr: "هوا المريخ معظمه إيه؟", qEn: "Mars' air is mostly what?",
    optsAr: ["أكسجين", "نيتروجين", "ثاني أكسيد كربون", "هيليوم"], optsEn: ["Oxygen", "Nitrogen", "Carbon dioxide", "Helium"],
    answer: 2, whyAr: "حوالي ٩٥٪ ثاني أكسيد كربون وضغطه أقل من ١٪ من الأرض.", whyEn: "About 95% CO2 at under 1% of Earth's pressure." },
  { qAr: "جاذبية المريخ مقارنة بالأرض؟", qEn: "Mars gravity compared with Earth?",
    optsAr: ["نفسها", "٣٨٪ منها", "ضعفها", "صفر"], optsEn: ["The same", "38% of it", "Double", "Zero"],
    answer: 1, whyAr: "هتحس إن وزنك أقل من نص وزنك على الأرض.", whyEn: "You would feel under half your Earth weight." },
  { qAr: "الماء على المريخ موجود أساسًا في صورة…", qEn: "Water on Mars exists mainly as…",
    optsAr: ["أنهار جارية", "جليد في القطبين وتحت السطح", "مطر يومي", "محيطات"], optsEn: ["Flowing rivers", "Ice at the poles and underground", "Daily rain", "Oceans"],
    answer: 1, whyAr: "الماء السائل مش مستقر على السطح حاليًا.", whyEn: "Liquid water is not stable on the surface today." },
  { qAr: "أكبر خطر على الألواح الشمسية في المريخ؟", qEn: "The biggest threat to solar panels on Mars?",
    optsAr: ["المطر", "العواصف الترابية", "الطيور", "الفيضانات"], optsEn: ["Rain", "Dust storms", "Birds", "Floods"],
    answer: 1, whyAr: "عاصفة ٢٠١٨ غطت الكوكب وأنهت مهمة أوبورتيونيتي.", whyEn: "The 2018 storm covered the planet and ended Opportunity." },
  { qAr: "إشارة الراديو للأرض بتاخد…", qEn: "A radio signal to Earth takes…",
    optsAr: ["ثانية", "من ٣ لـ٢٢ دقيقة", "يوم كامل", "شهر"], optsEn: ["One second", "3 to 22 minutes", "A full day", "A month"],
    answer: 1, whyAr: "حسب مسافة الكوكبين، فمفيش تحكم لحظي من الأرض.", whyEn: "Depending on distance, so no real-time control from Earth." },
  { qAr: "جهاز MOXIE أثبت إيه؟", qEn: "What did the MOXIE device prove?",
    optsAr: ["صنع أكسجين من هوا المريخ", "الزراعة في التراب", "الطيران", "حفر آبار"], optsEn: ["Making oxygen from Martian air", "Farming in soil", "Flying", "Drilling wells"],
    answer: 0, whyAr: "حوّل ثاني أكسيد كربون المريخ لأكسجين على مركبة بيرسيفيرانس.", whyEn: "It turned Martian CO2 into oxygen aboard Perseverance." },
  { qAr: "ليه المستعمرة لازم تعيد تدوير الماء؟", qEn: "Why must a colony recycle water?",
    optsAr: ["للتسلية", "لأن إمداد الأرض بعيد وغالي والماء المحلي محدود", "الماء بيبوظ بسرعة", "قانون فضائي"], optsEn: ["For fun", "Earth supply is far and costly, local water is limited", "Water spoils fast", "Space law"],
    answer: 1, whyAr: "كل نقطة ماء على المريخ أغلى من الدهب عمليًا.", whyEn: "Every drop of water on Mars is practically worth more than gold." },
];

export function MarsColonyScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-mars-v1");
  const [colony, setColony] = useState<Colony>(() => loadColony());
  const [storm, setStorm] = useState(false);

  const housing = colony.modules.habitat * 8;
  const energyGen = colony.modules.solar * (storm ? 14 : 40);
  const energyUse = colony.modules.oxygen * 15 + colony.modules.water * 12
    + colony.modules.greenhouse * 10 + colony.modules.habitat * 8 + colony.pop;
  const oxygenProd = colony.modules.oxygen * 30;
  const oxygenUse = colony.pop * 3;
  const waterProd = colony.modules.water * 30;
  const waterUse = colony.pop * 2.5 + colony.modules.greenhouse * 8;
  const foodProd = colony.modules.greenhouse * 28;
  const foodUse = colony.pop * 3;
  const selfSufficient = oxygenProd >= oxygenUse && waterProd >= waterUse
    && foodProd >= foodUse && energyGen >= energyUse;

  const save = (c: Colony) => {
    setColony(c);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(c)); } catch { /* private mode */ }
  };
  const build = (id: ModuleId) => {
    const cost = MODULES[id].cost;
    if (colony.credits < cost) return;
    const modules = { ...colony.modules, [id]: colony.modules[id] + 1 };
    save({ ...colony, credits: colony.credits - cost, modules,
      log: L(lang, `اتبنت وحدة «${MODULES[id].ar}» جديدة.`,
        `Built a new ${MODULES[id].en}.`) });
    if (Object.values(modules).reduce((a, b) => a + b, 0) >= 10) mark("built10");
  };

  const advanceSol = () => {
    const c = { ...colony, modules: { ...colony.modules } };
    const notes: string[] = [];
    const gen = c.modules.solar * (storm ? 14 : 40);
    const use = c.modules.oxygen * 15 + c.modules.water * 12
      + c.modules.greenhouse * 10 + c.modules.habitat * 8 + c.pop;
    c.energyStore = Math.max(0, Math.min(220, c.energyStore + gen - use));
    const powered = c.energyStore > 0 || gen >= use;
    const eff = powered ? 1 : 0.45;
    if (!powered) notes.push(L(lang, "الطاقة خلصت! الأنظمة شغالة بنص كفاءة.",
      "Power ran out! Systems at half efficiency."));
    c.oxygen = Math.max(0, c.oxygen + (c.modules.oxygen * 30 - c.pop * 3) * eff);
    c.water = Math.max(0, c.water + (c.modules.water * 30 - c.pop * 2.5
      - c.modules.greenhouse * 8) * eff);
    c.food = Math.max(0, c.food + (c.modules.greenhouse * 28 - c.pop * 3) * eff);
    // Hardship or growth
    const crisis = c.oxygen <= 5 || c.water <= 5 || c.food <= 5;
    if (crisis) {
      c.pop = Math.max(2, c.pop - 1);
      notes.push(L(lang, "أزمة موارد! مستعمر تعب واضطرينا نقلل الاستهلاك — ابنِ وحدات إنتاج بسرعة.",
        "Resource crisis! A colonist fell ill — build production modules fast."));
    } else if (c.pop < housing && c.food > 60 && c.oxygen > 60 && Math.random() < 0.55) {
      c.pop += 1;
      notes.push(L(lang, "مستعمر جديد انضم من سفينة الإمداد!", "A new colonist joined from the supply ship!"));
    }
    // Supply ship every 6 sols
    if (c.sol % 6 === 0) {
      c.credits += 70; c.food += 35; c.water += 25;
      notes.push(L(lang, "سفينة إمداد من الأرض وصلت: +٧٠ رصيد وغذاء وماء.",
        "Earth supply ship arrived: +70 credits, food and water."));
    }
    // Breakdown
    if (Math.random() < 0.16) {
      const ids = (Object.keys(c.modules) as ModuleId[])
        .filter((id) => id !== "habitat" && c.modules[id] > 1);
      const hit = ids[Math.floor(Math.random() * ids.length)];
      if (hit) {
        c.modules[hit] -= 1;
        notes.push(L(lang, `عطل! وحدة «${MODULES[hit].ar}» خرجت من الخدمة.`,
          `Breakdown! A ${MODULES[hit].en} went offline.`));
      }
    }
    if (storm) {
      c.stormsSurvived += 1;
      mark("storm");
      notes.push(L(lang, "عدّت العاصفة الترابية والمستعمرة صامدة.", "The dust storm passed; the colony stands."));
    }
    c.sol += 1;
    c.log = notes.join(" ") || L(lang, `سول هادئ على المريخ. السكان ${fmtNum(lang, c.pop)}.`,
      `A quiet sol on Mars. Population ${c.pop}.`);
    save(c);
    if (c.pop >= 20) mark("pop20");
    if (selfSufficient && !crisis) mark("self");
    setStorm(Math.random() < 0.22);
  };

  const resourceMeter = (label: string, value: number, prod: number, use: number, color: string) => (
    <Meter label={label} pct={Math.min(100, value / 2.2)} color={color}
      right={`${fmtNum(lang, value)} · ${prod - use >= 0 ? "+" : ""}${fmtNum(lang, prod - use)}/${L(lang, "سول", "sol")}`} />
  );

  const challenges = [
    flagChallenge("pop20", "كبّر المستعمرة لـ٢٠ مستعمرًا أو أكثر", "Grow the colony to 20 colonists or more"),
    flagChallenge("storm", "عدّي عاصفة ترابية والمستعمرة عايشة", "Survive a dust storm with the colony alive"),
    flagChallenge("self", "حقّق اكتفاءً ذاتيًا: إنتاجك يغطي استهلاكك في كل الموارد", "Reach self-sufficiency: production covers consumption in every resource"),
    flagChallenge("built10", "ابنِ ١٠ وحدات في المستعمرة", "Build 10 modules in the colony"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="بناء مستعمرة على المريخ" titleEn="Mars Colony Builder"
      icon={<Orbit className="h-5 w-5" />}
      introAr="هبطت على المريخ مع طاقمك: ابنِ ألواحًا شمسية ومولدات أكسجين ومعالجات ماء وصوبًا زراعية ووحدات سكن، ووازن إنتاج واستهلاك الطاقة والأكسجين والماء والغذاء سول بعد سول — وعواصف ترابية وأعطال وسفن إمداد من الأرض في الطريق. خلّص التحديات الستة واكسب شارة «قائد مستعمرة المريخ»."
      introEn="You landed on Mars with your crew: build solar arrays, oxygen generators, water processors, greenhouses and habitats, and balance production and consumption of energy, oxygen, water and food sol after sol — with dust storms, breakdowns and Earth supply ships on the way. Finish all six challenges and earn the “Mars Colony Commander” badge."
      badgeAr="قائد مستعمرة المريخ" badgeEn="Mars Colony Commander"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="mars"
      quizIntroAr="٨ أسئلة عن السول وهوا المريخ والجاذبية والماء والعواصف — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the sol, Martian air, gravity, water and storms — every correct answer earns 2 real account points."
      footnoteAr="أرقام الإنتاج والاستهلاك تبسيط تعليمي لأنظمة دعم حياة حقيقية؛ حقائق المريخ (السول والجاذبية والغلاف الجوي وتأخير الإشارة) من بيانات ناسا المعروفة."
      footnoteEn="Production and consumption figures are a teaching simplification of real life-support systems; the Mars facts (sol, gravity, atmosphere, signal delay) are established NASA knowledge.">
      <StationShell icon={<Orbit className="h-5 w-5" />}
        title={L(lang, `المستعمرة — سول ${fmtNum(lang, colony.sol)}`,
          `The Colony — Sol ${colony.sol}`)}>
        <svg viewBox="0 0 400 215" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "مستعمرة على سطح المريخ", "Colony on the Martian surface")}>
          <rect x="0" y="0" width="400" height="215" fill={storm ? "#c47b4a" : "#e8a06a"} />
          <circle cx="338" cy="38" r="17" fill="#fff3d6" opacity={storm ? 0.35 : 0.95} />
          <polygon points="0,150 80,105 150,150" fill="#b45f33" />
          <polygon points="250,150 330,98 400,150" fill="#a8552c" />
          <rect x="0" y="148" width="400" height="67" fill="#c96f3d" />
          <ellipse cx="70" cy="185" rx="26" ry="6" fill="#a8552c" />
          <ellipse cx="330" cy="198" rx="34" ry="7" fill="#a8552c" />
          {storm && (
            <g stroke="#8a4a24" strokeWidth="3" opacity="0.55" strokeLinecap="round">
              <path d="M-10 60 Q120 40 260 62 T430 55" fill="none" />
              <path d="M-10 95 Q140 75 280 97 T430 90" fill="none" />
              <path d="M-10 130 Q120 112 260 132 T430 125" fill="none" />
            </g>
          )}
          {/* habitats */}
          {Array.from({ length: Math.min(4, colony.modules.habitat) }).map((_, i) => (
            <g key={`h${i}`}>
              <path d={`M${52 + i * 62} 168 A30 30 0 0 1 ${112 + i * 62} 168 Z`}
                fill="#f4f1ea" stroke="#9b8f7d" strokeWidth="2" />
              <rect x={74 + i * 62} y="146" width="16" height="22" rx="6" fill="#2471a3" />
            </g>
          ))}
          {/* solar */}
          {Array.from({ length: Math.min(5, colony.modules.solar) }).map((_, i) => (
            <g key={`s${i}`} transform={`translate(${268 + (i % 3) * 42} ${158 + Math.floor(i / 3) * 30})`}>
              <rect x="-19" y="-11" width="38" height="22" rx="2" fill="#1d3f6e"
                transform="skewX(-14)" />
              <line x1="-19" y1="0" x2="19" y2="0" stroke="#7ec8e3" strokeWidth="1.4" />
            </g>
          ))}
          {/* greenhouse */}
          {colony.modules.greenhouse > 0 && (
            <g>
              <path d="M18 205 A34 26 0 0 1 86 205 Z" fill="#bfe8c8" opacity="0.85"
                stroke="#2e7d46" strokeWidth="2" />
              <circle cx="38" cy="194" r="8" fill="#2e7d46" />
              <circle cx="58" cy="190" r="10" fill="#35945a" />
              <circle cx="72" cy="196" r="7" fill="#2e7d46" />
            </g>
          )}
          <text x="200" y="26" textAnchor="middle" fontSize="14" fontWeight="900" fill="#5d2c12">
            {storm
              ? L(lang, "⚠ عاصفة ترابية! الطاقة الشمسية ضعيفة", "⚠ Dust storm! Solar power weak")
              : L(lang, `السكان ${fmtNum(lang, colony.pop)} / سكن ${fmtNum(lang, housing)}`,
                  `Population ${colony.pop} / housing ${housing}`)}
          </text>
        </svg>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "المستعمرون", "Colonists")} value={fmtNum(lang, colony.pop)} />
          <StatCard label={L(lang, "رصيد البناء", "Build credits")} value={fmtNum(lang, colony.credits)} />
          <StatCard label={L(lang, "الاكتفاء الذاتي", "Self-sufficiency")}
            value={selfSufficient ? L(lang, "متحقق ✓", "Yes ✓") : L(lang, "لسه", "Not yet")}
            color={selfSufficient ? "var(--good)" : "var(--gold)"} />
        </div>
        {colony.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {colony.log}
          </p>
        )}
        <div className="mt-3 grid gap-2.5">
          {resourceMeter(L(lang, "الطاقة المخزنة", "Stored energy"), colony.energyStore, energyGen, energyUse, "#b97e10")}
          {resourceMeter(L(lang, "الأكسجين", "Oxygen"), colony.oxygen, oxygenProd, oxygenUse, "#2471a3")}
          {resourceMeter(L(lang, "الماء", "Water"), colony.water, waterProd, waterUse, "#2fbfa3")}
          {resourceMeter(L(lang, "الغذاء", "Food"), colony.food, foodProd, foodUse, "var(--good)")}
        </div>
        <button type="button" onClick={advanceSol}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Play className="h-5 w-5" />
          {storm
            ? L(lang, "عدّي سول العاصفة", "Ride out the storm sol")
            : L(lang, "عدّي سول (يوم مريخي)", "Advance one sol")}
        </button>
        <button type="button" onClick={() => { save(freshColony()); setStorm(false); }}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "هبوط جديد من الصفر", "New landing from scratch")}
        </button>
      </StationShell>

      <StationShell icon={<Factory className="h-5 w-5" />}
        title={L(lang, "ابنِ وحدات المستعمرة", "Build Colony Modules")}>
        <div className="mt-3 grid gap-2">
          {(Object.keys(MODULES) as ModuleId[]).map((id) => {
            const m = MODULES[id];
            const afford = colony.credits >= m.cost;
            return (
              <div key={id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accentsoft font-display text-sm font-black text-accent">
                  {m.glyph}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-bold text-ink">
                    {L(lang, m.ar, m.en)} ×{fmtNum(lang, colony.modules[id])}
                  </span>
                  <span className="block text-xs text-dim">{L(lang, m.descAr, m.descEn)}</span>
                </span>
                <button type="button" disabled={!afford} onClick={() => build(id)}
                  className="min-h-10 shrink-0 rounded-full bg-accent px-3.5 text-xs font-bold text-white disabled:opacity-40">
                  {L(lang, `ابنِ (${fmtNum(lang, m.cost)})`, `Build (${m.cost})`)}
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Battery className="h-3.5 w-3.5 text-accent" /> {L(lang, "خزّن طاقة قبل العواصف", "Store energy before storms")}</span>
          <span className="flex items-center gap-1"><Wind className="h-3.5 w-3.5 text-accent" /> {L(lang, "الأكسجين من هوا المريخ", "Oxygen from Martian air")}</span>
          <span className="flex items-center gap-1"><Droplet className="h-3.5 w-3.5 text-accent" /> {L(lang, "دوّر كل نقطة ماء", "Recycle every drop")}</span>
          <span className="flex items-center gap-1"><Leaf className="h-3.5 w-3.5 text-accent" /> {L(lang, "الصوبة بتاكل ماء وطاقة", "Greenhouses eat water & energy")}</span>
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-accent" /> {L(lang, "سفن إمداد كل ٦ سول", "Supply ships every 6 sols")}</span>
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
