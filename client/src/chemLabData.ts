// معمل الكيمياء الافتراضي — virtual chemistry lab content.
//
// Built-in curriculum reference content for the mixing bench: twelve
// familiar school-lab substances and what really happens when any two
// of them are mixed — the visible effect (fizzing gas, colour change,
// precipitate, warming, metal displacement), the balanced equation
// where one exists, a plain explanation, and a real-lab safety note
// where the real substances deserve respect. Pairs without a curated
// entry fall back to an honest "no visible reaction" result shaped by
// the two substances' kinds (two acids, two bases, dilution in water…)
// — in chemistry, learning that a mix does NOT react is a result too.
// Everything is virtual: no real substance is ever touched.

export type ChemKind = "acid" | "base" | "neutral" | "salt" | "metal" | "carbonate" | "indicator";
export type ChemEffect = "none" | "fizz" | "slowFizz" | "color" | "precipitate" | "temp" | "coat";

export interface Substance {
  id: string;
  nameAr: string;
  nameEn: string;
  formula: string;
  kind: ChemKind;
  form: "liquid" | "powder" | "solid";
  /** CSS colour of the substance as it sits in the beaker. */
  color: string;
  descAr: string;
  descEn: string;
}

export const KIND_LABEL: Record<ChemKind, { ar: string; en: string }> = {
  acid: { ar: "حمض", en: "Acid" },
  base: { ar: "قاعدة", en: "Base" },
  neutral: { ar: "متعادل", en: "Neutral" },
  salt: { ar: "محلول ملحي", en: "Salt solution" },
  metal: { ar: "فلز", en: "Metal" },
  carbonate: { ar: "كربونات", en: "Carbonate" },
  indicator: { ar: "كاشف لوني", en: "Indicator" },
};

export const SUBSTANCES: Substance[] = [
  {
    id: "water", nameAr: "ماء مقطر", nameEn: "Distilled water", formula: "H₂O",
    kind: "neutral", form: "liquid", color: "rgba(125, 190, 220, 0.28)",
    descAr: "المذيب الأشهر في الكيمياء؛ متعادل لا هو حمض ولا قاعدة.",
    descEn: "Chemistry's most famous solvent; neutral — neither acid nor base.",
  },
  {
    id: "vinegar", nameAr: "خل أبيض", nameEn: "Vinegar", formula: "CH₃COOH",
    kind: "acid", form: "liquid", color: "rgba(190, 220, 235, 0.30)",
    descAr: "حمض أسيتيك مخفف نستخدمه في المطبخ؛ حمض ضعيف لكنه حمض حقيقي.",
    descEn: "Dilute acetic acid from the kitchen; a weak acid, but a real one.",
  },
  {
    id: "lemon", nameAr: "عصير ليمون", nameEn: "Lemon juice", formula: "C₆H₈O₇",
    kind: "acid", form: "liquid", color: "rgba(240, 215, 110, 0.45)",
    descAr: "طعمه اللاذع من حمض الستريك؛ حمض طبيعي ضعيف موجود في الموالح.",
    descEn: "Its sour taste comes from citric acid, a weak natural acid in citrus fruit.",
  },
  {
    id: "hcl", nameAr: "حمض هيدروكلوريك مخفف", nameEn: "Dilute hydrochloric acid", formula: "HCl",
    kind: "acid", form: "liquid", color: "rgba(190, 220, 235, 0.30)",
    descAr: "حمض قوي يوجد أيضاً في عصارة المعدة؛ في المعمل الحقيقي يُتعامل معه بحذر شديد.",
    descEn: "A strong acid also found in stomach juice; handled with great care in a real lab.",
  },
  {
    id: "nahco3", nameAr: "صودا الخبز", nameEn: "Baking soda", formula: "NaHCO₃",
    kind: "base", form: "powder", color: "rgba(235, 232, 225, 0.65)",
    descAr: "بيكربونات الصوديوم؛ مسحوق أبيض قاعدي ضعيف يفور مع الأحماض.",
    descEn: "Sodium bicarbonate; a white, mildly basic powder that fizzes with acids.",
  },
  {
    id: "naoh", nameAr: "محلول الصودا الكاوية", nameEn: "Caustic soda solution", formula: "NaOH",
    kind: "base", form: "liquid", color: "rgba(190, 220, 235, 0.30)",
    descAr: "هيدروكسيد الصوديوم؛ قاعدة قوية كاوية — هنا افتراضية فقط، وفي الحقيقة لا تُلمس أبداً.",
    descEn: "Sodium hydroxide; a strong, corrosive base — virtual only here, never touched in real life.",
  },
  {
    id: "cuso4", nameAr: "محلول كبريتات النحاس", nameEn: "Copper sulfate solution", formula: "CuSO₄",
    kind: "salt", form: "liquid", color: "rgba(45, 110, 200, 0.55)",
    descAr: "محلول أزرق جميل من ملح النحاس؛ لونه الأزرق علامة على أيونات النحاس.",
    descEn: "A beautiful blue solution of a copper salt; the blue colour signals copper ions.",
  },
  {
    id: "iron", nameAr: "برادة حديد", nameEn: "Iron filings", formula: "Fe",
    kind: "metal", form: "solid", color: "rgba(105, 105, 115, 0.85)",
    descAr: "فلز نشط نسبياً؛ يزيح الفلزات الأقل نشاطاً منه من محاليل أملاحها.",
    descEn: "A fairly reactive metal; it displaces less reactive metals from their salt solutions.",
  },
  {
    id: "caco3", nameAr: "طباشير (كربونات كالسيوم)", nameEn: "Chalk (calcium carbonate)", formula: "CaCO₃",
    kind: "carbonate", form: "solid", color: "rgba(238, 235, 228, 0.9)",
    descAr: "نفس مادة الرخام والحجر الجيري؛ لا تذوب في الماء لكنها تفور مع الأحماض.",
    descEn: "The stuff of marble and limestone; insoluble in water but fizzes with acids.",
  },
  {
    id: "limewater", nameAr: "ماء الجير", nameEn: "Limewater", formula: "Ca(OH)₂",
    kind: "base", form: "liquid", color: "rgba(190, 220, 235, 0.26)",
    descAr: "محلول هيدروكسيد الكالسيوم الصافي؛ الكاشف المشهور عن غاز ثاني أكسيد الكربون.",
    descEn: "A clear calcium hydroxide solution; the famous test liquid for carbon dioxide gas.",
  },
  {
    id: "indicator", nameAr: "كاشف الكرنب الأحمر", nameEn: "Red cabbage indicator", formula: "🟣",
    kind: "indicator", form: "liquid", color: "rgba(128, 90, 190, 0.55)",
    descAr: "صبغة طبيعية بنفسجية يتغير لونها مع الأحماض والقواعد — كاشف يمكنك صنعه في المطبخ.",
    descEn: "A natural purple dye that changes colour with acids and bases — an indicator you can make in a kitchen.",
  },
  {
    id: "nacl", nameAr: "محلول ملح الطعام", nameEn: "Table salt solution", formula: "NaCl",
    kind: "neutral", form: "liquid", color: "rgba(190, 220, 235, 0.26)",
    descAr: "كلوريد الصوديوم مذاباً في الماء؛ محلول متعادل لا يتفاعل مع معظم المواد.",
    descEn: "Sodium chloride dissolved in water; a neutral solution that reacts with very little.",
  },
];

