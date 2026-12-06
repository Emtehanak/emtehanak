// ورشة الشعر والقافية — the poetry & rhyme workshop.
//
// Arabic poetry taught the way it is actually built — a verse
// (بيت) is two halves (الصدر والعجز) riding one rhythm (البحر)
// and landing, line after line, on one rhyme (القافية) whose
// anchor letter is the روي. Four stations around that skeleton:
//   • Station 1, the ديوان: twelve of the most famous verses in
//     Arabic (the Mu'allaqat openers of Imru' al-Qays, Tarafa
//     and Zuhayr, Antara's battle verse, al-Mutanabbi, Abu
//     Tammam, Abu Firas, Ibn Zaydun, al-Shafi'i, Shawqi and
//     Hafiz Ibrahim) — every verse shown with its poet, its
//     meter, its rhyme letter and a plain-language meaning, so
//     the student meets the real canon, not invented lines.
//   • Station 2, أكمل البيت: the famous verse with its key
//     word blanked — the right completion is the one that keeps
//     the meaning AND the rhyme AND the verse's own wording.
//   • Station 3, مطابقة القوافي: pick the word that truly
//     rhymes with the target (same روي and the same closing
//     music) out of words that merely look close.
//   • Station 4, بحور الشعر: the eight school meters with
//     their تفعيلات drawn as beat strips (◡ short, ▬ long)
//     and a guess-the-meter game over real verses.
// Six learn cards (the verse's anatomy, the rhyme & the rawī,
// absolute vs bound rhymes and التصريع, what a بحر is and who
// invented العروض, the famous meters, and how to enjoy and
// memorise poetry), six challenges and an 8-question final
// quiz paying real points through recordChallengeResult
// (kind "poetry", 2 points per correct answer like the other
// workshops). Progress persists on the device; finishing
// every challenge earns the Poetry Star badge. Opened from
// the homework folder's language & translation sub-folder,
// beside the rhetoric workshop. (Seventh of the seven newly
// chosen features, 2026-12-06 — the last of the fourteen.)

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AudioLines, BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight,
  Feather, Gauge, Lightbulb, ListChecks, Moon, Music, PenLine, Play,
  Quote, RotateCcw, ScrollText, Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));

const rnd = (max: number) => Math.floor(Math.random() * max);
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The meters (البحور) — the eight a school student meets, with
// their تفعيلات per hemistich and the beat strip of each
// تفعيلة (◡ = short syllable, ▬ = long syllable — the textbook
// scansion: فعولن ◡▬▬، مفاعيلن ◡▬▬▬، متفاعلن ◡◡▬◡▬،
// مستفعلن ▬▬◡▬، فاعلن ▬◡▬، مفاعلتن ◡▬◡◡▬، فاعلاتن ▬◡▬▬).
// ------------------------------------------------------------------
interface Meter {
  id: string;
  nameAr: string; nameEn: string;
  parts: string[];
  fameAr: string; fameEn: string;
}

const METERS: Meter[] = [
  {
    id: "tawil", nameAr: "الطويل", nameEn: "Al-Tawil (the Long)",
    parts: ["فعولن", "مفاعيلن", "فعولن", "مفاعيلن"],
    fameAr: "ملك البحور وأشهرها: بحر المعلقات السبع وبحر المتنبي في فخره وحكمته — واسع مهيب يناسب الفخر والوصف والمدح.",
    fameEn: "The king of meters and the most famous: the meter of the seven Mu'allaqat and of al-Mutanabbi's pride and wisdom — broad and majestic, made for boasting, description and praise.",
  },
  {
    id: "kamil", nameAr: "الكامل", nameEn: "Al-Kamil (the Complete)",
    parts: ["متفاعلن", "متفاعلن", "متفاعلن"],
    fameAr: "أكثر البحور موسيقية وانتشارًا في الشعر القديم والحديث: معلقة عنترة، و«قم للمعلم» لشوقي، و«الأم مدرسة» لحافظ إبراهيم.",
    fameEn: "The most musical and widespread meter in old and modern poetry alike: Antara's Mu'allaqa, Shawqi's “Stand for the Teacher” and Hafiz Ibrahim's “The Mother Is a School”.",
  },
  {
    id: "basit", nameAr: "البسيط", nameEn: "Al-Basit (the Extended)",
    parts: ["مستفعلن", "فاعلن", "مستفعلن", "فاعلن"],
    fameAr: "بحر الانبساط والانطلاق: «الخيل والليل» للمتنبي، و«السيف أصدق» لأبي تمام، ونونية ابن زيدون الشهيرة.",
    fameEn: "The meter of ease and flow: al-Mutanabbi's “The horses and the night”, Abu Tammam's “The sword is truer” and Ibn Zaydun's famous Nuniyya.",
  },
  {
    id: "wafir", nameAr: "الوافر", nameEn: "Al-Wafir (the Abundant)",
    parts: ["مفاعلتن", "مفاعلتن", "فعولن"],
    fameAr: "بحر غزير متدفق يناسب الحكمة والشكوى: منه البيت المنسوب للإمام الشافعي «نعيب زماننا والعيب فينا».",
    fameEn: "A rich, flowing meter suited to wisdom and complaint: it carries the verse attributed to Imam al-Shafi'i, “We blame our time, yet the fault is in us”.",
  },
  {
    id: "rajaz", nameAr: "الرجز", nameEn: "Al-Rajaz",
    parts: ["مستفعلن", "مستفعلن", "مستفعلن"],
    fameAr: "أقدم البحور وأقربها للكلام العادي: بحر الارتجال في المعارك، وبحر المنظومات التعليمية — ألفية ابن مالك في النحو كلها رجز!",
    fameEn: "The oldest meter and the closest to everyday speech: the meter of battlefield improvisation and of teaching poems — Ibn Malik's thousand-line grammar Alfiyya is all rajaz!",
  },
  {
    id: "hazaj", nameAr: "الهزج", nameEn: "Al-Hazaj (the Trilling)",
    parts: ["مفاعيلن", "مفاعيلن"],
    fameAr: "بحر خفيف رشيق قصير التفاعيل، كان يُغنّى ويُهزج به — يناسب الغزل الرقيق والأغاني.",
    fameEn: "A light, nimble meter of short feet that used to be sung and trilled — made for tender love poetry and songs.",
  },
  {
    id: "ramal", nameAr: "الرمل", nameEn: "Al-Ramal (the Trotting)",
    parts: ["فاعلاتن", "فاعلاتن", "فاعلاتن"],
    fameAr: "بحر لينّ متوسّط الإيقاع — لا هو بالطويل المهيب ولا بالخفيف الطائر — يكثر في الحكمة والزهد والغزل.",
    fameEn: "A gentle meter of middling pace — neither as majestic as the long nor as fleeting as the light — common in wisdom, ascetic and love poetry.",
  },
  {
    id: "khafif", nameAr: "الخفيف", nameEn: "Al-Khafif (the Light)",
    parts: ["فاعلاتن", "مستفعلن", "فاعلاتن"],
    fameAr: "اسمه على مسمّاه: خفيف على الأذن واللسان، يكثر في الغزل والوصف الرقيق.",
    fameEn: "True to its name: light on the ear and the tongue, common in love poetry and delicate description.",
  },
];

const meterById = (id: string): Meter => METERS.find((m) => m.id === id) ?? METERS[0]!;

/** Beat strip of one تفعيلة — the textbook short/long scansion. */
const TAFILA_BEATS: Record<string, string> = {
  "فعولن": "◡▬▬",
  "مفاعيلن": "◡▬▬▬",
  "متفاعلن": "◡◡▬◡▬",
  "مستفعلن": "▬▬◡▬",
  "فاعلن": "▬◡▬",
  "مفاعلتن": "◡▬◡◡▬",
  "فاعلاتن": "▬◡▬▬",
};

// ------------------------------------------------------------------
// Station 1 — the ديوان: twelve famous verses.
// ------------------------------------------------------------------
interface Verse {
  id: string;
  poetAr: string; poetEn: string;
  eraAr: string; eraEn: string;
  meterId: string;
  rawiAr: string; rawiEn: string;
  sadr: string; ajz: string;
  meaningAr: string; meaningEn: string;
  fameAr: string; fameEn: string;
}

