// ورشة البلاغة العربية — the Arabic rhetoric workshop.
//
// A complete, hands-on balagha workshop in one screen, teaching the
// three great figures of Arabic rhetoric the way the school
// curriculum presents them:
//   1) Five short lessons — the simile (التشبيه) with its four
//      pillars and its kinds, the metaphor (الاستعارة) in its
//      explicit and implicit forms, metonymy (الكناية) in its three
//      kinds, a three-step method for telling the three apart, and a
//      badi' bonus (الطباق والمقابلة والجناس) — each with an analysed
//      example and one golden rule.
//   2) "Guess the figure": twelve real example sentences; for each,
//      the student names the figure (simile / metaphor / metonymy)
//      and then reads the verdict with the figure's exact subtype
//      and the clue that gave it away.
//   3) "Build your own simile": the student picks the four pillars —
//      the compared, the comparison tool, what it is compared to,
//      and the shared trait — and watches the simile assemble live,
//      with every pillar labelled under the sentence.
//   4) An eight-question final quiz that pays real account points
//      server-side through recordChallengeResult (kind "rhetoric",
//      the same 2-points-per-correct rule as the other timed
//      challenges). Lessons read, the guess-game best score, the
//      built simile and the quiz best persist on the device, and
//      finishing every part earns the Rhetoric Star badge shown on
//      the screen. (Seventh of the seven newly chosen features,
//      2026-12-05 — the last of the round.)

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight, BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight,
  Feather, Hammer, ListChecks, Moon, PenLine, Quote, RotateCcw,
  Scale, Search, Shuffle, Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));

// ------------------------------------------------------------------
// Lessons
// ------------------------------------------------------------------
interface Lesson {
  id: string;
  icon: typeof Scale;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  exampleAr: string; exampleEn: string;
  ruleAr: string; ruleEn: string;
}

