// غرفة هروب تعليمية — educational escape room.
//
// The student is "locked" inside a themed room (the Library of
// Secrets, the Locked Science Lab, the Pharaoh's Tomb) behind five
// locked doors in a row. Every door carries a puzzle or a question
// taken from the school lessons — Arabic parsing, a maths code, an
// English sentence, a science fact, a history door… — and only the
// correct answer swings that door open and reveals the next one.
// Wrong answers shake the lock and cost points, each door offers one
// hint (also for points), and every solved door explains WHY the
// answer is right, so escaping is itself a revision round. A live
// timer, a points score and a star rating close the run, and the
// best escape per room is kept on the device (same discovery style
// as the geometric drawing and the chemistry lab). All puzzles are
// built-in curriculum content; nothing is fetched.

import { useEffect, useRef, useState } from "react";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Clock, DoorOpen,
FlaskConical, KeyRound, Landmark, Lightbulb, Lock, LockOpen, Moon,
RotateCcw, Sparkles, Star, Sun, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

/** Arabic-Indic digits (٠١٢٣…) → Western digits, so a code typed on
 *  an Arabic keyboard still matches the door's code. */
function normalizeDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .trim();
}

// ------------------------------------------------------------------
// Puzzle & room definitions
// ------------------------------------------------------------------
interface PuzzleDef {
  subjectAr: string; subjectEn: string;
  storyAr: string; storyEn: string;
  qAr: string; qEn: string;
  kind: "choice" | "code";
  options?: { ar: string; en: string }[];
  answerIdx?: number;
  code?: string;
  codeDigitsAr: string; codeDigitsEn: string;
  hintAr: string; hintEn: string;
  explainAr: string; explainEn: string;
}

interface RoomDef {
  id: string;
  icon: typeof BookOpen;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  levelAr: string; levelEn: string;
  doors: PuzzleDef[];
}