const VERSES: Verse[] = [
  {
    id: "imru", poetAr: "امرؤ القيس", poetEn: "Imru' al-Qays",
    eraAr: "العصر الجاهلي — مطلع المعلقة", eraEn: "Pre-Islamic — the opening of his Mu'allaqa",
    meterId: "tawil", rawiAr: "اللام", rawiEn: "the letter Lām",
    sadr: "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ",
    ajz: "بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ",
    meaningAr: "يطلب الشاعر من صاحبيه أن يقفا معه ليبكيا على أطلال منزل الحبيبة في مكان اسمه سِقط اللوى بين الدخول وحومل — أشهر مطلع في الشعر العربي كله.",
    meaningEn: "The poet asks his two companions to halt and weep with him over the ruins of his beloved's home at Siqt al-Liwa, between al-Dakhul and Hawmal — the most famous opening line in all Arabic poetry.",
    fameAr: "أول بيت في أول معلقة — المعلقات قصائد طوال كانت تُعدّ أجود شعر العرب.",
    fameEn: "The first verse of the first Mu'allaqa — the Mu'allaqat were the long odes counted as the finest poetry of the Arabs.",
  },
  {
    id: "tarafa", poetAr: "طرفة بن العبد", poetEn: "Tarafa ibn al-Abd",
    eraAr: "العصر الجاهلي — مطلع المعلقة", eraEn: "Pre-Islamic — the opening of his Mu'allaqa",
    meterId: "tawil", rawiAr: "الدال", rawiEn: "the letter Dāl",
    sadr: "لِخَوْلَةَ أَطْلَالٌ بِبُرْقَةِ ثَهْمَدِ",
    ajz: "تَلُوحُ كَبَاقِي الوَشْمِ فِي ظَاهِرِ اليَدِ",
    meaningAr: "لحبيبته خولة أطلال في مكان اسمه برقة ثهمد، تظهر آثارها خفيفة كما يظهر بقايا الوشم على ظهر اليد — تشبيه صار مثلًا في وصف الأطلال.",
    meaningEn: "His beloved Khawla has ruins at Burqat Thahmad whose traces show faintly, the way the remains of a tattoo show on the back of a hand — a simile that became proverbial for describing ruins.",
    fameAr: "طرفة أصغر شعراء المعلقات سنًّا، وقُتل شابًّا — ومعلقته فيها أشهر أبيات الحكمة عن الموت والحياة.",
    fameEn: "Tarafa was the youngest of the Mu'allaqa poets and was killed young — his ode holds the most famous wisdom verses on death and life.",
  },
  {
    id: "zuhayr", poetAr: "زهير بن أبي سلمى", poetEn: "Zuhayr ibn Abi Sulma",
    eraAr: "العصر الجاهلي — من المعلقة", eraEn: "Pre-Islamic — from his Mu'allaqa",
    meterId: "tawil", rawiAr: "الميم", rawiEn: "the letter Mīm",
    sadr: "وَمَنْ يَجْعَلِ المَعْرُوفَ مِنْ دُونِ عِرْضِهِ",
    ajz: "يَفِرْهُ وَمَنْ لَا يَتَّقِ الشَّتْمَ يُشْتَمِ",
    meaningAr: "من يبذل المعروف ويحمي به عرضه وشرفه يحفظه، ومن لا يتجنّب أسباب الشتم يُشتم — حكمة زهير المشهور بـ«شاعر الحكمة».",
    meaningEn: "Whoever does good deeds to shield his honour keeps that honour safe, and whoever does not avoid the causes of insult gets insulted — the wisdom of Zuhayr, famed as “the poet of wisdom”.",
    fameAr: "زهير كان ينقّح قصيدته سنة كاملة قبل أن يرويها، فسمّوا قصائده «الحوليات».",
    fameEn: "Zuhayr used to polish an ode for a whole year before reciting it, so his poems were nicknamed “the year-long ones”.",
  },
  {
    id: "antara", poetAr: "عنترة بن شداد", poetEn: "Antara ibn Shaddad",
    eraAr: "العصر الجاهلي — من المعلقة", eraEn: "Pre-Islamic — from his Mu'allaqa",
    meterId: "kamil", rawiAr: "الميم", rawiEn: "the letter Mīm",
    sadr: "وَلَقَدْ ذَكَرْتُكِ وَالرِّمَاحُ نَوَاهِلٌ مِنِّي",
    ajz: "وَبِيضُ الهِنْدِ تَقْطُرُ مِنْ دَمِي",
    meaningAr: "يتذكر عنترة حبيبته عبلة وهو في قلب المعركة: الرماح تنهال عليه وسيوف الهند (السيوف الحادة) تقطر من دمه — الحب والشجاعة في بيت واحد.",
    meaningEn: "Antara remembers his beloved Abla in the thick of battle: spears rain down on him and the white swords of India drip with his blood — love and courage in a single verse.",
    fameAr: "عنترة فارس بني عبس وبطل سيرته الشعبية المشهورة «سيرة عنترة».",
    fameEn: "Antara is the knight of Banu Abs and the hero of the famous folk epic “Sirat Antara”.",
  },
  {
    id: "mutanabbi1", poetAr: "المتنبي", poetEn: "Al-Mutanabbi",
    eraAr: "العصر العباسي", eraEn: "The Abbasid era",
    meterId: "basit", rawiAr: "الميم", rawiEn: "the letter Mīm",
    sadr: "الخَيْلُ وَاللَّيْلُ وَالبَيْدَاءُ تَعْرِفُنِي",
    ajz: "وَالسَّيْفُ وَالرُّمْحُ وَالقِرْطَاسُ وَالقَلَمُ",
    meaningAr: "يفخر المتنبي بنفسه: الخيل والليل والصحراء تعرفه في الحرب والسفر، والسيف والرمح في القتال، والورق والقلم في العلم والأدب — فارس وشاعر معًا.",
    meaningEn: "Al-Mutanabbi boasts: the horses, the night and the desert know him in war and travel; the sword and the spear in fighting; paper and pen in learning and letters — a knight and a poet at once.",
    fameAr: "المتنبي أشهر شعراء العربية على الإطلاق، وأبياته صارت أمثالًا تجري على كل لسان.",
    fameEn: "Al-Mutanabbi is the most famous poet in all Arabic, and his verses became proverbs on every tongue.",
  },
  {
    id: "mutanabbi2", poetAr: "المتنبي", poetEn: "Al-Mutanabbi",
    eraAr: "العصر العباسي", eraEn: "The Abbasid era",
    meterId: "tawil", rawiAr: "الميم", rawiEn: "the letter Mīm",
    sadr: "عَلَى قَدْرِ أَهْلِ العَزْمِ تَأْتِي العَزَائِمُ",
    ajz: "وَتَأْتِي عَلَى قَدْرِ الكِرَامِ المَكَارِمُ",
    meaningAr: "الأمور العظيمة تأتي على قدر عزم أصحابها: صاحب العزم الكبير تصيبه العزائم الكبيرة، والكرام تأتيهم المكارم على قدر كرمهم.",
    meaningEn: "Great outcomes come in the measure of their owners' resolve: the strongly resolved meet great resolutions, and the noble are granted noble deeds in the measure of their nobility.",
    fameAr: "من أشهر أبيات الحكمة العربية — يُستشهد به كلما تحدث الناس عن الطموح والهمة.",
    fameEn: "One of the most famous wisdom verses in Arabic — quoted whenever people speak of ambition and drive.",
  },
  {
    id: "abutammam", poetAr: "أبو تمام", poetEn: "Abu Tammam",
    eraAr: "العصر العباسي", eraEn: "The Abbasid era",
    meterId: "basit", rawiAr: "الباء", rawiEn: "the letter Bā'",
    sadr: "السَّيْفُ أَصْدَقُ إِنْبَاءً مِنَ الكُتُبِ",
    ajz: "فِي حَدِّهِ الحَدُّ بَيْنَ الجِدِّ وَاللَّعِبِ",
    meaningAr: "قالها أبو تمام بعد فتح عمورية: خبر النصر بالسيف أصدق من تنبؤات المنجمين في الكتب، وحدّ السيف هو الفاصل الحقيقي بين الجد واللعب.",
    meaningEn: "Abu Tammam said it after the conquest of Amorium: the sword's news of victory is truer than the astrologers' predictions in their books, and the sword's edge is the real line between earnest and play.",
    fameAr: "مطلع قصيدة فتح عمورية الشهيرة، وفيها ردّ على المنجمين الذين حذّروا الخليفة من الحرب.",
    fameEn: "The opening of the famous ode on the conquest of Amorium, answering the astrologers who had warned the caliph against the war.",
  },
  {
    id: "abufiras", poetAr: "أبو فراس الحمداني", poetEn: "Abu Firas al-Hamdani",
    eraAr: "العصر العباسي", eraEn: "The Abbasid era",
    meterId: "tawil", rawiAr: "الراء", rawiEn: "the letter Rā'",
    sadr: "أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ الصَّبْرُ",
    ajz: "أَمَا لِلْهَوَى نَهْيٌ عَلَيْكَ وَلَا أَمْرُ",
    meaningAr: "يخاطب الشاعر قلبه أو محبوبه: أراك صعب الدمع لا تبكي، وطبعك الصبر — أما للحب سلطان عليك ينهاك أو يأمرك؟",
    meaningEn: "The poet addresses his heart, or his beloved: I see you stubborn in tears, patience is your nature — has love no command over you, no forbidding and no ordering?",
    fameAr: "أبو فراس أمير وشاعر وفارس، كتب أجمل قصائده «الروميات» وهو أسير عند الروم.",
    fameEn: "Abu Firas was a prince, poet and knight who wrote his finest poems, the Rumiyyat, while a captive of the Byzantines.",
  },
  {
    id: "ibnzaydun", poetAr: "ابن زيدون", poetEn: "Ibn Zaydun",
    eraAr: "الأندلس", eraEn: "Al-Andalus",
    meterId: "basit", rawiAr: "النون", rawiEn: "the letter Nūn",
    sadr: "أَضْحَى التَّنَائِي بَدِيلًا مِنْ تَدَانِينَا",
    ajz: "وَنَابَ عَنْ طِيبِ لُقْيَانَا تَجَافِينَا",
    meaningAr: "صار البعد بديلًا من القرب، وحلّ الجفاء محلّ اللقاء الطيب — مطلع نونية ابن زيدون في حبه لولّادة بنت المستكفي.",
    meaningEn: "Distance has taken the place of nearness, and coldness has replaced our sweet meetings — the opening of Ibn Zaydun's Nuniyya, written for his love Wallada bint al-Mustakfi.",
    fameAr: "سمّيت «النونية» لأن رويّها النون — هكذا تُنسب القصائد لحرف رويّها!",
    fameEn: "It is called “the Nuniyya” because its rawī is the letter nūn — that is how poems are named after their rhyme letter!",
  },
  {
    id: "shafii", poetAr: "الإمام الشافعي", poetEn: "Imam al-Shafi'i",
    eraAr: "العصر العباسي", eraEn: "The Abbasid era",
    meterId: "wafir", rawiAr: "النون", rawiEn: "the letter Nūn",
    sadr: "نَعِيبُ زَمَانَنَا وَالعَيْبُ فِينَا",
    ajz: "وَمَا لِزَمَانِنَا عَيْبٌ سِوَانَا",
    meaningAr: "نلوم زماننا ونعيبه، والعيب الحقيقي فينا نحن — وليس للزمان عيب إلا نحن البشر بأفعالنا.",
    meaningEn: "We blame our time and find fault with it, yet the real fault is in us — time has no fault but us, human beings and our deeds.",
    fameAr: "بيت حكمة مشهور منسوب للإمام الشافعي، مؤسس المذهب الشافعي في الفقه.",
    fameEn: "A famous wisdom verse attributed to Imam al-Shafi'i, founder of the Shafi'i school of law.",
  },
  {
    id: "shawqi", poetAr: "أحمد شوقي", poetEn: "Ahmed Shawqi",
    eraAr: "العصر الحديث — أمير الشعراء", eraEn: "The modern era — the Prince of Poets",
    meterId: "kamil", rawiAr: "اللام", rawiEn: "the letter Lām",
    sadr: "قُمْ لِلْمُعَلِّمِ وَفِّهِ التَّبْجِيلَا",
    ajz: "كَادَ المُعَلِّمُ أَنْ يَكُونَ رَسُولَا",
    meaningAr: "قف للمعلم وعظّمه التبجيل والاحترام، فقد كاد المعلم بمكانته ورسالته أن يكون رسولًا — أشهر بيت في تقدير المعلم.",
    meaningEn: "Stand for the teacher and give him full reverence — by his station and his mission the teacher has almost become a messenger. The most famous verse in honour of teachers.",
    fameAr: "أحمد شوقي لُقّب بـ«أمير الشعراء» سنة ١٩٢٧، وهذا البيت يُقرأ في كل احتفال بيوم المعلم.",
    fameEn: "Ahmed Shawqi was titled “Prince of Poets” in 1927, and this verse is read at every Teacher's Day celebration.",
  },
  {
    id: "hafiz", poetAr: "حافظ إبراهيم", poetEn: "Hafiz Ibrahim",
    eraAr: "العصر الحديث — شاعر النيل", eraEn: "The modern era — the Poet of the Nile",
    meterId: "kamil", rawiAr: "القاف", rawiEn: "the letter Qāf",
    sadr: "الأُمُّ مَدْرَسَةٌ إِذَا أَعْدَدْتَهَا",
    ajz: "أَعْدَدْتَ شَعْبًا طَيِّبَ الأَعْرَاقِ",
    meaningAr: "الأم مدرسة كاملة: إذا أحسنت إعدادها وتربيتها، أعددت شعبًا كاملًا طيب الأصول والأخلاق.",
    meaningEn: "The mother is a whole school: prepare her well, with a good upbringing, and you have prepared an entire people of noble roots and character.",
    fameAr: "حافظ إبراهيم «شاعر النيل» و«شاعر الشعب» — وهذا أشهر أبياته في فضل الأم.",
    fameEn: "Hafiz Ibrahim is “the Poet of the Nile” and “the Poet of the People” — and this is his most famous verse on a mother's worth.",
  },
];

