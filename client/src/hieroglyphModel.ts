// Pure model for the hieroglyphs workshop (ورشة الهيروغليفية).
// (Batch queue #6 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Real Egyptology, kept honest for school students:
//  • The uniliteral signs below are the standard Middle Egyptian
//    one-sound signs with their Gardiner codes (the codes match the
//    Unicode Egyptian Hieroglyphs block names, verified by script).
//  • Vowels were generally not written, so name writing is a sound
//    spelling: Arabic/Latin letters map to the nearest uniliteral.
//    Classical Egyptian had no /l/ — foreign "l" was written with
//    the r sign (later the lion rw), which the model reports.
//  • Determinatives are silent classifying signs placed at the end
//    of a word; the examples here are the textbook ones.

export interface Sign {
  id: string;
  glyph: string;
  /** Egyptological transliteration, e.g. "ꜣ", "ḥ", "š". */
  translit: string;
  /** Gardiner sign-list code, e.g. "G1". */
  gardiner: string;
  pictureAr: string;
  pictureEn: string;
  soundAr: string;
  soundEn: string;
}

export const SIGNS: Sign[] = [
  { id: "alef", glyph: "𓄿", translit: "ꜣ", gardiner: "G1", pictureAr: "نسر مصري (رخمة)", pictureEn: "Egyptian vulture", soundAr: "همزة خفيفة مثل أ في «أنا»", soundEn: "A light glottal sound, like the catch in “uh-oh”" },
  { id: "i", glyph: "𓇋", translit: "i", gardiner: "M17", pictureAr: "ورقة بوص (قصب)", pictureEn: "Reed leaf", soundAr: "ي خفيفة / إ", soundEn: "A light y / i sound" },
  { id: "y", glyph: "𓇌", translit: "y", gardiner: "M17A", pictureAr: "ورقتا بوص", pictureEn: "Two reed leaves", soundAr: "ي في آخر الكلمة", soundEn: "Y, often at the end of a word" },
  { id: "ayin", glyph: "𓂝", translit: "ꜥ", gardiner: "D36", pictureAr: "ساعد (ذراع)", pictureEn: "Forearm", soundAr: "ع مثل «عين»", soundEn: "Ayin, like Arabic ع" },
  { id: "w", glyph: "𓅱", translit: "w", gardiner: "G43", pictureAr: "فرخ سمان", pictureEn: "Quail chick", soundAr: "و", soundEn: "W" },
  { id: "b", glyph: "𓃀", translit: "b", gardiner: "D58", pictureAr: "ساق وقدم", pictureEn: "Leg and foot", soundAr: "ب", soundEn: "B" },
  { id: "p", glyph: "𓊪", translit: "p", gardiner: "Q3", pictureAr: "حصيرة / مقعد صغير", pictureEn: "Stool / reed mat", soundAr: "پ", soundEn: "P" },
  { id: "f", glyph: "𓆑", translit: "f", gardiner: "I9", pictureAr: "أفعى مقرّنة", pictureEn: "Horned viper", soundAr: "ف", soundEn: "F" },
  { id: "m", glyph: "𓅓", translit: "m", gardiner: "G17", pictureAr: "بومة", pictureEn: "Owl", soundAr: "م", soundEn: "M" },
  { id: "n", glyph: "𓈖", translit: "n", gardiner: "N35", pictureAr: "تموّج ماء", pictureEn: "Ripple of water", soundAr: "ن", soundEn: "N" },
  { id: "r", glyph: "𓂋", translit: "r", gardiner: "D21", pictureAr: "فم", pictureEn: "Mouth", soundAr: "ر", soundEn: "R" },
  { id: "h", glyph: "𓉔", translit: "h", gardiner: "O4", pictureAr: "فناء / مأوى من البوص", pictureEn: "Reed shelter", soundAr: "هـ", soundEn: "H" },
  { id: "hh", glyph: "𓎛", translit: "ḥ", gardiner: "V28", pictureAr: "فتيل ملتوي", pictureEn: "Twisted wick", soundAr: "ح مثل «حوت»", soundEn: "Emphatic h, like Arabic ح" },
  { id: "kh", glyph: "𓐍", translit: "ḫ", gardiner: "Aa1", pictureAr: "مشيمة؟ (علامة قديمة)", pictureEn: "Placenta (?)", soundAr: "خ مثل «خروف»", soundEn: "Kh, like Arabic خ" },
  { id: "khe", glyph: "𓄡", translit: "ẖ", gardiner: "F32", pictureAr: "بطن حيوان", pictureEn: "Animal belly", soundAr: "خ أخفّ (بين خ وش)", soundEn: "A softer kh, between kh and sh" },
  { id: "s", glyph: "𓋴", translit: "s", gardiner: "S29", pictureAr: "قطعة قماش مطوية", pictureEn: "Folded cloth", soundAr: "س", soundEn: "S" },
  { id: "sh", glyph: "𓈙", translit: "š", gardiner: "N37", pictureAr: "بركة ماء", pictureEn: "Pool", soundAr: "ش", soundEn: "Sh" },
  { id: "q", glyph: "𓈎", translit: "q", gardiner: "N29", pictureAr: "منحدر تل", pictureEn: "Hill slope", soundAr: "ق", soundEn: "Q (deep k)" },
  { id: "k", glyph: "𓎡", translit: "k", gardiner: "V31", pictureAr: "سلة بيد", pictureEn: "Basket with handle", soundAr: "ك", soundEn: "K" },
  { id: "g", glyph: "𓎼", translit: "g", gardiner: "W11", pictureAr: "قاعدة جرّة", pictureEn: "Jar stand", soundAr: "ج مصرية (گ)", soundEn: "Hard g" },
  { id: "t", glyph: "𓏏", translit: "t", gardiner: "X1", pictureAr: "رغيف خبز", pictureEn: "Bread loaf", soundAr: "ت", soundEn: "T" },
  { id: "tj", glyph: "𓍿", translit: "ṯ", gardiner: "V13", pictureAr: "حبل ربط", pictureEn: "Tethering rope", soundAr: "تش (ت مرققة)", soundEn: "Tj, like ch in “church”" },
  { id: "d", glyph: "𓂧", translit: "d", gardiner: "D46", pictureAr: "يد", pictureEn: "Hand", soundAr: "د", soundEn: "D" },
  { id: "dj", glyph: "𓆓", translit: "ḏ", gardiner: "I10", pictureAr: "كوبرا", pictureEn: "Cobra", soundAr: "ج (د مرققة)", soundEn: "Dj, like j in “jam”" },
];

