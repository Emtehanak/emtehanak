// بناء الهرم الأكبر — Great Pyramid builder.
// (Wow queue #9 of 14, 2026-12-11.) You are the vizier-engineer of
// Khufu: set the pyramid's base and height (and watch the slope
// angle — the real one is about 51.8°), split your workforce over
// quarrying, Nile transport and ramp hauling, feed the crews, use
// the flood season when barges float stones to the site, and raise
// the pyramid layer by layer until the capstone lands. Six learn
// cards, six challenges, 8-question final quiz (kind "pyramid"),
// badge «مهندس الهرم الأكبر».
import { useState } from "react";
import {
  Hammer, Landmark, Play, Pyramid, RotateCcw, Ruler, Users, Waves, Wheat,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const LAYERS = 20;
interface Build {
  season: number; placed: number; // stones placed (thousands, scaled)
  grain: number; morale: number; log: string; floodSeasons: number;
}
const freshBuild = (): Build => ({
  season: 1, placed: 0, grain: 900, morale: 75, log: "", floodSeasons: 0,
});
const STATE_KEY = "emtehanak-pyramid-v1";
function loadBuild(): Build {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return freshBuild();
    const p = JSON.parse(raw) as Build;
    if (typeof p.placed !== "number") return freshBuild();
    return { ...freshBuild(), ...p };
  } catch { return freshBuild(); }
}

