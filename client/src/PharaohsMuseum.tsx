// متحف الفراعنة الافتراضي — a virtual museum of the pharaohs.
//
// The student walks three halls — the Kings' Hall, the Temples'
// Hall and the Treasures' Hall — six exhibits in each. Every
// exhibit carries its full story (who / what / where / why it
// matters), one true fact, and one quick question with an
// explained answer, exactly like the stations of the Nile
// journey. A final 6-question quiz gathers the whole museum.
// All content is standard school-curriculum history (Khufu and
// the Great Pyramid, Hatshepsut at Deir el-Bahari, Thutmose III
// at Megiddo, Ramses II at Kadesh and Abu Simbel, Tutankhamun
// and Carter 1922, Karnak and Amun, Luxor and the Opet festival,
// Philae and Isis, Edfu and Horus, the golden mask, the Rosetta
// Stone and Champollion, the Khufu ship, the Narmer Palette,
// Nefertiti and Akhenaten, the Seated Scribe) — built-in
// reference data, nothing fetched, no server action, no points;
// viewed exhibits and the best quiz score persist device-locally,
// like the other labs. Opened from the lab folder's explore,
// trips & history sub-folder. (Second of the seven newly chosen
// features, 2026-12-05; the other five land one by one in later
// edits.)

import { useState, type CSSProperties } from "react";
import {
  BookOpen, Check, ChevronLeft, ChevronRight, Crown, Eye, Feather,
  Gem, Landmark, Lightbulb, Moon, Pyramid, RotateCcw, Scroll, Ship,
  Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Exhibits. Each hall has six pieces; every piece: its era, its
// story, one true fact, and one question with an explained answer.
// ------------------------------------------------------------------
interface PieceQuestion {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

interface Piece {
  nameAr: string; nameEn: string;
  eraAr: string; eraEn: string;
  icon: typeof Crown;
  storyAr: string; storyEn: string;
  factAr: string; factEn: string;
  q: PieceQuestion;
}

interface Hall {
  id: string;
  titleAr: string; titleEn: string;
  introAr: string; introEn: string;
  icon: typeof Crown;
  pieces: Piece[];
}

const HALLS: Hall[] = [
  {
    id: "kings",
    titleAr: "قاعة الملوك", titleEn: "The Kings' Hall",
    introAr: "ستة من أعظم ملوك مصر القديمة: بناة الأهرام، وملكة حكمت كفرعون، وأعظم قائد عسكري، والملك الصبي صاحب الكنز الأشهر.",
    introEn: "Six of ancient Egypt's greatest rulers: the pyramid builders, a queen who ruled as pharaoh, the greatest military commander, and the boy king with the most famous treasure.",
    icon: Crown,
    pieces: [
      {
        nameAr: "الملك خوفو", nameEn: "King Khufu",
        eraAr: "الدولة القديمة — الأسرة الرابعة، نحو ٢٥٦٠ ق.م", eraEn: "Old Kingdom — 4th Dynasty, about 2560 BC",
        icon: Pyramid,
        storyAr: "خوفو هو صاحب الهرم الأكبر بالجيزة — أعظم بناء شيّده الإنسان في العالم القديم. الهرم اتبنى من نحو ٢٫٣ مليون كتلة حجرية، وكان مقبرة الملك وبيته للأبدية في عقيدة المصريين القدام. خوفو حكم نحو ٢٣ سنة، وبعده ابنه خفرع بنى الهرم التاني، وحفيده منكاورع بنى الهرم الأصغر — وأهرامات الجيزة التلاتة لسه واقفة شاهدة بعد أكتر من ٤٥٠٠ سنة.",
        storyEn: "Khufu is the owner of the Great Pyramid of Giza — the greatest building raised by humans in the ancient world. It was built from about 2.3 million stone blocks as the king's tomb and his house for eternity in ancient Egyptian belief. Khufu reigned some 23 years; after him his son Khafre built the second pyramid and his grandson Menkaure the smallest — and the three Giza pyramids still stand witness after more than 4,500 years.",
        factAr: "الهرم الأكبر فضل أطول بناء صنعه الإنسان في العالم لأكتر من ٣٨٠٠ سنة، لحد ما اتبنت كاتدرائيات أوروبا في العصور الوسطى!",
        factEn: "The Great Pyramid stayed the tallest human-made structure on Earth for more than 3,800 years, until Europe's medieval cathedrals were built!",
        q: {
          qAr: "الهرم الأكبر بالجيزة اتبنى في عهد أي ملك؟", qEn: "In which king's reign was the Great Pyramid of Giza built?",
          optionsAr: ["خفرع", "خوفو", "رمسيس الثاني", "توت عنخ آمون"], optionsEn: ["Khafre", "Khufu", "Ramses II", "Tutankhamun"], answer: 1,
          whyAr: "الهرم الأكبر مقبرة الملك خوفو من الأسرة الرابعة — أما خفرع فصاحب الهرم الثاني وأبو الهول.", whyEn: "The Great Pyramid is the tomb of King Khufu of the 4th Dynasty — Khafre owns the second pyramid and the Sphinx.",
        },
      },
      {
        nameAr: "الملك خفرع وأبو الهول", nameEn: "King Khafre & the Sphinx",
        eraAr: "الدولة القديمة — الأسرة الرابعة، نحو ٢٥٣٠ ق.م", eraEn: "Old Kingdom — 4th Dynasty, about 2530 BC",
        icon: Eye,
        storyAr: "خفرع ابن خوفو، بنى الهرم الثاني بالجيزة — بيبان أطول من هرم أبوه لأنه واقف على أرض أعلى ولسه محتفظ بجزء من كسوته الحجرية عند قمته. وقصاد هرمه بيقعد التمثال الأشهر في العالم: أبو الهول، جسم أسد رمز القوة ورأس إنسان رمز الحكمة، منحوت في صخرة واحدة ضخمة وبيحرس هضبة الجيزة من آلاف السنين.",
        storyEn: "Khafre, Khufu's son, built the second pyramid of Giza — it looks taller than his father's because it stands on higher ground and still keeps part of its stone casing at the top. Facing his pyramid sits the most famous statue in the world: the Great Sphinx, a lion's body for strength with a human head for wisdom, carved from one huge rock, guarding the Giza plateau for thousands of years.",
        factAr: "أبو الهول طوله نحو ٧٣ مترًا وارتفاعه نحو ٢٠ مترًا — يعني طوله قد ملعب كرة قدم صغير!",
        factEn: "The Sphinx is about 73 metres long and 20 metres high — as long as a small football pitch!",
        q: {
          qAr: "تمثال أبو الهول عبارة عن…", qEn: "The Great Sphinx is…",
          optionsAr: ["جسم إنسان ورأس أسد", "جسم أسد ورأس إنسان", "جسم حصان ورأس صقر", "جسم ثور ورأس كبش"], optionsEn: ["A human body with a lion's head", "A lion's body with a human head", "A horse's body with a falcon's head", "A bull's body with a ram's head"], answer: 1,
          whyAr: "الجسم جسم أسد رمز القوة، والرأس رأس إنسان رمز العقل والحكمة — والتمثال منسوب لعهد الملك خفرع.", whyEn: "The body is a lion's for strength and the head a human's for mind and wisdom — the statue is attributed to King Khafre's reign.",
        },
      },
      {
        nameAr: "الملكة حتشبسوت", nameEn: "Queen Hatshepsut",
        eraAr: "الدولة الحديثة — الأسرة ١٨، نحو ١٤٧٩–١٤٥٨ ق.م", eraEn: "New Kingdom — 18th Dynasty, about 1479–1458 BC",
        icon: Crown,
        storyAr: "حتشبسوت من أنجح حكام مصر القديمة: كانت زوجة ملك ووصية على العرش، وبعدين أعلنت نفسها فرعونًا وحكمت نحو ٢١ سنة حكمًا ناجحًا سلاميًا، ظهرت فيه في النقوش بزي الملوك واللحية الملكية المستعارة. عهدها مشهور بالبناء والتجارة: معبدها الجنائزي الرائع في الدير البحري بمدرّجاته الصاعدة في حضن جبل القرنة، ورحلتها البحرية الشهيرة إلى بلاد بونت اللي رجعت محمّلة بالذهب والبخور والأشجار العطرية.",
        storyEn: "Hatshepsut is one of ancient Egypt's most successful rulers: a king's wife and regent who then declared herself pharaoh and ruled well and peacefully for about 21 years, shown in carvings in royal dress with the ceremonial false beard. Her reign is famous for building and trade: her magnificent terraced mortuary temple at Deir el-Bahari rising against the Theban mountain, and her famous sea expedition to the Land of Punt, which returned loaded with gold, incense and fragrant trees.",
        factAr: "رحلة بونت منقوشة بالكامل على جدران معبد الدير البحري — لحد النهاردة بنشوف سفنها وبحارتها والبضائع اللي جابوها مرسومة بالتفصيل!",
        factEn: "The Punt expedition is carved in full on the walls of Deir el-Bahari — to this day we can see its ships, sailors and cargo drawn in detail!",
        q: {
          qAr: "الرحلة البحرية الشهيرة في عهد حتشبسوت كانت رايحة فين؟", qEn: "Where did Hatshepsut's famous sea expedition sail to?",
          optionsAr: ["بلاد بونت", "جزيرة كريت", "بلاد الشام", "جزيرة قبرص"], optionsEn: ["The Land of Punt", "The island of Crete", "The Levant", "The island of Cyprus"], answer: 0,
          whyAr: "بعثة بونت البحرية جابت لمصر الذهب والبخور والأبنوس وأشجار المُرّ — وقصتها منقوشة في معبد الدير البحري.", whyEn: "The Punt expedition brought Egypt gold, incense, ebony and myrrh trees — its story is carved at Deir el-Bahari.",
        },
      },
      {
        nameAr: "الملك تحتمس الثالث", nameEn: "King Thutmose III",
        eraAr: "الدولة الحديثة — الأسرة ١٨، نحو ١٤٧٩–١٤٢٥ ق.م", eraEn: "New Kingdom — 18th Dynasty, about 1479–1425 BC",
        icon: Scroll,
        storyAr: "تحتمس الثالث هو أعظم قائد عسكري في مصر القديمة، بيسمّيه المؤرخون «نابليون مصر القديمة»: قاد ١٧ حملة عسكرية ناجحة في آسيا وماخسرش ولا معركة واحدة، وأسّس أول إمبراطورية مصرية بتمتد من الفرات لحد الشلال الرابع في النوبة. أولى معاركه وأشهرها معركة مجدو، اللي خاطر فيها بجيشه وعبر ممرًا جبليًا ضيقًا ففاجأ أعداءه وحقق نصرًا حاسمًا وهو لسه شاب.",
        storyEn: "Thutmose III is ancient Egypt's greatest military commander — historians call him “the Napoleon of ancient Egypt”: he led 17 successful campaigns in Asia without losing a single battle, and founded the first Egyptian empire, stretching from the Euphrates to the Fourth Cataract in Nubia. His first and most famous battle was Megiddo, where he risked his army through a narrow mountain pass, surprised his enemies and won a decisive victory while still young.",
        factAr: "معركة مجدو هي أول معركة في التاريخ تتسجل خططها وتفاصيلها بدقة — منقوشة على جدران معبد الكرنك!",
        factEn: "The Battle of Megiddo is the first battle in history whose plans and details were recorded precisely — carved on the walls of Karnak temple!",
        q: {
          qAr: "أول وأشهر معارك تحتمس الثالث كانت معركة…", qEn: "Thutmose III's first and most famous battle was the Battle of…",
          optionsAr: ["قادش", "مجدو", "أكتيوم", "حتین"], optionsEn: ["Kadesh", "Megiddo", "Actium", "Hattin"], answer: 1,
          whyAr: "مجدو كانت باكورة حملات تحتمس الثالث الـ١٧، وسجّلها كتبة الملك على جدران الكرنك.", whyEn: "Megiddo opened Thutmose III's 17 campaigns, and the king's scribes recorded it on Karnak's walls.",
        },
      },
      {
        nameAr: "الملك رمسيس الثاني", nameEn: "King Ramses II",
        eraAr: "الدولة الحديثة — الأسرة ١٩، نحو ١٢٧٩–١٢١٣ ق.م", eraEn: "New Kingdom — 19th Dynasty, about 1279–1213 BC",
        icon: Sun,
        storyAr: "رمسيس الثاني من أطول ملوك مصر حكمًا: جلس على العرش نحو ٦٦ سنة، وبنى معابد وتماثيل في كل مصر — أبو سمبل والرامسيوم وبهو الكرنك العظيم ومدينته الجديدة «بر رمسيس». وفي السنة الخامسة من حكمه خاض معركة قادش ضد الحيثيين في سوريا، وبعد سنين من الصراع وقّع مع ملكهم أول معاهدة سلام مكتوبة ومعروفة في التاريخ — ونسخة منها معلّقة النهاردة في مقر الأمم المتحدة.",
        storyEn: "Ramses II is one of Egypt's longest-reigning kings: he sat on the throne for about 66 years and raised temples and statues all over Egypt — Abu Simbel, the Ramesseum, Karnak's great hall and his new city, Pi-Ramesses. In the fifth year of his reign he fought the Battle of Kadesh against the Hittites in Syria, and after years of conflict he signed with their king the first written peace treaty known in history — a copy of it hangs today at the United Nations headquarters.",
        factAr: "رمسيس الثاني عاش لحد ما بقى عمره نحو ٩٠ سنة، وشاف أحفاد أحفاده — وأكتر من ١٠٠ ابن وبنت من نسله!",
        factEn: "Ramses II lived to about 90 years old, saw his great-great-grandchildren — and had more than 100 sons and daughters!",
        q: {
          qAr: "معركة قادش خاضها رمسيس الثاني ضد مين؟", qEn: "At Kadesh, Ramses II fought against whom?",
          optionsAr: ["الفرس", "الحيثيين", "الرومان", "الهكسوس"], optionsEn: ["The Persians", "The Hittites", "The Romans", "The Hyksos"], answer: 1,
          whyAr: "قادش كانت ضد الحيثيين ملوك الأناضول، وانتهى الصراع بين الدولتين بأول معاهدة سلام مكتوبة في التاريخ.", whyEn: "Kadesh was fought against the Hittites of Anatolia, and the two powers ended their conflict with history's first written peace treaty.",
        },
      },
      {
        nameAr: "الملك توت عنخ آمون", nameEn: "King Tutankhamun",
        eraAr: "الدولة الحديثة — الأسرة ١٨، نحو ١٣٣٢–١٣٢٣ ق.م", eraEn: "New Kingdom — 18th Dynasty, about 1332–1323 BC",
        icon: Sparkles,
        storyAr: "توت عنخ آمون «الملك الصبي»: اعتلى العرش طفلًا عمره نحو ٩ سنين، ومات شابًا نحو ١٩ سنة بعد حكم قصير أعاد فيه عبادة آمون بعد ثورة أبيه أخناتون الدينية. شهرته العالمية مش من إنجازات حكمه، لكن من مقبرته: سنة ١٩٢٢ اكتشف هوارد كارتر مقبرته في وادي الملوك كاملة بكنوزها — أكتر من ٥٠٠٠ قطعة — لأنها المقبرة الملكية الوحيدة اللي نجت من لصوص المقابر، فبقى نافذتنا الأوضح على كنوز الفراعنة.",
        storyEn: "Tutankhamun is “the boy king”: he took the throne as a child of about 9 and died young, around 19, after a short reign in which he restored the worship of Amun after his father Akhenaten's religious revolution. His world fame comes not from his reign but from his tomb: in 1922 Howard Carter found it in the Valley of the Kings complete with its treasures — more than 5,000 objects — the only royal tomb to escape the tomb robbers, making it our clearest window onto the pharaohs' riches.",
        factAr: "عالم الآثار هوارد كارتر فضل يدور على المقبرة ٥ سنين، وكان ممولّه اللورد كارنارفون على وشك يوقف التمويل قبل الاكتشاف بأسابيع!",
        factEn: "Archaeologist Howard Carter searched for the tomb for 5 years, and his funder Lord Carnarvon was about to stop the money just weeks before the discovery!",
        q: {
          qAr: "مين اكتشف مقبرة توت عنخ آمون سنة ١٩٢٢؟", qEn: "Who discovered Tutankhamun's tomb in 1922?",
          optionsAr: ["شامبليون", "هوارد كارتر", "زاهي حواس", "أوجست مارييت"], optionsEn: ["Champollion", "Howard Carter", "Zahi Hawass", "Auguste Mariette"], answer: 1,
          whyAr: "كارتر اكتشف درج المقبرة في نوفمبر ١٩٢٢، ولما بص من الفتحة قال كلمته الشهيرة: «أرى أشياء رائعة».", whyEn: "Carter found the tomb's staircase in November 1922, and peering through the opening he said his famous words: “I see wonderful things.”",
        },
      },
    ],
  },
  {
    id: "temples",
    titleAr: "قاعة المعابد", titleEn: "The Temples' Hall",
    introAr: "ستة معابد عظيمة على ضفاف النيل: أكبر مجمع ديني في العالم القديم، ومعبد الإلهة إيزيس، وأكمل معبد مصري محفوظ لحد النهاردة.",
    introEn: "Six great temples on the Nile's banks: the largest religious complex of the ancient world, the temple of the goddess Isis, and the best-preserved Egyptian temple of all.",
    icon: Landmark,
    pieces: [
      {
        nameAr: "معبد الكرنك", nameEn: "Karnak Temple",
        eraAr: "الأقصر — اتبنى واتوسّع عبر نحو ٢٠٠٠ سنة", eraEn: "Luxor — built and enlarged over some 2,000 years",
        icon: Landmark,
        storyAr: "الكرنك مش معبد واحد، ده مدينة معابد: أكبر مجمع ديني اتبنى في العالم القديم، على ضفة النيل الشرقية في الأقصر. أجيال من الملوك بنوا ووسّعوا فيه نحو ٢٠٠٠ سنة، وقلبه معبد الإله آمون-رع وبهو الأعمدة العظيم: ١٣٤ عمودًا ضخمًا في صفوف، أطولها نحو ٢١ مترًا — غابة حجرية كان سقفها بيخلي نور الشمس يدخل في خطوط ساحرة. وفيه البحيرة المقدسة ومسلات حتشبسوت وتحتمس، وأمامه طريق الكباش اللي بيربطه بمعبد الأقصر.",
        storyEn: "Karnak is not one temple but a city of temples: the largest religious complex ever built in the ancient world, on the Nile's east bank at Luxor. Generations of kings built and enlarged it for some 2,000 years; at its heart stands the temple of Amun-Ra and the Great Hypostyle Hall — 134 giant columns in rows, the tallest about 21 metres, a stone forest whose roof once let the sunlight fall in magical lines. It also holds the sacred lake, the obelisks of Hatshepsut and Thutmose, and the avenue of ram-headed sphinxes linking it to Luxor Temple.",
        factAr: "بهو أعمدة الكرنك مساحته تكفي إنها تشيل كاتدرائية نوتردام الباريسية المشهورة كلها جواه!",
        factEn: "Karnak's hypostyle hall is so vast that the whole of Paris's famous Notre-Dame Cathedral could fit inside it!",
        q: {
          qAr: "معبد الكرنك كان مكرّسًا أساسًا لعبادة الإله…", qEn: "Karnak Temple was dedicated mainly to the god…",
          optionsAr: ["حورس", "آمون-رع", "أوزيريس", "أنوبيس"], optionsEn: ["Horus", "Amun-Ra", "Osiris", "Anubis"], answer: 1,
          whyAr: "آمون-رع كان كبير آلهة طيبة، والكرنك بيته الأعظم — مع معبدين أصغر لزوجته موت وابنه خونسو (ثالوث طيبة).", whyEn: "Amun-Ra was the chief god of Thebes and Karnak his greatest house — with smaller temples for his wife Mut and son Khonsu, the Theban Triad.",
        },
      },
      {
        nameAr: "معبد الأقصر", nameEn: "Luxor Temple",
        eraAr: "الأقصر — بناه أساسًا أمنحتب الثالث ورمسيس الثاني", eraEn: "Luxor — built mainly by Amenhotep III and Ramses II",
        icon: Landmark,
        storyAr: "معبد الأقصر واقف في قلب مدينة الأقصر الحديثة على الضفة الشرقية للنيل، بناه أساسًا الملك أمنحتب الثالث وكمّله رمسيس الثاني اللي حط تماثيله الضخمة ومسلتيه عند مدخله — واحدة منهم لسه مكانها، والتانية سافرت لباريس وبتزين ميدان الكونكورد من سنة ١٨٣٦. المعبد كان قلب «عيد الأوبت» السنوي: موكب مهيب بيحمل تماثيل الآلهة من الكرنك للأقصر على طريق الكباش طوله نحو ٣ كم احتفالًا بالفيضان وتجديد قوة الملك.",
        storyEn: "Luxor Temple stands in the heart of the modern city on the Nile's east bank, built mainly by Amenhotep III and completed by Ramses II, who set his giant statues and two obelisks at its entrance — one still stands there; the other travelled to Paris and has adorned the Place de la Concorde since 1836. The temple was the heart of the yearly Opet Festival: a grand procession carrying the gods' statues from Karnak to Luxor along the 3 km Avenue of Sphinxes, celebrating the flood and renewing the king's power.",
        factAr: "طريق الكباش بين الكرنك والأقصر فيه أكتر من ١٠٠٠ تمثال على هيئة أبو الهول، واتفتح للزيارة بعد ترميمه في احتفال عالمي سنة ٢٠٢١!",
        factEn: "The Avenue of Sphinxes between Karnak and Luxor holds more than 1,000 sphinx statues, and it reopened to visitors after restoration in a world-famous ceremony in 2021!",
        q: {
          qAr: "عيد الأوبت كان موكبًا بين معبدي…", qEn: "The Opet Festival was a procession between the temples of…",
          optionsAr: ["إدفو ودندرة", "الكرنك والأقصر", "فيلة وأسوان", "أبو سمبل وكلابشة"], optionsEn: ["Edfu and Dendera", "Karnak and Luxor", "Philae and Aswan", "Abu Simbel and Kalabsha"], answer: 1,
          whyAr: "في عيد الأوبت كانت تماثيل آمون وموت وخونسو بتتنقل من الكرنك لمعبد الأقصر برًا على طريق الكباش أو نيلًا بالمراكب.", whyEn: "At Opet, the statues of Amun, Mut and Khonsu travelled from Karnak to Luxor Temple, by the Avenue of Sphinxes or by boat on the Nile.",
        },
      },
      {
        nameAr: "معبدا أبو سمبل", nameEn: "Abu Simbel Temples",
        eraAr: "النوبة — بناهما رمسيس الثاني، نحو ١٢٦٤ ق.م", eraEn: "Nubia — built by Ramses II, about 1264 BC",
        icon: Sun,
        storyAr: "في أقصى جنوب مصر، على ضفة بحيرة ناصر، نحت رمسيس الثاني معبدين في قلب الجبل: الكبير لنفسه واجهته ٤ تماثيل جالسة له ارتفاع الواحد نحو ٢٠ مترًا، والصغير لزوجته المحبوبة نفرتاري — من المرات النادرة اللي ملكة خدت فيها معبدًا بنفس حجم تكريم الملك. والمعبد الكبير مصمم فلكيًا بحيث تدخل الشمس مرتين في السنة (٢٢ فبراير و٢٢ أكتوبر) لحد قدس الأقداس فتنوّر تماثيل الآلهة والملك في الداخل.",
        storyEn: "In Egypt's far south, on Lake Nasser's shore, Ramses II carved two temples into the mountain: the Great Temple for himself, its facade four seated statues of him each about 20 metres high, and the Small Temple for his beloved wife Nefertari — one of the rare times a queen received a temple of such honour. The Great Temple is aligned astronomically so that twice a year (22 February and 22 October) the sun's rays reach the innermost sanctuary and light up the statues of the gods and the king.",
        factAr: "أبو سمبل اتنقل بالكامل في الستينيات: اليونسكو قطّعته لأكتر من ١٠٠٠ كتلة وركّبته في مكان أعلى بـ٦٥ مترًا عشان مية بحيرة ناصر ما تغرّقهوش!",
        factEn: "Abu Simbel was moved completely in the 1960s: UNESCO cut it into more than 1,000 blocks and rebuilt it 65 metres higher so Lake Nasser's water would not drown it!",
        q: {
          qAr: "شمس أبو سمبل بتدخل لقدس الأقداس مرتين في السنة — في فبراير و…", qEn: "Abu Simbel's sun enters the sanctuary twice a year — in February and…",
          optionsAr: ["يونيو", "أكتوبر", "ديسمبر", "أبريل"], optionsEn: ["June", "October", "December", "April"], answer: 1,
          whyAr: "التعامد بيحصل يومي ٢٢ فبراير و٢٢ أكتوبر تقريبًا، وبيحتفل بيه مهرجان شمس أبو سمبل العالمي.", whyEn: "The alignment happens around 22 February and 22 October, celebrated by the international Abu Simbel Sun Festival.",
        },
      },
      {
        nameAr: "معبد فيلة", nameEn: "Philae Temple",
        eraAr: "أسوان — العصر البطلمي، على جزيرة أجيليكا", eraEn: "Aswan — Ptolemaic era, on Agilkia Island",
        icon: Landmark,
        storyAr: "معبد فيلة جوهرة جزيرة في النيل عند أسوان، مكرّس للإلهة إيزيس — أم حورس ورمز الأمومة والسحر عند المصريين القدام. المعبد اتبنى أغلبه في العصر البطلمي، وكان آخر معقل للكتابة الهيروغليفية: آخر نقش هيروغليفي معروف في التاريخ اتكتب على جدرانه سنة ٣٩٤ م. ولما غمرته مية السد، نقلته اليونسكو حجرًا حجرًا في السبعينيات إلى جزيرة أجيليكا المجاورة فبقى بيستقبل زواره لحد النهاردة.",
        storyEn: "Philae is a jewel of an island temple in the Nile at Aswan, dedicated to the goddess Isis — mother of Horus and the ancient Egyptians' symbol of motherhood and magic. Built mostly in the Ptolemaic era, it was the last stronghold of hieroglyphic writing: the last known hieroglyphic inscription in history was carved on its walls in AD 394. When the dam's water flooded it, UNESCO moved it stone by stone in the 1970s to neighbouring Agilkia Island, where it welcomes visitors to this day.",
        factAr: "معبد فيلة فضل من آخر المعابد الوثنية شغالة في مصر — اتقفل رسميًا في القرن السادس الميلادي بس!",
        factEn: "Philae was among the last pagan temples still active in Egypt — it was officially closed only in the 6th century AD!",
        q: {
          qAr: "معبد فيلة مكرّس لعبادة الإلهة…", qEn: "Philae Temple is dedicated to the goddess…",
          optionsAr: ["حتحور", "إيزيس", "سخمت", "ماعت"], optionsEn: ["Hathor", "Isis", "Sekhmet", "Maat"], answer: 1,
          whyAr: "إيزيس هي بطلة أسطورة أوزيريس الشهيرة وأم حورس — وفيلة كانت مركز عبادتها الأكبر في جنوب مصر.", whyEn: "Isis is the heroine of the famous Osiris myth and the mother of Horus — Philae was her greatest cult centre in southern Egypt.",
        },
      },
      {
        nameAr: "معبد إدفو", nameEn: "Edfu Temple",
        eraAr: "إدفو — العصر البطلمي، ٢٣٧–٥٧ ق.م", eraEn: "Edfu — Ptolemaic era, 237–57 BC",
        icon: Eye,
        storyAr: "معبد إدفو هو أكمل معبد مصري قديم وصل لنا تقريبًا بحالته الأصلية: اتبنى في العصر البطلمي على الضفة الغربية للنيل بين الأقصر وأسوان، واتدفن تحت الرمل والبيوت قرون لحد ما اتكشف في القرن الـ١٩ — وعشان كده أسقفه وأعمدته ونقوشه محفوظة بشكل مدهش. المعبد مكرّس للإله حورس الصقر، وعلى جدرانه منقوشة أسطورة صراع حورس مع عمه ست، ونصوص طقسية بتعتبر كنزًا لعلماء المصريات.",
        storyEn: "Edfu Temple is the most complete ancient Egyptian temple to survive almost in its original state: built in the Ptolemaic era on the Nile's west bank between Luxor and Aswan, it lay buried under sand and houses for centuries until it was uncovered in the 19th century — which is why its roofs, columns and carvings are astonishingly preserved. It is dedicated to Horus the falcon, and its walls carry the myth of Horus's struggle against his uncle Seth, plus ritual texts that are a treasure for Egyptologists.",
        factAr: "بناء معبد إدفو خد نحو ١٨٠ سنة — أجيال من الملوك البطالمة اشتغلوا فيه واحد ورا التاني!",
        factEn: "Building Edfu Temple took about 180 years — generations of Ptolemaic kings worked on it one after another!",
        q: {
          qAr: "معبد إدفو مكرّس للإله…", qEn: "Edfu Temple is dedicated to the god…",
          optionsAr: ["حورس الصقر", "أنوبيس", "بتاح", "سوبك التمساح"], optionsEn: ["Horus the Falcon", "Anubis", "Ptah", "Sobek the Crocodile"], answer: 0,
          whyAr: "حورس، ابن أوزيريس وإيزيس، هو إله إدفو — وعند مدخل المعبد بيقف تمثاله الشهير على هيئة صقر من الجرانيت الأسود.", whyEn: "Horus, son of Osiris and Isis, is Edfu's god — his famous black-granite falcon statue stands at the temple's entrance.",
        },
      },
      {
        nameAr: "معبد حتشبسوت — الدير البحري", nameEn: "Hatshepsut's Temple — Deir el-Bahari",
        eraAr: "الأقصر الغربية — صمّمه المهندس سننموت", eraEn: "West Luxor — designed by the architect Senenmut",
        icon: Landmark,
        storyAr: "في حضن جبل القرنة بالبر الغربي للأقصر بيصعد معبد حتشبسوت الجنائزي في ٣ مدرّجات واسعة بتربطها منحدرات، كأنه جزء من الجبل نفسه — تصميم عبقري للمهندس سننموت، مستشار الملكة المقرب. جدرانه بتحكي أشهر قصتين في عهدها: رحلة بونت البحرية، وقصة ميلادها الإلهي. والمعبد واقف في وادٍ مقدس جنب مقابر وادي الملوك، ومقابر نبلاء الدولة الحديثة من حواليه.",
        storyEn: "Against the Theban mountain on Luxor's west bank, Hatshepsut's mortuary temple rises in 3 wide terraces joined by ramps, as if it were part of the mountain itself — a genius design by the architect Senenmut, the queen's close adviser. Its walls tell the two most famous stories of her reign: the sea expedition to Punt, and the tale of her divine birth. The temple stands in a sacred valley beside the Valley of the Kings, surrounded by the tombs of New Kingdom nobles.",
        factAr: "المهندس سننموت كان من عامة الشعب ووصل لأعلى المناصب في عهد حتشبسوت — وبنى لنفسه مقبرتين، واحدة منهم تحت معبد الملكة نفسها!",
        factEn: "The architect Senenmut was a commoner who rose to the highest offices under Hatshepsut — and he built himself two tombs, one of them beneath the queen's own temple!",
        q: {
          qAr: "مين المهندس اللي صمّم معبد حتشبسوت بالدير البحري؟", qEn: "Which architect designed Hatshepsut's temple at Deir el-Bahari?",
          optionsAr: ["إمحوتب", "سننموت", "خع خبر", "أمنحتب بن حابو"], optionsEn: ["Imhotep", "Senenmut", "Kha", "Amenhotep son of Hapu"], answer: 1,
          whyAr: "سننموت هو مهندس الملكة ومربّي ابنتها — أما إمحوتب فمهندس الهرم المدرج قبلها بأكتر من ١٠٠٠ سنة.", whyEn: "Senenmut was the queen's architect and her daughter's tutor — Imhotep designed the Step Pyramid more than 1,000 years earlier.",
        },
      },
    ],
  },
  {
    id: "treasures",
    titleAr: "قاعة الكنوز", titleEn: "The Treasures' Hall",
    introAr: "ست قطع غيّرت فهمنا لمصر القديمة: قناع من ذهب خالص، وحجر فكّ شفرة الهيروغليفية، وصلاية سجّلت أول توحيد للبلاد.",
    introEn: "Six pieces that changed how we understand ancient Egypt: a mask of solid gold, a stone that unlocked the hieroglyphs, and a palette recording the country's first unification.",
    icon: Gem,
    pieces: [
      {
        nameAr: "القناع الذهبي لتوت عنخ آمون", nameEn: "Tutankhamun's Golden Mask",
        eraAr: "الأسرة ١٨ — من مقبرة الملك، ١٩٢٢", eraEn: "18th Dynasty — from the king's tomb, 1922",
        icon: Gem,
        storyAr: "أشهر قطعة أثرية في العالم: قناع موت من الذهب الخالص كان بيغطي رأس مومياء الملك الصبي، مرصّع باللازورد والفيروز والزجاج الملون، بيلمع بخطوط النمس الملكي واللحية المستعارة وعيني الملك المرسومة بدقة تحسسك إنه بيبصلك. القناع وزنه نحو ١٠ كجم من الذهب، واتلاقى في مكانه على المومياء لما كارتر فتح التابوت سنة ١٩٢٥ — والنهاردة هو نجمة المتحف المصري ووش مصر الأشهر قدام العالم.",
        storyEn: "The most famous artefact in the world: a death mask of solid gold that covered the boy king's mummy, inlaid with lapis lazuli, turquoise and coloured glass, gleaming with the royal nemes stripes, the ceremonial beard, and eyes drawn so precisely you feel the king watching you. The mask weighs about 10 kg of gold and was found in place on the mummy when Carter opened the coffin in 1925 — today it is the Egyptian Museum's star and Egypt's most famous face to the world.",
        factAr: "وش القناع مش شبه عشوائي: هو صورة مثالية للملك نفسه زي ما الفراعنة كانوا بيحبوا يتصوروا في العالم الآخر — شباب دائم وجمال كامل.",
        factEn: "The mask's face is no random likeness: it is the king's idealised portrait as the pharaohs wished to appear in the afterlife — forever young and perfect.",
        q: {
          qAr: "قناع توت عنخ آمون الذهبي وزنه التقريبي…", qEn: "Tutankhamun's golden mask weighs about…",
          optionsAr: ["١ كجم", "١٠ كجم", "٥٠ كجم", "١٠٠ كجم"], optionsEn: ["1 kg", "10 kg", "50 kg", "100 kg"], answer: 1,
          whyAr: "القناع مصنوع من الذهب الخالص المرصّع بالأحجار، ووزنه نحو ١٠٫٢ كجم — أما التابوت الداخلي الذهبي فوزنه نحو ١١٠ كجم!", whyEn: "The mask is solid gold inlaid with stones and weighs about 10.2 kg — the innermost golden coffin weighs some 110 kg!",
        },
      },
      {
        nameAr: "حجر رشيد", nameEn: "The Rosetta Stone",
        eraAr: "العصر البطلمي — مرسوم من ١٩٦ ق.م، واتلاقى ١٧٩٩", eraEn: "Ptolemaic era — a decree of 196 BC, found in 1799",
        icon: Scroll,
        storyAr: "حجر رشيد هو مفتاح حضارة كاملة: لوح من الجرانيت الأسود عليه مرسوم ملكي واحد مكتوب ٣ مرات — بالهيروغليفية (كتابة المعابد المقدسة)، وبالديموطيقية (كتابة الشعب اليومية)، وباليونانية (لغة الحكام البطالمة). جنود فرنسيون لقوه سنة ١٧٩٩ عند مدينة رشيد وهم بيبنوا حصن، وبعد دراسات سنين قدر الشاب الفرنسي جان فرانسوا شامبليون سنة ١٨٢٢ يفك شفرة الهيروغليفية بمقارنة النصوص التلاتة — فاتفتح باب قراءة ٣٠٠٠ سنة من تاريخ مصر المكتوب.",
        storyEn: "The Rosetta Stone is the key to a whole civilisation: a black granite slab bearing one royal decree written 3 times — in hieroglyphs (the sacred temple script), in Demotic (the people's everyday script), and in Greek (the language of the Ptolemaic rulers). French soldiers found it in 1799 near the city of Rosetta while building a fort, and after years of study the young Frenchman Jean-François Champollion cracked the hieroglyphs in 1822 by comparing the three texts — opening the door to reading 3,000 years of Egypt's written history.",
        factAr: "شامبليون كان بيشتغل على فك الشفرة من وهو طفل معجزة في اللغات — ولما وصل للحل سنة ١٨٢٢ جري على أخوه وهو بيصرخ «لقيتها!» ووقع من الإغماء من الفرحة!",
        factEn: "Champollion, a child prodigy in languages, had worked on the code for years — when he solved it in 1822 he ran to his brother crying “I've found it!” and fainted with joy!",
        q: {
          qAr: "حجر رشيد مكتوب عليه نفس المرسوم بكام كتابة مختلفة؟", qEn: "In how many different scripts is the Rosetta Stone's decree written?",
          optionsAr: ["كتابة واحدة", "كتابتين", "٣ كتابات", "٥ كتابات"], optionsEn: ["One script", "Two scripts", "Three scripts", "Five scripts"], answer: 2,
          whyAr: "الهيروغليفية والديموطيقية واليونانية — والمقارنة بينهم هي اللي مكّنت شامبليون من فك الشفرة.", whyEn: "Hieroglyphic, Demotic and Greek — comparing them is what allowed Champollion to break the code.",
        },
      },
      {
        nameAr: "مركب خوفو الشمسية", nameEn: "Khufu's Solar Ship",
        eraAr: "الأسرة الرابعة — اتلاقت سنة ١٩٥٤ جنوب الهرم الأكبر", eraEn: "4th Dynasty — found in 1954 south of the Great Pyramid",
        icon: Ship,
        storyAr: "سنة ١٩٥٤، العمال بينضفوا جنوب الهرم الأكبر لقوا حفرة مسقوفة بألواح حجرية ضخمة، وجواها كنز خشبي: مركب ملكية كاملة مفككة ١٢٢٤ قطعة مرتبة بعناية، من خشب الأرز المستورد من لبنان. خبراء الترميم بقيادة الحاج أحمد يوسف ركّبوها على مدى سنين فطلعت مركب طولها نحو ٤٣ مترًا — أكبر وأقدم مركب خشبية محفوظة في العالم. المصريون دفنوها جنب الملك عشان تكون «مركب الشمس» اللي يبحر بيها في العالم الآخر، والنهاردة معروضة في المتحف المصري الكبير.",
        storyEn: "In 1954, workers clearing the south side of the Great Pyramid found a pit roofed with huge stone slabs, and inside it a wooden treasure: a complete royal ship, dismantled into 1,224 carefully arranged pieces of cedar wood imported from Lebanon. Restorers led by Hag Ahmed Youssef reassembled it over years into a vessel about 43 metres long — the largest and oldest preserved wooden ship in the world. The Egyptians buried it beside the king as the “solar boat” he would sail in the afterlife; today it is displayed at the Grand Egyptian Museum.",
        factAr: "المركب اتركّبت من غير ولا مسمار معدني واحد — قطعها مربوطة ومخيطة بالحبال والأوتاد الخشبية زي ما صممها بناة الفراعنة بالظبط!",
        factEn: "The ship was reassembled without a single metal nail — its pieces are lashed and pegged with ropes and wooden pins, exactly as the pharaohs' builders designed it!",
        q: {
          qAr: "مركب خوفو اتلاقت سنة كام؟", qEn: "In which year was Khufu's ship found?",
          optionsAr: ["١٩٢٢", "١٩٥٤", "١٧٩٩", "٢٠٠٥"], optionsEn: ["1922", "1954", "1799", "2005"], answer: 1,
          whyAr: "اتلاقت سنة ١٩٥٤ في حفرة جنوب الهرم الأكبر — أما ١٩٢٢ فسنة اكتشاف مقبرة توت عنخ آمون، و١٧٩٩ سنة العثور على حجر رشيد.", whyEn: "It was found in 1954 in a pit south of the Great Pyramid — 1922 was Tutankhamun's tomb, and 1799 the Rosetta Stone.",
        },
      },
      {
        nameAr: "صلاية الملك نعرمر", nameEn: "The Narmer Palette",
        eraAr: "نحو ٣١٠٠ ق.م — بداية التاريخ المصري المكتوب", eraEn: "About 3100 BC — the start of written Egyptian history",
        icon: Feather,
        storyAr: "لوح حجري صغير على شكل درع، لكنه من أهم وثائق التاريخ البشري: صلاية الملك نعرمر (مينا)، أول ملوك مصر الموحدة. على وشها الملك لابس تاج مصر العليا (الجنوب) وبيهزم عدوًا، وعلى ضهرها لابس تاج مصر السفلى (الشمال) في موكب نصر — يعني الملك بقى سيد القطرين بعد ما وحّد الجنوب والشمال في دولة واحدة نحو سنة ٣١٠٠ ق.م، بداية أطول حضارة مستمرة في التاريخ. الصلاية اتلاقت في معبد هيراكونبوليس (الكوم الأحمر) واتعرضت في المتحف المصري.",
        storyEn: "A small shield-shaped stone slab that is one of the most important documents in human history: the Palette of King Narmer (Menes), the first king of a united Egypt. On one face the king wears the crown of Upper Egypt (the south) defeating an enemy; on the other he wears the crown of Lower Egypt (the north) in a victory procession — the king had become lord of the Two Lands after uniting south and north into one state around 3100 BC, the start of the longest continuous civilisation in history. The palette was found at Hierakonpolis and is displayed at the Egyptian Museum.",
        factAr: "اسم نعرمر مكتوب على الصلاية بهيروغليفي بدائي: سمكة السلّور (نعر) وإزميل (مر) — من أقدم ما كُتب من أسماء الملوك في التاريخ!",
        factEn: "Narmer's name is written on the palette in early hieroglyphs: a catfish (nar) and a chisel (mer) — among the oldest royal names ever written!",
        q: {
          qAr: "صلاية نعرمر بتوثّق حدث تاريخي عظيم هو…", qEn: "The Narmer Palette records the great historical event of…",
          optionsAr: ["بناء الهرم الأكبر", "توحيد قطرَي مصر", "معركة قادش", "اكتشاف الكتابة"], optionsEn: ["Building the Great Pyramid", "Uniting the Two Lands of Egypt", "The Battle of Kadesh", "Inventing writing"], answer: 1,
          whyAr: "الملك بيظهر بتاج الجنوب على وش وبتاج الشمال على الوش التاني — رمز إنه وحّد القطرين في دولة واحدة.", whyEn: "The king appears with the southern crown on one face and the northern crown on the other — the symbol that he united the Two Lands into one state.",
        },
      },
      {
        nameAr: "تمثال نفرتيتي النصفي", nameEn: "The Bust of Nefertiti",
        eraAr: "الأسرة ١٨ — من تل العمارنة، اتلاقى ١٩١٢", eraEn: "18th Dynasty — from Amarna, found in 1912",
        icon: Sparkles,
        storyAr: "أشهر وش ملكي في فن العالم القديم: التمثال النصفي للملكة نفرتيتي، زوجة الملك أخناتون صاحب ثورة التوحيد الدينية، مصنوع من الحجر الجيري الملوّن بتاجها الأزرق الطويل المميز وطوقها الملوّن. نحّاته تحتمس صنعه نموذجًا في ورشته بمدينة العمارنة نحو ١٣٤٥ ق.م، وفضل مدفون في أنقاض الورشة لحد ما بعثة ألمانية لقته سنة ١٩١٢ — ومن وقتها وهو معروض في متحف برلين، ومصر بتطالب برجوعه لحد النهاردة.",
        storyEn: "The most famous royal face in ancient art: the painted limestone bust of Queen Nefertiti, wife of Akhenaten, the king of the monotheism revolution, wearing her distinctive tall blue crown and colourful collar. Her sculptor Thutmose made it as a workshop model in the city of Amarna around 1345 BC, and it lay buried in the workshop's ruins until a German mission found it in 1912 — since then it has been displayed in Berlin, and Egypt still calls for its return today.",
        factAr: "عين التمثال الشمال فاضية من غير بؤبؤ — لأن التمثال كان نموذج تدريب في ورشة النحات، مش قطعة نهائية للعرض!",
        factEn: "The bust's left eye has no pupil — because the bust was a training model in the sculptor's workshop, not a finished display piece!",
        q: {
          qAr: "الملكة نفرتيتي كانت زوجة أي ملك؟", qEn: "Queen Nefertiti was the wife of which king?",
          optionsAr: ["رمسيس الثاني", "أخناتون", "خوفو", "تحتمس الثالث"], optionsEn: ["Ramses II", "Akhenaten", "Khufu", "Thutmose III"], answer: 1,
          whyAr: "نفرتيتي زوجة أخناتون، ملك العمارنة اللي دعا لتوحيد الإله آتون قرص الشمس — وهي أم زوجة توت عنخ آمون في الغالب.", whyEn: "Nefertiti was the wife of Akhenaten, the Amarna king who preached the one god Aten, the sun disc — and most likely the mother-in-law of Tutankhamun.",
        },
      },
      {
        nameAr: "تمثال الكاتب الجالس", nameEn: "The Seated Scribe",
        eraAr: "الدولة القديمة — الأسرة الخامسة، من سقارة", eraEn: "Old Kingdom — 5th Dynasty, from Saqqara",
        icon: Scroll,
        storyAr: "من أجمل تماثيل الدولة القديمة وأكثرها واقعية: كاتب جالس متربّع، لفافة البردي على رجليه والقلم في إيده، وعينيه المرصّعة بالكريستال والكوارتز بتبان حية لدرجة إن عمال الحفر اللي لقوه سنة ١٨٥٠ في سقارة اتخضّوا منها! التمثال بيحتفي بمهنة الكاتب، صاحب أرقى وظيفة في مصر القديمة: هو اللي بيسجّل الضرائب والمحاصيل والأوامر، و«الكاتب» عند الفراعنة كان بوابة الترقّي والمجد — وعشان كده أغلب تماثيل الكتبة اتعملت بنفس الحرفية دي.",
        storyEn: "One of the Old Kingdom's finest and most lifelike statues: a scribe sitting cross-legged, a papyrus roll on his lap and a pen in his hand, his eyes inlaid with crystal and quartz so alive that the diggers who found him at Saqqara in 1850 were startled by them! The statue honours the scribe's profession, the most prestigious job in ancient Egypt: he recorded taxes, harvests and orders, and “scribe” was the gateway to promotion and glory — which is why scribes' statues were made with such craft.",
        factAr: "الفراعنة كانوا بيقدّسوا الكتابة لدرجة إن ليها إله خاص: الإله تحوت، إله الحكمة والكتابة، وبيتصوّر على هيئة طائر أبو منجل أو قرد البابون.",
        factEn: "The Egyptians revered writing so much that it had its own god: Thoth, god of wisdom and writing, pictured as an ibis bird or a baboon.",
        q: {
          qAr: "ليه كانت مهنة الكاتب مهمة جدًا في مصر القديمة؟", qEn: "Why was the scribe's job so important in ancient Egypt?",
          optionsAr: ["لأنه بيبني المعابد", "لأنه بيسجّل الضرائب والمحاصيل وأوامر الدولة", "لأنه بيقود الجيش", "لأنه بيصنع الأسلحة"], optionsEn: ["Because he built the temples", "Because he recorded taxes, harvests and state orders", "Because he led the army", "Because he made the weapons"], answer: 1,
          whyAr: "الدولة كلها كانت بتدار بالكتابة: الجرد والضرائب والمراسيم — والكاتب المتعلم كان طريقه مفتوح لأعلى المناصب.", whyEn: "The whole state ran on writing: inventories, taxes and decrees — and a literate scribe's path was open to the highest offices.",
        },
      },
    ],
  },
];

const TOTAL_PIECES = HALLS.reduce((n, h) => n + h.pieces.length, 0);

// ------------------------------------------------------------------
// Quiz — the whole museum in six questions.
// ------------------------------------------------------------------
const QUIZ: PieceQuestion[] = [
  { qAr: "أبو الهول منسوب لعهد الملك…", qEn: "The Great Sphinx is attributed to the reign of King…",
    optionsAr: ["خوفو", "خفرع", "منكاورع", "زوسر"], optionsEn: ["Khufu", "Khafre", "Menkaure", "Djoser"], answer: 1,
    whyAr: "أبو الهول بيحرس هرم خفرع بالجيزة، ورأسه غالبًا على صورة الملك نفسه.", whyEn: "The Sphinx guards Khafre's pyramid at Giza, and its head is most likely the king's own portrait." },
  { qAr: "أول معاهدة سلام مكتوبة في التاريخ وقّعها…", qEn: "History's first written peace treaty was signed by…",
    optionsAr: ["تحتمس الثالث", "رمسيس الثاني", "حتشبسوت", "أخناتون"], optionsEn: ["Thutmose III", "Ramses II", "Hatshepsut", "Akhenaten"], answer: 1,
    whyAr: "بعد قادش وسنين من الصراع مع الحيثيين، وقّع رمسيس الثاني معاهدة السلام الشهيرة مع ملكهم.", whyEn: "After Kadesh and years of conflict with the Hittites, Ramses II signed the famous peace treaty with their king." },
  { qAr: "أكمل معبد مصري قديم محفوظ هو معبد…", qEn: "The most completely preserved ancient Egyptian temple is the temple of…",
    optionsAr: ["الكرنك", "إدفو", "فيلة", "كوم أمبو"], optionsEn: ["Karnak", "Edfu", "Philae", "Kom Ombo"], answer: 1,
    whyAr: "إدفو فضل مدفونًا تحت الرمل قرونًا فاحتفظ بأسقفه ونقوشه — وهو معبد حورس الصقر.", whyEn: "Edfu lay buried under sand for centuries, keeping its roofs and carvings — it is the temple of Horus the Falcon." },
  { qAr: "مين فكّ شفرة الكتابة الهيروغليفية سنة ١٨٢٢؟", qEn: "Who deciphered the hieroglyphs in 1822?",
    optionsAr: ["هوارد كارتر", "شامبليون", "مارييت", "هيرودوت"], optionsEn: ["Howard Carter", "Champollion", "Mariette", "Herodotus"], answer: 1,
    whyAr: "جان فرانسوا شامبليون فكّ الشفرة بمقارنة نصوص حجر رشيد التلاتة: الهيروغليفية والديموطيقية واليونانية.", whyEn: "Jean-François Champollion broke the code by comparing the Rosetta Stone's three texts: hieroglyphic, Demotic and Greek." },
  { qAr: "مركب خوفو الشمسية معروضة النهاردة في…", qEn: "Khufu's solar ship is displayed today at…",
    optionsAr: ["متحف برلين", "المتحف المصري الكبير", "متحف اللوفر", "متحف لندن"], optionsEn: ["The Berlin Museum", "The Grand Egyptian Museum", "The Louvre", "The British Museum"], answer: 1,
    whyAr: "المركب اتنقلت للمتحف المصري الكبير جنب أهرامات الجيزة في موكب مهيب سنة ٢٠٢١.", whyEn: "The ship was moved to the Grand Egyptian Museum beside the Giza pyramids in a grand parade in 2021." },
  { qAr: "معبد حتشبسوت في الدير البحري صمّمه المهندس…", qEn: "Hatshepsut's temple at Deir el-Bahari was designed by the architect…",
    optionsAr: ["إمحوتب", "سننموت", "حم إيونو", "يوبا"], optionsEn: ["Imhotep", "Senenmut", "Hemiunu", "Yupa"], answer: 1,
    whyAr: "سننموت مهندس الملكة المقرب، وصمّم المعبد ٣ مدرّجات صاعدة في حضن الجبل.", whyEn: "Senenmut, the queen's close architect, designed the temple as 3 rising terraces against the mountain." },
];

// ------------------------------------------------------------------
// Device-local progress: viewed exhibits + best quiz score.
// ------------------------------------------------------------------
const LS_KEY = "emtehanak.museum.v1";

interface Progress { viewed: string[]; bestQuiz: number }

function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Progress>;
      return {
        viewed: Array.isArray(p.viewed) ? p.viewed.filter((k) => typeof k === "string") : [],
        bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
      };
    }
  } catch { /* private mode */ }
  return { viewed: [], bestQuiz: 0 };
}

