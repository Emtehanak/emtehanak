// بنك القوانين والمعادلات التفاعلي — interactive laws & formulas bank.
//
// Built-in curriculum reference content: the core laws of mathematics,
// physics and chemistry taught in the Egyptian prep & secondary
// curriculum. Every law carries its formula, a plain explanation in
// Arabic and English, a worked example, and — the interactive part —
// a small experimental calculator: the student types real values for
// the law's variables and the result (with its working steps) is
// computed live, in the browser, from the law's own formula. Nothing
// is fetched and no result is invented: each calculator is the exact
// formula it sits under, evaluated on the student's own numbers.

export type LawSubject = "math" | "physics" | "chemistry";

export interface LawVar {
  key: string;
  symbol: string;
  nameAr: string;
  nameEn: string;
  unitAr: string;
  unitEn: string;
  def: number;
}

/**
 * The values handed to a law's calculator. Every variable key used by
 * any law is declared as a plain number here (the calculator always
 * fills every declared variable of the law being computed), so the
 * compute functions can read their keys directly under
 * noUncheckedIndexedAccess.
 */
export interface LawValues {
  a: number; a1: number; act: number; b: number; c: number; c1: number; c2: number;
  d: number; dt: number; f: number; g: number; h: number; i: number; k: number;
  lam: number; m: number; mm: number; n: number; "new": number; old: number;
  p: number; r: number; solute: number; solution: number; t: number; theo: number;
  u: number; v: number; v1: number; v2: number; v3: number; v4: number;
  w: number; x: number; x1: number; x2: number; y1: number; y2: number;
}

/** Build a complete LawValues from a sparse record (missing keys → 0). */
export function toLawValues(rec: Record<string, number>): LawValues {
  const g = (k: string): number => rec[k] ?? 0;
  return {
    a: g("a"), a1: g("a1"), act: g("act"), b: g("b"), c: g("c"), c1: g("c1"), c2: g("c2"),
    d: g("d"), dt: g("dt"), f: g("f"), g: g("g"), h: g("h"), i: g("i"), k: g("k"),
    lam: g("lam"), m: g("m"), mm: g("mm"), n: g("n"), new: g("new"), old: g("old"),
    p: g("p"), r: g("r"), solute: g("solute"), solution: g("solution"), t: g("t"), theo: g("theo"),
    u: g("u"), v: g("v"), v1: g("v1"), v2: g("v2"), v3: g("v3"), v4: g("v4"),
    w: g("w"), x: g("x"), x1: g("x1"), x2: g("x2"), y1: g("y1"), y2: g("y2"),
  };
}

export interface LawResult {
  displayAr: string;
  displayEn: string;
  stepsAr: string;
  stepsEn: string;
  ok: boolean;
}

export interface Law {
  id: string;
  subject: LawSubject;
  categoryAr: string;
  categoryEn: string;
  nameAr: string;
  nameEn: string;
  formula: string;
  descAr: string;
  descEn: string;
  vars: LawVar[];
  resultSymbol: string;
  resultNameAr: string;
  resultNameEn: string;
  resultUnitAr: string;
  resultUnitEn: string;
  exampleAr: string;
  exampleEn: string;
  compute: (v: LawValues) => LawResult;
}