const LESSONS: Lesson[] = [
  {
    id: "tashbih", icon: Scale,
    titleAr: "التشبيه وأركانه الأربعة", titleEn: "The Simile & Its Four Pillars",
    bodyAr: "التشبيه هو أن تُشبّه شيئًا بشيء آخر لوجود صفة مشتركة بينهما، فتقرّب الصورة إلى ذهن السامع وتتضح وتجمل. وللتشبيه أربعة أركان: المُشبَّه (الشيء الذي نصفه)، والمُشبَّه به (الشيء الذي نُشبّه به)، وأداة التشبيه (كـ، مثل، كأنّ…)، ووجه الشبه (الصفة المشتركة بين الطرفين). فإذا اجتمعت الأركان الأربعة كان التشبيه «تامّ الأركان»، وإذا حُذف وجه الشبه وحده كان «مُجملًا»، وإذا حُذفت الأداة ووجه الشبه معًا كان «بليغًا» — وهو أقوى أنواع التشبيه وأجملها.",
    bodyEn: "A simile compares one thing to another because they share a trait, bringing the picture closer to the listener's mind, clearer and more beautiful. A simile has four pillars: the compared (المشبه — the thing described), what it is compared to (المشبه به), the comparison tool (كـ، مثل، كأنّ…), and the shared trait (وجه الشبه). With all four present the simile is “complete”; drop the shared trait and it is “summarised”; drop both the tool and the trait and it is “eloquent” (بليغ) — the strongest and most beautiful kind.",
    exampleAr: "مثال: «المعلم كالشمعة في الهداية» — المشبه: المعلم، والمشبه به: الشمعة، والأداة: الكاف، ووجه الشبه: الهداية. ومثال للبليغ: «العلمُ نورٌ» — شبّهنا العلم بالنور بلا أداة ولا وجه شبه مذكور.",
    exampleEn: "Example: “The teacher is like a candle in guidance” — the compared: the teacher; compared-to: the candle; the tool: “like”; the shared trait: guidance. An eloquent simile: “Knowledge is light” — knowledge compared to light with no tool and no stated trait.",
    ruleAr: "القاعدة الذهبية: وجدتَ أداة تشبيه (كـ، مثل، كأنّ)؟ أمامك تشبيه — فابحث عن أركانه الأربعة.",
    ruleEn: "Golden rule: spot a comparison tool (like, as, as if)? You are facing a simile — go find its four pillars.",
  },
  {
    id: "istiara", icon: Sparkles,
    titleAr: "الاستعارة: تصريحية ومكنية", titleEn: "Metaphor: Explicit & Implicit",
    bodyAr: "الاستعارة تشبيهٌ حُذف أحد طرفيه: نستعير اسم المشبه به ونطلقه على المشبه نفسه، فتندمج الصورتان في صورة واحدة أقوى. فإن صرّحنا بالمشبه به وحذفنا المشبه كانت «استعارة تصريحية» مثل «رأيت أسدًا يقود الجيش» والمقصود القائد الشجاع. وإن حذفنا المشبه به وتركنا صفة من صفاته (لازمًا من لوازمه) كانت «استعارة مكنية» مثل «ضحكت الزهور» — الزهور شُبّهت بإنسان، فحُذف الإنسان وبقي «ضحكت» وهو من لوازمه.",
    bodyEn: "A metaphor is a simile with one of its two sides deleted: we borrow the name of the compared-to and give it to the compared itself, so the two pictures merge into one stronger picture. If we state the compared-to and delete the compared, it is an “explicit metaphor” (تصريحية) — “I saw a lion leading the army”, meaning the brave commander. If we delete the compared-to and keep one of its traits, it is an “implicit metaphor” (مكنية) — “the flowers laughed”: the flowers were compared to a human, the human was deleted, and “laughed” — one of his traits — remained.",
    exampleAr: "مثال: «أقبل علينا بحرٌ من الكرم» — البحر هنا ليس ماءً، بل رجل كريم: استعارة تصريحية. و«نامت المدينة» استعارة مكنية: المدينة شُبّهت بإنسان ينام، فحُذف الإنسان وبقي النوم.",
    exampleEn: "Example: “A sea of generosity came towards us” — the sea is no water here, but a generous man: an explicit metaphor. And “the city slept” is an implicit metaphor: the city was compared to a sleeping human; the human was deleted and sleep remained.",
    ruleAr: "القاعدة الذهبية: كلمة مستحيل أن تكون حقيقية في الجملة (أسد يخطط، زهور تضحك)؟ اسأل: من المقصود الحقيقي؟ وستجد الاستعارة.",
    ruleEn: "Golden rule: a word that cannot be literally true in the sentence (a lion planning, flowers laughing)? Ask: who is really meant? — and you will find the metaphor.",
  },
  {
    id: "kinaya", icon: Quote,
    titleAr: "الكناية وأنواعها الثلاثة", titleEn: "Metonymy (Kinaya) & Its Three Kinds",
    bodyAr: "الكناية لفظٌ نقوله ونقصد به معنى آخر ملازمًا له، مع أن المعنى الحرفي نفسه يجوز أن يكون مقصودًا أيضًا — فهي تلميح لا تصريح. وأنواعها ثلاثة: كناية عن صفة مثل «فلان كثير الرماد» والمقصود أنه كريم (فكثرة الضيوف وكثرة الطبخ تُكثّر الرماد)، وكناية عن موصوف مثل «سفينة الصحراء» والمقصود الجمل، وكناية عن نسبة مثل «السخاء يسكن داره» — نسبنا السخاء إلى الدار والمقصود نسبته إلى صاحبها.",
    bodyEn: "Metonymy (kinaya) is a wording we say while meaning another sense that accompanies it — although the literal sense may also be meant: it hints instead of stating. It has three kinds: about an attribute, like “he has much ash” meaning he is generous (many guests and much cooking make much ash); about the thing described, like “the ship of the desert” meaning the camel; and about attribution, like “generosity lives in his house” — generosity is attributed to the house while the owner is meant.",
    exampleAr: "مثال: «فلان طويل النِّجاد» — النجاد حزام السيف، وطول الحزام كناية عن طول قامة الرجل نفسه. و«هي نؤوم الضحى» كناية عن الترف والنعمة: تنام حتى ارتفاع الشمس لأن عندها من يخدمها.",
    exampleEn: "Example: “he is long of sword-belt” — the belt's length is a metonymy for the man's own tall stature. And “she sleeps until mid-morning” is a metonymy for a life of comfort: she sleeps late because she has servants.",
    ruleAr: "القاعدة الذهبية: الجملة صحيحة حرفيًا لكن المقصود معنى آخر وراءها؟ هذه كناية — فابحث عن المعنى الملازم.",
    ruleEn: "Golden rule: the sentence is literally fine, yet another meaning hides behind it? That is metonymy — look for the accompanying meaning.",
  },
  {
    id: "tell-apart", icon: Shuffle,
    titleAr: "كيف تفرّق بين الصور الثلاث؟", titleEn: "How to Tell the Three Apart",
    bodyAr: "ثلاث خطوات تفصل بها أي صورة بيانية: (١) هل توجد أداة تشبيه أو الطرفان مذكوران معًا؟ إذن هو تشبيه. (٢) هل حُذف طرف وسُمّي الطرف الباقي باسم غير اسمه (أسد = رجل شجاع)؟ إذن هي استعارة. (٣) هل الكلام حرفيًا ممكن، لكن المقصود صفة أو شيء ملازم له؟ إذن هي كناية. والفرق الجوهري: التشبيه يُقرّب صورتين، والاستعارة تدمجهما في صورة واحدة، والكناية تلمّح من بعيد.",
    bodyEn: "Three steps separate any figure of speech: (1) Is there a comparison tool, or are both sides stated together? Then it is a simile. (2) Was one side deleted and the other called by a name that is not its own (a lion = a brave man)? Then it is a metaphor. (3) Is the wording literally possible, yet an accompanying attribute or thing is meant? Then it is metonymy. The essence: a simile brings two pictures close, a metaphor merges them into one, and metonymy hints from afar.",
    exampleAr: "جرّب بنفسك: «يدُها طويلة» — إن قصدنا طول اليد فعلًا فهو كلام عادي لا صورة فيه، وإن قصدنا أنها كريمة (يدها ممدودة بالعطاء دائمًا) صارت كناية عن الكرم. السياق هو الذي يحسم دائمًا.",
    exampleEn: "Try it yourself: “her hand is long” — if we mean the hand's actual length, it is plain speech with no figure; if we mean she is generous (her hand is always stretched out giving), it becomes a metonymy for generosity. Context always decides.",
    ruleAr: "القاعدة الذهبية: اسأل بالترتيب: أفيه أداة؟ أفيه طرف محذوف؟ أفيه معنى ملازم مقصود؟ — والإجابات تحدد الصورة.",
    ruleEn: "Golden rule: ask in order — is there a tool? a deleted side? an accompanying meaning? — the answers name the figure.",
  },
  {
    id: "badi", icon: ArrowLeftRight,
    titleAr: "لمسة بديعية: الطباق والمقابلة والجناس", titleEn: "A Badi' Touch: Antithesis, Parallelism & Paronomasia",
    bodyAr: "علم البديع يُجمّل الكلام بمحسّنات لفظية ومعنوية. أشهرها «الطباق»: الجمع بين كلمتين متضادتين في جملة واحدة مثل «يُحيي ويُميت». و«المقابلة»: أن يقابل معنيان بمعنيين مضادين لهما على الترتيب مثل «فليضحكوا قليلًا وليبكوا كثيرًا». و«الجناس»: كلمتان تتشابهان في النطق وتختلفان في المعنى، وأشهر أمثلته المدرسية: «رأيت الناس قد مالوا إلى من عنده مال» — فـ«مالوا» و«مال» صوتان متقاربان ومعنيان مختلفان تمامًا. هذه المحسنات لا تغيّر المعنى، لكنها تمنح الكلام موسيقى وتوكيدًا.",
    bodyEn: "Badi' beautifies speech with verbal and semantic ornaments. The most famous is “antithesis” (الطباق): joining two opposites in one sentence, like “He gives life and causes death”. Then “parallelism” (المقابلة): two meanings answered by their two opposites in order, like “so let them laugh a little and weep much”. And “paronomasia” (الجناس): two words alike in sound, different in meaning — the classic school example plays on مالوا / مال (they inclined / wealth). These ornaments do not change the meaning; they give speech music and emphasis.",
    exampleAr: "مثال: «بعد العُسر يُسر، وبعد الليل نهار» — العسر واليسر طباق، والليل والنهار طباق آخر في الجملة نفسها، والضدّ يُظهر حسنه الضدّ.",
    exampleEn: "Example: “after hardship comes ease, and after night comes day” — hardship/ease is one antithesis, night/day another in the same sentence; an opposite shows its beauty by its opposite.",
    ruleAr: "القاعدة الذهبية: ضدّان في جملة واحدة؟ هذا طباق — والضدّ يبرز المعنى ويوضّحه.",
    ruleEn: "Golden rule: two opposites in one sentence? That is antithesis — the opposite highlights the meaning and clarifies it.",
  },
];