// ------------------------------------------------------------------
// Challenges
// ------------------------------------------------------------------
interface Challenge { id: string; nameAr: string; nameEn: string; hintAr: string; hintEn: string }

const CHALLENGES: Challenge[] = [
  {
    id: "c1", nameAr: "قارئ الديوان: شاهد ٦ أبيات مشهورة", nameEn: "Diwan Reader: View 6 Famous Verses",
    hintAr: "افتح ستة أبيات مختلفة في محطة الديوان واقرأ شروحها — كل بيت بيتحسب أول ما تفتحه.",
    hintEn: "Open six different verses in the Diwan station and read their explanations — each verse counts the moment you open it.",
  },
  {
    id: "c2", nameAr: "حافظ الأبيات: ٧ صح أو أكثر في «أكمل البيت»", nameEn: "Verse Keeper: 7 or More Correct in “Complete the Verse”",
    hintAr: "الكلمة الناقصة هي كلمة الشاعر نفسها: حافظة على المعنى والقافية معًا — دوّر على اللي يحقق الاتنين.",
    hintEn: "The missing word is the poet's own word: it keeps BOTH the meaning and the rhyme — hunt for the one that does both.",
  },
  {
    id: "c3", nameAr: "أذن القوافي: ٧ صح أو أكثر في «مطابقة القوافي»", nameEn: "Rhyme Ear: 7 or More Correct in “Rhyme Matching”",
    hintAr: "اسمع نهاية الكلمة: القافية الصح تنتهي بنفس الروي وبنفس الموسيقى الختامية بالضبط.",
    hintEn: "Listen to the word's ending: the true rhyme ends with the same rawī and the very same closing music.",
  },
  {
    id: "c4", nameAr: "سمّاع البحور: ٤ صح أو أكثر في «خمّن البحر»", nameEn: "Meter Listener: 4 or More Correct in “Guess the Meter”",
    hintAr: "اقرأ البيت بصوت عالٍ وقارن إيقاعه بتفعيلات البحور في محطة البحور — الطويل والكامل والبسيط لكل واحد نغمة.",
    hintEn: "Read the verse aloud and compare its rhythm with the meters' feet in the Meters station — Tawil, Kamil and Basit each have their own tune.",
  },
  {
    id: "c5", nameAr: "طالب العَروض: اقرأ بطاقات التعلّم الست", nameEn: "Prosody Student: Read All 6 Learn Cards",
    hintAr: "البطاقات بتشرح البيت والقافية والروي والبحر والتفعيلة والتصريع — أساس كل المحطات.",
    hintEn: "The cards explain the verse, the rhyme, the rawī, the meter, the foot and tasri' — the foundation of every station.",
  },
  {
    id: "c6", nameAr: "نجم الاختبار: ٦ صح أو أكثر في الاختبار الختامي", nameEn: "Quiz Star: 6 or More Correct in the Final Quiz",
    hintAr: "الاختبار بيجمع كل المحطات: بحور وقوافي وشعراء ومعاني — وكل إجابة صح بنقطتين على حسابك.",
    hintEn: "The quiz gathers every station: meters, rhymes, poets and meanings — and every correct answer pays 2 points to your account.",
  },
];

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Feather;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "anatomy", icon: ScrollText,
    titleAr: "تشريح البيت: الصدر والعجز", titleEn: "Anatomy of a Verse: Sadr and Ajz",
    bodyAr: "البيت هو وحدة القصيدة، وبيتكوّن من شطرين: الشطر الأول اسمه «الصدر» والشطر الثاني اسمه «العجز». الشطران على نفس البحر ونفس الوزن بالضبط، والقافية بتكون في نهاية العجز (آخر كلمة في البيت). القصيدة كلها أبيات من نفس البحر ونفس القافية — ده سرّ وحدة موسيقاها.",
    bodyEn: "The verse (bayt) is the poem's unit, built of two hemistichs: the first is the ṣadr (chest) and the second the ʿajz (rear). Both halves share the exact same meter and weight, and the rhyme sits at the end of the ʿajz — the verse's last word. The whole poem is verses on one meter and one rhyme: that is the secret of its musical unity.",
    ruleAr: "القاعدة الذهبية: صدر + عجز على بحر واحد، والقافية في آخر العجز.",
    ruleEn: "Golden rule: ṣadr + ʿajz on one meter, and the rhyme at the very end of the ʿajz.",
  },
  {
    id: "rhyme", icon: Music,
    titleAr: "القافية والرويّ: توقيع القصيدة", titleEn: "The Rhyme and the Rawī: the Poem's Signature",
    bodyAr: "القافية هي آخر كلمة في البيت والحروف المتكررة في نهايات كل أبيات القصيدة. وأهم حرف فيها هو «الرويّ»: الحرف الأصلي الأخير الذي تُبنى عليه القافية وتُنسب إليه القصيدة كلها — فقصيدة رويّها الميم «ميمية» (كفخر المتنبي)، ورويّها النون «نونية» (كنونية ابن زيدون)، ورويّها اللام «لامية». أذنك بتحس بالقافية قبل عقلك: هي الجرس اللي بيختم كل بيت.",
    bodyEn: "The rhyme (qāfiya) is the verse's last word and the letters repeated at the end of every verse in the poem. Its most important letter is the rawī: the final root letter the rhyme is built on and the whole poem is named after — a poem whose rawī is mīm is a Mīmiyya (like al-Mutanabbi's boast), nūn a Nūniyya (Ibn Zaydun's), lām a Lāmiyya. Your ear feels the rhyme before your mind does: it is the bell that closes every verse.",
    ruleAr: "القاعدة الذهبية: الرويّ هو آخر حرف أصلي في القافية — وعليه تُسمّى القصيدة.",
    ruleEn: "Golden rule: the rawī is the rhyme's last root letter — and the poem takes its name from it.",
  },
  {
    id: "kinds", icon: Feather,
    titleAr: "المطلقة والمقيدة والتصريع", titleEn: "Absolute Rhymes, Bound Rhymes and Tasri'",
    bodyAr: "لو انتهت القافية بحرف متحرك (زي «القلمُ» و«العزائمُ») فهي قافية «مطلقة»، ولو انتهت بحرف ساكن (زي «الصبرْ» و«الأمرْ» عند الوقف) فهي «مقيّدة». و«التصريع» لفتة جميلة في مطلع القصيدة: أن تتفق قافية الصدر مع قافية العجز في البيت الأول وحده — زي «أعددتها / أعددتَ» في بيت حافظ إبراهيم — كأن الشاعر بيضرب الجرس مرتين في أول بيت.",
    bodyEn: "If the rhyme ends on a vowelled letter (like al-qalamu, al-ʿazā'imu) it is an “absolute” rhyme; if it ends on a still, unvowelled letter (like aṣ-ṣabr, al-amr when paused) it is “bound”. And taṣrīʿ is a beautiful touch in a poem's opening: the ṣadr's rhyme matches the ʿajz's rhyme in the first verse alone — like “aʿdadtahā / aʿdadta” in Hafiz Ibrahim's verse — as if the poet rings the bell twice in the very first line.",
    ruleAr: "القاعدة الذهبية: متحرك أخير = مطلقة، ساكن أخير = مقيدة، واتفاق الشطرين في أول بيت = تصريع.",
    ruleEn: "Golden rule: a vowelled ending = absolute, a still ending = bound, and both halves rhyming in verse one = taṣrīʿ.",
  },
  {
    id: "meter", icon: AudioLines,
    titleAr: "ما البحر؟ وما التفعيلة؟", titleEn: "What Is a Meter? What Is a Foot?",
    bodyAr: "الشعر كلام موزون: كل بحر هو قالب إيقاعي ثابت بيتكرر في كل أبيات القصيدة. والقالب ده بيتكوّن من وحدات إيقاعية صغيرة اسمها «التفعيلات» — زي فعولن ومفاعيلن ومتفاعلن — كل تفعيلة ليها نغمة ثابتة من مقاطع قصيرة (◡) وطويلة (▬). علم «العَروض» اللي بيوصف البحور وضعه الخليل بن أحمد الفراهيدي في القرن الثاني الهجري، وحصر البحور في خمسة عشر بحرًا (وزاد الأخفش واحدًا: المتدارك).",
    bodyEn: "Poetry is measured speech: every meter (baḥr, “sea”) is a fixed rhythm mould repeated in every verse of the poem. The mould is built of small rhythm units called feet (tafʿīlāt) — like faʿūlun, mafāʿīlun, mutafāʿilun — each with a fixed tune of short (◡) and long (▬) syllables. The science of ʿarūḍ that describes the meters was founded by al-Khalil ibn Ahmad al-Farahidi in the 2nd Hijri century, who counted fifteen meters (al-Akhfash added a sixteenth, al-Mutadarik).",
    ruleAr: "القاعدة الذهبية: البحر قالب إيقاعي واحد للقصيدة كلها، والتفعيلة هي وحدة بنائه.",
    ruleEn: "Golden rule: the meter is one rhythm mould for the whole poem, and the foot is its building unit.",
  },
  {
    id: "famous", icon: BookOpen,
    titleAr: "أشهر البحور وكيف تميّزها بأذنك", titleEn: "The Famous Meters and How Your Ear Tells Them Apart",
    bodyAr: "ثلاثة بحور بتغطي أغلب الشعر المشهور: «الطويل» (فعولن مفاعيلن) مهيب واسع — بحر المعلقات والفخر؛ و«الكامل» (متفاعلن) أسرع وأرقص — بحر عنترة وشوقي وحافظ؛ و«البسيط» (مستفعلن فاعلن) منبسط سهل — بحر «الخيل والليل». الطريقة: اقرأ البيت بصوت عالٍ وصفّق على إيقاعه، وقارنه بنغمات التفعيلات في محطة البحور — أذنك هتتعلم أسرع من عينك.",
    bodyEn: "Three meters cover most famous poetry: al-Tawil (faʿūlun mafāʿīlun) is majestic and broad — the meter of the Mu'allaqat and of boasting; al-Kamil (mutafāʿilun) is quicker and more dancing — Antara's, Shawqi's and Hafiz's meter; al-Basit (mustafʿilun-fāʿilun) is easy and flowing — the meter of “The horses and the night”. The method: read the verse aloud, clap its rhythm, and compare it with the feet's tunes in the Meters station — your ear learns faster than your eye.",
    ruleAr: "القاعدة الذهبية: الطويل للمهابة، والكامل للرقص، والبسيط للانسياب — وصفّق وانت بتقرأ.",
    ruleEn: "Golden rule: Tawil for majesty, Kamil for dancing, Basit for flow — and clap while you read.",
  },
  {
    id: "enjoy", icon: Sparkles,
    titleAr: "كيف تحفظ الشعر وتستمتع به؟", titleEn: "How to Memorise Poetry and Enjoy It",
    bodyAr: "ثلاث خطوات مجرّبة: (١) افهم المعنى أولًا — بيت فهمته مش هيتنسي، وبيت حفظته كأصوات بس هيطير. (٢) اسمع الإيقاع: اقرأ بصوت عالٍ وخلّي القافية جرسك — نهاية كل بيت هتشدّك للي بعده. (٣) كرّر على دفعات: ثلاث مرات اليوم، ومرة بكرة، ومرة بعد أسبوع. والعرب قالوا قديمًا: «الشعر ديوان العرب» — سجلّ تاريخهم وحكمتهم، وكل بيت تحفظه بيبقى كنز في لسانك.",
    bodyEn: "Three proven steps: (1) Understand the meaning first — a verse you understood is never forgotten, while one memorised as mere sounds flies away. (2) Hear the rhythm: read aloud and let the rhyme be your bell — each verse's ending pulls you to the next. (3) Repeat in rounds: three times today, once tomorrow, once next week. The Arabs of old said: “Poetry is the register (dīwān) of the Arabs” — the record of their history and wisdom, and every verse you keep becomes a treasure on your tongue.",
    ruleAr: "القاعدة الذهبية: افهم، اسمع الإيقاع، كرّر على دفعات — كده البيت يسكنك.",
    ruleEn: "Golden rule: understand, hear the rhythm, repeat in rounds — that is how a verse comes to live in you.",
  },
];

