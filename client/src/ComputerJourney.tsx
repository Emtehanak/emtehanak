// رحلة داخل الكمبيوتر — a journey inside the computer.
//
// The student shrinks down and steps INSIDE a computer case: a big
// drawn motherboard whose every part is tappable in place — tap the
// processor, the RAM sticks, the storage drive, the graphics card…
// and the part's card opens with its job in plain words, a memorable
// nickname, a true fact and "what if it were missing?". A data
// journey then follows one photo on its real trip through the
// machine (power supply → storage → RAM → processor → graphics
// card → out to the screen) with an animated data packet travelling
// between the parts, a discovery counter tracks the parts found
// (8 in total), a label challenge hides the names and asks the
// student to tap the named part on the drawing itself, and a
// 6-question quiz closes the screen. All content is standard
// school ICT curriculum reference data written for the platform;
// nothing is fetched, no server action — the same client-only
// pattern as the cell journey, with session points in the challenge
// and device-local progress. (First of the seven newly chosen
// features, 2026-12-05; the other six land one by one in later
// edits.)

import { useEffect, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, CircuitBoard, Cpu, Eye, Fan,
  HardDrive, Lightbulb, MemoryStick, Monitor, Moon, Pause, Play,
  Plug, RotateCcw, Route, Sparkles, Sun, Target, Trophy, X, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Parts — the curriculum cast of the computer.
// `cx/cy` is the part's centre on the 360×300 drawing, used by the
// data-journey packet and the selection halo.
// ------------------------------------------------------------------
interface Part {
  id: string;
  nameAr: string; nameEn: string;
  nickAr: string; nickEn: string;
  funcAr: string; funcEn: string;
  factAr: string; factEn: string;
  missingAr: string; missingEn: string;
  color: string;
  cx: number; cy: number;
}

const PARTS: Part[] = [
  {
    id: "psu", cx: 72, cy: 51, color: "#b5542d",
    nameAr: "مزوّد الطاقة", nameEn: "Power Supply (PSU)",
    nickAr: "قلب الكمبيوتر النابض بالكهرباء", nickEn: "The heart pumping electricity",
    funcAr: "يأخذ كهرباء الحائط (٢٢٠ فولت) ويحوّلها لجهود صغيرة آمنة (١٢ و٥ و٣٫٣ فولت) ويوزّعها على كل أجزاء الكمبيوتر بالأسلاك — هو أول جزء بيشتغل لما تدوس زر التشغيل.",
    funcEn: "It takes wall electricity (220 volts), converts it into small safe voltages (12, 5 and 3.3 volts) and distributes them through cables to every part of the computer — it is the first part to wake when you press the power button.",
    factAr: "مزوّد الطاقة بيحوّل التيار المتردد (AC) لتيار مستمر (DC) لأن كل شرائح الكمبيوتر بتشتغل بالتيار المستمر بس.",
    factEn: "The power supply converts alternating current (AC) into direct current (DC), because every computer chip runs on direct current only.",
    missingAr: "من غير مزوّد الطاقة مفيش كهرباء توصل لأي جزء — الكمبيوتر بيبقى مجرد صندوق ميت مهما كانت باقي أجزائه سليمة.",
    missingEn: "Without the power supply no electricity reaches any part — the computer is just a dead box, however healthy its other parts are.",
  },
  {
    id: "cpu", cx: 181, cy: 63, color: "#7a5fb5",
    nameAr: "المعالج (CPU)", nameEn: "Processor (CPU)",
    nickAr: "عقل الكمبيوتر ومديره", nickEn: "The computer's brain & manager",
    funcAr: "ينفّذ كل أوامر البرامج: يجمع ويطرح ويقارن ويقرر مليارات المرات في الثانية الواحدة. كل حاجة بتعملها — من فتح لعبة لكتابة حرف — بتعدي عليه هو الأول، وعشان كده سرعته (بالجيجاهرتز) أهم مقياس لقوة الجهاز.",
    funcEn: "It executes every program instruction: adding, subtracting, comparing and deciding billions of times per second. Everything you do — from opening a game to typing a letter — passes through it first, which is why its speed (in gigahertz) is the main measure of a machine's power.",
    factAr: "المعالج الحديث فيه مليارات الترانزستورات (مفاتيح صغيرة) محفورة على شريحة أصغر من ظفرك، وبيسخن لدرجة إنه محتاج مروحة فوقه على طول!",
    factEn: "A modern processor holds billions of transistors (tiny switches) etched on a chip smaller than your fingernail — and it gets so hot it needs a fan sitting on it at all times!",
    missingAr: "من غير المعالج مفيش أي أمر بيتنفذ: الشاشة تفضل سوداء والجهاز لا يفتح أصلًا.",
    missingEn: "Without the processor no instruction is ever executed: the screen stays black and the machine never starts.",
  },
  {
    id: "ram", cx: 204, cy: 141, color: "#2f8f83",
    nameAr: "الذاكرة العشوائية (RAM)", nameEn: "Random Access Memory (RAM)",
    nickAr: "مكتب الشغل المؤقت", nickEn: "The temporary work desk",
    funcAr: "ذاكرة سريعة جدًا بيحط عليها المعالج البرامج والملفات اللي شغالة دلوقتي عشان يوصلها فورًا. كل ما زادت مساحتها (٨ أو ١٦ جيجابايت مثلًا) قدرت تفتح برامج أكتر في نفس الوقت من غير ما الجهاز يهنّج — لكنها ذاكرة «متطايرة»: بتتمسح كلها أول ما الكهرباء تقطع.",
    funcEn: "A very fast memory where the processor keeps the programs and files that are open right now, so it can reach them instantly. The bigger it is (8 or 16 gigabytes, say), the more programs you can open at once without the machine stuttering — but it is “volatile” memory: it is wiped completely the moment the power goes off.",
    factAr: "الـRAM أسرع من وحدة التخزين بآلاف المرات — عشان كده البرنامج بيتحمّل منها الأول قبل ما يشتغل.",
    factEn: "RAM is thousands of times faster than the storage drive — which is why a program is loaded into it first before it runs.",
    missingAr: "من غير الـRAM المعالج هيضطر يقرأ كل حاجة من التخزين البطيء مباشرة، فيبقى الجهاز بطيئًا جدًا لدرجة إنه عمليًا مش هيشتغل.",
    missingEn: "Without RAM the processor would have to read everything straight from the slow storage — the machine would crawl so badly it practically could not work.",
  },
  {
    id: "storage", cx: 70, cy: 145, color: "#3f7fbf",
    nameAr: "وحدة التخزين (SSD)", nameEn: "Storage Drive (SSD)",
    nickAr: "مخزن الكمبيوتر الدائم", nickEn: "The computer's permanent store",
    funcAr: "هنا بيعيش نظام التشغيل وبرامجك وصورك وملفاتك بشكل دائم — حتى بعد ما تطفي الجهاز. النوع الحديث اسمه SSD: شرائح إلكترونية بلا أجزاء متحركة، أسرع وأخف من القرص الصلب القديم (HDD) اللي كان بيخزّن على أقراص معدنية بتلف.",
    funcEn: "This is where the operating system, your programs, photos and files live permanently — even after you switch the machine off. The modern kind is called an SSD: electronic chips with no moving parts, faster and lighter than the old hard disk (HDD), which stored data on spinning metal discs.",
    factAr: "القرص الصلب القديم كان بيلف بسرعة ٧٢٠٠ لفة في الدقيقة وبيقرأ البيانات بإبرة دقيقة — عشان كده كان بيبوظ من الخبطات، أما الـSSD فملوش أي جزء بيتحرك.",
    factEn: "The old hard disk spun at 7,200 revolutions per minute and read data with a tiny needle — which is why knocks could kill it, while the SSD has no moving part at all.",
    missingAr: "من غير وحدة التخزين مفيش نظام تشغيل يفتح ولا ملف يتحفظ: كل شغلك بيضيع أول ما تطفي الجهاز.",
    missingEn: "Without the storage drive there is no operating system to start and no file to keep: all your work would vanish the moment you switch off.",
  },
  {
    id: "gpu", cx: 180, cy: 226, color: "#c25e7e",
    nameAr: "كرت الشاشة (GPU)", nameEn: "Graphics Card (GPU)",
    nickAr: "رسّام الكمبيوتر الخارق", nickEn: "The computer's super artist",
    funcAr: "معالج متخصص في الرسم: بيحسب ملايين النقاط (البكسلات) والألوان والظلال ويرسم كل صورة ولعبة وفيديو بتشوفه على الشاشة عشرات المرات في الثانية. فيه آلاف الأنوية الصغيرة بتشتغل مع بعض بالتوازي — عشان كده هو بطل الألعاب والرسوم ثلاثية الأبعاد.",
    funcEn: "A specialised drawing processor: it computes millions of points (pixels), colours and shadows and draws every picture, game and video you see on screen, dozens of times per second. It holds thousands of small cores working side by side in parallel — which is why it is the hero of games and 3D graphics.",
    factAr: "كرت الشاشة الحديث أقوى في الحسابات المتوازية من المعالج نفسه بمراحل — عشان كده بيُستخدم كمان في تدريب الذكاء الاصطناعي!",
    factEn: "A modern graphics card is far stronger than the CPU itself at parallel calculations — which is why it is also used to train artificial intelligence!",
    missingAr: "من غير كرت شاشة (أو رسوميات مدمجة) مفيش أي صورة توصل للشاشة — الجهاز يشتغل لكنك مش هتشوف حاجة.",
    missingEn: "Without a graphics card (or built-in graphics) no picture ever reaches the screen — the machine runs, but you see nothing.",
  },
  {
    id: "motherboard", cx: 180, cy: 282, color: "#5d8a3c",
    nameAr: "اللوحة الأم", nameEn: "Motherboard",
    nickAr: "مدينة الكمبيوتر وطرقها", nickEn: "The computer's city & its roads",
    funcAr: "لوحة كبيرة خضراء غالبًا، بيركب عليها كل شيء: المعالج والذاكرة وكرت الشاشة والتخزين، وجواها مسارات نحاسية دقيقة (زي الطرق) بتنقل البيانات والكهرباء بين الأجزاء. هي اللي بتخلي الأجزاء تتكلم مع بعض وتنسّق شغلها.",
    funcEn: "A big, usually green board that everything plugs into: the processor, memory, graphics card and storage, with fine copper tracks inside it (like roads) carrying data and power between the parts. It is what lets all the parts talk to each other and coordinate their work.",
    factAr: "المسارات النحاسية على اللوحة الأم لو اتمدّت على استقامتها ممكن توصل لعدة كيلومترات من الأسلاك الدقيقة المطبوعة!",
    factEn: "The copper tracks on a motherboard, if stretched out straight, would add up to kilometres of fine printed wiring!",
    missingAr: "من غير اللوحة الأم الأجزاء تبقى قطع منفصلة ملهاش أي وسيلة تتواصل — زي مدينة من غير طرق.",
    missingEn: "Without the motherboard the parts are separate pieces with no way to communicate — like a city with no roads.",
  },
  {
    id: "fan", cx: 292, cy: 62, color: "#b7a13a",
    nameAr: "مروحة التبريد", nameEn: "Cooling Fan",
    nickAr: "مكيّف الكمبيوتر الشخصي", nickEn: "The computer's personal air conditioner",
    funcAr: "المعالج وكرت الشاشة بيولّعوا حرارة وهم شغالين (ممكن توصل لـ٩٠ درجة!). المروحة بتطرد الهواء الساخن بره الصندوق وتدخّل هواء بارد، وفوق المعالج فيه مشتّت حراري معدني بيمتص الحرارة والمروحة تبردّه.",
    funcEn: "The processor and graphics card generate serious heat while working (it can reach 90°C!). The fan pushes the hot air out of the case and draws cool air in; above the processor sits a metal heat sink that soaks up the heat for the fan to cool.",
    factAr: "لو التبريد وقف، المعالج بيبطّئ نفسه بنفسه أو يفصل خالص عشان يحمي نفسه من الاحتراق — دي خاصية أمان اسمها «الاختناق الحراري».",
    factEn: "If cooling stops, the processor slows itself down or shuts off entirely to protect itself from burning — a safety feature called thermal throttling.",
    missingAr: "من غير تبريد الحرارة تتراكم لحد ما الأجزاء تتلف أو الجهاز يفصل كل شوية — خصوصًا في الألعاب والشغل التقيل.",
    missingEn: "Without cooling the heat builds up until parts are damaged or the machine keeps shutting down — especially during games and heavy work.",
  },
  {
    id: "ports", cx: 338, cy: 161, color: "#c96a2c",
    nameAr: "منافذ التوصيل", nameEn: "Ports & Connectors",
    nickAr: "أبواب الكمبيوتر على العالم", nickEn: "The computer's doors to the world",
    funcAr: "فتحات على جسم الجهاز بتوصل بيها الشاشة ولوحة المفاتيح والفأرة والفلاشة والسماعات والإنترنت. أشهرها منفذ USB بأنواعه، ومنفذ HDMI اللي بينقل الصورة والصوت للشاشة بكابل واحد.",
    funcEn: "Sockets on the machine's body where you plug in the screen, keyboard, mouse, flash drive, headphones and the internet. The most famous is the USB port in its versions, and the HDMI port, which carries picture and sound to the screen in a single cable.",
    factAr: "منفذ USB الحديث (Type-C) بيتوصل على الناحيتين — مفيش «مقلوب» — وبينقل البيانات والكهرباء والصورة مع بعض!",
    factEn: "The modern USB port (Type-C) plugs in both ways — there is no “upside down” — and carries data, power and picture all together!",
    missingAr: "من غير المنافذ الكمبيوتر يبقى جزيرة معزولة: لا شاشة تعرض ولا لوحة مفاتيح تدخّل ولا ملف يتنقل.",
    missingEn: "Without the ports the computer is an isolated island: no screen to show, no keyboard to type, and no file can travel.",
  },
];

const partOf = (id: string): Part => PARTS.find((p) => p.id === id) ?? PARTS[0]!;

// Guided-tour order: power first, then the thinking line.
const TOUR_ORDER = ["psu", "motherboard", "storage", "ram", "cpu", "gpu", "fan", "ports"];

// ------------------------------------------------------------------
// The data journey — one photo's real trip through the machine when
// you open it. Each step parks the packet on a part and explains
// what that part does with the data at that moment.
// ------------------------------------------------------------------
interface JourneyStep {
  partId: string;
  titleAr: string; titleEn: string;
  textAr: string; textEn: string;
}
const JOURNEY: JourneyStep[] = [
  {
    partId: "psu",
    titleAr: "١ — زرار التشغيل!", titleEn: "1 — The power button!",
    textAr: "دوست زر التشغيل؟ أول واحد بيصحى هو مزوّد الطاقة: بيحوّل كهرباء الحائط ويبعت لكل جزء نصيبه. من غير الخطوة دي مفيش أي حاجة هتتحرك.",
    textEn: "You pressed the power button? The first to wake is the power supply: it converts the wall electricity and sends every part its share. Without this step, nothing moves at all.",
  },
  {
    partId: "storage",
    titleAr: "٢ — صورتك نايمة هنا", titleEn: "2 — Your photo sleeps here",
    textAr: "صورتك محفوظة في وحدة التخزين من زمان — حتى والجهاز مطفي. دلوقتي التخزين بيقرأ بيانات الصورة وبيبعتها في الطريق.",
    textEn: "Your photo has been stored on the drive all along — even while the machine was off. Now the storage reads the photo's data and sends it on its way.",
  },
  {
    partId: "ram",
    titleAr: "٣ — وقفة سريعة على المكتب", titleEn: "3 — A quick stop on the desk",
    textAr: "البيانات بتتنقل للذاكرة العشوائية (RAM) — مكتب الشغل السريع — عشان المعالج يلاقيها جنبه فورًا بدل ما يروح للمخزن البطيء كل مرة.",
    textEn: "The data moves into RAM — the fast work desk — so the processor finds it right beside it instantly, instead of travelling to the slow store every time.",
  },
  {
    partId: "cpu",
    titleAr: "٤ — العقل بيفكّر", titleEn: "4 — The brain thinks",
    textAr: "المعالج بيستلم البيانات وينفّذ أوامر برنامج الصور: يفك ضغط الصورة ويحسب ألوانها وأحجامها ويجهّزها للرسم — مليارات العمليات في ثواني.",
    textEn: "The processor takes the data and runs the photo program's instructions: it unpacks the photo, computes its colours and sizes and prepares it for drawing — billions of operations in seconds.",
  },
  {
    partId: "gpu",
    titleAr: "٥ — الرسّام بيشتغل", titleEn: "5 — The artist gets to work",
    textAr: "كرت الشاشة بيستلم الصورة الجاهزة ويرسمها بكسل بكسل على الشاشة — وبيعيد الرسم عشرات المرات في الثانية عشان أي حركة تبان ناعمة.",
    textEn: "The graphics card receives the prepared photo and draws it pixel by pixel onto the screen — redrawing dozens of times per second so any movement looks smooth.",
  },
  {
    partId: "ports",
    titleAr: "٦ — الصورة وصلت!", titleEn: "6 — The photo has arrived!",
    textAr: "أخيرًا الصورة بتسافر من المنفذ (HDMI مثلًا) للشاشة — وانت شايفها دلوقتي! كل الرحلة دي حصلت في أجزاء من الثانية، وبتتكرر مع كل صورة وفيديو ولعبة.",
    textEn: "Finally the photo travels from the port (HDMI, for example) to the screen — and you are looking at it now! This whole trip took fractions of a second, and it repeats with every photo, video and game.",
  },
];

// ------------------------------------------------------------------
// Quiz — curriculum questions tied to the parts above.
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  { qAr: "أي جزء يُلقَّب بـ«عقل الكمبيوتر» لأنه ينفّذ كل الأوامر؟", qEn: "Which part is called the computer's “brain” because it executes every instruction?", optionsAr: ["كرت الشاشة", "المعالج", "وحدة التخزين", "مزوّد الطاقة"], optionsEn: ["Graphics card", "Processor", "Storage drive", "Power supply"], answer: 1, whyAr: "المعالج (CPU) هو الذي ينفّذ أوامر كل البرامج مليارات المرات في الثانية.", whyEn: "The processor (CPU) executes every program's instructions, billions of times per second." },
  { qAr: "ماذا يحدث لمحتويات الذاكرة العشوائية (RAM) عند انقطاع الكهرباء؟", qEn: "What happens to the contents of RAM when the power goes off?", optionsAr: ["تتحفظ تلقائيًا", "تتنقل للشاشة", "تتمسح كلها", "بتزيد مساحتها"], optionsEn: ["They are saved automatically", "They move to the screen", "They are all wiped", "It grows bigger"], answer: 2, whyAr: "الـRAM ذاكرة متطايرة: تحتفظ بالبيانات فقط طالما الكهرباء واصلة.", whyEn: "RAM is volatile memory: it keeps data only while the power is on." },
  { qAr: "أين تُحفظ صورك وملفاتك بشكل دائم حتى بعد إطفاء الجهاز؟", qEn: "Where are your photos and files kept permanently, even after switching off?", optionsAr: ["في الـRAM", "في وحدة التخزين", "في المروحة", "في المنافذ"], optionsEn: ["In RAM", "In the storage drive", "In the fan", "In the ports"], answer: 1, whyAr: "وحدة التخزين (SSD أو HDD) هي المخزن الدائم للملفات ونظام التشغيل.", whyEn: "The storage drive (SSD or HDD) is the permanent store for files and the operating system." },
  { qAr: "ما وظيفة كرت الشاشة (GPU)؟", qEn: "What is the graphics card (GPU) for?", optionsAr: ["توزيع الكهرباء", "رسم الصور والألعاب على الشاشة", "حفظ الملفات", "تبريد الجهاز"], optionsEn: ["Distributing electricity", "Drawing pictures and games on screen", "Saving files", "Cooling the machine"], answer: 1, whyAr: "كرت الشاشة معالج رسم متخصص يحسب البكسلات والألوان ويرسم كل ما يظهر على الشاشة.", whyEn: "The graphics card is a specialised drawing processor that computes pixels and colours and draws everything on screen." },
  { qAr: "ما مهمة مزوّد الطاقة؟", qEn: "What does the power supply do?", optionsAr: ["يرسم الصور", "ينفّذ الأوامر", "يحوّل كهرباء الحائط ويوزّعها على الأجزاء", "يخزّن الملفات"], optionsEn: ["Draws pictures", "Executes instructions", "Converts wall electricity and distributes it to the parts", "Stores files"], answer: 2, whyAr: "مزوّد الطاقة يحوّل التيار المتردد لجهود مستمرة صغيرة آمنة ويوزّعها على كل الأجزاء.", whyEn: "The power supply converts AC into small safe DC voltages and distributes them to every part." },
  { qAr: "ما دور اللوحة الأم؟", qEn: "What is the motherboard's role?", optionsAr: ["تبريد المعالج", "توصيل كل الأجزاء ببعضها ونقل البيانات بينها", "عرض الصورة", "تشغيل الصوت"], optionsEn: ["Cooling the processor", "Connecting all the parts and carrying data between them", "Showing the picture", "Playing sound"], answer: 1, whyAr: "اللوحة الأم هي التي تركب عليها كل الأجزاء وتنقل بينها البيانات والكهرباء بمساراتها النحاسية.", whyEn: "The motherboard is what every part plugs into, carrying data and power between them on its copper tracks." },
];

