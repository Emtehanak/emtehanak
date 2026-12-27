// Complete numbers for the 11 languages (2026-12-27, owner's report:
// the numbers tab showed only 0-12, 20, 30, 100, 1000 — "فين الأرقام
// اللي في النص؟"). This module generates EVERY number 0-999,999 in
// each language with correct number-word grammar, plus an Arabic
// pronunciation built from the same parts, so the tab can show
// 0-100 individually, the hundreds/thousands/millions pattern, an
// explorer for any typed number, ordinals 1-10 and a numbers quiz.
//
// The old 17-row #numbers dictionary block stays in the data files
// (it feeds dictionary counts); this generator is the teaching
// source and also fixes three corrupted rows in that block
// (ko 이빨/위팔/직물, ru «в одиночестве», tr surat) at display time.

export interface NumberWord {
  value: number;
  word: string;
  arPron: string;
  /** Pinyin / romanisation where compositional (zh, ko, hi). */
  translit?: string;
  /** Korean native-Korean form (1-99) alongside the Sino form. */
  native?: { word: string; arPron: string; translit: string };
}

type P = readonly [word: string, ar: string];
const p = (word: string, ar: string): P => [word, ar] as const;
const joinP = (parts: P[], wordSep = " ", arSep = " "): P =>
  p(parts.map((x) => x[0]).join(wordSep), parts.map((x) => x[1]).join(arSep));

// ------------------------------------------------------------------
// English
// ------------------------------------------------------------------
const EN_ONES: P[] = [
  p("zero", "زيرو"), p("one", "وان"), p("two", "تو"), p("three", "ثري"),
  p("four", "فور"), p("five", "فايف"), p("six", "سيكس"), p("seven", "سيفن"),
  p("eight", "إيت"), p("nine", "ناين"), p("ten", "تن"), p("eleven", "إليفن"),
  p("twelve", "تويلف"), p("thirteen", "ثيرتين"), p("fourteen", "فورتين"),
  p("fifteen", "فيفتين"), p("sixteen", "سيكستين"), p("seventeen", "سيفنتين"),
  p("eighteen", "إيتين"), p("nineteen", "ناينتين"),
];
const EN_TENS: P[] = [
  p("", ""), p("", ""), p("twenty", "توينتي"), p("thirty", "ثيرتي"),
  p("forty", "فورتي"), p("fifty", "فيفتي"), p("sixty", "سيكستي"),
  p("seventy", "سيفنتي"), p("eighty", "إيتي"), p("ninety", "ناينتي"),
];
function enUnder100(n: number): P {
  if (n < 20) return EN_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  return u === 0 ? EN_TENS[t]! : joinP([EN_TENS[t]!, EN_ONES[u]!], "-", " ");
}
function enUnder1000(n: number): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return enUnder100(n);
  const head = joinP([EN_ONES[h]!, p("hundred", "هاندرد")]);
  return r === 0 ? head : joinP([head, p("and", "أند"), enUnder100(r)]);
}
function enNumber(n: number): P {
  if (n < 1000) return enUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = joinP([enUnder1000(th), p("thousand", "ثاوزند")]);
  if (r === 0) return head;
  return r < 100
    ? joinP([head, p("and", "أند"), enUnder100(r)])
    : joinP([head, enUnder1000(r)]);
}

// ------------------------------------------------------------------
// French — 70 = soixante-dix, 80 = quatre-vingts, 90 = quatre-vingt-dix
// ------------------------------------------------------------------
const FR_ONES: P[] = [
  p("zéro", "زيرو"), p("un", "أن"), p("deux", "دو"), p("trois", "تروا"),
  p("quatre", "كاتر"), p("cinq", "سانك"), p("six", "سيس"), p("sept", "سيت"),
  p("huit", "ويت"), p("neuf", "نوف"), p("dix", "ديس"), p("onze", "أونز"),
  p("douze", "دوز"), p("treize", "تريز"), p("quatorze", "كاتورز"),
  p("quinze", "كانز"), p("seize", "سيز"), p("dix-sept", "ديس سيت"),
  p("dix-huit", "ديس ويت"), p("dix-neuf", "ديس نوف"),
];
const FR_TENS: Record<number, P> = {
  20: p("vingt", "فان"), 30: p("trente", "ترانت"), 40: p("quarante", "كارانت"),
  50: p("cinquante", "سانكانت"), 60: p("soixante", "سواسانت"),
};
function frUnder100(n: number): P {
  if (n < 20) return FR_ONES[n]!;
  if (n < 70) {
    const t = Math.floor(n / 10) * 10, u = n % 10;
    if (u === 0) return FR_TENS[t]!;
    if (u === 1) return joinP([FR_TENS[t]!, p("et", "إيه"), FR_ONES[1]!], " ", " ");
    return joinP([FR_TENS[t]!, FR_ONES[u]!], "-", " ");
  }
  if (n < 80) { // soixante-dix … soixante-dix-neuf (71 = soixante et onze)
    const r = n - 60;
    if (r === 11) return p("soixante et onze", "سواسانت إيه أونز");
    return joinP([FR_TENS[60]!, FR_ONES[r]!], "-", " ");
  }
  if (n === 80) return p("quatre-vingts", "كاتر فان");
  if (n < 100) { // quatre-vingt-un … quatre-vingt-dix-neuf (no "et", no s)
    return joinP([p("quatre-vingt", "كاتر فان"), FR_ONES[n - 80]!], "-", " ");
  }
  return FR_ONES[0]!;
}
function frUnder1000(n: number, followed = false): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) {
    // quatre-vingts loses its s before another number: quatre-vingt mille
    if (followed && n === 80) return p("quatre-vingt", "كاتر فان");
    return frUnder100(n);
  }
  const head = h === 1
    ? p("cent", "سان")
    : r === 0 && !followed
      ? joinP([FR_ONES[h]!, p("cents", "سان")], " ", " ")
      : joinP([FR_ONES[h]!, p("cent", "سان")], " ", " ");
  if (r === 0) return head;
  const rest = followed && r === 80 ? p("quatre-vingt", "كاتر فان") : frUnder100(r);
  return joinP([head, rest]);
}
function frNumber(n: number): P {
  if (n < 1000) return frUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = th === 1
    ? p("mille", "ميل")
    : joinP([frUnder1000(th, true), p("mille", "ميل")]);
  return r === 0 ? head : joinP([head, frUnder1000(r)]);
}

