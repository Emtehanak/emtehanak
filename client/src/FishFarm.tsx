// مزرعة سمكية — Fish farm management.
// (Wow queue wave 2, #13 of 14, 2026-12-12.) Run tilapia ponds week
// by week: stock fingerlings, balance feed against oxygen, run aerators,
// watch water temperature with the seasons, grow fish to market size
// and sell the harvest for profit — overfeeding or low oxygen invites
// disease. Six learn cards, six challenges, 8-question final quiz
// (kind "fishfarm"), badge «مربي الأسماك».
import { useState } from "react";
import {
  Fish, Play, RotateCcw, ShoppingBasket, Wind,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const SEASON_TEMP = [19, 20, 23, 26, 29, 31, 32, 32, 30, 27, 23, 20];
interface Farm {
  week: number; fish: number; avgG: number; oxygen: number;
  money: number; feedKg: number; log: string; harvestedKg: number;
  disease: boolean; healthyWeeks: number; totalProfit: number;
}
const fresh = (): Farm => ({
  week: 1, fish: 800, avgG: 40, oxygen: 82, money: 20000,
  feedKg: 300, log: "", harvestedKg: 0, disease: false,
  healthyWeeks: 0, totalProfit: 0,
});

const LEARN: LearnCard[] = [
  { ar: "البلطي: سمكة مصر الأولى", en: "Tilapia: Egypt's top fish",
    bAr: "مصر من أكبر منتجي البلطي في العالم، والمزارع السمكية بتنتج معظم سمك مصر. البلطي بيكبر بسرعة وبيستحمل ظروف مختلفة، وبيوصل لحجم السوق (حوالي ٥٠٠ جرام) في ٦–٨ شهور.",
    bEn: "Egypt is among the world's top tilapia producers, and fish farms supply most of Egypt's fish. Tilapia grow fast, tolerate varied conditions, and reach market size (~500 g) in 6–8 months." },
  { ar: "الأكسجين الذائب", en: "Dissolved oxygen",
    bAr: "السمك بيتنفس أكسجين ذائب في الماء. لو نزل عن حوالي ٣ ملجم/لتر السمك يختنق ويموت، خصوصًا الفجر قبل ما الطحالب تبدأ تنتج أكسجين بالبناء الضوئي. عشان كده البدالات والمهويات مهمة.",
    bEn: "Fish breathe dissolved oxygen. Below about 3 mg/L they suffocate, especially at dawn before algae restart photosynthesis. That is why paddle-wheel aerators matter." },
  { ar: "معامل التحويل الغذائي", en: "Feed conversion ratio",
    bAr: "كل كيلو علف جيد بيحوّل لحوالي ٠٫٦–٠٫٧ كيلو سمك (معامل تحويل ١٫٤–١٫٦). العلف هو أكبر تكلفة في المزرعة، فالإفراط فيه بيضيّع فلوس ويلوّث الماء بفضلات زيادة.",
    bEn: "Each kilo of good feed becomes about 0.6–0.7 kg of fish (FCR 1.4–1.6). Feed is the farm's biggest cost, so overfeeding wastes money and pollutes water with excess waste." },
  { ar: "حرارة الماء والنمو", en: "Water temperature & growth",
    bAr: "البلطي بياكل ويكبر أسرع في ماء دافئ حوالين ٢٨–٣٠ درجة، وبيقل أكله جدًا تحت ١٨ درجة ويموت في البرد الشديد. عشان كده موسم التربية في مصر بيبدأ في الربيع.",
    bEn: "Tilapia eat and grow fastest in warm water around 28–30 °C, barely feed below 18 °C and die in severe cold. That is why Egypt's growing season starts in spring." },
  { ar: "جودة الماء والأمونيا", en: "Water quality & ammonia",
    bAr: "فضلات السمك وبقايا العلف بتعمل أمونيا سامة في الماء. تغيير جزء من الماء بانتظام والبكتيريا النافعة بيحولوا الأمونيا لمواد أأمن، وقياس جودة الماء شغل يومي في المزرعة الشاطرة.",
    bEn: "Fish waste and leftover feed create toxic ammonia. Regular partial water exchange and beneficial bacteria convert it to safer compounds; water-quality testing is daily work on a good farm." },
  { ar: "من الزريعة للحصاد", en: "From fingerlings to harvest",
    bAr: "الزريعة الصغيرة بتتفرز حسب الحجم عشان الكبير ما ياكلش الصغير، وبتتغذى بعلف بروتينه عالي وهي صغيرة وبيقل مع النمو. الحصاد بيبقى بشباك جرّ وفرز حسب المقاس للسوق.",
    bEn: "Fingerlings are graded by size so big fish do not eat small ones, fed high-protein feed when young, less as they grow. Harvest uses seine nets and size grading for market." },
];
const QUIZ: QuizQ[] = [
  { qAr: "أهم سمكة مزارع في مصر…", qEn: "Egypt's top farmed fish is…",
    optsAr: ["السلمون", "البلطي", "التونة", "القرش"], optsEn: ["Salmon", "Tilapia", "Tuna", "Shark"],
    answer: 1, whyAr: "ومصر من أكبر منتجيه في العالم.", whyEn: "And Egypt is a top world producer." },
  { qAr: "السمك بيختنق لما الأكسجين الذائب ينزل عن…", qEn: "Fish suffocate when dissolved oxygen falls below…",
    optsAr: ["٣٠ ملجم/لتر", "حوالي ٣ ملجم/لتر", "١٠٠ ملجم/لتر", "مفيش حد"], optsEn: ["30 mg/L", "About 3 mg/L", "100 mg/L", "No limit"],
    answer: 1, whyAr: "وأخطر وقت هو الفجر.", whyEn: "Dawn is the most dangerous time." },
  { qAr: "معامل التحويل الغذائي ١٫٥ معناه…", qEn: "An FCR of 1.5 means…",
    optsAr: ["١٫٥ كيلو علف يعمل كيلو سمك", "السمك بيكبر ١٫٥ مرة يوميًا", "العلف فيه ١٫٥٪ بروتين", "مفيش معنى"], optsEn: ["1.5 kg feed makes 1 kg fish", "Fish grow 1.5× daily", "Feed is 1.5% protein", "Meaningless"],
    answer: 0, whyAr: "والعلف أكبر تكلفة في المزرعة.", whyEn: "And feed is the biggest cost." },
  { qAr: "البلطي بيكبر أسرع في ماء حرارته…", qEn: "Tilapia grow fastest at…",
    optsAr: ["٥ درجات", "٢٨–٣٠ درجة", "٤٥ درجة", "صفر"], optsEn: ["5 °C", "28–30 °C", "45 °C", "0 °C"],
    answer: 1, whyAr: "وتحت ١٨ درجة أكله بيقل جدًا.", whyEn: "Below 18 °C feeding drops sharply." },
  { qAr: "الأمونيا السامة في الحوض مصدرها…", qEn: "Toxic ammonia in ponds comes from…",
    optsAr: ["الشمس", "فضلات السمك وبقايا العلف", "الرياح", "الرمل"], optsEn: ["Sunlight", "Fish waste and leftover feed", "Wind", "Sand"],
    answer: 1, whyAr: "وتغيير الماء والبكتيريا النافعة بيعالجوها.", whyEn: "Water exchange and beneficial bacteria treat it." },
  { qAr: "المهويات (البدالات) فايدتها…", qEn: "Paddle-wheel aerators…",
    optsAr: ["تلوين الماء", "زيادة الأكسجين الذائب في الماء", "صيد السمك", "تسخين الماء"], optsEn: ["Colour water", "Raise dissolved oxygen", "Catch fish", "Heat water"],
    answer: 1, whyAr: "بتخلط الهواء بالماء خصوصًا بالليل والفجر.", whyEn: "Mixing air into water, vital at night and dawn." },
  { qAr: "البلطي بيوصل حجم السوق حوالي…", qEn: "Tilapia reach market size at about…",
    optsAr: ["٥٠ جرام", "٥٠٠ جرام في ٦–٨ شهور", "٥ كيلو", "١٠ جرام"], optsEn: ["50 g", "500 g in 6–8 months", "5 kg", "10 g"],
    answer: 1, whyAr: "حسب العلف والحرارة وكثافة الحوض.", whyEn: "Depending on feed, temperature and density." },
  { qAr: "الإفراط في العلف نتيجته…", qEn: "Overfeeding causes…",
    optsAr: ["نمو أسرع دايمًا", "تلوث الماء وأمونيا وخسارة فلوس", "أكسجين أكتر", "سمك ألذ"], optsEn: ["Always faster growth", "Water pollution, ammonia and wasted money", "More oxygen", "Tastier fish"],
    answer: 1, whyAr: "العلف الزيادة بيتحلل ويسمم الماء.", whyEn: "Excess feed rots and poisons the water." },
];

export function FishFarmScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-fishfarm-v1");
  const [f, setF] = useState<Farm>(fresh);
  const [feedRate, setFeedRate] = useState(3); // % of biomass per day-ish
  const [aeration, setAeration] = useState(50);
  const monthIdx = Math.min(11, Math.floor((f.week - 1) / 4.33));
  const temp = SEASON_TEMP[monthIdx] ?? 26;
  const biomassKg = (f.fish * f.avgG) / 1000;
  const marketReady = f.avgG >= 450;

  const advanceWeek = () => {
    const notes: string[] = [];
    let { fish, avgG, oxygen, money, feedKg, disease, healthyWeeks } = f;
    const feedNeeded = biomassKg * (feedRate / 100) * 7;
    const feedUsed = Math.min(feedKg, feedNeeded);
    feedKg -= feedUsed;
    const feedRatio = feedNeeded > 0 ? feedUsed / feedNeeded : 0;
    // Oxygen balance: aeration + algae vs fish + waste
    const oxygenIn = aeration * 0.55 + 18;
    const oxygenOut = biomassKg * 0.16 + feedRate * 4.2 + (temp > 30 ? 8 : 0);
    oxygen = Math.max(4, Math.min(100, oxygen + oxygenIn - oxygenOut));
    // Growth: temp optimum 29, feed, oxygen
    const tempFactor = Math.max(0.12, 1 - Math.abs(temp - 29) * 0.075);
    const oxygenFactor = oxygen > 65 ? 1 : oxygen > 40 ? 0.65 : 0.3;
    const growth = avgG * 0.16 * tempFactor * oxygenFactor * Math.min(1.15, feedRatio)
      * (feedRate > 4.5 ? 0.85 : 1);
    avgG = Math.min(900, avgG + growth);
    // Costs
    const aerationCost = Math.round(aeration * 9);
    money -= aerationCost;
    // Disease / mortality
    let deaths = 0;
    if (oxygen < 32 || (feedRate > 5 && oxygen < 55)) {
      disease = true;
      deaths = Math.round(fish * (oxygen < 22 ? 0.09 : 0.04));
      notes.push(L(lang, `نقص أكسجين ومرض! مات ${fmtNum(lang, deaths)} سمكة. شغّل المهويات وقلّل العلف.`,
        `Low oxygen and disease! ${deaths} fish died. Run aerators and cut feed.`));
    } else if (disease && oxygen > 65) {
      disease = false;
      notes.push(L(lang, "السمك اتعافى بعد تحسين الأكسجين.", "Fish recovered after oxygen improved."));
    }
    fish = Math.max(0, fish - deaths);
    if (oxygen >= 70 && !disease) {
      healthyWeeks += 1;
      if (healthyWeeks >= 6) mark("healthy");
    }
    if (feedKg < 60) notes.push(L(lang, "العلف بيخلص — اشتري علف قبل ما السمك يجوع.", "Feed running low — buy more before fish go hungry."));
    if (avgG >= 500) mark("bigfish");
    setF({
      ...f, week: f.week + 1, fish, avgG: Math.round(avgG), oxygen: Math.round(oxygen),
      money, feedKg: Math.round(feedKg), disease, healthyWeeks,
      log: notes.join(" ") || L(lang,
        `أسبوع كويس: متوسط السمكة ${fmtNum(lang, Math.round(avgG))} جرام، أكسجين ${fmtNum(lang, Math.round(oxygen))}٪، حرارة الماء ${fmtNum(lang, temp)}°.`,
        `Good week: average fish ${Math.round(avgG)} g, oxygen ${Math.round(oxygen)}%, water ${temp} °C.`),
    });
  };

  const buyFeed = () => {
    const cost = 6000;
    if (f.money < cost) return;
    setF((prev) => ({ ...prev, money: prev.money - cost, feedKg: prev.feedKg + 500,
      log: L(lang, "اشتريت ٥٠٠ كيلو علف.", "Bought 500 kg of feed.") }));
  };
  const stock = () => {
    const cost = 4000;
    if (f.money < cost || f.fish > 0) return;
    setF((prev) => ({ ...prev, money: prev.money - cost, fish: 800, avgG: 40, disease: false,
      log: L(lang, "نزّلت ٨٠٠ زريعة بلطي جديدة في الأحواض.", "Stocked 800 new tilapia fingerlings.") }));
  };
  const harvest = () => {
    if (f.fish === 0) return;
    const kg = Math.round(biomassKg);
    const pricePerKg = f.avgG >= 500 ? 95 : f.avgG >= 350 ? 78 : 55;
    const revenue = kg * pricePerKg;
    const profit = revenue - 0; // costs already paid weekly
    if (kg >= 250) mark("harvest");
    if (f.totalProfit + profit > 25000) mark("profit");
    setF((prev) => ({
      ...prev, fish: 0, avgG: 40, money: prev.money + revenue,
      harvestedKg: prev.harvestedKg + kg, totalProfit: prev.totalProfit + profit,
      log: L(lang, `حصاد! بعت ${fmtNum(lang, kg)} كيلو بلطي بـ${fmtNum(lang, pricePerKg)} جنيه/كيلو = ${fmtNum(lang, revenue)} جنيه. نزّل زريعة جديدة وابدأ دورة تانية.`,
        `Harvest! Sold ${kg} kg of tilapia at ${pricePerKg} EGP/kg = ${revenue} EGP. Stock new fingerlings for another cycle.`),
    }));
  };

  const challenges = [
    flagChallenge("harvest", "احصد ٢٥٠ كيلو سمك أو أكثر مرة واحدة", "Harvest 250 kg or more at once"),
    flagChallenge("bigfish", "كبّر متوسط السمكة لـ٥٠٠ جرام أو أكثر", "Grow average fish to 500 g or more"),
    flagChallenge("healthy", "حافظ على أكسجين صحي ٦ أسابيع", "Keep healthy oxygen for 6 weeks"),
    flagChallenge("profit", "حقّق مبيعات تراكمية فوق ٢٥ ألف جنيه", "Reach cumulative sales over 25,000 EGP"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="مزرعة سمكية" titleEn="Fish Farm Manager"
      icon={<Fish className="h-5 w-5" />}
      introAr="دير أحواض بلطي أسبوع بأسبوع: وازن العلف قدام الأكسجين، شغّل المهويات، راقب حرارة الماء مع المواسم، وكبّر السمك لحجم السوق وبع الحصاد بربح. العلف الزيادة أو الأكسجين القليل بيجيب مرض وموت. خلّص التحديات الستة واكسب شارة «مربي الأسماك»."
      introEn="Run tilapia ponds week by week: balance feed against oxygen, run the aerators, watch seasonal water temperature, grow fish to market size and sell the harvest at a profit. Overfeeding or low oxygen brings disease. Finish all six challenges and earn the “Fish Farmer” badge."
      badgeAr="مربي الأسماك" badgeEn="Fish Farmer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="fishfarm"
      quizIntroAr="٨ أسئلة عن البلطي والأكسجين الذائب ومعامل التحويل الغذائي والأمونيا — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on tilapia, dissolved oxygen, feed conversion and ammonia — every correct answer earns 2 real account points."
      footnoteAr="أرقام النمو والأكسجين والأسعار نموذج تعليمي مبسط لتربية البلطي الحقيقية في مصر."
      footnoteEn="Growth, oxygen and price figures simplify real Egyptian tilapia farming.">
      <StationShell icon={<Fish className="h-5 w-5" />}
        title={L(lang, `أحواض البلطي — أسبوع ${fmtNum(lang, f.week)}`, `Tilapia Ponds — Week ${f.week}`)}>
        <svg viewBox="0 0 400 205" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "أحواض سمك", "Fish ponds")}>
          <rect x="0" y="0" width="400" height="205" fill="#e6f2e4" />
          {[0, 1, 2].map((pond) => (
            <g key={pond}>
              <rect x={18 + pond * 132} y="42" width="118" height="128" rx="16"
                fill={f.oxygen < 35 ? "#7a9a6a" : "#3593bd"} />
              <rect x={18 + pond * 132} y="42" width="118" height="14" rx="7" fill="#bfe3f2" opacity="0.7" />
              {/* aerator paddle */}
              <g transform={`translate(${52 + pond * 132} 66)`}>
                <circle r="11" fill="#5d7169" />
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <line key={a} x1="0" y1="0"
                    x2={Math.cos(a * Math.PI / 180) * 13} y2={Math.sin(a * Math.PI / 180) * 13}
                    stroke="#e8f3ee" strokeWidth="3" />
                ))}
              </g>
              {Array.from({ length: Math.min(9, Math.ceil(f.fish / 110)) }).map((_, i) => {
                const fx = 38 + pond * 132 + ((i * 37 + pond * 13) % 82);
                const fy = 92 + ((i * 23 + pond * 7) % 62);
                const s = 0.55 + Math.min(1, f.avgG / 550) * 0.8;
                return (
                  <g key={i} transform={`translate(${fx} ${fy}) scale(${s})`}>
                    <ellipse cx="0" cy="0" rx="13" ry="6" fill="#5d7169" />
                    <polygon points="12,0 20,-6 20,6" fill="#48604f" />
                    <circle cx="-7" cy="-1.5" r="1.8" fill="#ffffff" />
                  </g>
                );
              })}
            </g>
          ))}
          <text x="200" y="26" textAnchor="middle" fontSize="13" fontWeight="900" fill="#24435c">
            {f.fish === 0
              ? L(lang, "الأحواض فاضية — نزّل زريعة", "Ponds empty — stock fingerlings")
              : L(lang, `${fmtNum(lang, f.fish)} سمكة · متوسط ${fmtNum(lang, f.avgG)} جرام · ماء ${fmtNum(lang, temp)}°`,
                  `${f.fish} fish · avg ${f.avgG} g · water ${temp} °C`)}
          </text>
          <text x="200" y="194" textAnchor="middle" fontSize="11" fontWeight="800" fill="#3c5a42">
            {marketReady
              ? L(lang, "السمك وصل حجم السوق — وقت الحصاد!", "Fish at market size — harvest time!")
              : L(lang, "حجم السوق حوالي ٥٠٠ جرام", "Market size is about 500 g")}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "السمك", "Fish")} value={fmtNum(lang, f.fish)} />
          <StatCard label={L(lang, "الكتلة كيلو", "Biomass kg")} value={fmtNum(lang, Math.round(biomassKg))} />
          <StatCard label={L(lang, "العلف كيلو", "Feed kg")} value={fmtNum(lang, f.feedKg)}
            color={f.feedKg < 60 ? "var(--bad)" : undefined} />
          <StatCard label={L(lang, "الفلوس", "Money")} value={`${fmtNum(lang, f.money)} ${L(lang, "ج", "EGP")}`}
            color={f.money < 0 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "الأكسجين الذائب", "Dissolved oxygen")} pct={f.oxygen}
            color={f.oxygen < 35 ? "#d64545" : f.oxygen < 60 ? "#e0a83a" : "#2471a3"}
            right={`${fmtNum(lang, f.oxygen)}٪`} />
          <Meter label={L(lang, "النمو لحجم السوق", "Growth to market size")}
            pct={Math.min(100, (f.avgG / 500) * 100)} color="var(--good)"
            right={`${fmtNum(lang, f.avgG)}/${fmtNum(lang, 500)} ${L(lang, "جرام", "g")}`} />
        </div>
        {f.disease && (
          <p className="mt-2 rounded-2xl px-3 py-2.5 text-sm font-bold"
            style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
            {L(lang, "مرض في الأحواض بسبب نقص الأكسجين — زوّد التهوية وقلّل العلف.",
              "Disease in the ponds from low oxygen — raise aeration, cut feed.")}
          </p>
        )}
        {f.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {f.log}
          </p>
        )}

        <div className="mt-4 grid gap-3">
          <SliderRow label={L(lang, "معدل العلف اليومي (% من وزن السمك)", "Daily feed rate (% of biomass)")}
            value={`${fmtNum(lang, feedRate)}٪`} min={1} max={7} step={0.5}
            val={feedRate} set={setFeedRate}
            ariaLabel={L(lang, "معدل العلف", "Feed rate")} />
          <SliderRow label={L(lang, "تشغيل المهويات (بدالات الأكسجين)", "Aerator power")}
            value={`${fmtNum(lang, aeration)}٪`} min={0} max={100} step={10}
            val={aeration} set={setAeration}
            ariaLabel={L(lang, "تشغيل المهويات", "Aerator power")} />
        </div>
        <button type="button" onClick={advanceWeek} disabled={f.fish === 0}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Play className="h-5 w-5" /> {L(lang, "عدّي أسبوع تربية", "Advance one week")}
        </button>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" onClick={buyFeed} disabled={f.money < 6000}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <ShoppingBasket className="h-4 w-4 text-accent" /> {L(lang, "اشتري علف", "Buy feed")}
          </button>
          <button type="button" onClick={harvest} disabled={f.fish === 0}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold text-white disabled:opacity-40"
            style={{ background: "#b97e10" }}>
            <Fish className="h-4 w-4" /> {L(lang, "احصد وبع", "Harvest & sell")}
          </button>
          <button type="button" onClick={stock} disabled={f.fish > 0 || f.money < 4000}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <Wind className="h-4 w-4 text-accent" /> {L(lang, "نزّل زريعة", "Stock fingerlings")}
          </button>
        </div>
        <button type="button" onClick={() => setF(fresh())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "مزرعة جديدة", "New farm")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
