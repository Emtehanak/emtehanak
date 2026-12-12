// إدارة سد ومياه النيل — Nile dam & water management.
// (Wow queue wave 2, #10 of 14, 2026-12-12.) Run a great Nile dam for
// a full year: seasonal flood inflow fills the reservoir, you decide
// monthly releases for irrigation and cities, turbines turn flow into
// hydroelectricity, and too much or too little water downstream means
// floods or drought for farms. Six learn cards, six challenges,
// 8-question final quiz (kind "dam"), badge «حارس مياه النيل».
import { useState } from "react";
import {
  Dam, Droplets, Play, RotateCcw, Wheat, Zap,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

// Monthly inflow (billion m³, teaching model of the Nile flood cycle)
// and downstream demand. Flood peaks Aug–Oct.
const MONTHS: { ar: string; en: string; inflow: number; demand: number }[] = [
  { ar: "يناير", en: "January", inflow: 2.2, demand: 4.6 },
  { ar: "فبراير", en: "February", inflow: 2.0, demand: 4.8 },
  { ar: "مارس", en: "March", inflow: 2.1, demand: 5.4 },
  { ar: "أبريل", en: "April", inflow: 2.4, demand: 6.0 },
  { ar: "مايو", en: "May", inflow: 2.8, demand: 6.6 },
  { ar: "يونيو", en: "June", inflow: 3.6, demand: 7.0 },
  { ar: "يوليو", en: "July", inflow: 6.5, demand: 7.2 },
  { ar: "أغسطس", en: "August", inflow: 12.5, demand: 6.8 },
  { ar: "سبتمبر", en: "September", inflow: 11.0, demand: 6.2 },
  { ar: "أكتوبر", en: "October", inflow: 7.5, demand: 5.6 },
  { ar: "نوفمبر", en: "November", inflow: 4.2, demand: 5.0 },
  { ar: "ديسمبر", en: "December", inflow: 2.8, demand: 4.6 },
];
const CAPACITY = 90; // usable storage, billion m³ (teaching scale)

const LEARN: LearnCard[] = [
  { ar: "فيضان النيل السنوي", en: "The annual Nile flood",
    bAr: "أمطار الصيف على هضبة إثيوبيا بتبعت فيضان النيل الأزرق كل سنة، وذروته في أغسطس وسبتمبر. قبل السدود كان الفيضان بيغرق الأرض ويجدد خصوبتها بالطمي، لكنه كان بيهدد القرى لو زاد.",
    bEn: "Summer rains on the Ethiopian highlands send the Blue Nile flood every year, peaking in August–September. Before dams it inundated land and renewed fertility with silt, but threatened villages when too high." },
  { ar: "السد العالي وبحيرة ناصر", en: "The High Dam & Lake Nasser",
    bAr: "السد العالي في أسوان (افتُتح ١٩٧١) عمل بحيرة ناصر، من أكبر البحيرات الصناعية في العالم، وخزّن ماء الفيضان للسنين الجافة وحمى مصر من الفيضانات المدمرة والجفاف.",
    bEn: "The Aswan High Dam (opened 1971) created Lake Nasser, one of the world's largest artificial lakes, storing flood water for dry years and protecting Egypt from destructive floods and drought." },
  { ar: "كهرباء من الماء", en: "Electricity from water",
    bAr: "الماء وهو نازل من الخزان بيدوّر توربينات تولّد كهرباء نظيفة من غير وقود ولا دخان. محطة السد العالي فيها ١٢ توربينة بقدرة إجمالية حوالي ٢١٠٠ ميجاوات.",
    bEn: "Water falling from the reservoir spins turbines generating clean electricity with no fuel or smoke. The High Dam plant has 12 turbines totalling about 2,100 megawatts." },
  { ar: "الري طول السنة", en: "Year-round irrigation",
    bAr: "قبل السد كانت الزراعة مرتبطة بموسم الفيضان (ري الحياض). التخزين خلّى الماء متوفر طول السنة فبقى فيه أكتر من محصول في السنة، واتوسعت الرقعة الزراعية.",
    bEn: "Before the dam, farming followed the flood season (basin irrigation). Storage made water available year-round, allowing multiple crops a year and expanding farmland." },
  { ar: "التبخر والطمي", en: "Evaporation and silt",
    bAr: "بحيرة ضخمة في صحرا حارة بتفقد ماء كتير بالتبخر كل سنة، والطمي اللي كان بيخصّب الأرض بقى يترسب ورا السد. إدارة المياه موازنة دقيقة بين المكاسب والتكاليف.",
    bEn: "A huge lake in a hot desert loses much water to evaporation yearly, and silt that once fertilised fields now settles behind the dam. Water management balances gains against costs." },
  { ar: "حصة مصر من النيل", en: "Egypt's Nile share",
    bAr: "مصر بتعتمد على النيل في أكتر من ٩٥٪ من مائها العذب، وحصتها التاريخية ٥٥٫٥ مليار متر مكعب سنويًا. عشان كده ترشيد كل نقطة ماء مسألة حياة لمئة مليون إنسان.",
    bEn: "Egypt depends on the Nile for over 95% of its fresh water, with a historic share of 55.5 billion cubic metres a year. Saving every drop is a matter of life for a hundred million people." },
];
const QUIZ: QuizQ[] = [
  { qAr: "فيضان النيل ذروته في…", qEn: "The Nile flood peaks in…",
    optsAr: ["يناير", "أغسطس وسبتمبر", "مايو", "ديسمبر"], optsEn: ["January", "August–September", "May", "December"],
    answer: 1, whyAr: "من أمطار الصيف على هضبة إثيوبيا.", whyEn: "From summer rains on the Ethiopian highlands." },
  { qAr: "بحيرة ناصر اتعملت بسبب…", qEn: "Lake Nasser was created by…",
    optsAr: ["الزلازل", "السد العالي في أسوان", "المطر", "قناة السويس"], optsEn: ["Earthquakes", "The Aswan High Dam", "Rain", "The Suez Canal"],
    answer: 1, whyAr: "افتُتح السد ١٩٧١ وخزّن ماء الفيضان.", whyEn: "The dam opened in 1971, storing flood water." },
  { qAr: "الكهرباء المائية بتتولد إزاي؟", qEn: "Hydroelectricity is generated by…",
    optsAr: ["حرق الفحم", "ماء نازل بيدوّر توربينات", "الشمس", "الرياح"], optsEn: ["Burning coal", "Falling water spinning turbines", "Sunlight", "Wind"],
    answer: 1, whyAr: "طاقة وضع الماء بتتحول لكهرباء نظيفة.", whyEn: "Water's potential energy becomes clean electricity." },
  { qAr: "قبل السد العالي الزراعة كانت…", qEn: "Before the High Dam, farming was…",
    optsAr: ["طول السنة", "مرتبطة بموسم الفيضان (ري الحياض)", "مفيش زراعة", "بالأمطار بس"], optsEn: ["Year-round", "Tied to flood season (basin irrigation)", "Nonexistent", "Rain-fed only"],
    answer: 1, whyAr: "التخزين خلّى الري دائمًا.", whyEn: "Storage made irrigation perennial." },
  { qAr: "من تكاليف البحيرات الضخمة في الصحرا…", qEn: "A cost of huge desert lakes is…",
    optsAr: ["التلج", "فقد ماء كبير بالتبخر وترسب الطمي", "الزلازل", "الضلمة"], optsEn: ["Ice", "Large evaporation losses and silt settling", "Earthquakes", "Darkness"],
    answer: 1, whyAr: "الموازنة بين المكاسب والتكاليف هي الإدارة.", whyEn: "Balancing gains and costs is the management." },
  { qAr: "حصة مصر التاريخية من النيل سنويًا…", qEn: "Egypt's historic Nile share per year is…",
    optsAr: ["٥ مليارات متر مكعب", "٥٥٫٥ مليار متر مكعب", "٥٠٠ مليار", "مليار واحد"], optsEn: ["5 billion m³", "55.5 billion m³", "500 billion", "1 billion"],
    answer: 1, whyAr: "وأكتر من ٩٥٪ من ماء مصر العذب من النيل.", whyEn: "And over 95% of Egypt's fresh water is Nile water." },
  { qAr: "تصريف ماء أكتر بكتير من احتياج الزراعة نتيجته…", qEn: "Releasing far more than farms need causes…",
    optsAr: ["محصول أكبر دايمًا", "فيضان يضر القرى والأرض وإهدار مخزون", "كهرباء مجانية", "مطر"], optsEn: ["Always bigger crops", "Flooding that harms villages and wastes storage", "Free electricity", "Rain"],
    answer: 1, whyAr: "الإدارة الصح: تصريف على قد الاحتياج.", whyEn: "Good management: release what is needed." },
  { qAr: "تخزين ماء الفيضان بيحمي من…", qEn: "Storing flood water protects against…",
    optsAr: ["الزلازل", "الفيضانات المدمرة وسنين الجفاف معًا", "العواصف الرملية", "الحر بس"], optsEn: ["Earthquakes", "Both destructive floods and drought years", "Sandstorms", "Only heat"],
    answer: 1, whyAr: "ده كان هدف السد العالي الأساسي.", whyEn: "That was the High Dam's main purpose." },
];

interface Year {
  month: number; storage: number; energy: number;
  farmScore: number; cityScore: number; floods: number; droughts: number;
  log: string; history: number[];
}
const fresh = (): Year => ({
  month: 0, storage: 46, energy: 0, farmScore: 0, cityScore: 0,
  floods: 0, droughts: 0, log: "", history: [46],
});

export function NileDamScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-dam-v1");
  const [y, setY] = useState<Year>(fresh);
  const [releasePct, setReleasePct] = useState(100); // % of demand
  const [turbinePct, setTurbinePct] = useState(80);
  const done = y.month >= 12;
  const cur = MONTHS[Math.min(y.month, 11)]!;
  const levelPct = Math.round((y.storage / CAPACITY) * 100);

  const advance = () => {
    if (done) return;
    const m = MONTHS[y.month]!;
    const release = (m.demand * releasePct) / 100;
    const evaporation = 1.1 + (y.storage / CAPACITY) * 1.3;
    let storage = y.storage + m.inflow - release - evaporation;
    const notes: string[] = [];
    let { floods, droughts } = y;
    let spill = 0;
    if (storage > CAPACITY) {
      spill = storage - CAPACITY;
      storage = CAPACITY;
      floods += 1;
      notes.push(L(lang, `البحيرة امتلأت وفاض ${fmtNum(lang, Math.round(spill * 10) / 10)} مليار متر مكعب! فيضان أضر قرى المصب — صرّف أكتر قبل موسم الفيضان.`,
        `The lake filled and spilled ${(Math.round(spill * 10) / 10)} billion m³! Flooding harmed downstream villages — release more before flood season.`));
    }
    if (storage < 6) {
      droughts += 1;
      notes.push(L(lang, "المخزون قرب يخلص! جفاف بيهدد الزراعة والمدن — قلّل التصريف في الشهور الجافة.",
        "Storage nearly empty! Drought threatens farms and cities — cut releases in dry months."));
    }
    storage = Math.max(0, storage);
    // Energy: flow through turbines × head (storage level)
    const turbFlow = release * (turbinePct / 100);
    const energyGain = Math.round(turbFlow * (0.55 + (y.storage / CAPACITY) * 0.9) * 100);
    // Farm/city satisfaction from release vs demand
    const ratio = release / m.demand;
    const farmDelta = ratio >= 0.92 && ratio <= 1.12 ? 9 : ratio > 1.25 ? -6 : ratio < 0.75 ? -9 : 3;
    const cityDelta = ratio >= 0.85 ? 7 : -8;
    const next: Year = {
      month: y.month + 1,
      storage: Math.round(storage * 10) / 10,
      energy: y.energy + energyGain,
      farmScore: Math.max(0, Math.min(108, y.farmScore + farmDelta)),
      cityScore: Math.max(0, Math.min(108, y.cityScore + cityDelta)),
      floods, droughts,
      history: [...y.history, Math.round(storage * 10) / 10],
      log: notes.join(" ") || L(lang,
        `${m.ar}: دخل ${fmtNum(lang, m.inflow)} مليار، صرّفت ${fmtNum(lang, Math.round(release * 10) / 10)}، كهرباء +${fmtNum(lang, energyGain)} جيجاوات ساعة.`,
        `${m.en}: inflow ${m.inflow} BCM, released ${(Math.round(release * 10) / 10)}, electricity +${energyGain} GWh.`),
    };
    setY(next);
    if (next.month >= 12) {
      mark("year");
      if (next.floods === 0 && next.droughts === 0) mark("balanced");
      if (next.energy >= 4200) mark("energy");
      if (next.farmScore >= 80) mark("farms");
    }
  };

  const challenges = [
    flagChallenge("year", "شغّل السد سنة كاملة (١٢ شهرًا)", "Run the dam for a full year (12 months)"),
    flagChallenge("balanced", "اخلص السنة من غير فيضان ولا جفاف", "Finish the year with no flood and no drought"),
    flagChallenge("energy", "ولّد ٤٢٠٠ جيجاوات ساعة أو أكثر في السنة", "Generate 4,200+ GWh in the year"),
    flagChallenge("farms", "حقّق رضا مزارعين ٨٠ أو أكثر", "Reach farmer satisfaction of 80 or more"),
    learnChallenge, quizChallenge,
  ];

  const waterY = 168 - (y.storage / CAPACITY) * 108;

  return (
    <WowScreenShell {...props}
      titleAr="إدارة سد ومياه النيل" titleEn="Nile Dam & Water Manager"
      icon={<Dam className="h-5 w-5" />}
      introAr="شغّل سدًا عظيمًا على النيل سنة كاملة: فيضان الصيف بيملأ البحيرة، وإنت تقرر كل شهر تصرّف قد إيه للري والمدن، والتوربينات بتحول الماء لكهرباء نظيفة. تصريف زيادة يعني فيضان، وتصريف قليل يعني جفاف وعطش. خلّص التحديات الستة واكسب شارة «حارس مياه النيل»."
      introEn="Run a great Nile dam for a full year: the summer flood fills the lake, you decide monthly releases for irrigation and cities, and turbines turn flow into clean electricity. Too much release floods, too little brings drought. Finish all six challenges and earn the “Guardian of Nile Water” badge."
      badgeAr="حارس مياه النيل" badgeEn="Guardian of Nile Water"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="dam"
      quizIntroAr="٨ أسئلة عن فيضان النيل والسد العالي والكهرباء المائية وحصة مصر — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the Nile flood, High Dam, hydroelectricity and Egypt's share — every correct answer earns 2 real account points."
      footnoteAr="أرقام التدفق والطلب نموذج تعليمي مبسط لدورة فيضان النيل الحقيقية وحصة مصر التاريخية ٥٥٫٥ مليار متر مكعب."
      footnoteEn="Flow and demand figures simplify the real Nile flood cycle and Egypt's historic 55.5 BCM share.">
      <StationShell icon={<Dam className="h-5 w-5" />}
        title={done
          ? L(lang, "انتهت السنة — تقرير الإدارة", "Year complete — management report")
          : L(lang, `شهر ${cur.ar} — قرار التصريف`, `${cur.en} — release decision`)}>
        <svg viewBox="0 0 400 205" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "السد والبحيرة", "Dam and reservoir")}>
          <rect x="0" y="0" width="400" height="205" fill="#fdf3e0" />
          <circle cx="52" cy="34" r="18" fill="#ffc53d" />
          {/* reservoir */}
          <rect x="0" y={waterY} width="218" height={205 - waterY} fill="#2e7fa8" />
          <rect x="0" y={waterY} width="218" height="6" fill="#7ec8e3" />
          <text x="96" y={Math.max(24, waterY - 10)} textAnchor="middle" fontSize="12" fontWeight="900" fill="#1d5a85">
            {L(lang, `البحيرة ${fmtNum(lang, levelPct)}٪`, `Lake ${levelPct}%`)}
          </text>
          {/* dam wall */}
          <polygon points="218,52 258,52 272,205 206,205" fill="#9b8f7d" />
          <polygon points="218,52 258,52 262,86 214,86" fill="#b3a68d" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={232 + i * 4} cy={150 + i * 18} r="7" fill="#5d7169" />
          ))}
          {/* downstream river + fields */}
          <path d="M272 178 Q330 168 400 182 L400 205 L272 205 Z" fill="#3593bd" />
          <rect x="286" y="118" width="114" height="52" fill="#7fc46a" />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={300 + i * 28} y1="118" x2={300 + i * 28} y2="170" stroke="#5da34c" strokeWidth="4" />
          ))}
          <text x="343" y="108" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2e6b22">
            {L(lang, "أراضي الزراعة والمدن", "Farms & cities")}
          </text>
          <text x="240" y="40" textAnchor="middle" fontSize="12" fontWeight="900" fill="#5d4a1f">
            {L(lang, "السد والتوربينات", "Dam & turbines")}
          </text>
          {/* history sparkline */}
          <polyline fill="none" stroke="#c93a3a" strokeWidth="2.5"
            points={y.history.map((v, i) => `${18 + i * 15},${196 - (v / CAPACITY) * 34}`).join(" ")} />
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "المخزون مليار م³", "Storage BCM")} value={fmtNum(lang, Math.round(y.storage))} />
          <StatCard label={L(lang, "كهرباء السنة", "Year electricity")} value={`${fmtNum(lang, y.energy)} GWh`} />
          <StatCard label={L(lang, "رضا المزارعين", "Farmers")} value={fmtNum(lang, y.farmScore)} />
          <StatCard label={L(lang, "فيضان/جفاف", "Flood/drought")} value={`${fmtNum(lang, y.floods)}/${fmtNum(lang, y.droughts)}`}
            color={y.floods + y.droughts > 0 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "مستوى البحيرة", "Lake level")} pct={levelPct}
            color={levelPct > 92 ? "#d64545" : levelPct < 18 ? "#e0a83a" : "#2471a3"}
            right={`${fmtNum(lang, levelPct)}٪`} />
          <Meter label={L(lang, "رضا المزارعين", "Farmer satisfaction")} pct={(y.farmScore / 108) * 100}
            color="var(--good)" right={fmtNum(lang, y.farmScore)} />
        </div>
        {!done && (
          <p className="mt-2 text-sm font-bold text-dim">
            {L(lang, `${cur.ar}: تدفق داخل ${fmtNum(lang, cur.inflow)} مليار م³ · احتياج المصب ${fmtNum(lang, cur.demand)} مليار م³${cur.inflow > 8 ? " · موسم الفيضان!" : ""}`,
              `${cur.en}: inflow ${cur.inflow} BCM · downstream need ${cur.demand} BCM${cur.inflow > 8 ? " · flood season!" : ""}`)}
          </p>
        )}
        {y.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {y.log}
          </p>
        )}

        {!done && (
          <>
            <div className="mt-4 grid gap-3">
              <SliderRow label={L(lang, "التصريف للمصب (% من الاحتياج)", "Downstream release (% of need)")}
                value={`${fmtNum(lang, releasePct)}٪`} min={40} max={180} step={5}
                val={releasePct} set={setReleasePct}
                ariaLabel={L(lang, "نسبة التصريف", "Release percentage")} />
              <SliderRow label={L(lang, "الماء المار بالتوربينات", "Water through turbines")}
                value={`${fmtNum(lang, turbinePct)}٪`} min={0} max={100} step={5}
                val={turbinePct} set={setTurbinePct}
                ariaLabel={L(lang, "نسبة التوربينات", "Turbine percentage")} />
            </div>
            <button type="button" onClick={advance}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Play className="h-5 w-5" />
              {L(lang, `نفّذ قرار ${cur.ar} وانتقل للشهر اللي بعده`, `Apply ${cur.en} decision, next month`)}
            </button>
          </>
        )}
        {done && (
          <p className="pop-in mt-3 rounded-2xl p-3 font-display text-sm font-black text-ink"
            style={{ background: "var(--gold-soft)" }} role="status">
            {L(lang, `سنة كاملة: كهرباء ${fmtNum(lang, y.energy)} جيجاوات ساعة، رضا مزارعين ${fmtNum(lang, y.farmScore)}، رضا مدن ${fmtNum(lang, y.cityScore)}، فيضانات ${fmtNum(lang, y.floods)}، جفاف ${fmtNum(lang, y.droughts)}.`,
              `Full year: ${y.energy} GWh, farmers ${y.farmScore}, cities ${y.cityScore}, floods ${y.floods}, droughts ${y.droughts}.`)}
          </p>
        )}
        <button type="button" onClick={() => setY(fresh())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "سنة جديدة", "New year")}
        </button>
        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5 text-accent" /> {L(lang, "صرّف على قد الاحتياج", "Release what is needed")}</span>
          <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-accent" /> {L(lang, "ماء أعلى = كهرباء أكتر", "Higher lake = more power")}</span>
          <span className="flex items-center gap-1"><Wheat className="h-3.5 w-3.5 text-accent" /> {L(lang, "فضّي مكان قبل الفيضان", "Make room before the flood")}</span>
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
