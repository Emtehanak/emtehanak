// رحلة داخل الخلية الحية — a journey inside the living cell.
//
// The student shrinks down and steps INSIDE a living cell: a big
// drawn animal cell (and a plant cell, switchable) whose every
// organelle is tappable in place — tap the nucleus, a
// mitochondrion, the Golgi stack… and the organelle's card opens
// with its job in plain words, a memorable nickname, a true fact
// and "what if it were missing?". A guided tour walks the
// organelles in story order (membrane → cytoplasm → nucleus →
// energy → protein line → cleanup), a discovery counter tracks
// the organelles found across BOTH cells (11 in total), a label
// challenge hides the names and asks the student to tap the named
// organelle on the drawing itself, and a 6-question quiz closes
// the screen. All content is standard school-biology curriculum
// reference data written for the platform; nothing is fetched.
//
// Protein journey + points (queue #11 completion, 2026-12-06): a
// fourth tab follows ONE protein on its real route through the
// cell — the recipe in the nucleus → built by a ribosome → folded
// and shipped by the rough ER → packed by the Golgi → delivered
// by a vesicle to the membrane — with the protein drawn travelling
// station to station on the cell drawing itself. And the final
// quiz now pays REAL points (2 per correct answer) through
// recordChallengeResult (kind "celljourney"), exactly like the
// other labs' quizzes, in both editions.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bug, Check, ChevronLeft, ChevronRight, Dna, Eye, Leaf, Lightbulb,
  Moon, Package, Play, RotateCcw, Route, Sparkles, Sun, Target, Trophy, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Organelles — the curriculum cast of the living cell.
// `cells` says which cell(s) the organelle appears in.
// ------------------------------------------------------------------
type CellKind = "animal" | "plant";

interface Organelle {
  id: string;
  nameAr: string; nameEn: string;
  nickAr: string; nickEn: string;
  funcAr: string; funcEn: string;
  factAr: string; factEn: string;
  missingAr: string; missingEn: string;
  cells: CellKind[];
  color: string;
}