// ------------------------------------------------------------------
// German — units before tens: 21 = einundzwanzig (one-and-twenty)
// ------------------------------------------------------------------
const DE_ONES: P[] = [
  p("null", "نول"), p("eins", "آينس"), p("zwei", "تسفاي"), p("drei", "دراي"),
  p("vier", "فير"), p("fünf", "فونف"), p("sechs", "زيكس"), p("sieben", "زيبن"),
  p("acht", "آخت"), p("neun", "نوين"), p("zehn", "تسين"), p("elf", "إلف"),
  p("zwölf", "تسفولف"), p("dreizehn", "درايتسين"), p("vierzehn", "فيرتسين"),
  p("fünfzehn", "فونفتسين"), p("sechzehn", "زيشتسين"), p("siebzehn", "زيبتسين"),
  p("achtzehn", "آختسين"), p("neunzehn", "نوينتسين"),
];
const DE_TENS: P[] = [
  p("", ""), p("", ""), p("zwanzig", "تسفانتسيش"), p("dreißig", "درايسيش"),
  p("vierzig", "فيرتسيش"), p("fünfzig", "فونفتسيش"), p("sechzig", "زيشتسيش"),
  p("siebzig", "زيبتسيش"), p("achtzig", "آختسيش"), p("neunzig", "نوينتسيش"),
];
const deUnit = (u: number): P => (u === 1 ? p("ein", "آين") : DE_ONES[u]!);
function deUnder100(n: number): P {
  if (n < 20) return DE_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  if (u === 0) return DE_TENS[t]!;
  const a = deUnit(u);
  return p(`${a[0]}und${DE_TENS[t]![0]}`, `${a[1]} أوند ${DE_TENS[t]![1]}`);
}
function deUnder1000(n: number): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return deUnder100(n);
  const a = deUnit(h);
  const head = p(`${a[0]}hundert`, `${a[1]} هوندرت`);
  if (r === 0) return head;
  const rest = deUnder100(r);
  return p(`${head[0]}${rest[0]}`, `${head[1]} ${rest[1]}`);
}
function deNumber(n: number): P {
  if (n < 1000) return deUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const a = deUnder1000(th);
  const head = p(`${a[0]}tausend`, `${a[1]} تاوزنت`);
  if (r === 0) return head;
  const rest = deUnder1000(r);
  return p(`${head[0]}${rest[0]}`, `${head[1]} ${rest[1]}`);
}

// ------------------------------------------------------------------
// Spanish — dieciséis, veintiuno; y only from 31; cien/ciento
// ------------------------------------------------------------------
const ES_ONES: P[] = [
  p("cero", "ثيرو"), p("uno", "أونو"), p("dos", "دوس"), p("tres", "تريس"),
  p("cuatro", "كواترو"), p("cinco", "ثينكو"), p("seis", "سيس"),
  p("siete", "سييتيه"), p("ocho", "أوتشو"), p("nueve", "نويبيه"),
  p("diez", "دييث"), p("once", "أونثيه"), p("doce", "دوسيه"),
  p("trece", "تريثيه"), p("catorce", "كاتورثيه"), p("quince", "كينثيه"),
  p("dieciséis", "دييثيسيس"), p("diecisiete", "دييثيسييتيه"),
  p("dieciocho", "دييثيأوتشو"), p("diecinueve", "دييثينويبيه"),
  p("veinte", "بينتيه"), p("veintiuno", "بينتيأونو"), p("veintidós", "بينتيدوس"),
  p("veintitrés", "بينتيتريس"), p("veinticuatro", "بينتيكواترو"),
  p("veinticinco", "بينتيثينكو"), p("veintiséis", "بينتيسيس"),
  p("veintisiete", "بينتيسييتيه"), p("veintiocho", "بينتيأوتشو"),
  p("veintinueve", "بينتينويبيه"),
];
const ES_TENS: P[] = [
  p("", ""), p("", ""), p("", ""), p("treinta", "ترينتا"),
  p("cuarenta", "كوارينتا"), p("cincuenta", "ثينكوينتا"),
  p("sesenta", "سيسينتا"), p("setenta", "سيتينتا"),
  p("ochenta", "أوتشينتا"), p("noventa", "نوبينتا"),
];
const ES_HUNDREDS: P[] = [
  p("", ""), p("ciento", "ثيينتو"), p("doscientos", "دوسثيينتوس"),
  p("trescientos", "تريسثيينتوس"), p("cuatrocientos", "كواتروثيينتوس"),
  p("quinientos", "كينييينتوس"), p("seiscientos", "سيسثيينتوس"),
  p("setecientos", "سيتيثيينتوس"), p("ochocientos", "أوتشوثيينتوس"),
  p("novecientos", "نوبيثيينتوس"),
];
function esUnder100(n: number): P {
  if (n < 30) return ES_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  return u === 0 ? ES_TENS[t]! : joinP([ES_TENS[t]!, p("y", "إي"), ES_ONES[u]!]);
}
function esUnder1000(n: number): P {
  if (n === 100) return p("cien", "ثيين");
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return esUnder100(n);
  return r === 0 ? ES_HUNDREDS[h]! : joinP([ES_HUNDREDS[h]!, esUnder100(r)]);
}
function esNumber(n: number): P {
  if (n < 1000) return esUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = th === 1 ? p("mil", "ميل") : joinP([esUnder1000(th), p("mil", "ميل")]);
  return r === 0 ? head : joinP([head, esUnder1000(r)]);
}