// ------------------------------------------------------------------
// Guess the figure — twelve analysed examples
// ------------------------------------------------------------------
type FigureId = "tashbih" | "istiara" | "kinaya";

const FIGURES: { id: FigureId; ar: string; en: string }[] = [
  { id: "tashbih", ar: "تشبيه", en: "Simile" },
  { id: "istiara", ar: "استعارة", en: "Metaphor" },
  { id: "kinaya", ar: "كناية", en: "Metonymy" },
];

interface IdentifyItem {
  textAr: string; textEn: string;
  answer: FigureId;
  detailAr: string; detailEn: string;
  whyAr: string; whyEn: string;
}

const IDENTIFY: IdentifyItem[] = [
  {
    textAr: "«المعلّمُ كالأبِ في عطفه على تلاميذه»",
    textEn: "“The teacher is like a father in his tenderness towards his pupils.”",
    answer: "tashbih",
    detailAr: "تشبيه تام الأركان", detailEn: "A complete simile",
    whyAr: "الأداة (الكاف) موجودة، والطرفان مذكوران (المعلم والأب)، ووجه الشبه مذكور (العطف) — فالأركان الأربعة مكتملة.",
    whyEn: "The tool (“like”) is present, both sides are stated (the teacher and the father), and the shared trait (tenderness) is stated — all four pillars are there.",
  },
  {
    textAr: "«رأيتُ أسدًا يقود الجيشَ ويضع خطة المعركة»",
    textEn: "“I saw a lion leading the army and drawing up the battle plan.”",
    answer: "istiara",
    detailAr: "استعارة تصريحية", detailEn: "An explicit metaphor",
    whyAr: "الأسد الحقيقي لا يخطط للمعارك؛ المقصود قائد شجاع. حُذف المشبه (القائد) وصُرّح بالمشبه به (الأسد) — فهي تصريحية.",
    whyEn: "A real lion draws no battle plans; a brave commander is meant. The compared (the commander) was deleted and the compared-to (the lion) stated — an explicit metaphor.",
  },
  {
    textAr: "«فلانٌ كثيرُ الرماد»",
    textEn: "“That man has much ash.”",
    answer: "kinaya",
    detailAr: "كناية عن صفة: الكرم", detailEn: "Metonymy for an attribute: generosity",
    whyAr: "كثرة الرماد تأتي من كثرة إشعال النار لطبخ طعام الضيوف؛ فالمعنى الملازم المقصود هو الكرم، مع أن كثرة الرماد حرفيًا ممكنة.",
    whyEn: "Much ash comes from much fire lit to cook for guests; the accompanying meaning intended is generosity — though much ash is literally possible too.",
  },
  {
    textAr: "«الكتابُ صديقٌ لا يخون»",
    textEn: "“The book is a friend who never betrays.”",
    answer: "tashbih",
    detailAr: "تشبيه بليغ", detailEn: "An eloquent simile",
    whyAr: "الطرفان مذكوران معًا (الكتاب والصديق) وحُذفت الأداة ووجه الشبه — وهذا هو التشبيه البليغ، أقوى أنواع التشبيه.",
    whyEn: "Both sides are stated together (the book and the friend) while the tool and the shared trait are deleted — the eloquent simile, the strongest kind.",
  },
  {
    textAr: "«تبسّمتِ الزهورُ بعد المطر»",
    textEn: "“The flowers smiled after the rain.”",
    answer: "istiara",
    detailAr: "استعارة مكنية", detailEn: "An implicit metaphor",
    whyAr: "الزهور شُبّهت بإنسان يتبسم؛ حُذف المشبه به (الإنسان) وبقي «تبسّمت» وهو لازم من لوازمه — فهي مكنية.",
    whyEn: "The flowers were compared to a smiling human; the compared-to (the human) was deleted and “smiled”, one of his traits, remained — an implicit metaphor.",
  },
  {
    textAr: "«ركبنا سفينةَ الصحراءِ إلى الواحة»",
    textEn: "“We rode the ship of the desert to the oasis.”",
    answer: "kinaya",
    detailAr: "كناية عن موصوف: الجمل", detailEn: "Metonymy for the thing described: the camel",
    whyAr: "«سفينة الصحراء» وصف ملازم للجمل يُكنّى به عنه؛ فالمقصود هو الموصوف نفسه (الجمل) لا صفة فيه.",
    whyEn: "“The ship of the desert” is the camel's accompanying description, used to allude to it; the thing described itself (the camel) is meant, not an attribute of it.",
  },
  {
    textAr: "«وجهُها كالبدرِ في ليلة التمام»",
    textEn: "“Her face is like the full moon on the night it completes.”",
    answer: "tashbih",
    detailAr: "تشبيه مُجمل", detailEn: "A summarised simile",
    whyAr: "الأداة (الكاف) موجودة والطرفان مذكوران (الوجه والبدر)، ووجه الشبه (الحسن والإشراق) مفهوم من السياق لكنه غير مذكور — فهو تشبيه مجمل.",
    whyEn: "The tool (“like”) is present and both sides are stated (the face and the full moon), while the shared trait (beauty and radiance) is understood from context but unstated — a summarised simile.",
  },
  {
    textAr: "«طار النومُ من عينيَّ»",
    textEn: "“Sleep flew away from my eyes.”",
    answer: "istiara",
    detailAr: "استعارة مكنية", detailEn: "An implicit metaphor",
    whyAr: "النوم شُبّه بطائر يطير؛ حُذف المشبه به (الطائر) وبقي «طار» وهو من لوازمه — فهي مكنية.",
    whyEn: "Sleep was compared to a flying bird; the compared-to (the bird) was deleted and “flew”, one of its traits, remained — an implicit metaphor.",
  },
  {
    textAr: "«هي نؤومُ الضُّحى»",
    textEn: "“She sleeps until mid-morning.”",
    answer: "kinaya",
    detailAr: "كناية عن صفة: الترف والنعمة", detailEn: "Metonymy for an attribute: a life of comfort",
    whyAr: "نومها حتى ارتفاع الشمس ملازم لكونها مخدومة مترفة لا تعمل بيدها؛ فالمقصود صفة الترف، لا النوم نفسه.",
    whyEn: "Sleeping until the sun is high accompanies being served and living at ease, working with no hand of her own; the attribute of comfort is meant, not sleep itself.",
  },
  {
    textAr: "«الجنديُّ مثلُ الصخرةِ في ثباته»",
    textEn: "“The soldier is like a rock in his steadfastness.”",
    answer: "tashbih",
    detailAr: "تشبيه تام الأركان", detailEn: "A complete simile",
    whyAr: "«مثل» أداة تشبيه، والطرفان مذكوران (الجندي والصخرة)، ووجه الشبه مذكور (الثبات) — فالأركان مكتملة.",
    whyEn: "“Like” is the tool, both sides are stated (the soldier and the rock), and the shared trait (steadfastness) is stated — the pillars are complete.",
  },
  {
    textAr: "«زارنا القمرُ ماشيًا على قدميه فأنار مجلسَنا»",
    textEn: "“The moon visited us, walking on its two feet, and lit up our gathering.”",
    answer: "istiara",
    detailAr: "استعارة تصريحية", detailEn: "An explicit metaphor",
    whyAr: "القمر لا يزور ولا يمشي على قدمين؛ المقصود ضيف جميل الوجه. حُذف المشبه (الضيف) وصُرّح بالمشبه به (القمر) — فهي تصريحية.",
    whyEn: "The moon neither visits nor walks on two feet; a beautiful-faced guest is meant. The compared (the guest) was deleted and the compared-to (the moon) stated — an explicit metaphor.",
  },
  {
    textAr: "«السخاءُ يسكنُ دارَه»",
    textEn: "“Generosity lives in his house.”",
    answer: "kinaya",
    detailAr: "كناية عن نسبة", detailEn: "Metonymy of attribution",
    whyAr: "نسبنا السخاء إلى الدار، والمقصود نسبته إلى صاحب الدار نفسه؛ فهي كناية عن نسبة الصفة إلى ما له اتصال بصاحبها.",
    whyEn: "Generosity is attributed to the house, while attributing it to the house's owner is meant — a metonymy of attribution, assigning the trait to something connected with its owner.",
  },
];

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "rhetoric")
// ------------------------------------------------------------------
interface QuizItem {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizItem[] = [
  {
    qAr: "أركان التشبيه الأربعة هي:",
    qEn: "The four pillars of the simile are:",
    optionsAr: ["المشبه والمشبه به والأداة ووجه الشبه", "المبتدأ والخبر والفاعل والمفعول به", "المقدمة والعرض والخاتمة"],
    optionsEn: ["The compared, the compared-to, the tool and the shared trait", "The subject, the predicate, the doer and the object", "The introduction, the body and the conclusion"],
    answer: 0,
    whyAr: "هذه هي الأركان التي تُبنى عليها أي صورة تشبيهية: طرفان وأداة وصفة مشتركة.",
    whyEn: "These are the pillars every simile is built on: two sides, a tool and a shared trait.",
  },
  {
    qAr: "في جملة «العلم كالنور في الهداية»، وجه الشبه هو:",
    qEn: "In “knowledge is like light in guidance”, the shared trait is:",
    optionsAr: ["النور", "الهداية", "العلم"],
    optionsEn: ["Light", "Guidance", "Knowledge"],
    answer: 1,
    whyAr: "المشبه هو العلم، والمشبه به هو النور، والأداة هي الكاف، والصفة المشتركة بينهما هي الهداية.",
    whyEn: "The compared is knowledge, the compared-to is light, the tool is “like”, and the trait they share is guidance.",
  },
  {
    qAr: "التشبيه البليغ هو ما حُذف منه:",
    qEn: "The eloquent simile is the one from which were deleted:",
    optionsAr: ["المشبه والمشبه به", "الأداة ووجه الشبه", "الأداة فقط"],
    optionsEn: ["The compared and the compared-to", "The tool and the shared trait", "The tool only"],
    answer: 1,
    whyAr: "يبقى الطرفان وحدهما وجهًا لوجه (العلم نور) — ولهذا كان البليغ أقوى أنواع التشبيه.",
    whyEn: "The two sides remain face to face alone (“knowledge is light”) — which is why the eloquent simile is the strongest kind.",
  },
  {
    qAr: "«رأيت بحرًا يوزّع الصدقات على الفقراء» — الصورة هنا:",
    qEn: "“I saw a sea distributing alms to the poor” — the figure here is:",
    optionsAr: ["تشبيه تام", "كناية عن صفة", "استعارة تصريحية"],
    optionsEn: ["A complete simile", "A metonymy for an attribute", "An explicit metaphor"],
    answer: 2,
    whyAr: "البحر المقصود به الرجل الكريم؛ حُذف المشبه (الرجل) وصُرّح بالمشبه به (البحر) — فهي استعارة تصريحية.",
    whyEn: "The sea means the generous man; the compared (the man) was deleted and the compared-to (the sea) stated — an explicit metaphor.",
  },
  {
    qAr: "«فلان طويل النِّجاد» كناية عن:",
    qEn: "“He is long of sword-belt” is a metonymy for:",
    optionsAr: ["طول القامة", "كثرة السفر", "حب السيوف"],
    optionsEn: ["Tall stature", "Much travelling", "Love of swords"],
    answer: 0,
    whyAr: "النجاد حزام السيف، ولا يطول الحزام إلا إذا طالت قامة صاحبه — فالكناية هنا عن صفة طول القامة.",
    whyEn: "The nijad is the sword's belt, and the belt is only long if its owner's stature is tall — a metonymy for the attribute of tallness.",
  },
  {
    qAr: "«ابتسمتِ السماءُ بعد الغيم» — نوع الصورة:",
    qEn: "“The sky smiled after the clouds” — the figure is:",
    optionsAr: ["استعارة مكنية", "تشبيه تام الأركان", "كناية عن موصوف"],
    optionsEn: ["An implicit metaphor", "A complete simile", "A metonymy for the thing described"],
    answer: 0,
    whyAr: "السماء شُبّهت بإنسان يبتسم؛ حُذف المشبه به (الإنسان) وبقي الابتسام وهو من لوازمه — فهي استعارة مكنية.",
    whyEn: "The sky was compared to a smiling human; the compared-to (the human) was deleted and smiling, one of his traits, remained — an implicit metaphor.",
  },
  {
    qAr: "تختلف الكناية عن الاستعارة في أن الكناية:",
    qEn: "Metonymy differs from metaphor in that in metonymy:",
    optionsAr: ["يجوز أن يكون معناها الحرفي مقصودًا أيضًا", "فيها أداة تشبيه دائمًا", "طرفاها محذوفان دائمًا"],
    optionsEn: ["Its literal meaning may also be intended", "It always has a comparison tool", "Both its sides are always deleted"],
    answer: 0,
    whyAr: "في الكناية يجتمع المعنى الحرفي والمعنى الملازم (كثرة الرماد حقيقة ومقصود بها الكرم)، أما الاستعارة فالمعنى الحرفي فيها غير مقصود أصلًا.",
    whyEn: "In metonymy the literal and the accompanying meanings can both be meant (much ash is real, and generosity is meant by it); in metaphor the literal meaning is not meant at all.",
  },
  {
    qAr: "«أمُّ القُرى» كناية عن:",
    qEn: "“Mother of Towns” (Umm al-Qura) is a metonymy for:",
    optionsAr: ["مكة المكرمة", "المدينة المنورة", "كل قرية كبيرة"],
    optionsEn: ["Makkah", "Madinah", "Any large town"],
    answer: 0,
    whyAr: "«أم القرى» وصف ملازم لمكة المكرمة يُكنّى به عنها — فهي كناية عن موصوف.",
    whyEn: "“Mother of Towns” is Makkah's accompanying description, used to allude to it — a metonymy for the thing described.",
  },
];

// ------------------------------------------------------------------
// Device-local progress
// ------------------------------------------------------------------
const STORE_KEY = "rhetoric.v1";
interface RhetoricStore {
  lessons: string[];
  identifyBest: number;
  built: boolean;
  quizBest: number;
  master: boolean;
}

function loadStore(): RhetoricStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { lessons: [], identifyBest: 0, built: false, quizBest: 0, master: false };
    const p = JSON.parse(raw) as Partial<RhetoricStore>;
    return {
      lessons: p.lessons ?? [], identifyBest: p.identifyBest ?? 0, built: p.built ?? false,
      quizBest: p.quizBest ?? 0, master: p.master ?? false,
    };
  } catch {
    return { lessons: [], identifyBest: 0, built: false, quizBest: 0, master: false };
  }
}