// ------------------------------------------------------------------
// Device-local progress (visited parts + best scores).
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-computerjourney-v1";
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
// The drawn computer. A motherboard fills the case; every part is a
// tappable <g> with a generous invisible hit shape; the selected
// part gets a gold halo. Positions were laid out by hand on a
// 360×300 canvas. In journey mode a data packet (a glowing dot)
// glides between the parts along the journey's road.
// ------------------------------------------------------------------
function Halo({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="none" stroke="var(--gold)" strokeWidth={3} strokeDasharray="6 4" opacity={0.95} pointerEvents="none" />;
}

interface SceneProps {
  selected: string | null;
  onTap: (id: string) => void;
  showLabels: boolean;
  lang: Lang;
  theme: "light" | "dark";
  packetAt: { x: number; y: number } | null;
}

function ComputerScene({ selected, onTap, showLabels, lang, theme, packetAt }: SceneProps) {
  const labelFill = theme === "dark" ? "#d7e6dc" : "#33503f";
  const hit = { fill: "transparent", stroke: "none" } as const;
  const label = (id: string, x: number, y: number) => {
    if (!showLabels) return null;
    const p = partOf(id);
    return (
      <text x={x} y={y} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={labelFill} pointerEvents="none">
        {L(lang, p.nameAr, p.nameEn)}
      </text>
    );
  };
  const gProps = (id: string) => ({
    onClick: () => onTap(id),
    role: "button" as const,
    tabIndex: 0,
    "aria-label": L(lang, partOf(id).nameAr, partOf(id).nameEn),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(id); } },
    style: { cursor: "pointer" },
  });

  // The journey road: a dashed path through the six journey stops.
  const road = JOURNEY.map((s) => { const p = partOf(s.partId); return `${p.cx},${p.cy}`; }).join(" ");

  return (
    <svg viewBox="0 0 360 300" className="mx-auto w-full max-w-md" role="img"
      aria-label={L(lang, "رسم لكمبيوتر من الداخل: اللوحة الأم وعليها المعالج والذاكرة والتخزين وكرت الشاشة ومزوّد الطاقة والمروحة والمنافذ", "A drawing of a computer from inside: the motherboard with the processor, memory, storage, graphics card, power supply, fan and ports on it")}>
      {/* Case + motherboard (the board itself is the motherboard tap target) */}
      <g {...gProps("motherboard")}>
        <rect x={4} y={4} width={352} height={292} rx={16} fill={theme === "dark" ? "#22392e" : "#dcead9"} stroke={theme === "dark" ? "#3c5a48" : "#9db894"} strokeWidth={2} />
        <rect x={12} y={12} width={336} height={276} rx={12} fill={theme === "dark" ? "#2a4a38" : "#bcd6b2"} />
        {/* copper traces */}
        <g stroke={theme === "dark" ? "#4d7a5c" : "#8fb585"} strokeWidth={2} opacity={0.8} fill="none">
          <path d="M 130 90 H 150 V 128" />
          <path d="M 120 60 H 146" />
          <path d="M 100 100 V 128 H 140" />
          <path d="M 240 100 V 128" />
          <path d="M 268 141 H 300 V 190" />
          <path d="M 120 165 H 150 V 206" />
          <path d="M 60 190 V 206" />
          <path d="M 300 110 V 128" />
        </g>
        <rect x={12} y={12} width={336} height={276} rx={12} {...hit} />
      </g>
      {label("motherboard", 180, 282)}

      {/* Journey road (only meaningful in journey mode, drawn faintly always) */}
      <polyline points={road} fill="none" stroke="var(--gold)" strokeWidth={2} strokeDasharray="3 6" opacity={packetAt ? 0.85 : 0.3} pointerEvents="none" />

      {/* Power supply — top-left box with its own little fan grill */}
      <g {...gProps("psu")}>
        {selected === "psu" && <Halo x={72} y={51} rx={56} ry={35} />}
        <rect x={24} y={24} width={96} height={54} rx={7} fill="#d98d63" stroke="#a85a33" strokeWidth={2.2} />
        <circle cx={52} cy={51} r={16} fill="none" stroke="#a85a33" strokeWidth={2.4} />
        <path d="M 52 38 V 64 M 39 51 H 65 M 43 42 L 61 60 M 61 42 L 43 60" stroke="#a85a33" strokeWidth={2} />
        <rect x={78} y={36} width={32} height={5} rx={2.5} fill="#a85a33" opacity={0.75} />
        <rect x={78} y={46} width={32} height={5} rx={2.5} fill="#a85a33" opacity={0.75} />
        <rect x={78} y={56} width={32} height={5} rx={2.5} fill="#a85a33" opacity={0.75} />
        <rect x={20} y={20} width={104} height={62} {...hit} />
        {label("psu", 72, 96)}
      </g>

      {/* Processor — the square chip with pins and a golden core */}
      <g {...gProps("cpu")}>
        {selected === "cpu" && <Halo x={181} y={63} rx={44} ry={44} />}
        <rect x={148} y={30} width={66} height={66} rx={8} fill="#9a83cc" stroke="#5f4396" strokeWidth={2.4} />
        <rect x={164} y={46} width={34} height={34} rx={5} fill="#e9c46a" stroke="#b8860b" strokeWidth={2} />
        <g stroke="#5f4396" strokeWidth={2.4}>
          <path d="M 156 22 V 30 M 170 22 V 30 M 184 22 V 30 M 198 22 V 30 M 156 96 V 104 M 170 96 V 104 M 184 96 V 104 M 198 96 V 104" />
          <path d="M 140 40 H 148 M 140 54 H 148 M 140 68 H 148 M 140 82 H 148 M 214 40 H 222 M 214 54 H 222 M 214 68 H 222 M 214 82 H 222" />
        </g>
        <rect x={140} y={20} width={82} height={84} {...hit} />
        {label("cpu", 181, 118)}
      </g>

      {/* Cooling fan — top-right circle with blades */}
      <g {...gProps("fan")}>
        {selected === "fan" && <Halo x={292} y={62} rx={40} ry={40} />}
        <circle cx={292} cy={62} r={31} fill={theme === "dark" ? "#54491f" : "#efe3ae"} stroke="#a8892a" strokeWidth={2.4} />
        <g fill="#c9a227" opacity={0.9}>
          <path d="M 292 62 L 292 38 A 24 24 0 0 1 308 48 Z" />
          <path d="M 292 62 L 313 74 A 24 24 0 0 1 300 85 Z" />
          <path d="M 292 62 L 278 82 A 24 24 0 0 1 272 64 Z" />
          <path d="M 292 62 L 271 50 A 24 24 0 0 1 281 39 Z" />
        </g>
        <circle cx={292} cy={62} r={7} fill="#a8892a" />
        <circle cx={292} cy={62} r={36} {...hit} />
        {label("fan", 292, 112)}
      </g>

      {/* Storage — left SSD slab with memory chips */}
      <g {...gProps("storage")}>
        {selected === "storage" && <Halo x={70} y={145} rx={54} ry={26} />}
        <rect x={24} y={128} width={92} height={34} rx={6} fill="#6d9fd8" stroke="#3c639c" strokeWidth={2.2} />
        <rect x={32} y={136} width={20} height={18} rx={3} fill="#3c639c" opacity={0.8} />
        <rect x={58} y={136} width={20} height={18} rx={3} fill="#3c639c" opacity={0.8} />
        <rect x={84} y={136} width={20} height={18} rx={3} fill="#3c639c" opacity={0.8} />
        <rect x={20} y={124} width={100} height={42} {...hit} />
        {label("storage", 70, 178)}
      </g>

      {/* RAM — two long sticks with chips */}
      <g {...gProps("ram")}>
        {selected === "ram" && <Halo x={204} y={141} rx={72} ry={26} />}
        {[128, 149].map((y) => (
          <g key={y}>
            <rect x={140} y={y} width={128} height={13} rx={3} fill="#4db3a4" stroke="#22796a" strokeWidth={2} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <rect key={i} x={146 + i * 20} y={y + 2.5} width={14} height={8} rx={1.5} fill="#22796a" opacity={0.85} />
            ))}
          </g>
        ))}
        <rect x={136} y={124} width={136} height={44} {...hit} />
        {label("ram", 204, 182)}
      </g>

      {/* Graphics card — the long card along the bottom with a fan */}
      <g {...gProps("gpu")}>
        {selected === "gpu" && <Halo x={180} y={226} rx={150} ry={28} />}
        <rect x={36} y={206} width={288} height={40} rx={8} fill="#d4789b" stroke="#9c4467" strokeWidth={2.2} />
        <circle cx={88} cy={226} r={14} fill="none" stroke="#9c4467" strokeWidth={2.4} />
        <path d="M 88 215 L 96 232 M 77 226 H 99 M 88 237 L 80 220" stroke="#9c4467" strokeWidth={2} />
        <rect x={116} y={216} width={52} height={20} rx={4} fill="#9c4467" opacity={0.75} />
        <rect x={178} y={216} width={52} height={20} rx={4} fill="#9c4467" opacity={0.6} />
        <rect x={240} y={216} width={52} height={20} rx={4} fill="#9c4467" opacity={0.45} />
        <rect x={32} y={202} width={296} height={48} {...hit} />
        {label("gpu", 180, 262)}
      </g>

      {/* Ports — the right-edge sockets */}
      <g {...gProps("ports")}>
        {selected === "ports" && <Halo x={338} y={161} rx={16} ry={64} />}
        {[118, 150, 182].map((y) => (
          <g key={y}>
            <rect x={330} y={y} width={16} height={24} rx={3} fill="#e0a06a" stroke="#b06a2e" strokeWidth={2} />
            <rect x={334} y={y + 5} width={8} height={6} fill="#b06a2e" opacity={0.8} />
          </g>
        ))}
        <rect x={326} y={112} width={24} height={100} {...hit} />
        {label("ports", 322, 226)}
      </g>

      {/* The data packet gliding along the journey road */}
      {packetAt && (
        <g style={{ transform: `translate(${packetAt.x}px, ${packetAt.y}px)`, transition: "transform 900ms ease-in-out" }} pointerEvents="none">
          <circle r={11} fill="var(--gold)" opacity={0.35} />
          <circle r={6.5} fill="var(--gold)" stroke="#fff" strokeWidth={2} />
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
const PART_ICONS: Record<string, typeof Cpu> = {
  psu: Zap, cpu: Cpu, ram: MemoryStick, storage: HardDrive,
  gpu: Monitor, motherboard: CircuitBoard, fan: Fan, ports: Plug,
};

export function ComputerJourneyScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"explore" | "journey" | "challenge" | "quiz">("explore");
  const [selected, setSelected] = useState<string | null>(null);
  const [tour, setTour] = useState(false);
  const [progress, setProgress] = useState<Progress>(loadProgress);

  const sel = selected ? partOf(selected) : null;

  const markVisited = (id: string) => {
    setProgress((p) => {
      if (p.visited.includes(id)) return p;
      const next = { ...p, visited: [...p.visited, id] };
      saveProgress(next);
      return next;
    });
  };

  const pickPart = (id: string) => {
    if (tab === "challenge") { answerChallenge(id); return; }
    if (tab === "journey") { setSelected(id); markVisited(id); return; }
    setSelected(id);
    markVisited(id);
  };

  // ---- data journey state ----
  const [jStep, setJStep] = useState(0);
  const [jPlaying, setJPlaying] = useState(false);
  const jCurrent = JOURNEY[jStep] ?? JOURNEY[0]!;
  const jPart = partOf(jCurrent.partId);
  useEffect(() => {
    if (!jPlaying) return;
    const id = window.setInterval(() => {
      setJStep((s) => {
        if (s + 1 >= JOURNEY.length) {
          setJPlaying(false);
          setProgress((p) => {
            const next = { ...p, journeyDone: true };
            saveProgress(next);
            return next;
          });
          return s;
        }
        return s + 1;
      });
    }, 2600);
    return () => window.clearInterval(id);
  }, [jPlaying]);
  useEffect(() => {
    if (tab === "journey") markVisited(jCurrent.partId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, jStep]);
  const journeyGo = (dir: 1 | -1) => {
    setJPlaying(false);
    setJStep((s) => Math.min(JOURNEY.length - 1, Math.max(0, s + dir)));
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
    const ids = PARTS.map((p) => p.id);
    const seed = Math.floor(Date.now() / 1000);
    const shuffled = ids.map((id, i) => ({ id, k: ((seed >> (i % 8)) + i * 37) % 101 })).sort((a, b) => a.k - b.k).map((x) => x.id);
    setChOrder(shuffled);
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
      setChFeedback(L(lang, `أحسنت! ده فعلًا ${partOf(id).nameAr} (+${gained})`, `Well done! That really is the ${partOf(id).nameEn} (+${gained})`));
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
      setChFeedback(L(lang, `ده ${partOf(id).nameAr} — دور على ${partOf(chTarget).nameAr} تاني!`, `That's the ${partOf(id).nameEn} — look for the ${partOf(chTarget).nameEn}!`));
    }
  };

  // ---- quiz state ----
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((n, q, i) => n + (quizPicks[i] === q.answer ? 1 : 0), 0);
  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((p) => {
        const np = { ...p, bestQuiz: Math.max(p.bestQuiz, score) };
        saveProgress(np);
        return np;
      });
    }
  };

  const tourStep = (dir: 1 | -1) => {
    const cur = selected ? TOUR_ORDER.indexOf(selected) : -1;
    const nextIdx = Math.min(TOUR_ORDER.length - 1, Math.max(0, cur + dir));
    const id = TOUR_ORDER[nextIdx];
    if (id) { setSelected(id); markVisited(id); }
  };

  const SelIcon = sel ? (PART_ICONS[sel.id] ?? Cpu) : Cpu;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Cpu className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة داخل الكمبيوتر", "Journey Inside the Computer")}</span>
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
            "تخيّل إنك صغرت ودخلت تعيش جوه صندوق الكمبيوتر نفسه! كل جزء فيه ليه شغلانة: عقل بيفكّر (المعالج)، ومكتب شغل سريع (الذاكرة)، ومخزن دائم (التخزين)، ورسّام (كرت الشاشة)… اضغط على أي جزء في الرسم عشان تتعرف عليه، وبعدين امشِ مع «رحلة البيانات» وشوف صورة وهي مسافرة جوه الجهاز من أول زرار التشغيل لحد الشاشة.",
            "Imagine shrinking down and stepping inside the computer case itself! Every part has a job: a thinking brain (the processor), a fast work desk (the memory), a permanent store (the storage), an artist (the graphics card)… Tap any part in the drawing to meet it, then follow the “Data Journey” and watch a photo travel through the machine from the power button all the way to the screen.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Sparkles className="h-4 w-4" />
            {L(lang, `اكتشفت ${progress.visited.length} من ${PARTS.length} أجزاء`, `Discovered ${progress.visited.length} of ${PARTS.length} parts`)}
          </span>
          {progress.journeyDone && (
            <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
              <Route className="h-4 w-4" />
              {L(lang, "كملت رحلة البيانات", "Data journey completed")}
            </span>
          )}
          {progress.bestChallenge > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل تحدي: ${progress.bestChallenge}`, `Best challenge: ${progress.bestChallenge}`)}
            </span>
          )}
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
          aria-valuenow={progress.visited.length} aria-valuemin={0} aria-valuemax={PARTS.length}
          aria-label={L(lang, "تقدم اكتشاف الأجزاء", "Part discovery progress")}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(progress.visited.length / PARTS.length) * 100}%`, background: "var(--accent)" }} />
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-4 gap-2" role="tablist" aria-label={L(lang, "أقسام الرحلة", "Journey sections")}>
        {([
          { id: "explore" as const, ar: "استكشف", en: "Explore", icon: Eye },
          { id: "journey" as const, ar: "رحلة البيانات", en: "Data Journey", icon: Route },
          { id: "challenge" as const, ar: "تحدي التسمية", en: "Label Challenge", icon: Target },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => { setTab(tb.id); if (tb.id !== "journey") setJPlaying(false); if (tb.id === "challenge" && chOrder.length === 0 && !chDone) startChallenge(); if (tb.id !== "challenge") setSelected(null); }}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab !== "quiz" && (
        <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "رسم الكمبيوتر من الداخل", "The computer drawing")}>
          {tab === "challenge" && !chDone && chTarget && (
            <p className="mb-2 rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
              {L(lang, `اضغط على: ${partOf(chTarget).nameAr}`, `Tap: ${partOf(chTarget).nameEn}`)}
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
          {tab === "journey" && (
            <p className="mb-2 rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
              {L(lang, jCurrent.titleAr, jCurrent.titleEn)}
              <span className="mt-0.5 block text-sm font-normal text-dim">
                {L(lang, `المحطة ${jStep + 1} من ${JOURNEY.length}`, `Stop ${jStep + 1} of ${JOURNEY.length}`)}
              </span>
            </p>
          )}
          <ComputerScene
            selected={tab === "journey" ? jCurrent.partId : selected}
            onTap={pickPart}
            showLabels={tab === "explore"}
            lang={lang} theme={theme}
            packetAt={tab === "journey" ? { x: jPart.cx, y: jPart.cy } : null}
          />
          <p className="mt-1 text-center text-xs leading-relaxed text-dim">
            {tab === "challenge"
              ? L(lang, "الأسماء مخفية — اعتمد على شكل كل جزء ومكانه!", "Names are hidden — go by each part's shape and place!")
              : tab === "journey"
                ? L(lang, "النقطة الذهبية هي حزمة البيانات وهي مسافرة — تابعها من محطة لمحطة.", "The golden dot is the data packet on its trip — follow it from stop to stop.")
                : L(lang, "اضغط على أي جزء في الرسم — أو على اسمه تحت — عشان تفتح بطاقته.", "Tap any part in the drawing — or its name below — to open its card.")}
          </p>
          {/* Chip mirror of the hotspots (small screens / precise taps) */}
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "أجزاء الكمبيوتر", "Computer parts")}>
            {PARTS.map((p) => {
              const active = tab === "journey" ? jCurrent.partId === p.id : selected === p.id;
              return (
                <button key={p.id} type="button" onClick={() => pickPart(p.id)}
                  aria-pressed={active}
                  className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
                  style={active
                    ? { background: "var(--accent)", color: "#fff" }
                    : { background: "var(--surface-2)", color: "var(--ink)" }}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                  {L(lang, p.nameAr, p.nameEn)}
                  {progress.visited.includes(p.id) && tab === "explore" && <Check className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {tab === "journey" && (
        <section className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: jPart.color, color: "#fff" }}>
              <Route className="h-5 w-5" />
            </span>
            {L(lang, jPart.nameAr, jPart.nameEn)}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, jCurrent.textAr, jCurrent.textEn)}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => journeyGo(-1)} disabled={jStep <= 0}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold disabled:opacity-40"
              style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
              <BackIcon className="h-4.5 w-4.5" /> {L(lang, "المحطة السابقة", "Previous stop")}
            </button>
            <button type="button" onClick={() => { if (jStep >= JOURNEY.length - 1) setJStep(0); setJPlaying((v) => !v); }}
              aria-pressed={jPlaying}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
              {jPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {jPlaying ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "شغّل الرحلة", "Play the journey")}
            </button>
            <button type="button" onClick={() => journeyGo(1)} disabled={jStep >= JOURNEY.length - 1}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "var(--accent)" }}>
              {L(lang, "المحطة الجاية", "Next stop")} <span className="inline-block -scale-x-100"><BackIcon className="h-4.5 w-4.5" /></span>
            </button>
          </div>
          {jStep === JOURNEY.length - 1 && (
            <p className="mt-3 rounded-xl bg-goldsoft px-3 py-2 text-center text-sm font-bold text-ink" role="status">
              {L(lang, "وصلت الصورة للشاشة! دي رحلة أي ملف بيفتح على جهازك 🎉", "The photo reached the screen! That is the trip of every file you open 🎉")}
            </p>
          )}
        </section>
      )}

      {tab === "explore" && (
        <>
          <div className="mt-3 flex gap-2">
            {!tour ? (
              <button type="button" onClick={() => { setTour(true); const first = TOUR_ORDER[0]; if (first) { setSelected(first); markVisited(first); } }}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl font-display font-bold text-white" style={{ background: "var(--accent)" }}>
                <Play className="h-5 w-5" /> {L(lang, "ابدأ الجولة الموجّهة", "Start the guided tour")}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => tourStep(-1)} disabled={!selected || TOUR_ORDER.indexOf(selected) <= 0}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl font-bold disabled:opacity-40"
                  style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  <BackIcon className="h-4.5 w-4.5" /> {L(lang, "السابق", "Previous")}
                </button>
                <button type="button" onClick={() => tourStep(1)} disabled={!selected || TOUR_ORDER.indexOf(selected) >= TOUR_ORDER.length - 1}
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
                  <SelIcon className="h-5 w-5" />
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
                <span><strong>{L(lang, "ماذا لو غاب؟ ", "What if it were missing? ")}</strong>{L(lang, sel.missingAr, sel.missingEn)}</span>
              </p>
            </article>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-dim">
              {L(lang, "لسه ما اخترتش جزء — اضغط على أي جزء في الكمبيوتر فوق عشان تبدأ رحلتك!", "No part picked yet — tap any part of the computer above to start your journey!")}
            </p>
          )}

          {/* Input / processing / output strip */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "دورة الكمبيوتر", "The computer cycle")}>
            <h3 className="font-display text-base font-bold text-ink">{L(lang, "الكمبيوتر بيشتغل إزاي في ٣ خطوات؟", "How does a computer work, in 3 steps?")}</h3>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
              <li className="flex gap-2"><Plug className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "إدخال: لوحة المفاتيح والفأرة والكاميرا بتدخّل أوامرك وبياناتك من المنافذ.", "Input: the keyboard, mouse and camera feed your commands and data in through the ports.")}</li>
              <li className="flex gap-2"><Cpu className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "معالجة: المعالج بينفّذ الأوامر بمساعدة الذاكرة السريعة، وكرت الشاشة بيرسم النتائج.", "Processing: the processor executes the instructions with the fast memory's help, and the graphics card draws the results.")}</li>
              <li className="flex gap-2"><Monitor className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "إخراج وتخزين: الشاشة والسماعات بيورّوك النتيجة، والتخزين بيحفظ شغلك لمرة جاية.", "Output & storage: the screen and speakers show you the result, and the storage keeps your work for next time.")}</li>
            </ul>
          </section>
        </>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار الكمبيوتر السريع", "The quick computer quiz")}>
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
                  ? L(lang, "علامة كاملة! انت بقيت خبير كمبيوتر 🏆", "Full marks! You are a computer expert now 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — رحلة موفقة جوه الكمبيوتر`, `Well done! ${quizScore} of ${QUIZ.length} — a great trip inside the computer`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع استكشف الأجزاء وحاول تاني`, `${quizScore} of ${QUIZ.length} — go explore the parts and try again`)}
              </p>
              <button type="button" onClick={() => setQuizPicks({})}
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