const LEARN: LearnCard[] = [
  { ar: "أرقام الهرم الأكبر", en: "Great Pyramid numbers",
    bAr: "الهرم الأكبر اتبنى من حوالي ٤٥٠٠ سنة في عهد الملك خوفو: قاعدته حوالي ٢٣٠ متر، وارتفاعه الأصلي حوالي ١٤٧ متر، وفيه حوالي ٢٫٣ مليون حجر متوسط وزن الحجر ٢٫٥ طن.",
    bEn: "The Great Pyramid was built about 4,500 years ago under King Khufu: base about 230 m, original height about 147 m, around 2.3 million stones averaging 2.5 tonnes each." },
  { ar: "زاوية الميل", en: "The slope angle",
    bAr: "وجوه الهرم الأكبر ميلها حوالي ٥١٫٨ درجة — زاوية مدروسة بدقة مذهلة، واتجاهات الهرم مضبوطة على الجهات الأصلية الأربع بانحراف أجزاء من الدرجة بس.",
    bEn: "The Great Pyramid's faces slope at about 51.8 degrees — a stunningly precise angle, and the pyramid is aligned to the four cardinal directions within fractions of a degree." },
  { ar: "المحاجر والنيل", en: "Quarries and the Nile",
    bAr: "أغلب أحجار الهرم جيرية من محاجر قريبة في الجيزة، وأحجار جرانيت غرفة الملك جت من أسوان على مراكب في النيل — حوالي ٨٠٠ كيلومتر. موسم الفيضان كان بيقرّب المية من موقع البناء.",
    bEn: "Most stones are limestone from nearby Giza quarries, while the King's Chamber granite came from Aswan by Nile barges — about 800 km. Flood season brought water close to the building site." },
  { ar: "المنحدرات والروافع", en: "Ramps and levers",
    bAr: "العلماء لسه بيتناقشوا في طريقة رفع الأحجار: منحدرات ترابية مستقيمة أو حلزونية، وروافع خشبية، وزلاجات على رمل مبلول بيقلل الاحتكاك — تجربة حديثة أثبتت إن تبليل الرمل بيخلي جر الزلاجة أسهل بكتير.",
    bEn: "Scholars still debate how stones were raised: straight or spiral earthen ramps, wooden levers, and sledges on wet sand reducing friction — a modern experiment proved wetting sand makes dragging a sledge far easier." },
  { ar: "مين بنى الهرم؟", en: "Who built the pyramid?",
    bAr: "الأدلة الحديثة بتقول إن البناة كانوا عمالًا مصريين مهرة بيشتغلوا بمرتبات واكل وسكن في مدينة عمال جنب الهرم، في فرق منظمة ليها أسماء وفخر بشغلها — مش عبيد زي ما اتشاع زمان.",
    bEn: "Modern evidence shows the builders were skilled Egyptian workers paid with food and housing in a workers' town beside the pyramid, in organised crews with names and pride in their work — not slaves as once claimed." },
  { ar: "حجر القمة والكسوة", en: "Capstone and casing",
    bAr: "الهرم كان مكسو بحجر جيري أبيض ناعم بيلمع في الشمس، وقمته حجر هرمي صغير (هريم). الكسوة اتشالت عبر القرون لبناء القاهرة، فبقى الهرم بدرجاته اللي شايفينها النهاردة.",
    bEn: "The pyramid was cased in smooth white limestone shining in the sun, topped by a small pyramidion capstone. The casing was removed over centuries to build Cairo, leaving the stepped look we see today." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الهرم الأكبر اتبنى في عهد مين؟", qEn: "Under which king was the Great Pyramid built?",
    optsAr: ["رمسيس التاني", "خوفو", "توت عنخ آمون", "تحتمس التالت"], optsEn: ["Ramesses II", "Khufu", "Tutankhamun", "Thutmose III"],
    answer: 1, whyAr: "خوفو من الأسرة الرابعة، من حوالي ٤٥٠٠ سنة.", whyEn: "Khufu of the 4th Dynasty, about 4,500 years ago." },
  { qAr: "ارتفاع الهرم الأكبر الأصلي حوالي؟", qEn: "The Great Pyramid's original height was about…",
    optsAr: ["٥٠ متر", "١٠٠ متر", "١٤٧ متر", "٣٠٠ متر"], optsEn: ["50 m", "100 m", "147 m", "300 m"],
    answer: 2, whyAr: "كان أطول بناء صنعه الإنسان لآلاف السنين.", whyEn: "It was humanity's tallest structure for thousands of years." },
  { qAr: "زاوية ميل وجوه الهرم حوالي؟", qEn: "The pyramid faces slope at about…",
    optsAr: ["٣٠ درجة", "٤٥ درجة", "٥١٫٨ درجة", "٩٠ درجة"], optsEn: ["30 degrees", "45 degrees", "51.8 degrees", "90 degrees"],
    answer: 2, whyAr: "زاوية مدروسة واتجاهات مضبوطة على الجهات الأصلية.", whyEn: "A deliberate angle, aligned to the cardinal directions." },
  { qAr: "جرانيت غرفة الملك جه منين؟", qEn: "Where did the King's Chamber granite come from?",
    optsAr: ["الجيزة", "أسوان عبر النيل", "سيناء", "الفيوم"], optsEn: ["Giza", "Aswan via the Nile", "Sinai", "Fayoum"],
    answer: 1, whyAr: "حوالي ٨٠٠ كيلومتر بالمراكب في النيل.", whyEn: "About 800 km by barge on the Nile." },
  { qAr: "عدد أحجار الهرم الأكبر تقريبًا؟", qEn: "Roughly how many stones in the Great Pyramid?",
    optsAr: ["٢٣ ألف", "٢٣٠ ألف", "٢٫٣ مليون", "٢٣ مليون"], optsEn: ["23 thousand", "230 thousand", "2.3 million", "23 million"],
    answer: 2, whyAr: "متوسط وزن الحجر حوالي ٢٫٥ طن.", whyEn: "The average stone weighs about 2.5 tonnes." },
  { qAr: "مين بنى الهرم حسب الأدلة الحديثة؟", qEn: "Who built the pyramid, per modern evidence?",
    optsAr: ["عبيد", "عمال مصريون مهرة بمرتبات وسكن", "كائنات فضائية", "الرومان"], optsEn: ["Slaves", "Skilled paid Egyptian workers with housing", "Aliens", "The Romans"],
    answer: 1, whyAr: "مدينة العمال ومقابرهم واكلهم أدلة واضحة على فرق منظمة.", whyEn: "The workers' town, tombs and food show organised crews." },
  { qAr: "تبليل الرمل قدام الزلاجة بيعمل إيه؟", qEn: "Wetting sand in front of a sledge does what?",
    optsAr: ["بيزود الاحتكاك", "بيقلل الاحتكاك ويسهّل الجر", "بيوقف الزلاجة", "ملوش تأثير"], optsEn: ["Increases friction", "Reduces friction and eases dragging", "Stops the sledge", "No effect"],
    answer: 1, whyAr: "تجربة حديثة أكدت إن الرمل المبلول بيخلي الجر أسهل بكتير.", whyEn: "A modern experiment confirmed wet sand makes dragging far easier." },
  { qAr: "موسم الفيضان كان مفيد للبناء ليه؟", qEn: "Why was flood season useful for building?",
    optsAr: ["العمال بياخدوا إجازة", "المية بتقرب من الموقع فالمراكب توصل الأحجار", "الشمس أضعف", "الحجر بيلين"], optsEn: ["Workers take holiday", "Water comes closer so barges deliver stones", "Sun is weaker", "Stone softens"],
    answer: 1, whyAr: "قنوات ومواني مؤقتة وصلت الأحجار لحد سفح الهرم.", whyEn: "Canals and temporary harbours brought stones to the pyramid's foot." },
];