const ORGANELLES: Organelle[] = [
  {
    id: "wall", cells: ["plant"], color: "#5d8a3c",
    nameAr: "الجدار الخلوي", nameEn: "Cell Wall",
    nickAr: "سور المدينة الحامي", nickEn: "The city's protective wall",
    funcAr: "طبقة صلبة خارج الغشاء تصنعها الخلية النباتية من السليلوز: تحمي الخلية وتعطيها شكلها الثابت وتدعم النبات كله.",
    funcEn: "A tough layer outside the membrane, made by plant cells from cellulose: it protects the cell, gives it its fixed shape and supports the whole plant.",
    factAr: "الخشب اللي حواليك في كل مكان هو في الحقيقة جدران خلايا نباتية متراكمة فوق بعضها!",
    factEn: "The wood all around you is really plant cell walls stacked on top of each other!",
    missingAr: "من غير الجدار تفقد الخلية النباتية شكلها ودعمها، وينهار النبات ويذبل بسرعة.",
    missingEn: "Without the wall the plant cell loses its shape and support, and the plant collapses and wilts fast.",
  },
  {
    id: "membrane", cells: ["animal", "plant"], color: "#c96a2c",
    nameAr: "الغشاء الخلوي", nameEn: "Cell Membrane",
    nickAr: "بوّاب الخلية وحارسها", nickEn: "The cell's gatekeeper",
    funcAr: "غشاء رقيق يحيط بالخلية كلها، وهو «اختياري النفاذية»: يسمح بدخول الماء والغذاء والأكسجين، ويمنع دخول المواد الضارة، ويُخرج الفضلات.",
    funcEn: "A thin skin wrapping the whole cell. It is selectively permeable: it lets water, food and oxygen in, keeps harmful substances out, and pushes waste out.",
    factAr: "سمك الغشاء الخلوي حوالي ٧ نانومتر بس — أرقّ من ورقة الكراسة بآلاف المرات!",
    factEn: "The membrane is only about 7 nanometres thick — thousands of times thinner than a notebook page!",
    missingAr: "من غير الغشاء تتسرّب محتويات الخلية وتدخلها السموم، فتموت الخلية فورًا.",
    missingEn: "Without the membrane the cell's contents leak out and poisons rush in — the cell dies at once.",
  },
  {
    id: "cytoplasm", cells: ["animal", "plant"], color: "#b7a13a",
    nameAr: "السيتوبلازم", nameEn: "Cytoplasm",
    nickAr: "بحر الخلية الهلامي", nickEn: "The cell's jelly sea",
    funcAr: "سائل هلامي شفاف يملأ الخلية وتسبح فيه كل العضيات، وفيه تتم معظم التفاعلات الكيميائية التي تُبقي الخلية حيّة.",
    funcEn: "A clear jelly-like fluid filling the cell, with all the organelles floating in it — and where most of the chemical reactions that keep the cell alive take place.",
    factAr: "السيتوبلازم بيتحرك باستمرار في حركة دائرية اسمها «الانسياب السيتوبلازمي» وبيوزّع الغذاء جوه الخلية.",
    factEn: "The cytoplasm is always slowly swirling in a motion called cytoplasmic streaming, carrying food around the cell.",
    missingAr: "من غير السيتوبلازم تقف العضيات مكانها وتتوقف التفاعلات، فتتوقف حياة الخلية.",
    missingEn: "Without the cytoplasm the organelles would be stranded and the reactions would stop — cell life would halt.",
  },
  {
    id: "nucleus", cells: ["animal", "plant"], color: "#7a5fb5",
    nameAr: "النواة", nameEn: "Nucleus",
    nickAr: "عقل الخلية ومركز قيادتها", nickEn: "The cell's brain & command centre",
    funcAr: "أكبر عضية في الخلية ومركز التحكم فيها: بداخلها المادة الوراثية (DNA) على الكروموسومات، وهي التي تحمل الصفات الوراثية وتوجّه كل أنشطة الخلية وانقسامها.",
    funcEn: "The cell's largest organelle and its control centre: inside it sits the hereditary material (DNA) on the chromosomes, carrying the inherited traits and directing all the cell's activities and division.",
    factAr: "لو فكّينا الـDNA الموجود في نواة خلية واحدة ومدّيناه على استقامته، هيوصل طوله لحوالي مترين!",
    factEn: "If you uncoiled the DNA inside one nucleus and stretched it out, it would reach about two metres!",
    missingAr: "من غير النواة تفقد الخلية أوامرها وصفاتها الوراثية، فلا تستطيع النمو أو الانقسام أو إصلاح نفسها.",
    missingEn: "Without the nucleus the cell loses its orders and hereditary traits — it cannot grow, divide or repair itself.",
  },
  {
    id: "mitochondria", cells: ["animal", "plant"], color: "#d1603d",
    nameAr: "الميتوكوندريا", nameEn: "Mitochondria",
    nickAr: "محطة توليد الطاقة", nickEn: "The power station",
    funcAr: "فيها يتم التنفس الخلوي: تحرق الغذاء (الجلوكوز) بالأكسجين وتحوّله لطاقة (ATP) تستخدمها الخلية في كل أعمالها — عشان كده اسمها «بيت الطاقة».",
    funcEn: "Where cellular respiration happens: it burns food (glucose) with oxygen and turns it into energy (ATP) the cell spends on everything it does — that is why it is called the powerhouse.",
    factAr: "خلايا العضلات والكبد فيها آلاف من الميتوكوندريا لأنها أكثر خلايا محتاجة طاقة، بينما خلايا الجلد فيها عدد قليل.",
    factEn: "Muscle and liver cells hold thousands of mitochondria because they need the most energy, while skin cells hold only a few.",
    missingAr: "من غير الميتوكوندريا تنفد طاقة الخلية، فتتوقف عن الحركة والنمو ونقل المواد وتموت.",
    missingEn: "Without mitochondria the cell runs out of energy — movement, growth and transport all stop, and the cell dies.",
  },
  {
    id: "ribosome", cells: ["animal", "plant"], color: "#b5542d",
    nameAr: "الريبوسومات", nameEn: "Ribosomes",
    nickAr: "مصانع البروتين الصغيرة", nickEn: "The tiny protein factories",
    funcAr: "حبيبات صغيرة جدًا منتشرة في السيتوبلازم وعلى الشبكة الإندوبلازمية، وظيفتها صناعة البروتينات التي تبني الخلية وتعمل كإنزيمات تدير تفاعلاتها.",
    funcEn: "Tiny grains scattered through the cytoplasm and studded on the endoplasmic reticulum; their job is building the proteins that construct the cell and work as the enzymes running its reactions.",
    factAr: "الخلية الواحدة ممكن تحتوي على ملايين الريبوسومات، وكل ريبوسوم بيصنع بروتينًا كل ثواني قليلة!",
    factEn: "A single cell can hold millions of ribosomes, and each one finishes a protein every few seconds!",
    missingAr: "من غير الريبوسومات لا تستطيع الخلية صناعة أي بروتين، فتتوقف عن النمو وإصلاح نفسها.",
    missingEn: "Without ribosomes the cell cannot build any protein, so it stops growing and repairing itself.",
  },
  {
    id: "er", cells: ["animal", "plant"], color: "#c25e7e",
    nameAr: "الشبكة الإندوبلازمية", nameEn: "Endoplasmic Reticulum",
    nickAr: "شبكة الطرق الداخلية", nickEn: "The inner road network",
    funcAr: "شبكة من الأغشية والقنوات تنقل المواد داخل الخلية: النوع الخشن (عليه ريبوسومات) ينقل البروتينات المصنوعة، والنوع الأملس يصنع الدهون ويخلّص الخلية من السموم.",
    funcEn: "A network of membranes and channels moving materials inside the cell: the rough kind (studded with ribosomes) ships the freshly built proteins, while the smooth kind makes fats and detoxifies the cell.",
    factAr: "الشبكة الإندوبلازمية متصلة بغشاء النواة نفسه — كأنها طرق سريعة طالعة من مركز القيادة مباشرة!",
    factEn: "The endoplasmic reticulum is connected to the nucleus's own membrane — like highways leaving the command centre directly!",
    missingAr: "من غير الشبكة تتعطّل حركة البروتينات والدهون داخل الخلية وتتراكم المواد بلا نقل ولا تصنيع.",
    missingEn: "Without the reticulum, proteins and fats cannot move or be processed — materials pile up with no transport.",
  },
  {
    id: "golgi", cells: ["animal", "plant"], color: "#2f8f83",
    nameAr: "جهاز جولجي", nameEn: "Golgi Apparatus",
    nickAr: "مكتب البريد والتغليف", nickEn: "The post & packaging office",
    funcAr: "يستقبل البروتينات من الشبكة الإندوبلازمية، فيعدّلها ويغلّفها في حويصلات صغيرة ويرسلها لمكانها الصحيح داخل الخلية أو خارجها.",
    funcEn: "It receives proteins from the endoplasmic reticulum, finishes and packs them into small vesicles, and sends each one to its right address inside or outside the cell.",
    factAr: "سمّي على اسم العالم الإيطالي كاميلو جولجي اللي اكتشفه سنة ١٨٩٨، ونال عنه جائزة نوبل.",
    factEn: "It is named after the Italian scientist Camillo Golgi, who discovered it in 1898 and later won a Nobel Prize.",
    missingAr: "من غير جهاز جولجي تتراكم البروتينات بلا تغليف ولا توصيل، فلا تصل إفرازات الخلية لأماكنها.",
    missingEn: "Without the Golgi apparatus, proteins pile up unpacked and undelivered, and the cell's secretions never reach their destinations.",
  },
  {
    id: "lysosome", cells: ["animal"], color: "#c9a227",
    nameAr: "الليسوسومات", nameEn: "Lysosomes",
    nickAr: "عمال النظافة والهضم", nickEn: "The cleaning & digestion crew",
    funcAr: "حويصلات صغيرة مليئة بإنزيمات هاضمة: تهضم الغذاء والبكتيريا الغازية والأجزاء التالفة من الخلية نفسها وتعيد تدوير موادها.",
    funcEn: "Small sacs full of digestive enzymes: they digest food, invading bacteria and the cell's own worn-out parts, recycling their materials.",
    factAr: "أحيانًا تفتح الليسوسومات إنزيماتها على الخلية نفسها فتهضمها — عشان كده بيتسمّوا أحيانًا «أكياس الانتحار»!",
    factEn: "Sometimes lysosomes spill their enzymes over the cell itself and digest it — which is why they are nicknamed “suicide bags”!",
    missingAr: "من غير الليسوسومات تمتلئ الخلية بالفضلات والأجزاء التالفة والجراثيم، فتختنق وتضعف.",
    missingEn: "Without lysosomes the cell fills with waste, broken parts and germs, and slowly chokes and weakens.",
  },
  {
    id: "vacuole", cells: ["animal", "plant"], color: "#3f7fbf",
    nameAr: "الفجوة العصارية", nameEn: "Vacuole",
    nickAr: "مخزن الخلية وخزّانها", nickEn: "The cell's store & water tank",
    funcAr: "كيس ممتلئ بسائل يخزّن الماء والغذاء والفضلات. في الخلية النباتية فجوة واحدة كبيرة في المنتصف تضغط على الجدار فتحافظ على صلابة النبات، وفي الخلية الحيوانية فجوات صغيرة متعددة.",
    funcEn: "A fluid-filled sac storing water, food and waste. Plant cells hold one huge central vacuole that presses against the wall and keeps the plant firm; animal cells hold several small ones.",
    factAr: "لما تفرغ الفجوة الكبيرة من الماء يذبل النبات ويتدلّى، ولما تمتلئ تاني يرجع يقف منتصب — جرب تسقي نبتة ذابلة وشوف!",
    factEn: "When the big vacuole empties of water the plant wilts and droops — and when it refills, the plant stands upright again. Water a wilted plant and watch!",
    missingAr: "من غير الفجوة تفقد الخلية مخزن مائها وغذائها، ويذبل النبات حتى لو كانت جذوره سليمة.",
    missingEn: "Without the vacuole the cell loses its water and food store, and the plant wilts even with healthy roots.",
  },
  {
    id: "chloroplast", cells: ["plant"], color: "#3d9950",
    nameAr: "البلاستيدات الخضراء", nameEn: "Chloroplasts",
    nickAr: "مطبخ النبات الشمسي", nickEn: "The plant's solar kitchen",
    funcAr: "فيها تتم عملية البناء الضوئي: تحتوي صبغة الكلوروفيل الخضراء التي تلتقط ضوء الشمس وتحوّل الماء وثاني أكسيد الكربون لسكر (غذاء النبات) وأكسجين ينطلق في الهواء.",
    funcEn: "Where photosynthesis happens: they hold the green pigment chlorophyll, which catches sunlight and turns water and carbon dioxide into sugar (the plant's food) and oxygen released into the air.",
    factAr: "كل الأكسجين اللي بتتنفسه تقريبًا أصله من البلاستيدات الخضراء في النباتات والطحالب عبر ملايين السنين!",
    factEn: "Almost all the oxygen you breathe originally came from chloroplasts in plants and algae over millions of years!",
    missingAr: "من غير البلاستيدات لا يستطيع النبات صناعة غذائه بنفسه، فلا حياة خضراء على الأرض ولا أكسجين متجدد.",
    missingEn: "Without chloroplasts the plant cannot cook its own food — no green life on Earth, and no renewed oxygen.",
  },
];