export function substanceById(id: string): Substance {
  return SUBSTANCES.find((s) => s.id === id) ?? SUBSTANCES[0]!;
}

export interface Reaction {
  effect: ChemEffect;
  /** Final colour of the liquid in the beaker. */
  resultColor: string;
  /** Colour of the sediment layer, when a solid settles. */
  sediment?: string;
  /** Temperature change in °C from the 25° start (can be negative). */
  tempDelta: number;
  gasAr?: string;
  gasEn?: string;
  gasFormula?: string;
  obsAr: string;
  obsEn: string;
  /** Balanced equation (rendered LTR); omitted when there is none to show. */
  eq?: string;
  explainAr: string;
  explainEn: string;
  noteAr?: string;
  noteEn?: string;
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join("|");
}

const PALE = "rgba(190, 220, 235, 0.32)";
const PALE_GREEN = "rgba(150, 195, 140, 0.50)";

export const REACTIONS: Record<string, Reaction> = {
  // ---- acids + baking soda / chalk: the great fizz (CO₂) ----
  "nahco3|vinegar": {
    effect: "fizz", resultColor: PALE, tempDelta: -3,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فوران قوي وفقاعات كثيرة تصعد بسرعة، والمحلول يبرد قليلاً عند لمس الكأس.",
    obsEn: "Vigorous fizzing with lots of fast-rising bubbles, and the beaker feels slightly cooler.",
    eq: "CH₃COOH + NaHCO₃ → CH₃COONa + H₂O + CO₂↑",
    explainAr: "تفاعل مشهور: الحمض يهاجم بيكربونات الصوديوم فينطلق غاز ثاني أكسيد الكربون وهو سبب الفوران، ويمتص التفاعل حرارة من حوله فيبرد المحلول قليلاً. هذا الغاز نفسه هو ما ينفخ الكيك في الفرن.",
    explainEn: "A famous reaction: the acid attacks the sodium bicarbonate and carbon dioxide gas escapes — that is the fizz. The reaction absorbs heat, so the mixture cools slightly. This same gas is what makes cakes rise in the oven.",
  },
  "lemon|nahco3": {
    effect: "fizz", resultColor: "rgba(240, 215, 110, 0.35)", tempDelta: -2,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فوران واضح وفقاعات غاز، ويخفّ اللون الأصفر تدريجياً.",
    obsEn: "Clear fizzing with gas bubbles, and the yellow colour gradually fades.",
    eq: "C₆H₈O₇ + 3NaHCO₃ → C₆H₅Na₃O₇ + 3H₂O + 3CO₂↑",
    explainAr: "حمض الستريك في الليمون يتفاعل مع صودا الخبز فينطلق غاز ثاني أكسيد الكربون. هذا هو سر أقراص الفوّار المنعشة: حمض وبيكربونات ينتظران الماء ليتفاعلا.",
    explainEn: "The citric acid in the lemon reacts with the baking soda and carbon dioxide escapes. This is the secret of fizzy drink tablets: an acid and a bicarbonate waiting for water to react.",
  },
  "hcl|nahco3": {
    effect: "fizz", resultColor: PALE, tempDelta: -1,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فوران عنيف وسريع، وتنطلق فقاعات الغاز بغزارة حتى يهدأ المحلول.",
    obsEn: "Violent, fast fizzing with a rush of gas bubbles until the mixture settles.",
    eq: "HCl + NaHCO₃ → NaCl + H₂O + CO₂↑",
    explainAr: "الحمض القوي يتفاعل بسرعة أكبر من الأحماض الضعيفة مع البيكربونات، فينطلق ثاني أكسيد الكربون دفعة واحدة. لهذا تُستخدم البيكربونات أحياناً لمعادلة أحماض المعدة الزائدة.",
    explainEn: "The strong acid reacts faster than weak acids with bicarbonate, releasing carbon dioxide all at once. This is why bicarbonate is sometimes used to calm excess stomach acid.",
    noteAr: "في المعمل الحقيقي: الأحماض القوية تُرتدى لها النظارات الواقية ولا تُستنشق أبخرتها.",
    noteEn: "In a real lab: strong acids mean safety goggles on, and never breathe in their fumes.",
  },
  "caco3|vinegar": {
    effect: "fizz", resultColor: PALE, tempDelta: 0,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فقاعات غاز تتكون على سطح الطباشير، وقطعة الطباشير تصغر ببطء وهي تذوب.",
    obsEn: "Gas bubbles form on the chalk's surface, and the chalk piece slowly shrinks as it dissolves.",
    eq: "2CH₃COOH + CaCO₃ → Ca(CH₃COO)₂ + H₂O + CO₂↑",
    explainAr: "الخل حمض ضعيف، لكنه قادر على إذابة كربونات الكالسيوم ببطء مع إطلاق ثاني أكسيد الكربون. هكذا تنحت الأمطار الحمضية التماثيل الرخامية عبر السنين.",
    explainEn: "Vinegar is a weak acid, yet it can slowly dissolve calcium carbonate while releasing carbon dioxide. This is how acid rain eats into marble statues over the years.",
  },
  "caco3|lemon": {
    effect: "fizz", resultColor: "rgba(240, 215, 110, 0.35)", tempDelta: 0,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فقاعات على سطح الطباشير وذوبان بطيء للقطعة.",
    obsEn: "Bubbles on the chalk's surface and the piece slowly dissolves.",
    eq: "2C₆H₈O₇ + 3CaCO₃ → Ca₃(C₆H₅O₇)₂ + 3H₂O + 3CO₂↑",
    explainAr: "حمض الستريك يذيب كربونات الكالسيوم مثل الخل تماماً، مطلقاً غاز ثاني أكسيد الكربون. لهذا يترك عصير الليمون أثراً على الأسطح الرخامية إن بقي عليها طويلاً.",
    explainEn: "Citric acid dissolves calcium carbonate just like vinegar does, releasing carbon dioxide. That is why lemon juice marks marble surfaces if left sitting on them.",
  },
  "caco3|hcl": {
    effect: "fizz", resultColor: PALE, tempDelta: 0,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فوران قوي حول قطعة الطباشير وتذوب القطعة أسرع بكثير من الخل.",
    obsEn: "Strong fizzing around the chalk, and the piece dissolves much faster than in vinegar.",
    eq: "2HCl + CaCO₃ → CaCl₂ + H₂O + CO₂↑",
    explainAr: "هذا هو الاختبار الكلاسيكي للكربونات: أي مادة تفور مع حمض مخفف وتطلق غازاً يعكّر ماء الجير فهي كربونات. الجيولوجيون يستخدمونه لتمييز الحجر الجيري في الميدان.",
    explainEn: "This is the classic carbonate test: anything that fizzes with a dilute acid and releases a gas that clouds limewater is a carbonate. Geologists use it in the field to spot limestone.",
    noteAr: "في المعمل الحقيقي: قطرة حمض واحدة تكفي للاختبار، وبإشراف المعلم دائماً.",
    noteEn: "In a real lab: one drop of acid is enough for the test, and always with a teacher present.",
  },
  // ---- metals + acids: hydrogen ----
  "iron|vinegar": {
    effect: "slowFizz", resultColor: PALE_GREEN, tempDelta: 0,
    gasAr: "الهيدروجين", gasEn: "Hydrogen", gasFormula: "H₂",
    obsAr: "فقاعات صغيرة بطيئة جداً تلتصق ببرادة الحديد، وبعد وقت يميل لون المحلول إلى الأخضر الباهت.",
    obsEn: "Very slow, tiny bubbles cling to the iron filings, and after a while the solution turns pale green.",
    eq: "Fe + 2CH₃COOH → Fe(CH₃COO)₂ + H₂↑",
    explainAr: "الحديد يتفاعل مع الأحماض مطلقاً غاز الهيدروجين ومكوّناً ملحاً للحديد لونه أخضر باهت. لكن الخل حمض ضعيف، فالتفاعل بطيء جداً — قارنه بحمض الهيدروكلوريك.",
    explainEn: "Iron reacts with acids to release hydrogen gas and form a pale-green iron salt. But vinegar is a weak acid, so the reaction is very slow — compare it with hydrochloric acid.",
    noteAr: "غاز الهيدروجين قابل للاشتعال؛ في المعمل الحقيقي يُختبر بصوت فرقعة خفيفة وبعيداً عن اللهب المكشوف.",
    noteEn: "Hydrogen gas is flammable; in a real lab it is tested with a tiny pop sound, away from open flames.",
  },
  "iron|lemon": {
    effect: "slowFizz", resultColor: PALE_GREEN, tempDelta: 0,
    gasAr: "الهيدروجين", gasEn: "Hydrogen", gasFormula: "H₂",
    obsAr: "فقاعات بطيئة على برادة الحديد ولون أخضر باهت يظهر تدريجياً.",
    obsEn: "Slow bubbles on the iron filings and a pale green colour gradually appears.",
    eq: "3Fe + 2C₆H₈O₇ → Fe₃(C₆H₅O₇)₂ + 3H₂↑",
    explainAr: "حمض الستريك الضعيف يذيب الحديد ببطء مطلقاً الهيدروجين. الأحماض الضعيفة تتفاعل أيضاً — لكن بصبر، وهذا فرق مهم بين قوة الحمض وسرعة تفاعله.",
    explainEn: "Weak citric acid also dissolves iron slowly, releasing hydrogen. Weak acids do react too — just patiently; that is an important difference between an acid's strength and its reaction speed.",
  },
  "hcl|iron": {
    effect: "fizz", resultColor: PALE_GREEN, tempDelta: 1,
    gasAr: "الهيدروجين", gasEn: "Hydrogen", gasFormula: "H₂",
    obsAr: "فقاعات غاز منتظمة تصعد من برادة الحديد، والحديد يذوب تدريجياً والمحلول يصبح أخضر باهتاً ويدفأ قليلاً.",
    obsEn: "A steady stream of gas bubbles rises from the iron, which gradually dissolves; the solution turns pale green and warms slightly.",
    eq: "Fe + 2HCl → FeCl₂ + H₂↑",
    explainAr: "تفاعل كلاسيكي لتحضير الهيدروجين في المعمل: فلز نشط + حمض مخفف يعطيان ملحاً + هيدروجين. اللون الأخضر الباهت هو لون أيونات الحديد الثنائي في المحلول.",
    explainEn: "A classic lab preparation of hydrogen: a reactive metal + a dilute acid give a salt + hydrogen. The pale green colour is the iron(II) ions in solution.",
    noteAr: "في المعمل الحقيقي: الهيدروجين يُجمع بحذر وبعيداً عن أي لهب.",
    noteEn: "In a real lab: hydrogen is collected carefully and kept away from any flame.",
  },
  // ---- neutralisation: invisible, but the thermometer tells the story ----
  "naoh|vinegar": {
    effect: "temp", resultColor: PALE, tempDelta: 3,
    obsAr: "لا فقاعات ولا تغيّر في اللون… لكن ميزان الحرارة يرتفع بوضوح: حدث تفاعل لا تراه العين.",
    obsEn: "No bubbles and no colour change… but the thermometer clearly rises: a reaction the eye cannot see has happened.",
    eq: "CH₃COOH + NaOH → CH₃COONa + H₂O",
    explainAr: "هذا هو التعادل: الحمض والقاعدة يلغي كلٌّ منهما الآخر وينتجان ملحاً وماء. التعادل يطلق حرارة دائماً، ولذلك يكشفه ميزان الحرارة حتى لو لم ترَ العين شيئاً.",
    explainEn: "This is neutralisation: the acid and the base cancel each other out, producing a salt and water. Neutralisation always releases heat, which is why the thermometer reveals it even when the eye sees nothing.",
    noteAr: "الصودا الكاوية مادة كاوية خطيرة على الجلد والعين؛ وجودها هنا افتراضي فقط.",
    noteEn: "Caustic soda is dangerous to skin and eyes; here it exists only virtually.",
  },
  "lemon|naoh": {
    effect: "temp", resultColor: "rgba(240, 215, 110, 0.30)", tempDelta: 2,
    obsAr: "يخفّ اللون الأصفر قليلاً وترتفع الحرارة درجة أو درجتين دون أي فوران.",
    obsEn: "The yellow colour fades slightly and the temperature rises a degree or two, with no fizzing at all.",
    eq: "C₆H₈O₇ + 3NaOH → C₆H₅Na₃O₇ + 3H₂O",
    explainAr: "تعادل هادئ بين حمض الستريك والقاعدة القوية ينتج ملح سترات الصوديوم والماء. سترات الصوديوم نفسها تُستخدم في المشروبات الغازية لضبط الحموضة.",
    explainEn: "A quiet neutralisation between citric acid and the strong base, producing sodium citrate and water. Sodium citrate itself is used in fizzy drinks to control acidity.",
  },
  "hcl|naoh": {
    effect: "temp", resultColor: PALE, tempDelta: 6,
    obsAr: "المحلول يبقى صافياً تماماً، لكن الحرارة تقفز عدة درجات — أقوى ارتفاع بين كل التعادلات هنا.",
    obsEn: "The solution stays perfectly clear, but the temperature jumps several degrees — the biggest rise of all the neutralisations here.",
    eq: "HCl + NaOH → NaCl + H₂O",
    explainAr: "أشهر تفاعل في الكيمياء المدرسية: حمض قوي + قاعدة قوية يعطيان ملح الطعام والماء، مع حرارة ملحوظة. لو بخّرت الماء لبقي في الكأس ملح طعام حقيقي.",
    explainEn: "The most famous reaction in school chemistry: a strong acid + a strong base give table salt and water, with noticeable heat. Evaporate the water and real table salt would remain in the beaker.",
    noteAr: "في المعمل الحقيقي: حتى التفاعلات «غير المرئية» قد تكون خطيرة؛ الحرارة دليل كافٍ لاحترامها.",
    noteEn: "In a real lab: even 'invisible' reactions can be dangerous; the heat is proof enough to respect them.",
  },
  "limewater|vinegar": {
    effect: "temp", resultColor: PALE, tempDelta: 2,
    obsAr: "يبقى المحلول صافياً وترتفع الحرارة قليلاً.",
    obsEn: "The solution stays clear and the temperature rises slightly.",
    eq: "2CH₃COOH + Ca(OH)₂ → Ca(CH₃COO)₂ + 2H₂O",
    explainAr: "تعادل بين الخل وماء الجير القاعدي ينتج ملح أسيتات الكالسيوم والماء. ماء الجير قاعدة ضعيفة التركيز، لذلك ارتفاع الحرارة أصغر من تعادل الصودا الكاوية.",
    explainEn: "Neutralisation between vinegar and the basic limewater produces calcium acetate and water. Limewater is dilute, so the temperature rise is smaller than with caustic soda.",
  },
  "lemon|limewater": {
    effect: "temp", resultColor: "rgba(240, 215, 110, 0.30)", tempDelta: 2,
    obsAr: "يخفّ اللون الأصفر وترتفع الحرارة قليلاً دون فوران.",
    obsEn: "The yellow colour fades and the temperature rises slightly, with no fizzing.",
    eq: "2C₆H₈O₇ + 3Ca(OH)₂ → Ca₃(C₆H₅O₇)₂ + 6H₂O",
    explainAr: "تعادل بين حمض الستريك وهيدروكسيد الكالسيوم ينتج سترات الكالسيوم والماء. لاحظ: لا غاز هنا لأن الليمون حمض وليس كربونات — الغاز يأتي من الكربونات فقط.",
    explainEn: "Neutralisation between citric acid and calcium hydroxide produces calcium citrate and water. Notice: no gas here, because lemon is an acid, not a carbonate — the gas only comes from carbonates.",
  },
  "hcl|limewater": {
    effect: "temp", resultColor: PALE, tempDelta: 4,
    obsAr: "محلول صافٍ تماماً مع ارتفاع واضح في الحرارة.",
    obsEn: "A perfectly clear solution with a clear rise in temperature.",
    eq: "2HCl + Ca(OH)₂ → CaCl₂ + 2H₂O",
    explainAr: "تعادل قوي بين الحمض وهيدروكسيد الكالسيوم ينتج كلوريد الكالسيوم والماء. كلوريد الكالسيوم يُرشّ على الطرق الثلجية لإذابة الجليد لأنه يذوب مطلقاً حرارة.",
    explainEn: "A strong neutralisation between the acid and calcium hydroxide, producing calcium chloride and water. Calcium chloride is spread on icy roads because it releases heat as it dissolves.",
  },
  // ---- precipitates: a new solid is born in the liquid ----
  "cuso4|naoh": {
    effect: "precipitate", resultColor: "rgba(160, 200, 235, 0.25)", sediment: "#8fc1e8", tempDelta: 0,
    obsAr: "يتحول اللون الأزرق العميق إلى عكر لبني، ويتكوّن راسب أزرق فاتح هلامي يترسّب ببطء في القاع.",
    obsEn: "The deep blue turns cloudy and milky, and a pale-blue jelly-like precipitate forms and slowly settles.",
    eq: "CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄",
    explainAr: "تكوّن راسب: أيونات النحاس تلتقي أيونات الهيدروكسيد فتتحد في مادة صلبة جديدة هي هيدروكسيد النحاس، لا تذوب في الماء فتسقط راسباً. اختفاء اللون الأزرق من المحلول يعني أن النحاس غادره إلى الراسب.",
    explainEn: "Precipitation: copper ions meet hydroxide ions and join into a new solid, copper hydroxide, which cannot dissolve, so it falls as a precipitate. The blue leaving the solution means the copper has moved into the solid.",
    noteAr: "أملاح النحاس ضارة بالبيئة؛ في المعمل الحقيقي تُجمع مخلفاتها ولا تُسكب في الحوض.",
    noteEn: "Copper salts harm the environment; in a real lab their waste is collected, never poured into the sink.",
  },
  "cuso4|limewater": {
    effect: "precipitate", resultColor: "rgba(160, 200, 235, 0.25)", sediment: "#8fc1e8", tempDelta: 0,
    obsAr: "يتعكّر المحلول الأزرق ويتكوّن راسب أزرق فاتح يترسّب في القاع.",
    obsEn: "The blue solution turns cloudy and a pale-blue precipitate settles at the bottom.",
    eq: "CuSO₄ + Ca(OH)₂ → Cu(OH)₂↓ + CaSO₄",
    explainAr: "ماء الجير قاعدة أيضاً، فيعطي مع كبريتات النحاس راسب هيدروكسيد النحاس الأزرق الفاتح نفسه. أي قاعدة تصلح لهذا الاختبار لأن المهم هو أيون الهيدروكسيد.",
    explainEn: "Limewater is a base too, so it gives the same pale-blue copper hydroxide precipitate with copper sulfate. Any base works for this test, because the hydroxide ion is what matters.",
  },
  "cuso4|nahco3": {
    effect: "precipitate", resultColor: "rgba(70, 150, 160, 0.45)", sediment: "#3f9d8a", tempDelta: 0,
    gasAr: "ثاني أكسيد الكربون", gasEn: "Carbon dioxide", gasFormula: "CO₂",
    obsAr: "فقاعات خفيفة وراسب أخضر مزرقّ يتكوّن ويترسّب، ويتحول لون المحلول إلى الأخضر الفيروزي.",
    obsEn: "Gentle bubbles and a blue-green precipitate forms and settles; the solution turns turquoise green.",
    eq: "2CuSO₄ + 4NaHCO₃ → Cu₂(OH)₂CO₃↓ + 2Na₂SO₄ + 3CO₂↑ + H₂O",
    explainAr: "تفاعل مزدوج جميل: يتكوّن راسب كربونات النحاس القاعدية الأخضر (نفس معدن الملاكيت الأخضر في الطبيعة) وينطلق بعض ثاني أكسيد الكربون في الوقت نفسه.",
    explainEn: "A beautiful double reaction: a green precipitate of basic copper carbonate forms (the same mineral as natural green malachite) while some carbon dioxide escapes at the same time.",
  },
  "limewater|nahco3": {
    effect: "precipitate", resultColor: PALE, sediment: "#eeeae0", tempDelta: 0,
    obsAr: "يتعكّر ماء الجير الصافي فوراً ويتحول إلى الأبيض اللبني، ثم يترسّب مسحوق أبيض في القاع.",
    obsEn: "The clear limewater instantly turns milky white, then a white powder settles at the bottom.",
    eq: "NaHCO₃ + Ca(OH)₂ → CaCO₃↓ + NaOH + H₂O",
    explainAr: "تكوّن راسب أبيض من كربونات الكالسيوم — نفس مادة الطباشير! تعكّر ماء الجير علامة مشهورة في الكيمياء، وستراها أيضاً عندما ينفخ أحد في ماء الجير بقشّة فيتعكّر من ثاني أكسيد الكربون في نَفَسه.",
    explainEn: "A white precipitate of calcium carbonate forms — the very stuff of chalk! Cloudy limewater is a famous sign in chemistry; you also see it when someone blows through a straw into limewater and their breath's carbon dioxide clouds it.",
  },
  // ---- displacement: iron steals the copper ----
  "cuso4|iron": {
    effect: "coat", resultColor: PALE_GREEN, tempDelta: 1,
    obsAr: "يبهت اللون الأزرق تدريجياً حتى يصبح أخضر باهتاً، وتتغطى برادة الحديد بطبقة بنية محمرّة.",
    obsEn: "The blue colour gradually fades to pale green, and the iron filings become coated with a reddish-brown layer.",
    eq: "Fe + CuSO₄ → FeSO₄ + Cu",
    explainAr: "تفاعل إزاحة: الحديد أنشط من النحاس، فيطرد أيونات النحاس من المحلول ويأخذ مكانها، ويترسّب النحاس فلزاً بنياً محمراً على سطح الحديد. ذهب اللون الأزرق لأن أيونات النحاس غادرت المحلول، وجاء الأخضر الباهت من أيونات الحديد الجديدة.",
    explainEn: "A displacement reaction: iron is more reactive than copper, so it pushes the copper ions out of the solution and takes their place, while copper metal coats the iron in reddish brown. The blue vanished because the copper ions left; the pale green is the new iron ions.",
  },
  // ---- the cabbage indicator show ----
  "indicator|vinegar": {
    effect: "color", resultColor: "rgba(229, 99, 127, 0.55)", tempDelta: 0,
    obsAr: "يتحول لون الكاشف من البنفسجي إلى الوردي المحمرّ فوراً.",
    obsEn: "The indicator instantly turns from purple to reddish pink.",
    explainAr: "صبغة الكرنب الأحمر كاشف طبيعي: في الوسط الحمضي تتحول إلى الوردي والأحمر. لم يتكوّن غاز ولا راسب — تغيّر شكل جزيئات الصبغة نفسها بتأثير الحمض.",
    explainEn: "Red cabbage dye is a natural indicator: in acid it turns pink and red. No gas or precipitate formed — the acid changed the shape of the dye molecules themselves.",
  },
  "indicator|lemon": {
    effect: "color", resultColor: "rgba(232, 110, 140, 0.50)", tempDelta: 0,
    obsAr: "يتحول الكاشف البنفسجي إلى اللون الوردي.",
    obsEn: "The purple indicator turns pink.",
    explainAr: "عصير الليمون حمضي، فتلوّن الكاشف بالوردي. كلما كان الحمض أقوى كان اللون أقرب إلى الأحمر — جرّب الكاشف مع حمض الهيدروكلوريك وقارن.",
    explainEn: "Lemon juice is acidic, so the indicator turns pink. The stronger the acid, the closer the colour is to red — try the indicator with hydrochloric acid and compare.",
  },
  "hcl|indicator": {
    effect: "color", resultColor: "rgba(224, 80, 110, 0.60)", tempDelta: 0,
    obsAr: "يتحول الكاشف إلى أحمر وردي قوي — أعمق من لونه مع الخل أو الليمون.",
    obsEn: "The indicator turns a strong pinkish red — deeper than with vinegar or lemon.",
    explainAr: "الحمض القوي يعطي الكاشف لوناً أحمر أعمق من الأحماض الضعيفة؛ هكذا لا يكشف الكاشف وجود الحمض فقط، بل يعطي فكرة عن قوته أيضاً.",
    explainEn: "The strong acid gives the indicator a deeper red than the weak acids; so the indicator does not just detect an acid, it also hints at its strength.",
  },
  "indicator|nahco3": {
    effect: "color", resultColor: "rgba(70, 160, 140, 0.55)", tempDelta: 0,
    obsAr: "يذوب المسحوق ويتحول لون الكاشف إلى الأزرق المخضرّ.",
    obsEn: "The powder dissolves and the indicator turns blue-green.",
    explainAr: "محلول صودا الخبز قاعدي ضعيف، فيأخذ الكاشف لونه القاعدي: الأزرق المخضرّ. قارن اللون بلون الكاشف مع الصودا الكاوية الأقوى.",
    explainEn: "Baking soda solution is a weak base, so the indicator takes its basic colour: blue-green. Compare it with the colour from the much stronger caustic soda.",
  },
  "indicator|naoh": {
    effect: "color", resultColor: "rgba(90, 170, 90, 0.55)", tempDelta: 0,
    obsAr: "يتحول الكاشف البنفسجي إلى الأخضر الواضح.",
    obsEn: "The purple indicator turns a clear green.",
    explainAr: "القاعدة القوية تدفع لون كاشف الكرنب إلى الأخضر (ومع تركيز أعلى يميل إلى الأصفر). سلسلة ألوان الكاشف من الأحمر إلى الأخضر تعمل مثل مسطرة لقياس الحموضة.",
    explainEn: "The strong base pushes the cabbage indicator to green (at higher concentrations it leans yellow). The indicator's colour scale from red to green works like a ruler for acidity.",
  },
  "indicator|limewater": {
    effect: "color", resultColor: "rgba(110, 180, 110, 0.50)", tempDelta: 0,
    obsAr: "يتحول الكاشف إلى الأخضر الفاتح.",
    obsEn: "The indicator turns light green.",
    explainAr: "ماء الجير قاعدي، فيلوّن الكاشف بالأخضر — لكنه أفتح من لونه مع الصودا الكاوية لأن ماء الجير أضعف وأقل تركيزاً.",
    explainEn: "Limewater is basic, so it colours the indicator green — but lighter than caustic soda's green, because limewater is weaker and more dilute.",
  },
  "cuso4|indicator": {
    effect: "color", resultColor: "rgba(120, 110, 190, 0.50)", tempDelta: 0,
    obsAr: "يمتزج الأزرق والبنفسجي في لون بنفسجي مزرقّ، أقرب قليلاً إلى الوردي من الكاشف وحده.",
    obsEn: "Blue and purple blend into a violet-blue, leaning slightly pinker than the indicator alone.",
    explainAr: "محلول كبريتات النحاس حمضي قليلاً (أيونات النحاس تجعل الماء أحمض)، فيدفع الكاشف قليلاً نحو الوردي. كثير من محاليل الأملاح ليست متعادلة تماماً كما نتوقع.",
    explainEn: "Copper sulfate solution is slightly acidic (copper ions make the water more acidic), nudging the indicator a little toward pink. Many salt solutions are not as neutral as we expect.",
  },
  // ---- honest "nothing happens" results worth their own words ----
  "hcl|water": {
    effect: "none", resultColor: PALE, tempDelta: 0,
    obsAr: "يختلط الحمض بالماء ويصبح أخفّ تركيزاً، دون أي تغيّر مرئي.",
    obsEn: "The acid mixes into the water and becomes more dilute, with no visible change.",
    explainAr: "التخفيف يقلل تركيز الحمض وخطره لكنه لا يلغيه؛ يبقى المحلول حمضياً. قاعدة السلامة الذهبية عند تخفيف أي حمض: أضف الحمض إلى الماء دائماً، وليس العكس.",
    explainEn: "Dilution lowers the acid's concentration and danger but does not remove it; the solution stays acidic. The golden safety rule when diluting any acid: always add acid to water, never the reverse.",
    noteAr: "قاعدة «الحمض إلى الماء» تحميك من تناثر الحمض المركز عند تخفيفه في المعمل الحقيقي.",
    noteEn: "The 'acid to water' rule protects you from splashing concentrated acid when diluting it in a real lab.",
  },
  "naoh|water": {
    effect: "none", resultColor: PALE, tempDelta: 1,
    obsAr: "يخفّ تركيز المحلول ويدفأ بصعوبة ملحوظة.",
    obsEn: "The solution becomes more dilute and warms very slightly.",
    explainAr: "تخفيف القاعدة القوية يطلق قليلاً من الحرارة ويقلل خطرها، لكن المحلول يبقى قاعدياً وكاوياً. حتى المخفف منها لا يُلمس باليد أبداً في المعمل الحقيقي.",
    explainEn: "Diluting the strong base releases a little heat and reduces its danger, but the solution stays basic and corrosive. Even diluted, it is never touched by hand in a real lab.",
  },
  "iron|nacl": {
    effect: "none", resultColor: PALE, tempDelta: 0,
    obsAr: "لا شيء يحدث الآن؛ تغوص البرادة إلى القاع ويبقى المحلول صافياً.",
    obsEn: "Nothing happens now; the filings sink and the solution stays clear.",
    explainAr: "لكن اتركهما أياماً وسترى الصدأ يظهر أسرع من الحديد في الماء العادي: الملح يسرّع صدأ الحديد، ولهذا تصدأ السيارات قرب البحر أسرع. بعض التفاعلات تحتاج وقتاً لا لحظات.",
    explainEn: "But leave them for days and rust appears faster than iron in plain water: salt speeds up rusting, which is why cars near the sea rust sooner. Some reactions need days, not moments.",
  },
  "cuso4|nacl": {
    effect: "none", resultColor: "rgba(45, 110, 200, 0.50)", tempDelta: 0,
    obsAr: "يبقى اللون الأزرق كما هو تماماً بعد الخلط.",
    obsEn: "The blue colour stays exactly the same after mixing.",
    explainAr: "لا يتفاعل الملحان: لا غاز يتصاعد ولا راسب يتكوّن، فتبقى أيونات النحاس الزرقاء في المحلول كما هي. ليس كل خلطٍ تفاعلاً.",
    explainEn: "The two salts do not react: no gas escapes and no precipitate forms, so the blue copper ions stay in solution unchanged. Not every mixture is a reaction.",
  },
  "nahco3|naoh": {
    effect: "none", resultColor: PALE, tempDelta: 0,
    obsAr: "يذوب المسحوق ويبقى المحلول صافياً دون فوران أو راسب.",
    obsEn: "The powder dissolves and the solution stays clear, with no fizzing or precipitate.",
    explainAr: "المادتان قاعديتان فلا تعادل بينهما، ولا يتكوّن غاز أو راسب. في المحلول تتحول البيكربونات جزئياً إلى كربونات صوديوم، لكن العين لا ترى فرقاً — بعض التغيّرات تحتاج كواشف لتظهر.",
    explainEn: "Both substances are basic, so there is no neutralisation, and no gas or precipitate forms. In solution some bicarbonate quietly becomes sodium carbonate, but the eye sees no difference — some changes need indicators to reveal them.",
  },
};

