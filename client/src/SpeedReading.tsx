// تدريب القراءة السريعة — speed-reading training.
//
// The student picks a real curriculum-flavoured passage and reads it
// one of two ways:
//   • القراءة بالمؤقّت (timed reading): the whole text on screen and
//     a stopwatch running — press «خلصت» when done.
//   • القراءة الخاطفة (flash reading): the words stream one at a
//     time in the centre of the screen at a speed the student sets
//     (150–600 words per minute), with pause / resume.
// Either way the reading ends with 4 comprehension questions, so the
// score is honest: speed alone is worthless without understanding.
// The result shows the real words-per-minute (word count ÷ minutes),
// the comprehension percentage, and the «effective speed» = WPM ×
// comprehension — the number good readers actually train. Correct
// answers pay points server-side through recordChallengeResult
// (kind "speedread", 2 points per correct answer, same anti-farming
// 10-second floor as the other quick challenges). The personal best
// effective speed per passage is kept on this device and shown on
// the picker, so progress is visible between visits.
// All passages are original curriculum-style texts written for this
// platform (science / geography / history), each with its own four
// comprehension questions. Bilingual inline (ar/en) like the rest.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
BookOpenText, Check, ChevronLeft, ChevronRight, Eye, Gauge, Moon,
Pause, Play, RotateCcw, Sun, Timer, Trophy, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Passages
// ------------------------------------------------------------------
interface SRQuestion {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  correct: number;
}
interface Passage {
  id: string;
  titleAr: string; titleEn: string;
  level: "easy" | "medium" | "hard";
  textAr: string; textEn: string;
  questions: SRQuestion[];
}

