// ترميم آثار فرعونية — Pharaonic artifact restoration lab.
// (Wow queue wave 2, #2 of 14, 2026-12-12.) Four broken artifacts
// arrive at your conservation lab: reassemble the fragments in the
// right slots, clean centuries of dirt gently (over-cleaning damages
// the surface), X-ray the piece to find hidden cracks and inscriptions,
// then identify its age and story. Six learn cards, six challenges,
// 8-question final quiz (kind "restoration"), badge «مرمّم الآثار».
import { useMemo, useState } from "react";
import {
  Brush, Landmark, RotateCcw, ScanSearch, Sparkles,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Artifact {
  id: string; ar: string; en: string; glyph: string; color: string;
  frags: string[]; // glyphs per slot (correct order)
  eraAr: string; eraEn: string;
  optionsAr: string[]; optionsEn: string[]; answer: number;
  storyAr: string; storyEn: string;
  marks: { x: number; y: number; ar: string; en: string }[];
}
const ARTIFACTS: Artifact[] = [
  {
    id: "osiris", ar: "تمثال أوزيريس البرونزي", en: "Bronze Osiris statuette",
    glyph: "𓀭", color: "#8a6d2f",
    frags: ["𓁶", "𓂀", "𓋹", "𓆣", "𓅃", "𓊵"],
    eraAr: "العصر المتأخر (٦٦٤–٣٣٢ ق.م)", eraEn: "Late Period (664–332 BC)",
    optionsAr: ["الدولة القديمة — عصر بناة الأهرام", "العصر المتأخر — قبل دخول الإسكندر", "العصر الروماني", "العصر الإسلامي"],
    optionsEn: ["Old Kingdom — pyramid builders", "Late Period — before Alexander", "Roman era", "Islamic era"],
    answer: 1,
    storyAr: "تماثيل أوزيريس البرونزية الصغيرة كان المؤمنون بيقدموها نذور في المعابد طلبًا للبركة في العالم الآخر، واتعمل منها مئات الآلاف في العصر المتأخر.",
    storyEn: "Small bronze Osiris figures were votive offerings left in temples for blessings in the afterlife; hundreds of thousands were made in the Late Period.",
    marks: [
      { x: 30, y: 34, ar: "شرخ داخلي في الرقبة", en: "Internal neck crack" },
      { x: 62, y: 58, ar: "نقش هيروغليفي مخفي تحت الصدأ", en: "Hidden hieroglyphs under corrosion" },
      { x: 45, y: 82, ar: "قلب صبّ طيني جوه التمثال", en: "Clay casting core inside" },
    ],
  },
  {
    id: "scarab", ar: "جعران القلب من البازلت", en: "Basalt heart scarab",
    glyph: "𓆣", color: "#3c4a42",
    frags: ["𓆣", "𓇋", "𓏏", "𓊹", "𓂋", "𓆑"],
    eraAr: "الدولة الحديثة (١٥٥٠–١٠٧٠ ق.م)", eraEn: "New Kingdom (1550–1070 BC)",
    optionsAr: ["الدولة الحديثة — عصر الإمبراطورية", "العصر الحجري", "العصر البطلمي", "الدولة الوسطى"],
    optionsEn: ["New Kingdom — empire age", "Stone Age", "Ptolemaic era", "Middle Kingdom"],
    answer: 0,
    storyAr: "جعران القلب كان بيتحط على صدر المومياء مكان القلب، وعليه تعويذة من كتاب الموتى بتطلب من القلب ما يشهدش ضد صاحبه في محاكمة العالم الآخر.",
    storyEn: "A heart scarab was placed on the mummy's chest over the heart, inscribed with a Book of the Dead spell asking the heart not to testify against its owner at the afterlife judgement.",
    marks: [
      { x: 38, y: 40, ar: "سطور التعويذة منقوشة على القاعدة", en: "Spell lines carved on the base" },
      { x: 66, y: 62, ar: "ثقب تعليق للخيط الذهبي", en: "Suspension hole for a gold cord" },
      { x: 50, y: 80, ar: "ترميم قديم بلاصق راتنجي", en: "Ancient resin repair" },
    ],
  },
  {
    id: "alabaster", ar: "إناء ألباستر للعطور", en: "Alabaster perfume jar",
    glyph: "𓎟", color: "#c9a86a",
    frags: ["𓎟", "𓏋", "𓂧", "𓏏", "𓊪", "𓎛"],
    eraAr: "الدولة القديمة (٢٦٨٦–٢١٨١ ق.م)", eraEn: "Old Kingdom (2686–2181 BC)",
    optionsAr: ["العصر الروماني", "الدولة الحديثة", "الدولة القديمة — عصر بناة الأهرام", "العصر المتأخر"],
    optionsEn: ["Roman era", "New Kingdom", "Old Kingdom — pyramid builders", "Late Period"],
    answer: 2,
    storyAr: "أواني الألباستر الشفافة كانت لحفظ الزيوت والعطور الغالية في مقابر الدولة القديمة، والحجر كان بييجي من محاجر حتنوب في المنيا وبيتشكل بأدوات نحاسية ورمل.",
    storyEn: "Translucent alabaster jars held precious oils and perfumes in Old Kingdom tombs; the stone came from Hatnub quarries near Minya and was shaped with copper tools and sand.",
    marks: [
      { x: 34, y: 30, ar: "اسم الملك منقوش على الكتف", en: "King's name carved on the shoulder" },
      { x: 60, y: 55, ar: "بقايا زيت عطري متصلبة", en: "Solidified perfumed oil residue" },
      { x: 48, y: 78, ar: "علامات الحفر الدائري من الداخل", en: "Rotary drilling marks inside" },
    ],
  },
  {
    id: "mask", ar: "قناع مومياء مذهّب", en: "Gilded mummy mask",
    glyph: "𓁹", color: "#b97e10",
    frags: ["𓁹", "𓂀", "𓆓", "𓇯", "𓋴", "𓊹"],
    eraAr: "العصر البطلمي (٣٣٢–٣٠ ق.م)", eraEn: "Ptolemaic era (332–30 BC)",
    optionsAr: ["الدولة القديمة", "العصر البطلمي — بعد الإسكندر الأكبر", "العصر الحجري الحديث", "الدولة الوسطى"],
    optionsEn: ["Old Kingdom", "Ptolemaic era — after Alexander", "Neolithic", "Middle Kingdom"],
    answer: 1,
    storyAr: "أقنعة الكرتوناج المذهبة من العصر البطلمي كانت بتتعمل من طبقات كتان وبردي ملزوقة بالجص ومدهونة بالدهب، ووشها بيصوّر الميت في صورة إلهية شابة للأبد.",
    storyEn: "Ptolemaic gilded cartonnage masks were made of linen and papyrus layers glued with plaster and covered in gold, showing the deceased forever young and divine.",
    marks: [
      { x: 36, y: 36, ar: "طبقات الكتان تحت الجص", en: "Linen layers under the plaster" },
      { x: 64, y: 52, ar: "عينان مطعّمتان بالزجاج", en: "Glass-inlaid eyes" },
      { x: 50, y: 84, ar: "نص جنائزي على الظهر", en: "Funerary text on the back" },
    ],
  },
];

const LEARN: LearnCard[] = [
  { ar: "الترميم مش تجميل", en: "Conservation is not beautifying",
    bAr: "هدف المرمّم يحافظ على القطعة ويوقف تلفها من غير ما يزوّر تاريخها: أي إضافة جديدة لازم تبقى معروفة وقابلة للإزالة، والتنضيف الزيادة بيمسح أدلة أثرية مهمة.",
    bEn: "A conservator preserves the object and stops decay without faking its history: additions must be recognisable and reversible, and over-cleaning erases vital archaeological evidence." },
  { ar: "الأشعة السينية بتكشف المخفي", en: "X-rays reveal the hidden",
    bAr: "الأشعة السينية والتصوير المقطعي بيبينوا الشروخ الداخلية والترميمات القديمة والنقوش المستخبية تحت الصدأ من غير ما نفك القطعة — كده اكتشفوا تفاصيل جوه مومياوات وتماثيل مقفولة.",
    bEn: "X-rays and CT scans show internal cracks, old repairs and inscriptions hidden under corrosion without opening the object — revealing details inside mummies and sealed statues." },
  { ar: "مرض البرونز", en: "Bronze disease",
    bAr: "البرونز القديم ممكن يصاب بـ«مرض البرونز»: بقع خضراء بودرية من كلوريد النحاس بتاكل المعدن وبتتنشط بالرطوبة. علاجها تنضيف دقيق وتجفيف وعزل القطعة عن الهوا الرطب.",
    bEn: "Ancient bronze can suffer 'bronze disease': powdery green copper-chloride spots that eat the metal and reactivate with humidity. Treatment is careful cleaning, drying and isolating the piece from damp air." },
  { ar: "تأريخ القطعة", en: "Dating an artifact",
    bAr: "المرمّم والأثري بيأرخوا القطعة من أسلوب النحت والنقوش والخامة ومكان الاكتشاف، وأحيانًا بتحليل الكربون المشع للمواد العضوية زي الخشب والكتان.",
    bEn: "Conservators and archaeologists date a piece from carving style, inscriptions, material and find-spot, sometimes with radiocarbon analysis of organic materials like wood and linen." },
  { ar: "الكرتوناج", en: "Cartonnage",
    bAr: "الكرتوناج مادة مصرية قديمة شبه الورق المقوى: طبقات كتان أو بردي ملزوقة بالجص، كانت بتتعمل منها أقنعة المومياوات وأغطية الجسم وتتدهن وتتذهب.",
    bEn: "Cartonnage is an ancient Egyptian material like papier-mâché: layers of linen or papyrus glued with plaster, used for mummy masks and body covers, then painted and gilded." },
  { ar: "من الحفر للمتحف", en: "From excavation to museum",
    bAr: "القطعة بتتوثق بالصور والقياسات مكان ما اتلقت، وبعدين تتنقل بحرص للمعمل: تثبيت، تنضيف، تجميع، ودراسة، لحد ما تبقى جاهزة للعرض في فاترينة بدرجة حرارة ورطوبة ثابتة.",
    bEn: "An artifact is documented with photos and measurements where found, then moved carefully to the lab: stabilising, cleaning, joining and study, until it is ready for a climate-controlled display case." },
];
const QUIZ: QuizQ[] = [
  { qAr: "هدف الترميم الأساسي إيه؟", qEn: "The main goal of conservation is…",
    optsAr: ["تخلي القطعة شكلها جديد", "الحفاظ عليها ووقف تلفها من غير تزوير تاريخها", "بيعها أغلى", "تلوينها"], optsEn: ["Make it look brand new", "Preserve it and stop decay without faking history", "Sell it for more", "Paint it"],
    answer: 1, whyAr: "أي إضافة لازم تبقى معروفة وقابلة للإزالة.", whyEn: "Additions must be recognisable and reversible." },
  { qAr: "الأشعة السينية بتفيد المرمّم في إيه؟", qEn: "X-rays help conservators…",
    optsAr: ["تلوين القطعة", "كشف الشروخ والنقوش المخفية من غير فك القطعة", "تسخين المعدن", "قياس الوزن"], optsEn: ["Colour the piece", "Reveal hidden cracks and inscriptions without opening it", "Heat the metal", "Weigh it"],
    answer: 1, whyAr: "بتشوف جوه القطعة قبل أي تدخل.", whyEn: "They see inside before any intervention." },
  { qAr: "«مرض البرونز» سببه إيه؟", qEn: "Bronze disease is caused by…",
    optsAr: ["الحشرات", "كلوريد النحاس والرطوبة", "الشمس", "الرمل"], optsEn: ["Insects", "Copper chlorides and humidity", "Sunlight", "Sand"],
    answer: 1, whyAr: "بقع خضراء بودرية بتاكل المعدن وبتتنشط بالرطوبة.", whyEn: "Powdery green spots eat the metal, reactivated by damp." },
  { qAr: "جعران القلب كان بيتحط فين؟", qEn: "Where was a heart scarab placed?",
    optsAr: ["في الإيد", "على صدر المومياء مكان القلب", "تحت الراس", "في صندوق لوحده"], optsEn: ["In the hand", "On the mummy's chest over the heart", "Under the head", "In a separate box"],
    answer: 1, whyAr: "وعليه تعويذة من كتاب الموتى.", whyEn: "With a Book of the Dead spell inscribed on it." },
  { qAr: "الكرتوناج مصنوع من إيه؟", qEn: "Cartonnage is made of…",
    optsAr: ["حديد وخشب", "طبقات كتان أو بردي بالجص", "زجاج", "جلد بس"], optsEn: ["Iron and wood", "Linen or papyrus layers with plaster", "Glass", "Leather only"],
    answer: 1, whyAr: "زي الورق المقوى، وبيتعمل منه أقنعة المومياوات.", whyEn: "Like papier-mâché, used for mummy masks." },
  { qAr: "التنضيف الزيادة خطر لأنه…", qEn: "Over-cleaning is dangerous because it…",
    optsAr: ["بياخد وقت", "بيمسح أدلة أثرية وسطح القطعة الأصلي", "بيستهلك ماء", "بيغير الوزن"], optsEn: ["Takes time", "Erases archaeological evidence and the original surface", "Uses water", "Changes the weight"],
    answer: 1, whyAr: "الصدأ والطبقات القديمة نفسها وثائق تاريخية.", whyEn: "Corrosion layers themselves are historical documents." },
  { qAr: "تأريخ قطعة أثرية بيتم بإيه؟", qEn: "An artifact is dated by…",
    optsAr: ["لونها بس", "الأسلوب والنقوش والخامة ومكان الاكتشاف", "حجمها", "سعرها"], optsEn: ["Colour only", "Style, inscriptions, material and find-spot", "Size", "Price"],
    answer: 1, whyAr: "وأحيانًا الكربون المشع للمواد العضوية.", whyEn: "Sometimes plus radiocarbon for organics." },
  { qAr: "تماثيل أوزيريس البرونزية الصغيرة كانت…", qEn: "Small bronze Osiris figures were…",
    optsAr: ["ألعاب أطفال", "نذور بتتقدم في المعابد", "عملات", "أدوات مطبخ"], optsEn: ["Children's toys", "Votive offerings left in temples", "Coins", "Kitchen tools"],
    answer: 1, whyAr: "اتعمل منها مئات الآلاف في العصر المتأخر.", whyEn: "Hundreds of thousands were made in the Late Period." },
];

const TRAY_ORDER = [3, 0, 5, 1, 4, 2];

export function RestorationScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-restoration-v1");
  const [idx, setIdx] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [dirt, setDirt] = useState(100);
  const [damage, setDamage] = useState(0);
  const [xray, setXray] = useState(false);
  const [found, setFound] = useState<number[]>([]);
  const [identified, setIdentified] = useState<boolean | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("emtehanak-restoration-done");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch { return []; }
  });
  const [log, setLog] = useState("");
  const art = ARTIFACTS[idx] ?? ARTIFACTS[0]!;
  const assembled = placed.length >= 6;
  const cleaned = dirt <= 12;
  const xrayDone = found.length >= 3;
  const complete = assembled && cleaned && xrayDone && identified === true;

  const resetPiece = (next: number) => {
    setIdx(next); setPlaced([]); setSelected(null); setDirt(100);
    setDamage(0); setXray(false); setFound([]); setIdentified(null); setLog("");
  };

  const tapSlot = (slot: number) => {
    if (selected === null || placed.includes(slot)) return;
    if (selected === slot) {
      const next = [...placed, slot];
      setPlaced(next); setSelected(null);
      setLog(next.length >= 6
        ? L(lang, "اتجمعت القطعة كلها! دلوقتي نضّفها بحرص.", "Fully reassembled! Now clean it gently.")
        : L(lang, "قطعة في مكانها الصح.", "Fragment in its correct place."));
    } else {
      setDamage((d) => Math.min(100, d + 4));
      setLog(L(lang, "دي مش مكانها — جرّب مكان تاني بحرص، الضغط الزيادة بيضر الحواف.",
        "Wrong slot — try elsewhere gently; forcing damages the edges."));
    }
  };

  const clean = (tool: "brush" | "swab" | "solvent") => {
    if (!assembled || dirt <= 0) return;
    const power = tool === "brush" ? 14 : tool === "swab" ? 22 : 38;
    const risk = tool === "brush" ? 1 : tool === "swab" ? 4 : 12;
    const nextDirt = Math.max(0, dirt - power);
    // Cleaning an already-clean surface damages it.
    const extra = dirt <= 12 ? risk * 2 : risk;
    setDirt(nextDirt);
    setDamage((d) => Math.min(100, d + extra));
    setLog(nextDirt <= 12
      ? L(lang, "بقت نضيفة! وقّف التنضيف هنا — الزيادة هتمسح السطح الأصلي.",
          "Clean! Stop here — more would erase the original surface.")
      : L(lang, "الأوساخ بتقل… كمّل بأدوات أخف كل ما تقرب من النضافة.",
          "Dirt is lifting… switch to gentler tools as you near clean."));
  };

  const finishPiece = () => {
    if (!complete) return;
    const next = doneIds.includes(art.id) ? doneIds : [...doneIds, art.id];
    setDoneIds(next);
    try { localStorage.setItem("emtehanak-restoration-done", JSON.stringify(next)); } catch { /* private */ }
    mark("first");
    if (next.length >= 4) mark("allfour");
    if (damage < 20) mark("gentle");
    if (xrayDone) mark("xray");
    setLog(L(lang, `«${art.ar}» جاهزة للعرض في المتحف! ${art.storyAr}`,
      `“${art.en}” is ready for the museum! ${art.storyEn}`));
  };

  const challenges = [
    flagChallenge("first", "رمّم أول قطعة أثرية كاملة", "Restore your first artifact completely"),
    flagChallenge("allfour", "رمّم القطع الأربع كلها", "Restore all four artifacts"),
    flagChallenge("gentle", "اخلص قطعة بضرر أقل من ٢٠٪", "Finish a piece with under 20% damage"),
    flagChallenge("xray", "اكتشف العلامات المخفية الثلاث بالأشعة", "Find all three hidden marks with X-ray"),
    learnChallenge, quizChallenge,
  ];

  const tray = useMemo(() => TRAY_ORDER.filter((f) => !placed.includes(f)), [placed]);

  return (
    <WowScreenShell {...props}
      titleAr="ترميم آثار فرعونية" titleEn="Pharaonic Restoration Lab"
      icon={<Landmark className="h-5 w-5" />}
      introAr="أربع قطع أثرية مكسورة وصلت معمل الترميم بتاعك: جمّع الشظايا في أماكنها، نضّف أوساخ آلاف السنين بحرص من غير ما تضر السطح، افحص بالأشعة السينية واكتشف العلامات المخفية، وبعدين حدّد عمر كل قطعة وقصتها. خلّص التحديات الستة واكسب شارة «مرمّم الآثار»."
      introEn="Four broken artifacts reached your conservation lab: reassemble the fragments, clean away millennia of dirt without harming the surface, X-ray each piece to find hidden marks, then identify its age and story. Finish all six challenges and earn the “Artifact Conservator” badge."
      badgeAr="مرمّم الآثار" badgeEn="Artifact Conservator"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="restoration"
      quizIntroAr="٨ أسئلة عن الترميم والأشعة ومرض البرونز والكرتوناج وتأريخ القطع — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on conservation, X-rays, bronze disease, cartonnage and dating — every correct answer earns 2 real account points."
      footnoteAr="القطع الأربع نماذج تعليمية لأنواع حقيقية من الآثار المصرية وعصورها وقصصها موثقة؛ خطوات المعمل تبسيط لشغل المرمّمين الحقيقي."
      footnoteEn="The four pieces are teaching models of real Egyptian artifact types with documented eras and stories; lab steps simplify real conservation work.">
      <StationShell icon={<Landmark className="h-5 w-5" />}
        title={L(lang, "معمل الترميم", "Conservation Lab")}>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "اختيار القطعة", "Choose artifact")}>
          {ARTIFACTS.map((a, i) => (
            <button key={a.id} type="button" aria-pressed={idx === i}
              onClick={() => resetPiece(i)}
              className="min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={idx === i
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
              {doneIds.includes(a.id) ? "✓ " : ""}{L(lang, a.ar, a.en)}
            </button>
          ))}
        </div>

        <div className="relative mt-3 overflow-hidden rounded-2xl"
          style={{ background: xray ? "#0d1b26" : "#f3ead8" }}>
          <svg viewBox="0 0 400 210" className="block w-full" role="img"
            aria-label={L(lang, art.ar, art.en)}>
            <rect x="0" y="0" width="400" height="210" fill={xray ? "#0d1b26" : "#f3ead8"} />
            <ellipse cx="200" cy="188" rx="120" ry="12" fill={xray ? "#16303f" : "#e2d3ae"} />
            <text x="200" y="128" textAnchor="middle" fontSize="118"
              fill={xray ? "#7ec8e3" : art.color}
              opacity={assembled ? (xray ? 0.85 : 1 - dirt / 220) : 0.18}>
              {art.glyph}
            </text>
            {xray && art.marks.map((m, i) => (
              <g key={i}>
                <circle cx={(m.x / 100) * 400} cy={(m.y / 100) * 210} r="13"
                  fill="none" stroke={found.includes(i) ? "#3fce8b" : "#ffc53d"}
                  strokeWidth="2.5" strokeDasharray="4 3" />
                <text x={(m.x / 100) * 400} y={(m.y / 100) * 210 + 4} textAnchor="middle"
                  fontSize="12" fontWeight="900" fill={found.includes(i) ? "#3fce8b" : "#ffc53d"}>
                  {found.includes(i) ? "✓" : "?"}
                </text>
              </g>
            ))}
            <text x="200" y="26" textAnchor="middle" fontSize="14" fontWeight="900"
              fill={xray ? "#bfe3f2" : "#5d4a1f"}>
              {xray
                ? L(lang, "فحص بالأشعة السينية — دوس على الدوائر", "X-ray scan — tap the circles")
                : L(lang, art.ar, art.en)}
            </text>
          </svg>
          {xray && art.marks.map((m, i) => (
            <button key={i} type="button"
              aria-label={L(lang, `علامة مخفية ${fmtNum(lang, i + 1)}`, `Hidden mark ${i + 1}`)}
              onClick={() => {
                if (found.includes(i)) return;
                const next = [...found, i];
                setFound(next);
                setLog(L(lang, `اكتشفت: ${m.ar}`, `Discovered: ${m.en}`));
                if (next.length >= 3) mark("xray");
              }}
              className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${m.x}%`, top: `${m.y}%` }} />
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "التجميع", "Assembled")} value={`${fmtNum(lang, placed.length)}/${fmtNum(lang, 6)}`} />
          <StatCard label={L(lang, "الأوساخ", "Dirt")} value={`${fmtNum(lang, dirt)}٪`} />
          <StatCard label={L(lang, "الضرر", "Damage")} value={`${fmtNum(lang, damage)}٪`}
            color={damage >= 35 ? "var(--bad)" : "var(--good)"} />
          <StatCard label={L(lang, "علامات الأشعة", "X-ray marks")} value={`${fmtNum(lang, found.length)}/${fmtNum(lang, 3)}`} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "نضافة القطعة", "Cleanliness")} pct={100 - dirt}
            color="var(--good)" right={`${fmtNum(lang, 100 - dirt)}٪`} />
          <Meter label={L(lang, "سلامة السطح", "Surface safety")} pct={100 - damage}
            color={damage >= 35 ? "#d64545" : "#b97e10"} right={`${fmtNum(lang, 100 - damage)}٪`} />
        </div>
        {log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {log}
          </p>
        )}

        {!assembled && (
          <div className="mt-4">
            <p className="text-sm font-bold text-ink">
              {L(lang, "١) اختار شظية من الصينية وبعدين دوس على مكانها في القطعة:",
                "1) Pick a fragment from the tray, then tap its slot:")}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[0, 1, 2, 3, 4, 5].map((slot) => (
                <button key={slot} type="button" onClick={() => tapSlot(slot)}
                  aria-label={L(lang, `مكان الشظية ${fmtNum(lang, slot + 1)}`, `Fragment slot ${slot + 1}`)}
                  className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-dashed text-3xl"
                  style={{
                    borderColor: placed.includes(slot) ? "var(--good)" : "var(--border)",
                    background: placed.includes(slot) ? "var(--good-soft)" : "var(--bg)",
                    color: art.color,
                  }}>
                  {placed.includes(slot) ? art.frags[slot] : "·"}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {tray.map((f) => (
                <button key={f} type="button" aria-pressed={selected === f}
                  aria-label={L(lang, `شظية ${art.frags[f]}`, `Fragment ${art.frags[f]}`)}
                  onClick={() => setSelected(f)}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-2xl"
                  style={{
                    borderColor: selected === f ? "var(--accent)" : "var(--border)",
                    background: selected === f ? "var(--accent-soft)" : "var(--surface)",
                    color: art.color,
                  }}>
                  {art.frags[f]}
                </button>
              ))}
            </div>
          </div>
        )}

        {assembled && (
          <div className="mt-4">
            <p className="text-sm font-bold text-ink">
              {L(lang, "٢) نضّف بحرص — الفرشة أأمن، والمذيب أقوى وأخطر:",
                "2) Clean gently — brush is safest, solvent strongest and riskiest:")}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button type="button" onClick={() => clean("brush")}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                <Brush className="h-4 w-4 text-accent" /> {L(lang, "فرشة ناعمة", "Soft brush")}
              </button>
              <button type="button" onClick={() => clean("swab")}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                <Sparkles className="h-4 w-4 text-accent" /> {L(lang, "مسحة قطن", "Cotton swab")}
              </button>
              <button type="button" onClick={() => clean("solvent")}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink">
                <Sparkles className="h-4 w-4" style={{ color: "var(--bad)" }} /> {L(lang, "مذيب قوي", "Strong solvent")}
              </button>
            </div>
            <button type="button" aria-pressed={xray} onClick={() => setXray((x) => !x)}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
              style={{ background: xray ? "#2471a3" : "#3c4a42" }}>
              <ScanSearch className="h-5 w-5" />
              {xray ? L(lang, "اقفل الأشعة", "Turn X-ray off")
                : L(lang, "٣) افحص بالأشعة السينية", "3) X-ray inspection")}
            </button>
          </div>
        )}

        {assembled && cleaned && xrayDone && identified !== true && (
          <div className="mt-4">
            <p className="text-sm font-bold text-ink">
              {L(lang, "٤) القطعة دي من أي عصر؟", "4) Which era is this piece from?")}
            </p>
            <div className="mt-2 grid gap-2">
              {(lang === "ar" ? art.optionsAr : art.optionsEn).map((opt, i) => (
                <button key={opt} type="button"
                  onClick={() => {
                    const ok = i === art.answer;
                    setIdentified(ok);
                    setLog(ok
                      ? L(lang, `صح! ${art.eraAr}.`, `Correct! ${art.eraEn}.`)
                      : L(lang, "مش دي — راجع الأسلوب والخامة وجرّب تاني.", "Not quite — check style and material, try again."));
                  }}
                  className="min-h-11 rounded-2xl border border-line bg-bg px-3.5 text-start text-sm font-bold text-ink">
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {complete && !doneIds.includes(art.id) && (
          <button type="button" onClick={finishPiece}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Landmark className="h-5 w-5" />
            {L(lang, "اعرضها في المتحف", "Put it on museum display")}
          </button>
        )}
        {doneIds.includes(art.id) && (
          <p className="mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
            style={{ background: "var(--gold-soft)" }} role="status">
            {L(lang, `معروضة في المتحف ✓ — ${art.storyAr}`, `On museum display ✓ — ${art.storyEn}`)}
          </p>
        )}
        <button type="button" onClick={() => resetPiece(idx)}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "ابدأ القطعة من الأول", "Restart this piece")}
        </button>
      </StationShell>
    </WowScreenShell>
  );
}