// ------------------------------------------------------------------
// Italian — ventuno/ventotto (vowel drop), mille → mila
// ------------------------------------------------------------------
const IT_ONES: P[] = [
  p("zero", "دزيرو"), p("uno", "أونو"), p("due", "دويه"), p("tre", "تريه"),
  p("quattro", "كواترو"), p("cinque", "تشينكويه"), p("sei", "سيي"),
  p("sette", "سيتيه"), p("otto", "أوتو"), p("nove", "نوفيه"),
  p("dieci", "دييتشي"), p("undici", "أونديتشي"), p("dodici", "دوديتشي"),
  p("tredici", "تريديتشي"), p("quattordici", "كواتورديتشي"),
  p("quindici", "كوينديتشي"), p("sedici", "سيديتشي"),
  p("diciassette", "ديتشاسيتيه"), p("diciotto", "ديتشوتو"),
  p("diciannove", "ديتشانوفيه"),
];
const IT_TENS: P[] = [
  p("", ""), p("", ""), p("venti", "فينتي"), p("trenta", "ترينتا"),
  p("quaranta", "كوارانتا"), p("cinquanta", "تشينكوانتا"),
  p("sessanta", "سيسانتا"), p("settanta", "سيتانتا"),
  p("ottanta", "أوتانتا"), p("novanta", "نوفانتا"),
];
function itUnder100(n: number): P {
  if (n < 20) return IT_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  if (u === 0) return IT_TENS[t]!;
  const tens = IT_TENS[t]!;
  // venti+uno → ventuno, venti+otto → ventotto (drop the final vowel)
  const base = u === 1 || u === 8 ? tens[0].slice(0, -1) : tens[0];
  return p(`${base}${IT_ONES[u]![0]}`, `${tens[1]} ${IT_ONES[u]![1]}`);
}
function itUnder1000(n: number): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return itUnder100(n);
  const head = h === 1
    ? p("cento", "تشينتو")
    : p(`${IT_ONES[h]![0]}cento`, `${IT_ONES[h]![1]} تشينتو`);
  if (r === 0) return head;
  const rest = itUnder100(r);
  // cento+otto → centotto, cento+ottanta → centottanta
  const base = rest[0].startsWith("o") ? head[0].slice(0, -1) : head[0];
  return p(`${base}${rest[0]}`, `${head[1]} ${rest[1]}`);
}
function itNumber(n: number): P {
  if (n < 1000) return itUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = th === 1
    ? p("mille", "ميليه")
    : p(`${itUnder1000(th)[0]}mila`, `${itUnder1000(th)[1]} ميلا`);
  if (r === 0) return head;
  const rest = itUnder1000(r);
  return p(`${head[0]}${rest[0]}`, `${head[1]} ${rest[1]}`);
}

// ------------------------------------------------------------------
// Portuguese (Brazilian forms, matching the dictionary's voice)
// ------------------------------------------------------------------
const PT_ONES: P[] = [
  p("zero", "زيرو"), p("um", "أون"), p("dois", "دويس"), p("três", "تريس"),
  p("quatro", "كواترو"), p("cinco", "سينكو"), p("seis", "سيس"),
  p("sete", "سيتشي"), p("oito", "أويتو"), p("nove", "نوفي"),
  p("dez", "ديس"), p("onze", "أونزي"), p("doze", "دوزي"), p("treze", "تريزي"),
  p("quatorze", "كاتورزي"), p("quinze", "كينزي"), p("dezesseis", "ديزيسيس"),
  p("dezessete", "ديزيسيتشي"), p("dezoito", "ديزويتو"), p("dezenove", "ديزينوفي"),
];
const PT_TENS: P[] = [
  p("", ""), p("", ""), p("vinte", "فينتشي"), p("trinta", "ترينتا"),
  p("quarenta", "كوارينتا"), p("cinquenta", "سينكوينتا"),
  p("sessenta", "سيسينتا"), p("setenta", "سيتينتا"),
  p("oitenta", "أويتينتا"), p("noventa", "نوفينتا"),
];
const PT_HUNDREDS: P[] = [
  p("", ""), p("cento", "سينتو"), p("duzentos", "دوزينتوس"),
  p("trezentos", "تريزينتوس"), p("quatrocentos", "كواتروسينتوس"),
  p("quinhentos", "كينييينتوس"), p("seiscentos", "سيسينتوس"),
  p("setecentos", "سيتيسينتوس"), p("oitocentos", "أويتوسينتوس"),
  p("novecentos", "نوفيسينتوس"),
];
function ptUnder100(n: number): P {
  if (n < 20) return PT_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  return u === 0 ? PT_TENS[t]! : joinP([PT_TENS[t]!, p("e", "إي"), PT_ONES[u]!]);
}
function ptUnder1000(n: number): P {
  if (n === 100) return p("cem", "سين");
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return ptUnder100(n);
  return r === 0
    ? PT_HUNDREDS[h]!
    : joinP([PT_HUNDREDS[h]!, p("e", "إي"), ptUnder100(r)]);
}
function ptNumber(n: number): P {
  if (n < 1000) return ptUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = th === 1 ? p("mil", "ميل") : joinP([ptUnder1000(th), p("mil", "ميل")]);
  if (r === 0) return head;
  // mil e cem / mil e um, but mil duzentos (e before <100 or round hundred)
  return r < 100 || r % 100 === 0
    ? joinP([head, p("e", "إي"), ptUnder1000(r)])
    : joinP([head, ptUnder1000(r)]);
}