export const signById = (id: string): Sign =>
  SIGNS.find((s) => s.id === id) ?? (SIGNS[0] as Sign);

// ------------------------------------------------------------------
// Name writing: Arabic or Latin letters → nearest uniliteral signs.
// Vowels: Egyptian writing generally omitted them; for a readable
// school cartouche we keep the long-vowel carriers students expect
// (ا ꜣ, و w, ي i) and drop short Latin vowels only when they would
// double a carrier — simpler and honest: every typed letter maps,
// and the screen explains this is a sound spelling.
// ------------------------------------------------------------------
const ARABIC_MAP: Record<string, string> = {
  "ا": "alef", "أ": "alef", "إ": "i", "آ": "alef", "ى": "i", "ة": "t",
  "ب": "b", "پ": "p", "ت": "t", "ث": "s", "ج": "dj", "چ": "tj",
  "ح": "hh", "خ": "kh", "د": "d", "ذ": "dj", "ر": "r", "ز": "s",
  "س": "s", "ش": "sh", "ص": "s", "ض": "d", "ط": "t", "ظ": "dj",
  "ع": "ayin", "غ": "g", "ف": "f", "ڤ": "f", "ق": "q", "ك": "k",
  "ل": "r", "م": "m", "ن": "n", "ه": "h", "و": "w", "ؤ": "w",
  "ي": "i", "ئ": "i", "ء": "alef",
};