/** Number of real, visible reactions waiting to be discovered. */
export const TOTAL_DISCOVERIES = Object.values(REACTIONS).filter((r) => r.effect !== "none").length;

/**
 * The result of mixing two substances: the curated entry when one
 * exists, otherwise an honest no-visible-reaction result shaped by
 * the two substances' kinds.
 */
export function reactionFor(aId: string, bId: string): Reaction {
  const found = REACTIONS[pairKey(aId, bId)];
  if (found) return found;
  const a = substanceById(aId);
  const b = substanceById(bId);
  const nameA = { ar: a.nameAr, en: a.nameEn };
  const nameB = { ar: b.nameAr, en: b.nameEn };
  const other = a.id === "water" ? b : b.id === "water" ? a : null;

  if (other && a.id !== b.id && (a.id === "water" || b.id === "water")) {
    // Water + something: dissolving / diluting, never a true reaction.
    if (other.form === "solid" && other.id === "caco3") {
      return {
        effect: "none", resultColor: "rgba(190, 220, 235, 0.26)", sediment: "#eeeae0", tempDelta: 0,
        obsAr: "لا تذوب قطعة الطباشير؛ تبقى كما هي في قاع الكأس والماء فوقها صافي.",
        obsEn: "The chalk piece does not dissolve; it sits at the bottom with clear water above it.",
        explainAr: "كربونات الكالسيوم لا تذوب في الماء عملياً — ولهذا تبقى التماثيل الرخامية والأصداف البحرية متماسكة رغم الماء حولها. الذوبان نفسه خاصية كيميائية تختلف من مادة لأخرى.",
        explainEn: "Calcium carbonate is practically insoluble in water — that is why marble statues and seashells hold together despite the water around them. Solubility itself is a chemical property that differs from substance to substance.",
      };
    }
    if (other.form === "solid") {
      return {
        effect: "none", resultColor: "rgba(190, 220, 235, 0.26)", tempDelta: 0,
        obsAr: "تغوص البرادة إلى القاع ولا يحدث أي تغيّر الآن.",
        obsEn: "The filings sink to the bottom and nothing changes for now.",
        explainAr: "الحديد لا يتفاعل مع الماء النقي بسرعة؛ الصدأ يحتاج أكسجين الهواء وأياماً من الوقت. التفاعلات البطيئة جداً تبدو وكأنها لا تحدث.",
        explainEn: "Iron does not react quickly with pure water; rusting needs air's oxygen and days of time. Very slow reactions look as if nothing is happening.",
      };
    }
    if (other.form === "powder") {
      return {
        effect: "none", resultColor: PALE, tempDelta: 0,
        obsAr: "يذوب المسحوق تدريجياً حتى يختفي ويصبح المحلول صافياً.",
        obsEn: "The powder gradually dissolves until it disappears and the solution is clear.",
        explainAr: `${other.nameAr} يذوب في الماء مكوّناً محلولاً قاعدياً ضعيفاً. الذوبان تغيّر فيزيائي: لو بخّرت الماء لعاد المسحوق كما كان.`,
        explainEn: `${other.nameEn} dissolves in water, forming a mildly basic solution. Dissolving is a physical change: evaporate the water and the powder comes back unchanged.`,
      };
    }
    if (other.id === "indicator") {
      return {
        effect: "none", resultColor: "rgba(128, 90, 190, 0.38)", tempDelta: 0,
        obsAr: "يخفّ اللون البنفسجي قليلاً لكنه يبقى بنفسجياً.",
        obsEn: "The purple colour lightens a little but stays purple.",
        explainAr: "الماء متعادل، وكاشف الكرنب يحتفظ بلونه البنفسجي في الوسط المتعادل. هذا اللون هو «نقطة الصفر» التي نقارن بها ألوان الأحماض والقواعد.",
        explainEn: "Water is neutral, and the cabbage indicator keeps its purple colour in a neutral medium. This colour is the 'zero point' we compare acid and base colours against.",
      };
    }
    return {
      effect: "none", resultColor: other.color, tempDelta: 0,
      obsAr: `يختلط السائلان ويخفّ تركيز ${other.nameAr} دون أي تغيّر آخر.`,
      obsEn: `The two liquids mix and the ${other.nameEn} becomes more dilute, with no other change.`,
      explainAr: "إضافة الماء تخفف التركيز فقط؛ لم تتكوّن مادة جديدة. التخفيف يقلل قوة المحاليل الحمضية والقاعدية لكنه لا يحوّلها إلى ماء نقي.",
      explainEn: "Adding water only dilutes the concentration; no new substance formed. Dilution weakens acidic and basic solutions but never turns them into pure water.",
    };
  }

  if (a.kind === "acid" && b.kind === "acid") {
    return {
      effect: "none", resultColor: a.color, tempDelta: 0,
      obsAr: "يختلط الحمضان ويبقى المحلول صافياً دون فوران أو راسب.",
      obsEn: "The two acids mix and the solution stays clear, with no fizzing or precipitate.",
      explainAr: `${nameA.ar} و${nameB.ar} كلاهما حمض، فلا يحدث تعادل بينهما ولا يتكوّن غاز أو راسب؛ الناتج ببساطة محلول حمضي واحد أقوى من كلٍّ منهما وحده.`,
      explainEn: `${nameA.en} and ${nameB.en} are both acids, so there is no neutralisation and no gas or precipitate forms; the result is simply one acidic solution, stronger than either alone.`,
    };
  }
  if (a.kind === "base" && b.kind === "base") {
    return {
      effect: "none", resultColor: PALE, tempDelta: 0,
      obsAr: "يختلط المحلولان ويبقى كل شيء صافياً وهادئاً.",
      obsEn: "The two solutions mix and everything stays clear and calm.",
      explainAr: "المادتان قاعديتان، فلا تعادل ولا تفاعل مرئي بينهما؛ يبقى المحلول قاعدياً. التفاعل يحتاج عادة طرفين مختلفين في الطبيعة.",
      explainEn: "Both substances are bases, so there is no neutralisation and no visible reaction; the solution stays basic. A reaction usually needs two partners of opposite natures.",
    };
  }
  return {
    effect: "none", resultColor: a.kind === "neutral" || a.form !== "liquid" ? b.color : a.color, tempDelta: 0,
    obsAr: "لا نلاحظ أي تغيّر واضح: لا فقاعات، ولا راسب، ولا تغيّر في اللون أو الحرارة.",
    obsEn: "No visible change at all: no bubbles, no precipitate, and no change in colour or temperature.",
    explainAr: `لم يتفاعل ${nameA.ar} مع ${nameB.ar}: لم يتكوّن غاز ولا مادة صلبة جديدة، فاختلطت المادتان فقط. معرفة ما لا يتفاعل جزء حقيقي من علم الكيمياء — جرّب شريكاً آخر لكلٍّ منهما.`,
    explainEn: `${nameA.en} does not react with ${nameB.en}: no gas and no new solid formed, so the two substances merely mixed. Knowing what does NOT react is a real part of chemistry — try a different partner for each.`,
  };
}

