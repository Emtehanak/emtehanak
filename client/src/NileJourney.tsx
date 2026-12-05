// رحلة في نهر النيل — a journey along the Nile, from source to mouth.
//
// The student sails a drawn felucca down a drawn map of the whole
// river — from Lake Victoria, where the White Nile is born, north
// through the Sudd swamps, to Khartoum where the Blue Nile joins
// from Lake Tana, past the Atbara (the river's last tributary),
// around the great Nubian bend and Abu Simbel, into Egypt at the
// High Dam and Lake Nasser, then Aswan, Luxor, Cairo, and finally
// the two Delta branches to the Mediterranean. Ten stations, each
// with its story, one true fact and one quick question; a Learn
// tab with six concept cards (the two Niles, the 11 basin
// countries, the flood and the High Dam, the Delta, «Egypt is the
// gift of the Nile», the Nile in numbers); and a 6-question quiz.
// River distances are the standard school-curriculum figures,
// labelled approximate in the UI. Opened from the lab folder's
// explore, trips & history sub-folder. (First of the seven newly
// chosen features, 2026-12-05; the other six land one by one in
// later edits.) All content is built-in curriculum reference
// data — nothing is fetched, no server action, no points; the
// traveller's visited stations and best quiz persist
// device-locally, like the other labs.

import { useState, type CSSProperties } from "react";
import {
  BookOpen, Check, ChevronLeft, ChevronRight, CloudRain, Compass,
  Flag, GitMerge, Globe, Landmark, Lightbulb, Moon, RotateCcw,
  Ruler, Sailboat, Sun, Triangle, Trophy, Waves, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// Western digits → Arabic-Indic digits for Arabic labels.
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};