const LATIN_MAP: Record<string, string> = {
  a: "alef", b: "b", c: "k", d: "d", e: "i", f: "f", g: "g",
  h: "h", i: "i", j: "dj", k: "k", l: "r", m: "m", n: "n",
  o: "w", p: "p", q: "q", r: "r", s: "s", t: "t", u: "w",
  v: "f", w: "w", x: "k", y: "y", z: "s",
};

export interface NameResult {
  signs: Sign[];
  /** True when the name contained ل / l, written with the r sign. */
  usedLAsR: boolean;
  /** Letters that had no sign and were skipped. */
  skipped: string[];
}

export function nameToSigns(name: string): NameResult {
  const signs: Sign[] = [];
  const skipped: string[] = [];
  let usedLAsR = false;
  for (const raw of name.trim()) {
    if (raw === " " || raw === "-" || raw === "ـ") continue;
    if (raw === "ل" || raw.toLowerCase() === "l") usedLAsR = true;
    const id = ARABIC_MAP[raw] ?? LATIN_MAP[raw.toLowerCase()];
    if (id) signs.push(signById(id));
    else if (/[\p{L}]/u.test(raw)) skipped.push(raw);
  }
  return { signs, usedLAsR, skipped };
}

// ------------------------------------------------------------------
// Decode-the-word bank: real Middle Egyptian words spelled with the
// uniliterals above (plus a silent determinative where noted).
// ------------------------------------------------------------------
export interface WordDef {
  id: string;
  /** Sign ids in reading order; a trailing "det:…" entry is silent. */
  parts: string[];
  translit: string;
  meaningAr: string;
  meaningEn: string;
  noteAr: string;
  noteEn: string;
}

export const DETERMINATIVES: Record<
  string,
  { glyph: string; gardiner: string; classAr: string; classEn: string }
> = {
  man: { glyph: "𓀀", gardiner: "A1", classAr: "الناس والرجال", classEn: "People and men" },
  woman: { glyph: "𓁐", gardiner: "B1", classAr: "النساء", classEn: "Women" },
  legs: { glyph: "𓂻", gardiner: "D54", classAr: "الحركة والمشي", classEn: "Motion and walking" },
  scroll: { glyph: "𓏛", gardiner: "Y1", classAr: "الأفكار المجردة والكتابة", classEn: "Abstract ideas and writing" },
  water: { glyph: "𓈗", gardiner: "N35A", classAr: "الماء والسوائل", classEn: "Water and liquids" },
  house: { glyph: "𓉐", gardiner: "O1", classAr: "المباني والأماكن", classEn: "Buildings and places" },
  sun: { glyph: "𓇳", gardiner: "N5", classAr: "الشمس والوقت", classEn: "Sun and time" },
  god: { glyph: "𓊹", gardiner: "R8", classAr: "الآلهة والمقدسات", classEn: "Gods and sacred things" },
  sky: { glyph: "𓇯", gardiner: "N1", classAr: "السماء", classEn: "The sky" },
};