const orgOf = (id: string): Organelle => ORGANELLES.find((o) => o.id === id) ?? ORGANELLES[0]!;

// Guided-tour order: a story walk through the cell.
const TOUR_ORDER = ["membrane", "cytoplasm", "nucleus", "mitochondria", "ribosome", "er", "golgi", "lysosome", "vacuole", "wall", "chloroplast"];

// ------------------------------------------------------------------
// The protein journey (رحلة البروتين) — follow ONE protein from
// the recipe that describes it to the moment it leaves the cell.
// Each step parks the protein on its station in the drawing (the
// coordinates match the CellScene layout for each cell kind) and
// tells that station's part of the story.
// ------------------------------------------------------------------
interface ProteinStep {
  organelle: string;
  titleAr: string; titleEn: string;
  textAr: string; textEn: string;
}
const PROTEIN_STEPS: ProteinStep[] = [
  {
    organelle: "nucleus",
    titleAr: "المحطة ١: الوصفة في النواة",
    titleEn: "Station 1: The recipe in the nucleus",
    textAr: "كل بروتين يبدأ كـ«وصفة» مكتوبة على الـDNA جوه النواة. النواة ما تقدرش تبني البروتين بنفسها، فبتنسخ الوصفة على رسول صغير (mRNA) يخرج من مسام الغشاء النووي ويشيل التعليمات لمصانع الخلية.",
    textEn: "Every protein starts as a “recipe” written on the DNA inside the nucleus. The nucleus cannot build the protein itself, so it copies the recipe onto a tiny messenger (mRNA) that slips out through the nuclear pores, carrying the instructions to the cell's factories.",
  },
  {
    organelle: "ribosome",
    titleAr: "المحطة ٢: الريبوسوم يبني",
    titleEn: "Station 2: The ribosome builds",
    textAr: "الريبوسوم بيقرأ الوصفة حرف حرف، ويربط الأحماض الأمينية اللي بتوصله من السيتوبلازم واحد ورا التاني زي خرز في عقد، لحد ما تتكوّن سلسلة البروتين كاملة. خلّيك فاكر: سلسلة لسه سايبة، محتاجة تتظبط!",
    textEn: "The ribosome reads the recipe letter by letter and links the amino acids delivered from the cytoplasm one after another, like beads on a string, until the whole protein chain is built. Remember: the chain is still loose — it needs finishing!",
  },
  {
    organelle: "er",
    titleAr: "المحطة ٣: الشبكة الإندوبلازمية تطوي وتنقل",
    titleEn: "Station 3: The ER folds and ships",
    textAr: "السلسلة بتدخل الشبكة الإندوبلازمية الخشنة (اللي عليها الريبوسومات)، وهناك بتتطوى وتتظبط على شكلها الثلاثي الصحيح — لأن شكل البروتين هو سر وظيفته — وبعدين تتركب في حويصلة نقل صغيرة وتسافر بيها.",
    textEn: "The chain enters the rough endoplasmic reticulum (the one studded with ribosomes), where it is folded and finished into its correct 3D shape — a protein's shape is the secret of its job — then it boards a tiny transport vesicle and travels on.",
  },
  {
    organelle: "golgi",
    titleAr: "المحطة ٤: جهاز جولجي يغلّف ويعنوِن",
    titleEn: "Station 4: The Golgi packs and addresses",
    textAr: "الحويصلة توصل لجهاز جولجي — مكتب بريد الخلية. هناك البروتين بياخد لمسات أخيرة، ويتغلّف في حويصلة جديدة مكتوب عليها «العنوان»: بروتين هيخرج بره الخلية؟ ولا هيشتغل جواها؟ العنوان هو اللي بيقرر.",
    textEn: "The vesicle reaches the Golgi apparatus — the cell's post office. There the protein gets its final touches and is packed into a fresh vesicle labelled with its “address”: will it leave the cell, or work inside it? The address decides.",
  },
  {
    organelle: "membrane",
    titleAr: "المحطة ٥: التسليم عند الغشاء",
    titleEn: "Station 5: Delivery at the membrane",
    textAr: "الحويصلة بتوصل للغشاء الخلوي وتندمج فيه، فينطلق البروتين لبره الخلية عشان يبدأ شغله الحقيقي: ممكن يكون إنزيم يهضم الأكل، أو هرمون يشيل رسالة لجسمك كله، أو جزء من جيش المناعة. رحلة كاملة من وصفة مكتوبة لبطل شغال!",
    textEn: "The vesicle reaches the cell membrane and merges with it, releasing the protein outside the cell to start its real work: it might be an enzyme digesting food, a hormone carrying a message to your whole body, or a soldier of the immune system. A full journey — from a written recipe to a working hero!",
  },
];
// Where each journey station sits on the drawing, per cell kind
// (matches the CellScene organelle placements).
const PJ_POINTS: Record<CellKind, Record<string, { x: number; y: number }>> = {
  animal: {
    nucleus: { x: 138, y: 138 },
    ribosome: { x: 120, y: 66 },
    er: { x: 196, y: 108 },
    golgi: { x: 238, y: 146 },
    membrane: { x: 322, y: 196 },
  },
  plant: {
    nucleus: { x: 96, y: 92 },
    ribosome: { x: 238, y: 240 },
    er: { x: 96, y: 140 },
    golgi: { x: 168, y: 244 },
    membrane: { x: 316, y: 150 },
  },
};

// ------------------------------------------------------------------
// Quiz — curriculum questions tied to the organelles above.
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  { qAr: "أي عضية تُلقَّب بـ«بيت الطاقة» لأنها تنتج طاقة الخلية؟", qEn: "Which organelle is called the “powerhouse” because it makes the cell's energy?", optionsAr: ["النواة", "الميتوكوندريا", "جهاز جولجي", "الريبوسوم"], optionsEn: ["Nucleus", "Mitochondria", "Golgi apparatus", "Ribosome"], answer: 1, whyAr: "الميتوكوندريا هي مكان التنفس الخلوي الذي يحوّل الغذاء لطاقة ATP.", whyEn: "Mitochondria are where cellular respiration turns food into ATP energy." },
  { qAr: "أين توجد المادة الوراثية (DNA) التي تحمل الصفات الوراثية؟", qEn: "Where is the hereditary material (DNA) kept?", optionsAr: ["في الفجوة", "في السيتوبلازم", "في النواة", "في الجدار"], optionsEn: ["In the vacuole", "In the cytoplasm", "In the nucleus", "In the wall"], answer: 2, whyAr: "النواة تحتوي الكروموسومات وعليها الـDNA حامل الصفات الوراثية.", whyEn: "The nucleus holds the chromosomes, and on them the trait-carrying DNA." },
  { qAr: "تتم عملية البناء الضوئي داخل…", qEn: "Photosynthesis takes place inside the…", optionsAr: ["الليسوسومات", "البلاستيدات الخضراء", "النواة", "الفجوة"], optionsEn: ["Lysosomes", "Chloroplasts", "Nucleus", "Vacuole"], answer: 1, whyAr: "البلاستيدات الخضراء تحتوي الكلوروفيل الذي يلتقط ضوء الشمس لصناعة الغذاء.", whyEn: "Chloroplasts hold the chlorophyll that catches sunlight to cook food." },
  { qAr: "ما وظيفة الريبوسومات؟", qEn: "What do ribosomes do?", optionsAr: ["تخزين الماء", "إنتاج الطاقة", "صناعة البروتينات", "هضم البكتيريا"], optionsEn: ["Store water", "Make energy", "Build proteins", "Digest bacteria"], answer: 2, whyAr: "الريبوسومات هي مصانع البروتين في الخلية.", whyEn: "Ribosomes are the cell's protein factories." },
  { qAr: "أي جزء يتحكم في دخول المواد للخلية وخروجها منها؟", qEn: "Which part controls what enters and leaves the cell?", optionsAr: ["الغشاء الخلوي", "النواة", "السيتوبلازم", "جهاز جولجي"], optionsEn: ["The cell membrane", "The nucleus", "The cytoplasm", "The Golgi apparatus"], answer: 0, whyAr: "الغشاء الخلوي اختياري النفاذية: يختار ما يدخل وما يخرج.", whyEn: "The membrane is selectively permeable: it chooses what comes in and what goes out." },
  { qAr: "ما الفرق الأوضح بين الخلية النباتية والحيوانية؟", qEn: "What is the clearest difference between plant and animal cells?", optionsAr: ["النباتية بلا نواة", "النباتية لها جدار خلوي وبلاستيدات خضراء", "الحيوانية لها جدار خلوي", "النباتية بلا غشاء"], optionsEn: ["Plant cells have no nucleus", "Plant cells have a cell wall and chloroplasts", "Animal cells have a cell wall", "Plant cells have no membrane"], answer: 1, whyAr: "الجدار الخلوي والبلاستيدات الخضراء موجودان في الخلية النباتية فقط.", whyEn: "The cell wall and chloroplasts exist only in plant cells." },
];