const PASSAGES: Passage[] = [
  {
    id: "nile",
    titleAr: "نهر النيل: شريان الحياة",
    titleEn: "The Nile: The Lifeline",
    level: "easy",
    textAr: "نهر النيل هو أطول أنهار العالم، إذ يبلغ طوله نحو 6650 كيلومتراً. ينبع النيل من بحيرة فيكتوريا في وسط أفريقيا ومن المرتفعات الإثيوبية، ثم يجري شمالاً عبر عدة دول حتى يصب في البحر المتوسط عند دلتا النيل في مصر. يقسم النيل في مصر إلى فرعين رئيسيين هما فرع دمياط وفرع رشيد، وبينهما تقع الدلتا الخضراء الخصبة. اعتمد المصريون القدماء على فيضان النيل كل صيف، فكان الماء يحمل الطمي الأسود الذي يجدد خصوبة الأرض، ولذلك أطلقوا على مصر اسم «الأرض السوداء». وبعد بناء السد العالي في أسوان عام 1970 أصبحت مياه النيل محفوظة في بحيرة ناصر، فتوقفت الفيضانات الخطيرة وأصبحت الزراعة ممكنة طوال العام، كما يولد السد كمية كبيرة من الكهرباء. وما زال النيل حتى اليوم مصدر المياه الرئيسي للشرب والزراعة والصناعة في مصر.",
    textEn: "The River Nile is the longest river in the world, about 6,650 kilometres long. It rises at Lake Victoria in central Africa and in the Ethiopian highlands, then flows north through several countries until it empties into the Mediterranean Sea at the Nile Delta in Egypt. In Egypt the Nile splits into two main branches, Damietta and Rosetta, and between them lies the green, fertile Delta. The ancient Egyptians depended on the Nile flood every summer: the water carried black silt that renewed the soil's fertility, so they called Egypt 'the Black Land'. After the High Dam was built at Aswan in 1970, the Nile's water was stored in Lake Nasser, the dangerous floods stopped, farming became possible all year round, and the dam generates a large amount of electricity. To this day the Nile remains Egypt's main source of water for drinking, farming and industry.",
    questions: [
      { qAr: "كم يبلغ طول نهر النيل تقريباً؟", qEn: "About how long is the River Nile?", optsAr: ["نحو 3000 كيلومتر", "نحو 6650 كيلومتراً", "نحو 9000 كيلومتر", "نحو 1200 كيلومتر"], optsEn: ["About 3,000 km", "About 6,650 km", "About 9,000 km", "About 1,200 km"], correct: 1 },
      { qAr: "ما الفرعان الرئيسيان للنيل في مصر؟", qEn: "What are the Nile's two main branches in Egypt?", optsAr: ["فرع القاهرة وفرع الجيزة", "فرع دمياط وفرع رشيد", "فرع أسوان وفرع الأقصر", "فرع السويس وفرع بورسعيد"], optsEn: ["Cairo and Giza branches", "Damietta and Rosetta branches", "Aswan and Luxor branches", "Suez and Port Said branches"], correct: 1 },
      { qAr: "لماذا سمّى المصريون القدماء مصر «الأرض السوداء»؟", qEn: "Why did the ancient Egyptians call Egypt 'the Black Land'?", optsAr: ["لكثرة الجبال السوداء", "لأن لون بشرتهم كان أسود", "بسبب الطمي الأسود الذي يحمله الفيضان", "بسبب لون مياه النيل ليلاً"], optsEn: ["Because of its many black mountains", "Because of their skin colour", "Because of the black silt the flood carried", "Because the Nile looks black at night"], correct: 2 },
      { qAr: "متى بُني السد العالي في أسوان؟", qEn: "When was the High Dam at Aswan built?", optsAr: ["عام 1950", "عام 1869", "عام 1970", "عام 2000"], optsEn: ["In 1950", "In 1869", "In 1970", "In 2000"], correct: 2 },
    ],
  },
  {
    id: "butterfly",
    titleAr: "دورة حياة الفراشة",
    titleEn: "The Life Cycle of a Butterfly",
    level: "easy",
    textAr: "تمر الفراشة في حياتها بأربع مراحل مختلفة تماماً، وهذا ما يسميه العلماء «التحول الكامل». تبدأ الحياة عندما تضع أنثى الفراشة بيضاً صغيراً جداً على أوراق النباتات. وبعد أيام قليلة يفقس البيض وتخرج منه يرقة صغيرة جائعة تأكل الأوراق باستمرار وتنمو بسرعة، وتغير جلدها عدة مرات. وعندما تكتمل اليرقة تتحول إلى شرنقة، وهي غلاف صلب أو حريري تختفي اليرقة داخله وتبقى ساكنة أياماً أو أسابيع، بينما يتغير جسمها من الداخل تغيراً كاملاً: تنمو لها أجنحة وأرجل طويلة وقرون استشعار. وأخيراً تنشق الشرنقة وتخرج منها فراشة جميلة ملونة، تنفرد أجنحتها وتجف في الشمس، ثم تطير لتبحث عن الأزهار وتمتص رحيقها، وتبدأ الدورة من جديد. هذا التحول العجيب يجعل الفراشة من أجمل أمثلة التغير في عالم الحشرات.",
    textEn: "A butterfly passes through four completely different stages in its life, which scientists call 'complete metamorphosis'. Life begins when the female butterfly lays very tiny eggs on plant leaves. A few days later the eggs hatch and a small, hungry caterpillar comes out; it eats leaves constantly, grows fast, and sheds its skin several times. When the caterpillar is fully grown it turns into a chrysalis, a hard or silky case in which it stays still for days or weeks while its body changes completely inside: wings, long legs and antennae grow. Finally the chrysalis splits open and a beautiful, colourful butterfly emerges; it spreads its wings to dry in the sun, then flies off to find flowers and sip their nectar, and the cycle begins again. This amazing transformation makes the butterfly one of the finest examples of change in the insect world.",
    questions: [
      { qAr: "كم مرحلة تمر بها الفراشة في حياتها؟", qEn: "How many stages does a butterfly pass through?", optsAr: ["مرحلتان", "ثلاث مراحل", "أربع مراحل", "خمس مراحل"], optsEn: ["Two stages", "Three stages", "Four stages", "Five stages"], correct: 2 },
      { qAr: "أين تضع أنثى الفراشة بيضها؟", qEn: "Where does the female butterfly lay her eggs?", optsAr: ["على أوراق النباتات", "في الماء", "تحت التراب", "على جذوع الأشجار فقط"], optsEn: ["On plant leaves", "In the water", "Under the soil", "Only on tree trunks"], correct: 0 },
      { qAr: "ماذا يحدث داخل الشرنقة؟", qEn: "What happens inside the chrysalis?", optsAr: ["تنام اليرقة فقط دون تغير", "يتغير جسم اليرقة تغيراً كاملاً وتنمو الأجنحة", "تضع اليرقة بيضاً جديداً", "تموت اليرقة نهائياً"], optsEn: ["The caterpillar just sleeps unchanged", "The body changes completely and wings grow", "The caterpillar lays new eggs", "The caterpillar dies for good"], correct: 1 },
      { qAr: "بماذا تتغذى الفراشة البالغة؟", qEn: "What does the adult butterfly feed on?", optsAr: ["أوراق النباتات", "الحشرات الصغيرة", "رحيق الأزهار", "حبوب اللقاح فقط"], optsEn: ["Plant leaves", "Small insects", "Flower nectar", "Only pollen grains"], correct: 2 },
    ],
  },
  {
    id: "volcano",
    titleAr: "كيف تثور البراكين؟",
    titleEn: "How Do Volcanoes Erupt?",
    level: "medium",
    textAr: "تحت القشرة الأرضية التي نمشي عليها توجد طبقة سميكة من الصخور الساخنة شبه المنصهرة تسمى الوشاح. وفي أماكن معينة تصعد صخور منصهرة تماماً تسمى «الماجما» وتتجمع في حجرة عميقة تحت الأرض. تحتوي الماجما على غازات مذابة، فإذا زاد ضغط هذه الغازات كثيراً دفعت الماجما إلى أعلى عبر الشقوق حتى تصل إلى فتحة في قمة الجبل، فيحدث الثوران البركاني. عندما تخرج الماجما إلى سطح الأرض يتغير اسمها إلى «اللافا»، وهي سائل ناري تصل حرارته إلى أكثر من ألف درجة مئوية، يجري على جوانب الجبل ويحرق كل ما في طريقه. ويخرج مع الثوران أيضاً رماد بركاني وغازات سامة وقطع صخرية ملتهبة. بعد أن يهدأ الثوران تبرد اللافا وتتصلب، فتزيد من ارتفاع الجبل البركاني طبقة فوق طبقة. ورغم خطورة البراكين فإن رمادها يجعل التربة حولها خصبة جداً للزراعة بعد سنوات، ولذلك يعيش ملايين البشر قرب براكين نشطة مثل جبل إتنا في إيطاليا وجبل فوجي في اليابان.",
    textEn: "Beneath the Earth's crust that we walk on lies a thick layer of hot, semi-molten rock called the mantle. In certain places, fully molten rock called 'magma' rises and collects in a deep underground chamber. Magma contains dissolved gases; if the pressure of these gases grows too high, it pushes the magma upward through cracks until it reaches an opening at the mountain's top, and a volcanic eruption happens. When magma reaches the surface its name changes to 'lava' — a fiery liquid hotter than a thousand degrees Celsius that runs down the mountain's sides and burns everything in its path. The eruption also throws out volcanic ash, poisonous gases and glowing rock fragments. After the eruption calms down, the lava cools and hardens, raising the volcano layer upon layer. Despite their danger, volcanic ash makes the soil around volcanoes very fertile for farming after some years, which is why millions of people live near active volcanoes such as Mount Etna in Italy and Mount Fuji in Japan.",
    questions: [
      { qAr: "ما اسم الصخور المنصهرة وهي تحت سطح الأرض؟", qEn: "What is molten rock called while it is underground?", optsAr: ["اللافا", "الماجما", "الرماد", "الحمم الباردة"], optsEn: ["Lava", "Magma", "Ash", "Cold slag"], correct: 1 },
      { qAr: "ما الذي يدفع الماجما إلى أعلى حتى تثور؟", qEn: "What pushes the magma upward until it erupts?", optsAr: ["جاذبية القمر", "ضغط الغازات المذابة فيها", "رياح قوية فوق الجبل", "مياه الأمطار"], optsEn: ["The moon's gravity", "The pressure of the gases dissolved in it", "Strong winds over the mountain", "Rain water"], correct: 1 },
      { qAr: "إلى كم تصل حرارة اللافا تقريباً؟", qEn: "How hot can lava get, roughly?", optsAr: ["نحو 100 درجة مئوية", "نحو 300 درجة مئوية", "أكثر من 1000 درجة مئوية", "نحو 50 درجة مئوية"], optsEn: ["About 100°C", "About 300°C", "More than 1,000°C", "About 50°C"], correct: 2 },
      { qAr: "لماذا يعيش الناس قرب البراكين رغم خطورتها؟", qEn: "Why do people live near volcanoes despite the danger?", optsAr: ["لأن الجو هناك أبرد", "لأن رمادها يجعل التربة خصبة للزراعة", "لأن البراكين لا تثور أبداً مرتين", "لأن بيوتها أرخص فقط"], optsEn: ["Because the weather is colder there", "Because its ash makes the soil fertile for farming", "Because volcanoes never erupt twice", "Only because houses are cheaper"], correct: 1 },
    ],
  },
  {
    id: "light",
    titleAr: "سرعة الضوء المذهلة",
    titleEn: "The Amazing Speed of Light",
    level: "medium",
    textAr: "الضوء هو أسرع شيء معروف في الكون كله، فهو ينتقل في الفراغ بسرعة تقترب من 300 ألف كيلومتر في الثانية الواحدة. بهذه السرعة الخارقة يستطيع الضوء أن يدور حول الأرض سبع مرات ونصف في ثانية واحدة فقط! ولهذا نرى البرق فور حدوثه تقريباً، بينما يتأخر صوت الرعد لأن سرعة الصوت في الهواء نحو 343 متراً في الثانية فقط، أي أبطأ من الضوء بنحو مليون مرة. ضوء الشمس يحتاج إلى حوالي ثماني دقائق وعشرين ثانية ليصل إلينا، لأن المسافة بين الشمس والأرض تبلغ نحو 150 مليون كيلومتر. أما النجوم البعيدة فنحن لا نراها كما هي الآن، بل كما كانت قبل سنوات طويلة، لأن ضوءها احتاج كل هذه السنوات ليصل إلينا؛ فأقرب نجم إلينا بعد الشمس يبعد أكثر من أربع سنوات ضوئية. والسنة الضوئية ليست زمناً بل مسافة: هي المسافة التي يقطعها الضوء في سنة كاملة، وتساوي نحو 9.5 تريليون كيلومتر. وقد أثبت العالم ألبرت أينشتاين أن لا شيء في الكون يستطيع أن يتحرك أسرع من الضوء.",
    textEn: "Light is the fastest known thing in the whole universe: it travels through empty space at nearly 300,000 kilometres per second. At this incredible speed, light could circle the Earth seven and a half times in a single second! That is why we see lightning almost the instant it happens, while the thunder's sound arrives late, because sound travels through air at only about 343 metres per second — roughly a million times slower than light. Sunlight needs about eight minutes and twenty seconds to reach us, because the distance between the Sun and the Earth is about 150 million kilometres. As for distant stars, we do not see them as they are now, but as they were long years ago, because their light needed all those years to reach us; the nearest star after the Sun is more than four light-years away. A light-year is not a time but a distance: the distance light travels in one full year, about 9.5 trillion kilometres. The scientist Albert Einstein proved that nothing in the universe can move faster than light.",
    questions: [
      { qAr: "كم تبلغ سرعة الضوء في الفراغ تقريباً؟", qEn: "What is the speed of light in a vacuum, roughly?", optsAr: ["300 كيلومتر في الثانية", "3000 كيلومتر في الثانية", "300 ألف كيلومتر في الثانية", "300 مليون كيلومتر في الثانية"], optsEn: ["300 km per second", "3,000 km per second", "300,000 km per second", "300 million km per second"], correct: 2 },
      { qAr: "لماذا نرى البرق قبل أن نسمع الرعد؟", qEn: "Why do we see lightning before we hear thunder?", optsAr: ["لأن البرق يحدث قبل الرعد فعلاً", "لأن الضوء أسرع من الصوت بكثير", "لأن آذاننا أبطأ من أعيننا دائماً", "لأن الصوت لا ينتقل في الهواء"], optsEn: ["Because lightning really happens first", "Because light is much faster than sound", "Because our ears are always slower than our eyes", "Because sound cannot travel in air"], correct: 1 },
      { qAr: "كم يحتاج ضوء الشمس ليصل إلى الأرض؟", qEn: "How long does sunlight take to reach the Earth?", optsAr: ["ثانية واحدة", "نحو ثماني دقائق وعشرين ثانية", "نحو ساعة كاملة", "نحو يوم كامل"], optsEn: ["One second", "About eight minutes and twenty seconds", "About a full hour", "About a full day"], correct: 1 },
      { qAr: "ما السنة الضوئية؟", qEn: "What is a light-year?", optsAr: ["زمن يقيس عمر النجوم", "المسافة التي يقطعها الضوء في سنة", "سرعة دوران الأرض حول الشمس", "عدد أيام السنة على كوكب آخر"], optsEn: ["A time measuring stars' ages", "The distance light travels in one year", "The Earth's orbiting speed", "The days in a year on another planet"], correct: 1 },
    ],
  },
  {
    id: "pyramids",
    titleAr: "سر بناء الأهرامات",
    titleEn: "The Secret of Building the Pyramids",
    level: "hard",
    textAr: "بُني الهرم الأكبر في الجيزة قبل نحو 4500 سنة ليكون مقبرة للملك خوفو، وظل أطول بناء صنعه الإنسان في العالم أكثر من 3800 سنة. يتكون الهرم من نحو مليونين وثلاثمائة ألف كتلة حجرية، تزن الواحدة منها في المتوسط طنين ونصف، وبعضها يزن أكثر من خمسة عشر طناً. والمدهش أن المصريين القدماء لم يعرفوا العجلات الحديثة ولا الرافعات الحديدية، فكيف نقلوا هذه الحجارة الضخمة ورصّوها بهذه الدقة؟ يعتقد العلماء أن العمال كانوا يجرّون الحجارة على زحافات خشبية فوق طرق مائلة من الطين والرمل، وأنهم كانوا يسكبون الماء أمام الزحافات لتقليل الاحتكاك، كما دلت على ذلك رسومات في مقبرة قديمة. وكانت الحجارة تُقطع من محاجر قريبة على الضفة الشرقية للنيل وتُنقل بالقوارب وقت الفيضان حتى تصل قريباً من موقع البناء. ولم يكن العمال عبيداً كما شاع قديماً، بل كانوا فلاحين مصريين يعملون في موسم الفيضان حين تتوقف الزراعة، ويتقاضون طعاماً وفيراً، ودُفنوا في مقابر مشرفة قرب الهرم. وما زالت دقة الهرم تدهش العلماء: فجوانبه الأربعة تواجه الاتجاهات الأصلية الأربعة بخطأ لا يتجاوز أجزاء صغيرة من الدرجة.",
    textEn: "The Great Pyramid of Giza was built about 4,500 years ago as a tomb for King Khufu, and it remained the tallest human-made structure in the world for more than 3,800 years. The pyramid is made of about two million three hundred thousand stone blocks, each weighing two and a half tonnes on average, and some weighing more than fifteen tonnes. Amazingly, the ancient Egyptians had no modern wheels and no iron cranes — so how did they move these huge stones and stack them so precisely? Scientists believe the workers dragged the stones on wooden sledges over sloping roads of mud and sand, and poured water in front of the sledges to reduce friction, as shown in drawings in an ancient tomb. The stones were cut from nearby quarries on the Nile's east bank and carried by boat during the flood season until they arrived close to the building site. The workers were not slaves, as was long believed, but Egyptian farmers who worked during the flood season when farming stopped; they received plenty of food and were buried in honourable tombs near the pyramid. The pyramid's precision still amazes scientists: its four sides face the four cardinal directions with an error of only tiny fractions of a degree.",
    questions: [
      { qAr: "منذ متى بُني الهرم الأكبر تقريباً؟", qEn: "About how long ago was the Great Pyramid built?", optsAr: ["قبل 2000 سنة", "قبل 4500 سنة", "قبل 7000 سنة", "قبل 1000 سنة"], optsEn: ["2,000 years ago", "4,500 years ago", "7,000 years ago", "1,000 years ago"], correct: 1 },
      { qAr: "كم عدد الكتل الحجرية في الهرم الأكبر تقريباً؟", qEn: "About how many stone blocks are in the Great Pyramid?", optsAr: ["نحو 230 ألف كتلة", "نحو مليون كتلة", "نحو مليونين وثلاثمائة ألف كتلة", "نحو عشرة ملايين كتلة"], optsEn: ["About 230 thousand", "About one million", "About 2.3 million", "About ten million"], correct: 2 },
      { qAr: "لماذا سكب العمال الماء أمام الزحافات؟", qEn: "Why did the workers pour water in front of the sledges?", optsAr: ["لتبريد الحجارة الساخنة", "لتقليل الاحتكاك وتسهيل الجر", "لغسل الرمل من الطريق", "لجعل الطريق أثقل"], optsEn: ["To cool the hot stones", "To reduce friction and ease dragging", "To wash the sand off the road", "To make the road heavier"], correct: 1 },
      { qAr: "من كان عمال بناء الهرم حقاً؟", qEn: "Who were the pyramid's builders really?", optsAr: ["عبيد من بلاد أجنبية", "جنود أسرى الحرب", "فلاحون مصريون يعملون في موسم الفيضان", "كهنة المعابد فقط"], optsEn: ["Slaves from foreign lands", "Captured war soldiers", "Egyptian farmers working in the flood season", "Only temple priests"], correct: 2 },
    ],
  },
  {
    id: "iss",
    titleAr: "محطة الفضاء الدولية",
    titleEn: "The International Space Station",
    level: "hard",
    textAr: "محطة الفضاء الدولية هي أكبر جسم صنعه الإنسان يدور حول الأرض، وقد بُنيت بتعاون دول كثيرة منها الولايات المتحدة وروسيا واليابان وكندا ودول أوروبا. تدور المحطة حول الأرض على ارتفاع نحو 400 كيلومتر، وبسرعة هائلة تبلغ حوالي 28 ألف كيلومتر في الساعة، فتكمل دورة كاملة حول الأرض كل 90 دقيقة تقريباً، ويشاهد روادها شروق الشمس وغروبها 16 مرة في اليوم الواحد! يعيش على متن المحطة رواد فضاء لشهور طويلة يجرون تجارب علمية لا يمكن إجراؤها على الأرض بسبب انعدام الجاذبية تقريباً هناك؛ فهم يدرسون نمو النباتات وسلوك السوائل وتأثير الفضاء على جسم الإنسان. ونظراً لضعف الجاذبية تطفو الأشياء داخل المحطة، فينام الرواد مربوطين في أكياس نوم مثبتة بالجدران، ويأكلون طعاماً خاصاً حتى لا تتطاير فتاته. تحصل المحطة على طاقتها من ألواح شمسية ضخمة تشبه الأجنحة، ويمكن رؤيتها من الأرض بالعين المجردة كنقطة مضيئة سريعة تعبر السماء بعد الغروب أو قبل الشروق.",
    textEn: "The International Space Station is the largest human-made object orbiting the Earth, built by the cooperation of many countries, including the United States, Russia, Japan, Canada and European nations. The station orbits the Earth at an altitude of about 400 kilometres, at a tremendous speed of around 28,000 kilometres per hour, completing one full orbit every 90 minutes or so — its astronauts watch the sun rise and set 16 times in a single day! Astronauts live aboard the station for long months, running scientific experiments that cannot be done on Earth because gravity is almost absent there: they study plant growth, the behaviour of liquids, and the effect of space on the human body. Because gravity is so weak, objects float inside the station, so the astronauts sleep tied into sleeping bags fixed to the walls, and eat special food so its crumbs do not float away. The station gets its power from huge solar panels like wings, and it can be seen from Earth with the naked eye as a fast, bright point crossing the sky after sunset or before sunrise.",
    questions: [
      { qAr: "على أي ارتفاع تدور محطة الفضاء الدولية؟", qEn: "At what altitude does the ISS orbit?", optsAr: ["نحو 40 كيلومتراً", "نحو 400 كيلومتر", "نحو 4000 كيلومتر", "نحو 40 ألف كيلومتر"], optsEn: ["About 40 km", "About 400 km", "About 4,000 km", "About 40,000 km"], correct: 1 },
      { qAr: "كم مرة يشاهد الرواد شروق الشمس وغروبها في اليوم؟", qEn: "How many sunrises and sunsets do the astronauts see per day?", optsAr: ["مرة واحدة", "4 مرات", "16 مرة", "90 مرة"], optsEn: ["Once", "4 times", "16 times", "90 times"], correct: 2 },
      { qAr: "لماذا تُجرى بعض التجارب على المحطة ولا تُجرى على الأرض؟", qEn: "Why are some experiments done on the station and not on Earth?", optsAr: ["لأن الهواء أنقى هناك", "بسبب انعدام الجاذبية تقريباً هناك", "لأن الوقت يمر أسرع هناك", "لأن العلماء يحبون السفر"], optsEn: ["Because the air is purer there", "Because gravity is almost absent there", "Because time passes faster there", "Because scientists love travelling"], correct: 1 },
      { qAr: "من أين تحصل المحطة على طاقتها؟", qEn: "Where does the station get its power?", optsAr: ["من بطاريات تُشحن على الأرض", "من ألواح شمسية ضخمة", "من وقود نووي", "من رياح الفضاء"], optsEn: ["From batteries charged on Earth", "From huge solar panels", "From nuclear fuel", "From space winds"], correct: 1 },
    ],
  },
];

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function speedBand(wpm: number): number {
  if (wpm < 120) return 0;
  if (wpm < 200) return 1;
  if (wpm < 300) return 2;
  if (wpm < 450) return 3;
  return 4;
}
const BANDS_AR = ["قارئ ناشئ", "قارئ نامٍ", "قارئ سريع", "قارئ خاطف", "قارئ خارق"];
const BANDS_EN = ["Emerging reader", "Growing reader", "Fast reader", "Swift reader", "Super reader"];