export const WORDS: WordDef[] = [
  {
    id: "rn", parts: ["r", "n"], translit: "rn",
    meaningAr: "اسم", meaningEn: "Name",
    noteAr: "فم + ماء = ر + ن. المصريون آمنوا أن الاسم جزء من روح الإنسان.",
    noteEn: "Mouth + water = r + n. Egyptians believed the name was part of a person's soul.",
  },
  {
    id: "sn", parts: ["s", "n"], translit: "sn",
    meaningAr: "أخ", meaningEn: "Brother",
    noteAr: "قماش مطوي + ماء = س + ن.",
    noteEn: "Folded cloth + water = s + n.",
  },
  {
    id: "pr", parts: ["p", "r", "det:house"], translit: "pr",
    meaningAr: "بيت", meaningEn: "House",
    noteAr: "پ + ر، وفي الآخر مخطط بيت صامت يوضح أن الكلمة عن مبنى — هذا هو المخصِّص.",
    noteEn: "P + r, ending with a silent house-plan determinative that says “this word is about a building”.",
  },
  {
    id: "ra", parts: ["r", "alef", "det:sun"], translit: "rꜥ",
    meaningAr: "الشمس / الإله رع", meaningEn: "The sun / the god Ra",
    noteAr: "ر + همزة، وقرص الشمس في الآخر مخصِّص صامت — وبه عرف شامبليون صوت «رع» في اسم رمسيس.",
    noteEn: "R + alef with a silent sun-disc determinative — this is how Champollion recognised “Ra” in the name Ramesses.",
  },
  {
    id: "mwt", parts: ["m", "w", "t"], translit: "mwt",
    meaningAr: "أم", meaningEn: "Mother",
    noteAr: "بومة + فرخ سمان + رغيف = م + و + ت. الكلمة عادة تُكتب بصورة النسر، وهذه كتابتها بالأصوات.",
    noteEn: "Owl + quail chick + bread = m + w + t. Usually written with the vulture picture; this is its sound spelling.",
  },
  {
    id: "it", parts: ["i", "t"], translit: "it",
    meaningAr: "أب", meaningEn: "Father",
    noteAr: "ورقة بوص + رغيف = إ + ت.",
    noteEn: "Reed leaf + bread = i + t.",
  },
  {
    id: "htp", parts: ["hh", "t", "p"], translit: "ḥtp",
    meaningAr: "سلام / قربان", meaningEn: "Peace / offering",
    noteAr: "فتيل + رغيف + مقعد = ح + ت + پ، ومنها اسم الملكة حتشبسوت «حاتشبسوت».",
    noteEn: "Wick + bread + stool = ḥ + t + p — the same sounds that begin Hatshepsut's name.",
  },
  {
    id: "pt", parts: ["p", "t", "det:sky"], translit: "pt",
    meaningAr: "سماء", meaningEn: "Sky",
    noteAr: "پ + ت ومخصِّص السماء الصامت في الآخر.",
    noteEn: "P + t with the silent sky determinative at the end.",
  },
  {
    id: "ib", parts: ["i", "b"], translit: "ib",
    meaningAr: "قلب", meaningEn: "Heart",
    noteAr: "ورقة بوص + ساق = إ + ب. المصريون ظنوا أن القلب مركز التفكير والمشاعر.",
    noteEn: "Reed leaf + leg = i + b. Egyptians thought the heart was the seat of thought and feeling.",
  },
  {
    id: "ankh", parts: ["ayin", "n", "kh"], translit: "ꜥnḫ",
    meaningAr: "حياة", meaningEn: "Life",
    noteAr: "ساعد + ماء + خ = ع + ن + خ، وتُختصر غالبًا بعلامة العنخ الشهيرة 𓋹.",
    noteEn: "Forearm + water + kh = ꜥ + n + ḫ, usually shortened to the famous ankh sign 𓋹.",
  },
];

// ------------------------------------------------------------------
// Determinative game rounds: pick the silent classifier for a word.
// ------------------------------------------------------------------
export interface DetRound {
  wordAr: string;
  wordEn: string;
  answer: string; // key into DETERMINATIVES
  whyAr: string;
  whyEn: string;
}