function saveStore(s: RhetoricStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Guess the figure — one example at a time, verdict explained.
// ------------------------------------------------------------------
function IdentifyGame({ lang, onFinished }: { lang: Lang; onFinished: (correct: number) => void }) {
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<FigureId | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const current = IDENTIFY[idx];

  const pick = (f: FigureId) => {
    if (picked !== null || !current) return;
    setPicked(f);
    if (f === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= IDENTIFY.length) {
      setDone(true);
      onFinished(correct);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Search className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "لعبة: خمّن الصورة", "Game: Guess the Figure")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "١٢ جملة من كلام العرب — حدّد صورة كل جملة: تشبيه أم استعارة أم كناية؟ وبعد كل إجابة هتعرف النوع بالظبط والدليل اللي فضح الصورة.",
            "12 sentences from Arabic speech — name each one's figure: simile, metaphor or metonymy? After every answer you'll learn the exact subtype and the clue that gave it away.")}
        </p>
        <button type="button" onClick={() => setStarted(true)}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ اللعبة", "Start the game")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `عرّفت ${fmtNum(lang, correct)} من ${fmtNum(lang, IDENTIFY.length)} صورة صح`, `You named ${correct} of ${IDENTIFY.length} figures correctly`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {correct >= 9
            ? L(lang, "عينك بقت عين بلاغي — بتميّز الصور من أول نظرة.", "Your eye is a rhetorician's eye now — you spot figures at first glance.")
            : L(lang, "راجع درس «كيف تفرّق بين الصور الثلاث؟» وحاول تاني — الخطوات الثلاث هتسهّلها عليك.", "Revisit the “How to Tell the Three Apart” lesson and try again — the three steps will make it easy.")}
        </p>
        <button type="button" onClick={() => { setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Search className="h-5 w-5 text-accent" />
        {L(lang, "خمّن الصورة", "Guess the Figure")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, IDENTIFY.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="rounded-2xl bg-bg px-4 py-3 text-center font-display text-lg font-bold leading-relaxed text-ink">
          {current.textAr}
        </p>
        {lang === "en" && <p className="mt-1.5 text-center text-sm italic leading-relaxed text-dim">{current.textEn}</p>}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {FIGURES.map((f) => {
            const isPicked = picked === f.id;
            const isAnswer = current.answer === f.id;
            const revealed = picked !== null;
            return (
              <button key={f.id} type="button" disabled={revealed} onClick={() => pick(f.id)} aria-label={L(lang, f.ar, f.en)}
                className="min-h-12 rounded-xl border-2 px-2 py-2 font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center justify-center gap-1.5">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {L(lang, f.ar, f.en)}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="font-display text-sm font-black" style={{ color: picked === current.answer ? "var(--good)" : "var(--bad)" }} role="status">
              {picked === current.answer
                ? L(lang, `صح! دي ${L(lang, current.detailAr, current.detailEn)}`, `Correct! This is: ${current.detailEn}`)
                : L(lang, `دي ${L(lang, current.detailAr, current.detailEn)}`, `This is: ${current.detailEn}`)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= IDENTIFY.length ? L(lang, "النتيجة", "See the result") : L(lang, "الجملة اللي بعدها", "Next sentence")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Build your own simile — the four pillars, assembled live.
// ------------------------------------------------------------------
const BUILDER_MUSHABAH = [
  { ar: "المعلّم", en: "The teacher" },
  { ar: "الطالب المجتهد", en: "The hardworking student" },
  { ar: "الجندي", en: "The soldier" },
  { ar: "القمر", en: "The moon" },
  { ar: "الكتاب", en: "The book" },
  { ar: "الأم", en: "The mother" },
];
const BUILDER_ADAT: { ar: string; en: string; form: "ka" | "mithl" | "verb" }[] = [
  { ar: "كَـ", en: "like (ka-)", form: "ka" },
  { ar: "مثل", en: "like (mithl)", form: "mithl" },
  { ar: "يُشبِه", en: "resembles", form: "verb" },
];
const BUILDER_BIHI = [
  { ar: "الشمعة", en: "the candle" },
  { ar: "النحلة", en: "the bee" },
  { ar: "الأسد", en: "the lion" },
  { ar: "البحر", en: "the sea" },
  { ar: "النور", en: "the light" },
  { ar: "الصديق الوفي", en: "the loyal friend" },
];
const BUILDER_WAJH = [
  { ar: "في العطاء والهداية", en: "in giving and guiding" },
  { ar: "في النشاط والدأب", en: "in energy and diligence" },
  { ar: "في الشجاعة", en: "in courage" },
  { ar: "في الكرم وسعة العطاء", en: "in generosity" },
  { ar: "في الإشراق والجمال", en: "in radiance and beauty" },
  { ar: "في الوفاء والإخلاص", en: "in loyalty" },
];

function SimileBuilder({ lang, onBuilt }: { lang: Lang; onBuilt: () => void }) {
  const [m, setM] = useState<number | null>(null);
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const [w, setW] = useState<number | null>(null);
  const complete = m !== null && a !== null && b !== null && w !== null;

  useEffect(() => { if (complete) onBuilt(); }, [complete, onBuilt]);

  const mushabah = m !== null ? BUILDER_MUSHABAH[m] : undefined;
  const adat = a !== null ? BUILDER_ADAT[a] : undefined;
  const bihi = b !== null ? BUILDER_BIHI[b] : undefined;
  const wajh = w !== null ? BUILDER_WAJH[w] : undefined;

  const sentenceAr = complete && mushabah && adat && bihi && wajh
    ? adat.form === "ka"
      ? `${mushabah.ar} كَ${bihi.ar} ${wajh.ar}`
      : adat.form === "mithl"
        ? `${mushabah.ar} مثل ${bihi.ar} ${wajh.ar}`
        : `${mushabah.ar} يُشبِه ${bihi.ar} ${wajh.ar}`
    : null;
  const sentenceEn = complete && mushabah && adat && bihi && wajh
    ? adat.form === "verb"
      ? `${mushabah.en} resembles ${bihi.en} ${wajh.en}.`
      : `${mushabah.en} is like ${bihi.en} ${wajh.en}.`
    : null;

  const randomize = () => {
    const pickIdx = (n: number) => Math.floor(Math.random() * n);
    setM(pickIdx(BUILDER_MUSHABAH.length));
    setA(pickIdx(BUILDER_ADAT.length));
    setB(pickIdx(BUILDER_BIHI.length));
    setW(pickIdx(BUILDER_WAJH.length));
  };

  const chipRow = (
    label: string,
    options: { ar: string; en: string }[],
    value: number | null,
    setValue: (i: number) => void,
  ) => (
    <div>
      <p className="font-display text-sm font-bold text-ink">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((opt, i) => (
          <button key={opt.ar} type="button" onClick={() => setValue(i)} aria-pressed={value === i} aria-label={L(lang, opt.ar, opt.en)}
            className="min-h-10 rounded-full border-2 px-3 py-1.5 font-display text-sm font-bold transition"
            style={{
              borderColor: value === i ? "var(--accent)" : "var(--border)",
              background: value === i ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
            }}>
            {L(lang, opt.ar, opt.en)}
          </button>
        ))}
      </div>
    </div>
  );

  const pillars: { nameAr: string; nameEn: string; valueAr: string; valueEn: string }[] = complete && mushabah && adat && bihi && wajh
    ? [
        { nameAr: "المُشبَّه", nameEn: "The compared", valueAr: mushabah.ar, valueEn: mushabah.en },
        { nameAr: "المُشبَّه به", nameEn: "Compared to", valueAr: bihi.ar, valueEn: bihi.en },
        { nameAr: "أداة التشبيه", nameEn: "The tool", valueAr: adat.ar, valueEn: adat.en },
        { nameAr: "وجه الشبه", nameEn: "The shared trait", valueAr: wajh.ar, valueEn: wajh.en },
      ]
    : [];

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Hammer className="h-5 w-5 text-accent" />
        {L(lang, "ابنِ تشبيهك بنفسك", "Build Your Own Simile")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "اختار الأركان الأربعة واحد واحد وشاهد التشبيه بيتركّب قدامك — وبعد ما يكتمل هتلاقي كل ركن متسمّي تحته. جرّب تركيبات مختلفة: بعضها هيبقى شاعري وبعضها هيضحّكك، وكلها بتعلّمك الأركان.",
          "Pick the four pillars one by one and watch the simile assemble in front of you — once it is complete, every pillar is labelled beneath it. Try different combinations: some will be poetic, some will make you smile, and all of them teach you the pillars.")}
      </p>
      <div className="mt-3 flex flex-col gap-3">
        {chipRow(L(lang, "١) المُشبَّه — مين اللي بنوصفه؟", "1) The compared — who are we describing?"), BUILDER_MUSHABAH, m, setM)}
        {chipRow(L(lang, "٢) أداة التشبيه", "2) The comparison tool"), BUILDER_ADAT, a, setA)}
        {chipRow(L(lang, "٣) المُشبَّه به — بنشبّهه بإيه؟", "3) Compared to — what do we compare it to?"), BUILDER_BIHI, b, setB)}
        {chipRow(L(lang, "٤) وجه الشبه — الصفة المشتركة", "4) The shared trait"), BUILDER_WAJH, w, setW)}
      </div>

      <div className="mt-4 rounded-2xl bg-bg px-4 py-3 text-center" aria-live="polite">
        {sentenceAr ? (
          <div className="pop-in">
            <p className="font-display text-xl font-black leading-relaxed text-ink">{sentenceAr}</p>
            {lang === "en" && sentenceEn && <p className="mt-1 text-sm italic text-dim">{sentenceEn}</p>}
          </div>
        ) : (
          <p className="text-sm font-bold text-dim">
            {L(lang, "لسه التشبيه بيتركّب… اختار الأركان الأربعة كلها", "Your simile is still assembling… pick all four pillars")}
          </p>
        )}
      </div>

      {complete && (
        <div className="pop-in mt-3">
          <div className="grid grid-cols-2 gap-2">
            {pillars.map((p) => (
              <div key={p.nameAr} className="rounded-xl px-3 py-2" style={{ background: "var(--accent-soft)" }}>
                <p className="text-xs font-bold text-dim">{L(lang, p.nameAr, p.nameEn)}</p>
                <p className="font-display text-sm font-black text-ink">{L(lang, p.valueAr, p.valueEn)}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-sm font-bold" style={{ color: "var(--good)" }} role="status">
            <Check className="h-4 w-4" />
            {L(lang, "تشبيه تام الأركان — بنيته بنفسك!", "A complete simile — you built it yourself!")}
          </p>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={randomize}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Shuffle className="h-5 w-5" /> {L(lang, "تشبيه عشوائي", "Surprise me")}
        </button>
        <button type="button" onClick={() => { setM(null); setA(null); setB(null); setW(null); }}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "ابدأ من جديد", "Start over")}
        </button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "rhetoric").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  // Elapsed seconds are counted with a ticking interval, not by
  // subtracting wall-clock timestamps: the count is what the server
  // checks (a round needs at least 10 seconds before it pays), and
  // a ticking counter measures the student's real time on the quiz
  // even on devices whose clock jumps.
  const elapsedRef = useRef(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "rhetoric", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= QUIZ.length) {
      setDone(true);
      onFinished(correct);
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <ListChecks className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "الاختبار الختامي", "The Final Quiz")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "٨ أسئلة في التشبيه والاستعارة والكناية — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "8 questions on simile, metaphor and metonymy — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ الاختبار", "Start the quiz")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, QUIZ.length)}`, `You scored ${correct} of ${QUIZ.length}`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {token
            ? awarded !== null
              ? awarded > 0
                ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
              : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
            : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
        </p>
        <button type="button" onClick={() => {
          setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); setAwarded(null);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Play the quiz again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ListChecks className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "The Final Quiz")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.qAr, current.qEn)}</p>
        <div className="mt-3 flex flex-col gap-2">
          {(lang === "ar" ? current.optionsAr : current.optionsEn).map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt}
                className="min-h-12 rounded-xl border-2 px-3 py-2 text-start font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center gap-2">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
export function RhetoricWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<RhetoricStore>(() => loadStore());
  const [openLesson, setOpenLesson] = useState<string | null>(null);

  const update = (patch: Partial<RhetoricStore>) => {
    setStore((prev) => {
      const next = { ...prev, ...patch };
      const complete =
        next.lessons.length >= LESSONS.length && next.built &&
        next.identifyBest >= 9 && next.quizBest >= 6;
      next.master = complete;
      saveStore(next);
      return next;
    });
  };

  const milestones = [
    store.lessons.length >= LESSONS.length,
    store.built,
    store.identifyBest >= 9,
    store.quizBest >= 6,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Feather className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة البلاغة العربية", "Arabic Rhetoric Workshop")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "البلاغة هي فنّ تزيين المعنى بالصورة — وبها صارت العربية لغة الشعر والأدب. في الورشة دي هتتعلم الصور الثلاث الكبرى: التشبيه بأركانه وأنواعه، والاستعارة بنوعيها، والكناية بأنواعها الثلاثة — بدروس قصيرة وأمثلة محلّلة، ولعبة «خمّن الصورة»، وطاولة تبني عليها تشبيهك بنفسك، واختبار ختامي بنقاط حقيقية. خلّص المحطات الأربع واكسب شارة «نجم البلاغة».",
              "Rhetoric (balagha) is the art of dressing meaning in imagery — the art that made Arabic the language of poetry and literature. In this workshop you'll learn the three great figures: the simile with its pillars and kinds, the metaphor in its two forms, and metonymy in its three kinds — with short lessons and analysed examples, a “Guess the Figure” game, a bench where you build your own simile, and a final quiz for real points. Finish all four stations to earn the “Rhetoric Star” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة نجم البلاغة — كسبتها!", "Rhetoric Star badge — earned!")}</>
                  : <><Feather className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة نجم البلاغة", "Your road to the Rhetoric Star badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة نجم البلاغة", "Rhetoric Star badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `الدروس: ${fmtNum(lang, store.lessons.length)}/${fmtNum(lang, LESSONS.length)} · بنيت تشبيهًا كاملًا: ${store.built ? "تم" : "لسه"} · أحسن تخمين صور: ${fmtNum(lang, store.identifyBest)}/${fmtNum(lang, IDENTIFY.length)} (الشارة عند ٩ أو أكثر) · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٦ أو أكثر)`,
                `Lessons: ${store.lessons.length}/${LESSONS.length} · built a complete simile: ${store.built ? "done" : "not yet"} · best figure hunt: ${store.identifyBest}/${IDENTIFY.length} (the badge needs 9 or more) · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 6 or more)`)}
            </p>
          </div>
        </section>

        {/* Lessons */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "دروس البلاغة الخمسة", "The Five Rhetoric Lessons")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {LESSONS.map((lesson) => {
              const open = openLesson === lesson.id;
              const read = store.lessons.includes(lesson.id);
              const Icon = lesson.icon;
              return (
                <article key={lesson.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenLesson(open ? null : lesson.id);
                    if (!read) update({ lessons: [...store.lessons, lesson.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, lesson.titleAr, lesson.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأ", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, lesson.bodyAr, lesson.bodyEn)}</p>
                      <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-sm leading-relaxed text-dim">
                        {L(lang, lesson.exampleAr, lesson.exampleEn)}
                      </p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, lesson.ruleAr, lesson.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <IdentifyGame lang={lang} onFinished={(correct) => update({ identifyBest: Math.max(store.identifyBest, correct) })} />

        <SimileBuilder lang={lang} onBuilt={() => { if (!store.built) update({ built: true }); }} />

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => update({ quizBest: Math.max(store.quizBest, correct) })} />

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-dim">
          <PenLine className="h-3.5 w-3.5" />
          {L(lang, "كل الأمثلة في الورشة من صور البلاغة المقررة في منهج اللغة العربية.", "Every example in this workshop is drawn from the figures of rhetoric in the Arabic language curriculum.")}
        </p>
      </div>
    </main>
  );
}