// ------------------------------------------------------------------
// Game banks. Every round carries its own explanation written
// from the round's own verse/word, so a wrong pick still teaches.
// ------------------------------------------------------------------
interface PickRound {
  promptAr: string; promptEn: string;
  verseAr?: string; verseEn?: string;
  targetAr?: string; targetEn?: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const COMPLETE_BANK: PickRound[] = [
  {
    promptAr: "أكمل كلمة المتنبي الناقصة:", promptEn: "Complete al-Mutanabbi's missing word:",
    verseAr: "الخَيْلُ وَاللَّيْلُ وَالبَيْدَاءُ تَعْرِفُنِي ۝ وَالسَّيْفُ وَالرُّمْحُ وَالقِرْطَاسُ وَ……",
    verseEn: "The horses, the night and the desert know me ۝ and the sword, the spear, the paper and the ……",
    optionsAr: ["القَلَمُ", "الكِتَابُ", "السَّهْمُ", "القَمَرُ"], optionsEn: ["the pen", "the book", "the arrow", "the moon"],
    answer: 0,
    whyAr: "الكلمة هي «القلمُ»: المتنبي فارس بالسيف وشاعر بالقلم، والقافية على الميم فلا تصح إلا كلمة آخرها ميم.",
    whyEn: "The word is “the pen”: al-Mutanabbi is a knight of the sword and a poet of the pen, and the rhyme is on mīm, so only a word ending in mīm can close the verse.",
  },
  {
    promptAr: "أكمل كلمة أحمد شوقي الناقصة:", promptEn: "Complete Ahmed Shawqi's missing word:",
    verseAr: "قُمْ لِلْمُعَلِّمِ وَفِّهِ …… ۝ كَادَ المُعَلِّمُ أَنْ يَكُونَ رَسُولَا",
    verseEn: "Stand for the teacher and give him …… ۝ the teacher has almost become a messenger",
    optionsAr: ["التَّبْجِيلَا", "التَّكْرِيمِ", "المَحَبَّةِ", "الاحْتِرَامِ"], optionsEn: ["full reverence", "honouring (gen.)", "affection (gen.)", "respect (gen.)"],
    answer: 0,
    whyAr: "الكلمة هي «التبجيلا»: تنتهي بألف الإطلاق مثل «رسولا» في الشطر الثاني، فتتفق القافيتان ويكتمل معنى التعظيم.",
    whyEn: "The word is “full reverence”: it ends with the alif of release just like “a messenger” in the second half, so the two rhymes agree and the meaning of reverence is complete.",
  },
  {
    promptAr: "أكمل كلمة أبي تمام الناقصة:", promptEn: "Complete Abu Tammam's missing word:",
    verseAr: "السَّيْفُ أَصْدَقُ إِنْبَاءً مِنَ …… ۝ فِي حَدِّهِ الحَدُّ بَيْنَ الجِدِّ وَاللَّعِبِ",
    verseEn: "The sword is truer in tidings than …… ۝ in its edge lies the line between earnest and play",
    optionsAr: ["الكُتُبِ", "الخُطَبِ", "الرِّجَالِ", "السُّيُوفِ"], optionsEn: ["the books", "the sermons", "the men", "the swords"],
    answer: 0,
    whyAr: "الكلمة هي «الكتبِ»: أبو تمام يقارن خبر السيف بتنبؤات المنجمين المكتوبة في الكتب، وقافيتها الباء مثل «اللعبِ».",
    whyEn: "The word is “the books”: Abu Tammam contrasts the sword's news with the astrologers' predictions written in books, and its rhyme is bā' like “play”.",
  },
  {
    promptAr: "أكمل كلمة المتنبي الناقصة:", promptEn: "Complete al-Mutanabbi's missing word:",
    verseAr: "عَلَى قَدْرِ أَهْلِ العَزْمِ تَأْتِي …… ۝ وَتَأْتِي عَلَى قَدْرِ الكِرَامِ المَكَارِمُ",
    verseEn: "In the measure of the resolute come …… ۝ and in the measure of the noble come noble deeds",
    optionsAr: ["العَزَائِمُ", "النَّتَائِجُ", "الأُمُورُ", "الأَقْدَارُ"], optionsEn: ["the resolutions", "the results", "the matters", "the fates"],
    answer: 0,
    whyAr: "الكلمة هي «العزائمُ»: من جنس «العزم» في أول البيت (العزم يجيب العزائم)، وقافيتها الميم مثل «المكارمُ».",
    whyEn: "The word is “the resolutions”: it grows from “resolve” at the verse's start (resolve brings resolutions), and its rhyme is mīm like “noble deeds”.",
  },
  {
    promptAr: "أكمل كلمة امرئ القيس الناقصة:", promptEn: "Complete Imru' al-Qays's missing word:",
    verseAr: "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَ…… ۝ بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ",
    verseEn: "Halt, let us weep for the memory of a beloved and a …… ۝ at Siqt al-Liwa, between al-Dakhul and Hawmal",
    optionsAr: ["مَنْزِلِ", "مَوْطِنِ", "دِيَارِ", "مَكَانِ"], optionsEn: ["dwelling", "homeland", "abodes", "place"],
    answer: 0,
    whyAr: "الكلمة هي «منزلِ»: الشاعر يبكي على ذكرى الحبيب ومنزله معًا، والقافية على اللام مثل «حوملِ» — وحدها المنزل تنتهي بلام.",
    whyEn: "The word is “dwelling”: the poet weeps for the memory of the beloved AND her dwelling, and the rhyme is lām like “Hawmal” — only “dwelling” ends in lām.",
  },
  {
    promptAr: "أكمل الكلمة الناقصة من البيت المنسوب للشافعي:", promptEn: "Complete the missing word in the verse attributed to al-Shafi'i:",
    verseAr: "نَعِيبُ زَمَانَنَا وَالعَيْبُ …… ۝ وَمَا لِزَمَانِنَا عَيْبٌ سِوَانَا",
    verseEn: "We blame our time, and the fault is …… ۝ and our time has no fault but us",
    optionsAr: ["فِينَا", "حَوْلَنَا", "مَعَنَا", "عِنْدَنَا"], optionsEn: ["in us", "around us", "with us", "at our place"],
    answer: 0,
    whyAr: "الكلمة هي «فينا»: فكرة البيت كلها أن العيب ساكن داخلنا نحن لا حولنا — و«سوانا» في الشطر الثاني تؤكدها.",
    whyEn: "The word is “in us”: the verse's whole point is that the fault dwells inside us, not around us — and “but us” in the second half confirms it.",
  },
  {
    promptAr: "أكمل كلمة ابن زيدون الناقصة:", promptEn: "Complete Ibn Zaydun's missing word:",
    verseAr: "أَضْحَى التَّنَائِي بَدِيلًا مِنْ …… ۝ وَنَابَ عَنْ طِيبِ لُقْيَانَا تَجَافِينَا",
    verseEn: "Distance has become a substitute for our …… ۝ and coldness has replaced our sweet meeting",
    optionsAr: ["تَدَانِينَا", "لِقَائِنَا", "قُرْبِنَا", "وِصَالِنَا"], optionsEn: ["drawing near", "meeting", "closeness", "union"],
    answer: 0,
    whyAr: "الكلمة هي «تدانينا»: ضدّ «التنائي» (البعد) في أول البيت — القرب ضد البعد — وقافيتها النون والألف مثل «تجافينا».",
    whyEn: "The word is “drawing near”: the opposite of “distance” at the verse's start — nearness against distance — and its rhyme is nūn and alif like “our coldness”.",
  },
  {
    promptAr: "أكمل كلمة أبي فراس الناقصة:", promptEn: "Complete Abu Firas's missing word:",
    verseAr: "أَرَاكَ عَصِيَّ الدَّمْعِ شِيمَتُكَ …… ۝ أَمَا لِلْهَوَى نَهْيٌ عَلَيْكَ وَلَا أَمْرُ",
    verseEn: "I see you stubborn in tears; your nature is …… ۝ has love no forbidding over you, and no command?",
    optionsAr: ["الصَّبْرُ", "الجَلَدُ", "الحِلْمُ", "القَهْرُ"], optionsEn: ["patience", "endurance", "forbearance", "oppression"],
    answer: 0,
    whyAr: "الكلمة هي «الصبرُ»: الشيمة مدح وخلق كريم، و«القهر» ذم لا يليق — وقافية البيت على الراء مثل «أمرُ».",
    whyEn: "The word is “patience”: a “nature” here is praise and a noble trait, while “oppression” is blame that does not fit — and the verse's rhyme is rā' like “command”.",
  },
  {
    promptAr: "أكمل كلمة حافظ إبراهيم الناقصة:", promptEn: "Complete Hafiz Ibrahim's missing word:",
    verseAr: "الأُمُّ مَدْرَسَةٌ إِذَا …… ۝ أَعْدَدْتَ شَعْبًا طَيِّبَ الأَعْرَاقِ",
    verseEn: "The mother is a school: if you …… her ۝ you have prepared a people of noble roots",
    optionsAr: ["أَعْدَدْتَهَا", "رَبَّيْتَهَا", "عَلَّمْتَهَا", "أَكْرَمْتَهَا"], optionsEn: ["prepared her", "raised her", "taught her", "honoured her"],
    answer: 0,
    whyAr: "الكلمة هي «أعددتها»: الشاعر يكرر الفعل نفسه في الشطرين (أعددتها… أعددتَ شعبًا) — الإعداد يجيب الإعداد، وهو سرّ جمال البيت.",
    whyEn: "The word is “prepared her”: the poet repeats the very same verb in both halves (prepared her… you prepared a people) — preparation answering preparation is the verse's beauty.",
  },
  {
    promptAr: "أكمل كلمة عنترة الناقصة:", promptEn: "Complete Antara's missing word:",
    verseAr: "وَلَقَدْ ذَكَرْتُكِ وَالرِّمَاحُ نَوَاهِلٌ مِنِّي ۝ وَبِيضُ الهِنْدِ تَقْطُرُ مِنْ ……",
    verseEn: "I remembered you while the spears rained on me ۝ and the white swords of India dripped with my ……",
    optionsAr: ["دَمِي", "قَلْبِي", "يَدِي", "جَسَدِي"], optionsEn: ["blood", "heart", "hand", "body"],
    answer: 0,
    whyAr: "الكلمة هي «دمي»: السيوف تقطر دمًا لا قلوبًا — صورة المعركة الحقيقية — وقافية المعلقة كلها على الميم.",
    whyEn: "The word is “blood”: swords drip blood, not hearts — the battle's true picture — and the whole Mu'allaqa rhymes on mīm.",
  },
];

const RHYME_BANK: PickRound[] = [
  {
    promptAr: "أيّ كلمة تُقافي «القَلَمُ»؟", promptEn: "Which word rhymes with “al-qalamu” (the pen)?",
    targetAr: "القَلَمُ", targetEn: "al-qalamu — the pen",
    optionsAr: ["العِلْمُ", "الكِتَابُ", "السَّيْفُ", "النَّهْرُ"], optionsEn: ["knowledge", "the book", "the sword", "the river"],
    answer: 0,
    whyAr: "«العلمُ» تنتهي بالميم مسبوقة بلام ساكنة مثل «القلمُ» بالضبط — نفس الرويّ ونفس الموسيقى الختامية. أما الكتاب والسيف والنهر فرويّها مختلف.",
    whyEn: "“Knowledge” ends in mīm preceded by a still lām, exactly like “the pen” — the same rawī and the same closing music. The book, the sword and the river have different rawīs.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «الكُتُبِ»؟", promptEn: "Which word rhymes with “al-kutubi” (the books)?",
    targetAr: "الكُتُبِ", targetEn: "al-kutubi — the books",
    optionsAr: ["اللَّعِبِ", "القَلَمِ", "الدَّرْسِ", "الوَرَقِ"], optionsEn: ["play", "the pen", "the lesson", "the paper"],
    answer: 0,
    whyAr: "«اللعبِ» رويّها الباء مثل «الكتبِ» وقبلها حرف مكسور — نفس القافية التي ختم بها أبو تمام بيته المشهور.",
    whyEn: "“Play” has bā' as its rawī just like “the books”, with a kasra before it — the very rhyme Abu Tammam closed his famous verse with.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «الصَّبْرُ»؟", promptEn: "Which word rhymes with “aṣ-ṣabru” (patience)?",
    targetAr: "الصَّبْرُ", targetEn: "aṣ-ṣabru — patience",
    optionsAr: ["الأَمْرُ", "الحِلْمُ", "الكِتَابُ", "البَابُ"], optionsEn: ["the command", "forbearance", "the book", "the door"],
    answer: 0,
    whyAr: "«الأمرُ» تنتهي براء مسبوقة بميم ساكنة مثل «الصبرُ» (بْر / مْر) — وده بالضبط بيت أبي فراس: شيمتك الصبرُ… ولا أمرُ.",
    whyEn: "“The command” ends in rā' preceded by a still mīm, just like “patience” (br / mr) — this is exactly Abu Firas's verse: your nature is patience… no command.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «التَّبْجِيلَا»؟", promptEn: "Which word rhymes with “at-tabjīlā” (full reverence)?",
    targetAr: "التَّبْجِيلَا", targetEn: "at-tabjīlā — full reverence",
    optionsAr: ["رَسُولَا", "المُعَلِّمُ", "المَدْرَسَةِ", "الكِتَابَ"], optionsEn: ["a messenger", "the teacher", "the school", "the book (acc.)"],
    answer: 0,
    whyAr: "«رسولا» تنتهي بلام وألف إطلاق مثل «التبجيلا» — قافية شوقي في بيته الخالد عن المعلم.",
    whyEn: "“A messenger” ends in lām plus the alif of release, just like “full reverence” — Shawqi's rhyme in his immortal verse on the teacher.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «المَكَارِمُ»؟", promptEn: "Which word rhymes with “al-makārimu” (noble deeds)?",
    targetAr: "المَكَارِمُ", targetEn: "al-makārimu — noble deeds",
    optionsAr: ["العَزَائِمُ", "البُحُورُ", "القُصُورُ", "الدُّرُوسُ"], optionsEn: ["the resolutions", "the seas/meters", "the palaces", "the lessons"],
    answer: 0,
    whyAr: "«العزائمُ» تنتهي بميم مكسور ما قبلها مثل «المكارمُ» — قافية المتنبي: تأتي العزائمُ… المكارمُ.",
    whyEn: "“The resolutions” ends in a mīm whose preceding letter carries kasra, just like “noble deeds” — al-Mutanabbi's rhyme: the resolutions come… noble deeds.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «سَوَانَا»؟", promptEn: "Which word rhymes with “sawānā” (but us)?",
    targetAr: "سَوَانَا", targetEn: "sawānā — but us",
    optionsAr: ["فِينَا", "الكِتَابُ", "القَمَرُ", "المَدْرَسَةُ"], optionsEn: ["in us", "the book", "the moon", "the school"],
    answer: 0,
    whyAr: "«فينا» تنتهي بنون وألف مثل «سوانا» — وهما قافية بيت واحد: العيب فينا… عيبٌ سوانا.",
    whyEn: "“In us” ends in nūn and alif just like “but us” — they are the rhyme of a single verse: the fault is in us… no fault but us.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «اليَدِ»؟", promptEn: "Which word rhymes with “al-yadi” (the hand)?",
    targetAr: "اليَدِ", targetEn: "al-yadi — the hand",
    optionsAr: ["البَلَدِ", "القَلَمِ", "الكِتَابِ", "البَحْرِ"], optionsEn: ["the town", "the pen", "the book", "the sea"],
    answer: 0,
    whyAr: "«البلدِ» رويّها الدال مثل «اليدِ» — والدال رويّ معلقة طرفة: كباقي الوشم في ظاهر اليدِ.",
    whyEn: "“The town” has dāl as its rawī just like “the hand” — and dāl is the rawī of Tarafa's Mu'allaqa: like the remains of a tattoo on the back of the hand.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «تَجَافِينَا»؟", promptEn: "Which word rhymes with “tajāfīnā” (our coldness)?",
    targetAr: "تَجَافِينَا", targetEn: "tajāfīnā — our coldness",
    optionsAr: ["تَدَانِينَا", "الكِتَابُ", "البَعِيدُ", "القَرِيبُ"], optionsEn: ["our drawing near", "the book", "the far one", "the near one"],
    answer: 0,
    whyAr: "«تدانينا» تنتهي بـ«ينا» مثل «تجافينا» بالضبط — قافية نونية ابن زيدون، وأجمل ما فيها أن الكلمتين ضدّان: القرب والجفاء.",
    whyEn: "“Our drawing near” ends in “īnā” exactly like “our coldness” — the rhyme of Ibn Zaydun's Nuniyya, and its beauty is that the two words are opposites: nearness and coldness.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «اللَّعِبِ»؟", promptEn: "Which word rhymes with “al-laʿibi” (play)?",
    targetAr: "اللَّعِبِ", targetEn: "al-laʿibi — play",
    optionsAr: ["الكُتُبِ", "القَلَمِ", "السَّيْفِ", "النَّهْرِ"], optionsEn: ["the books", "the pen", "the sword", "the river"],
    answer: 0,
    whyAr: "«الكتبِ» رويّها الباء مثل «اللعبِ» — نفس قافية أبي تمام من الجهة التانية: من الكتبِ… واللعبِ.",
    whyEn: "“The books” has bā' as its rawī just like “play” — Abu Tammam's same rhyme from the other side: than the books… and play.",
  },
  {
    promptAr: "أيّ كلمة تُقافي «الأَعْرَاقِ»؟", promptEn: "Which word rhymes with “al-aʿrāqi” (the roots)?",
    targetAr: "الأَعْرَاقِ", targetEn: "al-aʿrāqi — the roots/lineages",
    optionsAr: ["الأَخْلَاقِ", "الأَقْلَامِ", "الكُتُبِ", "الدُّرُوسِ"], optionsEn: ["the morals", "the pens", "the books", "the lessons"],
    answer: 0,
    whyAr: "«الأخلاقِ» تنتهي بـ«اقِ» مثل «الأعراقِ» — رويّها القاف، وهي قافية حافظ إبراهيم في بيته عن الأم.",
    whyEn: "“The morals” ends in “āqi” just like “the roots” — its rawī is qāf, Hafiz Ibrahim's rhyme in his verse on the mother.",
  },
];

const METER_BANK: PickRound[] = [
  {
    promptAr: "ما بحر هذا البيت للمتنبي؟", promptEn: "What is the meter of this verse by al-Mutanabbi?",
    verseAr: "الخَيْلُ وَاللَّيْلُ وَالبَيْدَاءُ تَعْرِفُنِي ۝ وَالسَّيْفُ وَالرُّمْحُ وَالقِرْطَاسُ وَالقَلَمُ",
    verseEn: "The horses, the night and the desert know me ۝ and the sword, the spear, the paper and the pen",
    optionsAr: ["البسيط", "الطويل", "الرجز"], optionsEn: ["Al-Basit", "Al-Tawil", "Al-Rajaz"],
    answer: 0,
    whyAr: "البيت من «البسيط»: تفعيلاته مستفعلن فاعلن تتكرر مرتين في كل شطر — إيقاع منبسط سهل يناسب الفخر المتدفق.",
    whyEn: "The verse is al-Basit: its feet, mustafʿilun fāʿilun, repeat twice in each half — an easy, flowing rhythm fit for streaming pride.",
  },
  {
    promptAr: "ما بحر مطلع معلقة امرئ القيس؟", promptEn: "What is the meter of the opening of Imru' al-Qays's Mu'allaqa?",
    verseAr: "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ ۝ بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ",
    verseEn: "Halt, let us weep for the memory of a beloved and a dwelling ۝ at Siqt al-Liwa, between al-Dakhul and Hawmal",
    optionsAr: ["الطويل", "الوافر", "الهزج"], optionsEn: ["Al-Tawil", "Al-Wafir", "Al-Hazaj"],
    answer: 0,
    whyAr: "البيت من «الطويل» — بحر المعلقات: فعولن مفاعيلن فعولن مفاعيلن في كل شطر، أطول البحور نفَسًا وأمهيبها.",
    whyEn: "The verse is al-Tawil — the meter of the Mu'allaqat: faʿūlun mafāʿīlun faʿūlun mafāʿīlun in every half, the longest-breathed and most majestic of meters.",
  },
  {
    promptAr: "ما بحر هذا البيت لعنترة؟", promptEn: "What is the meter of this verse by Antara?",
    verseAr: "وَلَقَدْ ذَكَرْتُكِ وَالرِّمَاحُ نَوَاهِلٌ مِنِّي ۝ وَبِيضُ الهِنْدِ تَقْطُرُ مِنْ دَمِي",
    verseEn: "I remembered you while the spears rained on me ۝ and the white swords of India dripped with my blood",
    optionsAr: ["الكامل", "البسيط", "الرمل"], optionsEn: ["Al-Kamil", "Al-Basit", "Al-Ramal"],
    answer: 0,
    whyAr: "البيت من «الكامل»: متفاعلن تتكرر ثلاث مرات في كل شطر — إيقاع راقص قوي على إيقاع المعركة والحب معًا.",
    whyEn: "The verse is al-Kamil: mutafāʿilun repeats three times in each half — a strong, dancing rhythm for battle and love together.",
  },
  {
    promptAr: "ما بحر هذا البيت المنسوب للشافعي؟", promptEn: "What is the meter of this verse attributed to al-Shafi'i?",
    verseAr: "نَعِيبُ زَمَانَنَا وَالعَيْبُ فِينَا ۝ وَمَا لِزَمَانِنَا عَيْبٌ سِوَانَا",
    verseEn: "We blame our time, and the fault is in us ۝ and our time has no fault but us",
    optionsAr: ["الوافر", "الكامل", "الخفيف"], optionsEn: ["Al-Wafir", "Al-Kamil", "Al-Khafif"],
    answer: 0,
    whyAr: "البيت من «الوافر»: مفاعلتن مفاعلتن فعولن — بحر غزير متدفق يناسب الحكمة الهادئة.",
    whyEn: "The verse is al-Wafir: mufāʿalatun mufāʿalatun faʿūlun — a rich, flowing meter suited to calm wisdom.",
  },
  {
    promptAr: "ما بحر هذا البيت لأبي تمام؟", promptEn: "What is the meter of this verse by Abu Tammam?",
    verseAr: "السَّيْفُ أَصْدَقُ إِنْبَاءً مِنَ الكُتُبِ ۝ فِي حَدِّهِ الحَدُّ بَيْنَ الجِدِّ وَاللَّعِبِ",
    verseEn: "The sword is truer in tidings than the books ۝ in its edge lies the line between earnest and play",
    optionsAr: ["البسيط", "الطويل", "الكامل"], optionsEn: ["Al-Basit", "Al-Tawil", "Al-Kamil"],
    answer: 0,
    whyAr: "البيت من «البسيط» مثل «الخيل والليل»: مستفعلن فاعلن — أبو تمام والمتنبي التقيا على نفس البحر في أشهر فخرهما.",
    whyEn: "The verse is al-Basit, like “The horses and the night”: mustafʿilun fāʿilun — Abu Tammam and al-Mutanabbi meet on the same meter in their most famous boasts.",
  },
  {
    promptAr: "ما بحر هذا البيت لأحمد شوقي؟", promptEn: "What is the meter of this verse by Ahmed Shawqi?",
    verseAr: "قُمْ لِلْمُعَلِّمِ وَفِّهِ التَّبْجِيلَا ۝ كَادَ المُعَلِّمُ أَنْ يَكُونَ رَسُولَا",
    verseEn: "Stand for the teacher and give him full reverence ۝ the teacher has almost become a messenger",
    optionsAr: ["الكامل", "الوافر", "البسيط"], optionsEn: ["Al-Kamil", "Al-Wafir", "Al-Basit"],
    answer: 0,
    whyAr: "البيت من «الكامل»: متفاعلن ثلاث مرات في الشطر — نفس بحر عنترة وحافظ إبراهيم، أكثر البحور حضورًا في الشعر الحديث.",
    whyEn: "The verse is al-Kamil: mutafāʿilun three times in the half — the same meter as Antara and Hafiz Ibrahim, the most present meter in modern poetry.",
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "ما بحر «قفا نبكِ من ذكرى حبيبٍ ومنزلِ»؟",
    qEn: "What is the meter of “Halt, let us weep for the memory of a beloved and a dwelling”?",
    optionsAr: ["الطويل", "الكامل", "الرجز", "الهزج"], optionsEn: ["Al-Tawil", "Al-Kamil", "Al-Rajaz", "Al-Hazaj"],
    answer: 0,
    whyAr: "مطلع معلقة امرئ القيس من الطويل — بحر المعلقات الأول، تفعيلاته فعولن مفاعيلن.",
    whyEn: "The opening of Imru' al-Qays's Mu'allaqa is al-Tawil — the first meter of the Mu'allaqat, its feet faʿūlun mafāʿīlun.",
  },
  {
    qAr: "قصيدة تنتهي أبياتها بـ«القلمُ، العلمُ، الحلمُ» — ما رويّها؟",
    qEn: "A poem whose verses end with “the pen, knowledge, forbearance” — what is its rawī?",
    optionsAr: ["الميم", "اللام", "النون", "الباء"], optionsEn: ["Mīm", "Lām", "Nūn", "Bā'"],
    answer: 0,
    whyAr: "الرويّ هو آخر حرف أصلي في القافية: الكلمات الثلاث تنتهي بالميم، فالقصيدة «ميمية».",
    whyEn: "The rawī is the rhyme's last root letter: all three words end in mīm, so the poem is a Mīmiyya.",
  },
  {
    qAr: "الشطر الأول من البيت الشعري يسمّى…",
    qEn: "The first hemistich of a poetic verse is called…",
    optionsAr: ["الصدر", "العجز", "الرويّ", "التفعيلة"], optionsEn: ["the ṣadr (chest)", "the ʿajz (rear)", "the rawī", "the foot"],
    answer: 0,
    whyAr: "البيت شطران: الأول «الصدر» والثاني «العجز» — والقافية في نهاية العجز.",
    whyEn: "A verse has two halves: the first is the ṣadr and the second the ʿajz — and the rhyme sits at the end of the ʿajz.",
  },
  {
    qAr: "أكمل بيت أبي تمام: «السيفُ أصدقُ إنباءً من…»",
    qEn: "Complete Abu Tammam's verse: “The sword is truer in tidings than…”",
    optionsAr: ["الكتبِ", "الخطبِ", "الرجالِ", "السيوفِ"], optionsEn: ["the books", "the sermons", "the men", "the swords"],
    answer: 0,
    whyAr: "«من الكتبِ» — قارن أبو تمام خبر السيف بتنبؤات المنجمين في كتبهم بعد فتح عمورية.",
    whyEn: "“Than the books” — Abu Tammam contrasted the sword's news with the astrologers' predictions in their books, after the conquest of Amorium.",
  },
  {
    qAr: "ما القافية في الشعر؟",
    qEn: "What is the rhyme (qāfiya) in poetry?",
    optionsAr: [
      "آخر كلمة في البيت وحروفها المتكررة في نهايات أبيات القصيدة",
      "أول كلمة في كل بيت",
      "اسم الشاعر في آخر القصيدة",
      "عدد أبيات القصيدة",
    ],
    optionsEn: [
      "The verse's last word and its letters repeated at the end of every verse in the poem",
      "The first word of every verse",
      "The poet's name at the poem's end",
      "The number of verses in the poem",
    ],
    answer: 0,
    whyAr: "القافية هي ختام البيت الموسيقي: آخر كلمة فيه، وحروفها — وأهمها الرويّ — تتكرر في كل أبيات القصيدة.",
    whyEn: "The rhyme is the verse's musical seal: its last word, whose letters — above all the rawī — repeat at the end of every verse in the poem.",
  },
  {
    qAr: "بحرٌ تفعيلته الواحدة «مستفعلن» تتكرر في كل الشطر — وهو بحر ألفية ابن مالك — هو…",
    qEn: "The meter whose single foot “mustafʿilun” repeats through every half — the meter of Ibn Malik's Alfiyya — is…",
    optionsAr: ["الرجز", "الطويل", "الوافر", "الخفيف"], optionsEn: ["Al-Rajaz", "Al-Tawil", "Al-Wafir", "Al-Khafif"],
    answer: 0,
    whyAr: "الرجز: مستفعلن ست مرات في البيت — بحر الارتجال والمنظومات التعليمية منذ القدم.",
    whyEn: "Al-Rajaz: mustafʿilun six times in the verse — the meter of improvisation and teaching poems since ancient times.",
  },
  {
    qAr: "من قائل «قم للمعلمِ وفِّهِ التبجيلا ۝ كاد المعلمُ أن يكونَ رسولا»؟",
    qEn: "Who said “Stand for the teacher and give him full reverence — the teacher has almost become a messenger”?",
    optionsAr: ["أحمد شوقي", "المتنبي", "عنترة بن شداد", "ابن زيدون"], optionsEn: ["Ahmed Shawqi", "Al-Mutanabbi", "Antara ibn Shaddad", "Ibn Zaydun"],
    answer: 0,
    whyAr: "أحمد شوقي، أمير الشعراء — وبيته أشهر ما قيل في تقدير المعلم.",
    whyEn: "Ahmed Shawqi, the Prince of Poets — his verse is the most famous ever said in honour of teachers.",
  },
  {
    qAr: "ما «التصريع» في مطلع القصيدة؟",
    qEn: "What is “taṣrīʿ” in a poem's opening?",
    optionsAr: [
      "اتفاق قافية الصدر والعجز في البيت الأول",
      "تكرار اسم الشاعر في كل بيت",
      "أن تكون القصيدة بلا قافية",
      "تغيير البحر في منتصف القصيدة",
    ],
    optionsEn: [
      "The ṣadr's rhyme matching the ʿajz's rhyme in the first verse",
      "Repeating the poet's name in every verse",
      "The poem having no rhyme",
      "Changing the meter in the poem's middle",
    ],
    answer: 0,
    whyAr: "التصريع: أن يُقافي الشطر الأول الشطر الثاني في البيت الأول وحده — زي «أعددتها / أعددتَ» عند حافظ إبراهيم.",
    whyEn: "Taṣrīʿ: the first half rhymes with the second half in the first verse alone — like “prepared her / you prepared” in Hafiz Ibrahim's verse.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "poetryworkshop.v1";

interface PoetryStore {
  versesViewed: string[];
  cardsRead: string[];
  completeBest: number;
  rhymeBest: number;
  meterBest: number;
  quizBest: number;
  challengesDone: string[];
  master: boolean;
}

const EMPTY_STORE: PoetryStore = {
  versesViewed: [], cardsRead: [], completeBest: 0, rhymeBest: 0, meterBest: 0,
  quizBest: 0, challengesDone: [], master: false,
};

function loadStore(): PoetryStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<PoetryStore>;
    return {
      versesViewed: p.versesViewed ?? [], cardsRead: p.cardsRead ?? [],
      completeBest: p.completeBest ?? 0, rhymeBest: p.rhymeBest ?? 0, meterBest: p.meterBest ?? 0,
      quizBest: p.quizBest ?? 0, challengesDone: p.challengesDone ?? [], master: p.master ?? false,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: PoetryStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// A generic pick-the-answer game runner, shared by the three
// game stations (complete / rhyme / meter). Rounds come from a
// fixed bank of real verses and words, shuffled at each start,
// with the options shuffled per round — the explanation after
// every pick is the round's own.
// ------------------------------------------------------------------
function RoundGame({ lang, icon: Icon, titleAr, titleEn, descAr, descEn, bank, roundsCount, best, bestLabelAr, bestLabelEn, onFinished }: {
  lang: Lang;
  icon: typeof Feather;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  bank: PickRound[];
  roundsCount: number;
  best: number;
  bestLabelAr: string; bestLabelEn: string;
  onFinished: (correct: number) => void;
}) {
  const [rounds, setRounds] = useState<PickRound[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  // Per-round shuffled option order, rebuilt when the round opens.
  const [order, setOrder] = useState<number[]>([]);

  const current = rounds?.[idx];

  const start = () => {
    const pickedRounds = shuffle(bank).slice(0, roundsCount);
    setRounds(pickedRounds);
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setFinished(false);
    const first = pickedRounds[0];
    setOrder(first ? shuffle(first.optionsAr.map((_, i) => i)) : []);
  };

  const pick = (origIdx: number) => {
    if (picked !== null || !current) return;
    setPicked(origIdx);
    if (origIdx === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (!rounds) return;
    if (idx + 1 >= rounds.length) {
      setFinished(true);
      onFinished(correct);
      return;
    }
    const ni = idx + 1;
    setIdx(ni);
    setPicked(null);
    const nr = rounds[ni];
    setOrder(nr ? shuffle(nr.optionsAr.map((_, i) => i)) : []);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Icon className="h-5 w-5 text-accent" />
        {L(lang, titleAr, titleEn)}
        {rounds && !finished && (
          <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, rounds.length)}</span>
        )}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, descAr, descEn)}</p>

      {!rounds && (
        <div className="mt-3">
          {best > 0 && (
            <p className="mb-2 text-sm font-bold text-dim">
              {L(lang, `${bestLabelAr}: ${fmtNum(lang, best)}`, `${bestLabelEn}: ${best}`)}
            </p>
          )}
          <button type="button" onClick={start}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ اللعب", "Start playing")}
          </button>
        </div>
      )}

      {rounds && finished && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, rounds.length)}`, `You scored ${correct} of ${rounds.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {correct >= Math.ceil(rounds.length * 0.7)
              ? L(lang, "أذن شاعر حقيقية — أحسنت!", "A true poet's ear — well done!")
              : L(lang, "راجع الديوان وبطاقات التعلّم وحاول تاني — كل مرة ترتيب جديد.", "Review the Diwan and the learn cards and try again — every run is reshuffled.")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={start}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display font-bold text-ink">
              <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
            </button>
            <button type="button" onClick={() => setRounds(null)}
              className="min-h-12 rounded-2xl bg-accent px-3 font-display font-bold text-white">
              {L(lang, "رجوع للمحطة", "Back to the station")}
            </button>
          </div>
        </div>
      )}

      {rounds && !finished && current && (
        <div key={idx} className="pop-in mt-3">
          <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.promptAr, current.promptEn)}</p>
          {current.targetAr && (
            <p className="mt-2.5 text-center">
              <span className="inline-block rounded-2xl px-5 py-2.5 font-display text-2xl font-bold"
                style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                {L(lang, current.targetAr, current.targetEn ?? current.targetAr)}
              </span>
            </p>
          )}
          {current.verseAr && (
            <p className="mt-2.5 rounded-2xl border border-line bg-bg px-3.5 py-3 text-center font-display text-base font-bold leading-loose text-ink">
              {L(lang, current.verseAr, current.verseEn ?? current.verseAr)}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {order.map((origIdx) => {
              const isPicked = picked === origIdx;
              const isAnswer = current.answer === origIdx;
              const revealed = picked !== null;
              return (
                <button key={origIdx} type="button" disabled={revealed} onClick={() => pick(origIdx)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 font-display text-base font-bold transition"
                  style={{
                    borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                    color: "var(--text)",
                  }}>
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {L(lang, current.optionsAr[origIdx]!, current.optionsEn[origIdx]!)}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
              <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= rounds.length ? L(lang, "النتيجة", "See the result") : L(lang, "الجولة اللي بعدها", "Next round")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 1 — the Diwan (الديوان).
// ------------------------------------------------------------------
function DiwanStation({ lang, store, onView }: {
  lang: Lang;
  store: PoetryStore;
  onView: (id: string) => void;
}) {
  const [activeId, setActiveId] = useState<string>(VERSES[0]!.id);
  const verse = VERSES.find((v) => v.id === activeId) ?? VERSES[0]!;
  const meter = meterById(verse.meterId);

  useEffect(() => { onView(activeId); }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Quote className="h-5 w-5 text-accent" />
        {L(lang, "المحطة الأولى: الديوان — أشهر أبيات العربية", "Station 1: The Diwan — Arabic's Most Famous Verses")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, store.versesViewed.length)}/{fmtNum(lang, VERSES.length)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "اثنا عشر بيتًا من أشهر ما قالت العرب — من مطلع أول معلقة لبيت المعلم والأم. اختار بيتًا واقرأ قصته: شاعره وبحره وقافيته ومعناه بلغة بسيطة.",
          "Twelve of the most famous verses the Arabs ever made — from the first Mu'allaqa's opening to the verses of the teacher and the mother. Pick a verse and read its story: its poet, its meter, its rhyme and its meaning in plain language.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {VERSES.map((v) => {
          const active = v.id === activeId;
          const viewed = store.versesViewed.includes(v.id);
          return (
            <button key={v.id} type="button" onClick={() => setActiveId(v.id)} aria-pressed={active}
              className="flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-sm font-bold transition"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, v.poetAr, v.poetEn)}
              {viewed && <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} aria-label={L(lang, "اتشاف", "Viewed")} />}
            </button>
          );
        })}
      </div>

      <article key={verse.id} className="pop-in mt-3 rounded-2xl border border-line bg-bg px-4 py-4">
        <p className="text-center font-display text-lg font-bold leading-loose text-ink">{verse.sadr}</p>
        <p className="text-center font-display text-lg font-bold leading-loose text-ink">{verse.ajz}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold">
          <span className="rounded-full px-2.5 py-1" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            {L(lang, verse.poetAr, verse.poetEn)} · {L(lang, verse.eraAr, verse.eraEn)}
          </span>
          <span className="rounded-full px-2.5 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            {L(lang, `البحر: ${meter.nameAr}`, `Meter: ${meter.nameEn}`)}
          </span>
          <span className="rounded-full px-2.5 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            {L(lang, `الرويّ: ${verse.rawiAr}`, `Rawī: ${verse.rawiEn}`)}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink">{L(lang, verse.meaningAr, verse.meaningEn)}</p>
        <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-dim">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, verse.fameAr, verse.fameEn)}
        </p>
      </article>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — the meters board (besides the guess game).
// ------------------------------------------------------------------
function MetersBoard({ lang }: { lang: Lang }) {
  const [openId, setOpenId] = useState<string | null>("tawil");
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <AudioLines className="h-5 w-5 text-accent" />
        {L(lang, "محطة البحور: ثمانية بحور بتفعيلاتها", "The Meters Station: Eight Meters and Their Feet")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "كل بحر قالب إيقاعي من تفعيلات بتتكرر في الشطر. تحت كل تفعيلة شريط نغماتها: ◡ مقطع قصير و▬ مقطع طويل — صفّق الشريط وانت بتنطق التفعيلة وهتحس البحر في إيدك.",
          "Every meter is a rhythm mould of feet repeated across the hemistich. Under each foot is its beat strip: ◡ a short syllable and ▬ a long one — clap the strip while you say the foot and you will feel the meter in your hands.")}
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        {METERS.map((m) => {
          const open = openId === m.id;
          const example = VERSES.find((v) => v.meterId === m.id);
          return (
            <article key={m.id} className="rounded-2xl border border-line bg-bg">
              <button type="button" onClick={() => setOpenId(open ? null : m.id)} aria-expanded={open}
                className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft font-display text-base font-bold text-accent">
                  {L(lang, m.nameAr.slice(2, 3), m.nameEn.slice(4, 5))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-bold text-ink">{L(lang, `بحر ${m.nameAr}`, `The ${m.nameEn} meter`)}</span>
                  <span className="block truncate text-xs font-bold text-dim" dir="rtl">{m.parts.join(" · ")}</span>
                </span>
                {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
              </button>
              {open && (
                <div className="pop-in px-3.5 pb-3.5">
                  <div className="flex flex-wrap gap-2" dir="rtl">
                    {m.parts.map((p, i) => (
                      <span key={i} className="rounded-xl border border-line bg-surface px-3 py-2 text-center">
                        <span className="block font-display text-base font-bold text-ink">{p}</span>
                        <span className="mt-0.5 block text-sm tracking-widest text-accent" dir="ltr">{TAFILA_BEATS[p] ?? ""}</span>
                      </span>
                    ))}
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink">{L(lang, m.fameAr, m.fameEn)}</p>
                  {example && (
                    <p className="mt-2 rounded-xl px-3 py-2 text-center font-display text-sm font-bold leading-loose text-ink"
                      style={{ background: "var(--gold-soft)" }}>
                      {example.sadr} ۝ {example.ajz}
                      <span className="mt-1 block text-xs font-bold" style={{ color: "var(--gold)" }}>
                        {L(lang, `مثال: ${example.poetAr}`, `Example: ${example.poetEn}`)}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "poetry").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "poetry", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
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
      if (token && correct > 0) recordM.mutate({ correct, durationSec: Math.max(1, elapsed) });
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
          {L(lang, "٨ أسئلة من كل اللي اتعلمته هنا — بحور وقوافي ورويّ وشعراء وإكمال أبيات — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "8 questions from everything you learned here — meters, rhymes, the rawī, poets and completing verses — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { setElapsed(0); setStarted(true); }}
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
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)}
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
export function PoetryWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PoetryStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<string | null>(null);

  const withMaster = (s: PoetryStore): PoetryStore => ({
    ...s,
    master: s.challengesDone.length >= CHALLENGES.length,
  });

  const update = (patch: Partial<PoetryStore>) => {
    setStore((prev) => {
      const next = withMaster({ ...prev, ...patch });
      saveStore(next);
      return next;
    });
  };

  const markDone = (id: string) => {
    setStore((prev) => {
      if (prev.challengesDone.includes(id)) return prev;
      const next = withMaster({ ...prev, challengesDone: [...prev.challengesDone, id] });
      saveStore(next);
      return next;
    });
  };

  // Auto challenges: cards read (c5) — the game/quiz ones are
  // marked by their finish handlers below.
  useEffect(() => {
    if (store.cardsRead.length >= CARDS.length) markDone("c5");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.cardsRead.length]);

  const progressPct = Math.round((store.challengesDone.length / CHALLENGES.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Feather className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الشعر والقافية", "The Poetry & Rhyme Workshop")}</span>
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
            {L(lang, "الشعر مش كلام جميل وخلاص — الشعر بناء: بيت من شطرين (صدر وعجز) ماشي على إيقاع واحد اسمه البحر، وبيختم كل بيت بجرس واحد اسمه القافية. في الورشة دي هتقرأ ١٢ بيتًا من أشهر أبيات العربية بشرحها وشعرائها وبحورها وقوافيها، وتكمّل كلمات الشعراء الناقصة بنفسك، وتدرّب أذنك على مطابقة القوافي وتمييز البحور من تفعيلاتها — مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي بنقاط حقيقية، وخلّص التحديات كلها واكسب شارة «نجم الشعر».",
              "Poetry is not just beautiful words — poetry is a structure: a verse of two halves (ṣadr and ʿajz) riding one rhythm called the meter, with every verse closing on one bell called the rhyme. In this workshop you will read 12 of Arabic's most famous verses with their explanations, poets, meters and rhymes, complete the poets' missing words yourself, and train your ear to match rhymes and tell meters apart by their feet — with 6 learn cards, 6 challenges and a points-paying final quiz. Finish every challenge and earn the “Poetry Star” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة نجم الشعر — كسبتها!", "Poetry Star badge — earned!")}</>
                  : <><Feather className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة نجم الشعر", "Your road to the Poetry Star badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة نجم الشعر", "Poetry Star badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · أبيات الديوان: ${fmtNum(lang, store.versesViewed.length)}/${fmtNum(lang, VERSES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن إكمال: ${fmtNum(lang, store.completeBest)}/${fmtNum(lang, COMPLETE_BANK.length)} · أحسن قوافٍ: ${fmtNum(lang, store.rhymeBest)}/${fmtNum(lang, RHYME_BANK.length)} · أحسن بحور: ${fmtNum(lang, store.meterBest)}/${fmtNum(lang, METER_BANK.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)}`,
                `Challenges: ${store.challengesDone.length}/${CHALLENGES.length} · Diwan verses: ${store.versesViewed.length}/${VERSES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best completion: ${store.completeBest}/${COMPLETE_BANK.length} · best rhymes: ${store.rhymeBest}/${RHYME_BANK.length} · best meters: ${store.meterBest}/${METER_BANK.length} · best quiz: ${store.quizBest}/${QUIZ.length}`)}
            </p>
          </div>
        </section>

        {/* challenges board */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Gauge className="h-5 w-5 text-accent" />
            {L(lang, "تحديات الورشة الستة", "The Workshop's Six Challenges")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CHALLENGES.map((c) => {
              const done = store.challengesDone.includes(c.id);
              return (
                <div key={c.id} className="rounded-2xl border-2 border-line bg-bg px-3.5 py-2.5">
                  <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                    <Gauge className="h-4.5 w-4.5 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1">{L(lang, c.nameAr, c.nameEn)}</span>
                    {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتحل", "Solved")} />}
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--gold)" }} />
                    {L(lang, c.hintAr, c.hintEn)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <DiwanStation lang={lang} store={store} onView={(id) => {
          setStore((prev) => {
            if (prev.versesViewed.includes(id)) return prev;
            const viewed = [...prev.versesViewed, id];
            const next = withMaster({ ...prev, versesViewed: viewed });
            saveStore(next);
            if (viewed.length >= 6 && !next.challengesDone.includes("c1")) {
              const withC1 = withMaster({ ...next, challengesDone: [...next.challengesDone, "c1"] });
              saveStore(withC1);
              return withC1;
            }
            return next;
          });
        }} />

        <RoundGame
          lang={lang} icon={PenLine}
          titleAr="المحطة الثانية: أكمل البيت" titleEn="Station 2: Complete the Verse"
          descAr="البيت المشهور ناقصاه كلمة الشاعر نفسها. الكلمة الصح هي اللي تحافظ على المعنى والقافية وكلام الشاعر معًا — عشر جولات من الديوان."
          descEn="The famous verse is missing the poet's own word. The right word keeps the meaning, the rhyme AND the poet's wording together — ten rounds from the Diwan."
          bank={COMPLETE_BANK} roundsCount={10}
          best={store.completeBest}
          bestLabelAr="أحسن نتيجة" bestLabelEn="Best score"
          onFinished={(correct) => {
            if (correct > store.completeBest) update({ completeBest: correct });
            if (correct >= 7) markDone("c2");
          }}
        />

        <RoundGame
          lang={lang} icon={Music}
          titleAr="المحطة الثالثة: مطابقة القوافي" titleEn="Station 3: Rhyme Matching"
          descAr="كلمة قدامك وأربع كلمات حواليها — واحدة بس بتقافيها بجد: نفس الرويّ ونفس الموسيقى الختامية. اسمع النهايات بأذنك قبل ما تختار."
          descEn="One word in front of you and four around it — only one truly rhymes with it: the same rawī and the same closing music. Hear the endings with your ear before you choose."
          bank={RHYME_BANK} roundsCount={10}
          best={store.rhymeBest}
          bestLabelAr="أحسن نتيجة" bestLabelEn="Best score"
          onFinished={(correct) => {
            if (correct > store.rhymeBest) update({ rhymeBest: correct });
            if (correct >= 7) markDone("c3");
          }}
        />

        <MetersBoard lang={lang} />

        <RoundGame
          lang={lang} icon={AudioLines}
          titleAr="المحطة الرابعة: خمّن البحر" titleEn="Station 4: Guess the Meter"
          descAr="بيت مشهور قدامك — اقرأه بصوت عالٍ، صفّق إيقاعه، وخمّن بحره من ثلاثة. الشرح بعد كل جولة بيوريك تفعيلات البحر الصح."
          descEn="A famous verse in front of you — read it aloud, clap its rhythm, and guess its meter out of three. The explanation after each round shows you the right meter's feet."
          bank={METER_BANK} roundsCount={6}
          best={store.meterBest}
          bestLabelAr="أحسن نتيجة" bestLabelEn="Best score"
          onFinished={(correct) => {
            if (correct > store.meterBest) update({ meterBest: correct });
            if (correct >= 4) markDone("c4");
          }}
        />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم الشعر والقافية", "Poetry & Rhyme Learn Cards")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {CARDS.map((card) => {
              const open = openCard === card.id;
              const read = store.cardsRead.includes(card.id);
              const Icon = card.icon;
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenCard(open ? null : card.id);
                    if (!read) update({ cardsRead: [...store.cardsRead, card.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, card.titleAr, card.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأت", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, card.bodyAr, card.bodyEn)}</p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, card.ruleAr, card.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => {
          if (correct > store.quizBest) update({ quizBest: correct });
          if (correct >= 6) markDone("c6");
        }} />
      </div>
    </main>
  );
}