// ------------------------------------------------------------------
// Russian — gender: один/одна, два/две; тысяча declines
// ------------------------------------------------------------------
const RU_ONES: P[] = [
  p("ноль", "نول"), p("один", "أدين"), p("два", "دفا"), p("три", "تري"),
  p("четыре", "تشيتيري"), p("пять", "بيات"), p("шесть", "شيست"),
  p("семь", "سيم"), p("восемь", "فوسيم"), p("девять", "ديفيت"),
  p("десять", "ديسيت"), p("одиннадцать", "أديناتسات"),
  p("двенадцать", "دفيناتسات"), p("тринадцать", "تريناتسات"),
  p("четырнадцать", "تشيتيرناتسات"), p("пятнадцать", "بياتناتسات"),
  p("шестнадцать", "شيستناتسات"), p("семнадцать", "سيمناتسات"),
  p("восемнадцать", "فوسيمناتسات"), p("девятнадцать", "ديفياتناتسات"),
];
const RU_TENS: P[] = [
  p("", ""), p("", ""), p("двадцать", "دفاتسات"), p("тридцать", "تريتسات"),
  p("сорок", "سوروك"), p("пятьдесят", "بياتديسيات"),
  p("шестьдесят", "شيستديسيات"), p("семьдесят", "سيمديسيات"),
  p("восемьдесят", "فوسيمديسيات"), p("девяносто", "ديفيانوستا"),
];
const RU_HUNDREDS: P[] = [
  p("", ""), p("сто", "ستو"), p("двести", "دفيستي"), p("триста", "تريستا"),
  p("четыреста", "تشيتيريستا"), p("пятьсот", "بياتسوت"),
  p("шестьсот", "شيستسوت"), p("семьсот", "سيمسوت"),
  p("восемьсот", "فوسيمسوت"), p("девятьсот", "ديفياتسوت"),
];
function ruUnder100(n: number, feminine = false): P {
  if (n < 20) {
    if (feminine && n === 1) return p("одна", "أدنا");
    if (feminine && n === 2) return p("две", "دفيه");
    return RU_ONES[n]!;
  }
  const t = Math.floor(n / 10), u = n % 10;
  return u === 0 ? RU_TENS[t]! : joinP([RU_TENS[t]!, ruUnder100(u, feminine)]);
}
function ruUnder1000(n: number, feminine = false): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return ruUnder100(n, feminine);
  return r === 0 ? RU_HUNDREDS[h]! : joinP([RU_HUNDREDS[h]!, ruUnder100(r, feminine)]);
}
function ruNumber(n: number): P {
  if (n < 1000) return ruUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const lastTwo = th % 100, last = th % 10;
  const form = last === 1 && lastTwo !== 11
    ? p("тысяча", "تيسيتشا")
    : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)
      ? p("тысячи", "تيسيتشي")
      : p("тысяч", "تيسيتش");
  const head = joinP([ruUnder1000(th, true), form]);
  return r === 0 ? head : joinP([head, ruUnder1000(r)]);
}

// ------------------------------------------------------------------
// Turkish — yüz/bin without bir: 100 = yüz, 1000 = bin
// ------------------------------------------------------------------
const TR_ONES: P[] = [
  p("sıfır", "سيفير"), p("bir", "بير"), p("iki", "إيكي"), p("üç", "أوتش"),
  p("dört", "دورت"), p("beş", "بيش"), p("altı", "آلتي"), p("yedi", "ييدي"),
  p("sekiz", "سيكيز"), p("dokuz", "دوكوز"),
];
const TR_TENS: P[] = [
  p("", ""), p("on", "أون"), p("yirmi", "ييرمي"), p("otuz", "أوتوز"),
  p("kırk", "كيرك"), p("elli", "إيلي"), p("altmış", "آلتميش"),
  p("yetmiş", "ييتميش"), p("seksen", "سيكسان"), p("doksan", "دوكسان"),
];
function trUnder100(n: number): P {
  if (n < 10) return TR_ONES[n]!;
  const t = Math.floor(n / 10), u = n % 10;
  return u === 0 ? TR_TENS[t]! : joinP([TR_TENS[t]!, TR_ONES[u]!]);
}
function trUnder1000(n: number): P {
  const h = Math.floor(n / 100), r = n % 100;
  if (h === 0) return trUnder100(n);
  const head = h === 1 ? p("yüz", "يوز") : joinP([TR_ONES[h]!, p("yüz", "يوز")]);
  return r === 0 ? head : joinP([head, trUnder100(r)]);
}
function trNumber(n: number): P {
  if (n < 1000) return trUnder1000(n);
  const th = Math.floor(n / 1000), r = n % 1000;
  const head = th === 1 ? p("bin", "بين") : joinP([trUnder1000(th), p("bin", "بين")]);
  return r === 0 ? head : joinP([head, trUnder1000(r)]);
}

// ------------------------------------------------------------------
// Chinese — 十/百/千/万 with 零 for skipped places; 两 before 百/千/万
// ------------------------------------------------------------------
const ZH_DIGITS: { ch: string; py: string; ar: string }[] = [
  { ch: "零", py: "líng", ar: "لينغ" }, { ch: "一", py: "yī", ar: "يي" },
  { ch: "二", py: "èr", ar: "أر" }, { ch: "三", py: "sān", ar: "سان" },
  { ch: "四", py: "sì", ar: "سو" }, { ch: "五", py: "wǔ", ar: "وو" },
  { ch: "六", py: "liù", ar: "ليو" }, { ch: "七", py: "qī", ar: "تشي" },
  { ch: "八", py: "bā", ar: "با" }, { ch: "九", py: "jiǔ", ar: "جيو" },
];
const ZH_UNITS = [
  { ch: "", py: "", ar: "" }, { ch: "十", py: "shí", ar: "شو" },
  { ch: "百", py: "bǎi", ar: "باي" }, { ch: "千", py: "qiān", ar: "تشيين" },
];
interface ZhPart { ch: string; py: string; ar: string }
const zhJoin = (parts: ZhPart[]): ZhPart => ({
  ch: parts.map((x) => x.ch).join(""),
  py: parts.map((x) => x.py).filter(Boolean).join(" "),
  ar: parts.map((x) => x.ar).filter(Boolean).join(" "),
});
/** One 4-digit section (1-9999). `leading` = it starts the whole
 *  number, so 一十 at its head is just 十 (十, 十万, 十一万). */
function zhSection(n: number, leading: boolean): ZhPart {
  const parts: ZhPart[] = [];
  let zeroPending = false;
  for (let pos = 3; pos >= 0; pos--) {
    const d = Math.floor(n / 10 ** pos) % 10;
    if (d === 0) {
      if (parts.length > 0 && n % 10 ** pos !== 0) zeroPending = true;
      continue;
    }
    if (zeroPending) {
      parts.push(ZH_DIGITS[0]!);
      zeroPending = false;
    }
    const omitOne = d === 1 && pos === 1 && parts.length === 0 && leading;
    if (!omitOne) {
      // 两百/两千 (not 二百) in everyday speech; 二十/十二 keep 二.
      parts.push(d === 2 && pos >= 2
        ? { ch: "两", py: "liǎng", ar: "ليانغ" }
        : ZH_DIGITS[d]!);
    }
    if (pos > 0) parts.push(ZH_UNITS[pos]!);
  }
  return zhJoin(parts);
}
function zhNumber(n: number): ZhPart {
  if (n === 0) return ZH_DIGITS[0]!;
  const wan = Math.floor(n / 10000), rest = n % 10000;
  if (wan === 0) return zhSection(n, true);
  const head = zhJoin([zhSection(wan, true), { ch: "万", py: "wàn", ar: "وان" }]);
  if (rest === 0) return head;
  const tail = zhSection(rest, false);
  // 一万零一 / 一万零一百: a skipped 千 place takes 零.
  return rest < 1000 ? zhJoin([head, ZH_DIGITS[0]!, tail]) : zhJoin([head, tail]);
}