// ------------------------------------------------------------------
// The ten stations, source → mouth. x/y are positions on the drawn
// map (viewBox 0 0 360 640, north at the top); km is the river
// distance from Lake Victoria, approximate, ending at the famous
// ≈6,650 km total at the sea.
// ------------------------------------------------------------------
interface StationQuestion {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

interface Station {
  nameAr: string; nameEn: string;
  countryAr: string; countryEn: string;
  km: number;
  x: number; y: number;
  storyAr: string; storyEn: string;
  factAr: string; factEn: string;
  q: StationQuestion;
}

const STATIONS: Station[] = [
  {
    nameAr: "بحيرة فيكتوريا — المنبع", nameEn: "Lake Victoria — the Source",
    countryAr: "أوغندا", countryEn: "Uganda",
    km: 0, x: 128, y: 610,
    storyAr: "من هنا تبدأ رحلتنا! بحيرة فيكتوريا هي أكبر بحيرة في أفريقيا، وعند مدينة جينجا على شاطئها الشمالي في أوغندا بيخرج النيل الأبيض ويبدأ مشواره الطويل ناحية الشمال. البحيرة ضخمة لدرجة إن ٣ دول بتتشارك شطآنها: أوغندا وكينيا وتنزانيا.",
    storyEn: "Our journey starts here! Lake Victoria is the largest lake in Africa, and at the town of Jinja on its northern shore in Uganda the White Nile leaves it and begins its long march north. The lake is so big that 3 countries share its shores: Uganda, Kenya and Tanzania.",
    factAr: "مساحة بحيرة فيكتوريا نحو ٦٨٬٨٠٠ كم² — أكبر من مساحة دول كاملة!",
    factEn: "Lake Victoria covers about 68,800 km² — bigger than some whole countries!",
    q: {
      qAr: "النيل اللي بيخرج من بحيرة فيكتوريا اسمه إيه؟", qEn: "What is the Nile that leaves Lake Victoria called?",
      optionsAr: ["النيل الأزرق", "النيل الأبيض", "نهر عطبرة", "نهر السوباط"], optionsEn: ["The Blue Nile", "The White Nile", "The Atbara River", "The Sobat River"], answer: 1,
      whyAr: "الفرع الخارج من فيكتوريا هو النيل الأبيض — أما الأزرق فبييجي من بحيرة تانا في إثيوبيا.", whyEn: "The branch leaving Victoria is the White Nile — the Blue Nile comes from Lake Tana in Ethiopia.",
    },
  },
  {
    nameAr: "بحيرة ألبرت وشلالات مورشيسون", nameEn: "Lake Albert & Murchison Falls",
    countryAr: "أوغندا", countryEn: "Uganda",
    km: 420, x: 96, y: 582,
    storyAr: "بعد ما يسيب فيكتوريا، النيل بيعدي في بحيرة كيوجا وبعدين يوصل لبحيرة ألبرت، وفي طريقه بينعصر في ممر صخري ضيق جدًا ويسقط من عالي عند شلالات مورشيسون — من أقوى شلالات العالم، والمية حوالينها مليانة تماسيح وفرس النهر.",
    storyEn: "After leaving Victoria, the Nile crosses Lake Kyoga and reaches Lake Albert; on the way it squeezes through a very narrow rocky gorge and plunges down Murchison Falls — among the most powerful waterfalls on Earth, with crocodiles and hippos in the water around it.",
    factAr: "عند شلالات مورشيسون، النيل كله بيعدي في فتحة صخرية عرضها نحو ٧ أمتار بس، قبل ما يسقط نحو ٤٣ مترًا!",
    factEn: "At Murchison Falls the whole Nile squeezes through a rock gap only about 7 metres wide, before dropping some 43 metres!",
    q: {
      qAr: "شلالات مورشيسون موجودة في أي دولة؟", qEn: "In which country are Murchison Falls?",
      optionsAr: ["السودان", "مصر", "أوغندا", "إثيوبيا"], optionsEn: ["Sudan", "Egypt", "Uganda", "Ethiopia"], answer: 2,
      whyAr: "الشلالات في أوغندا، على طريق النيل بين بحيرتي كيوجا وألبرت.", whyEn: "The falls are in Uganda, on the Nile's way between Lakes Kyoga and Albert.",
    },
  },
  {
    nameAr: "جوبا ومستنقعات السد", nameEn: "Juba & the Sudd Swamps",
    countryAr: "جنوب السودان", countryEn: "South Sudan",
    km: 1500, x: 122, y: 538,
    storyAr: "في جنوب السودان النهر بيهدى خالص وينتشر في «السد» — واحدة من أكبر المستنقعات في العالم، مليانة نباتات مائية وطيور وأسماك. النهر هنا بطيء ومتعرج، وجزء كبير من ميته بيضيع بالتبخر تحت الشمس قبل ما يكمل طريقه شمالًا.",
    storyEn: "In South Sudan the river slows right down and spreads into the Sudd — one of the largest wetlands in the world, full of water plants, birds and fish. Here the river is slow and winding, and much of its water is lost to evaporation under the sun before it continues north.",
    factAr: "منطقة السد بتكبر في موسم المطر لدرجة إنها ممكن تغطي مساحة توصل لنحو ١٣٠٬٠٠٠ كم²!",
    factEn: "In the rainy season the Sudd can swell to cover an area of up to about 130,000 km²!",
    q: {
      qAr: "ليه النيل بيبقى بطيء أوي في منطقة السد؟", qEn: "Why does the Nile become so slow in the Sudd?",
      optionsAr: ["لأن الأرض منحدرة جدًا", "لأن الأرض مستوية والمية منتشرة في مستنقعات واسعة", "لأن فيه سد عالي بيحجزه", "لأن المية بتتجمد"], optionsEn: ["Because the land is very steep", "Because the land is flat and the water spreads into wide swamps", "Because a high dam holds it back", "Because the water freezes"], answer: 1,
      whyAr: "الأرض شبه مستوية، فالمية بتنتشر على مهلها بين النباتات بدل ما تجري في مجرى واحد سريع.", whyEn: "The land is almost flat, so the water spreads out slowly among the plants instead of racing in one fast channel.",
    },
  },
  {
    nameAr: "الخرطوم — ملتقى النيلين", nameEn: "Khartoum — Where the Two Niles Meet",
    countryAr: "السودان", countryEn: "Sudan",
    km: 3700, x: 152, y: 506,
    storyAr: "أهم محطة في الرحلة! عند الخرطوم، عاصمة السودان، النيل الأزرق الجاي من بحيرة تانا في إثيوبيا بيقابل النيل الأبيض، والاتنين بيكملوا مع بعض باسم واحد: نهر النيل. وعند الملتقى تقدر تشوف لونين مية مختلفين ماشيين جنب بعض شوية قبل ما يختلطوا تمامًا.",
    storyEn: "The most important stop of the journey! At Khartoum, the capital of Sudan, the Blue Nile — coming from Lake Tana in Ethiopia — meets the White Nile, and the two continue together under one name: the River Nile. At the meeting point you can see two different colours of water flowing side by side for a while before they fully mix.",
    factAr: "النيل الأزرق هو اللي بيجيب معظم مية الفيضان والطمي الخصب من إثيوبيا، رغم إن النيل الأبيض أطول منه.",
    factEn: "The Blue Nile brings most of the flood water and the rich silt from Ethiopia, even though the White Nile is longer.",
    q: {
      qAr: "النيل الأزرق بييجي من أي بحيرة؟", qEn: "From which lake does the Blue Nile come?",
      optionsAr: ["بحيرة فيكتوريا", "بحيرة ألبرت", "بحيرة تانا", "بحيرة ناصر"], optionsEn: ["Lake Victoria", "Lake Albert", "Lake Tana", "Lake Nasser"], answer: 2,
      whyAr: "النيل الأزرق بينبع من بحيرة تانا في مرتفعات إثيوبيا.", whyEn: "The Blue Nile springs from Lake Tana in the Ethiopian highlands.",
    },
  },
  {
    nameAr: "عطبرة — آخر رافد", nameEn: "Atbara — the Last Tributary",
    countryAr: "السودان", countryEn: "Sudan",
    km: 4000, x: 140, y: 450,
    storyAr: "شمال الخرطوم بنحو ٣٠٠ كم بينضم نهر عطبرة للنيل — وهو آخر رافد يغذيه في الرحلة كلها! من هنا لحد البحر، النيل هيجري في قلب الصحراء نحو ٣٠٠٠ كم من غير ما ينضم له أي نهر تاني، ومن غير ما تنزل عليه مطرة تُذكر.",
    storyEn: "About 300 km north of Khartoum, the Atbara River joins the Nile — the last tributary to feed it on the whole journey! From here to the sea, the Nile runs through the heart of the desert for some 3,000 km without a single other river joining it, and with hardly any rain falling on it.",
    factAr: "نهر عطبرة نهر موسمي: بيجري بقوة في الصيف مع أمطار إثيوبيا، وممكن يقرب يجف في الشتاء.",
    factEn: "The Atbara is a seasonal river: it runs strongly in summer with Ethiopia's rains, and can almost dry up in winter.",
    q: {
      qAr: "إيه المميز في نهر عطبرة بالنسبة للنيل؟", qEn: "What is special about the Atbara River for the Nile?",
      optionsAr: ["إنه أطول من النيل نفسه", "إنه آخر رافد بينضم للنيل", "إنه بيصب في البحر الأحمر", "إنه بيجري من الشمال للجنوب"], optionsEn: ["It is longer than the Nile itself", "It is the last tributary to join the Nile", "It flows into the Red Sea", "It flows from north to south"], answer: 1,
      whyAr: "بعد عطبرة مفيش أي رافد تاني — النيل بيكمل للبحر بمية الروافد اللي جمعها خلاص.", whyEn: "After Atbara there is no other tributary — the Nile continues to the sea with the water it has already gathered.",
    },
  },
  {
    nameAr: "أبو سمبل والنوبة", nameEn: "Abu Simbel & Nubia",
    countryAr: "مصر", countryEn: "Egypt",
    km: 5200, x: 198, y: 406,
    storyAr: "النيل هنا بيلف لفة كبيرة على شكل حرف S في صحراء النوبة، وبيعدي على معبدي أبو سمبل العظيمين اللي نحتهم الملك رمسيس الثاني في الصخر. ولما اتبنى السد العالي، منظمة اليونسكو نقلت المعبدين قطعة قطعة لمكان أعلى عشان مية بحيرة ناصر ما تغرّقهمش — في واحدة من أعظم عمليات الإنقاذ الأثري في التاريخ.",
    storyEn: "Here the Nile makes a great S-shaped bend through the Nubian desert, passing the two mighty temples of Abu Simbel, carved into the rock by King Ramses II. When the High Dam was built, UNESCO moved the temples piece by piece to higher ground so Lake Nasser's water would not drown them — one of the greatest archaeological rescues in history.",
    factAr: "نقل أبو سمبل في الستينيات احتاج تقطيع المعبد لأكتر من ١٠٠٠ كتلة حجرية، وبعدين تركيبها من جديد في مكانها الأعلى!",
    factEn: "Moving Abu Simbel in the 1960s meant cutting the temple into more than 1,000 stone blocks, then reassembling it on its new, higher site!",
    q: {
      qAr: "ليه اتنقل معبد أبو سمبل من مكانه الأصلي؟", qEn: "Why was the Abu Simbel temple moved from its original place?",
      optionsAr: ["بسبب زلزال", "لأن مية بحيرة ناصر كانت هتغرّقه", "عشان يتقرب من الطريق", "لأن الصخر اتآكل"], optionsEn: ["Because of an earthquake", "Because Lake Nasser's water would have drowned it", "To bring it nearer the road", "Because the rock had worn away"], answer: 1,
      whyAr: "بعد بناء السد العالي، مية بحيرة ناصر ارتفعت وكانت هتغطي المعبد الأصلي للأبد.", whyEn: "After the High Dam was built, Lake Nasser's rising water would have covered the original temple forever.",
    },
  },
  {
    nameAr: "السد العالي وبحيرة ناصر", nameEn: "The High Dam & Lake Nasser",
    countryAr: "مصر", countryEn: "Egypt",
    km: 5500, x: 226, y: 346,
    storyAr: "وصلنا مصر! السد العالي عند أسوان اتبنى بين سنة ١٩٦٠ و١٩٧٠، وحجز وراه بحيرة ناصر — واحدة من أكبر البحيرات الصناعية في العالم. السد أنهى فيضان النيل السنوي اللي كان بيغرق الأراضي والقرى، وبيولّد كهرباء، وبيخزّن المية في البحيرة عشان سنين الجفاف.",
    storyEn: "We have reached Egypt! The High Dam at Aswan was built between 1960 and 1970, and behind it stretches Lake Nasser — one of the largest man-made lakes in the world. The dam ended the Nile's yearly flood, which used to drown fields and villages; it also generates electricity and stores water in the lake for dry years.",
    factAr: "بحيرة ناصر طولها نحو ٥٠٠ كم — بتمتد من أسوان لحد جوه السودان!",
    factEn: "Lake Nasser is about 500 km long — it stretches from Aswan deep into Sudan!",
    q: {
      qAr: "السد العالي خلّص مصر من إيه؟", qEn: "What did the High Dam free Egypt from?",
      optionsAr: ["من الجفاف نهائيًا", "من فيضان النيل السنوي", "من حرارة الصيف", "من الزلازل"], optionsEn: ["From drought forever", "From the Nile's yearly flood", "From the summer heat", "From earthquakes"], answer: 1,
      whyAr: "السد بيحجز مية الفيضان في بحيرة ناصر وبيطلعها بمقادير محسوبة طول السنة.", whyEn: "The dam holds the flood water in Lake Nasser and releases it in measured amounts all year round.",
    },
  },
  {
    nameAr: "أسوان — الشلال الأول", nameEn: "Aswan — the First Cataract",
    countryAr: "مصر", countryEn: "Egypt",
    km: 5530, x: 230, y: 320,
    storyAr: "عند أسوان النيل بيعدي بين صخور الجرانيت الوردي في «الشلال الأول» — مش شلال عالي، لكن منحدرات مية سريعة بين صخور وجزر جميلة زي جزيرة الفنتين ومعبد فيلة. ومن أيام الفراعنة وأسوان هي بوابة مصر الجنوبية ومركز تجارتها مع النوبة.",
    storyEn: "At Aswan the Nile runs among pink granite rocks at the First Cataract — not a tall waterfall, but fast rapids between rocks and lovely islands such as Elephantine and the temple island of Philae. Since pharaonic times, Aswan has been Egypt's southern gateway and its trading centre with Nubia.",
    factAr: "من جرانيت أسوان الوردي اتنحتت مسلات وتماثيل فرعونية كتير — ولسه في محاجر أسوان «المسلة الناقصة» اللي الفراعنة سابوها في الصخر من آلاف السنين!",
    factEn: "Many pharaonic obelisks and statues were carved from Aswan's pink granite — and Aswan's quarries still hold the “Unfinished Obelisk” the pharaohs left in the rock thousands of years ago!",
    q: {
      qAr: "معبد فيلة كان مكرّسًا لعبادة أي إلهة؟", qEn: "To which goddess was the Philae temple dedicated?",
      optionsAr: ["إيزيس", "حتحور", "سخمت", "نوت"], optionsEn: ["Isis", "Hathor", "Sekhmet", "Nut"], answer: 0,
      whyAr: "معبد فيلة من أشهر معابد الإلهة إيزيس، أم حورس في الأساطير المصرية القديمة.", whyEn: "The Philae temple is one of the most famous temples of Isis, mother of Horus in ancient Egyptian mythology.",
    },
  },
  {
    nameAr: "الأقصر — عاصمة الفراعنة", nameEn: "Luxor — Capital of the Pharaohs",
    countryAr: "مصر", countryEn: "Egypt",
    km: 5750, x: 210, y: 236,
    storyAr: "الأقصر كانت «طيبة»، عاصمة مصر القديمة في عصرها الذهبي: على الضفة الشرقية للنيل معبدا الكرنك والأقصر حيث تشرق الشمس وتقوم الحياة، وعلى الضفة الغربية وادي الملوك بمقابر الفراعنة — ومنهم توت عنخ آمون — لأن الغرب عند المصريين القدام كان عالم الموتى، حيث تغرب الشمس.",
    storyEn: "Luxor was Thebes, the capital of ancient Egypt in its golden age: on the Nile's east bank stand the temples of Karnak and Luxor, where the sun rises and life goes on; on the west bank lies the Valley of the Kings with the pharaohs' tombs — Tutankhamun's among them — because for the ancient Egyptians the west, where the sun sets, was the world of the dead.",
    factAr: "وادي الملوك فيه أكتر من ٦٠ مقبرة ملكية منحوتة في الصخر، ومقبرة توت عنخ آمون هي الأشهر لأنها اتلاقت بكنوزها كاملة سنة ١٩٢٢.",
    factEn: "The Valley of the Kings holds more than 60 royal tombs cut into the rock, and Tutankhamun's is the most famous because it was found with its treasures intact in 1922.",
    q: {
      qAr: "ليه الفراعنة دفنوا ملوكهم في الضفة الغربية للنيل؟", qEn: "Why did the pharaohs bury their kings on the Nile's west bank?",
      optionsAr: ["لأنها أقرب للبحر", "لأن غروب الشمس عندهم رمز لعالم الموتى", "لأن الصخر هناك أطرى", "لأن النيل هناك أضيق"], optionsEn: ["Because it is nearer the sea", "Because the setting sun symbolised the world of the dead", "Because the rock there is softer", "Because the Nile is narrower there"], answer: 1,
      whyAr: "الشمس بتغرب في الغرب، فالمصريون القدام ربطوا الغرب بالموت والعالم الآخر — والشرق بالشروق والحياة.", whyEn: "The sun sets in the west, so the ancient Egyptians linked the west with death and the afterlife — and the east with sunrise and life.",
    },
  },
  {
    nameAr: "القاهرة والدلتا والمصب", nameEn: "Cairo, the Delta & the Mouth",
    countryAr: "مصر", countryEn: "Egypt",
    km: 6400, x: 188, y: 136,
    storyAr: "نهاية الرحلة! النيل بيعدي في القاهرة، عاصمة مصر وأكبر مدنها، وبعدها شمالًا بيتفرع لفرعين بيحضنوا «الدلتا» الخضراء: فرع رشيد في الغرب وفرع دمياط في الشرق، لحد ما كل فرع يصب في البحر المتوسط. كده النيل قطع نحو ٦٬٦٥٠ كم من منابع أفريقيا لحد البحر!",
    storyEn: "The end of the journey! The Nile flows through Cairo, Egypt's capital and largest city, then splits north of it into two branches embracing the green Delta: the Rosetta branch in the west and the Damietta branch in the east, until each one pours into the Mediterranean Sea. The Nile has travelled about 6,650 km from Africa's heartland to the sea!",
    factAr: "دلتا النيل من أخصب الأراضي الزراعية في العالم، وشكلها من فوق شبه حرف «دلتا» اليوناني (Δ) — ومنه خدت اسمها.",
    factEn: "The Nile Delta is some of the most fertile farmland in the world, and from above it is shaped like the Greek letter Delta (Δ) — which is where it got its name.",
    q: {
      qAr: "فرعا النيل في الدلتا هما…", qEn: "The Nile's two Delta branches are…",
      optionsAr: ["رشيد ودمياط", "القاهرة والجيزة", "أسوان والأقصر", "بورسعيد والسويس"], optionsEn: ["Rosetta and Damietta", "Cairo and Giza", "Aswan and Luxor", "Port Said and Suez"], answer: 0,
      whyAr: "الفرع الغربي هو رشيد والشرقي هو دمياط، والاتنين بيصبوا في البحر المتوسط.", whyEn: "The western branch is Rosetta and the eastern one is Damietta, and both pour into the Mediterranean Sea.",
    },
  },
];

const TOTAL_KM = 6650;

// ------------------------------------------------------------------
// Learn cards — the six ideas behind the journey.
// ------------------------------------------------------------------
const LEARN: { icon: typeof GitMerge; titleAr: string; titleEn: string; bodyAr: string; bodyEn: string }[] = [
  {
    icon: GitMerge,
    titleAr: "النيلان: الأبيض والأزرق", titleEn: "The Two Niles: White & Blue",
    bodyAr: "النيل الأبيض أطول الفرعين: بييجي من بحيرة فيكتوريا وميته ثابتة وهادية طول السنة. والنيل الأزرق أقصر، بييجي من بحيرة تانا في إثيوبيا، لكنه البطل الحقيقي للفيضان: مع أمطار الصيف الإثيوبية بيجيب معظم مية النيل والطمي الخصب اللي بيغذي الأرض. الاتنين بيتقابلوا عند الخرطوم وبيكملوا نهرًا واحدًا.",
    bodyEn: "The White Nile is the longer branch: it comes from Lake Victoria and its water is steady and calm all year. The Blue Nile is shorter, coming from Lake Tana in Ethiopia, but it is the true hero of the flood: with Ethiopia's summer rains it brings most of the Nile's water and the rich silt that feeds the land. The two meet at Khartoum and continue as one river.",
  },
  {
    icon: Globe,
    titleAr: "١١ دولة تتشارك حوض النيل", titleEn: "11 Countries Share the Nile Basin",
    bodyAr: "النيل مش نهر دولة واحدة: حوضه بيمر في ١١ دولة أفريقية — بوروندي ورواندا وتنزانيا وأوغندا وكينيا والكونغو الديمقراطية وإثيوبيا وإريتريا وجنوب السودان والسودان ومصر. ملايين البشر بيعتمدوا على ميته في الشرب والزراعة والكهرباء، وعشان كده التعاون بين دول الحوض مهم لحياة الكل.",
    bodyEn: "The Nile is not one country's river: its basin runs through 11 African countries — Burundi, Rwanda, Tanzania, Uganda, Kenya, DR Congo, Ethiopia, Eritrea, South Sudan, Sudan and Egypt. Millions of people depend on its water for drinking, farming and electricity, which is why cooperation among the basin countries matters for everyone's life.",
  },
  {
    icon: CloudRain,
    titleAr: "الفيضان والسد العالي", titleEn: "The Flood & the High Dam",
    bodyAr: "لآلاف السنين كان النيل بيفيض كل صيف: مية غزيرة جاية من أمطار إثيوبيا بتغمر الأراضي وتسيب وراها طميًا خصبًا — فضل ونقمة في نفس الوقت، لأنه كان بيغرق القرى أحيانًا. السد العالي (١٩٦٠–١٩٧٠) نظّم الحكاية: الفيضان بيتحجز في بحيرة ناصر، والمية بتتوزع بمقادير محسوبة طول السنة، والسد بيولّد كهرباء كمان.",
    bodyEn: "For thousands of years the Nile flooded every summer: heavy water from Ethiopia's rains covered the fields and left rich silt behind — a blessing and a curse at once, since it sometimes drowned villages too. The High Dam (1960–1970) put the story in order: the flood is held in Lake Nasser, the water is shared out in measured amounts all year, and the dam generates electricity too.",
  },
  {
    icon: Triangle,
    titleAr: "الدلتا: مروحة خضراء", titleEn: "The Delta: a Green Fan",
    bodyAr: "شمال القاهرة بيبطأ النيل وينقسم لفرعين — رشيد غربًا ودمياط شرقًا — وبينهم أرض مثلثة خضراء هي الدلتا. شكلها اتعمل عبر آلاف السنين من الطمي اللي النهر كان بيحمله ويرميه عند المصب، فبنت تربة من أخصب ترب العالم، ولسه لحد النهاردة الدلتا هي سلة غذاء مصر.",
    bodyEn: "North of Cairo the Nile slows and splits into two branches — Rosetta to the west and Damietta to the east — with a green triangular land between them: the Delta. Its shape was built over thousands of years from the silt the river carried and dropped at its mouth, making some of the most fertile soil on Earth; to this day the Delta is Egypt's food basket.",
  },
  {
    icon: Landmark,
    titleAr: "«مصر هبة النيل»", titleEn: "“Egypt is the Gift of the Nile”",
    bodyAr: "المؤرخ اليوناني هيرودوت قالها من نحو ٢٥٠٠ سنة: مصر هبة النيل. من غير النهر كانت مصر هتبقى صحراء جافة زي اللي حواليها؛ بميته وطميه قامت على ضفافه واحدة من أقدم حضارات العالم، والمصريون القدام بنوا تقويمهم الزراعي كله على مواعيد فيضانه: مواسم للفيضان والزراعة والحصاد.",
    bodyEn: "The Greek historian Herodotus said it some 2,500 years ago: Egypt is the gift of the Nile. Without the river, Egypt would be dry desert like the land around it; with its water and silt, one of the world's oldest civilisations rose on its banks, and the ancient Egyptians built their whole farming calendar on the flood's timing: seasons of flooding, sowing and harvest.",
  },
  {
    icon: Ruler,
    titleAr: "النيل بالأرقام", titleEn: "The Nile in Numbers",
    bodyAr: "الطول: نحو ٦٬٦٥٠ كم — من أطول أنهار العالم. الاتجاه: من الجنوب إلى الشمال، عكس أنهار كتير. الحوض: نحو ٣ ملايين كم²، يعني تقريبًا عُشر مساحة أفريقيا. المصب: البحر المتوسط عند رشيد ودمياط. وروافده الكبيرة: النيل الأبيض والنيل الأزرق وعطبرة — وبعد عطبرة مفيش ولا رافد واحد لحد البحر.",
    bodyEn: "Length: about 6,650 km — among the longest rivers in the world. Direction: from south to north, the opposite of many rivers. Basin: about 3 million km², roughly a tenth of Africa. Mouth: the Mediterranean Sea at Rosetta and Damietta. Its great tributaries: the White Nile, the Blue Nile and the Atbara — and after Atbara, not a single tributary all the way to the sea.",
  },
];

// ------------------------------------------------------------------
// Quiz — the whole journey in six questions.
// ------------------------------------------------------------------
const QUIZ: { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }[] = [
  { qAr: "نهر النيل بيجري في أي اتجاه؟", qEn: "In which direction does the Nile flow?",
    optionsAr: ["من الشمال إلى الجنوب", "من الجنوب إلى الشمال", "من الشرق إلى الغرب", "من الغرب إلى الشرق"], optionsEn: ["From north to south", "From south to north", "From east to west", "From west to east"], answer: 1,
    whyAr: "منابع النيل في وسط وشرق أفريقيا (الجنوب)، ومصبه في البحر المتوسط شمال مصر.", whyEn: "The Nile's sources are in central and eastern Africa (the south), and its mouth is the Mediterranean, north of Egypt." },
  { qAr: "النيل الأبيض والأزرق بيتقابلوا عند أي مدينة؟", qEn: "At which city do the White and Blue Niles meet?",
    optionsAr: ["أسوان", "القاهرة", "الخرطوم", "جوبا"], optionsEn: ["Aswan", "Cairo", "Khartoum", "Juba"], answer: 2,
    whyAr: "الملتقى الشهير عند الخرطوم، عاصمة السودان — ومنها بيكمل النيلان نهرًا واحدًا.", whyEn: "The famous confluence is at Khartoum, Sudan's capital — from there the two Niles continue as one river." },
  { qAr: "آخر رافد بينضم للنيل قبل ما يوصل مصر هو…", qEn: "The last tributary to join the Nile before it reaches Egypt is…",
    optionsAr: ["نهر عطبرة", "النيل الأزرق", "نهر السوباط", "بحر الغزال"], optionsEn: ["The Atbara River", "The Blue Nile", "The Sobat River", "Bahr el Ghazal"], answer: 0,
    whyAr: "عطبرة بينضم للنيل في السودان، وبعده النيل بيجري نحو ٣٠٠٠ كم في الصحراء من غير أي رافد.", whyEn: "The Atbara joins the Nile in Sudan; after it, the Nile runs some 3,000 km through the desert with no tributary at all." },
  { qAr: "السد العالي اتبنى عند أي مدينة؟", qEn: "Near which city was the High Dam built?",
    optionsAr: ["الأقصر", "أسوان", "القاهرة", "دمياط"], optionsEn: ["Luxor", "Aswan", "Cairo", "Damietta"], answer: 1,
    whyAr: "السد العالي جنوب أسوان، ووراه اتكونت بحيرة ناصر.", whyEn: "The High Dam stands south of Aswan, and Lake Nasser formed behind it." },
  { qAr: "الفرع الشرقي للنيل في الدلتا اسمه فرع…", qEn: "The Nile's eastern Delta branch is called…",
    optionsAr: ["رشيد", "دمياط", "السويس", "بورسعيد"], optionsEn: ["Rosetta", "Damietta", "Suez", "Port Said"], answer: 1,
    whyAr: "دمياط هو الفرع الشرقي، ورشيد هو الغربي — والاتنين بيصبوا في البحر المتوسط.", whyEn: "Damietta is the eastern branch and Rosetta the western one — both pour into the Mediterranean." },
  { qAr: "طول نهر النيل التقريبي قد إيه؟", qEn: "About how long is the River Nile?",
    optionsAr: ["نحو ١٬٥٠٠ كم", "نحو ٣٬٢٠٠ كم", "نحو ٦٬٦٥٠ كم", "نحو ٩٬٠٠٠ كم"], optionsEn: ["About 1,500 km", "About 3,200 km", "About 6,650 km", "About 9,000 km"], answer: 2,
    whyAr: "من بحيرة فيكتوريا لحد البحر المتوسط نحو ٦٬٦٥٠ كم — من أطول أنهار العالم.", whyEn: "From Lake Victoria to the Mediterranean is about 6,650 km — among the longest rivers in the world." },
];

// ------------------------------------------------------------------
// Device-local progress: visited stations + best quiz score.
// ------------------------------------------------------------------
const LS_KEY = "emtehanak.nile.v1";

interface Progress { visited: number[]; bestQuiz: number }

function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Progress>;
      return {
        visited: Array.isArray(p.visited) ? p.visited.filter((n) => typeof n === "number" && n >= 0 && n < STATIONS.length) : [],
        bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      };
    }
  } catch { /* private mode */ }
  return { visited: [], bestQuiz: 0 };
}

