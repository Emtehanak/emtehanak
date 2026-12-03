// بيانات لعبة بناء الكلمات العربية — Arabic word-builder data.
//
// Five letter sets, each with a hand-built dictionary of real Arabic
// words that can be formed from exactly those letters (each tile
// used at most once per word). Every word carries a short meaning in
// Arabic and English, so the end-of-round review — found words and
// missed words alike — is itself a vocabulary lesson. Formability
// was machine-checked at build time: the normalised letters of every
// dictionary word are a sub-multiset of its set's letters.
//
// Normalisation (for matching only): hamza-carrying alefs (أ إ آ)
// count as the bare alef tile ا, ؤ counts as و and ئ as ي — the same
// loose matching Arabic word games use. Display forms keep their
// proper spelling (أكل، آمن…).

export interface WordEntry {
  /** Display form, properly spelled. */
  w: string;
  mAr: string;
  mEn: string;
}

export interface WordSet {
  id: string;
  titleAr: string;
  titleEn: string;
  levelAr: string;
  levelEn: string;
  /** The letter tiles of the round (display forms). */
  letters: string[];
  /** Round length in seconds. */
  seconds: number;
  words: WordEntry[];
}

/** Loose letter matching: hamza alefs → ا, ؤ → و, ئ → ي, ة → ه. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[أإآ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[ً-ٰٟ]/g, "")
    .trim();
}

/** Points a found word earns, by its letter count. */
export function wordPoints(len: number): number {
  if (len >= 7) return 60;
  if (len === 6) return 40;
  if (len === 5) return 25;
  if (len === 4) return 15;
  return 10;
}

