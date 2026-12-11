// ورشة تصميم أزياء وخياطة — fashion design & sewing workshop.
// (Wow queue #6 of 14, 2026-12-11.) Design a garment on a live
// dress-form: garment type (dress, shirt, jacket), fabric with real
// properties and price per metre, two colours and a pattern
// (plain/stripes/dots/checks), cut choices (length, sleeves,
// neckline), and body measurements by size — then the workshop
// computes the fabric quantity in metres (with cutting waste), the
// full cost breakdown and a suggested selling price, and your
// design walks a little runway into a saved collection. Six learn
// cards, six challenges, 8-question final quiz (kind "fashion"),
// badge «مصمّم الأزياء».
import { useState } from "react";
import {
  Gem, Palette, Ruler, Save, Scissors, Shirt, Sparkles, Trash2,
} from "lucide-react";
import {
  ChipRow, L, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Garment = "dress" | "shirt" | "jacket";
type Fabric = "cotton" | "linen" | "silk" | "denim" | "wool";
type Pattern = "plain" | "stripes" | "dots" | "checks";
type Size = "S" | "M" | "L" | "XL";
const GARMENTS: Record<Garment, { ar: string; en: string; baseMetres: number; laborHours: number }> = {
  dress: { ar: "فستان", en: "Dress", baseMetres: 2.6, laborHours: 5 },
  shirt: { ar: "قميص", en: "Shirt", baseMetres: 1.7, laborHours: 3 },
  jacket: { ar: "جاكيت", en: "Jacket", baseMetres: 2.1, laborHours: 6 },
};
const FABRICS: Record<Fabric, { ar: string; en: string; price: number; noteAr: string; noteEn: string }> = {
  cotton: { ar: "قطن مصري", en: "Egyptian cotton", price: 180,
    noteAr: "مريح وبيتنفس، ملك الصيف المصري", noteEn: "Comfortable and breathable, king of Egyptian summer" },
  linen: { ar: "كتان", en: "Linen", price: 260,
    noteAr: "بارد وأنيق بس بيكرمش بسرعة", noteEn: "Cool and elegant but creases fast" },
  silk: { ar: "حرير", en: "Silk", price: 850,
    noteAr: "لمعة فاخرة وانسيابية، حساس في الخياطة", noteEn: "Luxurious sheen and drape, delicate to sew" },
  denim: { ar: "جينز (دنيم)", en: "Denim", price: 220,
    noteAr: "متين وعملي وبيعيش سنين", noteEn: "Tough, practical, lasts for years" },
  wool: { ar: "صوف", en: "Wool", price: 420,
    noteAr: "دافئ في الشتا وبيحتفظ بشكله", noteEn: "Warm in winter and holds its shape" },
};
const COLORS = [
  { id: "#0e6b5c", ar: "أخضر زمردي", en: "Emerald" },
  { id: "#c93a3a", ar: "أحمر", en: "Red" },
  { id: "#2471a3", ar: "أزرق", en: "Blue" },
  { id: "#b97e10", ar: "دهبي", en: "Gold" },
  { id: "#7c4dbd", ar: "بنفسجي", en: "Purple" },
  { id: "#e56b9f", ar: "وردي", en: "Pink" },
  { id: "#17352d", ar: "أسود مخضر", en: "Deep green-black" },
  { id: "#f2ead8", ar: "بيج فاتح", en: "Light beige" },
];
const SIZES: Record<Size, { chest: number; waist: number; factor: number }> = {
  S: { chest: 86, waist: 68, factor: 0.92 },
  M: { chest: 94, waist: 76, factor: 1 },
  L: { chest: 102, waist: 86, factor: 1.1 },
  XL: { chest: 112, waist: 98, factor: 1.22 },
};
interface Design {
  name: string; garment: Garment; fabric: Fabric; pattern: Pattern;
  color1: string; color2: string; size: Size; metres: number; cost: number;
}
const COLLECTION_KEY = "emtehanak-fashion-collection-v1";
function loadCollection(): Design[] {
  try {
    const raw = localStorage.getItem(COLLECTION_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as Design[];
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}

const LEARN: LearnCard[] = [
  { ar: "الأقمشة الطبيعية", en: "Natural fabrics",
    bAr: "القطن والكتان والحرير والصوف ألياف طبيعية بتتنفس وبتعيش. القطن المصري مشهور عالميًا بطول تيلته ونعومته. اختيار القماش حسب الموسم: كتان وقطن للصيف، صوف للشتا.",
    bEn: "Cotton, linen, silk and wool are natural fibres that breathe and last. Egyptian cotton is world-famous for its long staple and softness. Choose by season: linen and cotton for summer, wool for winter." },
  { ar: "المقاسات والباترون", en: "Measurements and the pattern",
    bAr: "قبل القص، الخياط بيرسم باترون (نموذج ورقي) على مقاسات الجسم: صدر ووسط وطول، وبيزود «راحة» سنتيمترات عشان اللبس يبقى مريح مش لازق. غلطة قياس واحدة بتبوظ القطعة كلها.",
    bEn: "Before cutting, a tailor drafts a pattern (paper template) from body measurements: chest, waist, length, plus centimetres of ease so the garment is comfortable, not skin-tight. One measuring mistake ruins the whole piece." },
  { ar: "حساب كمية القماش", en: "Calculating fabric quantity",
    bAr: "كمية القماش بتتوقف على نوع القطعة والمقاس وطولها وعرض القماش نفسه، وبيتزود حوالي ١٠٪ هالك قص. القماش المخطط أو المربعات بيحتاج زيادة عشان النقشة تظبط على الخياطات.",
    bEn: "Fabric quantity depends on garment type, size, length and the fabric's own width, plus about 10% cutting waste. Striped or checked fabric needs extra so the pattern matches at the seams." },
  { ar: "نظرية الألوان", en: "Colour theory",
    bAr: "الألوان المتقابلة على عجلة الألوان (زي الأزرق والبرتقالي) بتبرز بعضها، والألوان المتجاورة بتعمل انسجام هادي. قاعدة عملية: لون أساسي ٦٠٪ ولون مساعد ٣٠٪ ولمسة جريئة ١٠٪.",
    bEn: "Opposite colours on the wheel (like blue and orange) make each other pop; neighbouring colours create calm harmony. A practical rule: 60% main colour, 30% supporting, 10% bold accent." },
  { ar: "تكلفة القطعة وسعرها", en: "Garment cost and price",
    bAr: "سعر أي قطعة = قماش + خامات صغيرة (زراير وسوستة وخيط) + أجرة خياطة + هالك. المصمم الشاطر بيحسب التكلفة قبل ما يقص، وبيسعّر بهامش يغطي وقته ومجهوده.",
    bEn: "Any garment's price = fabric + notions (buttons, zip, thread) + sewing labour + waste. A smart designer costs it before cutting, and prices with a margin covering time and effort." },
  { ar: "الخياطة المستدامة", en: "Sustainable sewing",
    bAr: "صناعة الملابس من أكتر الصناعات استهلاكًا للمية والطاقة. قطعة متخيطة كويس من قماش طبيعي وبتعيش سنين أحسن للبيئة من عشر قطع رخيصة بتترمي. صلّح وعدّل قبل ما ترمي.",
    bEn: "Fashion is among the most water- and energy-hungry industries. One well-sewn natural-fibre piece lasting years beats ten cheap throwaways for the planet. Repair and alter before you discard." },
];
const QUIZ: QuizQ[] = [
  { qAr: "أنهي قماش أنسب لصيف مصر؟", qEn: "Which fabric suits Egypt's summer best?",
    optsAr: ["الصوف التقيل", "القطن أو الكتان", "الجلد", "الفراء"], optsEn: ["Heavy wool", "Cotton or linen", "Leather", "Fur"],
    answer: 1, whyAr: "الألياف الطبيعية الخفيفة بتتنفس وبتبرد الجسم.", whyEn: "Light natural fibres breathe and cool the body." },
  { qAr: "الباترون هو إيه؟", qEn: "What is a pattern in sewing?",
    optsAr: ["نقشة القماش", "نموذج ورقي للقص على المقاسات", "نوع خيط", "ماكينة خياطة"], optsEn: ["The fabric print", "A paper template for cutting to measurements", "A thread type", "A sewing machine"],
    answer: 1, whyAr: "الباترون بيترسم على مقاسات الجسم قبل قص القماش.", whyEn: "The pattern is drafted from body measurements before cutting fabric." },
  { qAr: "ليه بنزود حوالي ١٠٪ على كمية القماش؟", qEn: "Why add about 10% to fabric quantity?",
    optsAr: ["للتباهي", "هالك القص والخياطات", "القماش بيكبر", "غلطة حساب"], optsEn: ["To show off", "Cutting waste and seam allowances", "Fabric grows", "A maths mistake"],
    answer: 1, whyAr: "القص بيطلع فضلات، والخياطات بتاكل سنتيمترات.", whyEn: "Cutting leaves scraps and seams eat centimetres." },
  { qAr: "قاعدة توزيع الألوان العملية؟", qEn: "The practical colour-distribution rule?",
    optsAr: ["٥٠/٥٠", "٦٠٪ أساسي و٣٠٪ مساعد و١٠٪ لمسة", "١٠٠٪ لون واحد دايمًا", "كل الألوان بالتساوي"], optsEn: ["50/50", "60% main, 30% supporting, 10% accent", "Always 100% one colour", "All colours equally"],
    answer: 1, whyAr: "التوزيع ده بيدي توازن ولمسة جريئة محسوبة.", whyEn: "That split gives balance with a measured bold accent." },
  { qAr: "تكلفة القطعة بتشمل إيه؟", qEn: "What does a garment's cost include?",
    optsAr: ["القماش بس", "قماش وخامات صغيرة وأجرة خياطة وهالك", "الإعلان بس", "الشماعة"], optsEn: ["Fabric only", "Fabric, notions, sewing labour and waste", "Only advertising", "The hanger"],
    answer: 1, whyAr: "كل عنصر من دول بيتدفع فعلًا قبل ما القطعة تتباع.", whyEn: "Every one of those is really paid before the piece sells." },
  { qAr: "القطن المصري مشهور عالميًا ليه؟", qEn: "Why is Egyptian cotton world-famous?",
    optsAr: ["لونه أحمر", "طول التيلة والنعومة", "إنه صناعي", "رخيص جدًا"], optsEn: ["Its red colour", "Long staple and softness", "It is synthetic", "It is very cheap"],
    answer: 1, whyAr: "التيلة الطويلة بتعمل خيط أنعم وأقوى وأمتن.", whyEn: "Long staple makes softer, stronger, more durable yarn." },
  { qAr: "مقاس XL بيحتاج قماش…", qEn: "Size XL needs fabric…",
    optsAr: ["أقل من S", "أكتر من S", "نفس الكمية بالظبط", "مفيش قماش"], optsEn: ["Less than S", "More than S", "Exactly the same", "No fabric"],
    answer: 1, whyAr: "مقاسات أكبر يعني باترون أكبر وقماش أكتر.", whyEn: "Bigger measurements mean a bigger pattern and more fabric." },
  { qAr: "أحسن للبيئة إيه؟", qEn: "What is best for the environment?",
    optsAr: ["١٠ قطع رخيصة بتترمي", "قطعة متينة بتعيش سنين وبتتصلح", "رمي الملابس كل موسم", "أقمشة صناعية بس"], optsEn: ["10 cheap throwaway pieces", "One durable piece lasting years, repaired", "Discarding clothes every season", "Only synthetic fabrics"],
    answer: 1, whyAr: "المتانة والإصلاح بيقللوا استهلاك المية والطاقة والمخلفات.", whyEn: "Durability and repair cut water, energy and waste." },
];

export function FashionDesignScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-fashion-v1");
  const [garment, setGarment] = useState<Garment>("dress");
  const [fabric, setFabric] = useState<Fabric>("cotton");
  const [pattern, setPattern] = useState<Pattern>("stripes");
  const [color1, setColor1] = useState("#0e6b5c");
  const [color2, setColor2] = useState("#f2ead8");
  const [size, setSize] = useState<Size>("M");
  const [length, setLength] = useState(60); // cm added scale 40..100
  const [sleeves, setSleeves] = useState<"none" | "short" | "long">("short");
  const [collection, setCollection] = useState<Design[]>(() => loadCollection());
  const [designName, setDesignName] = useState("");
  const [walkKey, setWalkKey] = useState(0);

  const lengthFactor = 0.8 + (length - 40) / 60 * 0.55;
  const sleeveMetres = sleeves === "long" ? 0.45 : sleeves === "short" ? 0.25 : 0;
  const patternExtra = pattern === "checks" || pattern === "stripes" ? 1.08 : 1;
  const metres = (GARMENTS[garment].baseMetres * SIZES[size].factor * lengthFactor
    + sleeveMetres) * patternExtra * 1.1; // +10% cutting waste
  const fabricCost = metres * FABRICS[fabric].price;
  const notions = garment === "jacket" ? 140 : garment === "dress" ? 90 : 60;
  const labor = GARMENTS[garment].laborHours * 90;
  const totalCost = fabricCost + notions + labor;
  const selling = totalCost * 1.7;
  const hemY = 168 + (length - 40) / 60 * 62;

  const saveDesign = () => {
    const name = designName.trim()
      || L(lang, `تصميمي ${fmtNum(lang, collection.length + 1)}`, `My design ${collection.length + 1}`);
    const design: Design = {
      name, garment, fabric, pattern, color1, color2, size,
      metres: Math.round(metres * 10) / 10, cost: Math.round(totalCost),
    };
    const next = [...collection, design];
    setCollection(next); setDesignName("");
    try { localStorage.setItem(COLLECTION_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    setWalkKey((k) => k + 1);
    mark("saved");
    if (next.length >= 2) mark("collection2");
    if (totalCost <= 900) mark("budget");
    if (pattern !== "plain" && color1 !== color2) mark("pattern");
    if (size === "XL") mark("xl");
  };
  const deleteDesign = (i: number) => {
    const next = collection.filter((_, j) => j !== i);
    setCollection(next);
    try { localStorage.setItem(COLLECTION_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const patternDef = (
    <defs>
      <pattern id="fabric-pattern" width="18" height="18" patternUnits="userSpaceOnUse">
        <rect width="18" height="18" fill={color1} />
        {pattern === "stripes" && <rect x="0" width="7" height="18" fill={color2} />}
        {pattern === "dots" && <circle cx="9" cy="9" r="3.6" fill={color2} />}
        {pattern === "checks" && (
          <>
            <rect x="0" width="8" height="18" fill={color2} opacity="0.55" />
            <rect y="0" width="18" height="8" fill={color2} opacity="0.55" />
          </>
        )}
      </pattern>
    </defs>
  );
  const sleevePath = (side: 1 | -1) => {
    if (sleeves === "none") return null;
    const shoulderX = 200 + side * 42;
    const endY = sleeves === "long" ? 196 : 148;
    const endX = 200 + side * (sleeves === "long" ? 66 : 74);
    return (
      <path d={`M${shoulderX} 108 L${endX} ${endY} L${endX - side * 20} ${endY + 8} L${200 + side * 34} 128 Z`}
        fill="url(#fabric-pattern)" stroke="#00000033" strokeWidth="1.5" />
    );
  };

  const challenges = [
    flagChallenge("budget", "صمّم واحفظ قطعة تكلفتها ٩٠٠ جنيه أو أقل", "Design and save a piece costing 900 EGP or less"),
    flagChallenge("pattern", "احفظ تصميمًا منقوشًا بلونين مختلفين", "Save a patterned design in two different colours"),
    flagChallenge("xl", "احفظ تصميمًا بمقاس XL واحسب قماشه", "Save an XL design and calculate its fabric"),
    flagChallenge("collection2", "اجمع تصميمين في مجموعتك", "Collect two designs in your collection"),
    learnChallenge, quizChallenge,
  ];

  const colorPicker = (label: string, value: string, set: (c: string) => void) => (
    <div>
      <p className="text-xs font-bold text-dim">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {COLORS.map((c) => (
          <button key={c.id} type="button" aria-pressed={value === c.id}
            aria-label={L(lang, c.ar, c.en)} title={L(lang, c.ar, c.en)}
            onClick={() => set(c.id)}
            className="h-10 w-10 rounded-full border-2"
            style={{
              background: c.id,
              borderColor: value === c.id ? "var(--gold)" : "var(--border)",
              transform: value === c.id ? "scale(1.14)" : undefined,
            }} />
        ))}
      </div>
    </div>
  );

  return (
    <WowScreenShell {...props}
      titleAr="ورشة تصميم أزياء وخياطة" titleEn="Fashion Design & Sewing"
      icon={<Shirt className="h-5 w-5" />}
      introAr="أتيليه تصميم كامل: اختار القطعة والقماش (قطن مصري وكتان وحرير وجينز وصوف) ولونين ونقشة وقصّة ومقاس، وشوف تصميمك على المانيكان لحظة بلحظة — والورشة تحسب لك كمية القماش بالمتر مع هالك القص، والتكلفة كاملة، وسعر بيع مقترح. احفظ تصاميمك في مجموعة تمشي على منصة عرض. خلّص التحديات الستة واكسب شارة «مصمّم الأزياء»."
      introEn="A full design atelier: choose garment, fabric (Egyptian cotton, linen, silk, denim, wool), two colours, pattern, cut and size, and watch your design on the dress-form live — while the workshop computes fabric metres with cutting waste, full cost and a suggested selling price. Save designs into a runway collection. Finish all six challenges and earn the “Fashion Designer” badge."
      badgeAr="مصمّم الأزياء" badgeEn="Fashion Designer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="fashion"
      quizIntroAr="٨ أسئلة عن الأقمشة والباترون وحساب القماش والألوان والتكلفة — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on fabrics, patterns, fabric calculation, colour and cost — every correct answer earns 2 real account points."
      footnoteAr="الأسعار تقريبية تعليمية وبتتغير حسب السوق والجودة؛ كمية القماش تقدير عملي شامل هالك قص ١٠٪ وزيادة مطابقة نقشة للمخطط والمربعات."
      footnoteEn="Prices are illustrative teaching figures that vary by market and quality; fabric quantity is a practical estimate including 10% cutting waste and pattern-matching extra for stripes/checks.">
      <StationShell icon={<Sparkles className="h-5 w-5" />}
        title={L(lang, "المانيكان — تصميمك لحظة بلحظة", "The Dress-Form — Your Design Live")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={garment} set={setGarment}
            ariaLabel={L(lang, "نوع القطعة", "Garment type")}
            options={(Object.keys(GARMENTS) as Garment[]).map((id) => ({
              id, ar: GARMENTS[id].ar, en: GARMENTS[id].en }))} />
        </div>
        <div key={walkKey} className="pop-in mx-auto mt-2 max-w-sm">
          <svg viewBox="0 0 400 300" className="block w-full" role="img"
            aria-label={L(lang,
              `${GARMENTS[garment].ar} ${FABRICS[fabric].ar} على مانيكان`,
              `${GARMENTS[garment].en} in ${FABRICS[fabric].en} on a dress-form`)}>
            {patternDef}
            <rect x="0" y="0" width="400" height="300" rx="18" fill="var(--accent-soft)" />
            <ellipse cx="200" cy="282" rx="105" ry="10" fill="#000" opacity="0.14" />
            <rect x="196" y="238" width="8" height="42" fill="#8a5a2b" />
            <path d="M158 282 L200 262 L242 282" stroke="#8a5a2b" strokeWidth="7" fill="none" strokeLinecap="round" />
            <circle cx="200" cy="52" r="21" fill="#e8b08a" />
            <path d="M179 50 Q182 27 200 27 Q218 27 221 50 Q210 37 200 38 Q190 37 179 50Z" fill="#3a2a1c" />
            <rect x="191" y="70" width="18" height="16" fill="#e8b08a" />
            {sleevePath(-1)}
            {sleevePath(1)}
            {garment === "dress" && (
              <path d={`M162 92 Q200 80 238 92 L228 148 Q262 ${hemY - 18} 272 ${hemY} Q200 ${hemY + 16} 128 ${hemY} Q138 ${hemY - 18} 172 148 Z`}
                fill="url(#fabric-pattern)" stroke="#00000033" strokeWidth="1.5" />
            )}
            {garment === "shirt" && (
              <>
                <path d={`M160 92 Q200 80 240 92 L246 ${hemY} L154 ${hemY} Z`}
                  fill="url(#fabric-pattern)" stroke="#00000033" strokeWidth="1.5" />
                <line x1="200" y1="92" x2="200" y2={hemY} stroke="#00000044" strokeWidth="2" />
                {[112, 136, 160, 184].filter((y) => y < hemY - 8).map((y) => (
                  <circle key={y} cx="200" cy={y} r="3.4" fill={color2} stroke="#00000033" />
                ))}
                <path d="M182 86 L200 104 L218 86 L210 80 L200 90 L190 80Z" fill={color2} />
              </>
            )}
            {garment === "jacket" && (
              <>
                <path d={`M158 92 Q200 78 242 92 L250 ${hemY} L150 ${hemY} Z`}
                  fill="url(#fabric-pattern)" stroke="#00000033" strokeWidth="1.5" />
                <path d="M186 84 L200 150 L214 84 L228 92 L206 168 L194 168 L172 92Z" fill={color2} opacity="0.92" />
                <rect x="160" y={hemY - 34} width="30" height="20" rx="3" fill="none" stroke="#00000044" strokeWidth="2" />
                <rect x="210" y={hemY - 34} width="30" height="20" rx="3" fill="none" stroke="#00000044" strokeWidth="2" />
              </>
            )}
            <path d="M172 148 Q200 158 228 148" stroke={color2} strokeWidth="6" fill="none" />
          </svg>
        </div>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "طول القطعة", "Garment length")}
            value={`${fmtNum(lang, length + 40)} ${L(lang, "سم", "cm")}`}
            min={40} max={100} step={2} val={length} set={setLength}
            ariaLabel={L(lang, "طول القطعة", "Garment length")} />
        </div>
        <p className="mt-3.5 text-xs font-bold text-dim">{L(lang, "الأكمام", "Sleeves")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={sleeves} set={setSleeves}
            ariaLabel={L(lang, "الأكمام", "Sleeves")}
            options={[
              { id: "none", ar: "بدون أكمام", en: "Sleeveless" },
              { id: "short", ar: "أكمام قصيرة", en: "Short sleeves" },
              { id: "long", ar: "أكمام طويلة", en: "Long sleeves" },
            ]} />
        </div>
      </StationShell>

      <StationShell icon={<Palette className="h-5 w-5" />}
        title={L(lang, "القماش والألوان والنقشة", "Fabric, Colours & Pattern")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={fabric} set={setFabric}
            ariaLabel={L(lang, "القماش", "Fabric")}
            options={(Object.keys(FABRICS) as Fabric[]).map((id) => ({
              id, ar: `${FABRICS[id].ar} (${fmtNum(lang, FABRICS[id].price)}ج/م)`,
              en: `${FABRICS[id].en} (${FABRICS[id].price}/m)` }))} />
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {L(lang, FABRICS[fabric].noteAr, FABRICS[fabric].noteEn)}
        </p>
        <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
          {colorPicker(L(lang, "اللون الأساسي", "Main colour"), color1, setColor1)}
          {colorPicker(L(lang, "لون النقشة واللمسة", "Pattern & accent colour"), color2, setColor2)}
        </div>
        <p className="mt-3.5 text-xs font-bold text-dim">{L(lang, "النقشة", "Pattern")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={pattern} set={setPattern}
            ariaLabel={L(lang, "النقشة", "Pattern")}
            options={[
              { id: "plain", ar: "سادة", en: "Plain" },
              { id: "stripes", ar: "مخطط", en: "Stripes" },
              { id: "dots", ar: "منقط", en: "Dots" },
              { id: "checks", ar: "مربعات", en: "Checks" },
            ]} />
        </div>
      </StationShell>

      <StationShell icon={<Ruler className="h-5 w-5" />}
        title={L(lang, "المقاس وحساب القماش والتكلفة", "Size, Fabric & Cost Calculation")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={size} set={setSize}
            ariaLabel={L(lang, "المقاس", "Size")}
            options={(Object.keys(SIZES) as Size[]).map((id) => ({
              id, ar: `مقاس ${id}`, en: `Size ${id}` }))} />
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {L(lang,
            `مقاسات الجسم: صدر ${fmtNum(lang, SIZES[size].chest)} سم · وسط ${fmtNum(lang, SIZES[size].waist)} سم (+ راحة خياطة في الباترون)`,
            `Body measurements: chest ${SIZES[size].chest}cm · waist ${SIZES[size].waist}cm (+ sewing ease in the pattern)`)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatCard label={L(lang, "القماش المطلوب", "Fabric needed")}
            value={`${fmt1(lang, metres)} ${L(lang, "متر", "m")}`} />
          <StatCard label={L(lang, "تكلفة القماش", "Fabric cost")}
            value={`${fmtNum(lang, fabricCost)} ${L(lang, "ج", "EGP")}`} />
          <StatCard label={L(lang, "خامات + خياطة", "Notions + labour")}
            value={`${fmtNum(lang, notions + labor)} ${L(lang, "ج", "EGP")}`} />
          <StatCard label={L(lang, "التكلفة الكاملة", "Total cost")}
            value={`${fmtNum(lang, totalCost)} ${L(lang, "ج", "EGP")}`}
            color="var(--accent)" />
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-sm font-bold text-ink">
          <Gem className="h-4 w-4 text-accent" />
          {L(lang,
            `سعر بيع مقترح: ${fmtNum(lang, selling)} جنيه (تكلفة + هامش ٧٠٪ لوقتك ومجهودك)`,
            `Suggested selling price: ${fmtNum(lang, selling)} EGP (cost + 70% margin for your time and effort)`)}
        </p>
        <div className="mt-3 flex gap-2">
          <input value={designName} onChange={(e) => setDesignName(e.target.value)}
            placeholder={L(lang, "اسم التصميم…", "Design name…")}
            aria-label={L(lang, "اسم التصميم", "Design name")} maxLength={40}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink" />
          <button type="button" onClick={saveDesign}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
            <Save className="h-4 w-4" /> {L(lang, "احفظ التصميم", "Save design")}
          </button>
        </div>
      </StationShell>

      <StationShell icon={<Scissors className="h-5 w-5" />}
        title={L(lang, "مجموعتك — منصة العرض", "Your Collection — The Runway")}>
        {collection.length === 0 ? (
          <p className="mt-2.5 text-sm text-dim">
            {L(lang, "لسه مفيش تصاميم محفوظة — صمّم قطعتك الأولى واحفظها هنا.",
              "No saved designs yet — design your first piece and save it here.")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {collection.map((d, i) => (
              <li key={`${d.name}-${i}`}
                className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <span className="flex shrink-0 -space-x-1.5" dir="ltr">
                  <span className="h-7 w-7 rounded-full border-2 border-white" style={{ background: d.color1 }} />
                  <span className="h-7 w-7 rounded-full border-2 border-white" style={{ background: d.color2 }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold text-ink">{d.name}</span>
                  <span className="block text-xs text-dim">
                    {L(lang, GARMENTS[d.garment].ar, GARMENTS[d.garment].en)} ·{" "}
                    {L(lang, FABRICS[d.fabric].ar, FABRICS[d.fabric].en)} · {d.size} ·{" "}
                    {fmt1(lang, d.metres)} {L(lang, "متر", "m")} · {fmtNum(lang, d.cost)} {L(lang, "ج", "EGP")}
                  </span>
                </span>
                <button type="button" onClick={() => deleteDesign(i)}
                  aria-label={L(lang, `امسح ${d.name}`, `Delete ${d.name}`)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-bad">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