// ------------------------------------------------------------------
// Korean — Sino-Korean (일 이 삼… 십 백 천 만) for counting/large
// numbers, native Korean (하나 둘 셋… 열 스물) up to 99 for things.
// ------------------------------------------------------------------
const KO_SINO: { ch: string; rom: string; ar: string }[] = [
  { ch: "영", rom: "yeong", ar: "يونغ" }, { ch: "일", rom: "il", ar: "إيل" },
  { ch: "이", rom: "i", ar: "إي" }, { ch: "삼", rom: "sam", ar: "سام" },
  { ch: "사", rom: "sa", ar: "سا" }, { ch: "오", rom: "o", ar: "أو" },
  { ch: "육", rom: "yuk", ar: "يوك" }, { ch: "칠", rom: "chil", ar: "تشيل" },
  { ch: "팔", rom: "pal", ar: "بال" }, { ch: "구", rom: "gu", ar: "جو" },
];
const KO_UNITS = [
  { ch: "", rom: "", ar: "" }, { ch: "십", rom: "sip", ar: "شيب" },
  { ch: "백", rom: "baek", ar: "بيك" }, { ch: "천", rom: "cheon", ar: "تشون" },
];
function koSection(n: number): ZhPart {
  const parts: ZhPart[] = [];
  for (let pos = 3; pos >= 0; pos--) {
    const d = Math.floor(n / 10 ** pos) % 10;
    if (d === 0) continue;
    if (!(d === 1 && pos > 0)) {
      const s = KO_SINO[d]!;
      parts.push({ ch: s.ch, py: s.rom, ar: s.ar });
    }
    if (pos > 0) {
      const u = KO_UNITS[pos]!;
      parts.push({ ch: u.ch, py: u.rom, ar: u.ar });
    }
  }
  return {
    ch: parts.map((x) => x.ch).join(""),
    py: parts.map((x) => x.py).join(""),
    ar: parts.map((x) => x.ar).join(" "),
  };
}
function koNumber(n: number): ZhPart {
  if (n === 0) { const z = KO_SINO[0]!; return { ch: z.ch, py: z.rom, ar: z.ar }; }
  const man = Math.floor(n / 10000), rest = n % 10000;
  if (man === 0) return koSection(n);
  const headSec = koSection(man);
  const head: ZhPart = {
    ch: `${headSec.ch}만`, py: `${headSec.py}man`, ar: `${headSec.ar} مان`,
  };
  if (rest === 0) return head;
  const tail = koSection(rest);
  return { ch: `${head.ch} ${tail.ch}`, py: `${head.py} ${tail.py}`, ar: `${head.ar} ${tail.ar}` };
}
const KO_NATIVE_ONES: { ch: string; rom: string; ar: string }[] = [
  { ch: "", rom: "", ar: "" }, { ch: "하나", rom: "hana", ar: "هانا" },
  { ch: "둘", rom: "dul", ar: "دول" }, { ch: "셋", rom: "set", ar: "سيت" },
  { ch: "넷", rom: "net", ar: "نيت" }, { ch: "다섯", rom: "daseot", ar: "داسوت" },
  { ch: "여섯", rom: "yeoseot", ar: "يوسوت" }, { ch: "일곱", rom: "ilgop", ar: "إيلغوب" },
  { ch: "여덟", rom: "yeodeol", ar: "يودول" }, { ch: "아홉", rom: "ahop", ar: "آهوب" },
];
const KO_NATIVE_TENS: { ch: string; rom: string; ar: string }[] = [
  { ch: "", rom: "", ar: "" }, { ch: "열", rom: "yeol", ar: "يول" },
  { ch: "스물", rom: "seumul", ar: "سومول" }, { ch: "서른", rom: "seoreun", ar: "سورون" },
  { ch: "마흔", rom: "maheun", ar: "ماهون" }, { ch: "쉰", rom: "swin", ar: "شوين" },
  { ch: "예순", rom: "yesun", ar: "ييسون" }, { ch: "일흔", rom: "ilheun", ar: "إيلهون" },
  { ch: "여든", rom: "yeodeun", ar: "يودون" }, { ch: "아흔", rom: "aheun", ar: "آهون" },
];
export function koreanNative(n: number): { word: string; arPron: string; translit: string } | null {
  if (n < 1 || n > 99) return null;
  const t = Math.floor(n / 10), u = n % 10;
  const parts = [KO_NATIVE_TENS[t]!, KO_NATIVE_ONES[u]!].filter((x) => x.ch);
  return {
    word: parts.map((x) => x.ch).join(""),
    translit: parts.map((x) => x.rom).join(""),
    arPron: parts.map((x) => x.ar).join(" "),
  };
}

