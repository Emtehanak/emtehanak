// الخط الزمني التاريخي التفاعلي — built-in curriculum reference data
// (Egyptian social-studies curriculum): the great events of Egypt's
// civilisations and eras, in true chronological order from the
// unification of the Two Lands (c. 3100 BC) to the January 2011
// revolution. Every event carries a short account, a memorable fact
// and one quick question. Nothing here is fetched; dates are the
// standard ones taught in school history books.

export type EraId = "pharaonic" | "greco" | "islamic" | "modern";

export interface Era {
  id: EraId;
  nameAr: string;
  nameEn: string;
  spanAr: string;
  spanEn: string;
  color: string;
}

export const ERAS: Era[] = [
  { id: "pharaonic", nameAr: "مصر الفرعونية", nameEn: "Pharaonic Egypt", spanAr: "من 3100 ق.م إلى 332 ق.م", spanEn: "3100 BC – 332 BC", color: "#b97e10" },
  { id: "greco", nameAr: "العصر اليوناني والروماني", nameEn: "Greek & Roman Era", spanAr: "من 332 ق.م إلى 641 م", spanEn: "332 BC – AD 641", color: "#2e7d9a" },
  { id: "islamic", nameAr: "العصر الإسلامي", nameEn: "The Islamic Era", spanAr: "من 641 م إلى 1517 م", spanEn: "AD 641 – 1517", color: "#0e6b5c" },
  { id: "modern", nameAr: "مصر الحديثة والمعاصرة", nameEn: "Modern & Contemporary Egypt", spanAr: "من 1798 م حتى اليوم", spanEn: "AD 1798 – today", color: "#b4502d" },
];

export interface TimelineEvent {
  id: string;
  era: EraId;
  // Signed year for sorting: negative = BC. `circa` marks the
  // approximate ancient dates (shown as «حوالي» / "c.").
  year: number;
  circa?: boolean;
  titleAr: string;
  titleEn: string;
  infoAr: string;
  infoEn: string;
  factAr: string;
  factEn: string;
  qAr: string;
  qEn: string;
  optionsAr: string[];
  optionsEn: string[];
  answer: number;
}