function saveProgress(p: Progress) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function NileJourneyScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"journey" | "learn" | "quiz">("journey");
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const bump = (fn: (p: Progress) => Progress) => setProgress((p) => { const n = fn(p); saveProgress(n); return n; });

  // ---- journey state ----
  const [sel, setSel] = useState(0);
  const [stationPicks, setStationPicks] = useState<Record<number, number>>({});
  const station = STATIONS[sel] as Station;
  const visitedSet = new Set(progress.visited);
  const allVisited = progress.visited.length === STATIONS.length;

  const selectStation = (i: number) => {
    setSel(i);
    bump((p) => (p.visited.includes(i) ? p : { ...p, visited: [...p.visited, i].sort((a, b) => a - b) }));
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
      bump((p) => ({ ...p, bestQuiz: Math.max(p.bestQuiz, score) }));
    }
  };

  const optionStyle = (revealed: boolean, isAnswer: boolean, isPick: boolean): CSSProperties =>
    revealed && isAnswer
      ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
      : revealed && isPick
        ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
        : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Waves className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة في نهر النيل", "A Journey Along the Nile")}</span>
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
            "اركب فلوكة وانطلق في أطول رحلة نهرية في المنصة: من بحيرة فيكتوريا، منبع النيل الأبيض، شمالًا عبر مستنقعات السد وملتقى النيلين في الخرطوم وآخر رافد عند عطبرة ولفّة النوبة وأبو سمبل، لحد ما تدخل مصر من السد العالي وتعدي أسوان والأقصر والقاهرة — وتنهي الرحلة عند الدلتا والمصب في البحر المتوسط. ١٠ محطات، وكل محطة ليها حكاية ومعلومة وسؤال.",
            "Board a felucca and set off on the platform's longest river journey: from Lake Victoria, the White Nile's source, north through the Sudd swamps, the meeting of the two Niles at Khartoum, the last tributary at Atbara, the Nubian bend and Abu Simbel — then into Egypt at the High Dam, past Aswan, Luxor and Cairo, ending at the Delta and the Mediterranean mouth. Ten stations, each with its story, a fact and a question.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Sailboat className="h-4 w-4" />
            {L(lang, `محطات زرتها: ${progress.visited.length} من ${STATIONS.length}`, `Stations visited: ${progress.visited.length} of ${STATIONS.length}`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Ruler className="h-4 w-4" />
            {L(lang, `طول الرحلة: نحو ${fmtNum(lang, TOTAL_KM)} كم`, `Journey length: about ${fmtNum(lang, TOTAL_KM)} km`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${progress.bestQuiz} من ${QUIZ.length}`, `Best quiz: ${progress.bestQuiz} of ${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام الرحلة", "Journey sections")}>
        {([
          { id: "journey" as const, ar: "الرحلة والمحطات", en: "Journey & Stations", icon: Compass },
          { id: "learn" as const, ar: "تعلّم", en: "Learn", icon: BookOpen },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold"
            style={tab === tb.id ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "journey" && (
        <>
          {/* The drawn river map — kept LTR: north is up and east is
              on the right of a map, whatever the page direction. */}
          <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "خريطة النيل من المنبع إلى المصب", "Map of the Nile from source to mouth")}>
            <div dir="ltr">
              <svg viewBox="0 0 360 640" className="mx-auto w-full max-w-sm" role="img"
                aria-label={L(lang, `خريطة نهر النيل، والفلوكة الآن عند محطة ${station.nameAr}`, `A map of the River Nile; the felucca is now at ${station.nameEn}`)}>
                {/* land */}
                <rect x="0" y="0" width="360" height="640" rx="18" fill="var(--surface-2)" />
                {/* the Mediterranean */}
                <rect x="0" y="0" width="360" height="58" fill="#8ec9e8" opacity="0.65" />
                <text x="180" y="26" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1d5f86">
                  {L(lang, "البحر المتوسط", "The Mediterranean Sea")}
                </text>
                {/* Lake Victoria */}
                <ellipse cx="110" cy="622" rx="68" ry="16" fill="#4a90c2" opacity="0.9" />
                {/* Lake Albert */}
                <ellipse cx="90" cy="587" rx="17" ry="9" fill="#4a90c2" opacity="0.9" />
                {/* the Sudd wetlands */}
                <ellipse cx="118" cy="540" rx="32" ry="17" fill="#7fae5a" opacity="0.45" />
                {/* Lake Nasser */}
                <path d="M 226 344 C 214 358, 209 380, 205 400 C 212 410, 227 409, 233 396 C 237 378, 235 358, 226 344 Z" fill="#4a90c2" opacity="0.9" />
                {/* Lake Tana */}
                <ellipse cx="318" cy="590" rx="21" ry="11" fill="#4a90c2" opacity="0.9" />
                {/* the Blue Nile */}
                <path d="M 318 590 C 282 578, 232 558, 192 535 C 174 525, 161 516, 152 506" fill="none" stroke="#4a90c2" strokeWidth="6" strokeLinecap="round" />
                {/* the main river, source → Delta split */}
                <path d="M 128 610 C 112 601, 101 594, 96 582 C 104 566, 114 552, 122 538 C 132 524, 144 516, 152 506 C 146 488, 142 470, 140 450 C 158 434, 182 420, 198 406 C 210 392, 220 372, 226 346 C 228 338, 229 330, 230 320 C 224 292, 216 264, 210 236 C 202 200, 194 168, 188 136 C 185 124, 183 116, 182 106"
                  fill="none" stroke="#4a90c2" strokeWidth="9" strokeLinecap="round" />
                <path d="M 128 610 C 112 601, 101 594, 96 582 C 104 566, 114 552, 122 538 C 132 524, 144 516, 152 506 C 146 488, 142 470, 140 450 C 158 434, 182 420, 198 406 C 210 392, 220 372, 226 346 C 228 338, 229 330, 230 320 C 224 292, 216 264, 210 236 C 202 200, 194 168, 188 136 C 185 124, 183 116, 182 106"
                  fill="none" stroke="#bfe0f5" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
                {/* the two Delta branches */}
                <path d="M 182 106 C 168 92, 142 74, 118 58" fill="none" stroke="#4a90c2" strokeWidth="7" strokeLinecap="round" />
                <path d="M 182 106 C 196 92, 224 74, 248 58" fill="none" stroke="#4a90c2" strokeWidth="7" strokeLinecap="round" />
                {/* place labels */}
                <text x="182" y="90" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--dim)">{L(lang, "الدلتا", "The Delta")}</text>
                <text x="288" y="212" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--dim)">{L(lang, "مصر", "Egypt")}</text>
                <text x="66" y="472" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--dim)">{L(lang, "السودان", "Sudan")}</text>
                <text x="196" y="566" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--dim)">{L(lang, "جنوب السودان", "South Sudan")}</text>
                <text x="222" y="624" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--dim)">{L(lang, "أوغندا", "Uganda")}</text>
                <text x="318" y="618" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--dim)">{L(lang, "إثيوبيا", "Ethiopia")}</text>
                <text x="318" y="576" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1d5f86">{L(lang, "بحيرة تانا", "Lake Tana")}</text>
                <text x="262" y="530" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1d5f86">{L(lang, "النيل الأزرق", "Blue Nile")}</text>
                {/* the felucca sails to the selected station */}
                <g style={{ transform: `translate(${station.x}px, ${station.y}px)`, transition: "transform 700ms ease-in-out" }}>
                  <g className="anim-boat-bob">
                    <line x1="0" y1="-20" x2="0" y2="-46" stroke="#6b4420" strokeWidth="2.2" />
                    <polygon points="1.5,-45 1.5,-23 14,-23" fill="#ffffff" stroke="#c9bfa8" strokeWidth="0.8" />
                    <polygon points="-1.5,-41 -1.5,-25 -10,-25" fill="#f3ead8" stroke="#c9bfa8" strokeWidth="0.8" />
                    <polygon points="0,-46 7,-43.5 0,-41" fill="var(--bad)" />
                    <path d="M -15 -20 L 15 -20 L 9.5 -12.5 L -9.5 -12.5 Z" fill="#8a5a2b" />
                  </g>
                </g>
                {/* station dots */}
                {STATIONS.map((s, i) => {
                  const isSel = i === sel;
                  const isVisited = visitedSet.has(i);
                  return (
                    <g key={i} onClick={() => selectStation(i)} style={{ cursor: "pointer" }}>
                      <title>{L(lang, s.nameAr, s.nameEn)}</title>
                      <circle cx={s.x} cy={s.y} r="13"
                        fill={isSel ? "var(--gold)" : isVisited ? "var(--accent)" : "var(--surface)"}
                        stroke={isSel ? "#fff" : "var(--border)"} strokeWidth="2" />
                      <text x={s.x} y={s.y + 4.5} textAnchor="middle" fontSize="12" fontWeight="900"
                        fill={isSel || isVisited ? "#fff" : "var(--ink)"} style={{ pointerEvents: "none" }}>
                        {i + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {/* journey progress */}
            <div className="mt-1 px-1 pb-1">
              <div className="h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={progress.visited.length} aria-valuemin={0} aria-valuemax={STATIONS.length}
                aria-label={L(lang, "تقدم الرحلة", "Journey progress")}>
                <div className="h-full rounded-full transition-all" style={{ width: `${(progress.visited.length / STATIONS.length) * 100}%`, background: "var(--accent)" }} />
              </div>
              <p className="mt-1.5 text-center text-xs font-bold text-dim">
                {allVisited
                  ? L(lang, "أكملت رحلة النيل كلها — من المنبع إلى المصب! 🎉", "You completed the whole Nile journey — source to mouth! 🎉")
                  : L(lang, `أبحرت ${fmtNum(lang, station.km)} كم من المنبع — فاضل ${STATIONS.length - progress.visited.length} محطات`, `You have sailed ${fmtNum(lang, station.km)} km from the source — ${STATIONS.length - progress.visited.length} stations to go`)}
              </p>
            </div>
          </section>

          {/* station selector */}
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "محطات الرحلة", "Journey stations")}>
            {STATIONS.map((s, i) => (
              <button key={i} type="button" onClick={() => selectStation(i)} aria-pressed={i === sel}
                className="flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-start"
                style={i === sel
                  ? { background: "var(--gold)", color: "#fff" }
                  : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black"
                  style={i === sel ? { background: "rgba(255,255,255,0.3)", color: "#fff" } : visitedSet.has(i) ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--dim)" }}>
                  {visitedSet.has(i) && i !== sel ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className="text-xs font-bold leading-snug">{L(lang, s.nameAr, s.nameEn)}</span>
              </button>
            ))}
          </div>

          {/* the selected station */}
          <article key={sel} className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-ink">
                {sel + 1}. {L(lang, station.nameAr, station.nameEn)}
              </h2>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-bold">
              <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2.5 py-1 text-accent">
                <Flag className="h-3.5 w-3.5" /> {L(lang, station.countryAr, station.countryEn)}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-surface2 px-2.5 py-1 text-dim">
                <Ruler className="h-3.5 w-3.5" />
                {station.km === 0
                  ? L(lang, "نقطة البداية — المنبع", "The starting point — the source")
                  : L(lang, `على بعد نحو ${fmtNum(lang, station.km)} كم من المنبع`, `About ${fmtNum(lang, station.km)} km from the source`)}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-ink">{L(lang, station.storyAr, station.storyEn)}</p>
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed text-ink" style={{ background: "var(--gold-soft)" }}>
              <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
              <span><b>{L(lang, "معلومة: ", "Fact: ")}</b>{L(lang, station.factAr, station.factEn)}</span>
            </p>

            {/* the station's quick question */}
            <div className="mt-3 rounded-2xl border border-line p-3.5">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-ink">
                <Compass className="h-4.5 w-4.5 text-accent" /> {L(lang, "سؤال المحطة", "Station question")}
              </h3>
              <p className="mt-1.5 text-sm font-bold leading-snug text-ink">{L(lang, station.q.qAr, station.q.qEn)}</p>
              <div className="mt-2.5 grid grid-cols-1 gap-2">
                {(lang === "ar" ? station.q.optionsAr : station.q.optionsEn).map((opt, oi) => {
                  const pick = stationPicks[sel];
                  const revealed = pick !== undefined;
                  const isAnswer = oi === station.q.answer;
                  const isPick = pick === oi;
                  return (
                    <button key={oi} type="button" disabled={revealed}
                      onClick={() => setStationPicks((p) => ({ ...p, [sel]: oi }))}
                      aria-pressed={isPick}
                      className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                      style={optionStyle(revealed, isAnswer, isPick)}>
                      {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                      {opt}
                    </button>
                  );
                })}
              </div>
              {stationPicks[sel] !== undefined && (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  {L(lang, station.q.whyAr, station.q.whyEn)}
                </p>
              )}
            </div>

            {/* sail on */}
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={sel === 0} onClick={() => selectStation(sel - 1)}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-40"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {L(lang, "المحطة السابقة", "Previous station")}
              </button>
              {sel < STATIONS.length - 1 ? (
                <button type="button" onClick={() => selectStation(sel + 1)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white"
                  style={{ background: "var(--accent)" }}>
                  <Sailboat className="h-4.5 w-4.5" /> {L(lang, "أبحر للمحطة التالية", "Sail to the next station")}
                </button>
              ) : (
                <button type="button" onClick={() => selectStation(0)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white"
                  style={{ background: "var(--accent)" }}>
                  <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "رحلة جديدة من المنبع", "New journey from the source")}
                </button>
              )}
            </div>
          </article>

          {allVisited && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {L(lang, "وصلت البحر المتوسط! 🏆 رحلة كاملة من بحيرة فيكتوريا لحد المصب — بقيت خبير في جغرافيا النيل", "You reached the Mediterranean! 🏆 A full journey from Lake Victoria to the mouth — you are a Nile geography expert now")}
              </p>
              <p className="mt-1 text-sm text-dim">
                {L(lang, "جرّب الاختبار السريع من فوق عشان تثبّت اللي اتعلمته في الرحلة", "Try the quick quiz above to lock in what the journey taught you")}
              </p>
            </div>
          )}
        </>
      )}

      {tab === "learn" && (
        <section aria-label={L(lang, "بطاقات تعلّم النيل", "Nile learning cards")}>
          <p className="mb-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink shadow-sm">
            {L(lang,
              "ست بطاقات بتجمع حكاية النيل كله: فرعاه اللي بيتقابلوا في الخرطوم، والدول الإحداشر اللي بتتشاركه، والفيضان اللي نظّمه السد العالي، والدلتا الخضراء، وليه مصر «هبة النيل»، والنهر بالأرقام.",
              "Six cards that gather the Nile's whole story: its two branches meeting at Khartoum, the eleven countries sharing it, the flood the High Dam organised, the green Delta, why Egypt is “the gift of the Nile”, and the river in numbers.")}
          </p>
          <div className="space-y-3">
            {LEARN.map((c, i) => (
              <article key={i} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <h3 className="flex items-center gap-2.5 font-display text-base font-bold text-ink">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <c.icon className="h-5 w-5" />
                  </span>
                  {L(lang, c.titleAr, c.titleEn)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, c.bodyAr, c.bodyEn)}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار رحلة النيل", "The Nile journey quiz")}>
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
                          style={optionStyle(revealed, isAnswer, isPick)}>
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
                  ? L(lang, "علامة كاملة! انت بقيت قبطان النيل 🏆", "Full marks! You are a true Captain of the Nile 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — رحلتك على النيل علمتك كتير`, `Well done! ${quizScore} of ${QUIZ.length} — your Nile journey taught you a lot`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع أبحر في الرحلة واقرأ المحطات وحاول تاني`, `${quizScore} of ${QUIZ.length} — sail the journey again, read the stations, and retry`)}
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