export const WORD_SETS: WordSet[] = [
  {
    id: "maktaba",
    titleAr: "حروف المكتبة",
    titleEn: "Library Letters",
    levelAr: "سهلة",
    levelEn: "Easy",
    letters: ["ك", "ت", "ا", "ب", "م", "س", "ل"],
    seconds: 90,
    words: [
      { w: "كتاب", mAr: "ما نقرأ فيه القصص والدروس", mEn: "a book" },
      { w: "كاتب", mAr: "من يؤلّف الكتب والقصص", mEn: "a writer" },
      { w: "مكتب", mAr: "مكان العمل أو طاولة الدراسة", mEn: "an office / a desk" },
      { w: "مكاتب", mAr: "جمع مكتب", mEn: "offices" },
      { w: "كتب", mAr: "جمع كتاب", mEn: "books" },
      { w: "كلب", mAr: "حيوان أليف وفيّ", mEn: "a dog" },
      { w: "سلم", mAr: "ما نصعد به إلى أعلى", mEn: "a ladder" },
      { w: "سالم", mAr: "ناجٍ وسليم من الأذى", mEn: "safe and sound" },
      { w: "سلام", mAr: "أمان وطمأنينة وتحية المسلمين", mEn: "peace" },
      { w: "مسك", mAr: "عطر طيّب الرائحة", mEn: "musk" },
      { w: "كلام", mAr: "ما نتحدث به", mEn: "speech, words" },
      { w: "ملك", mAr: "حاكم المملكة", mEn: "a king" },
      { w: "مالك", mAr: "صاحب الشيء", mEn: "an owner" },
      { w: "باسم", mAr: "مبتسم، أو: باسم الله أي مستعينًا به", mEn: "smiling" },
      { w: "باسل", mAr: "شجاع لا يخاف", mEn: "brave" },
      { w: "سمك", mAr: "حيوان يعيش في الماء", mEn: "fish" },
      { w: "كمال", mAr: "التمام وحسن الصفات", mEn: "perfection" },
      { w: "كامل", mAr: "تام بلا نقص", mEn: "complete, full" },
      { w: "أكل", mAr: "الطعام، أو تناول الطعام", mEn: "food / eating" },
      { w: "كسل", mAr: "الخمول وترك النشاط", mEn: "laziness" },
      { w: "سلك", mAr: "خيط معدني رفيع يمرّ فيه التيار", mEn: "a wire" },
      { w: "لبس", mAr: "ما نرتديه من ثياب", mEn: "clothing" },
      { w: "مات", mAr: "فارق الحياة", mEn: "died" },
      { w: "بات", mAr: "قضى الليل في مكان", mEn: "spent the night" },
      { w: "سبت", mAr: "أول أيام الأسبوع", mEn: "Saturday" },
      { w: "تملك", mAr: "صار الشيء ملكًا له", mEn: "took possession" },
      { w: "تكلم", mAr: "تحدّث ونطق بالكلام", mEn: "spoke" },
      { w: "تكامل", mAr: "اكتملت أجزاؤه معًا", mEn: "was fully integrated" },
      { w: "استكمل", mAr: "أتمّ الشيء حتى آخره", mEn: "completed fully" },
      { w: "مسلك", mAr: "طريق أو طريقة في التصرف", mEn: "a path, a way" },
      { w: "كلمات", mAr: "جمع كلمة", mEn: "words" },
      { w: "ملكات", mAr: "جمع ملكة", mEn: "queens" },
    ],
  },
  {
    id: "shams",
    titleAr: "حروف الشمس والنور",
    titleEn: "Sun & Light Letters",
    levelAr: "متوسطة",
    levelEn: "Medium",
    letters: ["ش", "م", "س", "ن", "و", "ر", "ا", "ل"],
    seconds: 120,
    words: [
      { w: "شمس", mAr: "النجم الذي يضيء نهارنا", mEn: "the sun" },
      { w: "شموس", mAr: "جمع شمس", mEn: "suns" },
      { w: "شمال", mAr: "جهة عكس الجنوب، أو اليد اليسرى", mEn: "north / left" },
      { w: "مشوار", mAr: "رحلة قصيرة لقضاء حاجة", mEn: "an errand, a ride" },
      { w: "منشار", mAr: "أداة لقطع الخشب", mEn: "a saw" },
      { w: "نور", mAr: "الضوء الذي نرى به", mEn: "light" },
      { w: "نار", mAr: "اللهب الذي يحرق ويدفئ", mEn: "fire" },
      { w: "نورس", mAr: "طائر بحري أبيض", mEn: "a seagull" },
      { w: "نوارس", mAr: "جمع نورس", mEn: "seagulls" },
      { w: "نوار", mAr: "زهر الشجر الأبيض المتفتح", mEn: "tree blossom" },
      { w: "أنور", mAr: "أكثر إشراقًا وضوءًا", mEn: "brighter" },
      { w: "نمور", mAr: "جمع نمر", mEn: "tigers" },
      { w: "منار", mAr: "برج يهدي السفن بضوئه", mEn: "a lighthouse, a beacon" },
      { w: "منور", mAr: "مضيء ومشرق", mEn: "lit up, glowing" },
      { w: "منال", mAr: "ما يُنال ويُدرَك من الأهداف", mEn: "attainment" },
      { w: "سلام", mAr: "أمان وطمأنينة", mEn: "peace" },
      { w: "سلم", mAr: "ما نصعد به إلى أعلى", mEn: "a ladder" },
      { w: "سالم", mAr: "ناجٍ وسليم من الأذى", mEn: "safe and sound" },
      { w: "سلمان", mAr: "اسم علم مذكر", mEn: "Salman (a name)" },
      { w: "رمال", mAr: "جمع رمل", mEn: "sands" },
      { w: "رمان", mAr: "فاكهة حمراء الحبّات", mEn: "pomegranate" },
      { w: "لسان", mAr: "عضو التذوق والكلام في الفم", mEn: "the tongue" },
      { w: "مرسال", mAr: "من يُرسَل برسالة أو مهمة", mEn: "a messenger" },
      { w: "مراسل", mAr: "من يراسل غيره، أو صحفي ينقل الأخبار", mEn: "a correspondent" },
      { w: "رسام", mAr: "فنّان يرسم اللوحات", mEn: "a painter, an artist" },
      { w: "سامر", mAr: "من يسهر يتحدث ليلًا", mEn: "a night conversationalist" },
      { w: "مسار", mAr: "الطريق الذي يسير فيه الشيء", mEn: "a path, a track" },
      { w: "مارس", mAr: "شهر من شهور السنة، أو زاول الشيء", mEn: "March / practised" },
      { w: "راسل", mAr: "بعث رسالة إلى غيره", mEn: "corresponded with" },
      { w: "نمر", mAr: "حيوان مفترس مخطّط", mEn: "a tiger" },
      { w: "نمل", mAr: "حشرات صغيرة منظمة تعمل بجد", mEn: "ants" },
      { w: "أمل", mAr: "الرجاء وتوقّع الخير", mEn: "hope" },
      { w: "ألم", mAr: "وجع نشعر به", mEn: "pain" },
      { w: "مال", mAr: "النقود والممتلكات", mEn: "money, wealth" },
      { w: "نوم", mAr: "راحة الجسم والعقل ليلًا", mEn: "sleep" },
      { w: "رمل", mAr: "حبيبات الشواطئ والصحاري", mEn: "sand" },
      { w: "شمل", mAr: "ضمّ وجمَع كل الأجزاء", mEn: "included, gathered" },
      { w: "سار", mAr: "مشى وتحرك في طريقه", mEn: "walked, moved along" },
      { w: "لون", mAr: "صفة نميّز بها الأشياء بأعيننا كالأحمر والأزرق", mEn: "a colour" },
      { w: "لوم", mAr: "عتاب على خطأ", mEn: "blame" },
      { w: "سور", mAr: "جدار يحيط بالمكان ويحميه", mEn: "a wall, a fence" },
      { w: "وشم", mAr: "رسم ثابت على الجلد", mEn: "a tattoo" },
      { w: "رموش", mAr: "الشعر على أطراف الجفون", mEn: "eyelashes" },
      { w: "وسام", mAr: "نيشان يُمنح تكريمًا", mEn: "a medal of honour" },
      { w: "سام", mAr: "فيه سمّ يضرّ", mEn: "poisonous" },
      { w: "لام", mAr: "عاتب غيره على فعله", mEn: "blamed" },
      { w: "نام", mAr: "دخل في النوم", mEn: "slept" },
    ],
  },
  {
    id: "ilm",
    titleAr: "حروف العلم والعمل",
    titleEn: "Knowledge & Work Letters",
    levelAr: "متوسطة",
    levelEn: "Medium",
    letters: ["ع", "ل", "م", "ا", "ن", "ه", "ر"],
    seconds: 120,
    words: [
      { w: "علم", mAr: "المعرفة، أو ما ندرسه في المدرسة", mEn: "science, knowledge" },
      { w: "عالم", mAr: "الدنيا كلها، أو شخص كثير العلم", mEn: "the world / a scholar" },
      { w: "عمل", mAr: "شغل أو فعل نقوم به", mEn: "work, a deed" },
      { w: "عامل", mAr: "من يعمل بيده في مهنة", mEn: "a worker" },
      { w: "عمال", mAr: "جمع عامل", mEn: "workers" },
      { w: "علام", mAr: "شديد العلم والمعرفة", mEn: "a great scholar" },
      { w: "عمان", mAr: "دولة عربية، أو عاصمة الأردن عمّان", mEn: "Oman / Amman" },
      { w: "عمار", mAr: "اسم علم، أو من يعمر المكان ويبنيه", mEn: "Ammar (a name) / a builder" },
      { w: "عمر", mAr: "سنوات حياة الإنسان", mEn: "age, lifetime" },
      { w: "نهر", mAr: "مجرى ماء كبير كالنيل", mEn: "a river" },
      { w: "نهار", mAr: "وقت طلوع الشمس إلى غروبها", mEn: "daytime" },
      { w: "رهان", mAr: "اتفاق على شيء مقابل نتيجة", mEn: "a bet, a wager" },
      { w: "هرم", mAr: "بناء حجري ضخم بناه الفراعنة", mEn: "a pyramid" },
      { w: "مهر", mAr: "ما يُقدَّم للعروس عند الزواج", mEn: "a dowry" },
      { w: "رمل", mAr: "حبيبات الشواطئ والصحاري", mEn: "sand" },
      { w: "رمال", mAr: "جمع رمل", mEn: "sands" },
      { w: "رمان", mAr: "فاكهة حمراء الحبّات", mEn: "pomegranate" },
      { w: "نمر", mAr: "حيوان مفترس مخطّط", mEn: "a tiger" },
      { w: "نمل", mAr: "حشرات صغيرة منظمة", mEn: "ants" },
      { w: "لمع", mAr: "برق وأضاء", mEn: "shone, glittered" },
      { w: "لمعان", mAr: "بريق الضوء على الأشياء", mEn: "shine, glitter" },
      { w: "لامع", mAr: "برّاق يلمع", mEn: "shining, glossy" },
      { w: "أمل", mAr: "الرجاء وتوقّع الخير", mEn: "hope" },
      { w: "ألم", mAr: "وجع نشعر به", mEn: "pain" },
      { w: "أهل", mAr: "الأقارب وأصحاب المكان", mEn: "family, people" },
      { w: "أمعن", mAr: "بالغ في النظر والتفكير", mEn: "looked deeply" },
      { w: "أعمل", mAr: "شغّل الشيء وجعله يعمل", mEn: "put to work" },
      { w: "أرمل", mAr: "رجل توفيت زوجته", mEn: "a widower" },
      { w: "أهمل", mAr: "ترك الشيء ولم يعتنِ به", mEn: "neglected" },
      { w: "مال", mAr: "النقود والممتلكات", mEn: "money, wealth" },
      { w: "نار", mAr: "اللهب الذي يحرق ويدفئ", mEn: "fire" },
      { w: "رهن", mAr: "شيء يُترك ضمانًا لدين", mEn: "a pledge, a mortgage" },
      { w: "مرن", mAr: "ليّن ينثني بسهولة", mEn: "flexible" },
      { w: "منع", mAr: "حجز الشيء وحرّمه", mEn: "prevented, forbade" },
      { w: "مانع", mAr: "عائق يقف في الطريق", mEn: "an obstacle" },
      { w: "ناعم", mAr: "أملس وليّن الملمس", mEn: "soft, smooth" },
      { w: "نعم", mAr: "كلمة الموافقة والإيجاب", mEn: "yes" },
      { w: "لعن", mAr: "دعا بالطرد من رحمة الله", mEn: "cursed" },
      { w: "نعل", mAr: "حذاء خفيف مفتوح", mEn: "a sandal" },
      { w: "هان", mAr: "صار سهلًا أو ذلّ", mEn: "became easy" },
      { w: "هام", mAr: "مهمّ وضروري", mEn: "important" },
      { w: "هلا", mAr: "تحية ترحيب في كلامنا اليومي", mEn: "hello (everyday greeting)" },
      { w: "هرع", mAr: "أسرع إلى الشيء", mEn: "hastened" },
      { w: "منهل", mAr: "مكان ورود الماء والشرب منه", mEn: "a watering place" },
    ],
  },
  {
    id: "talib",
    titleAr: "حروف الطالب والعالم",
    titleEn: "Student & World Letters",
    levelAr: "صعبة",
    levelEn: "Hard",
    letters: ["ط", "ا", "ل", "ب", "ع", "م", "و", "ن"],
    seconds: 150,
    words: [
      { w: "طالب", mAr: "من يدرس ويتعلّم", mEn: "a student" },
      { w: "طالبون", mAr: "جمع طالب في حالة الرفع", mEn: "students (nominative)" },
      { w: "طابع", mAr: "ختم، أو صفة غالبة على الشخص", mEn: "a stamp / a character trait" },
      { w: "طالع", mAr: "صاعد، أو حظّ الإنسان", mEn: "rising / fortune" },
      { w: "طبع", mAr: "نشر الكتاب، أو خُلق الإنسان", mEn: "printed / nature" },
      { w: "طباع", mAr: "جمع طبع: أخلاق الناس وعاداتهم", mEn: "characters, natures" },
      { w: "طماع", mAr: "شديد الطمع لا يشبع", mEn: "greedy" },
      { w: "طمع", mAr: "حبّ الاستزادة بغير حق", mEn: "greed" },
      { w: "طعام", mAr: "ما نأكله", mEn: "food" },
      { w: "طلب", mAr: "سعى للحصول على شيء", mEn: "asked, requested" },
      { w: "بطل", mAr: "شجاع يتغلب على الصعاب", mEn: "a hero" },
      { w: "باطل", mAr: "غير صحيح ولا حقّ", mEn: "false, void" },
      { w: "طبل", mAr: "آلة إيقاع تُضرب باليد", mEn: "a drum" },
      { w: "طعن", mAr: "ضرب بحدّ السلاح، أو شكّك في الشيء", mEn: "stabbed / challenged" },
      { w: "طول", mAr: "امتداد الشيء من أوله لآخره", mEn: "length, height" },
      { w: "طال", mAr: "زاد طوله أو امتدّ وقته", mEn: "became long" },
      { w: "طلوع", mAr: "ظهور الشمس أو القمر", mEn: "rising (of the sun)" },
      { w: "مطلوب", mAr: "مرغوب فيه أو واجب فعله", mEn: "wanted, required" },
      { w: "مطلع", mAr: "بداية الشيء، أو مكان ظهوره", mEn: "the beginning, an outlook" },
      { w: "مطبوع", mAr: "منشور ومطبوع على الورق", mEn: "printed" },
      { w: "عالم", mAr: "الدنيا كلها، أو شخص كثير العلم", mEn: "the world / a scholar" },
      { w: "عالمون", mAr: "جمع عالم في حالة الرفع", mEn: "worlds (nominative)" },
      { w: "عامل", mAr: "من يعمل بيده في مهنة", mEn: "a worker" },
      { w: "عمال", mAr: "جمع عامل", mEn: "workers" },
      { w: "علم", mAr: "المعرفة، أو ما ندرسه", mEn: "science, knowledge" },
      { w: "عمل", mAr: "شغل أو فعل نقوم به", mEn: "work, a deed" },
      { w: "لعب", mAr: "اللعب واللهو، أو مارس اللعبة", mEn: "play / played" },
      { w: "لاعب", mAr: "من يمارس لعبة أو رياضة", mEn: "a player" },
      { w: "ملعب", mAr: "ساحة اللعب والرياضة", mEn: "a stadium, a playground" },
      { w: "ملعوب", mAr: "شيء لُعِب به أو أُتقن فعله", mEn: "played (thing)" },
      { w: "معلب", mAr: "محفوظ في علب معدنية", mEn: "canned" },
      { w: "معطوب", mAr: "تالف لا يعمل", mEn: "damaged, broken down" },
      { w: "بلع", mAr: "أنزل الطعام من فمه لحلقه", mEn: "swallowed" },
      { w: "بلعوم", mAr: "ممرّ الطعام والهواء خلف الفم", mEn: "the pharynx" },
      { w: "بنطال", mAr: "بنطلون: لباس الساقين", mEn: "trousers" },
      { w: "بطن", mAr: "جزء الجسم تحت الصدر", mEn: "the belly" },
      { w: "بان", mAr: "ظهر واتّضح", mEn: "appeared, became clear" },
      { w: "باع", mAr: "أعطى السلعة مقابل ثمن", mEn: "sold" },
      { w: "ناب", mAr: "سنّ طويل حاد بجانب الفم", mEn: "a tusk, a canine tooth" },
      { w: "نبع", mAr: "عين ماء تخرج من الأرض", mEn: "a spring (of water)" },
      { w: "منبع", mAr: "أصل الشيء ومصدره", mEn: "a source, an origin" },
      { w: "نال", mAr: "حصل على ما يريد", mEn: "obtained, achieved" },
      { w: "نعم", mAr: "كلمة الموافقة والإيجاب", mEn: "yes" },
      { w: "نوم", mAr: "راحة الجسم والعقل ليلًا", mEn: "sleep" },
      { w: "نوع", mAr: "صنف من الأشياء", mEn: "a type, a kind" },
      { w: "منع", mAr: "حجز الشيء وحرّمه", mEn: "prevented, forbade" },
      { w: "مانع", mAr: "عائق يقف في الطريق", mEn: "an obstacle" },
      { w: "ناعم", mAr: "أملس وليّن الملمس", mEn: "soft, smooth" },
      { w: "وطن", mAr: "بلد الإنسان الذي يعيش فيه ويحبه", mEn: "a homeland" },
      { w: "عون", mAr: "مساعدة ومدد", mEn: "help, support" },
      { w: "عطب", mAr: "تلف وفساد في الشيء", mEn: "damage, breakdown" },
      { w: "علب", mAr: "جمع علبة", mEn: "boxes, tins" },
      { w: "عال", mAr: "مرتفع ورفيع المقام", mEn: "high, supreme" },
      { w: "طاب", mAr: "صار طيّبًا وحسنًا", mEn: "became good" },
      { w: "طوع", mAr: "الانقياد برضا واختيار", mEn: "willing obedience" },
      { w: "لوم", mAr: "عتاب على خطأ", mEn: "blame" },
      { w: "لون", mAr: "صفة نميّز بها الأشياء كالأحمر والأزرق", mEn: "a colour" },
      { w: "بوم", mAr: "طيور ليلية كبيرة العيون", mEn: "owls" },
      { w: "أمل", mAr: "الرجاء وتوقّع الخير", mEn: "hope" },
      { w: "ألم", mAr: "وجع نشعر به", mEn: "pain" },
      { w: "مال", mAr: "النقود والممتلكات", mEn: "money, wealth" },
    ],
  },
  {
    id: "makhzan",
    titleAr: "حروف المخزن والكنز",
    titleEn: "Store & Treasure Letters",
    levelAr: "صعبة",
    levelEn: "Hard",
    letters: ["م", "ك", "ت", "ب", "خ", "ز", "ن", "ا"],
    seconds: 150,
    words: [
      { w: "مكتب", mAr: "مكان العمل أو طاولة الدراسة", mEn: "an office / a desk" },
      { w: "مكاتب", mAr: "جمع مكتب", mEn: "offices" },
      { w: "متزن", mAr: "معتدل ثابت لا يميل", mEn: "balanced, steady" },
      { w: "مكتنز", mAr: "ممتلئ ومحفوظ بعناية", mEn: "well-stored, compact" },
      { w: "مكنز", mAr: "مكان يُحفظ فيه الكنز", mEn: "a treasure store" },
      { w: "منكب", mAr: "الكتف ومجتمع الرأس مع الذراع", mEn: "the shoulder" },
      { w: "منتخب", mAr: "فريق مختار، أو شخص فاز بالانتخاب", mEn: "a national team / elected" },
      { w: "منبت", mAr: "أصل الشيء ومكان نشأته", mEn: "origin, place of growth" },
      { w: "مخبز", mAr: "مكان صنع الخبز وبيعه", mEn: "a bakery" },
      { w: "مخزن", mAr: "مكان حفظ البضائع", mEn: "a store, a warehouse" },
      { w: "مخازن", mAr: "جمع مخزن", mEn: "stores, warehouses" },
      { w: "كتاب", mAr: "ما نقرأ فيه القصص والدروس", mEn: "a book" },
      { w: "كاتب", mAr: "من يؤلّف الكتب والقصص", mEn: "a writer" },
      { w: "كتب", mAr: "جمع كتاب", mEn: "books" },
      { w: "كتم", mAr: "أخفى السرّ ولم يبح به", mEn: "concealed, kept secret" },
      { w: "كتمان", mAr: "إخفاء السرّ وحفظه", mEn: "secrecy, concealment" },
      { w: "كنز", mAr: "مال أو ذهب مدفون أو محفوظ", mEn: "a treasure" },
      { w: "خبز", mAr: "طعام أساسي من الدقيق المخبوز", mEn: "bread" },
      { w: "خباز", mAr: "من يصنع الخبز", mEn: "a baker" },
      { w: "ختم", mAr: "وضع الخاتم، أو أنهى الشيء", mEn: "sealed / concluded" },
      { w: "خاتم", mAr: "حلية تُلبس في الإصبع، أو أداة الختم", mEn: "a ring / a seal" },
      { w: "خزن", mAr: "حفظ الشيء في مخزن", mEn: "stored" },
      { w: "خزان", mAr: "وعاء كبير لحفظ الماء أو الوقود", mEn: "a tank, a reservoir" },
      { w: "خاب", mAr: "لم يتحقق أمله", mEn: "was disappointed" },
      { w: "خمن", mAr: "ظنّ وحاول تقدير الشيء", mEn: "guessed" },
      { w: "زمن", mAr: "الوقت والعصر", mEn: "time, an era" },
      { w: "زكام", mAr: "مرض خفيف يصيب الأنف", mEn: "a cold (illness)" },
      { w: "زخم", mAr: "قوة اندفاع وحركة", mEn: "momentum" },
      { w: "نكت", mAr: "جمع نكتة: كلام مضحك قصير", mEn: "jokes" },
      { w: "تنك", mAr: "أوعية من الصفيح المعدني", mEn: "tin cans" },
      { w: "بنك", mAr: "مصرف تُحفظ فيه النقود", mEn: "a bank" },
      { w: "متن", mAr: "نصّ الكتاب الأصلي دون الشرح", mEn: "the main text" },
      { w: "تمكن", mAr: "قدر على الشيء وأتقنه", mEn: "was able, mastered" },
      { w: "أمكن", mAr: "صار ممكنًا ومتاحًا", mEn: "became possible" },
      { w: "أبكم", mAr: "من لا يستطيع الكلام", mEn: "mute" },
      { w: "بكم", mAr: "جمع أبكم", mEn: "mute people" },
      { w: "آمن", mAr: "صدّق واطمأنّ وسَلِم، والأمن هو السلامة", mEn: "believed and was safe" },
      { w: "نما", mAr: "كبر وزاد", mEn: "grew" },
      { w: "نبات", mAr: "ما ينبت من الأرض من زرع وشجر", mEn: "plants, vegetation" },
      { w: "نابت", mAr: "ناشئ وطالع من الأرض", mEn: "sprouting" },
      { w: "مات", mAr: "فارق الحياة", mEn: "died" },
      { w: "بات", mAr: "قضى الليل في مكان", mEn: "spent the night" },
      { w: "تاب", mAr: "ندم ورجع عن ذنبه", mEn: "repented" },
      { w: "باز", mAr: "طائر جارح سريع يستخدم في الصيد", mEn: "a falcon" },
      { w: "كان", mAr: "فعل يدل على الوجود في الماضي", mEn: "was" },
      { w: "كامن", mAr: "مختبئ وغير ظاهر", mEn: "latent, hidden" },
      { w: "مازن", mAr: "اسم علم مذكر", mEn: "Mazen (a name)" },
    ],
  },
];