// ------------------------------------------------------------------
// Device-local progress (visited organelles + best scores).
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-celljourney-v1";
interface Progress { visited: string[]; bestChallenge: number; bestQuiz: number; journeyDone: boolean }
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { visited: [], bestChallenge: 0, bestQuiz: 0, journeyDone: false };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      visited: Array.isArray(p.visited) ? p.visited.filter((x): x is string => typeof x === "string") : [],
      bestChallenge: typeof p.bestChallenge === "number" ? p.bestChallenge : 0,
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      journeyDone: p.journeyDone === true,
    };
  } catch { return { visited: [], bestChallenge: 0, bestQuiz: 0, journeyDone: false }; }
}
function saveProgress(p: Progress) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// The drawn cell. Every organelle is a tappable <g> with a generous
// invisible hit shape; the selected organelle gets a gold halo.
// Positions were laid out by hand on a 360×300 canvas.
// ------------------------------------------------------------------
function Halo({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" opacity={0.95} pointerEvents="none" />;
}

interface SceneProps {
  kind: CellKind;
  selected: string | null;
  onTap: (id: string) => void;
  showLabels: boolean;
  lang: Lang;
  theme: "light" | "dark";
  // Protein journey overlay: the stations up to the current step,
  // joined by a dashed route, with the travelling protein drawn at
  // the current station. Null outside the journey tab.
  protein?: { step: number } | null;
}

function CellScene({ kind, selected, onTap, showLabels, lang, theme, protein }: SceneProps) {
  const plant = kind === "plant";
  const labelFill = theme === "dark" ? "#d7e6dc" : "#33503f";
  const hit = { fill: "transparent", stroke: "none" } as const;
  const label = (id: string, x: number, y: number) => {
    if (!showLabels) return null;
    const o = orgOf(id);
    return (
      <text x={x} y={y} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={labelFill} pointerEvents="none">
        {L(lang, o.nameAr, o.nameEn)}
      </text>
    );
  };
  const gProps = (id: string) => ({
    onClick: () => onTap(id),
    role: "button" as const,
    tabIndex: 0,
    "aria-label": L(lang, orgOf(id).nameAr, orgOf(id).nameEn),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(id); } },
    style: { cursor: "pointer" },
  });

  // Organelle drawings, shared shapes placed per cell kind.
  const nucleus = (cx: number, cy: number, r: number) => (
    <g {...gProps("nucleus")}>
      {selected === "nucleus" && <Halo x={cx} y={cy} rx={r + 8} ry={r + 8} />}
      <circle cx={cx} cy={cy} r={r} fill="#8b6fc7" fillOpacity={0.85} stroke="#5f4396" strokeWidth={2.5} />
      <circle cx={cx - r * 0.15} cy={cy - r * 0.1} r={r * 0.38} fill="#5f4396" fillOpacity={0.8} />
      <path d={`M ${cx - r * 0.6} ${cy + r * 0.45} q ${r * 0.3} -${r * 0.3} ${r * 0.6} 0 q ${r * 0.3} ${r * 0.25} ${r * 0.55} -${r * 0.05}`} fill="none" stroke="#4a2f7d" strokeWidth={2} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={r + 7} {...hit} />
      {label("nucleus", cx, cy + r + 16)}
    </g>
  );
  const mito = (id: string, cx: number, cy: number, rot: number) => (
    <g {...gProps("mitochondria")} transform={`rotate(${rot} ${cx} ${cy})`}>
      {selected === "mitochondria" && <Halo x={cx} y={cy} rx={36} ry={22} />}
      <ellipse cx={cx} cy={cy} rx={27} ry={14} fill="#e08a5f" stroke="#b3542e" strokeWidth={2.2} />
      <path d={`M ${cx - 18} ${cy} q 5 -8 10 0 q 5 8 10 0 q 5 -8 9 0`} fill="none" stroke="#b3542e" strokeWidth={2.2} strokeLinecap="round" />
      <ellipse cx={cx} cy={cy} rx={34} ry={21} {...hit} />
      {id === "m1" && label("mitochondria", cx, cy + 30)}
    </g>
  );
  const golgi = (cx: number, cy: number) => (
    <g {...gProps("golgi")}>
      {selected === "golgi" && <Halo x={cx} y={cy} rx={36} ry={26} />}
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M ${cx - 26 + i * 2} ${cy - 14 + i * 9} q 26 ${10 - i * 2} 52 ${-2 - i * 1.5}`} fill="none" stroke="#2f8f83" strokeWidth={5.5} strokeLinecap="round" opacity={0.9} />
      ))}
      <circle cx={cx + 30} cy={cy + 16} r={4.5} fill="#2f8f83" opacity={0.8} />
      <circle cx={cx - 30} cy={cy - 18} r={3.5} fill="#2f8f83" opacity={0.8} />
      <circle cx={cx} cy={cy} r={30} {...hit} />
      {label("golgi", cx, cy + 34)}
    </g>
  );
  const riboCluster = (cx: number, cy: number) => {
    const dots: Array<[number, number]> = [[-12, -6], [-4, -11], [4, -7], [11, -11], [-8, 3], [0, 0], [8, 3], [-3, 9], [6, 11], [13, 5]];
    return (
      <g {...gProps("ribosome")}>
        {selected === "ribosome" && <Halo x={cx} y={cy} rx={26} ry={22} />}
        {dots.map(([dx, dy], i) => <circle key={i} cx={cx + dx} cy={cy + dy} r={3.1} fill="#b5542d" />)}
        <circle cx={cx} cy={cy} r={22} {...hit} />
        {label("ribosome", cx, cy + 28)}
      </g>
    );
  };
  const erShape = (cx: number, cy: number) => (
    <g {...gProps("er")}>
      {selected === "er" && <Halo x={cx} y={cy} rx={40} ry={24} />}
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M ${cx - 30} ${cy - 10 + i * 10} q 15 ${-7 + i * 2} 30 0 q 15 ${7 - i * 2} 30 0`} fill="none" stroke="#c25e7e" strokeWidth={3.4} strokeLinecap="round" opacity={0.9} />
      ))}
      {[-22, -8, 8, 22].map((dx, i) => <circle key={i} cx={cx + dx} cy={cy - 13} r={2.4} fill="#b5542d" />)}
      <rect x={cx - 36} y={cy - 20} width={72} height={42} {...hit} />
      {label("er", cx, cy + 34)}
    </g>
  );
  const lyso = (cx: number, cy: number, withLabel: boolean) => (
    <g {...gProps("lysosome")}>
      {selected === "lysosome" && <Halo x={cx} y={cy} rx={19} ry={19} />}
      <circle cx={cx} cy={cy} r={12} fill="#e3bc55" stroke="#a8832a" strokeWidth={2} />
      <circle cx={cx - 4} cy={cy - 3} r={2.2} fill="#a8832a" />
      <circle cx={cx + 4} cy={cy + 2} r={2.6} fill="#a8832a" />
      <circle cx={cx} cy={cy + 6} r={1.8} fill="#a8832a" />
      <circle cx={cx} cy={cy} r={18} {...hit} />
      {withLabel && label("lysosome", cx, cy + 26)}
    </g>
  );
  const chloro = (cx: number, cy: number, rot: number, withLabel: boolean) => (
    <g {...gProps("chloroplast")} transform={`rotate(${rot} ${cx} ${cy})`}>
      {selected === "chloroplast" && <Halo x={cx} y={cy} rx={32} ry={20} />}
      <ellipse cx={cx} cy={cy} rx={24} ry={12.5} fill="#57ab68" stroke="#2f7038" strokeWidth={2.2} />
      {[-11, 0, 11].map((dx, i) => (
        <rect key={i} x={cx + dx - 3.4} y={cy - 6} width={6.8} height={12} rx={3} fill="#2f7038" opacity={0.75} />
      ))}
      <ellipse cx={cx} cy={cy} rx={31} ry={19} {...hit} />
      {withLabel && label("chloroplast", cx, cy + 27)}
    </g>
  );
  const smallVacuole = (cx: number, cy: number, r: number) => (
    <g {...gProps("vacuole")}>
      {selected === "vacuole" && <Halo x={cx} y={cy} rx={r + 7} ry={r + 7} />}
      <circle cx={cx} cy={cy} r={r} fill="#7fb2d9" fillOpacity={0.55} stroke="#3f7fbf" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={r + 5} {...hit} />
    </g>
  );

  return (
    <svg viewBox="0 0 360 300" className="block w-full" role="group"
      aria-label={L(lang, plant ? "رسم خلية نباتية تفاعلي" : "رسم خلية حيوانية تفاعلي", plant ? "Interactive drawing of a plant cell" : "Interactive drawing of an animal cell")}>
      {/* Plant wall (outermost) */}
      {plant && (
        <g {...gProps("wall")}>
          {selected === "wall" && <rect x={14} y={14} width={332} height={272} rx={36} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" pointerEvents="none" />}
          <rect x={22} y={22} width={316} height={256} rx={32} fill="none" stroke="#5d8a3c" strokeWidth={11} />
          <rect x={22} y={22} width={316} height={256} rx={32} fill="none" stroke="transparent" strokeWidth={20} style={{ cursor: "pointer" }} />
          {label("wall", 180, 298)}
        </g>
      )}
      {/* Cytoplasm fill = the cell body itself (tap = cytoplasm) */}
      {plant ? (
        <rect x={34} y={34} width={292} height={232} rx={26} fill="#dcebc9"
          onClick={() => onTap("cytoplasm")} style={{ cursor: "pointer" }} role="button" aria-label={L(lang, "السيتوبلازم", "Cytoplasm")} />
      ) : (
        <path d="M 180 26 C 262 22 330 74 334 146 C 338 218 268 272 182 274 C 98 276 30 224 27 150 C 24 78 96 30 180 26 Z"
          fill="#f6e3c8" onClick={() => onTap("cytoplasm")} style={{ cursor: "pointer" }} role="button" aria-label={L(lang, "السيتوبلازم", "Cytoplasm")} />
      )}
      {selected === "cytoplasm" && (
        <ellipse cx={66} cy={252} rx={17} ry={12} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="5 4" pointerEvents="none" />
      )}
      {/* Membrane: the outline hugging the cytoplasm */}
      <g {...gProps("membrane")}>
        {plant ? (
          <>
            {selected === "membrane" && <rect x={36} y={36} width={288} height={228} rx={24} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" pointerEvents="none" />}
            <rect x={40} y={40} width={280} height={220} rx={22} fill="none" stroke="#c96a2c" strokeWidth={3.4} />
            <rect x={40} y={40} width={280} height={220} rx={22} fill="none" stroke="transparent" strokeWidth={15} style={{ cursor: "pointer" }} />
          </>
        ) : (
          <>
            {selected === "membrane" && <path d="M 180 26 C 262 22 330 74 334 146 C 338 218 268 272 182 274 C 98 276 30 224 27 150 C 24 78 96 30 180 26 Z" fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" pointerEvents="none" />}
            <path d="M 180 26 C 262 22 330 74 334 146 C 338 218 268 272 182 274 C 98 276 30 224 27 150 C 24 78 96 30 180 26 Z" fill="none" stroke="#c96a2c" strokeWidth={3.4} />
            <path d="M 180 26 C 262 22 330 74 334 146 C 338 218 268 272 182 274 C 98 276 30 224 27 150 C 24 78 96 30 180 26 Z" fill="none" stroke="transparent" strokeWidth={15} style={{ cursor: "pointer" }} />
          </>
        )}
        {label("membrane", plant ? 180 : 180, plant ? 20 : 16)}
      </g>

      {plant ? (
        <>
          {/* Big central vacuole */}
          <g {...gProps("vacuole")}>
            {selected === "vacuole" && <Halo x={212} y={150} rx={72} ry={60} />}
            <rect x={148} y={96} width={128} height={108} rx={34} fill="#7fb2d9" fillOpacity={0.5} stroke="#3f7fbf" strokeWidth={2.4} />
            <rect x={148} y={96} width={128} height={108} rx={34} fill="transparent" />
            {label("vacuole", 212, 222)}
          </g>
          {nucleus(96, 92, 30)}
          {erShape(96, 140)}
          {chloro(84, 218, -18, true)}
          {chloro(292, 84, 24, false)}
          {chloro(300, 226, -30, false)}
          {mito("m1", 176, 62, -14)}
          {mito("m2", 306, 152, 62)}
          {golgi(168, 244)}
          {riboCluster(238, 240)}
        </>
      ) : (
        <>
          {nucleus(138, 138, 40)}
          {erShape(196, 108)}
          {mito("m1", 252, 76, -20)}
          {mito("m2", 268, 208, 34)}
          {mito("m3", 92, 226, 12)}
          {golgi(238, 146)}
          {riboCluster(120, 66)}
          {lyso(72, 128, true)}
          {lyso(300, 116, false)}
          {smallVacuole(196, 232, 13)}
          {smallVacuole(152, 246, 9)}
          {selected === "vacuole" && label("vacuole", 178, 268)}
          {showLabels && selected !== "vacuole" && label("vacuole", 178, 268)}
        </>
      )}
      {/* Cytoplasm label sits on an empty corner of the jelly */}
      {label("cytoplasm", plant ? 60 : 58, plant ? 62 : 96)}
      {/* Protein journey overlay: dashed route through the stations
          visited so far + the travelling protein itself (a pulsing
          gold traveller that glides between stations). */}
      {protein && (() => {
        const pts = PROTEIN_STEPS.map((s) => PJ_POINTS[kind][s.organelle]).filter((p): p is { x: number; y: number } => Boolean(p));
        const upto = pts.slice(0, protein.step + 1);
        const cur = upto[upto.length - 1];
        if (!cur) return null;
        return (
          <g pointerEvents="none" aria-hidden="true">
            {upto.length > 1 && (
              <polyline points={upto.map((p) => `${p.x},${p.y}`).join(" ")} fill="none"
                stroke="var(--gold)" strokeWidth={2.4} strokeDasharray="5 5" opacity={0.75} strokeLinecap="round" />
            )}
            {upto.slice(0, -1).map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={4.5} fill="var(--gold)" opacity={0.55} />
            ))}
            <g className="anim-protein-pulse" style={{ transformOrigin: `${cur.x}px ${cur.y}px` }}>
              <circle cx={cur.x} cy={cur.y} r={11} fill="var(--gold)" opacity={0.28} />
              <circle cx={cur.x} cy={cur.y} r={7} fill="var(--gold)" stroke="#fff" strokeWidth={2}
                style={{ transition: "cx 700ms ease, cy 700ms ease" }} />
              <circle cx={cur.x - 2} cy={cur.y - 2} r={2} fill="#fff" opacity={0.9} />
            </g>
          </g>
        );
      })()}
    </svg>
  );
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function CellJourneyScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<CellKind>("animal");
  const [tab, setTab] = useState<"explore" | "journey" | "challenge" | "quiz">("explore");
  const [selected, setSelected] = useState<string | null>(null);
  const [tour, setTour] = useState(false);
  const [progress, setProgress] = useState<Progress>(loadProgress);

  const cellOrganelles = useMemo(() => ORGANELLES.filter((o) => o.cells.includes(kind)), [kind]);
  const tourList = useMemo(() => TOUR_ORDER.filter((id) => cellOrganelles.some((o) => o.id === id)), [cellOrganelles]);
  const sel = selected ? orgOf(selected) : null;

  const markVisited = (id: string) => {
    setProgress((p) => {
      if (p.visited.includes(id)) return p;
      const next = { ...p, visited: [...p.visited, id] };
      saveProgress(next);
      return next;
    });
  };

  const pickOrganelle = (id: string) => {
    if (tab === "challenge") { answerChallenge(id); return; }
    if (tab === "journey") return; // the journey controls drive the scene
    setSelected(id);
    markVisited(id);
  };

  // ---- protein journey state ----
  const [pjStep, setPjStep] = useState(0);
  const [pjFinished, setPjFinished] = useState(false);
  const pjCurrent = PROTEIN_STEPS[pjStep] ?? PROTEIN_STEPS[0]!;

  const goJourneyStep = (n: number) => {
    const clamped = Math.min(PROTEIN_STEPS.length - 1, Math.max(0, n));
    setPjStep(clamped);
    setPjFinished(false);
    const org = PROTEIN_STEPS[clamped]?.organelle;
    if (org) { setSelected(org); markVisited(org); }
  };

  const finishJourney = () => {
    setPjFinished(true);
    setProgress((p) => {
      if (p.journeyDone) return p;
      const next = { ...p, journeyDone: true };
      saveProgress(next);
      return next;
    });
  };

  // ---- challenge state ----
  const [chOrder, setChOrder] = useState<string[]>([]);
  const [chRound, setChRound] = useState(0);
  const [chScore, setChScore] = useState(0);
  const [chWrong, setChWrong] = useState(false);
  const [chFeedback, setChFeedback] = useState<string | null>(null);
  const [chDone, setChDone] = useState(false);
  const chTarget = chOrder[chRound] ?? null;

  const startChallenge = () => {
    const ids = cellOrganelles.map((o) => o.id);
    // Deterministic shuffle seeded by the current minute so a fresh
    // order appears each visit without Math.random in render.
    const seed = Math.floor(Date.now() / 1000);
    const shuffled = ids.map((id, i) => ({ id, k: ((seed >> (i % 8)) + i * 37) % 101 })).sort((a, b) => a.k - b.k).map((x) => x.id);
    setChOrder(shuffled.slice(0, 8));
    setChRound(0); setChScore(0); setChWrong(false); setChFeedback(null); setChDone(false);
    setSelected(null);
  };

  const answerChallenge = (id: string) => {
    if (chDone || !chTarget) return;
    if (id === chTarget) {
      const gained = chWrong ? 5 : 10;
      const nextScore = chScore + gained;
      setChScore(nextScore);
      setSelected(id);
      markVisited(id);
      setChFeedback(L(lang, `أحسنت! دي فعلًا ${orgOf(id).nameAr} (+${gained})`, `Well done! That really is the ${orgOf(id).nameEn} (+${gained})`));
      const last = chRound + 1 >= chOrder.length;
      window.setTimeout(() => {
        setChFeedback(null); setChWrong(false); setSelected(null);
        if (last) {
          setChDone(true);
          setProgress((p) => {
            const next = { ...p, bestChallenge: Math.max(p.bestChallenge, nextScore) };
            saveProgress(next);
            return next;
          });
        } else setChRound((r) => r + 1);
      }, 1100);
    } else {
      setChWrong(true);
      setChFeedback(L(lang, `دي ${orgOf(id).nameAr} — دور على ${orgOf(chTarget).nameAr} تاني!`, `That's the ${orgOf(id).nameEn} — look for the ${orgOf(chTarget).nameEn}!`));
    }
  };

  // ---- quiz state (pays real points, kind "celljourney") ----
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const [awarded, setAwarded] = useState<number | null>(null);
  const quizStartRef = useRef<number | null>(null);
  const quizRecordedRef = useRef(false);
  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((n, q, i) => n + (quizPicks[i] === q.answer ? 1 : 0), 0);

  const recordQuizM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "celljourney", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => setAwarded(0),
  });

  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    if (quizStartRef.current === null) quizStartRef.current = Date.now();
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((p) => {
        const np = { ...p, bestQuiz: Math.max(p.bestQuiz, score) };
        saveProgress(np);
        return np;
      });
      // Pay the round's points once, when the last answer lands.
      if (!quizRecordedRef.current) {
        quizRecordedRef.current = true;
        if (token && score > 0) {
          const dur = quizStartRef.current ? Math.max(1, Math.round((Date.now() - quizStartRef.current) / 1000)) : 0;
          recordQuizM.mutate({ correct: score, durationSec: dur });
        } else {
          setAwarded(0);
        }
      }
    }
  };

  const resetQuiz = () => {
    setQuizPicks({});
    setAwarded(null);
    quizStartRef.current = null;
    quizRecordedRef.current = false;
  };

  const tourStep = (dir: 1 | -1) => {
    const cur = selected ? tourList.indexOf(selected) : -1;
    const nextIdx = Math.min(tourList.length - 1, Math.max(0, cur + dir));
    const id = tourList[nextIdx];
    if (id) { setSelected(id); markVisited(id); }
  };

  const switchKind = (k: CellKind) => {
    setKind(k);
    setSelected(null);
    setTour(false);
    setPjStep(0);
    setPjFinished(false);
    if (tab === "journey") {
      const org = PROTEIN_STEPS[0]?.organelle;
      if (org) setSelected(org);
    }
    if (tab === "challenge") { setChDone(false); setChOrder([]); setChRound(0); setChScore(0); setChFeedback(null); }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Dna className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة داخل الخلية الحية", "Journey Inside the Living Cell")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "تخيّل إنك صغرت لحد ما بقيت أصغر من الخلية نفسها ودخلت تعيش جواها! الخلية هي وحدة بناء كل كائن حي — وجواها «عضيات» صغيرة، كل واحدة ليها شغلانة زي أعضاء جسمك بالظبط. اضغط على أي عضية في الرسم عشان تتعرف عليها، وجرّب الجولة الموجّهة وتحدي التسمية، وسافر مع «رحلة البروتين» من الوصفة في النواة لحد باب الخلية — والاختبار السريع بيديك نقط حقيقية على حسابك.",
            "Imagine shrinking smaller than a cell and stepping inside to live there! The cell is the building unit of every living thing — and inside it sit tiny “organelles”, each with its own job, just like your body's organs. Tap any organelle in the drawing to meet it, try the guided tour and the label challenge, travel the “Protein Journey” from the recipe in the nucleus to the cell's door — and the quick quiz pays real points into your account.")}
        </p>
        <div className="mt-3 flex items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Sparkles className="h-4 w-4" />
            {L(lang, `اكتشفت ${progress.visited.length} من ${ORGANELLES.length} عضيات`, `Discovered ${progress.visited.length} of ${ORGANELLES.length} organelles`)}
          </span>
          {progress.bestChallenge > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل تحدي: ${progress.bestChallenge}`, `Best challenge: ${progress.bestChallenge}`)}
            </span>
          )}
          {progress.journeyDone && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Route className="h-4 w-4" />
              {L(lang, "رحلة البروتين: اكتملت", "Protein journey: complete")}
            </span>
          )}
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
          aria-valuenow={progress.visited.length} aria-valuemin={0} aria-valuemax={ORGANELLES.length}
          aria-label={L(lang, "تقدم اكتشاف العضيات", "Organelle discovery progress")}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(progress.visited.length / ORGANELLES.length) * 100}%`, background: "var(--accent)" }} />
        </div>
      </div>

      {/* Cell kind switch */}
      <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "نوع الخلية", "Cell type")}>
        <button type="button" onClick={() => switchKind("animal")} aria-pressed={kind === "animal"}
          className="flex min-h-11 items-center justify-center gap-2 rounded-2xl font-display font-bold"
          style={kind === "animal" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
          <Bug className="h-5 w-5" /> {L(lang, "خلية حيوانية", "Animal Cell")}
        </button>
        <button type="button" onClick={() => switchKind("plant")} aria-pressed={kind === "plant"}
          className="flex min-h-11 items-center justify-center gap-2 rounded-2xl font-display font-bold"
          style={kind === "plant" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
          <Leaf className="h-5 w-5" /> {L(lang, "خلية نباتية", "Plant Cell")}
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-2" role="tablist" aria-label={L(lang, "أقسام الرحلة", "Journey sections")}>
        {([
          { id: "explore" as const, ar: "استكشف", en: "Explore", icon: Eye },
          { id: "journey" as const, ar: "رحلة البروتين", en: "Protein Journey", icon: Route },
          { id: "challenge" as const, ar: "تحدي التسمية", en: "Label Challenge", icon: Target },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => {
              setTab(tb.id);
              if (tb.id === "challenge") { setSelected(null); if (chOrder.length === 0 && !chDone) startChallenge(); }
              else if (tb.id === "journey") { const org = PROTEIN_STEPS[pjStep]?.organelle; if (org) { setSelected(org); markVisited(org); } }
              else setSelected(null);
            }}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[11px] font-bold leading-tight"
            style={tab === tb.id ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab !== "quiz" && (
        <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "رسم الخلية", "The cell drawing")}>
          {tab === "challenge" && !chDone && chTarget && (
            <p className="mb-2 rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
              {L(lang, `اضغط على: ${orgOf(chTarget).nameAr}`, `Tap: ${orgOf(chTarget).nameEn}`)}
              <span className="mt-0.5 block text-sm font-normal text-dim">
                {L(lang, `الجولة ${chRound + 1} من ${chOrder.length} · نتيجتك: ${chScore}`, `Round ${chRound + 1} of ${chOrder.length} · Score: ${chScore}`)}
              </span>
            </p>
          )}
          {tab === "challenge" && chDone && (
            <div className="mb-2 rounded-2xl bg-goldsoft px-4 py-3 text-center" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {L(lang, `خلّصت التحدي! نتيجتك ${chScore} من ${chOrder.length * 10} 🎉`, `Challenge complete! Your score: ${chScore} of ${chOrder.length * 10} 🎉`)}
              </p>
              <button type="button" onClick={startChallenge}
                className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4 w-4" /> {L(lang, "العب تاني", "Play again")}
              </button>
            </div>
          )}
          {chFeedback && tab === "challenge" && (
            <p className="mb-2 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">{chFeedback}</p>
          )}
          <CellScene kind={kind} selected={selected} onTap={pickOrganelle} showLabels={tab === "explore" || tab === "journey"} lang={lang} theme={theme}
            protein={tab === "journey" ? { step: pjStep } : null} />
          <p className="mt-1 text-center text-xs leading-relaxed text-dim">
            {tab === "challenge"
              ? L(lang, "الأسماء مخفية — اعتمد على شكل كل عضية ومكانها!", "Names are hidden — go by each organelle's shape and place!")
              : tab === "journey"
                ? L(lang, "النقطة الذهبية هي البروتين المسافر — تابعها من محطة لمحطة بأزرار «التالي» و«السابق» تحت.", "The gold dot is the travelling protein — follow it station to station with the Next / Previous buttons below.")
                : L(lang, "اضغط على أي عضية في الرسم — أو على اسمها تحت — عشان تفتح بطاقتها.", "Tap any organelle in the drawing — or its name below — to open its card.")}
          </p>
          {/* Chip mirror of the hotspots (small screens / precise taps) */}
          {tab !== "journey" && (
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "عضيات الخلية", "Cell organelles")}>
            {cellOrganelles.map((o) => (
              <button key={o.id} type="button" onClick={() => pickOrganelle(o.id)}
                aria-pressed={selected === o.id}
                className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
                style={selected === o.id
                  ? { background: "var(--accent)", color: "#fff" }
                  : { background: "var(--surface-2)", color: "var(--ink)" }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: o.color }} />
                {L(lang, o.nameAr, o.nameEn)}
                {progress.visited.includes(o.id) && tab === "explore" && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
          )}
        </section>
      )}

      {tab === "journey" && (
        <section className="mt-3" aria-label={L(lang, "رحلة البروتين", "The protein journey")}>
          {!pjFinished ? (
            <article className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "var(--gold)", color: "#fff" }}>
                  <Package className="h-5 w-5" />
                </span>
                {L(lang, pjCurrent.titleAr, pjCurrent.titleEn)}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, pjCurrent.textAr, pjCurrent.textEn)}</p>
              {/* Station dots */}
              <div className="mt-3 flex items-center justify-center gap-1.5" role="progressbar"
                aria-valuenow={pjStep + 1} aria-valuemin={1} aria-valuemax={PROTEIN_STEPS.length}
                aria-label={L(lang, "محطات رحلة البروتين", "Protein journey stations")}>
                {PROTEIN_STEPS.map((s, i) => (
                  <button key={s.organelle} type="button" onClick={() => goJourneyStep(i)}
                    aria-label={L(lang, orgOf(s.organelle).nameAr, orgOf(s.organelle).nameEn)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black"
                    style={i === pjStep
                      ? { background: "var(--gold)", color: "#fff" }
                      : i < pjStep
                        ? { background: "var(--good-soft)", color: "var(--good)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {i < pjStep ? <Check className="h-4 w-4" /> : i + 1}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => goJourneyStep(pjStep - 1)} disabled={pjStep <= 0}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold disabled:opacity-40"
                  style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  <BackIcon className="h-4.5 w-4.5" /> {L(lang, "السابق", "Previous")}
                </button>
                {pjStep < PROTEIN_STEPS.length - 1 ? (
                  <button type="button" onClick={() => goJourneyStep(pjStep + 1)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
                    {L(lang, "التالي", "Next")} <span className="inline-block -scale-x-100"><BackIcon className="h-4.5 w-4.5" /></span>
                  </button>
                ) : (
                  <button type="button" onClick={finishJourney}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white" style={{ background: "var(--gold)" }}>
                    <Trophy className="h-4.5 w-4.5" /> {L(lang, "أنهِ الرحلة", "Finish the journey")}
                  </button>
                )}
              </div>
            </article>
          ) : (
            <article className="pop-in rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {L(lang, "الرحلة اكتملت! البروتين وصل لشغله 🎉", "Journey complete! The protein reached its job 🎉")}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-dim">
                {L(lang, "راجع الطريق كله: الوصفة اتكتبت في النواة، والريبوسوم بنى السلسلة، والشبكة الإندوبلازمية طوتها ونقلتها، وجهاز جولجي غلّفها وكتب عنوانها، والحويصلة سلّمتها عند الغشاء الخلوي.", "Review the whole route: the recipe was written in the nucleus, the ribosome built the chain, the endoplasmic reticulum folded and shipped it, the Golgi packed and addressed it, and the vesicle delivered it at the cell membrane.")}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {PROTEIN_STEPS.map((s, i) => (
                  <span key={s.organelle} className="flex items-center gap-1 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                    {i + 1}. {L(lang, orgOf(s.organelle).nameAr, orgOf(s.organelle).nameEn)}
                  </span>
                ))}
              </div>
              <button type="button" onClick={() => goJourneyStep(0)}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الرحلة", "Replay the journey")}
              </button>
            </article>
          )}
        </section>
      )}

      {tab === "explore" && (
        <>
          <div className="mt-3 flex gap-2">
            {!tour ? (
              <button type="button" onClick={() => { setTour(true); const first = tourList[0]; if (first) { setSelected(first); markVisited(first); } }}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-display font-bold text-white" style={{ background: "var(--accent)" }}>
                <Play className="h-5 w-5" /> {L(lang, "ابدأ الجولة الموجّهة", "Start the guided tour")}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => tourStep(-1)} disabled={!selected || tourList.indexOf(selected) <= 0}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold disabled:opacity-40"
                  style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  <BackIcon className="h-4.5 w-4.5" /> {L(lang, "السابق", "Previous")}
                </button>
                <button type="button" onClick={() => tourStep(1)} disabled={!selected || tourList.indexOf(selected) >= tourList.length - 1}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "var(--accent)" }}>
                  {L(lang, "التالي", "Next")} <span className="inline-block -scale-x-100"><BackIcon className="h-4.5 w-4.5" /></span>
                </button>
                <button type="button" onClick={() => setTour(false)} aria-label={L(lang, "إنهاء الجولة", "End the tour")}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  <X className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {sel ? (
            <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: sel.color, color: "#fff" }}>
                  <Dna className="h-5 w-5" />
                </span>
                {L(lang, sel.nameAr, sel.nameEn)}
              </h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold" style={{ color: sel.color }}>
                <Zap className="h-4 w-4" /> {L(lang, sel.nickAr, sel.nickEn)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, sel.funcAr, sel.funcEn)}</p>
              <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, sel.factAr, sel.factEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-badsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />
                <span><strong>{L(lang, "ماذا لو غابت؟ ", "What if it were missing? ")}</strong>{L(lang, sel.missingAr, sel.missingEn)}</span>
              </p>
              <p className="mt-2 text-xs font-bold text-dim">
                {sel.cells.length === 2
                  ? L(lang, "موجودة في الخلية الحيوانية والنباتية معًا", "Found in both animal and plant cells")
                  : sel.cells[0] === "plant"
                    ? L(lang, "موجودة في الخلية النباتية فقط", "Found only in plant cells")
                    : L(lang, "موجودة في الخلية الحيوانية (بشكل واضح)", "Found (prominently) in animal cells")}
              </p>
            </article>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-dim">
              {L(lang, "لسه ما اخترتش عضية — اضغط على أي جزء في الخلية فوق عشان تبدأ رحلتك!", "No organelle picked yet — tap any part of the cell above to start your journey!")}
            </p>
          )}

          {/* Animal vs plant comparison strip */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "مقارنة سريعة", "Quick comparison")}>
            <h3 className="font-display text-base font-bold text-ink">{L(lang, "إيه الفرق بين الخليتين؟", "How do the two cells differ?")}</h3>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
              <li className="flex gap-2"><Leaf className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "النباتية لها جدار خلوي صلب وبلاستيدات خضراء للبناء الضوئي — الحيوانية لا.", "The plant cell has a stiff cell wall and chloroplasts for photosynthesis — the animal cell does not.")}</li>
              <li className="flex gap-2"><Leaf className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "النباتية فيها فجوة واحدة عملاقة في المنتصف، والحيوانية فجواتها صغيرة ومتعددة.", "The plant cell holds one giant central vacuole; the animal cell's vacuoles are small and many.")}</li>
              <li className="flex gap-2"><Leaf className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "الاتنين بيشتركوا في: الغشاء والسيتوبلازم والنواة والميتوكوندريا والريبوسومات والشبكة الإندوبلازمية وجهاز جولجي.", "Both share: the membrane, cytoplasm, nucleus, mitochondria, ribosomes, endoplasmic reticulum and Golgi apparatus.")}</li>
            </ul>
          </section>
        </>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار الخلية السريع", "The quick cell quiz")}>
          <p className="mb-3 rounded-2xl bg-accentsoft px-4 py-3 text-center text-sm font-bold text-ink">
            {L(lang, "٦ أسئلة من كل اللي شفته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you met here — and every correct answer earns 2 real points on your account.")}
          </p>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">
              {L(lang, `أجبت ${quizAnswered} من ${QUIZ.length}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}
            </span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${quizScore}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${progress.bestQuiz}`, `Best: ${progress.bestQuiz}`)}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {QUIZ.map((q, qi) => {
              const pick = quizPicks[qi];
              return (
                <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h3 className="font-display text-base font-bold leading-snug text-ink">
                    {qi + 1}. {L(lang, q.qAr, q.qEn)}
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                      const isAnswer = oi === q.answer;
                      const isPick = pick === oi;
                      const revealed = pick !== undefined;
                      return (
                        <button key={oi} type="button" disabled={revealed} onClick={() => pickQuiz(qi, oi)}
                          aria-pressed={isPick}
                          className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                          style={revealed && isAnswer
                            ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                            : revealed && isPick
                              ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                              : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                          {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {pick !== undefined && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      {L(lang, q.whyAr, q.whyEn)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {quizAnswered === QUIZ.length && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {quizScore === QUIZ.length
                  ? L(lang, "علامة كاملة! انت بقيت خبير خلايا 🏆", "Full marks! You are a cell expert now 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — رحلة موفقة جوه الخلية`, `Well done! ${quizScore} of ${QUIZ.length} — a great trip inside the cell`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع استكشف العضيات وحاول تاني`, `${quizScore} of ${QUIZ.length} — go explore the organelles and try again`)}
              </p>
              {awarded !== null && awarded > 0 && (
                <p className="mt-2 flex items-center justify-center gap-1.5 font-display text-base font-bold" style={{ color: "var(--gold)" }} role="status">
                  <Sparkles className="h-5 w-5" />
                  {L(lang, `حصلت على ${awarded} نقطة على حسابك!`, `You earned ${awarded} points on your account!`)}
                </p>
              )}
              <button type="button" onClick={resetQuiz}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