export const DET_ROUNDS: DetRound[] = [
  { wordAr: "كلمة عن «المشي والجري»", wordEn: "A word about walking and running", answer: "legs", whyAr: "ساقان تمشيان = مخصِّص الحركة.", whyEn: "Two walking legs = the motion determinative." },
  { wordAr: "كلمة عن «النيل والشرب»", wordEn: "A word about the Nile and drinking", answer: "water", whyAr: "تموّجات الماء = مخصِّص السوائل.", whyEn: "Water ripples = the liquid determinative." },
  { wordAr: "كلمة عن «معبد أو قصر»", wordEn: "A word about a temple or palace", answer: "house", whyAr: "مخطط البيت = مخصِّص المباني.", whyEn: "The house plan = the building determinative." },
  { wordAr: "كلمة عن «الحكمة والعدل» (فكرة مجردة)", wordEn: "A word about wisdom and justice (an abstract idea)", answer: "scroll", whyAr: "لفافة البردي = مخصِّص الأفكار المجردة والكتابة.", whyEn: "The papyrus scroll = the abstract-ideas determinative." },
  { wordAr: "اسم «إله أو معبود»", wordEn: "The name of a god", answer: "god", whyAr: "راية الإله = مخصِّص الآلهة والمقدسات.", whyEn: "The god's flag-pole = the divine determinative." },
  { wordAr: "كلمة عن «رجل أو ابن»", wordEn: "A word about a man or a son", answer: "man", whyAr: "رجل جالس = مخصِّص الناس والرجال.", whyEn: "The seated man = the people determinative." },
  { wordAr: "كلمة عن «امرأة أو أم»", wordEn: "A word about a woman or mother", answer: "woman", whyAr: "امرأة جالسة = مخصِّص النساء.", whyEn: "The seated woman = the women determinative." },
  { wordAr: "كلمة عن «اليوم والساعة»", wordEn: "A word about the day and the hour", answer: "sun", whyAr: "قرص الشمس = مخصِّص الشمس والوقت.", whyEn: "The sun disc = the sun-and-time determinative." },
];

// Famous whole-word signs for the gallery strip.
export const FAMOUS: Array<{
  glyph: string;
  translit: string;
  ar: string;
  en: string;
  bodyAr: string;
  bodyEn: string;
}> = [
  { glyph: "𓋹", translit: "ꜥnḫ", ar: "العنخ — الحياة", en: "Ankh — life", bodyAr: "مفتاح الحياة الذي يحمله الآلهة والملوك في الرسوم.", bodyEn: "The key of life held by gods and kings in the paintings." },
  { glyph: "𓂀", translit: "wḏꜣt", ar: "عين حورس — الحماية", en: "Eye of Horus — protection", bodyAr: "عين الصقر حورس، رمز الحماية والشفاء، وكانت تُرسم على التوابيت والتمائم.", bodyEn: "The falcon Horus's eye, symbol of protection and healing, painted on coffins and amulets." },
  { glyph: "𓆣", translit: "ḫpr", ar: "الجعران — الوجود والبعث", en: "Scarab — becoming", bodyAr: "الخنفساء التي تدفع كرة الشمس في السماء كما ظن المصريون، رمز البعث والتجدد.", bodyEn: "The beetle Egyptians imagined pushing the sun across the sky — rebirth and renewal." },
  { glyph: "𓊽", translit: "ḏd", ar: "عمود الجد — الاستقرار", en: "Djed pillar — stability", bodyAr: "عمود يرمز لعمود أوزيريس الفقري والثبات والدوام.", bodyEn: "A pillar linked to Osiris's backbone: stability and endurance." },
  { glyph: "𓌀", translit: "wꜣs", ar: "صولجان الواس — القوة", en: "Was sceptre — power", bodyAr: "صولجان برأس حيوان يحمله الآلهة، رمز القوة والسيطرة.", bodyEn: "An animal-headed sceptre carried by gods: power and dominion." },
  { glyph: "𓆄", translit: "mꜢꜥt", ar: "ريشة ماعت — العدل والحق", en: "Feather of Maat — truth", bodyAr: "ريشة العدالة التي يُوزن قلب الميت ضدها في محاكمة العالم الآخر.", bodyEn: "The feather of justice against which the dead person's heart was weighed." },
];