const ROOMS: RoomDef[] = [
  {
    id: "library",
    icon: BookOpen,
    titleAr: "مكتبة الأسرار",
    titleEn: "The Library of Secrets",
    descAr: "انحبستَ داخل مكتبة قديمة بعد ما قفل الباب وراك! خمسة أبواب خشبية بينك وبين الخروج، وكل باب بلوحة سؤال من دروسك.",
    descEn: "You are locked inside an old library! Five wooden doors stand between you and the way out, and every door carries a question from your lessons.",
    levelAr: "سهلة",
    levelEn: "Easy",
    doors: [
      {
        subjectAr: "لغة عربية — نحو",
        subjectEn: "Arabic — Grammar",
        storyAr: "لوحة نحاسية على الباب الأول: «من يعرف لغة الكتب يفتح أول الأبواب».",
        storyEn: "A brass plate on the first door: “Whoever knows the language of books opens the first door.”",
        qAr: "في جملة «العِلمُ نورٌ يهدي العقولَ» — ما إعراب كلمة «نورٌ»؟",
        qEn: "In the sentence «العِلمُ نورٌ يهدي العقولَ» (Knowledge is a light that guides minds) — how is the word «نورٌ» parsed?",
        kind: "choice",
        options: [
          { ar: "فاعل مرفوع وعلامة رفعه الضمة", en: "Subject (fāʿil), nominative" },
          { ar: "خبر مرفوع وعلامة رفعه الضمة", en: "Predicate (khabar), nominative with ḍamma" },
          { ar: "مفعول به منصوب وعلامة نصبه الفتحة", en: "Object, accusative" },
          { ar: "مضاف إليه مجرور وعلامة جره الكسرة", en: "Genitive (muḍāf ilayh)" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "الجملة اسمية تبدأ بمبتدأ هو «العِلمُ» — فما الكلمة التي تُخبر عنه وتتمّم المعنى؟",
        hintEn: "The sentence is nominal and starts with a mubtadaʾ, «العِلمُ» — which word tells us about it and completes the meaning?",
        explainAr: "«العِلمُ» مبتدأ مرفوع، و«نورٌ» خبره المرفوع وعلامة رفعه الضمة الظاهرة — فالخبر هو ما يُخبر به عن المبتدأ ويتمّم معنى الجملة.",
        explainEn: "«العِلمُ» is the mubtadaʾ (topic), and «نورٌ» is its khabar (predicate), nominative with a clear ḍamma — the predicate is what is said about the topic to complete the sentence.",
      },
      {
        subjectAr: "رياضيات — عمليات",
        subjectEn: "Maths — Operations",
        storyAr: "خزنة حديدية صغيرة برقم سرّي، ومحفور فوقها: «الكود مختبئ في عملية حسابية».",
        storyEn: "A small iron safe with a secret code, and carved above it: “The code hides inside a calculation.”",
        qAr: "الكود هو ناتج العملية: ٩ × ٧ − ١٣ — اكتب الكود لفتح الخزنة والباب.",
        qEn: "The code is the result of: 9 × 7 − 13 — type the code to open the safe and the door.",
        kind: "code",
        code: "50",
        codeDigitsAr: "الكود من رقمين",
        codeDigitsEn: "The code has 2 digits",
        hintAr: "ابدأ بالضرب أولاً: ٩ × ٧ = ٦٣، ثم اطرح ١٣ من الناتج.",
        hintEn: "Multiply first: 9 × 7 = 63, then subtract 13 from the result.",
        explainAr: "ترتيب العمليات: الضرب قبل الطرح دائماً. ٩ × ٧ = ٦٣، و٦٣ − ١٣ = ٥٠ — فالكود هو ٥٠.",
        explainEn: "Order of operations: multiplication before subtraction. 9 × 7 = 63, and 63 − 13 = 50 — the code is 50.",
      },
      {
        subjectAr: "لغة إنجليزية — قواعد",
        subjectEn: "English — Grammar",
        storyAr: "ورقة معلّقة على الباب بخط إنجليزي: «Only the correct sentence unlocks me».",
        storyEn: "A note pinned to the door: “Only the correct sentence unlocks me.”",
        qAr: "اختر الجملة الصحيحة قواعدياً:",
        qEn: "Choose the grammatically correct sentence:",
        kind: "choice",
        options: [
          { ar: "She go to school every day.", en: "She go to school every day." },
          { ar: "She goes to school every day.", en: "She goes to school every day." },
          { ar: "She going to school every day.", en: "She going to school every day." },
          { ar: "She gone to school every day.", en: "She gone to school every day." },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "مع الضمائر He / She / It في المضارع البسيط، الفعل يأخذ ‎-s‎ أو ‎-es‎ في آخره.",
        hintEn: "With he / she / it in the present simple, the verb takes -s or -es at its end.",
        explainAr: "في المضارع البسيط مع She نضيف ‎-es‎ للفعل go فتصبح goes — أما going فتحتاج فعلاً مساعداً (is)، وgone تصريف ثالث لا يأتي وحده.",
        explainEn: "In the present simple with “she”, go becomes goes by adding -es. “Going” would need a helper verb (is), and “gone” is a past participle that cannot stand alone.",
      },
      {
        subjectAr: "علوم — الفضاء",
        subjectEn: "Science — Space",
        storyAr: "تلسكوب قديم موجّه نحو نافذة صغيرة، وبجانبه خريطة للكواكب وسؤال واحد.",
        storyEn: "An old telescope points through a small window, with a chart of the planets beside it and one question.",
        qAr: "أيُّ كوكب يُلقَّب بالكوكب الأحمر بسبب لون تربته وغباره؟",
        qEn: "Which planet is nicknamed the Red Planet because of the colour of its soil and dust?",
        kind: "choice",
        options: [
          { ar: "الزهرة", en: "Venus" },
          { ar: "المريخ", en: "Mars" },
          { ar: "المشتري", en: "Jupiter" },
          { ar: "عطارد", en: "Mercury" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "لونه يميل للاحمرار، ونراه في سماء الليل كنقطة حمراء لامعة.",
        hintEn: "Its colour leans red, and we see it in the night sky as a bright red point.",
        explainAr: "المريخ مغطّى بغبار غني بأكسيد الحديد (الصدأ) الأحمر، ولهذا يظهر باللون الأحمر ويُلقَّب بالكوكب الأحمر.",
        explainEn: "Mars is covered in dust rich in red iron oxide (rust), which is why it looks red and is called the Red Planet.",
      },
      {
        subjectAr: "رياضيات — أنماط",
        subjectEn: "Maths — Patterns",
        storyAr: "الباب الأخير! أرقام منقوشة على الخشب بتسلسل غامض، والرقم الناقص هو المفتاح.",
        storyEn: "The last door! Numbers are carved into the wood in a mysterious sequence, and the missing number is the key.",
        qAr: "ما العدد التالي في المتتابعة: ٢ ، ٦ ، ١٢ ، ٢٠ ، ؟",
        qEn: "What is the next number in the sequence: 2, 6, 12, 20, ?",
        kind: "choice",
        options: [
          { ar: "٢٤", en: "24" },
          { ar: "٢٨", en: "28" },
          { ar: "٣٠", en: "30" },
          { ar: "٣٦", en: "36" },
        ],
        answerIdx: 2,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "انظر إلى الفروق بين كل عددين متتاليين: ٤ ، ٦ ، ٨ … ما النمط؟",
        hintEn: "Look at the gaps between consecutive numbers: 4, 6, 8 … what is the pattern?",
        explainAr: "الفروق تزيد بمقدار ٢ كل مرة: ٤ ثم ٦ ثم ٨ ثم ١٠ — فيكون العدد التالي ٢٠ + ١٠ = ٣٠.",
        explainEn: "The gaps grow by 2 each time: 4, then 6, then 8, then 10 — so the next number is 20 + 10 = 30.",
      },
    ],
  },
  {
    id: "lab",
    icon: FlaskConical,
    titleAr: "معمل العلوم المغلق",
    titleEn: "The Locked Science Lab",
    descAr: "انقطعت الكهرباء وانغلق باب المعمل عليك! شغّل عقلك العلمي: خمس تجارب وألغاز حسابية تفصلك عن مفتاح الخروج.",
    descEn: "The power cut out and the lab door slammed shut behind you! Switch on your scientific brain: five experiments and number puzzles stand between you and the exit key.",
    levelAr: "متوسطة",
    levelEn: "Medium",
    doors: [
      {
        subjectAr: "علوم — كيمياء",
        subjectEn: "Science — Chemistry",
        storyAr: "أنابيب اختبار ملوّنة على الطاولة، وبطاقة مكتوب عليها رمز واحد: «O».",
        storyEn: "Coloured test tubes on the bench, and a card with a single symbol on it: “O”.",
        qAr: "ما العنصر الذي رمزه الكيميائي «O» وتحتاج إليه أجسامنا في التنفس؟",
        qEn: "Which element has the chemical symbol “O” and is needed by our bodies for breathing?",
        kind: "choice",
        options: [
          { ar: "الهيدروجين", en: "Hydrogen" },
          { ar: "الأكسجين", en: "Oxygen" },
          { ar: "الكربون", en: "Carbon" },
          { ar: "النيتروجين", en: "Nitrogen" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "اسمه يبدأ بنفس حرف رمزه تقريباً، وهو الغاز الذي نأخذه من الهواء مع كل شهيق.",
        hintEn: "Its name starts with the same letter as its symbol, and it is the gas we take from the air with every breath in.",
        explainAr: "الأكسجين رمزه O، وهو الغاز الأساسي في التنفس وإنتاج الطاقة داخل خلايا الجسم — أما الهيدروجين فرمزه H والكربون C والنيتروجين N.",
        explainEn: "Oxygen's symbol is O; it is the essential gas for breathing and making energy inside the body's cells. Hydrogen is H, carbon is C and nitrogen is N.",
      },
      {
        subjectAr: "رياضيات — قوى",
        subjectEn: "Maths — Powers",
        storyAr: "قفل رقمي على خزانة المواد الكيميائية، وملحوظة من المعلّم: «الكود مجموع مربّعين».",
        storyEn: "A number lock on the chemicals cabinet, and a note from the teacher: “The code is the sum of two squares.”",
        qAr: "الكود هو ناتج: ٣² + ٤² — اكتب الكود.",
        qEn: "The code is the result of: 3² + 4² — type the code.",
        kind: "code",
        code: "25",
        codeDigitsAr: "الكود من رقمين",
        codeDigitsEn: "The code has 2 digits",
        hintAr: "٣² تعني ٣ × ٣ = ٩، و٤² تعني ٤ × ٤ = ١٦ — اجمع الناتجين.",
        hintEn: "3² means 3 × 3 = 9, and 4² means 4 × 4 = 16 — add the two results.",
        explainAr: "المربّع هو العدد مضروباً في نفسه: ٣² = ٩ و٤² = ١٦، ومجموعهما ٩ + ١٦ = ٢٥ — وهو مربّع ٥ أيضاً (مثلث فيثاغورس الشهير ٣-٤-٥).",
        explainEn: "A square is the number times itself: 3² = 9 and 4² = 16, totalling 9 + 16 = 25 — which is also 5² (the famous 3-4-5 Pythagoras triangle).",
      },
      {
        subjectAr: "علوم — فيزياء",
        subjectEn: "Science — Physics",
        storyAr: "ميزان زنبركي وكتل معلّقة، وسؤال محفور على لوحة القياسات.",
        storyEn: "A spring balance and hanging masses, and a question engraved on the measurements board.",
        qAr: "ما وحدة قياس القوة في النظام الدولي للوحدات؟",
        qEn: "What is the unit of force in the International System of Units?",
        kind: "choice",
        options: [
          { ar: "الجول", en: "Joule" },
          { ar: "الواط", en: "Watt" },
          { ar: "النيوتن", en: "Newton" },
          { ar: "الباسكال", en: "Pascal" },
        ],
        answerIdx: 2,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "الوحدة تحمل اسم العالم الذي صاغ قوانين الحركة والجاذبية.",
        hintEn: "The unit carries the name of the scientist who formulated the laws of motion and gravity.",
        explainAr: "القوة تُقاس بالنيوتن نسبةً إلى العالم إسحاق نيوتن. أما الجول فوحدة الطاقة، والواط وحدة القدرة، والباسكال وحدة الضغط.",
        explainEn: "Force is measured in newtons, after Isaac Newton. The joule measures energy, the watt measures power, and the pascal measures pressure.",
      },
      {
        subjectAr: "علوم — نبات",
        subjectEn: "Science — Plants",
        storyAr: "نبتة خضراء خلف زجاج المعمل تتمايل نحو الضوء، وباب صغير لا يفتح إلا لمن يعرف سرّها.",
        storyEn: "A green plant behind the lab glass sways toward the light, and a small door opens only for whoever knows its secret.",
        qAr: "في أي جزء من النبات تتم عملية البناء الضوئي (صنع الغذاء) غالباً؟",
        qEn: "In which part of the plant does photosynthesis (making food) mostly happen?",
        kind: "choice",
        options: [
          { ar: "الجذر", en: "The root" },
          { ar: "الساق", en: "The stem" },
          { ar: "الورقة", en: "The leaf" },
          { ar: "الزهرة", en: "The flower" },
        ],
        answerIdx: 2,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "الجزء الأخضر المسطّح الذي يستقبل ضوء الشمس ويحتوي صبغة الكلوروفيل الخضراء.",
        hintEn: "The flat green part that catches sunlight and contains the green pigment chlorophyll.",
        explainAr: "الورقة هي مصنع غذاء النبات: فيها الكلوروفيل الذي يمتص ضوء الشمس، وبالماء وثاني أكسيد الكربون يصنع النبات غذاءه ويُطلق الأكسجين.",
        explainEn: "The leaf is the plant's food factory: its chlorophyll absorbs sunlight, and with water and carbon dioxide the plant makes its food and releases oxygen.",
      },
      {
        subjectAr: "رياضيات — معادلات",
        subjectEn: "Maths — Equations",
        storyAr: "الباب الأخير بقفلين معاً! لوحة عليها معادلتان، وحلّهما هو الكود.",
        storyEn: "The last door has two locks at once! A board carries two equations, and solving them is the code.",
        qAr: "إذا كان س + ص = ٩ ، س − ص = ٣ — فالكود رقمان: الأول قيمة «س» والثاني قيمة «ص». اكتب الكود.",
        qEn: "If x + y = 9 and x − y = 3, the code is two digits: the first is the value of x, the second the value of y. Type the code.",
        kind: "code",
        code: "63",
        codeDigitsAr: "الكود من رقمين: س ثم ص",
        codeDigitsEn: "The code has 2 digits: x then y",
        hintAr: "اجمع المعادلتين معاً: (س + ص) + (س − ص) = ٩ + ٣، فيختفي «ص» ويتبقّى ٢س = ١٢.",
        hintEn: "Add the two equations: (x + y) + (x − y) = 9 + 3 — the y cancels and 2x = 12 remains.",
        explainAr: "بجمع المعادلتين: ٢س = ١٢ فتكون س = ٦، وبالتعويض في الأولى: ٦ + ص = ٩ فتكون ص = ٣ — الكود إذن ٦٣.",
        explainEn: "Adding the equations: 2x = 12 so x = 6. Substituting back: 6 + y = 9 so y = 3 — the code is 63.",
      },
    ],
  },
  {
    id: "tomb",
    icon: Landmark,
    titleAr: "مقبرة الفرعون",
    titleEn: "The Pharaoh's Tomb",
    descAr: "حجر ضخم سدّ مدخل المقبرة خلفك! خمسة أبواب حجرية بنقوش هيروغليفية وأسئلة من التاريخ والجغرافيا والرياضيات — حلّها كلها واهرب بكنز المعرفة.",
    descEn: "A huge stone sealed the tomb entrance behind you! Five stone doors with hieroglyphs and questions from history, geography and maths — solve them all and escape with the treasure of knowledge.",
    levelAr: "صعبة",
    levelEn: "Hard",
    doors: [
      {
        subjectAr: "تاريخ — مصر القديمة",
        subjectEn: "History — Ancient Egypt",
        storyAr: "نقش هيروغليفي على الباب الحجري الأول يصوّر هرماً عظيماً وملكاً جالساً على عرشه.",
        storyEn: "A hieroglyph on the first stone door shows a great pyramid and a king on his throne.",
        qAr: "من الملك الذي بُني الهرم الأكبر بالجيزة في عهده ليكون مقبرة له؟",
        qEn: "In whose reign was the Great Pyramid of Giza built to be his tomb?",
        kind: "choice",
        options: [
          { ar: "الملك زوسر", en: "King Djoser" },
          { ar: "الملك خوفو", en: "King Khufu" },
          { ar: "الملك خفرع", en: "King Khafre" },
          { ar: "الملك منقرع", en: "King Menkaure" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "هرمه هو الأكبر بين أهرامات الجيزة الثلاثة، وهو من ملوك الأسرة الرابعة.",
        hintEn: "His pyramid is the largest of the three Giza pyramids, and he is a king of the Fourth Dynasty.",
        explainAr: "الهرم الأكبر بناه الملك خوفو من الأسرة الرابعة نحو عام ٢٥٦٠ ق.م، وظلّ أطول بناء شيّده الإنسان آلاف السنين. أما خفرع ومنقرع فبنيا الهرمين الأصغر بجانبه، وزوسر بنى الهرم المدرّج في سقارة.",
        explainEn: "The Great Pyramid was built by King Khufu of the Fourth Dynasty around 2560 BC, and stayed the tallest human-made structure for thousands of years. Khafre and Menkaure built the two smaller pyramids beside it, and Djoser built the Step Pyramid at Saqqara.",
      },
      {
        subjectAr: "جغرافيا — نهر النيل",
        subjectEn: "Geography — The Nile",
        storyAr: "خريطة قديمة لبلاد وادي النيل، ونهر عظيم مرسوم يتدفّق من الجنوب إلى الشمال.",
        storyEn: "An old map of the Nile Valley, with a great river drawn flowing from south to north.",
        qAr: "في أي بحر يصبّ نهر النيل عند دلتاه في شمال مصر؟",
        qEn: "Into which sea does the River Nile flow at its delta in northern Egypt?",
        kind: "choice",
        options: [
          { ar: "البحر الأحمر", en: "The Red Sea" },
          { ar: "البحر المتوسط", en: "The Mediterranean Sea" },
          { ar: "بحر العرب", en: "The Arabian Sea" },
          { ar: "المحيط الأطلسي", en: "The Atlantic Ocean" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "نهر النيل يجري من الجنوب إلى الشمال، والبحر المطلّ على سواحل مصر الشمالية هو…",
        hintEn: "The Nile flows from south to north, and the sea on Egypt's northern coast is…",
        explainAr: "يجري نهر النيل من الجنوب إلى الشمال ويصبّ في البحر المتوسط، وعند مصبّه تكوّنت الدلتا الخصبة بين فرعي دمياط ورشيد.",
        explainEn: "The Nile flows from south to north and empties into the Mediterranean Sea, where its mouth formed the fertile Delta between the Damietta and Rosetta branches.",
      },
      {
        subjectAr: "رياضيات — عمليات",
        subjectEn: "Maths — Operations",
        storyAr: "صندوق حجري صغير عليه أرقام محفورة بترتيب غريب، وقفل لا يستجيب إلا للناتج الصحيح.",
        storyEn: "A small stone box with numbers carved in a strange order, and a lock that answers only to the correct result.",
        qAr: "الكود هو ناتج العملية: ٤٥ × ٢ − ١٧ — اكتب الكود.",
        qEn: "The code is the result of: 45 × 2 − 17 — type the code.",
        kind: "code",
        code: "73",
        codeDigitsAr: "الكود من رقمين",
        codeDigitsEn: "The code has 2 digits",
        hintAr: "الضرب أولاً: ٤٥ × ٢ = ٩٠، ثم اطرح ١٧.",
        hintEn: "Multiply first: 45 × 2 = 90, then subtract 17.",
        explainAr: "حسب ترتيب العمليات: ٤٥ × ٢ = ٩٠، و٩٠ − ١٧ = ٧٣ — فالكود هو ٧٣.",
        explainEn: "By the order of operations: 45 × 2 = 90, and 90 − 17 = 73 — the code is 73.",
      },
      {
        subjectAr: "لغة عربية — معانٍ وأضداد",
        subjectEn: "Arabic — Antonyms",
        storyAr: "بردية ملفوفة بجانب الباب، عليها كلمة واحدة كبيرة: «الشجاعة»، وتحتها: «أين ضدّها؟»",
        storyEn: "A rolled papyrus beside the door carries one big word: «الشجاعة» (courage) — and beneath it: “Where is its opposite?”",
        qAr: "ما ضدّ كلمة «الشجاعة» في المعنى؟",
        qEn: "What is the opposite (antonym) of the word «الشجاعة» (courage)?",
        kind: "choice",
        options: [
          { ar: "القوة", en: "القوة — strength" },
          { ar: "الإقدام", en: "الإقدام — boldness" },
          { ar: "الجُبن", en: "الجُبن — cowardice" },
          { ar: "الحماس", en: "الحماس — enthusiasm" },
        ],
        answerIdx: 2,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "الشجاع يواجه الخطر ولا يهرب منه — فما صفة من يهرب ويخاف المواجهة؟",
        hintEn: "A courageous person faces danger instead of running from it — what is the quality of someone who runs away and fears facing it?",
        explainAr: "ضدّ الشجاعة هو الجُبن: الشجاع يُقدم ويواجه، والجبان يتراجع ويهرب من المواجهة. أما القوة والإقدام والحماس فمعانٍ قريبة من الشجاعة لا أضداد لها.",
        explainEn: "The opposite of courage is cowardice (الجُبن): the courageous advance and face danger, while the coward retreats and flees. Strength, boldness and enthusiasm are near-meanings of courage, not opposites.",
      },
      {
        subjectAr: "رياضيات — هندسة",
        subjectEn: "Maths — Geometry",
        storyAr: "الباب الأخير مرسوم عليه مثلث ذهبي كبير، وحوله ثلاث زوايا مضيئة تنتظر سرّها.",
        storyEn: "The last door carries a big golden triangle, with three glowing angles around it waiting for their secret.",
        qAr: "ما مجموع قياسات الزوايا الداخلية لأي مثلث؟",
        qEn: "What is the sum of the interior angles of any triangle?",
        kind: "choice",
        options: [
          { ar: "٩٠ درجة", en: "90 degrees" },
          { ar: "١٨٠ درجة", en: "180 degrees" },
          { ar: "٢٧٠ درجة", en: "270 degrees" },
          { ar: "٣٦٠ درجة", en: "360 degrees" },
        ],
        answerIdx: 1,
        codeDigitsAr: "", codeDigitsEn: "",
        hintAr: "مجموعها يساوي زاوية مستقيمة كاملة — فكّر في قياس الزاوية المستقيمة.",
        hintEn: "Their sum equals one full straight angle — think of the measure of a straight angle.",
        explainAr: "مجموع زوايا أي مثلث يساوي دائماً ١٨٠ درجة (مقدار زاوية مستقيمة) — قاعدة أساسية في الهندسة تُستخدم في حساب أي زاوية مجهولة داخل المثلث.",
        explainEn: "The angles of any triangle always add up to 180 degrees (one straight angle) — a core geometry rule used to find any unknown angle inside a triangle.",
      },
    ],
  },
];

// ------------------------------------------------------------------
// Persistence — best escape per room lives on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.escape.v1";
interface EscapeBest { bestScore: number; bestTimeSec: number; escapes: number }
type BestMap = Record<string, EscapeBest>;
function loadBest(): BestMap {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as BestMap;
  } catch { /* private mode */ }
  return {};
}
function saveBest(map: BestMap) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

function fmtTime(totalSec: number, lang: Lang): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  return lang === "ar"
    ? `${nf.format(m)} د ${nf.format(s)} ث`
    : `${m}m ${s}s`;
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function EscapeRoomScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [phase, setPhase] = useState<"pick" | "play" | "escaped">("pick");
  const [roomId, setRoomId] = useState<string>(ROOMS[0]!.id);
  const room = ROOMS.find((r) => r.id === roomId) ?? ROOMS[0]!;
  const [doorIdx, setDoorIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [solved, setSolved] = useState(false);
  const [opening, setOpening] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: "err" | "info"; text: string } | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<BestMap>(loadBest);
  const timerRef = useRef<number | null>(null);

  const puzzle = room.doors[doorIdx] ?? room.doors[0]!;
  const isLastDoor = doorIdx >= room.doors.length - 1;
  const escapedCount = ROOMS.filter((r) => (best[r.id]?.escapes ?? 0) > 0).length;

  // Live escape timer.
  useEffect(() => {
    if (phase !== "play") return;
    timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [phase]);

  const startRoom = (id: string) => {
    setRoomId(id);
    setDoorIdx(0);
    setPicked(null);
    setCodeInput("");
    setSolved(false);
    setOpening(false);
    setFeedback(null);
    setHintShown(false);
    setHintsUsed(0);
    setWrongCount(0);
    setScore(0);
    setSeconds(0);
    setPhase("play");
  };

  const resetDoorState = () => {
    setPicked(null);
    setCodeInput("");
    setSolved(false);
    setOpening(false);
    setFeedback(null);
    setHintShown(false);
  };

  const markSolved = () => {
    setSolved(true);
    setOpening(true);
    setScore((s) => s + 200);
    setFeedback(null);
    window.setTimeout(() => setOpening(false), 950);
  };

  const registerWrong = () => {
    setWrongCount((n) => n + 1);
    setScore((s) => Math.max(0, s - 25));
    setShakeKey((k) => k + 1);
    setFeedback({
      kind: "err",
      text: L(lang,
        "القفل لم يتحرك! الإجابة مش صح — ركّز وحاول تاني، أو افتح التلميح لو احتجته.",
        "The lock did not budge! That answer is not right — focus and try again, or open the hint if you need it."),
    });
  };

  const pickOption = (idx: number) => {
    if (solved) return;
    setPicked(idx);
    if (idx === puzzle.answerIdx) markSolved();
    else registerWrong();
  };

  const tryCode = () => {
    if (solved) return;
    const typed = normalizeDigits(codeInput);
    if (!typed) {
      setFeedback({ kind: "info", text: L(lang, "اكتب الكود الأول في الخانة، بعدين اضغط «جرّب الكود».", "Type the code in the box first, then tap “Try the code”.") });
      return;
    }
    if (typed === puzzle.code) markSolved();
    else registerWrong();
  };

  const toggleHint = () => {
    if (hintShown) { setHintShown(false); return; }
    setHintShown(true);
    if (!solved) {
      setHintsUsed((n) => n + 1);
      setScore((s) => Math.max(0, s - 30));
    }
  };

  const nextDoor = () => {
    if (!isLastDoor) {
      setDoorIdx((d) => d + 1);
      resetDoorState();
      return;
    }
    // Escaped! Record the best run for this room.
    const finalScore = score;
    setBest((prev) => {
      const old = prev[room.id];
      const next: BestMap = {
        ...prev,
        [room.id]: {
          bestScore: Math.max(old?.bestScore ?? 0, finalScore),
          bestTimeSec: old ? Math.min(old.bestTimeSec, seconds) : seconds,
          escapes: (old?.escapes ?? 0) + 1,
        },
      };
      saveBest(next);
      return next;
    });
    setPhase("escaped");
  };

  const stars = score >= 880 ? 3 : score >= 640 ? 2 : 1;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "play" ? () => setPhase("pick") : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <KeyRound className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "غرفة هروب تعليمية", "Educational Escape Room")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "pick" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "أهلاً بك في غرفة الهروب! هتتحبس جوه مكان مليان أبواب مقفولة، وكل باب عليه لغز أو سؤال من دروسك: نحو وحساب وإنجليزي وعلوم وتاريخ. الإجابة الصح بتفتح الباب اللي قدامك لحد ما توصل لباب الخروج وتهرب. كل غلطة بتخصم من نقاطك، والتلميح موجود لو احتجته — بس بيكلّفك نقاط برضه!",
                "Welcome to the escape room! You will be locked inside a place full of locked doors, and every door carries a puzzle or a question from your lessons: grammar, maths, English, science and history. The correct answer opens the door in front of you until you reach the exit and escape. Every mistake costs points, and a hint is there if you need it — but it costs points too!")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <DoorOpen className="h-4 w-4" />
                {L(lang, `هربت من ${escapedCount} من ${ROOMS.length} غرف`, `Escaped ${escapedCount} of ${ROOMS.length} rooms`)}
              </span>
            </p>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={escapedCount} aria-valuemin={0} aria-valuemax={ROOMS.length}
              aria-label={L(lang, "تقدم غرف الهروب", "Escape rooms progress")}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(escapedCount / ROOMS.length) * 100}%`, background: "var(--accent)" }} />
            </div>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر غرفة الهروب", "Choose an escape room")}>
            {ROOMS.map((r) => {
              const b = best[r.id];
              return (
                <button key={r.id} type="button" onClick={() => startRoom(r.id)}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <r.icon className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-ink">{L(lang, r.titleAr, r.titleEn)}</span>
                        <span className="rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>
                          {L(lang, r.levelAr, r.levelEn)}
                        </span>
                        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                          {L(lang, `${r.doors.length} أبواب`, `${r.doors.length} doors`)}
                        </span>
                        {b && (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                            <Check className="h-3 w-3" /> {L(lang, "هربت قبل كده", "Escaped before")}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, r.descAr, r.descEn)}</span>
                      {b && (
                        <span className="mt-1.5 block text-xs font-bold text-dim">
                          {L(lang, `أحسن هروب: ${b.bestScore} نقطة في ${fmtTime(b.bestTimeSec, lang)} · هربت ${b.escapes} مرة`,
                            `Best escape: ${b.bestScore} points in ${fmtTime(b.bestTimeSec, lang)} · escaped ${b.escapes}×`)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === "play" && (
        <div>
          {/* ---- run stats + doors strip ---- */}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, room.titleAr, room.titleEn)}</span>
              <span className="ms-auto flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1 text-sm font-bold text-ink" role="timer" aria-label={L(lang, "وقت الهروب", "Escape time")}>
                <Clock className="h-4 w-4 text-accent" /> {fmtTime(seconds, lang)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                <Star className="h-4 w-4" /> {score} {L(lang, "نقطة", "pts")}
              </span>
            </div>
            {/* The five doors: opened swing wide, current glows, rest stay locked. */}
            <div className="mt-3 flex items-end justify-between gap-2" dir="ltr" aria-label={L(lang, `الباب ${doorIdx + 1} من ${room.doors.length}`, `Door ${doorIdx + 1} of ${room.doors.length}`)}>
              {room.doors.map((_d, i) => {
                const state = i < doorIdx || (i === doorIdx && solved) ? "open" : i === doorIdx ? "current" : "locked";
                return (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="relative h-16 w-full max-w-14 overflow-hidden rounded-t-full border-2 sm:h-20"
                      style={{
                        borderColor: state === "open" ? "var(--good)" : state === "current" ? "var(--accent)" : "var(--border)",
                        background: state === "open" ? "var(--good-soft)" : "var(--surface-2)",
                        boxShadow: state === "current" ? "0 0 0 3px var(--accent-soft)" : undefined,
                      }}>
                      <div className="absolute inset-y-0 left-0 w-full origin-left transition-transform duration-700"
                        style={{
                          transform: state === "open" ? "rotateY(-72deg) translateX(-30%)" : "none",
                          transformOrigin: "left center",
                          background: state === "locked" ? "var(--surface)" : state === "current" ? "var(--accent-soft)" : "var(--good-soft)",
                          borderRight: "2px solid var(--border)",
                        }} />
                      <span className="absolute inset-0 flex items-center justify-center">
                        {state === "open"
                          ? <LockOpen className="h-5 w-5" style={{ color: "var(--good)" }} />
                          : <Lock className="h-5 w-5" style={{ color: state === "current" ? "var(--accent)" : "var(--dim)" }} />}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold" style={{ color: state === "current" ? "var(--accent)" : "var(--dim)" }}>
                      {L(lang, `باب ${i + 1}`, `Door ${i + 1}`)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ---- the current door & its puzzle ---- */}
          <div key={`${room.id}-${doorIdx}-${shakeKey}`} className={shakeKey > 0 && !solved ? "anim-shake" : undefined}>
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-accentsoft px-3 py-1 text-xs font-bold text-accent">
                  {L(lang, puzzle.subjectAr, puzzle.subjectEn)}
                </span>
                <span className="text-xs font-bold text-dim">
                  {L(lang, `الباب ${doorIdx + 1} من ${room.doors.length}`, `Door ${doorIdx + 1} of ${room.doors.length}`)}
                </span>
                {solved && (
                  <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                    <LockOpen className="h-3.5 w-3.5" /> {L(lang, "الباب اتفتح!", "Door opened!")}
                  </span>
                )}
              </p>
              <p className="mt-3 text-sm italic leading-relaxed text-dim">{L(lang, puzzle.storyAr, puzzle.storyEn)}</p>
              <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">{L(lang, puzzle.qAr, puzzle.qEn)}</p>

              {puzzle.kind === "choice" && puzzle.options && (
                <div className="mt-3 flex flex-col gap-2" role="group" aria-label={L(lang, "اختر الإجابة", "Choose the answer")}>
                  {puzzle.options.map((opt, i) => {
                    const isPicked = picked === i;
                    const isRight = solved && i === puzzle.answerIdx;
                    const isWrongPick = isPicked && !solved && feedback?.kind === "err";
                    return (
                      <button key={i} type="button" onClick={() => pickOption(i)} disabled={solved}
                        aria-pressed={isPicked}
                        className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-start text-sm font-bold transition active:scale-[0.99] disabled:opacity-90"
                        style={isRight
                          ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--text)" }
                          : isWrongPick
                            ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--text)" }
                            : isPicked
                              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--text)" }
                              : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--text)" }}>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black"
                          style={{ background: isRight ? "var(--good)" : isWrongPick ? "var(--bad)" : "var(--surface-2)", color: isRight || isWrongPick ? "#fff" : "var(--dim)" }}>
                          {isRight ? <Check className="h-4 w-4" /> : isWrongPick ? <X className="h-4 w-4" /> : i + 1}
                        </span>
                        <span className="leading-relaxed">{L(lang, opt.ar, opt.en)}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {puzzle.kind === "code" && (
                <div className="mt-3">
                  <label className="mb-1.5 block text-sm font-bold text-ink" htmlFor="escape-code">
                    {L(lang, "اكتب كود الباب", "Type the door code")}
                    <span className="ms-2 text-xs font-bold text-dim">({L(lang, puzzle.codeDigitsAr, puzzle.codeDigitsEn)})</span>
                  </label>
                  <div className="flex gap-2">
                    <input id="escape-code" type="text" inputMode="numeric" dir="ltr" autoComplete="off"
                      value={codeInput} disabled={solved}
                      onChange={(e) => { setCodeInput(e.target.value); if (feedback) setFeedback(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") tryCode(); }}
                      placeholder="••"
                      className="min-h-12 w-full min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 text-center font-display text-xl font-black tracking-[0.4em] text-ink outline-none placeholder:text-dim focus:border-accent disabled:opacity-70"
                      style={solved ? { borderColor: "var(--good)", background: "var(--good-soft)" } : undefined} />
                    <button type="button" onClick={tryCode} disabled={solved}
                      className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                      <KeyRound className="h-4.5 w-4.5" />
                      {L(lang, "جرّب الكود", "Try code")}
                    </button>
                  </div>
                </div>
              )}

              {feedback && !solved && (
                <p className="mt-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" role="alert"
                  style={feedback.kind === "err"
                    ? { background: "var(--bad-soft)", color: "var(--bad)" }
                    : { background: "var(--accent-soft)", color: "var(--accent)" }}>
                  {feedback.text}
                </p>
              )}

              {!solved && (
                <button type="button" onClick={toggleHint} aria-pressed={hintShown}
                  className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full bg-goldsoft px-3.5 text-[13px] font-bold" style={{ color: "var(--gold)" }}>
                  <Lightbulb className="h-4 w-4" />
                  {hintShown ? L(lang, "إخفاء التلميح", "Hide hint") : L(lang, "تلميح (−٣٠ نقطة)", "Hint (−30 pts)")}
                </button>
              )}
              {hintShown && !solved && (
                <p className="pop-in mt-2.5 rounded-2xl border border-dashed px-3.5 py-2.5 text-sm leading-relaxed text-ink"
                  style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                  <strong>{L(lang, "تلميح: ", "Hint: ")}</strong>{L(lang, puzzle.hintAr, puzzle.hintEn)}
                </p>
              )}

              {solved && (
                <div className="pop-in mt-3">
                  <div className="rounded-2xl px-3.5 py-3" style={{ background: "var(--good-soft)" }}>
                    <p className="flex items-center gap-1.5 text-sm font-black" style={{ color: "var(--good)" }}>
                      <Sparkles className="h-4 w-4" />
                      {opening
                        ? L(lang, "صح! الباب بيفتح…", "Correct! The door is opening…")
                        : L(lang, "أحسنت!", "Well done!")}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">
                      <strong>{L(lang, "ليه الإجابة دي صح؟ ", "Why is this right? ")}</strong>
                      {L(lang, puzzle.explainAr, puzzle.explainEn)}
                    </p>
                  </div>
                  <button type="button" onClick={nextDoor}
                    className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                    <DoorOpen className="h-5 w-5" />
                    {isLastDoor ? L(lang, "اخرج واهرب!", "Step out and escape!") : L(lang, "الباب اللي بعده", "The next door")}
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="mt-3 text-center text-xs font-bold text-dim">
            {L(lang, `أخطاء: ${wrongCount} · تلميحات: ${hintsUsed} · كل باب صح = +٢٠٠ نقطة، الخطأ −٢٥، التلميح −٣٠`,
              `Mistakes: ${wrongCount} · Hints: ${hintsUsed} · Each correct door = +200 pts, a mistake −25, a hint −30`)}
          </p>
          <button type="button" onClick={() => startRoom(room.id)}
            className="mx-auto mt-2 flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" /> {L(lang, "ابدأ الغرفة من الأول", "Restart this room")}
          </button>
        </div>
      )}

      {phase === "escaped" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-3 font-display text-2xl font-black text-ink">
            {L(lang, "هربت بنجاح!", "You escaped!")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, `فتحت أبواب «${room.titleAr}» الخمسة كلها وحلّيت ألغازها من دروسك — برافو عليك!`,
              `You opened all five doors of “${room.titleEn}” and solved its lesson puzzles — well done!`)}
          </p>
          <div className="mt-3 flex items-center justify-center gap-1.5" aria-label={L(lang, `تقييمك ${stars} من ٣ نجوم`, `Your rating: ${stars} of 3 stars`)}>
            {[1, 2, 3].map((s) => (
              <Star key={s} className="h-8 w-8"
                style={{ color: s <= stars ? "var(--gold)" : "var(--border)", fill: s <= stars ? "var(--gold)" : "transparent" }} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[
              { label: L(lang, "النقاط", "Points"), value: `${score}` },
              { label: L(lang, "وقت الهروب", "Escape time"), value: fmtTime(seconds, lang) },
              { label: L(lang, "الأخطاء", "Mistakes"), value: `${wrongCount}` },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-bg px-2 py-3">
                <p className="font-display text-lg font-bold text-ink">{s.value}</p>
                <p className="text-xs text-dim">{s.label}</p>
              </div>
            ))}
          </div>
          {best[room.id] && (
            <p className="mt-3 text-xs font-bold text-dim">
              {L(lang, `أحسن هروب لك في الغرفة دي: ${best[room.id]!.bestScore} نقطة في ${fmtTime(best[room.id]!.bestTimeSec, lang)}`,
                `Your best escape in this room: ${best[room.id]!.bestScore} points in ${fmtTime(best[room.id]!.bestTimeSec, lang)}`)}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2.5">
            <button type="button" onClick={() => startRoom(room.id)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm">
              <RotateCcw className="h-5 w-5" /> {L(lang, "العب الغرفة دي تاني", "Play this room again")}
            </button>
            <button type="button" onClick={() => setPhase("pick")}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
              <DoorOpen className="h-5 w-5" /> {L(lang, "جرّب غرفة تانية", "Try another room")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