function saveProgress(p: Progress) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function PharaohsMuseumScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"hall" | "quiz">("hall");
  const [hallIdx, setHallIdx] = useState(0);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const bump = (fn: (p: Progress) => Progress) => setProgress((p) => { const n = fn(p); saveProgress(n); return n; });

  const hall = HALLS[hallIdx] as Hall;
  const [selByHall, setSelByHall] = useState<Record<number, number>>({});
  const sel = selByHall[hallIdx] ?? 0;
  const piece = hall.pieces[sel] as Piece;
  const viewedSet = new Set(progress.viewed);
  const pieceKey = `${hall.id}:${sel}`;
  const allViewed = progress.viewed.length >= TOTAL_PIECES;

  const selectPiece = (hi: number, pi: number) => {
    setHallIdx(hi);
    setSelByHall((s) => ({ ...s, [hi]: pi }));
    const key = `${(HALLS[hi] as Hall).id}:${pi}`;
    bump((p) => (p.viewed.includes(key) ? p : { ...p, viewed: [...p.viewed, key] }));
  };

  // ---- per-piece question state ----
  const [piecePicks, setPiecePicks] = useState<Record<string, number>>({});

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

  const PieceIcon = piece.icon;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Landmark className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
          <span className="truncate">{L(lang, "متحف الفراعنة الافتراضي", "The Pharaohs' Virtual Museum")}</span>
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
            "أهلًا بيك في متحف الفراعنة! اتجوّل في ٣ قاعات: قاعة الملوك (خوفو وخفرع وحتشبسوت وتحتمس الثالث ورمسيس الثاني وتوت عنخ آمون)، وقاعة المعابد (الكرنك والأقصر وأبو سمبل وفيلة وإدفو والدير البحري)، وقاعة الكنوز (القناع الذهبي وحجر رشيد ومركب خوفو وصلاية نعرمر ونفرتيتي والكاتب الجالس). كل قطعة ليها شرح كامل ومعلومة حقيقية وسؤال — واختبار المتحف الكامل في الآخر.",
            "Welcome to the Pharaohs' Museum! Wander through 3 halls: the Kings' Hall (Khufu, Khafre, Hatshepsut, Thutmose III, Ramses II and Tutankhamun), the Temples' Hall (Karnak, Luxor, Abu Simbel, Philae, Edfu and Deir el-Bahari), and the Treasures' Hall (the golden mask, the Rosetta Stone, Khufu's ship, the Narmer Palette, Nefertiti and the Seated Scribe). Every exhibit has a full explanation, one true fact and a question — and the full museum quiz at the end.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Eye className="h-4 w-4" />
            {L(lang, `قطع شاهدتها: ${progress.viewed.length} من ${TOTAL_PIECES}`, `Exhibits viewed: ${progress.viewed.length} of ${TOTAL_PIECES}`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${progress.bestQuiz} من ${QUIZ.length}`, `Best quiz: ${progress.bestQuiz} of ${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Halls / quiz tabs */}
      <div className="mb-3 grid grid-cols-4 gap-2" role="tablist" aria-label={L(lang, "قاعات المتحف", "Museum halls")}>
        {HALLS.map((h, hi) => (
          <button key={h.id} type="button" role="tab" aria-selected={tab === "hall" && hallIdx === hi}
            onClick={() => { setTab("hall"); setHallIdx(hi); selectPiece(hi, selByHall[hi] ?? 0); }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold"
            style={tab === "hall" && hallIdx === hi ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <h.icon className="h-4.5 w-4.5 shrink-0" /> <span className="hidden sm:inline">{L(lang, h.titleAr, h.titleEn)}</span><span className="sm:hidden">{hi + 1}</span>
          </button>
        ))}
        <button type="button" role="tab" aria-selected={tab === "quiz"}
          onClick={() => setTab("quiz")}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold"
          style={tab === "quiz" ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
          <BookOpen className="h-4.5 w-4.5 shrink-0" /> <span className="hidden sm:inline">{L(lang, "اختبار المتحف", "Museum Quiz")}</span><span className="sm:hidden">{L(lang, "اختبار", "Quiz")}</span>
        </button>
      </div>

      {tab === "hall" && (
        <>
          <p className="mb-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink shadow-sm">
            <b>{L(lang, hall.titleAr, hall.titleEn)}:</b> {L(lang, hall.introAr, hall.introEn)}
          </p>

          {/* exhibit selector */}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "قطع القاعة", "Hall exhibits")}>
            {hall.pieces.map((p, pi) => {
              const key = `${hall.id}:${pi}`;
              const seen = viewedSet.has(key);
              const PIcon = p.icon;
              return (
                <button key={pi} type="button" onClick={() => selectPiece(hallIdx, pi)} aria-pressed={pi === sel}
                  className="flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-start"
                  style={pi === sel
                    ? { background: "var(--gold)", color: "#fff" }
                    : { border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={pi === sel ? { background: "rgba(255,255,255,0.3)", color: "#fff" } : seen ? { background: "var(--accent)", color: "#fff" } : { background: "var(--gold-soft)", color: "var(--gold)" }}>
                    {seen && pi !== sel ? <Check className="h-4 w-4" /> : <PIcon className="h-4 w-4" />}
                  </span>
                  <span className="text-xs font-bold leading-snug">{L(lang, p.nameAr, p.nameEn)}</span>
                </button>
              );
            })}
          </div>

          {/* the selected exhibit */}
          <article key={pieceKey} className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
            <div className="flex items-start gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <PieceIcon className="h-8 w-8" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-snug text-ink">{L(lang, piece.nameAr, piece.nameEn)}</h2>
                <p className="mt-0.5 text-xs font-bold text-dim">{L(lang, piece.eraAr, piece.eraEn)}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink">{L(lang, piece.storyAr, piece.storyEn)}</p>
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed text-ink" style={{ background: "var(--gold-soft)" }}>
              <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
              <span><b>{L(lang, "معلومة: ", "Fact: ")}</b>{L(lang, piece.factAr, piece.factEn)}</span>
            </p>

            {/* the exhibit's quick question */}
            <div className="mt-3 rounded-2xl border border-line p-3.5">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-ink">
                <Sparkles className="h-4.5 w-4.5 text-accent" /> {L(lang, "سؤال القطعة", "Exhibit question")}
              </h3>
              <p className="mt-1.5 text-sm font-bold leading-snug text-ink">{L(lang, piece.q.qAr, piece.q.qEn)}</p>
              <div className="mt-2.5 grid grid-cols-1 gap-2">
                {(lang === "ar" ? piece.q.optionsAr : piece.q.optionsEn).map((opt, oi) => {
                  const pick = piecePicks[pieceKey];
                  const revealed = pick !== undefined;
                  const isAnswer = oi === piece.q.answer;
                  const isPick = pick === oi;
                  return (
                    <button key={oi} type="button" disabled={revealed}
                      onClick={() => setPiecePicks((p) => ({ ...p, [pieceKey]: oi }))}
                      aria-pressed={isPick}
                      className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                      style={optionStyle(revealed, isAnswer, isPick)}>
                      {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                      {opt}
                    </button>
                  );
                })}
              </div>
              {piecePicks[pieceKey] !== undefined && (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  {L(lang, piece.q.whyAr, piece.q.whyEn)}
                </p>
              )}
            </div>

            {/* prev / next exhibit */}
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={sel === 0} onClick={() => selectPiece(hallIdx, sel - 1)}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-40"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {L(lang, "القطعة السابقة", "Previous exhibit")}
              </button>
              {sel < hall.pieces.length - 1 ? (
                <button type="button" onClick={() => selectPiece(hallIdx, sel + 1)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white"
                  style={{ background: "var(--accent)" }}>
                  {L(lang, "القطعة التالية", "Next exhibit")}
                </button>
              ) : hallIdx < HALLS.length - 1 ? (
                <button type="button" onClick={() => selectPiece(hallIdx + 1, 0)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white"
                  style={{ background: "var(--accent)" }}>
                  {L(lang, "القاعة التالية", "Next hall")}
                </button>
              ) : (
                <button type="button" onClick={() => setTab("quiz")}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white"
                  style={{ background: "var(--accent)" }}>
                  <Trophy className="h-4.5 w-4.5" /> {L(lang, "اختبار المتحف", "The museum quiz")}
                </button>
              )}
            </div>
          </article>

          {allViewed && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {L(lang, "زرت المتحف كله! 🏆 ١٨ قطعة من الملوك والمعابد والكنوز — بقيت مرشد متاحف صغير", "You visited the whole museum! 🏆 18 exhibits of kings, temples and treasures — you are a young museum guide now")}
              </p>
              <p className="mt-1 text-sm text-dim">
                {L(lang, "جرّب اختبار المتحف من فوق عشان تثبّت جولتك", "Try the museum quiz above to lock in your tour")}
              </p>
            </div>
          )}
        </>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار متحف الفراعنة", "The Pharaohs' Museum quiz")}>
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
                  ? L(lang, "علامة كاملة! انت عالم مصريات صغير 🏆", "Full marks! You are a young Egyptologist 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — جولتك في المتحف علّمتك كتير`, `Well done! ${quizScore} of ${QUIZ.length} — your museum tour taught you a lot`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع اتجوّل في القاعات واقرأ القطع وحاول تاني`, `${quizScore} of ${QUIZ.length} — wander the halls again, read the exhibits, and retry`)}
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