export interface ChemPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  a: string;
  b: string;
  hintAr: string;
  hintEn: string;
}

/** Guided famous experiments: tap one and the bench sets itself up. */
export const PRESETS: ChemPreset[] = [
  {
    id: "volcano", a: "vinegar", b: "nahco3",
    nameAr: "بركان الفوران", nameEn: "The fizz volcano",
    hintAr: "أشهر تفاعل في المطبخ: شاهد غاز ثاني أكسيد الكربون وهو يفور.",
    hintEn: "The most famous kitchen reaction: watch carbon dioxide fizz out.",
  },
  {
    id: "indicator-show", a: "indicator", b: "vinegar",
    nameAr: "سحر الكاشف الطبيعي", nameEn: "Indicator magic",
    hintAr: "صبغة كرنب تتحول إلى الوردي مع الحمض — ثم جرّبها مع قاعدة وقارن.",
    hintEn: "Cabbage dye turns pink with an acid — then try it with a base and compare.",
  },
  {
    id: "displacement", a: "iron", b: "cuso4",
    nameAr: "الحديد يسرق النحاس", nameEn: "Iron steals the copper",
    hintAr: "تفاعل إزاحة: الأزرق يبهت ويظهر النحاس بنياً على الحديد.",
    hintEn: "A displacement reaction: the blue fades and copper appears brown on the iron.",
  },
  {
    id: "blue-precipitate", a: "naoh", b: "cuso4",
    nameAr: "الراسب الأزرق", nameEn: "The blue precipitate",
    hintAr: "مادة صلبة جديدة تولد داخل السائل وتترسّب في القاع.",
    hintEn: "A brand-new solid is born inside the liquid and settles at the bottom.",
  },
  {
    id: "chalk-test", a: "hcl", b: "caco3",
    nameAr: "اختبار الطباشير", nameEn: "The chalk test",
    hintAr: "اختبار الجيولوجيين للكربونات: فوران يعني «أنا كربونات».",
    hintEn: "The geologists' carbonate test: fizzing means 'I am a carbonate'.",
  },
  {
    id: "hidden-heat", a: "hcl", b: "naoh",
    nameAr: "الحرارة الخفية", nameEn: "The hidden heat",
    hintAr: "تفاعل لا تراه العين أبداً… لكن ميزان الحرارة يفضحه.",
    hintEn: "A reaction the eye never sees… but the thermometer betrays it.",
  },
];