export const TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: "narmer", era: "pharaonic", year: -3100, circa: true,
    titleAr: "توحيد قطرَي مصر", titleEn: "The Unification of the Two Lands",
    infoAr: "وحّد الملك مينا (نارمر) مملكتَي الشمال والجنوب في دولة واحدة عاصمتها منف، فبدأت أول دولة مركزية في التاريخ وأولى الأسر الفرعونية. واتخذ الملك التاج المزدوج رمزاً لوحدة البلاد.",
    infoEn: "King Menes (Narmer) united the kingdoms of the North and the South into one state with its capital at Memphis, beginning the first centralised state in history and the first pharaonic dynasty. The king wore the Double Crown as a symbol of the united land.",
    factAr: "لوحة نارمر الشهيرة في المتحف المصري تحكي قصة التوحيد بالصور.",
    factEn: "The famous Narmer Palette in the Egyptian Museum tells the unification story in pictures.",
    qAr: "من هو الملك الذي وحّد قطرَي مصر؟", qEn: "Which king united the Two Lands of Egypt?",
    optionsAr: ["الملك خوفو", "الملك مينا (نارمر)", "رمسيس الثاني", "تحتمس الثالث"],
    optionsEn: ["King Khufu", "King Menes (Narmer)", "Ramses II", "Thutmose III"],
    answer: 1,
  },
  {
    id: "khufu", era: "pharaonic", year: -2560, circa: true,
    titleAr: "بناء الهرم الأكبر بالجيزة", titleEn: "Building the Great Pyramid of Giza",
    infoAr: "بنى الملك خوفو الهرم الأكبر على هضبة الجيزة ليكون مقبرته الملكية، ضمن مجموعة أهرامات الجيزة الثلاثة (خوفو وخفرع ومنقرع) وبجوارها تمثال أبو الهول.",
    infoEn: "King Khufu built the Great Pyramid on the Giza plateau as his royal tomb, part of the three Giza pyramids (Khufu, Khafre and Menkaure) with the Sphinx beside them.",
    factAr: "الهرم الأكبر ظل أطول بناء شيّده الإنسان في العالم أكثر من 3800 سنة، وهو آخر عجائب الدنيا السبع الباقية.",
    factEn: "The Great Pyramid stayed the tallest human-made structure on Earth for over 3,800 years — and it is the last surviving wonder of the ancient world.",
    qAr: "كم ظل الهرم الأكبر أطول بناء في العالم؟", qEn: "For how long was the Great Pyramid the world's tallest structure?",
    optionsAr: ["حوالي 500 سنة", "حوالي 1000 سنة", "أكثر من 3800 سنة", "حوالي 200 سنة"],
    optionsEn: ["About 500 years", "About 1,000 years", "Over 3,800 years", "About 200 years"],
    answer: 2,
  },
  {
    id: "megiddo", era: "pharaonic", year: -1457, circa: true,
    titleAr: "معركة مجدو — تحتمس الثالث", titleEn: "The Battle of Megiddo — Thutmose III",
    infoAr: "قاد الملك المحارب تحتمس الثالث الجيش المصري في معركة مجدو بفلسطين ضد تحالف ملوك الشام، وانتصر فبسط نفوذ مصر حتى الفرات، وأسس أول إمبراطورية مصرية في التاريخ.",
    infoEn: "The warrior king Thutmose III led Egypt's army at Megiddo in Palestine against a coalition of Levantine kings and won, extending Egypt's power to the Euphrates and founding the first Egyptian empire in history.",
    factAr: "معركة مجدو تُعد أول معركة في التاريخ تُسجَّل أحداثها بالتفصيل، منقوشة على جدران معبد الكرنك.",
    factEn: "Megiddo is the first battle in history whose events were recorded in detail — carved on the walls of Karnak Temple.",
    qAr: "ما أهمية معركة مجدو في التاريخ؟", qEn: "Why is the Battle of Megiddo famous?",
    optionsAr: ["أول معركة تُسجَّل أحداثها بالتفصيل", "أول معركة بحرية", "آخر معركة فرعونية", "وقعت داخل مصر"],
    optionsEn: ["The first battle recorded in detail", "The first naval battle", "The last pharaonic battle", "It happened inside Egypt"],
    answer: 0,
  },
  {
    id: "kadesh", era: "pharaonic", year: -1274, circa: true,
    titleAr: "معركة قادش وأول معاهدة سلام", titleEn: "Kadesh & the First Peace Treaty",
    infoAr: "واجه رمسيس الثاني الحيثيين في معركة قادش بسوريا، وانتهى الصراع بين القوتين بأقدم معاهدة سلام مكتوبة عرفها التاريخ، نُقشت نصوصها على جدران الكرنك.",
    infoEn: "Ramses II faced the Hittites at the Battle of Kadesh in Syria; the struggle between the two powers ended with the earliest written peace treaty known to history, its text carved at Karnak.",
    factAr: "نسخة من معاهدة قادش معروضة اليوم في مقر الأمم المتحدة بنيويورك رمزاً للسلام.",
    factEn: "A copy of the Kadesh treaty is displayed today at the UN headquarters in New York as a symbol of peace.",
    qAr: "بمَ انتهى الصراع بين رمسيس الثاني والحيثيين؟", qEn: "How did the struggle between Ramses II and the Hittites end?",
    optionsAr: ["باحتلال مصر للحيثيين", "بأقدم معاهدة سلام مكتوبة", "بمعركة بحرية", "بانسحاب الطرفين دون اتفاق"],
    optionsEn: ["Egypt occupied the Hittites", "With the earliest written peace treaty", "With a naval battle", "Both sides withdrew with no agreement"],
    answer: 1,
  },
  {
    id: "alexandria", era: "greco", year: -331,
    titleAr: "تأسيس مدينة الإسكندرية", titleEn: "Founding the City of Alexandria",
    infoAr: "دخل الإسكندر الأكبر مصر فاستقبله المصريون مخلّصاً من حكم الفرس، وأسس مدينة الإسكندرية على ساحل البحر المتوسط فصارت عاصمة مصر ومركزاً عالمياً للعلم والثقافة في عصر البطالمة.",
    infoEn: "Alexander the Great entered Egypt and was welcomed as a liberator from Persian rule. He founded Alexandria on the Mediterranean coast, and it became Egypt's capital and a world centre of learning and culture under the Ptolemies.",
    factAr: "منارة الإسكندرية القديمة كانت إحدى عجائب الدنيا السبع، ومكتبتها القديمة أشهر مكتبات العالم القديم.",
    factEn: "The ancient Lighthouse of Alexandria was one of the Seven Wonders, and its Great Library was the most famous library of the ancient world.",
    qAr: "من أسس مدينة الإسكندرية؟", qEn: "Who founded the city of Alexandria?",
    optionsAr: ["بطليموس الأول", "الإسكندر الأكبر", "يوليوس قيصر", "عمرو بن العاص"],
    optionsEn: ["Ptolemy I", "Alexander the Great", "Julius Caesar", "Amr ibn al-As"],
    answer: 1,
  },
  {
    id: "rosetta-decree", era: "greco", year: -196,
    titleAr: "مرسوم حجر رشيد", titleEn: "The Rosetta Stone Decree",
    infoAr: "نُقش مرسوم ملكي للملك بطليموس الخامس على حجر من الجرانيت بثلاث كتابات: الهيروغليفية والديموطيقية واليونانية. وبعد قرون صار هذا الحجر هو مفتاح فك رموز الكتابة الهيروغليفية.",
    infoEn: "A royal decree of King Ptolemy V was carved on a granite stone in three scripts: hieroglyphic, demotic and Greek. Centuries later this stone became the key to deciphering hieroglyphs.",
    factAr: "فكّ شامبليون رموز الهيروغليفية سنة 1822 معتمداً على حجر رشيد، فوُلد علم المصريات.",
    factEn: "Champollion deciphered hieroglyphs in 1822 using the Rosetta Stone — and Egyptology was born.",
    qAr: "كم كتابة نُقشت على حجر رشيد؟", qEn: "How many scripts were carved on the Rosetta Stone?",
    optionsAr: ["كتابة واحدة", "كتابتان", "ثلاث كتابات", "أربع كتابات"],
    optionsEn: ["One script", "Two scripts", "Three scripts", "Four scripts"],
    answer: 2,
  },
  {
    id: "cleopatra", era: "greco", year: -30,
    titleAr: "نهاية عصر البطالمة", titleEn: "The End of the Ptolemaic Era",
    infoAr: "بهزيمة كليوباترا السابعة وأنطونيوس أمام أوكتافيوس الروماني انتهى حكم البطالمة لمصر، وصارت مصر ولاية تابعة للإمبراطورية الرومانية ومخزن غلالها.",
    infoEn: "With the defeat of Cleopatra VII and Mark Antony by the Roman Octavian, Ptolemaic rule over Egypt ended, and Egypt became a province of the Roman Empire — its granary.",
    factAr: "كليوباترا السابعة آخر حكام البطالمة، وكانت تتحدث بالمصرية القديمة، وهو ما لم يفعله ملوك البطالمة قبلها.",
    factEn: "Cleopatra VII was the last Ptolemaic ruler, and she spoke ancient Egyptian — something no Ptolemaic king before her had done.",
    qAr: "ماذا حدث لمصر بعد وفاة كليوباترا السابعة؟", qEn: "What happened to Egypt after Cleopatra VII's death?",
    optionsAr: ["استقلت عن روما", "صارت ولاية رومانية", "حكمها الفرس", "توحدت مع سوريا"],
    optionsEn: ["It broke away from Rome", "It became a Roman province", "Persia ruled it", "It united with Syria"],
    answer: 1,
  },
  {
    id: "hijra", era: "islamic", year: 622,
    titleAr: "الهجرة النبوية", titleEn: "The Prophet's Hijra",
    infoAr: "هاجر النبي محمد ﷺ من مكة إلى المدينة المنورة، فتأسست أول دولة للمسلمين، وصارت الهجرة بداية التقويم الهجري الذي يؤرّخ به المسلمون حتى اليوم.",
    infoEn: "The Prophet Muhammad ﷺ migrated from Mecca to Medina, where the first Muslim state was founded. The Hijra became the starting point of the Islamic (Hijri) calendar used to this day.",
    factAr: "السنة الهجرية قمرية، وهي أقصر من السنة الميلادية بحوالي 11 يوماً.",
    factEn: "The Hijri year is lunar — about 11 days shorter than the solar year.",
    qAr: "ما بداية التقويم الهجري؟", qEn: "What marks the start of the Hijri calendar?",
    optionsAr: ["ميلاد النبي ﷺ", "الهجرة النبوية إلى المدينة", "فتح مكة", "بناء المسجد النبوي"],
    optionsEn: ["The Prophet's birth ﷺ", "The Hijra to Medina", "The conquest of Mecca", "Building the Prophet's Mosque"],
    answer: 1,
  },
  {
    id: "fustat", era: "islamic", year: 641,
    titleAr: "الفتح الإسلامي لمصر وتأسيس الفسطاط", titleEn: "The Islamic Entry into Egypt & Fustat",
    infoAr: "دخل عمرو بن العاص مصر وفتح حصن بابليون، ثم أسس مدينة الفسطاط أول عاصمة إسلامية لمصر، وبنى فيها جامعه المعروف بجامع عمرو بن العاص، أول مسجد في مصر وأفريقيا.",
    infoEn: "Amr ibn al-As entered Egypt and took the Babylon Fortress, then founded Fustat, Egypt's first Islamic capital, and built his mosque there — the Mosque of Amr ibn al-As, the first mosque in Egypt and Africa.",
    factAr: "اسم «الفسطاط» مأخوذ من خيمة عمرو بن العاص التي نُصبت في موضع المدينة.",
    factEn: "The name 'Fustat' comes from Amr ibn al-As's tent (fustat), pitched on the site of the city.",
    qAr: "ما أول عاصمة إسلامية لمصر؟", qEn: "What was Egypt's first Islamic capital?",
    optionsAr: ["القاهرة", "الإسكندرية", "الفسطاط", "القطائع"],
    optionsEn: ["Cairo", "Alexandria", "Fustat", "Al-Qata'i"],
    answer: 2,
  },
  {
    id: "cairo-founded", era: "islamic", year: 969,
    titleAr: "تأسيس القاهرة وبناء الأزهر", titleEn: "Founding Cairo & Al-Azhar",
    infoAr: "أسس القائد جوهر الصقلي مدينة القاهرة بأمر الخليفة الفاطمي المعز لدين الله لتكون عاصمة الدولة الفاطمية، ثم بُني الجامع الأزهر فصار منارة للعلم عبر العصور.",
    infoEn: "The commander Jawhar al-Siqilli founded Cairo by order of the Fatimid caliph al-Mu'izz li-Din Allah as the capital of the Fatimid state. Al-Azhar Mosque was then built, becoming a beacon of learning across the ages.",
    factAr: "سُميت القاهرة بهذا الاسم نسبة إلى كوكب المريخ «القاهر» الذي ظهر وقت التأسيس، وقيل لأنه تقهر من يقصدها.",
    factEn: "Cairo was named after the planet Mars, 'al-Qahir' (the Victorious), which was rising when the city was founded — and it was said to conquer whoever came against it.",
    qAr: "من أسس مدينة القاهرة؟", qEn: "Who founded the city of Cairo?",
    optionsAr: ["عمرو بن العاص", "جوهر الصقلي", "صلاح الدين الأيوبي", "قطز"],
    optionsEn: ["Amr ibn al-As", "Jawhar al-Siqilli", "Saladin", "Qutuz"],
    answer: 1,
  },
  {
    id: "hattin", era: "islamic", year: 1187,
    titleAr: "حطين واسترداد القدس", titleEn: "Hattin & the Recovery of Jerusalem",
    infoAr: "وحّد صلاح الدين الأيوبي مصر والشام، ثم هزم الصليبيين في معركة حطين واسترد مدينة القدس بعد احتلال دام 88 سنة، فدخلها دون إراقة دماء أهلها.",
    infoEn: "Saladin united Egypt and the Levant, then defeated the Crusaders at the Battle of Hattin and recovered Jerusalem after 88 years of occupation — entering it without shedding its people's blood.",
    factAr: "عامل صلاح الدين أهل القدس بالعفو والتسامح، فاحترمه حتى خصومه في أوروبا وذكروه بالفروسية.",
    factEn: "Saladin treated Jerusalem's people with pardon and tolerance, and even his European opponents respected him for his chivalry.",
    qAr: "كم سنة ظلت القدس تحت الاحتلال الصليبي قبل أن يستردها صلاح الدين؟", qEn: "How many years was Jerusalem under Crusader occupation before Saladin recovered it?",
    optionsAr: ["20 سنة", "50 سنة", "88 سنة", "120 سنة"],
    optionsEn: ["20 years", "50 years", "88 years", "120 years"],
    answer: 2,
  },
  {
    id: "mansoura", era: "islamic", year: 1250,
    titleAr: "معركة المنصورة وأسر لويس التاسع", titleEn: "Mansoura & the Capture of Louis IX",
    infoAr: "تصدّت مصر للحملة الصليبية السابعة بقيادة لويس التاسع ملك فرنسا، فهُزم الصليبيون عند المنصورة وفارسكور ووُقع الملك نفسه أسيراً في دار ابن لقمان حتى افتدى نفسه ورحل.",
    infoEn: "Egypt stood against the Seventh Crusade led by Louis IX of France. The Crusaders were defeated at Mansoura and Fariskur, and the king himself was captured and held in the house of Ibn Luqman until he ransomed himself and left.",
    factAr: "دار ابن لقمان بالمنصورة التي أُسر فيها لويس التاسع ما زالت موجودة ومتحفاً حتى اليوم.",
    factEn: "The house of Ibn Luqman in Mansoura, where Louis IX was held captive, still stands as a museum today.",
    qAr: "أين أُسر لويس التاسع ملك فرنسا؟", qEn: "Where was Louis IX of France held captive?",
    optionsAr: ["قلعة القاهرة", "دار ابن لقمان بالمنصورة", "حصن بابليون", "مدينة دمياط"],
    optionsEn: ["Cairo Citadel", "The house of Ibn Luqman in Mansoura", "Babylon Fortress", "The city of Damietta"],
    answer: 1,
  },
  {
    id: "ain-jalut", era: "islamic", year: 1260,
    titleAr: "معركة عين جالوت", titleEn: "The Battle of Ain Jalut",
    infoAr: "زحف المغول على الشام بعد سقوط بغداد، فخرج لهم الجيش المصري بقيادة السلطان قطز والظاهر بيبرس، وانتصر عليهم في عين جالوت بفلسطين، فتوقف الزحف المغولي عند هذا الحد.",
    infoEn: "After Baghdad fell, the Mongols advanced on the Levant. Egypt's army, led by Sultan Qutuz and al-Zahir Baybars, marched out and defeated them at Ain Jalut in Palestine — and the Mongol advance stopped there.",
    factAr: "صاح قطز في المعركة صيحته الشهيرة «وا إسلاماه» فحمّس الجنود وشدّ عزيمتهم.",
    factEn: "Qutuz's famous cry in the battle — 'Wa Islamah!' — fired up his soldiers and steeled their resolve.",
    qAr: "من قاد الجيش المصري في معركة عين جالوت؟", qEn: "Who led Egypt's army at Ain Jalut?",
    optionsAr: ["صلاح الدين الأيوبي", "السلطان قطز والظاهر بيبرس", "عمرو بن العاص", "إبراهيم باشا"],
    optionsEn: ["Saladin", "Sultan Qutuz and al-Zahir Baybars", "Amr ibn al-As", "Ibrahim Pasha"],
    answer: 1,
  },
  {
    id: "ottoman-egypt", era: "islamic", year: 1517,
    titleAr: "مصر تدخل الحكم العثماني", titleEn: "Egypt Enters Ottoman Rule",
    infoAr: "هزم السلطان العثماني سليم الأول المماليك في معركة الريدانية ودخل القاهرة، فصارت مصر ولاية عثمانية يحكمها والٍ من إسطنبول، واستمر ذلك قرابة ثلاثة قرون.",
    infoEn: "The Ottoman Sultan Selim I defeated the Mamluks at the Battle of al-Ridaniya and entered Cairo. Egypt became an Ottoman province governed by a wali from Istanbul, and so it remained for nearly three centuries.",
    factAr: "نُقلت الخلافة الإسلامية من القاهرة إلى إسطنبول بعد دخول سليم الأول مصر.",
    factEn: "After Selim I entered Egypt, the Islamic caliphate moved from Cairo to Istanbul.",
    qAr: "في أي معركة دخلت مصر الحكم العثماني؟", qEn: "At which battle did Egypt enter Ottoman rule?",
    optionsAr: ["عين جالوت", "حطين", "الريدانية", "التل الكبير"],
    optionsEn: ["Ain Jalut", "Hattin", "Al-Ridaniya", "Tel el-Kebir"],
    answer: 2,
  },
  {
    id: "french-campaign", era: "modern", year: 1798,
    titleAr: "الحملة الفرنسية على مصر", titleEn: "The French Campaign in Egypt",
    infoAr: "وصل نابليون بونابرت بأسطوله إلى الإسكندرية ودخل القاهرة، لكن المقاومة المصرية وثورة القاهرة وثورة الصعيد أرهقت الحملة، ودمر الإنجليز أسطوله في أبي قير، فرحلت الحملة بعد ثلاث سنوات.",
    infoEn: "Napoleon Bonaparte arrived with his fleet at Alexandria and entered Cairo, but Egyptian resistance — the Cairo revolts and the Upper Egypt uprising — exhausted the campaign, the British destroyed his fleet at Abu Qir, and the campaign left after three years.",
    factAr: "أثناء الحملة عثر جنود فرنسيون على حجر رشيد سنة 1799، وجاء مع الحملة علماء وثّقوا آثار مصر في كتاب «وصف مصر».",
    factEn: "During the campaign, French soldiers found the Rosetta Stone in 1799, and the scholars who came with it documented Egypt's monuments in the book 'Description of Egypt'.",
    qAr: "كم سنة استمرت الحملة الفرنسية على مصر؟", qEn: "How long did the French campaign in Egypt last?",
    optionsAr: ["سنة واحدة", "ثلاث سنوات", "عشر سنوات", "عشرون سنة"],
    optionsEn: ["One year", "Three years", "Ten years", "Twenty years"],
    answer: 1,
  },
  {
    id: "muhammad-ali", era: "modern", year: 1805,
    titleAr: "محمد علي يبني الدولة الحديثة", titleEn: "Muhammad Ali Builds the Modern State",
    infoAr: "اختار الشعب والعلماء محمد علي والياً على مصر، فبنى دولة حديثة: جيش نظامي وأسطول، ومدارس عليا ومصانع، وبعثات علمية إلى أوروبا، ومدّ نفوذ مصر إلى الشام والسودان والحجاز.",
    infoEn: "The people and scholars chose Muhammad Ali as wali of Egypt. He built a modern state: a regular army and fleet, higher schools and factories, study missions to Europe, and extended Egypt's reach to the Levant, Sudan and the Hijaz.",
    factAr: "يُلقَّب محمد علي بـ«مؤسس مصر الحديثة»، وما زالت قلعته ومسجده من معالم القاهرة الشهيرة.",
    factEn: "Muhammad Ali is known as the 'Founder of Modern Egypt'; his citadel and mosque are still landmarks of Cairo.",
    qAr: "بمَ يُلقَّب محمد علي؟", qEn: "What is Muhammad Ali known as?",
    optionsAr: ["محرر القدس", "مؤسس مصر الحديثة", "باني السد العالي", "قائد ثورة 1919"],
    optionsEn: ["Liberator of Jerusalem", "Founder of Modern Egypt", "Builder of the High Dam", "Leader of the 1919 Revolution"],
    answer: 1,
  },
  {
    id: "suez-canal", era: "modern", year: 1869,
    titleAr: "افتتاح قناة السويس", titleEn: "The Opening of the Suez Canal",
    infoAr: "افتتح الخديوي إسماعيل قناة السويس للملاحة العالمية في احتفال كبير حضره ملوك أوروبا، فربطت القناة البحر المتوسط بالبحر الأحمر واختصرت طريق التجارة بين الشرق والغرب.",
    infoEn: "Khedive Ismail opened the Suez Canal to world navigation in a grand ceremony attended by Europe's monarchs. The canal linked the Mediterranean to the Red Sea and shortened the trade route between East and West.",
    factAr: "حفر القناة مئات الآلاف من الفلاحين المصريين بالمعاول والمقاطف، وطولها حوالي 193 كيلومتراً.",
    factEn: "Hundreds of thousands of Egyptian fellahin dug the canal with picks and baskets; it is about 193 kilometres long.",
    qAr: "أي بحرين تربطهما قناة السويس؟", qEn: "Which two seas does the Suez Canal connect?",
    optionsAr: ["المتوسط والأسود", "المتوسط والأحمر", "الأحمر والعربي", "المتوسط والأطلسي"],
    optionsEn: ["The Mediterranean and the Black Sea", "The Mediterranean and the Red Sea", "The Red Sea and the Arabian Sea", "The Mediterranean and the Atlantic"],
    answer: 1,
  },
  {
    id: "british-occupation", era: "modern", year: 1882,
    titleAr: "ثورة عرابي والاحتلال البريطاني", titleEn: "The Urabi Revolt & British Occupation",
    infoAr: "قاد أحمد عرابي حركة وطنية تطالب بالحرية والمساواة في الجيش والحكم، فتدخلت بريطانيا عسكرياً، وهُزم الجيش المصري في التل الكبير، وبدأ الاحتلال البريطاني لمصر الذي استمر أكثر من سبعين سنة.",
    infoEn: "Ahmed Urabi led a national movement demanding freedom and equality in the army and government. Britain intervened militarily, Egypt's army was defeated at Tel el-Kebir, and the British occupation of Egypt began — lasting more than seventy years.",
    factAr: "قال عرابي كلمته الشهيرة للخديوي: «لقد خلقنا الله أحراراً ولم يخلقنا تراثاً ولا عقاراً».",
    factEn: "Urabi's famous words to the Khedive: 'God created us free; He did not create us an inheritance or a property.'",
    qAr: "من قاد الثورة العرابية؟", qEn: "Who led the Urabi revolt?",
    optionsAr: ["سعد زغلول", "أحمد عرابي", "مصطفى كامل", "محمد فريد"],
    optionsEn: ["Saad Zaghloul", "Ahmed Urabi", "Mustafa Kamel", "Muhammad Farid"],
    answer: 1,
  },
  {
    id: "revolution-1919", era: "modern", year: 1919,
    titleAr: "ثورة 1919", titleEn: "The 1919 Revolution",
    infoAr: "طالب سعد زغلول ورفاقه بريطانيا بالسماح لهم بعرض قضية استقلال مصر، فنفتهم السلطات إلى مالطا، فاشتعلت ثورة شعبية في كل مصر شاركت فيها النساء لأول مرة، واضطرت بريطانيا للإفراج عنهم.",
    infoEn: "Saad Zaghloul and his companions asked Britain to let them present Egypt's case for independence. The authorities exiled them to Malta, and a popular revolution erupted across Egypt — women taking part for the first time — until Britain was forced to release them.",
    factAr: "رفع المتظاهرون الهلال مع الصليب شعاراً للوحدة الوطنية، وصارت ثورة 1919 رمزاً لوحدة الشعب المصري.",
    factEn: "Demonstrators raised the crescent with the cross as a symbol of national unity, and the 1919 Revolution became an emblem of Egypt's united people.",
    qAr: "أين نُفي سعد زغلول فاشتعلت ثورة 1919؟", qEn: "Where was Saad Zaghloul exiled, sparking the 1919 Revolution?",
    optionsAr: ["جزيرة مالطا", "الهند", "لندن", "سيشل فقط"],
    optionsEn: ["The island of Malta", "India", "London", "Only the Seychelles"],
    answer: 0,
  },
  {
    id: "tutankhamun", era: "modern", year: 1922,
    titleAr: "اكتشاف مقبرة توت عنخ آمون", titleEn: "Discovering Tutankhamun's Tomb",
    infoAr: "اكتشف عالم الآثار هوارد كارتر مقبرة الملك الشاب توت عنخ آمون في وادي الملوك كاملة بكنوزها، فكان أعظم اكتشاف أثري في القرن العشرين، ولفت أنظار العالم كله إلى آثار مصر.",
    infoEn: "Archaeologist Howard Carter discovered the tomb of the young king Tutankhamun in the Valley of the Kings, complete with its treasures — the greatest archaeological discovery of the twentieth century, drawing the whole world's eyes to Egypt's monuments.",
    factAr: "القناع الذهبي لتوت عنخ آمون من أشهر كنوز العالم، ومقبرته هي المقبرة الملكية الوحيدة التي وُجدت شبه كاملة.",
    factEn: "Tutankhamun's golden mask is among the world's most famous treasures, and his tomb is the only royal tomb found nearly intact.",
    qAr: "من اكتشف مقبرة توت عنخ آمون؟", qEn: "Who discovered Tutankhamun's tomb?",
    optionsAr: ["شامبليون", "هوارد كارتر", "جوهر الصقلي", "نابليون"],
    optionsEn: ["Champollion", "Howard Carter", "Jawhar al-Siqilli", "Napoleon"],
    answer: 1,
  },
  {
    id: "july-1952", era: "modern", year: 1952,
    titleAr: "ثورة 23 يوليو 1952", titleEn: "The July 23, 1952 Revolution",
    infoAr: "قام الضباط الأحرار بقيادة جمال عبد الناصر بثورة 23 يوليو، فانتهى الحكم الملكي وأُعلنت الجمهورية، وبدأت إصلاحات كبرى منها الإصلاح الزراعي وبناء السد العالي وجلاء القوات البريطانية.",
    infoEn: "The Free Officers, led by Gamal Abdel Nasser, carried out the July 23 revolution: the monarchy ended, the republic was declared, and major reforms began — land reform, building the High Dam, and the evacuation of British forces.",
    factAr: "السد العالي في أسوان (1970) حمى مصر من الفيضانات والجفاف ويولّد الكهرباء حتى اليوم.",
    factEn: "The High Dam at Aswan (1970) protected Egypt from floods and drought and still generates electricity today.",
    qAr: "ماذا أنهت ثورة 23 يوليو 1952؟", qEn: "What did the July 23, 1952 revolution end?",
    optionsAr: ["الاحتلال الروماني", "الحكم الملكي وإعلان الجمهورية", "حكم المماليك", "الحملة الفرنسية"],
    optionsEn: ["The Roman occupation", "The monarchy — the republic was declared", "Mamluk rule", "The French campaign"],
    answer: 1,
  },
  {
    id: "suez-1956", era: "modern", year: 1956,
    titleAr: "تأميم قناة السويس والعدوان الثلاثي", titleEn: "Nationalising the Canal & the Tripartite Aggression",
    infoAr: "أعلن الرئيس جمال عبد الناصر تأميم قناة السويس لتعود ملكيتها للمصريين، فشنّت بريطانيا وفرنسا وإسرائيل العدوان الثلاثي على مصر، لكن صمود الشعب خاصة في بورسعيد والمقاومة الدولية أجبرت المعتدين على الانسحاب.",
    infoEn: "President Gamal Abdel Nasser announced the nationalisation of the Suez Canal, returning its ownership to Egyptians. Britain, France and Israel launched the Tripartite Aggression on Egypt, but the people's steadfastness — above all in Port Said — and international pressure forced the aggressors to withdraw.",
    factAr: "صارت مدينة بورسعيد رمزاً للمقاومة الشعبية، ويُحتفل بعيد النصر في 23 ديسمبر ذكرى جلاء المعتدين عنها.",
    factEn: "Port Said became a symbol of popular resistance, and Victory Day is celebrated on December 23, marking the aggressors' evacuation of the city.",
    qAr: "لماذا وقع العدوان الثلاثي على مصر سنة 1956؟", qEn: "Why did the Tripartite Aggression hit Egypt in 1956?",
    optionsAr: ["بسبب تأميم قناة السويس", "بسبب بناء الأهرامات", "بسبب اكتشاف البترول", "بسبب حرب 1919"],
    optionsEn: ["Because the Suez Canal was nationalised", "Because the pyramids were built", "Because oil was discovered", "Because of the 1919 events"],
    answer: 0,
  },
  {
    id: "october-1973", era: "modern", year: 1973,
    titleAr: "حرب أكتوبر وعبور القناة", titleEn: "The October War & Crossing the Canal",
    infoAr: "في السادس من أكتوبر عبر الجيش المصري قناة السويس وحطّم خط بارليف واسترد أرض سيناء، بقيادة الرئيس محمد أنور السادات، فكانت الحرب بداية طريق استرداد الأرض والسلام.",
    infoEn: "On October 6, Egypt's army crossed the Suez Canal, broke the Bar Lev Line and recovered the land of Sinai, under President Muhammad Anwar El-Sadat. The war began the road to recovering the land and to peace.",
    factAr: "استخدم الجنود المصريون خراطيم المياه القوية لإذابة الساتر الترابي وفتح ثغرات لعبور الدبابات.",
    factEn: "Egyptian soldiers used powerful water hoses to melt away the sand barrier and open passages for the tanks to cross.",
    qAr: "كيف فتح الجنود المصريون ثغرات في الساتر الترابي سنة 1973؟", qEn: "How did Egyptian soldiers open gaps in the sand barrier in 1973?",
    optionsAr: ["بالمتفجرات فقط", "بخراطيم المياه القوية", "بحفر أنفاق", "لم تكن هناك ثغرات"],
    optionsEn: ["With explosives only", "With powerful water hoses", "By digging tunnels", "There were no gaps"],
    answer: 1,
  },
  {
    id: "jan25-2011", era: "modern", year: 2011,
    titleAr: "ثورة 25 يناير 2011", titleEn: "The January 25, 2011 Revolution",
    infoAr: "خرج ملايين المصريين إلى الميادين في كل المحافظات مطالبين بالعيش والحرية والعدالة الاجتماعية، فتغيّر نظام الحكم وبدأت مرحلة جديدة في تاريخ مصر المعاصر.",
    infoEn: "Millions of Egyptians filled the squares in every governorate demanding bread, freedom and social justice. The regime changed, and a new chapter of Egypt's contemporary history began.",
    factAr: "كان ميدان التحرير بالقاهرة أشهر ميادين الثورة ومركز تجمّع المتظاهرين.",
    factEn: "Tahrir Square in Cairo was the revolution's most famous square and the centre of the protesters' gathering.",
    qAr: "ما أشهر ميدان شهد أحداث ثورة 25 يناير؟", qEn: "Which square was most famous in the January 25 Revolution?",
    optionsAr: ["ميدان التحرير", "ميدان رمسيس", "ميدان العتبة", "ميدان الجيزة"],
    optionsEn: ["Tahrir Square", "Ramses Square", "Ataba Square", "Giza Square"],
    answer: 0,
  },
];

export const TOTAL_EVENTS = TIMELINE_EVENTS.length;