const BEST_KEY = "emtehanak-speedread-best-v1";
function loadBest(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch { return {}; }
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
type Mode = "timed" | "flash";
type Phase = "pick" | "reading" | "quiz" | "result";

export function SpeedReadingScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>("pick");
  const [passage, setPassage] = useState<Passage | null>(null);
  const [mode, setMode] = useState<Mode>("timed");
  const [flashWpm, setFlashWpm] = useState(250);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashPlaying, setFlashPlaying] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [best, setBest] = useState<Record<string, number>>(() => loadBest());
  const [awarded, setAwarded] = useState<number | null>(null);
  const startRef = useRef(0);
  const recordedRef = useRef(false);

  const text = passage ? (lang === "ar" ? passage.textAr : passage.textEn) : "";
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const wc = words.length;

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "speedread", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
  });

  // Stopwatch for the timed mode.
  useEffect(() => {
    if (phase !== "reading" || mode !== "timed") return;
    const id = setInterval(() => setElapsedSec((Date.now() - startRef.current) / 1000), 200);
    return () => clearInterval(id);
  }, [phase, mode]);

  // Flash-mode word streamer: the delay depends on the chosen speed,
  // and sentence-ending words get a slightly longer beat.
  useEffect(() => {
    if (phase !== "reading" || mode !== "flash" || !flashPlaying) return;
    if (flashIdx >= words.length) return;
    const word = words[flashIdx] ?? "";
    const base = 60000 / flashWpm;
    const delay = /[.。!?؟:؛]$/.test(word) ? base * 1.7 : base;
    const id = setTimeout(() => {
      if (flashIdx + 1 >= words.length) {
        setFlashPlaying(false);
        setElapsedSec((Date.now() - startRef.current) / 1000);
        setPhase("quiz");
      } else {
        setFlashIdx(flashIdx + 1);
      }
    }, delay);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, flashPlaying, flashIdx, flashWpm]);

  const startReading = (p: Passage) => {
    setPassage(p);
    setAnswers(new Array(p.questions.length).fill(null));
    setAwarded(null);
    recordedRef.current = false;
    setFlashIdx(0);
    setElapsedSec(0);
    startRef.current = Date.now();
    setFlashPlaying(mode === "flash");
    setPhase("reading");
  };

  const finishReading = () => {
    setElapsedSec((Date.now() - startRef.current) / 1000);
    setFlashPlaying(false);
    setPhase("quiz");
  };

  const correctCount = passage
    ? passage.questions.reduce((n, q, i) => n + (answers[i] === q.correct ? 1 : 0), 0)
    : 0;
  const allAnswered = passage ? answers.every((a) => a !== null) : false;

  // In flash mode the honest word count is the words actually shown
  // (the student may end early); in timed mode it is the whole text.
  const readWords = mode === "flash" ? Math.min(wc, flashIdx + 1) : wc;

  const submitQuiz = () => {
    if (!passage || !allAnswered) return;
    setPhase("result");
    const minutes = Math.max(elapsedSec, 1) / 60;
    const wpm = Math.round(readWords / minutes);
    const eff = Math.round(wpm * (correctCount / passage.questions.length));
    setBest((prev) => {
      const next = { ...prev, [passage.id]: Math.max(prev[passage.id] ?? 0, eff) };
      try { window.localStorage.setItem(BEST_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
    if (token && !recordedRef.current) {
      recordedRef.current = true;
      recordM.mutate({ correct: correctCount, total: passage.questions.length, durationSec: Math.max(10, Math.round(elapsedSec)) });
    }
  };

  const minutes = Math.max(elapsedSec, 1) / 60;
  const wpm = phase === "result" || phase === "quiz" ? Math.round(readWords / minutes) : 0;
  const compPct = passage ? Math.round((correctCount / passage.questions.length) * 100) : 0;
  const effWpm = Math.round(wpm * (compPct / 100));
  const band = speedBand(effWpm);

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const levelLabel = (lv: Passage["level"]) =>
    lv === "easy" ? L(lang, "سهل", "Easy") : lv === "medium" ? L(lang, "متوسط", "Medium") : L(lang, "متقدم", "Advanced");

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Gauge className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تدريب القراءة السريعة", "Speed-Reading Training")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "pick" && (
        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <BookOpenText className="h-5 w-5 text-accent" /> {L(lang, "ازاي بيشتغل التدريب؟", "How does the training work?")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang, "اختار نصاً واقرأه بأسرع ما تقدر — وبعدين جاوب أسئلة الفهم. سرعتك بتتقاس بالكلمات في الدقيقة، و«السرعة الفعالة» هي سرعتك مضروبة في نسبة فهمك، لأن القراءة السريعة من غير فهم ملهاش قيمة. كل إجابة فهم صحيحة بنقطتين.",
                "Pick a passage and read it as fast as you can — then answer the comprehension questions. Your speed is measured in words per minute, and your 'effective speed' is that speed multiplied by your comprehension, because fast reading without understanding is worthless. Each correct comprehension answer earns 2 points.")}
            </p>
            <div className="mt-3 grid grid-cols-5 gap-1.5" role="img" aria-label={L(lang, "مستويات السرعة الفعالة", "Effective speed levels")}>
              {BANDS_AR.map((b, i) => (
                <div key={b} className="rounded-xl px-1.5 py-2 text-center"
                  style={{ background: i === 0 ? "var(--bad-soft)" : i === 1 ? "var(--gold-soft)" : "var(--good-soft)" }}>
                  <p className="text-[11px] font-bold leading-tight text-ink">{lang === "ar" ? b : BANDS_EN[i]}</p>
                  <p className="mt-0.5 text-[10px] text-dim" dir="ltr">{["<120", "120+", "200+", "300+", "450+"][i]}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-dim">{L(lang, "الأرقام: سرعتك الفعالة بالكلمات في الدقيقة", "Numbers: your effective speed in words per minute")}</p>
          </section>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">{L(lang, "طريقة القراءة", "Reading mode")}</h2>
            <div className="mt-3 flex gap-2" role="group" aria-label={L(lang, "طريقة القراءة", "Reading mode")}>
              <button type="button" onClick={() => setMode("timed")}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold"
                style={mode === "timed" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
                <Timer className="h-4.5 w-4.5" /> {L(lang, "قراءة بمؤقّت", "Timed reading")}
              </button>
              <button type="button" onClick={() => setMode("flash")}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold"
                style={mode === "flash" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
                <Zap className="h-4.5 w-4.5" /> {L(lang, "قراءة خاطفة", "Flash reading")}
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-dim">
              {mode === "timed"
                ? L(lang, "النص كله قدامك ومؤقّت بيعد — اضغط «خلصت» أول ما تخلّص.", "The full text is in front of you with a running stopwatch — press 'Done' the moment you finish.")
                : L(lang, "الكلمات هتعدي واحدة واحدة في نص الشاشة بالسرعة اللي تختارها — طريقة المشاهير في تدريب العين.", "Words stream one by one in the centre of the screen at the speed you choose — the classic eye-training method.")}
            </p>
            {mode === "flash" && (
              <div className="mt-3">
                <label htmlFor="flash-speed" className="flex items-center justify-between text-sm font-bold text-ink">
                  <span>{L(lang, "سرعة العرض", "Display speed")}</span>
                  <span dir="ltr" style={{ color: "var(--accent)" }}>{flashWpm} {L(lang, "كلمة/دقيقة", "wpm")}</span>
                </label>
                <input id="flash-speed" type="range" min={150} max={600} step={25} value={flashWpm}
                  onChange={(e) => setFlashWpm(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[var(--accent)]" />
              </div>
            )}
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="font-display text-base font-bold text-ink">{L(lang, "اختار النص", "Choose a passage")}</h2>
            {PASSAGES.map((p) => {
              const pBest = best[p.id];
              return (
                <button key={p.id} type="button" onClick={() => startReading(p)}
                  className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <BookOpenText className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold leading-snug text-ink">{lang === "ar" ? p.titleAr : p.titleEn}</span>
                    <span className="mt-0.5 block text-xs text-dim">
                      {wordCount(lang === "ar" ? p.textAr : p.textEn)} {L(lang, "كلمة", "words")} · {p.questions.length} {L(lang, "أسئلة فهم", "comprehension questions")}
                      {pBest ? ` · ${L(lang, "أفضل سرعة فعالة لك:", "Your best effective speed:")} ${pBest}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold"
                    style={p.level === "easy"
                      ? { background: "var(--good-soft)", color: "var(--good)" }
                      : p.level === "medium"
                        ? { background: "var(--gold-soft)", color: "var(--gold)" }
                        : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {levelLabel(p.level)}
                  </span>
                </button>
              );
            })}
          </section>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Eye className="h-5 w-5 text-accent" /> {L(lang, "نصائح قرّاء سريعين", "Fast readers' tips")}
            </h2>
            <ul className="mt-2 flex list-none flex-col gap-1.5 text-sm leading-relaxed text-dim">
              <li>• {L(lang, "متقرأش بصوت جواك كلمة كلمة؛ عينك أسرع من صوتك.", "Don't sound out every word in your head; your eyes are faster than your inner voice.")}</li>
              <li>• {L(lang, "حاول تلتقط مجموعات كلمات بنظرة واحدة بدل كلمة واحدة.", "Try to take in groups of words in one glance instead of single words.")}</li>
              <li>• {L(lang, "متعّدش على سطر قرأته إلا لو ضاع منك المعنى فعلاً.", "Don't go back over a line unless you truly lost the meaning.")}</li>
              <li>• {L(lang, "السرعة من غير فهم صفر — لو فهمك نزل عن ٧٥٪ اخفض السرعة شوية.", "Speed without comprehension is zero — if your understanding drops below 75%, slow down a little.")}</li>
            </ul>
          </section>
        </div>
      )}

      {phase === "reading" && passage && mode === "timed" && (
        <div className="pop-in flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full px-3 py-1 font-display font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} dir="ltr">
              {mmss(elapsedSec)}
            </span>
            <span className="text-sm font-bold text-dim">{wc} {L(lang, "كلمة", "words")}</span>
          </div>
          <article className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-ink">{lang === "ar" ? passage.titleAr : passage.titleEn}</h2>
            <p className="mt-3 text-base leading-loose text-ink">{text}</p>
          </article>
          <button type="button" onClick={finishReading}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white">
            <Check className="h-5 w-5" /> {L(lang, "خلصت القراءة — لأسئلة الفهم", "Done reading — to the questions")}
          </button>
        </div>
      )}

      {phase === "reading" && passage && mode === "flash" && (
        <div className="pop-in flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-dim" dir="ltr">{flashIdx + 1} / {wc}</span>
            <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }} dir="ltr">
              {flashWpm} wpm
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${((flashIdx + 1) / Math.max(wc, 1)) * 100}%`, background: "var(--accent)" }} />
          </div>
          <div className="flex h-44 items-center justify-center rounded-3xl border border-line bg-surface px-4 shadow-sm">
            <p key={flashIdx} className="pop-in text-center font-display text-4xl font-black text-ink" dir={lang === "ar" ? "rtl" : "ltr"}>
              {words[flashIdx] ?? ""}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setFlashPlaying((v) => !v)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {flashPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {flashPlaying ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "متابعة", "Resume")}
            </button>
            <button type="button" onClick={() => { setFlashIdx(0); startRef.current = Date.now(); setFlashPlaying(true); }}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold"
              style={{ border: "2px solid var(--border)", color: "var(--ink)" }}>
              <RotateCcw className="h-5 w-5" /> {L(lang, "من الأول", "Restart")}
            </button>
          </div>
          <button type="button" onClick={finishReading}
            className="min-h-11 w-full rounded-2xl text-sm font-bold text-dim">
            {L(lang, "إنهاء القراءة والانتقال للأسئلة", "End reading and go to the questions")}
          </button>
        </div>
      )}

      {phase === "quiz" && passage && (
        <div className="pop-in flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-dim" role="status">
            {L(lang, `قرأت ${readWords} كلمة في ${mmss(elapsedSec)} — سرعتك ${wpm} كلمة في الدقيقة. دلوقتي أثبت فهمك:`,
              `You read ${readWords} words in ${mmss(elapsedSec)} — your speed is ${wpm} words per minute. Now prove your understanding:`)}
          </p>
          {passage.questions.map((q, qi) => (
            <section key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="font-display text-base font-bold leading-relaxed text-ink">
                {qi + 1}. {lang === "ar" ? q.qAr : q.qEn}
              </h2>
              <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label={lang === "ar" ? q.qAr : q.qEn}>
                {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, oi) => (
                  <button key={oi} type="button" role="radio" aria-checked={answers[qi] === oi}
                    onClick={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                    className="min-h-11 rounded-xl px-3.5 py-2 text-start text-sm font-bold"
                    style={answers[qi] === oi
                      ? { background: "var(--accent)", color: "#fff" }
                      : { border: "2px solid var(--border)", color: "var(--ink)" }}>
                    {opt}
                  </button>
                ))}
              </div>
            </section>
          ))}
          <button type="button" onClick={submitQuiz} disabled={!allAnswered}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white disabled:opacity-50">
            <Trophy className="h-5 w-5" /> {L(lang, "شوف نتيجتي", "See my result")}
          </button>
          {!allAnswered && (
            <p className="text-center text-xs text-dim">{L(lang, "جاوب الأسئلة الأربعة كلها عشان تشوف النتيجة", "Answer all four questions to see your result")}</p>
          )}
        </div>
      )}

      {phase === "result" && passage && (
        <div className="pop-in flex flex-col gap-4">
          <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
            <p className="mt-2 text-sm font-bold text-dim">{L(lang, "سرعتك الفعالة", "Your effective speed")}</p>
            <p className="font-display text-5xl font-black text-ink" dir="ltr">{effWpm}</p>
            <p className="text-sm text-dim">{L(lang, "كلمة في الدقيقة", "words per minute")}</p>
            <p className="mx-auto mt-3 w-fit rounded-full px-3.5 py-1.5 font-display text-sm font-bold"
              style={{ background: band <= 1 ? "var(--gold-soft)" : "var(--good-soft)", color: band <= 1 ? "var(--gold)" : "var(--good)" }}>
              {lang === "ar" ? BANDS_AR[band] : BANDS_EN[band]}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl px-2 py-3" style={{ background: "var(--bg)" }}>
                <p className="font-display text-lg font-black text-ink" dir="ltr">{wpm}</p>
                <p className="text-[11px] leading-tight text-dim">{L(lang, "سرعة القراءة", "Reading speed")}</p>
              </div>
              <div className="rounded-2xl px-2 py-3" style={{ background: "var(--bg)" }}>
                <p className="font-display text-lg font-black text-ink" dir="ltr">{compPct}%</p>
                <p className="text-[11px] leading-tight text-dim">{L(lang, "نسبة الفهم", "Comprehension")}</p>
              </div>
              <div className="rounded-2xl px-2 py-3" style={{ background: "var(--bg)" }}>
                <p className="font-display text-lg font-black text-ink" dir="ltr">{mmss(elapsedSec)}</p>
                <p className="text-[11px] leading-tight text-dim">{L(lang, "زمن القراءة", "Reading time")}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-dim" role="status">
              {L(lang, `جاوبت ${correctCount} من ${passage.questions.length} أسئلة فهم صح.`, `You answered ${correctCount} of ${passage.questions.length} comprehension questions correctly.`)}
              {" "}
              {token
                ? awarded !== null
                  ? awarded > 0
                    ? L(lang, `كسبت ${awarded} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                    : L(lang, "النقاط بتتحسب مرة واحدة للتدريب القصير — جرّب نصاً أطول.", "Points need a slightly longer training — try a longer passage.")
                  : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
                : L(lang, "سجّل دخولك عشان إجابات الفهم تتحول لنقاط.", "Sign in so comprehension answers turn into points.")}
            </p>
            {(best[passage.id] ?? 0) > 0 && (
              <p className="mt-1 text-sm font-bold" style={{ color: "var(--accent)" }}>
                {L(lang, `أفضل سرعة فعالة لك في النص ده: ${best[passage.id]} كلمة/دقيقة`, `Your best effective speed on this passage: ${best[passage.id]} wpm`)}
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">{L(lang, "مراجعة إجاباتك", "Review your answers")}</h2>
            <div className="mt-2 flex flex-col gap-2.5">
              {passage.questions.map((q, qi) => {
                const ok = answers[qi] === q.correct;
                return (
                  <div key={qi} className="rounded-2xl px-3.5 py-3" style={{ background: "var(--bg)" }}>
                    <p className="flex items-start gap-2 text-sm font-bold leading-relaxed text-ink">
                      {ok
                        ? <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--good)" }} />
                        : <X className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--bad)" }} />}
                      <span>{lang === "ar" ? q.qAr : q.qEn}</span>
                    </p>
                    <p className="mt-1 ps-6.5 text-sm text-dim">
                      {L(lang, "الإجابة الصحيحة:", "Correct answer:")} {(lang === "ar" ? q.optsAr : q.optsEn)[q.correct]}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex gap-2">
            <button type="button" onClick={() => startReading(passage)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-5 w-5" /> {L(lang, "أعد التدريب", "Train again")}
            </button>
            <button type="button" onClick={() => { setPhase("pick"); setPassage(null); }}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold"
              style={{ border: "2px solid var(--border)", color: "var(--ink)" }}>
              {L(lang, "نص تاني", "Another passage")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