// ------------------------------------------------------------------
// Hindi — 1-100 are largely irregular, so the full list is given;
// above that: सौ (100), हज़ार (1,000), लाख (100,000) — Indian system.
// [Devanagari, roman, Arabic pronunciation]
// ------------------------------------------------------------------
const HI_100: readonly (readonly [string, string, string])[] = [
  ["शून्य", "śūnya", "شونيا"],
  ["एक", "ek", "إيك"], ["दो", "do", "دو"], ["तीन", "tīn", "تين"],
  ["चार", "cār", "تشار"], ["पाँच", "pāñc", "بانش"], ["छह", "chah", "تشه"],
  ["सात", "sāt", "سات"], ["आठ", "āṭh", "آت"], ["नौ", "nau", "ناو"],
  ["दस", "das", "داس"], ["ग्यारह", "gyārah", "جياراه"], ["बारह", "bārah", "باراه"],
  ["तेरह", "terah", "تيراه"], ["चौदह", "caudah", "تشوداه"],
  ["पंद्रह", "pandrah", "باندراه"], ["सोलह", "solah", "سولاه"],
  ["सत्रह", "satrah", "ساتراه"], ["अठारह", "aṭhārah", "أتاراه"],
  ["उन्नीस", "unnīs", "أونيس"], ["बीस", "bīs", "بيس"],
  ["इक्कीस", "ikkīs", "إيكيس"], ["बाईस", "bāīs", "بايس"],
  ["तेईस", "teīs", "تييس"], ["चौबीस", "caubīs", "تشوبيس"],
  ["पच्चीस", "paccīs", "باتشيس"], ["छब्बीस", "chabbīs", "تشابيس"],
  ["सत्ताईस", "sattāīs", "ساتايس"], ["अट्ठाईस", "aṭṭhāīs", "أتايس"],
  ["उनतीस", "untīs", "أونتيس"], ["तीस", "tīs", "تيس"],
  ["इकतीस", "iktīs", "إيكتيس"], ["बत्तीस", "battīs", "باتيس"],
  ["तैंतीस", "taiṅtīs", "تاينتيس"], ["चौंतीस", "cauṅtīs", "تشونتيس"],
  ["पैंतीस", "paiṅtīs", "باينتيس"], ["छत्तीस", "chattīs", "تشاتيس"],
  ["सैंतीस", "saiṅtīs", "ساينتيس"], ["अड़तीस", "aṛtīs", "أرتيس"],
  ["उनतालीस", "untālīs", "أونتاليس"], ["चालीस", "cālīs", "تشاليس"],
  ["इकतालीस", "iktālīs", "إيكتاليس"], ["बयालीस", "bayālīs", "باياليس"],
  ["तैंतालीस", "taiṅtālīs", "تاينتاليس"], ["चौवालीस", "cauwālīs", "تشوواليس"],
  ["पैंतालीस", "paiṅtālīs", "باينتاليس"], ["छियालीस", "chiyālīs", "تشياليس"],
  ["सैंतालीस", "saiṅtālīs", "ساينتاليس"], ["अड़तालीस", "aṛtālīs", "أرتاليس"],
  ["उनचास", "uncās", "أونتشاس"], ["पचास", "pacās", "باتشاس"],
  ["इक्यावन", "ikyāvan", "إيكياوان"], ["बावन", "bāvan", "باوان"],
  ["तिरपन", "tirpan", "تيربان"], ["चौवन", "cauvan", "تشووان"],
  ["पचपन", "pacpan", "باتشبان"], ["छप्पन", "chappan", "تشابان"],
  ["सत्तावन", "sattāvan", "ساتاوان"], ["अट्ठावन", "aṭṭhāvan", "أتاوان"],
  ["उनसठ", "unsaṭh", "أونسأت"], ["साठ", "sāṭh", "سات"],
  ["इकसठ", "iksaṭh", "إيكسأت"], ["बासठ", "bāsaṭh", "باسأت"],
  ["तिरसठ", "tirsaṭh", "تيرسأت"], ["चौंसठ", "cauṅsaṭh", "تشونسأت"],
  ["पैंसठ", "paiṅsaṭh", "باينسأت"], ["छियासठ", "chiyāsaṭh", "تشياسأت"],
  ["सड़सठ", "saṛsaṭh", "سارسأت"], ["अड़सठ", "aṛsaṭh", "أرسأت"],
  ["उनहत्तर", "unhattar", "أونهاتار"], ["सत्तर", "sattar", "ساتار"],
  ["इकहत्तर", "ikhattar", "إيكهاتار"], ["बहत्तर", "bahattar", "باهاتار"],
  ["तिहत्तर", "tihattar", "تيهاتار"], ["चौहत्तर", "cauhattar", "تشوهاتار"],
  ["पचहत्तर", "pachattar", "باتشهاتار"], ["छिहत्तर", "chihattar", "تشيهاتار"],
  ["सतहत्तर", "sathattar", "ساتهاتار"], ["अठहत्तर", "aṭhhattar", "أتهاتار"],
  ["उनासी", "unāsī", "أوناسي"], ["अस्सी", "assī", "أسي"],
  ["इक्यासी", "ikyāsī", "إيكياسي"], ["बयासी", "bayāsī", "باياسي"],
  ["तिरासी", "tirāsī", "تيراسي"], ["चौरासी", "caurāsī", "تشوراسي"],
  ["पचासी", "pacāsī", "باتشاسي"], ["छियासी", "chiyāsī", "تشياسي"],
  ["सत्तासी", "sattāsī", "ساتاسي"], ["अट्ठासी", "aṭṭhāsī", "أتاسي"],
  ["नवासी", "navāsī", "ناواسي"], ["नब्बे", "nabbe", "نابي"],
  ["इक्यानवे", "ikyānve", "إيكيانوني"], ["बानवे", "bānve", "بانوني"],
  ["तिरानवे", "tirānve", "تيرانوني"], ["चौरानवे", "caurānve", "تشورانوني"],
  ["पचानवे", "pacānve", "باتشانوني"], ["छियानवे", "chiyānve", "تشيانوني"],
  ["सत्तानवे", "sattānve", "ساتانوني"], ["अट्ठानवे", "aṭṭhānve", "أتانوي"],
  ["निन्यानवे", "ninyānve", "نينيانوني"], ["सौ", "sau", "ساو"],
];
function hiNumber(n: number): { word: string; translit: string; arPron: string } {
  if (n <= 100) {
    const [word, translit, arPron] = HI_100[n]!;
    return { word, translit, arPron };
  }
  const parts: (readonly [string, string, string])[] = [];
  const lakh = Math.floor(n / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  if (lakh > 0) parts.push([`${HI_100[lakh]![0]} लाख`, `${HI_100[lakh]![1]} lākh`, `${HI_100[lakh]![2]} لاخ`]);
  if (thousand > 0) parts.push([`${HI_100[thousand]![0]} हज़ार`, `${HI_100[thousand]![1]} hazār`, `${HI_100[thousand]![2]} هازار`]);
  if (hundred > 0) parts.push([`${HI_100[hundred]![0]} सौ`, `${HI_100[hundred]![1]} sau`, `${HI_100[hundred]![2]} ساو`]);
  if (rest > 0) parts.push(HI_100[rest]!);
  return {
    word: parts.map((x) => x[0]).join(" "),
    translit: parts.map((x) => x[1]).join(" "),
    arPron: parts.map((x) => x[2]).join(" "),
  };
}

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------
const SIMPLE: Record<string, (n: number) => P> = {
  en: enNumber, fr: frNumber, de: deNumber, es: esNumber, it: itNumber,
  pt: ptNumber, ru: ruNumber, tr: trNumber,
};

export function numberWord(langId: string, n: number): NumberWord {
  const value = Math.max(0, Math.min(999999, Math.floor(n)));
  if (langId === "zh") {
    const r = zhNumber(value);
    return { value, word: r.ch, translit: r.py, arPron: r.ar };
  }
  if (langId === "ko") {
    const r = koNumber(value);
    const native = koreanNative(value);
    return {
      value, word: r.ch, translit: r.py, arPron: r.ar,
      ...(native ? { native } : {}),
    };
  }
  if (langId === "hi") {
    const r = hiNumber(value);
    return { value, word: r.word, translit: r.translit, arPron: r.arPron };
  }
  const fn = SIMPLE[langId] ?? enNumber;
  const [word, arPron] = fn(value);
  return { value, word, arPron };
}

export function numbersRange(langId: string, from: number, to: number): NumberWord[] {
  const out: NumberWord[] = [];
  for (let n = from; n <= to; n++) out.push(numberWord(langId, n));
  return out;
}

/** The pattern landmarks: hundreds, thousands, ten/hundred
 *  thousands and the million word (explorer caps at 999,999). */
export const NUMBER_LANDMARKS = [
  100, 200, 300, 400, 500, 600, 700, 800, 900,
  1000, 2000, 5000, 10000, 20000, 100000, 500000,
];
export const MILLION_WORD: Record<string, { word: string; arPron: string }> = {
  en: { word: "one million", arPron: "وان ميليون" },
  fr: { word: "un million", arPron: "أن ميليون" },
  de: { word: "eine Million", arPron: "آينه ميليون" },
  es: { word: "un millón", arPron: "أون مييون" },
  it: { word: "un milione", arPron: "أون ميليونيه" },
  pt: { word: "um milhão", arPron: "أون ميلياو" },
  ru: { word: "один миллион", arPron: "أدين ميليون" },
  tr: { word: "bir milyon", arPron: "بير ميليون" },
  zh: { word: "一百万", arPron: "يي باي وان" },
  ko: { word: "백만", arPron: "بيك مان" },
  hi: { word: "दस लाख", arPron: "داس لاخ" },
};

/** Ordinals 1-10: [word, Arabic pronunciation]. */
export const ORDINALS: Record<string, P[]> = {
  en: [p("first", "فيرست"), p("second", "سيكند"), p("third", "ثيرد"), p("fourth", "فورث"), p("fifth", "فيفث"), p("sixth", "سيكسث"), p("seventh", "سيفنث"), p("eighth", "إيتث"), p("ninth", "ناينث"), p("tenth", "تينث")],
  fr: [p("premier / première", "برومير"), p("deuxième", "دوزييم"), p("troisième", "تروازييم"), p("quatrième", "كاترييم"), p("cinquième", "سانكييم"), p("sixième", "سيزييم"), p("septième", "سيتييم"), p("huitième", "ويتييم"), p("neuvième", "نوفييم"), p("dixième", "ديزييم")],
  de: [p("erste", "إيرسته"), p("zweite", "تسفايته"), p("dritte", "دريته"), p("vierte", "فيرته"), p("fünfte", "فونفته"), p("sechste", "زيكسته"), p("siebte", "زيبته"), p("achte", "آخته"), p("neunte", "نوينته"), p("zehnte", "تسينته")],
  es: [p("primero", "بريمرو"), p("segundo", "سيغوندو"), p("tercero", "تيرثيرو"), p("cuarto", "كواترو"), p("quinto", "كينتو"), p("sexto", "سيكستو"), p("séptimo", "سيبتيمو"), p("octavo", "أوكتابو"), p("noveno", "نوبينو"), p("décimo", "ديثيمو")],
  it: [p("primo", "بريمو"), p("secondo", "سيكوندو"), p("terzo", "تيرتسو"), p("quarto", "كواترو"), p("quinto", "كوينتو"), p("sesto", "سيستو"), p("settimo", "سيتيمو"), p("ottavo", "أوتافو"), p("nono", "نونو"), p("decimo", "ديتشيمو")],
  pt: [p("primeiro", "بريمايرو"), p("segundo", "سيغوندو"), p("terceiro", "تيرسايرو"), p("quarto", "كواترو"), p("quinto", "كوينتو"), p("sexto", "سيستو"), p("sétimo", "سيتشيمو"), p("oitavo", "أويتافو"), p("nono", "نونو"), p("décimo", "ديسيمو")],
  ru: [p("первый", "بيرفي"), p("второй", "فتاروي"), p("третий", "تريتي"), p("четвёртый", "تشيتفيورتي"), p("пятый", "بياتي"), p("шестой", "شيستوي"), p("седьмой", "سيدموي"), p("восьмой", "فاسموي"), p("девятый", "ديفياتي"), p("десятый", "ديسياتي")],
  tr: [p("birinci", "بيرينجي"), p("ikinci", "إيكينجي"), p("üçüncü", "أوتشونجو"), p("dördüncü", "دوردونجو"), p("beşinci", "بيشينجي"), p("altıncı", "آلتينجي"), p("yedinci", "ييدينجي"), p("sekizinci", "سيكيزينجي"), p("dokuzuncu", "دوكوزونجو"), p("onuncu", "أونونجو")],
  zh: [p("第一", "دي يي"), p("第二", "دي أر"), p("第三", "دي سان"), p("第四", "دي سو"), p("第五", "دي وو"), p("第六", "دي ليو"), p("第七", "دي تشي"), p("第八", "دي با"), p("第九", "دي جيو"), p("第十", "دي شو")],
  ko: [p("첫째", "تشوتجي"), p("둘째", "دولجي"), p("셋째", "سيتجي"), p("넷째", "نيتجي"), p("다섯째", "داسوتجي"), p("여섯째", "يوسوتجي"), p("일곱째", "إيلغوبجي"), p("여덟째", "يودولجي"), p("아홉째", "آهوبجي"), p("열째", "يولجي")],
  hi: [p("पहला", "باهلا"), p("दूसरा", "دوسرا"), p("तीसरा", "تيسرا"), p("चौथा", "تشوتا"), p("पाँचवाँ", "بانشفان"), p("छठा", "تشاتا"), p("सातवाँ", "ساتفان"), p("आठवाँ", "آتفان"), p("नौवाँ", "ناوفان"), p("दसवाँ", "داسفان")],
};

/** How the system works, per language (the tricky parts). */
export const NUMBER_NOTES: Record<string, { ar: string; en: string }> = {
  en: {
    ar: "من ٢١ نركّب العشرات والآحاد بشرطة: twenty-one. المئات: one hundred، وبعدها and: one hundred and five. الآلاف: one thousand، والمليون: one million.",
    en: "From 21, tens and units join with a hyphen: twenty-one. Hundreds take “and”: one hundred and five. Thousands: one thousand; million: one million.",
  },
  fr: {
    ar: "انتبه: ٧٠ = soixante-dix (ستون وعشرة)، ٨٠ = quatre-vingts (أربع عشرينات)، ٩٠ = quatre-vingt-dix. و٧١ = soixante et onze. المئات cent وتأخذ s في deux cents فقط، وmille لا تتغير أبدًا.",
    en: "Careful: 70 = soixante-dix (sixty-ten), 80 = quatre-vingts (four-twenties), 90 = quatre-vingt-dix. 71 = soixante et onze. cent takes s only in deux cents; mille never changes.",
  },
  de: {
    ar: "الألمانية تعكس الترتيب: ٢١ = einundzwanzig (واحد وعشرون). وكل الرقم كلمة واحدة طويلة: ٣٤٥ = dreihundertfünfundvierzig. eins تصبح ein قبل und والمئات والآلاف.",
    en: "German reverses the order: 21 = einundzwanzig (one-and-twenty), and the whole number is one long word: 345 = dreihundertfünfundvierzig. eins becomes ein before und/hundert/tausend.",
  },
  es: {
    ar: "من ١٦ إلى ٢٩ كلمة واحدة: dieciséis، veintiuno. ومن ٣١ نستخدم y: treinta y uno. ١٠٠ وحدها cien، ومعها باقٍ ciento. و٥٠٠ = quinientos شاذة. قبل اسم مذكر: un libro، veintiún años.",
    en: "16-29 are one word: dieciséis, veintiuno. From 31 use y: treinta y uno. 100 alone is cien, with a remainder ciento. 500 = quinientos is irregular.",
  },
  it: {
    ar: "٢١ = ventuno و٢٨ = ventotto (يسقط حرف العلة الأخير من العشرات). المئات: cento، duecento. الألف mille وجمعها mila: duemila، والمليون un milione وجمعه milioni.",
    en: "21 = ventuno, 28 = ventotto (the tens word drops its final vowel). Hundreds: cento, duecento. Thousand mille, plural mila: duemila; million un milione, milioni.",
  },
  pt: {
    ar: "نربط بـ e: vinte e um، cento e um. ١٠٠ وحدها cem ومعها باقٍ cento. المذكر um/dois والمؤنث uma/duas. المليون um milhão وجمعه milhões.",
    en: "Parts join with e: vinte e um, cento e um. 100 alone is cem, with a remainder cento. Masculine um/dois, feminine uma/duas. Million: um milhão, milhões.",
  },
  ru: {
    ar: "١ و٢ يتغيران مع الجنس: один/одна (واحد/واحدة)، два/две. والألف مؤنثة وتتصرف: одна тысяча، две тысячи، пять тысяч. و٤٠ = сорок و٩٠ = девяносто شاذتان.",
    en: "1 and 2 change with gender: один/одна, два/две. Thousand is feminine and declines: одна тысяча, две тысячи, пять тысяч. 40 сорок and 90 девяносто are irregular.",
  },
  tr: {
    ar: "أسهل نظام: عشرات ثم آحاد كما هي: yirmi bir. و١٠٠ = yüz و١٠٠٠ = bin بدون bir قبلهما. المليون bir milyon.",
    en: "The simplest system: tens then units as-is: yirmi bir. 100 = yüz and 1000 = bin with no bir before them. Million: bir milyon.",
  },
  zh: {
    ar: "نبني بالمنازل: 十 (١٠) 百 (١٠٠) 千 (١٠٠٠) 万 (١٠٠٠٠). ١١ = 十一، ٢١ = 二十一، ١٠١ = 一百零一 (零 مكان الخانة الفارغة). و٢٠٠ تُقال 两百 لا 二百. انتبه لنغمة 一 المتغيرة.",
    en: "Build by places: 十 10, 百 100, 千 1000, 万 10000. 11 = 十一, 21 = 二十一, 101 = 一百零一 (零 fills the empty place). 200 is 两百, not 二百.",
  },
  ko: {
    ar: "نظامان: الصيني الأصل (일 이 삼… 십 백 천 만) للأعداد الكبيرة والتواريخ والمال، والكوري الأصلي (하나 둘 셋… 열 스물) لعدّ الأشياء حتى ٩٩. قبل وحدات العدّ: 한 개، 두 명، 스무 살.",
    en: "Two systems: Sino-Korean (일 이 삼… 십 백 천 만) for large numbers, dates and money; native Korean (하나 둘 셋… 열 스물) for counting things up to 99.",
  },
  hi: {
    ar: "الهندية شاذة: كل رقم من ١ إلى ١٠٠ له كلمة خاصة تُحفظ كما هي (١٩ उन्नीस، ٢٩ उनतीस… الأرقام المنتهية بـ٩ تعني «التالي ناقص واحد»). بعدها: सौ ١٠٠، हज़ार ١٠٠٠، लाख ١٠٠٠٠٠ (لا مليون: ١٠٠٠٠٠٠ = दस लाख).",
    en: "Hindi is irregular: every number 1-100 has its own word to memorise (19 उन्नीस, 29 उनतीस — the 9s mean “one less than the next ten”). Then सौ 100, हज़ार 1,000, लाख 100,000 (no million: 1,000,000 = दस लाख).",
  },
};