/** Trim a number for display: up to 4 decimal places, no trailing zeros. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toFixed(4)));
}

function ok(value: number, unitAr: string, unitEn: string, stepsAr: string, stepsEn: string): LawResult {
  return {
    ok: true,
    displayAr: `${fmt(value)} ${unitAr}`.trim(),
    displayEn: `${fmt(value)} ${unitEn}`.trim(),
    stepsAr,
    stepsEn,
  };
}
function err(msgAr: string, msgEn: string): LawResult {
  return { ok: false, displayAr: msgAr, displayEn: msgEn, stepsAr: msgAr, stepsEn: msgEn };
}
const DIV0 = () => err("لا يمكن القسمة على صفر — غيّر القيمة الصفرية.", "Division by zero is not allowed — change the zero value.");

type Row = Omit<Law, "id" | "subject"> & { slug: string };
function build(subject: LawSubject, rows: Row[]): Law[] {
  return rows.map(({ slug, ...rest }) => ({ id: `${subject}-${slug}`, subject, ...rest }));
}

// ==================== Mathematics ====================

const math = build("math", [
  {
    slug: "circle-area",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "مساحة الدائرة", nameEn: "Area of a Circle",
    formula: "A = π × r²",
    descAr: "مساحة الدائرة تساوي ثابت باي (π ≈ 3.14) مضروباً في مربع نصف القطر. كلما كبر نصف القطر كبرت المساحة بسرعة لأنها تتناسب مع مربعه.",
    descEn: "A circle's area equals pi (π ≈ 3.14) times the square of its radius. The area grows fast because it depends on the radius squared.",
    vars: [{ key: "r", symbol: "r", nameAr: "نصف القطر", nameEn: "Radius", unitAr: "سم", unitEn: "cm", def: 7 }],
    resultSymbol: "A", resultNameAr: "المساحة", resultNameEn: "Area", resultUnitAr: "سم²", resultUnitEn: "cm²",
    exampleAr: "نصف قطر 7 سم ← المساحة ≈ 153.94 سم²", exampleEn: "Radius 7 cm → area ≈ 153.94 cm²",
    compute: (v) => ok(Math.PI * v.r * v.r, "سم²", "cm²",
      `A = π × ${fmt(v.r)}² = 3.1416 × ${fmt(v.r * v.r)} = ${fmt(Math.PI * v.r * v.r)}`,
      `A = π × ${fmt(v.r)}² = 3.1416 × ${fmt(v.r * v.r)} = ${fmt(Math.PI * v.r * v.r)}`),
  },
  {
    slug: "circle-circumference",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "محيط الدائرة", nameEn: "Circumference of a Circle",
    formula: "C = 2 × π × r",
    descAr: "محيط الدائرة هو طول الخط المنحني الذي يحدّها، ويساوي ضعف باي في نصف القطر، أو باي في القطر كله.",
    descEn: "The circumference is the length of the curve around the circle: twice pi times the radius — or pi times the full diameter.",
    vars: [{ key: "r", symbol: "r", nameAr: "نصف القطر", nameEn: "Radius", unitAr: "سم", unitEn: "cm", def: 5 }],
    resultSymbol: "C", resultNameAr: "المحيط", resultNameEn: "Circumference", resultUnitAr: "سم", resultUnitEn: "cm",
    exampleAr: "نصف قطر 5 سم ← المحيط ≈ 31.42 سم", exampleEn: "Radius 5 cm → circumference ≈ 31.42 cm",
    compute: (v) => ok(2 * Math.PI * v.r, "سم", "cm",
      `C = 2 × π × ${fmt(v.r)} = ${fmt(2 * Math.PI * v.r)}`,
      `C = 2 × π × ${fmt(v.r)} = ${fmt(2 * Math.PI * v.r)}`),
  },
  {
    slug: "pythagoras",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "نظرية فيثاغورس — الوتر", nameEn: "Pythagoras' Theorem — Hypotenuse",
    formula: "c = √(a² + b²)",
    descAr: "في المثلث القائم الزاوية، مربع طول الوتر (الضلع المقابل للزاوية القائمة) يساوي مجموع مربعي طولي الضلعين الآخرين.",
    descEn: "In a right-angled triangle, the square of the hypotenuse (the side opposite the right angle) equals the sum of the squares of the other two sides.",
    vars: [
      { key: "a", symbol: "a", nameAr: "الضلع الأول", nameEn: "First side", unitAr: "سم", unitEn: "cm", def: 3 },
      { key: "b", symbol: "b", nameAr: "الضلع الثاني", nameEn: "Second side", unitAr: "سم", unitEn: "cm", def: 4 },
    ],
    resultSymbol: "c", resultNameAr: "الوتر", resultNameEn: "Hypotenuse", resultUnitAr: "سم", resultUnitEn: "cm",
    exampleAr: "ضلعان 3 و 4 سم ← الوتر = 5 سم", exampleEn: "Sides 3 and 4 cm → hypotenuse = 5 cm",
    compute: (v) => ok(Math.hypot(v.a, v.b), "سم", "cm",
      `c = √(${fmt(v.a)}² + ${fmt(v.b)}²) = √(${fmt(v.a * v.a + v.b * v.b)}) = ${fmt(Math.hypot(v.a, v.b))}`,
      `c = √(${fmt(v.a)}² + ${fmt(v.b)}²) = √(${fmt(v.a * v.a + v.b * v.b)}) = ${fmt(Math.hypot(v.a, v.b))}`),
  },
  {
    slug: "triangle-area",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "مساحة المثلث", nameEn: "Area of a Triangle",
    formula: "A = ½ × b × h",
    descAr: "مساحة أي مثلث تساوي نصف حاصل ضرب طول قاعدته في ارتفاعه العمودي عليها.",
    descEn: "The area of any triangle is half the product of its base and the perpendicular height on that base.",
    vars: [
      { key: "b", symbol: "b", nameAr: "القاعدة", nameEn: "Base", unitAr: "سم", unitEn: "cm", def: 10 },
      { key: "h", symbol: "h", nameAr: "الارتفاع", nameEn: "Height", unitAr: "سم", unitEn: "cm", def: 6 },
    ],
    resultSymbol: "A", resultNameAr: "المساحة", resultNameEn: "Area", resultUnitAr: "سم²", resultUnitEn: "cm²",
    exampleAr: "قاعدة 10 وارتفاع 6 سم ← المساحة = 30 سم²", exampleEn: "Base 10, height 6 cm → area = 30 cm²",
    compute: (v) => ok(0.5 * v.b * v.h, "سم²", "cm²",
      `A = ½ × ${fmt(v.b)} × ${fmt(v.h)} = ${fmt(0.5 * v.b * v.h)}`,
      `A = ½ × ${fmt(v.b)} × ${fmt(v.h)} = ${fmt(0.5 * v.b * v.h)}`),
  },
  {
    slug: "cylinder-volume",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "حجم الأسطوانة", nameEn: "Volume of a Cylinder",
    formula: "V = π × r² × h",
    descAr: "حجم الأسطوانة يساوي مساحة قاعدتها الدائرية مضروبة في ارتفاعها — تخيّل أقراصاً دائرية متراكبة حتى الارتفاع الكامل.",
    descEn: "A cylinder's volume is its circular base area times its height — imagine circular discs stacked up to the full height.",
    vars: [
      { key: "r", symbol: "r", nameAr: "نصف قطر القاعدة", nameEn: "Base radius", unitAr: "سم", unitEn: "cm", def: 3 },
      { key: "h", symbol: "h", nameAr: "الارتفاع", nameEn: "Height", unitAr: "سم", unitEn: "cm", def: 10 },
    ],
    resultSymbol: "V", resultNameAr: "الحجم", resultNameEn: "Volume", resultUnitAr: "سم³", resultUnitEn: "cm³",
    exampleAr: "نصف قطر 3 وارتفاع 10 سم ← الحجم ≈ 282.74 سم³", exampleEn: "Radius 3, height 10 cm → volume ≈ 282.74 cm³",
    compute: (v) => ok(Math.PI * v.r * v.r * v.h, "سم³", "cm³",
      `V = π × ${fmt(v.r)}² × ${fmt(v.h)} = ${fmt(Math.PI * v.r * v.r * v.h)}`,
      `V = π × ${fmt(v.r)}² × ${fmt(v.h)} = ${fmt(Math.PI * v.r * v.r * v.h)}`),
  },
  {
    slug: "sphere-volume",
    categoryAr: "هندسة", categoryEn: "Geometry",
    nameAr: "حجم الكرة", nameEn: "Volume of a Sphere",
    formula: "V = (4/3) × π × r³",
    descAr: "حجم الكرة يعتمد على مكعب نصف قطرها مضروباً في أربعة أثلاث باي.",
    descEn: "A sphere's volume is four-thirds of pi times the cube of its radius.",
    vars: [{ key: "r", symbol: "r", nameAr: "نصف القطر", nameEn: "Radius", unitAr: "سم", unitEn: "cm", def: 3 }],
    resultSymbol: "V", resultNameAr: "الحجم", resultNameEn: "Volume", resultUnitAr: "سم³", resultUnitEn: "cm³",
    exampleAr: "نصف قطر 3 سم ← الحجم ≈ 113.1 سم³", exampleEn: "Radius 3 cm → volume ≈ 113.1 cm³",
    compute: (v) => ok((4 / 3) * Math.PI * v.r ** 3, "سم³", "cm³",
      `V = (4/3) × π × ${fmt(v.r)}³ = ${fmt((4 / 3) * Math.PI * v.r ** 3)}`,
      `V = (4/3) × π × ${fmt(v.r)}³ = ${fmt((4 / 3) * Math.PI * v.r ** 3)}`),
  },
  {
    slug: "slope",
    categoryAr: "جبر وهندسة تحليلية", categoryEn: "Algebra & Analytic Geometry",
    nameAr: "ميل الخط المستقيم", nameEn: "Slope of a Straight Line",
    formula: "m = (y₂ − y₁) ÷ (x₂ − x₁)",
    descAr: "الميل يقيس انحدار الخط: مقدار التغير الرأسي مقسوماً على التغير الأفقي بين نقطتين عليه. الميل الموجب يعني خطاً صاعداً، والسالب يعني خطاً هابطاً.",
    descEn: "The slope measures a line's steepness: the vertical change divided by the horizontal change between two points. Positive slope rises, negative slope falls.",
    vars: [
      { key: "x1", symbol: "x₁", nameAr: "س الأولى", nameEn: "First x", unitAr: "", unitEn: "", def: 1 },
      { key: "y1", symbol: "y₁", nameAr: "ص الأولى", nameEn: "First y", unitAr: "", unitEn: "", def: 2 },
      { key: "x2", symbol: "x₂", nameAr: "س الثانية", nameEn: "Second x", unitAr: "", unitEn: "", def: 5 },
      { key: "y2", symbol: "y₂", nameAr: "ص الثانية", nameEn: "Second y", unitAr: "", unitEn: "", def: 8 },
    ],
    resultSymbol: "m", resultNameAr: "الميل", resultNameEn: "Slope", resultUnitAr: "", resultUnitEn: "",
    exampleAr: "النقطتان (1، 2) و (5، 8) ← الميل = 1.5", exampleEn: "Points (1, 2) and (5, 8) → slope = 1.5",
    compute: (v) => {
      if (v.x2 === v.x1) return err("الخط رأسي تماماً — ميله غير معرّف لأن س₂ = س₁.", "The line is vertical — its slope is undefined because x₂ = x₁.");
      const m = (v.y2 - v.y1) / (v.x2 - v.x1);
      return ok(m, "", "",
        `m = (${fmt(v.y2)} − ${fmt(v.y1)}) ÷ (${fmt(v.x2)} − ${fmt(v.x1)}) = ${fmt(v.y2 - v.y1)} ÷ ${fmt(v.x2 - v.x1)} = ${fmt(m)}`,
        `m = (${fmt(v.y2)} − ${fmt(v.y1)}) ÷ (${fmt(v.x2)} − ${fmt(v.x1)}) = ${fmt(v.y2 - v.y1)} ÷ ${fmt(v.x2 - v.x1)} = ${fmt(m)}`);
    },
  },
  {
    slug: "quadratic",
    categoryAr: "جبر", categoryEn: "Algebra",
    nameAr: "القانون العام — جذور المعادلة التربيعية", nameEn: "Quadratic Formula — Roots",
    formula: "x = (−b ± √(b² − 4ac)) ÷ 2a",
    descAr: "يحل أي معادلة من الشكل ax² + bx + c = 0. قيمة المميز (b² − 4ac) تحدد الحلول: موجب ← جذران حقيقيان مختلفان، صفر ← جذر مكرر، سالب ← لا جذور حقيقية.",
    descEn: "Solves any equation ax² + bx + c = 0. The discriminant (b² − 4ac) decides: positive → two distinct real roots, zero → one repeated root, negative → no real roots.",
    vars: [
      { key: "a", symbol: "a", nameAr: "معامل س²", nameEn: "Coefficient a", unitAr: "", unitEn: "", def: 1 },
      { key: "b", symbol: "b", nameAr: "معامل س", nameEn: "Coefficient b", unitAr: "", unitEn: "", def: -5 },
      { key: "c", symbol: "c", nameAr: "الحد الثابت", nameEn: "Constant c", unitAr: "", unitEn: "", def: 6 },
    ],
    resultSymbol: "x", resultNameAr: "الجذور", resultNameEn: "Roots", resultUnitAr: "", resultUnitEn: "",
    exampleAr: "أ=1، ب=−5، ج=6 ← الجذران 3 و 2", exampleEn: "a=1, b=−5, c=6 → roots 3 and 2",
    compute: (v) => {
      if (v.a === 0) return err("أ يجب ألا يساوي صفراً — وإلا فالمعادلة ليست تربيعية.", "a must not be zero — otherwise the equation is not quadratic.");
      const d = v.b * v.b - 4 * v.a * v.c;
      if (d < 0) return {
        ok: true,
        displayAr: "لا توجد جذور حقيقية", displayEn: "No real roots",
        stepsAr: `المميز = ${fmt(v.b)}² − 4×${fmt(v.a)}×${fmt(v.c)} = ${fmt(d)} وهو سالب، فلا توجد جذور حقيقية.`,
        stepsEn: `Discriminant = ${fmt(v.b)}² − 4×${fmt(v.a)}×${fmt(v.c)} = ${fmt(d)} — negative, so no real roots.`,
      };
      const r1 = (-v.b + Math.sqrt(d)) / (2 * v.a);
      const r2 = (-v.b - Math.sqrt(d)) / (2 * v.a);
      return {
        ok: true,
        displayAr: d === 0 ? `س = ${fmt(r1)} (جذر مكرر)` : `س₁ = ${fmt(r1)} ، س₂ = ${fmt(r2)}`,
        displayEn: d === 0 ? `x = ${fmt(r1)} (repeated root)` : `x₁ = ${fmt(r1)}, x₂ = ${fmt(r2)}`,
        stepsAr: `المميز = ${fmt(v.b)}² − 4×${fmt(v.a)}×${fmt(v.c)} = ${fmt(d)} ، و√المميز = ${fmt(Math.sqrt(d))}`,
        stepsEn: `Discriminant = ${fmt(v.b)}² − 4×${fmt(v.a)}×${fmt(v.c)} = ${fmt(d)}, √discriminant = ${fmt(Math.sqrt(d))}`,
      };
    },
  },
  {
    slug: "arithmetic-mean",
    categoryAr: "إحصاء", categoryEn: "Statistics",
    nameAr: "المتوسط الحسابي", nameEn: "Arithmetic Mean",
    formula: "x̄ = (مجموع القيم) ÷ عددها",
    descAr: "المتوسط الحسابي هو مجموع القيم مقسوماً على عددها — جرّب بأي أربع قيم (درجاتك مثلاً).",
    descEn: "The mean is the sum of the values divided by how many there are — try it with any four values (your marks, for example).",
    vars: [
      { key: "v1", symbol: "x₁", nameAr: "القيمة الأولى", nameEn: "Value 1", unitAr: "", unitEn: "", def: 80 },
      { key: "v2", symbol: "x₂", nameAr: "القيمة الثانية", nameEn: "Value 2", unitAr: "", unitEn: "", def: 90 },
      { key: "v3", symbol: "x₃", nameAr: "القيمة الثالثة", nameEn: "Value 3", unitAr: "", unitEn: "", def: 70 },
      { key: "v4", symbol: "x₄", nameAr: "القيمة الرابعة", nameEn: "Value 4", unitAr: "", unitEn: "", def: 100 },
    ],
    resultSymbol: "x̄", resultNameAr: "المتوسط", resultNameEn: "Mean", resultUnitAr: "", resultUnitEn: "",
    exampleAr: "القيم 80، 90، 70، 100 ← المتوسط = 85", exampleEn: "Values 80, 90, 70, 100 → mean = 85",
    compute: (v) => {
      const sum = v.v1 + v.v2 + v.v3 + v.v4;
      return ok(sum / 4, "", "",
        `المجموع = ${fmt(v.v1)} + ${fmt(v.v2)} + ${fmt(v.v3)} + ${fmt(v.v4)} = ${fmt(sum)} ، والمتوسط = ${fmt(sum)} ÷ 4 = ${fmt(sum / 4)}`,
        `Sum = ${fmt(v.v1)} + ${fmt(v.v2)} + ${fmt(v.v3)} + ${fmt(v.v4)} = ${fmt(sum)}, mean = ${fmt(sum)} ÷ 4 = ${fmt(sum / 4)}`);
    },
  },
  {
    slug: "percent-change",
    categoryAr: "نسب مئوية", categoryEn: "Percentages",
    nameAr: "نسبة التغير المئوية", nameEn: "Percentage Change",
    formula: "% = ((الجديد − القديم) ÷ القديم) × 100",
    descAr: "تقيس مقدار الزيادة أو النقصان في قيمة ما بالنسبة لقيمتها الأصلية. الناتج الموجب زيادة، والسالب نقصان.",
    descEn: "Measures how much a value grew or shrank relative to its original value. Positive means an increase, negative a decrease.",
    vars: [
      { key: "old", symbol: "قديم", nameAr: "القيمة الأصلية", nameEn: "Original value", unitAr: "", unitEn: "", def: 80 },
      { key: "new", symbol: "جديد", nameAr: "القيمة الجديدة", nameEn: "New value", unitAr: "", unitEn: "", def: 100 },
    ],
    resultSymbol: "%", resultNameAr: "نسبة التغير", resultNameEn: "Change", resultUnitAr: "%", resultUnitEn: "%",
    exampleAr: "من 80 إلى 100 ← زيادة 25%", exampleEn: "From 80 to 100 → a 25% increase",
    compute: (v) => {
      if (v.old === 0) return DIV0();
      const p = ((v.new - v.old) / v.old) * 100;
      return ok(p, "%", "%",
        `((${fmt(v.new)} − ${fmt(v.old)}) ÷ ${fmt(v.old)}) × 100 = ${fmt(p)}%`,
        `((${fmt(v.new)} − ${fmt(v.old)}) ÷ ${fmt(v.old)}) × 100 = ${fmt(p)}%`);
    },
  },
  {
    slug: "simple-interest",
    categoryAr: "نسب مئوية", categoryEn: "Percentages",
    nameAr: "الفائدة البسيطة", nameEn: "Simple Interest",
    formula: "I = P × r × t ÷ 100",
    descAr: "الفائدة البسيطة تُحسب على المبلغ الأصلي فقط: المبلغ × نسبة الفائدة السنوية × عدد السنوات ÷ 100.",
    descEn: "Simple interest is charged on the original principal only: principal × yearly rate × years ÷ 100.",
    vars: [
      { key: "p", symbol: "P", nameAr: "المبلغ الأصلي", nameEn: "Principal", unitAr: "جنيه", unitEn: "EGP", def: 1000 },
      { key: "r", symbol: "r", nameAr: "نسبة الفائدة السنوية", nameEn: "Yearly rate", unitAr: "%", unitEn: "%", def: 5 },
      { key: "t", symbol: "t", nameAr: "عدد السنوات", nameEn: "Years", unitAr: "سنة", unitEn: "yr", def: 3 },
    ],
    resultSymbol: "I", resultNameAr: "الفائدة", resultNameEn: "Interest", resultUnitAr: "جنيه", resultUnitEn: "EGP",
    exampleAr: "1000 جنيه بنسبة 5% لمدة 3 سنوات ← الفائدة = 150 جنيهاً", exampleEn: "EGP 1000 at 5% for 3 years → interest = EGP 150",
    compute: (v) => ok((v.p * v.r * v.t) / 100, "جنيه", "EGP",
      `I = ${fmt(v.p)} × ${fmt(v.r)} × ${fmt(v.t)} ÷ 100 = ${fmt((v.p * v.r * v.t) / 100)}`,
      `I = ${fmt(v.p)} × ${fmt(v.r)} × ${fmt(v.t)} ÷ 100 = ${fmt((v.p * v.r * v.t) / 100)}`),
  },
  {
    slug: "arith-seq",
    categoryAr: "متتاليات", categoryEn: "Sequences",
    nameAr: "الحد النوني — المتتابعة الحسابية", nameEn: "nth Term — Arithmetic Sequence",
    formula: "aₙ = a₁ + (n − 1) × d",
    descAr: "في المتتابعة الحسابية يزيد كل حد عن سابقه بمقدار ثابت (الأساس d). هذا القانون يعطيك أي حد بمعرفة الحد الأول والأساس ورقم الحد.",
    descEn: "In an arithmetic sequence each term grows by a fixed difference (d). This formula gives any term from the first term, the difference and the term number.",
    vars: [
      { key: "a1", symbol: "a₁", nameAr: "الحد الأول", nameEn: "First term", unitAr: "", unitEn: "", def: 2 },
      { key: "d", symbol: "d", nameAr: "الأساس (الفرق الثابت)", nameEn: "Common difference", unitAr: "", unitEn: "", def: 3 },
      { key: "n", symbol: "n", nameAr: "رقم الحد المطلوب", nameEn: "Term number", unitAr: "", unitEn: "", def: 10 },
    ],
    resultSymbol: "aₙ", resultNameAr: "قيمة الحد", resultNameEn: "Term value", resultUnitAr: "", resultUnitEn: "",
    exampleAr: "حد أول 2 وأساس 3 ← الحد العاشر = 29", exampleEn: "First term 2, difference 3 → 10th term = 29",
    compute: (v) => ok(v.a1 + (v.n - 1) * v.d, "", "",
      `aₙ = ${fmt(v.a1)} + (${fmt(v.n)} − 1) × ${fmt(v.d)} = ${fmt(v.a1)} + ${fmt((v.n - 1) * v.d)} = ${fmt(v.a1 + (v.n - 1) * v.d)}`,
      `aₙ = ${fmt(v.a1)} + (${fmt(v.n)} − 1) × ${fmt(v.d)} = ${fmt(v.a1)} + ${fmt((v.n - 1) * v.d)} = ${fmt(v.a1 + (v.n - 1) * v.d)}`),
  },
]);

// ==================== Physics ====================

const physics = build("physics", [
  {
    slug: "speed",
    categoryAr: "حركة", categoryEn: "Motion",
    nameAr: "السرعة المتوسطة", nameEn: "Average Speed",
    formula: "v = d ÷ t",
    descAr: "السرعة المتوسطة هي المسافة المقطوعة مقسومة على الزمن المستغرق لقطعها.",
    descEn: "Average speed is the distance travelled divided by the time it took.",
    vars: [
      { key: "d", symbol: "d", nameAr: "المسافة", nameEn: "Distance", unitAr: "م", unitEn: "m", def: 100 },
      { key: "t", symbol: "t", nameAr: "الزمن", nameEn: "Time", unitAr: "ث", unitEn: "s", def: 20 },
    ],
    resultSymbol: "v", resultNameAr: "السرعة", resultNameEn: "Speed", resultUnitAr: "م/ث", resultUnitEn: "m/s",
    exampleAr: "100 متر في 20 ثانية ← السرعة = 5 م/ث", exampleEn: "100 m in 20 s → speed = 5 m/s",
    compute: (v) => v.t === 0 ? DIV0() : ok(v.d / v.t, "م/ث", "m/s",
      `v = ${fmt(v.d)} ÷ ${fmt(v.t)} = ${fmt(v.d / v.t)}`,
      `v = ${fmt(v.d)} ÷ ${fmt(v.t)} = ${fmt(v.d / v.t)}`),
  },
  {
    slug: "acceleration",
    categoryAr: "حركة", categoryEn: "Motion",
    nameAr: "العجلة (التسارع)", nameEn: "Acceleration",
    formula: "a = (v − u) ÷ t",
    descAr: "العجلة هي معدل تغير السرعة: الفرق بين السرعة النهائية والابتدائية مقسوماً على الزمن. عجلة موجبة = تزايد، وسالبة = تباطؤ.",
    descEn: "Acceleration is the rate of change of velocity: final minus initial velocity, divided by time. Positive means speeding up, negative means slowing down.",
    vars: [
      { key: "u", symbol: "u", nameAr: "السرعة الابتدائية", nameEn: "Initial velocity", unitAr: "م/ث", unitEn: "m/s", def: 2 },
      { key: "v", symbol: "v", nameAr: "السرعة النهائية", nameEn: "Final velocity", unitAr: "م/ث", unitEn: "m/s", def: 12 },
      { key: "t", symbol: "t", nameAr: "الزمن", nameEn: "Time", unitAr: "ث", unitEn: "s", def: 5 },
    ],
    resultSymbol: "a", resultNameAr: "العجلة", resultNameEn: "Acceleration", resultUnitAr: "م/ث²", resultUnitEn: "m/s²",
    exampleAr: "من 2 إلى 12 م/ث في 5 ثوانٍ ← العجلة = 2 م/ث²", exampleEn: "From 2 to 12 m/s in 5 s → acceleration = 2 m/s²",
    compute: (v) => v.t === 0 ? DIV0() : ok((v.v - v.u) / v.t, "م/ث²", "m/s²",
      `a = (${fmt(v.v)} − ${fmt(v.u)}) ÷ ${fmt(v.t)} = ${fmt((v.v - v.u) / v.t)}`,
      `a = (${fmt(v.v)} − ${fmt(v.u)}) ÷ ${fmt(v.t)} = ${fmt((v.v - v.u) / v.t)}`),
  },
  {
    slug: "newton2",
    categoryAr: "قوى", categoryEn: "Forces",
    nameAr: "قانون نيوتن الثاني", nameEn: "Newton's Second Law",
    formula: "F = m × a",
    descAr: "القوة المحصلة المؤثرة على جسم تساوي كتلته مضروبة في عجلته. كلما زادت الكتلة احتاج الجسم قوة أكبر لنفس العجلة.",
    descEn: "The net force on an object equals its mass times its acceleration. Heavier objects need more force for the same acceleration.",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "كجم", unitEn: "kg", def: 5 },
      { key: "a", symbol: "a", nameAr: "العجلة", nameEn: "Acceleration", unitAr: "م/ث²", unitEn: "m/s²", def: 4 },
    ],
    resultSymbol: "F", resultNameAr: "القوة", resultNameEn: "Force", resultUnitAr: "نيوتن", resultUnitEn: "N",
    exampleAr: "كتلة 5 كجم وعجلة 4 م/ث² ← القوة = 20 نيوتن", exampleEn: "Mass 5 kg, acceleration 4 m/s² → force = 20 N",
    compute: (v) => ok(v.m * v.a, "نيوتن", "N",
      `F = ${fmt(v.m)} × ${fmt(v.a)} = ${fmt(v.m * v.a)}`,
      `F = ${fmt(v.m)} × ${fmt(v.a)} = ${fmt(v.m * v.a)}`),
  },
  {
    slug: "weight",
    categoryAr: "قوى", categoryEn: "Forces",
    nameAr: "الوزن", nameEn: "Weight",
    formula: "W = m × g",
    descAr: "الوزن هو قوة جذب الأرض للجسم، ويساوي الكتلة مضروبة في عجلة الجاذبية (g ≈ 9.8 م/ث² على سطح الأرض). الكتلة ثابتة أينما كنت، أما الوزن فيتغير بتغير الجاذبية.",
    descEn: "Weight is Earth's pull on an object: mass times gravity (g ≈ 9.8 m/s² at Earth's surface). Mass stays the same everywhere; weight changes with gravity.",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "كجم", unitEn: "kg", def: 60 },
      { key: "g", symbol: "g", nameAr: "عجلة الجاذبية", nameEn: "Gravity", unitAr: "م/ث²", unitEn: "m/s²", def: 9.8 },
    ],
    resultSymbol: "W", resultNameAr: "الوزن", resultNameEn: "Weight", resultUnitAr: "نيوتن", resultUnitEn: "N",
    exampleAr: "كتلة 60 كجم على الأرض ← الوزن = 588 نيوتن (جرّب g = 1.6 لترى وزنك على القمر!)", exampleEn: "Mass 60 kg on Earth → weight = 588 N (try g = 1.6 to see your weight on the Moon!)",
    compute: (v) => ok(v.m * v.g, "نيوتن", "N",
      `W = ${fmt(v.m)} × ${fmt(v.g)} = ${fmt(v.m * v.g)}`,
      `W = ${fmt(v.m)} × ${fmt(v.g)} = ${fmt(v.m * v.g)}`),
  },
  {
    slug: "kinetic",
    categoryAr: "طاقة وشغل", categoryEn: "Energy & Work",
    nameAr: "طاقة الحركة", nameEn: "Kinetic Energy",
    formula: "KE = ½ × m × v²",
    descAr: "طاقة الحركة هي الطاقة التي يملكها الجسم بسبب حركته. مضاعفة السرعة تضاعف الطاقة أربع مرات لأن السرعة مربعة في القانون.",
    descEn: "Kinetic energy is the energy an object has because it moves. Doubling the speed quadruples the energy, because velocity is squared.",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "كجم", unitEn: "kg", def: 2 },
      { key: "v", symbol: "v", nameAr: "السرعة", nameEn: "Velocity", unitAr: "م/ث", unitEn: "m/s", def: 10 },
    ],
    resultSymbol: "KE", resultNameAr: "طاقة الحركة", resultNameEn: "Kinetic energy", resultUnitAr: "جول", resultUnitEn: "J",
    exampleAr: "كتلة 2 كجم وسرعة 10 م/ث ← الطاقة = 100 جول", exampleEn: "Mass 2 kg, velocity 10 m/s → energy = 100 J",
    compute: (v) => ok(0.5 * v.m * v.v * v.v, "جول", "J",
      `KE = ½ × ${fmt(v.m)} × ${fmt(v.v)}² = ${fmt(0.5 * v.m * v.v * v.v)}`,
      `KE = ½ × ${fmt(v.m)} × ${fmt(v.v)}² = ${fmt(0.5 * v.m * v.v * v.v)}`),
  },
  {
    slug: "potential",
    categoryAr: "طاقة وشغل", categoryEn: "Energy & Work",
    nameAr: "طاقة الوضع", nameEn: "Gravitational Potential Energy",
    formula: "PE = m × g × h",
    descAr: "طاقة الوضع هي الطاقة المخزنة في جسم بسبب ارتفاعه عن سطح الأرض: كلما ارتفع الجسم أو زادت كتلته زادت طاقته المخزنة.",
    descEn: "Potential energy is stored in an object because of its height above the ground: the higher or heavier it is, the more energy is stored.",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "كجم", unitEn: "kg", def: 5 },
      { key: "g", symbol: "g", nameAr: "عجلة الجاذبية", nameEn: "Gravity", unitAr: "م/ث²", unitEn: "m/s²", def: 9.8 },
      { key: "h", symbol: "h", nameAr: "الارتفاع", nameEn: "Height", unitAr: "م", unitEn: "m", def: 4 },
    ],
    resultSymbol: "PE", resultNameAr: "طاقة الوضع", resultNameEn: "Potential energy", resultUnitAr: "جول", resultUnitEn: "J",
    exampleAr: "كتلة 5 كجم على ارتفاع 4 م ← الطاقة = 196 جولاً", exampleEn: "Mass 5 kg at 4 m height → energy = 196 J",
    compute: (v) => ok(v.m * v.g * v.h, "جول", "J",
      `PE = ${fmt(v.m)} × ${fmt(v.g)} × ${fmt(v.h)} = ${fmt(v.m * v.g * v.h)}`,
      `PE = ${fmt(v.m)} × ${fmt(v.g)} × ${fmt(v.h)} = ${fmt(v.m * v.g * v.h)}`),
  },
  {
    slug: "work",
    categoryAr: "طاقة وشغل", categoryEn: "Energy & Work",
    nameAr: "الشغل", nameEn: "Work",
    formula: "W = F × d",
    descAr: "الشغل المبذول يساوي القوة مضروبة في الإزاحة في اتجاهها. لا شغل يُبذل إذا لم يتحرك الجسم مهما كبرت القوة.",
    descEn: "Work done equals force times the displacement in its direction. No movement means no work, however large the force.",
    vars: [
      { key: "f", symbol: "F", nameAr: "القوة", nameEn: "Force", unitAr: "نيوتن", unitEn: "N", def: 50 },
      { key: "d", symbol: "d", nameAr: "الإزاحة", nameEn: "Displacement", unitAr: "م", unitEn: "m", def: 8 },
    ],
    resultSymbol: "W", resultNameAr: "الشغل", resultNameEn: "Work", resultUnitAr: "جول", resultUnitEn: "J",
    exampleAr: "قوة 50 نيوتن على مسافة 8 م ← الشغل = 400 جول", exampleEn: "Force 50 N over 8 m → work = 400 J",
    compute: (v) => ok(v.f * v.d, "جول", "J",
      `W = ${fmt(v.f)} × ${fmt(v.d)} = ${fmt(v.f * v.d)}`,
      `W = ${fmt(v.f)} × ${fmt(v.d)} = ${fmt(v.f * v.d)}`),
  },
  {
    slug: "power",
    categoryAr: "طاقة وشغل", categoryEn: "Energy & Work",
    nameAr: "القدرة", nameEn: "Power",
    formula: "P = W ÷ t",
    descAr: "القدرة هي معدل بذل الشغل: شغل أكبر في زمن أقل يعني قدرة أعلى. وحدة القدرة هي الواط.",
    descEn: "Power is the rate of doing work: more work in less time means higher power. Its unit is the watt.",
    vars: [
      { key: "w", symbol: "W", nameAr: "الشغل", nameEn: "Work", unitAr: "جول", unitEn: "J", def: 600 },
      { key: "t", symbol: "t", nameAr: "الزمن", nameEn: "Time", unitAr: "ث", unitEn: "s", def: 30 },
    ],
    resultSymbol: "P", resultNameAr: "القدرة", resultNameEn: "Power", resultUnitAr: "واط", resultUnitEn: "W",
    exampleAr: "شغل 600 جول في 30 ثانية ← القدرة = 20 واط", exampleEn: "Work 600 J in 30 s → power = 20 W",
    compute: (v) => v.t === 0 ? DIV0() : ok(v.w / v.t, "واط", "W",
      `P = ${fmt(v.w)} ÷ ${fmt(v.t)} = ${fmt(v.w / v.t)}`,
      `P = ${fmt(v.w)} ÷ ${fmt(v.t)} = ${fmt(v.w / v.t)}`),
  },
  {
    slug: "density",
    categoryAr: "خواص المادة", categoryEn: "Properties of Matter",
    nameAr: "الكثافة", nameEn: "Density",
    formula: "ρ = m ÷ V",
    descAr: "الكثافة هي كتلة وحدة الحجوم من المادة. المادة الأعلى كثافة تغوص في الأقل كثافة — لهذا يطفو الزيت على الماء ويطفو الخشب ويغوص الحديد.",
    descEn: "Density is the mass of a unit volume of a material. Denser materials sink in less dense ones — which is why oil floats on water, wood floats and iron sinks.",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "جم", unitEn: "g", def: 270 },
      { key: "v", symbol: "V", nameAr: "الحجم", nameEn: "Volume", unitAr: "سم³", unitEn: "cm³", def: 100 },
    ],
    resultSymbol: "ρ", resultNameAr: "الكثافة", resultNameEn: "Density", resultUnitAr: "جم/سم³", resultUnitEn: "g/cm³",
    exampleAr: "كتلة 270 جم وحجم 100 سم³ ← الكثافة = 2.7 جم/سم³ (كثافة الألومنيوم)", exampleEn: "Mass 270 g, volume 100 cm³ → density = 2.7 g/cm³ (aluminium)",
    compute: (v) => v.v === 0 ? DIV0() : ok(v.m / v.v, "جم/سم³", "g/cm³",
      `ρ = ${fmt(v.m)} ÷ ${fmt(v.v)} = ${fmt(v.m / v.v)}`,
      `ρ = ${fmt(v.m)} ÷ ${fmt(v.v)} = ${fmt(v.m / v.v)}`),
  },
  {
    slug: "pressure",
    categoryAr: "خواص المادة", categoryEn: "Properties of Matter",
    nameAr: "الضغط", nameEn: "Pressure",
    formula: "P = F ÷ A",
    descAr: "الضغط هو القوة المؤثرة على وحدة المساحة. نفس القوة على مساحة أصغر تعطي ضغطاً أكبر — لهذا يخترق طرف الدبوس الحاد بسهولة.",
    descEn: "Pressure is force per unit area. The same force on a smaller area gives higher pressure — which is why a pin's sharp tip pierces easily.",
    vars: [
      { key: "f", symbol: "F", nameAr: "القوة", nameEn: "Force", unitAr: "نيوتن", unitEn: "N", def: 200 },
      { key: "a", symbol: "A", nameAr: "المساحة", nameEn: "Area", unitAr: "م²", unitEn: "m²", def: 0.5 },
    ],
    resultSymbol: "P", resultNameAr: "الضغط", resultNameEn: "Pressure", resultUnitAr: "باسكال", resultUnitEn: "Pa",
    exampleAr: "قوة 200 نيوتن على 0.5 م² ← الضغط = 400 باسكال", exampleEn: "Force 200 N on 0.5 m² → pressure = 400 Pa",
    compute: (v) => v.a === 0 ? DIV0() : ok(v.f / v.a, "باسكال", "Pa",
      `P = ${fmt(v.f)} ÷ ${fmt(v.a)} = ${fmt(v.f / v.a)}`,
      `P = ${fmt(v.f)} ÷ ${fmt(v.a)} = ${fmt(v.f / v.a)}`),
  },
  {
    slug: "ohm",
    categoryAr: "كهرباء", categoryEn: "Electricity",
    nameAr: "قانون أوم", nameEn: "Ohm's Law",
    formula: "V = I × R",
    descAr: "يربط قانون أوم بين فرق الجهد وشدة التيار والمقاومة في دائرة كهربية: الجهد يساوي التيار مضروباً في المقاومة.",
    descEn: "Ohm's law links voltage, current and resistance in a circuit: voltage equals current times resistance.",
    vars: [
      { key: "i", symbol: "I", nameAr: "شدة التيار", nameEn: "Current", unitAr: "أمبير", unitEn: "A", def: 2 },
      { key: "r", symbol: "R", nameAr: "المقاومة", nameEn: "Resistance", unitAr: "أوم", unitEn: "Ω", def: 6 },
    ],
    resultSymbol: "V", resultNameAr: "فرق الجهد", resultNameEn: "Voltage", resultUnitAr: "فولت", resultUnitEn: "V",
    exampleAr: "تيار 2 أمبير ومقاومة 6 أوم ← الجهد = 12 فولت", exampleEn: "Current 2 A, resistance 6 Ω → voltage = 12 V",
    compute: (v) => ok(v.i * v.r, "فولت", "V",
      `V = ${fmt(v.i)} × ${fmt(v.r)} = ${fmt(v.i * v.r)}`,
      `V = ${fmt(v.i)} × ${fmt(v.r)} = ${fmt(v.i * v.r)}`),
  },
  {
    slug: "elec-power",
    categoryAr: "كهرباء", categoryEn: "Electricity",
    nameAr: "القدرة الكهربية", nameEn: "Electrical Power",
    formula: "P = V × I",
    descAr: "القدرة الكهربية لجهاز تساوي فرق الجهد مضروباً في شدة التيار المار فيه — وهي الرقم المكتوب بالواط على الأجهزة المنزلية.",
    descEn: "A device's electrical power equals voltage times the current through it — the watt rating printed on home appliances.",
    vars: [
      { key: "v", symbol: "V", nameAr: "فرق الجهد", nameEn: "Voltage", unitAr: "فولت", unitEn: "V", def: 220 },
      { key: "i", symbol: "I", nameAr: "شدة التيار", nameEn: "Current", unitAr: "أمبير", unitEn: "A", def: 5 },
    ],
    resultSymbol: "P", resultNameAr: "القدرة", resultNameEn: "Power", resultUnitAr: "واط", resultUnitEn: "W",
    exampleAr: "جهد 220 فولت وتيار 5 أمبير ← القدرة = 1100 واط", exampleEn: "Voltage 220 V, current 5 A → power = 1100 W",
    compute: (v) => ok(v.v * v.i, "واط", "W",
      `P = ${fmt(v.v)} × ${fmt(v.i)} = ${fmt(v.v * v.i)}`,
      `P = ${fmt(v.v)} × ${fmt(v.i)} = ${fmt(v.v * v.i)}`),
  },
  {
    slug: "wave",
    categoryAr: "موجات", categoryEn: "Waves",
    nameAr: "سرعة الموجة", nameEn: "Wave Speed",
    formula: "v = f × λ",
    descAr: "سرعة أي موجة (صوت أو ضوء أو ماء) تساوي ترددها مضروباً في طولها الموجي.",
    descEn: "The speed of any wave (sound, light or water) equals its frequency times its wavelength.",
    vars: [
      { key: "f", symbol: "f", nameAr: "التردد", nameEn: "Frequency", unitAr: "هرتز", unitEn: "Hz", def: 50 },
      { key: "lam", symbol: "λ", nameAr: "الطول الموجي", nameEn: "Wavelength", unitAr: "م", unitEn: "m", def: 6.8 },
    ],
    resultSymbol: "v", resultNameAr: "سرعة الموجة", resultNameEn: "Wave speed", resultUnitAr: "م/ث", resultUnitEn: "m/s",
    exampleAr: "تردد 50 هرتز وطول موجي 6.8 م ← السرعة = 340 م/ث (سرعة الصوت في الهواء تقريباً)", exampleEn: "Frequency 50 Hz, wavelength 6.8 m → speed = 340 m/s (about the speed of sound in air)",
    compute: (v) => ok(v.f * v.lam, "م/ث", "m/s",
      `v = ${fmt(v.f)} × ${fmt(v.lam)} = ${fmt(v.f * v.lam)}`,
      `v = ${fmt(v.f)} × ${fmt(v.lam)} = ${fmt(v.f * v.lam)}`),
  },
  {
    slug: "hooke",
    categoryAr: "قوى", categoryEn: "Forces",
    nameAr: "قانون هوك", nameEn: "Hooke's Law",
    formula: "F = k × x",
    descAr: "القوة اللازمة لشدّ زنبرك (أو ضغطه) تتناسب مع مقدار الاستطالة، وثابت التناسب k هو ثابت الزنبرك: كلما كبر كان الزنبرك أقسى.",
    descEn: "The force needed to stretch (or compress) a spring is proportional to the extension; the constant k is the spring constant — the larger it is, the stiffer the spring.",
    vars: [
      { key: "k", symbol: "k", nameAr: "ثابت الزنبرك", nameEn: "Spring constant", unitAr: "ن/م", unitEn: "N/m", def: 200 },
      { key: "x", symbol: "x", nameAr: "الاستطالة", nameEn: "Extension", unitAr: "م", unitEn: "m", def: 0.15 },
    ],
    resultSymbol: "F", resultNameAr: "القوة", resultNameEn: "Force", resultUnitAr: "نيوتن", resultUnitEn: "N",
    exampleAr: "ثابت 200 ن/م واستطالة 0.15 م ← القوة = 30 نيوتن", exampleEn: "Constant 200 N/m, extension 0.15 m → force = 30 N",
    compute: (v) => ok(v.k * v.x, "نيوتن", "N",
      `F = ${fmt(v.k)} × ${fmt(v.x)} = ${fmt(v.k * v.x)}`,
      `F = ${fmt(v.k)} × ${fmt(v.x)} = ${fmt(v.k * v.x)}`),
  },
]);

// ==================== Chemistry ====================

const chemistry = build("chemistry", [
  {
    slug: "moles",
    categoryAr: "حسابات كيميائية", categoryEn: "Chemical Calculations",
    nameAr: "عدد المولات من الكتلة", nameEn: "Moles from Mass",
    formula: "n = m ÷ M",
    descAr: "المول هو وحدة قياس كمية المادة. عدد المولات يساوي كتلة العينة بالجرام مقسومة على الكتلة المولية للمادة (مجموع الكتل الذرية في الصيغة).",
    descEn: "The mole measures amount of substance. Moles equal the sample's mass in grams divided by the substance's molar mass (the sum of atomic masses in its formula).",
    vars: [
      { key: "m", symbol: "m", nameAr: "كتلة العينة", nameEn: "Sample mass", unitAr: "جم", unitEn: "g", def: 36 },
      { key: "mm", symbol: "M", nameAr: "الكتلة المولية", nameEn: "Molar mass", unitAr: "جم/مول", unitEn: "g/mol", def: 18 },
    ],
    resultSymbol: "n", resultNameAr: "عدد المولات", resultNameEn: "Moles", resultUnitAr: "مول", resultUnitEn: "mol",
    exampleAr: "36 جم من الماء (كتلته المولية 18) ← 2 مول", exampleEn: "36 g of water (molar mass 18) → 2 mol",
    compute: (v) => v.mm === 0 ? DIV0() : ok(v.m / v.mm, "مول", "mol",
      `n = ${fmt(v.m)} ÷ ${fmt(v.mm)} = ${fmt(v.m / v.mm)}`,
      `n = ${fmt(v.m)} ÷ ${fmt(v.mm)} = ${fmt(v.m / v.mm)}`),
  },
  {
    slug: "particles",
    categoryAr: "حسابات كيميائية", categoryEn: "Chemical Calculations",
    nameAr: "عدد الجسيمات — عدد أفوجادرو", nameEn: "Number of Particles — Avogadro",
    formula: "N = n × 6.02×10²³",
    descAr: "المول الواحد من أي مادة يحتوي دائماً على نفس العدد من الجسيمات (ذرات أو جزيئات): عدد أفوجادرو 6.02×10²³ جسيماً.",
    descEn: "One mole of any substance always contains the same number of particles (atoms or molecules): Avogadro's number, 6.02×10²³.",
    vars: [{ key: "n", symbol: "n", nameAr: "عدد المولات", nameEn: "Moles", unitAr: "مول", unitEn: "mol", def: 2 }],
    resultSymbol: "N", resultNameAr: "عدد الجسيمات", resultNameEn: "Particles", resultUnitAr: "جسيم", resultUnitEn: "particles",
    exampleAr: "2 مول ← 1.204×10²⁴ جسيماً", exampleEn: "2 mol → 1.204×10²⁴ particles",
    compute: (v) => {
      const n = v.n * 6.02e23;
      const disp = n.toExponential(3).replace("e+", "×10^").replace("e", "×10^");
      return {
        ok: true,
        displayAr: `${disp} جسيم`, displayEn: `${disp} particles`,
        stepsAr: `N = ${fmt(v.n)} × 6.02×10²³ = ${disp}`,
        stepsEn: `N = ${fmt(v.n)} × 6.02×10²³ = ${disp}`,
      };
    },
  },
  {
    slug: "molarity",
    categoryAr: "محاليل", categoryEn: "Solutions",
    nameAr: "المولارية (التركيز المولي)", nameEn: "Molarity",
    formula: "C = n ÷ V",
    descAr: "المولارية هي عدد مولات المذاب في لتر واحد من المحلول، وهي أشهر طريقة للتعبير عن تركيز المحاليل في المعمل.",
    descEn: "Molarity is the moles of solute in one litre of solution — the most common way to express a solution's concentration in the lab.",
    vars: [
      { key: "n", symbol: "n", nameAr: "مولات المذاب", nameEn: "Solute moles", unitAr: "مول", unitEn: "mol", def: 0.5 },
      { key: "v", symbol: "V", nameAr: "حجم المحلول", nameEn: "Solution volume", unitAr: "لتر", unitEn: "L", def: 2 },
    ],
    resultSymbol: "C", resultNameAr: "المولارية", resultNameEn: "Molarity", resultUnitAr: "مول/لتر", resultUnitEn: "mol/L",
    exampleAr: "0.5 مول في 2 لتر ← التركيز = 0.25 مول/لتر", exampleEn: "0.5 mol in 2 L → concentration = 0.25 mol/L",
    compute: (v) => v.v === 0 ? DIV0() : ok(v.n / v.v, "مول/لتر", "mol/L",
      `C = ${fmt(v.n)} ÷ ${fmt(v.v)} = ${fmt(v.n / v.v)}`,
      `C = ${fmt(v.n)} ÷ ${fmt(v.v)} = ${fmt(v.n / v.v)}`),
  },
  {
    slug: "dilution",
    categoryAr: "محاليل", categoryEn: "Solutions",
    nameAr: "التخفيف — الحجم النهائي", nameEn: "Dilution — Final Volume",
    formula: "C₁V₁ = C₂V₂  ←  V₂ = C₁V₁ ÷ C₂",
    descAr: "عند تخفيف محلول بإضافة الماء يبقى عدد مولات المذاب ثابتاً، فيقل التركيز كلما زاد الحجم. هذه الحاسبة تعطيك الحجم النهائي بعد التخفيف.",
    descEn: "When you dilute a solution by adding water, the solute's moles stay the same, so concentration falls as volume grows. This calculator gives the final volume after dilution.",
    vars: [
      { key: "c1", symbol: "C₁", nameAr: "التركيز الابتدائي", nameEn: "Initial concentration", unitAr: "مول/لتر", unitEn: "mol/L", def: 2 },
      { key: "v1", symbol: "V₁", nameAr: "الحجم الابتدائي", nameEn: "Initial volume", unitAr: "لتر", unitEn: "L", def: 0.5 },
      { key: "c2", symbol: "C₂", nameAr: "التركيز المطلوب", nameEn: "Target concentration", unitAr: "مول/لتر", unitEn: "mol/L", def: 0.5 },
    ],
    resultSymbol: "V₂", resultNameAr: "الحجم النهائي", resultNameEn: "Final volume", resultUnitAr: "لتر", resultUnitEn: "L",
    exampleAr: "تركيز 2 مول/لتر وحجم 0.5 لتر يُخفف إلى 0.5 مول/لتر ← الحجم النهائي = 2 لتر", exampleEn: "2 mol/L, 0.5 L diluted to 0.5 mol/L → final volume = 2 L",
    compute: (v) => v.c2 === 0 ? DIV0() : ok((v.c1 * v.v1) / v.c2, "لتر", "L",
      `V₂ = (${fmt(v.c1)} × ${fmt(v.v1)}) ÷ ${fmt(v.c2)} = ${fmt((v.c1 * v.v1) / v.c2)}`,
      `V₂ = (${fmt(v.c1)} × ${fmt(v.v1)}) ÷ ${fmt(v.c2)} = ${fmt((v.c1 * v.v1) / v.c2)}`),
  },
  {
    slug: "ideal-gas",
    categoryAr: "غازات", categoryEn: "Gases",
    nameAr: "قانون الغاز المثالي — الضغط", nameEn: "Ideal Gas Law — Pressure",
    formula: "P = nRT ÷ V",
    descAr: "يربط قانون الغاز المثالي بين ضغط الغاز وحجمه وعدد مولاته ودرجة حرارته المطلقة (بالكلفن). R ثابت الغازات ≈ 0.082 لتر·ضغط جوي/(مول·كلفن).",
    descEn: "The ideal gas law links a gas's pressure, volume, moles and absolute temperature (in kelvin). R ≈ 0.082 L·atm/(mol·K) is the gas constant.",
    vars: [
      { key: "n", symbol: "n", nameAr: "عدد المولات", nameEn: "Moles", unitAr: "مول", unitEn: "mol", def: 1 },
      { key: "t", symbol: "T", nameAr: "درجة الحرارة المطلقة", nameEn: "Absolute temperature", unitAr: "كلفن", unitEn: "K", def: 300 },
      { key: "v", symbol: "V", nameAr: "الحجم", nameEn: "Volume", unitAr: "لتر", unitEn: "L", def: 24.6 },
    ],
    resultSymbol: "P", resultNameAr: "الضغط", resultNameEn: "Pressure", resultUnitAr: "ضغط جوي", resultUnitEn: "atm",
    exampleAr: "1 مول عند 300 كلفن في 24.6 لتر ← الضغط ≈ 1 ضغط جوي", exampleEn: "1 mol at 300 K in 24.6 L → pressure ≈ 1 atm",
    compute: (v) => v.v === 0 ? DIV0() : ok((v.n * 0.082 * v.t) / v.v, "ضغط جوي", "atm",
      `P = (${fmt(v.n)} × 0.082 × ${fmt(v.t)}) ÷ ${fmt(v.v)} = ${fmt((v.n * 0.082 * v.t) / v.v)}`,
      `P = (${fmt(v.n)} × 0.082 × ${fmt(v.t)}) ÷ ${fmt(v.v)} = ${fmt((v.n * 0.082 * v.t) / v.v)}`),
  },
  {
    slug: "ph",
    categoryAr: "أحماض وقواعد", categoryEn: "Acids & Bases",
    nameAr: "الرقم الهيدروجيني pH", nameEn: "pH",
    formula: "pH = −log₁₀ [H⁺]",
    descAr: "الرقم الهيدروجيني يقيس حمضية المحلول أو قاعديته: أقل من 7 حمضي، 7 متعادل، أكبر من 7 قاعدي (قلوي). اكتب تركيز أيونات الهيدروجين بالمول/لتر (مثل 0.001).",
    descEn: "pH measures how acidic or basic a solution is: below 7 acidic, 7 neutral, above 7 basic (alkaline). Enter the hydrogen-ion concentration in mol/L (e.g. 0.001).",
    vars: [{ key: "h", symbol: "[H⁺]", nameAr: "تركيز أيونات الهيدروجين", nameEn: "Hydrogen-ion concentration", unitAr: "مول/لتر", unitEn: "mol/L", def: 0.001 }],
    resultSymbol: "pH", resultNameAr: "الرقم الهيدروجيني", resultNameEn: "pH", resultUnitAr: "", resultUnitEn: "",
    exampleAr: "تركيز 0.001 مول/لتر ← pH = 3 (محلول حمضي)", exampleEn: "[H⁺] = 0.001 mol/L → pH = 3 (acidic)",
    compute: (v) => {
      if (v.h <= 0) return err("التركيز يجب أن يكون أكبر من صفر.", "Concentration must be greater than zero.");
      const ph = -Math.log10(v.h);
      const kindAr = ph < 6.95 ? "حمضي" : ph > 7.05 ? "قاعدي" : "متعادل تقريباً";
      const kindEn = ph < 6.95 ? "acidic" : ph > 7.05 ? "basic" : "about neutral";
      return {
        ok: true,
        displayAr: `${fmt(ph)} (${kindAr})`, displayEn: `${fmt(ph)} (${kindEn})`,
        stepsAr: `pH = −log₁₀(${fmt(v.h)}) = ${fmt(ph)}`,
        stepsEn: `pH = −log₁₀(${fmt(v.h)}) = ${fmt(ph)}`,
      };
    },
  },
  {
    slug: "percent-yield",
    categoryAr: "حسابات كيميائية", categoryEn: "Chemical Calculations",
    nameAr: "النسبة المئوية للناتج", nameEn: "Percentage Yield",
    formula: "% = (الناتج الفعلي ÷ الناتج النظري) × 100",
    descAr: "تقارن كفاءة التفاعل العملي: الناتج الذي حصلت عليه فعلاً في المعمل مقسوماً على أقصى ناتج نظري محسوب من المعادلة.",
    descEn: "Compares a reaction's practical efficiency: the actual yield obtained in the lab divided by the maximum theoretical yield from the equation.",
    vars: [
      { key: "act", symbol: "فعلي", nameAr: "الناتج الفعلي", nameEn: "Actual yield", unitAr: "جم", unitEn: "g", def: 8 },
      { key: "theo", symbol: "نظري", nameAr: "الناتج النظري", nameEn: "Theoretical yield", unitAr: "جم", unitEn: "g", def: 10 },
    ],
    resultSymbol: "%", resultNameAr: "نسبة الناتج", resultNameEn: "Yield", resultUnitAr: "%", resultUnitEn: "%",
    exampleAr: "ناتج فعلي 8 جم ونظري 10 جم ← النسبة = 80%", exampleEn: "Actual 8 g, theoretical 10 g → yield = 80%",
    compute: (v) => v.theo === 0 ? DIV0() : ok((v.act / v.theo) * 100, "%", "%",
      `(${fmt(v.act)} ÷ ${fmt(v.theo)}) × 100 = ${fmt((v.act / v.theo) * 100)}%`,
      `(${fmt(v.act)} ÷ ${fmt(v.theo)}) × 100 = ${fmt((v.act / v.theo) * 100)}%`),
  },
  {
    slug: "heat",
    categoryAr: "حرارة", categoryEn: "Heat",
    nameAr: "كمية الحرارة", nameEn: "Heat Energy",
    formula: "Q = m × c × ΔT",
    descAr: "كمية الحرارة اللازمة لرفع درجة حرارة مادة تساوي كتلتها × حرارتها النوعية × مقدار الارتفاع في درجة الحرارة. الحرارة النوعية للماء 4.18 جول/(جم·°م).",
    descEn: "The heat needed to warm a substance equals its mass × its specific heat × the temperature rise. Water's specific heat is 4.18 J/(g·°C).",
    vars: [
      { key: "m", symbol: "m", nameAr: "الكتلة", nameEn: "Mass", unitAr: "جم", unitEn: "g", def: 100 },
      { key: "c", symbol: "c", nameAr: "الحرارة النوعية", nameEn: "Specific heat", unitAr: "جول/(جم·°م)", unitEn: "J/(g·°C)", def: 4.18 },
      { key: "dt", symbol: "ΔT", nameAr: "التغير في درجة الحرارة", nameEn: "Temperature change", unitAr: "°م", unitEn: "°C", def: 25 },
    ],
    resultSymbol: "Q", resultNameAr: "كمية الحرارة", resultNameEn: "Heat", resultUnitAr: "جول", resultUnitEn: "J",
    exampleAr: "100 جم ماء ارتفعت حرارته 25°م ← الحرارة = 10450 جولاً", exampleEn: "100 g of water warmed by 25 °C → heat = 10450 J",
    compute: (v) => ok(v.m * v.c * v.dt, "جول", "J",
      `Q = ${fmt(v.m)} × ${fmt(v.c)} × ${fmt(v.dt)} = ${fmt(v.m * v.c * v.dt)}`,
      `Q = ${fmt(v.m)} × ${fmt(v.c)} × ${fmt(v.dt)} = ${fmt(v.m * v.c * v.dt)}`),
  },
  {
    slug: "mass-percent",
    categoryAr: "محاليل", categoryEn: "Solutions",
    nameAr: "النسبة المئوية الكتلية للمذاب", nameEn: "Mass Percentage of Solute",
    formula: "% = (كتلة المذاب ÷ كتلة المحلول) × 100",
    descAr: "طريقة بسيطة للتعبير عن تركيز المحلول: كتلة المذاب مقسومة على الكتلة الكلية للمحلول (مذاب + مذيب) في 100.",
    descEn: "A simple way to express concentration: the solute's mass divided by the total solution mass (solute + solvent), times 100.",
    vars: [
      { key: "solute", symbol: "مذاب", nameAr: "كتلة المذاب", nameEn: "Solute mass", unitAr: "جم", unitEn: "g", def: 20 },
      { key: "solution", symbol: "محلول", nameAr: "كتلة المحلول الكلية", nameEn: "Total solution mass", unitAr: "جم", unitEn: "g", def: 200 },
    ],
    resultSymbol: "%", resultNameAr: "النسبة الكتلية", resultNameEn: "Mass %", resultUnitAr: "%", resultUnitEn: "%",
    exampleAr: "20 جم ملح في محلول كتلته 200 جم ← التركيز = 10%", exampleEn: "20 g of salt in a 200 g solution → concentration = 10%",
    compute: (v) => v.solution === 0 ? DIV0() : ok((v.solute / v.solution) * 100, "%", "%",
      `(${fmt(v.solute)} ÷ ${fmt(v.solution)}) × 100 = ${fmt((v.solute / v.solution) * 100)}%`,
      `(${fmt(v.solute)} ÷ ${fmt(v.solution)}) × 100 = ${fmt((v.solute / v.solution) * 100)}%`),
  },
  {
    slug: "gas-volume",
    categoryAr: "غازات", categoryEn: "Gases",
    nameAr: "حجم الغاز من المولات (STP)", nameEn: "Gas Volume from Moles (STP)",
    formula: "V = n × 22.4",
    descAr: "في الظروف القياسية (0°م وضغط جوي واحد) يشغل المول الواحد من أي غاز حجماً ثابتاً قدره 22.4 لتر — مهما كان نوع الغاز.",
    descEn: "At standard conditions (0 °C and 1 atm), one mole of any gas occupies the same volume: 22.4 litres — whatever the gas.",
    vars: [{ key: "n", symbol: "n", nameAr: "عدد المولات", nameEn: "Moles", unitAr: "مول", unitEn: "mol", def: 3 }],
    resultSymbol: "V", resultNameAr: "الحجم", resultNameEn: "Volume", resultUnitAr: "لتر", resultUnitEn: "L",
    exampleAr: "3 مولات غاز ← الحجم = 67.2 لتر في الظروف القياسية", exampleEn: "3 mol of gas → volume = 67.2 L at STP",
    compute: (v) => ok(v.n * 22.4, "لتر", "L",
      `V = ${fmt(v.n)} × 22.4 = ${fmt(v.n * 22.4)}`,
      `V = ${fmt(v.n)} × 22.4 = ${fmt(v.n * 22.4)}`),
  },
]);

export const ALL_LAWS: Law[] = [...math, ...physics, ...chemistry];

export const LAW_SUBJECTS: Array<{ id: LawSubject | "all"; ar: string; en: string }> = [
  { id: "all", ar: "الكل", en: "All" },
  { id: "math", ar: "الرياضيات", en: "Mathematics" },
  { id: "physics", ar: "الفيزياء", en: "Physics" },
  { id: "chemistry", ar: "الكيمياء", en: "Chemistry" },
];

export function lawsForSubject(subject: LawSubject | "all"): Law[] {
  return subject === "all" ? ALL_LAWS : ALL_LAWS.filter((l) => l.subject === subject);
}