export function PyramidBuilderScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-pyramid-v1");
  const [build, setBuild] = useState<Build>(() => loadBuild());
  const [base, setBase] = useState(230);
  const [height, setHeight] = useState(147);
  const [quarry, setQuarry] = useState(35);
  const [transport, setTransport] = useState(30);
  const [ramp, setRamp] = useState(35);
  const [rations, setRations] = useState(60);

  const angle = Math.atan2(2 * height, base) * 180 / Math.PI;
  const volume = (base * base * height) / 3; // m3
  const stonesNeeded = Math.round(volume / 1.1 / 1000); // thousands, scaled
  const progress = Math.min(1, build.placed / Math.max(1, stonesNeeded));
  const layersDone = Math.floor(progress * LAYERS);
  const complete = build.placed >= stonesNeeded;
  const isFlood = build.season % 4 === 0;
  const crewSum = quarry + transport + ramp;

  const save = (b: Build) => {
    setBuild(b);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(b)); } catch { /* private mode */ }
  };

  const advanceSeason = () => {
    if (complete) return;
    const moraleFactor = 0.55 + build.morale / 130;
    const quarried = quarry * 14 * moraleFactor;
    const shipped = transport * 13 * moraleFactor * (isFlood ? 1.7 : 0.85);
    const hauled = ramp * 12.5 * moraleFactor * (1 - progress * 0.35);
    const placedNow = Math.max(0, Math.min(quarried, shipped, hauled));
    const grainUse = 260 + rations * 3;
    const grain = Math.max(0, build.grain - grainUse + 520);
    let morale = build.morale + (rations >= 60 ? 6 : rations >= 40 ? 0 : -10);
    if (grain <= 0) morale -= 14;
    morale = Math.max(15, Math.min(100, morale));
    const bottleneck = placedNow === quarried
      ? L(lang, "المحجر هو عنق الزجاجة — زوّد عمال القطع.", "The quarry is the bottleneck — add cutters.")
      : placedNow === shipped
        ? L(lang, "النقل هو عنق الزجاجة — زوّد فرق المراكب والزلاجات.", "Transport is the bottleneck — add barge and sledge crews.")
        : L(lang, "المنحدر هو عنق الزجاجة — زوّد فرق الرفع.", "The ramp is the bottleneck — add hauling crews.");
    const newPlaced = Math.min(stonesNeeded, build.placed + Math.round(placedNow));
    const done = newPlaced >= stonesNeeded;
    save({
      season: build.season + 1, placed: newPlaced, grain, morale,
      floodSeasons: build.floodSeasons + (isFlood ? 1 : 0),
      log: done
        ? L(lang, "حجر القمة اتحط! الهرم اكتمل يا مهندس خوفو العظيم.",
            "The capstone is placed! The pyramid is complete, great engineer of Khufu.")
        : `${L(lang, `اتحط ${fmtNum(lang, Math.round(placedNow))} ألف حجر الموسم ده.`,
            `Placed ${Math.round(placedNow)}k stones this season.`)} ${bottleneck}${
            isFlood ? L(lang, " موسم فيضان: النيل وصل الأحجار بسرعة!", " Flood season: the Nile delivered stones fast!") : ""}`,
    });
    if (done) mark("complete");
    if (angle >= 50.5 && angle <= 53 && progress > 0.25) mark("angle");
    if (isFlood && placedNow >= 420) mark("flood");
    if (morale >= 90) mark("morale");
  };

  const challenges = [
    flagChallenge("complete", "كمّل بناء الهرم وحط حجر القمة", "Complete the pyramid and place the capstone"),
    flagChallenge("angle", "ابنِ ربع الهرم بزاوية ميل بين ٥٠٫٥ و٥٣ درجة (زي الحقيقي)", "Build a quarter of the pyramid at a 50.5–53° slope (like the real one)"),
    flagChallenge("flood", "استغل موسم فيضان وحط ٤٢٠ ألف حجر في موسم واحد", "Exploit a flood season to place 420k stones in one season"),
    flagChallenge("morale", "ارفع معنويات العمال لـ٩٠ أو أكثر بالأكل الكويس", "Raise worker morale to 90+ with good rations"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="بناء الهرم الأكبر" titleEn="Great Pyramid Builder"
      icon={<Pyramid className="h-5 w-5" />}
      introAr="إنت مهندس الملك خوفو: حدّد قاعدة الهرم وارتفاعه وراقب زاوية الميل (الحقيقية حوالي ٥١٫٨°)، ووزّع عمالك على المحجر ونقل النيل ومنحدرات الرفع، وأكّل الفرق كويس، واستغل موسم الفيضان لما المراكب توصل لحد سفح الهرم — طبقة فوق طبقة لحد حجر القمة. خلّص التحديات الستة واكسب شارة «مهندس الهرم الأكبر»."
      introEn="You are King Khufu's engineer: set the pyramid's base and height and watch the slope angle (the real one is about 51.8°), split crews over quarry, Nile transport and hauling ramps, feed the teams well, and exploit flood season when barges reach the pyramid's foot — layer upon layer to the capstone. Finish all six challenges and earn the “Great Pyramid Engineer” badge."
      badgeAr="مهندس الهرم الأكبر" badgeEn="Great Pyramid Engineer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="pyramid"
      quizIntroAr="٨ أسئلة عن خوفو وأرقام الهرم وزاويته والمحاجر والعمال — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on Khufu, pyramid numbers, its angle, quarries and workers — every correct answer earns 2 real account points."
      footnoteAr="الأرقام التاريخية (القاعدة والارتفاع والزاوية وعدد الأحجار) من المعرفة الأثرية المعروفة؛ سرعات البناء في المحاكاة مضغوطة تعليميًا عشان تخلص في جلسات لعب مش ٢٧ سنة."
      footnoteEn="Historical figures (base, height, angle, stone count) are established archaeology; build speeds are compressed for teaching so you finish in play sessions, not 27 years.">
      <StationShell icon={<Landmark className="h-5 w-5" />}
        title={L(lang, `موقع البناء — الموسم ${fmtNum(lang, build.season)}${isFlood ? " · موسم فيضان النيل" : ""}`,
          `Building Site — Season ${build.season}${isFlood ? " · Nile flood season" : ""}`)}>
        <svg viewBox="0 0 400 240" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "الهرم بيتبني طبقة طبقة", "The pyramid rising layer by layer")}>
          <rect x="0" y="0" width="400" height="240" fill="#f7e3b0" />
          <circle cx="348" cy="36" r="19" fill="#f5c542" />
          <rect x="0" y="196" width="400" height="44" fill="#e3c078" />
          {isFlood && <path d="M0 214 Q100 204 200 214 T400 212 L400 240 L0 240Z" fill="#4aa3c7" opacity="0.85" />}
          {/* ghost outline */}
          <polygon points="200,28 62,198 338,198" fill="none" stroke="#b97e10"
            strokeWidth="2" strokeDasharray="6 5" opacity="0.65" />
          {/* built layers */}
          {Array.from({ length: layersDone }).map((_, i) => {
            const yBottom = 198 - (i / LAYERS) * 170;
            const yTop = 198 - ((i + 1) / LAYERS) * 170;
            const halfBottom = 138 * (1 - i / LAYERS);
            const halfTop = 138 * (1 - (i + 1) / LAYERS);
            return (
              <polygon key={i}
                points={`${200 - halfBottom},${yBottom} ${200 + halfBottom},${yBottom} ${200 + halfTop},${yTop} ${200 - halfTop},${yTop}`}
                fill={i % 2 ? "#d9b26a" : "#e6c47e"} stroke="#b98d45" strokeWidth="1" />
            );
          })}
          {complete && (
            <polygon points="200,14 186,34 214,34" fill="#f5c542" stroke="#b97e10" strokeWidth="2" />
          )}
          {/* ramp */}
          {!complete && (
            <polygon points={`338,198 ${200 + 138 * (1 - progress)},${198 - progress * 170} 372,198`}
              fill="#c9a35f" opacity="0.75" />
          )}
          <text x="200" y="20" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#7a5c2e">
            {complete
              ? L(lang, "الهرم اكتمل!", "The pyramid is complete!")
              : L(lang, `اكتمل ${fmtNum(lang, Math.round(progress * 100))}٪ · طبقة ${fmtNum(lang, layersDone)}/${fmtNum(lang, LAYERS)}`,
                  `${Math.round(progress * 100)}% complete · layer ${layersDone}/${LAYERS}`)}
          </text>
        </svg>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "أحجار اتحطت", "Stones placed")}
            value={`${fmtNum(lang, build.placed)}${L(lang, " ألف", "k")}`} />
          <StatCard label={L(lang, "أحجار مطلوبة", "Stones needed")}
            value={`${fmtNum(lang, stonesNeeded)}${L(lang, " ألف", "k")}`} />
          <StatCard label={L(lang, "معنويات العمال", "Worker morale")}
            value={`${fmtNum(lang, build.morale)}${lang === "ar" ? "٪" : "%"}`}
            color={build.morale >= 70 ? "var(--good)" : build.morale >= 45 ? "var(--gold)" : "var(--bad)"} />
        </div>
        {build.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {build.log}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Ruler className="h-5 w-5" />}
        title={L(lang, "أبعاد الهرم وزاوية الميل", "Pyramid Dimensions & Slope")}>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "طول القاعدة", "Base length")}
            value={`${fmtNum(lang, base)} ${L(lang, "متر", "m")}`}
            min={150} max={300} step={2} val={base} set={setBase}
            ariaLabel={L(lang, "طول القاعدة", "Base length")} />
          <SliderRow label={L(lang, "الارتفاع", "Height")}
            value={`${fmtNum(lang, height)} ${L(lang, "متر", "m")}`}
            min={80} max={190} step={1} val={height} set={setHeight}
            ariaLabel={L(lang, "الارتفاع", "Height")} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "زاوية الميل", "Slope angle")}
            value={`${fmt1(lang, angle)}°`}
            color={angle >= 50.5 && angle <= 53 ? "var(--good)" : "var(--gold)"} />
          <StatCard label={L(lang, "الحجم", "Volume")}
            value={`${fmt1(lang, volume / 1e6)}${L(lang, " مليون م³", "M m³")}`} />
          <StatCard label={L(lang, "الحقيقي", "The real one")}
            value={L(lang, "٢٣٠م · ١٤٧م · ٥١٫٨°", "230m · 147m · 51.8°")} />
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-dim">
          {L(lang,
            "زاوية الميل = ظلها العكسي (٢×الارتفاع ÷ القاعدة). زاوية أكبر من ٥٥° خطيرة إنشائيًا، وأصغر من ٤٥° بتهدر حجر ومساحة. المصريون اختاروا ٥١٫٨° بعبقرية.",
            "Slope angle = atan(2×height ÷ base). Above 55° is structurally risky; below 45° wastes stone and land. The Egyptians chose 51.8° brilliantly.")}
        </p>
      </StationShell>

      <StationShell icon={<Users className="h-5 w-5" />}
        title={L(lang, "توزيع العمال والموسم", "Crew Allocation & Season")}>
        <p className="mt-2 text-sm font-bold"
          style={{ color: crewSum === 100 ? "var(--good)" : "var(--bad)" }}>
          {L(lang, `العمال الموزعين: ${fmtNum(lang, crewSum)}٪ من ١٠٠٪${crewSum === 100 ? " ✓" : " — ظبطها على ١٠٠"}`,
            `Crews allocated: ${crewSum}% of 100%${crewSum === 100 ? " ✓" : " — make it 100"}`)}
        </p>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "عمال المحجر (قطع الحجر)", "Quarry crews (cutting)")}
            value={`${fmtNum(lang, quarry)}${lang === "ar" ? "٪" : "%"}`}
            min={5} max={70} step={5} val={quarry} set={setQuarry}
            ariaLabel={L(lang, "عمال المحجر", "Quarry crews")} />
          <SliderRow label={L(lang, "فرق النقل (مراكب وزلاجات)", "Transport crews (barges & sledges)")}
            value={`${fmtNum(lang, transport)}${lang === "ar" ? "٪" : "%"}`}
            min={5} max={70} step={5} val={transport} set={setTransport}
            ariaLabel={L(lang, "فرق النقل", "Transport crews")} />
          <SliderRow label={L(lang, "فرق المنحدر (الرفع والتركيب)", "Ramp crews (hauling & placing)")}
            value={`${fmtNum(lang, ramp)}${lang === "ar" ? "٪" : "%"}`}
            min={5} max={70} step={5} val={ramp} set={setRamp}
            ariaLabel={L(lang, "فرق المنحدر", "Ramp crews")} />
          <SliderRow label={L(lang, "حصص أكل العمال", "Worker rations")}
            value={`${fmtNum(lang, rations)}${lang === "ar" ? "٪" : "%"}`}
            min={20} max={100} step={10} val={rations} set={setRations}
            ariaLabel={L(lang, "حصص الأكل", "Rations")} />
        </div>
        <div className="mt-3">
          <Meter label={L(lang, "مخزون الغلال", "Grain stores")}
            pct={Math.min(100, build.grain / 14)} color="var(--gold)"
            right={`${fmtNum(lang, build.grain)} ${L(lang, "وحدة", "units")}`} />
        </div>
        {isFlood && !complete && (
          <p className="mt-3 flex items-center gap-1.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold text-accent">
            <Waves className="h-4 w-4 shrink-0" />
            {L(lang, "موسم الفيضان: النيل عالي والمراكب بتوصل لحد الموقع — النقل أسرع ٧٠٪. زوّد فرق النقل واستغل الموسم!",
              "Flood season: the Nile is high and barges reach the site — transport is 70% faster. Boost transport crews and exploit it!")}
          </p>
        )}
        <button type="button" disabled={crewSum !== 100 || complete}
          onClick={advanceSeason}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          <Hammer className="h-5 w-5" />
          {complete
            ? L(lang, "الهرم اكتمل — مبروك!", "Pyramid complete — congratulations!")
            : L(lang, "اشتغل موسم بناء", "Work a building season")}
        </button>
        <button type="button" onClick={() => save(freshBuild())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "ابدأ هرمًا جديدًا", "Start a new pyramid")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Wheat className="h-3.5 w-3.5 text-accent" />
          {L(lang, "سرعة البناء = أبطأ مرحلة (محجر/نقل/منحدر). وازن التلاتة وأكّل عمالك كويس.",
            "Build speed = the slowest stage (quarry/transport/ramp). Balance all three and feed your crews well.")}
          <Play className="hidden h-3.5 w-3.5" />
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
