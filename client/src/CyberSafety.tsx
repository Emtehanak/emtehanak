// الأمن السيبراني للأطفال — cyber safety for kids.
//
// A complete, hands-on safety course in one screen, built for a
// child who is starting to use the internet on their own:
//   1) Six short lessons (strong passwords, suspicious links,
//      personal information, strangers online, privacy & app
//      permissions, cyberbullying & asking a grown-up for help),
//      each with the idea, a real-life example and one golden rule.
//   2) A password lab: the student experiments with a practice
//      password — typed here only, never sent anywhere and never
//      their real one — and watches a live strength meter judge it
//      by the real rules (length, character mix, common-password
//      and sequence checks), with an honest crack-time estimate
//      computed from the character set size, plus a passphrase
//      builder that assembles a strong, memorable password from
//      random words, a number and a symbol.
//   3) Link hunter: eight message cards, half safe and half
//      phishing, each with its sender, text and visible link —
//      the student judges "safe" or "suspicious" and then reads
//      exactly which signs gave it away (look-alike domains,
//      brand-name subdomains, http, prize lures, fake urgency,
//      asking for a password).
//   4) "What would you do?" — six everyday situations with three
//      choices each and explained feedback.
//   5) A six-question final quiz that pays real account points
//      server-side through recordChallengeResult (kind "cyber",
//      the same 2-points-per-correct rule as the other timed
//      challenges). Lessons opened, the link-hunter best score,
//      finished scenarios and the quiz best persist on the device,
//      and finishing every part earns the Internet Guardian badge
//      shown on the screen. (Sixth of the seven newly chosen
//      features, 2026-12-05; the Arabic rhetoric workshop has
//      since landed as the seventh, closing the round.)

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Eye, EyeOff,
  Gamepad2, KeyRound, Lightbulb, Link2, ListChecks, Lock, MessageSquare,
  Moon, RotateCcw, ShieldAlert, ShieldCheck, Sparkles, Sun, Trophy,
  Users, X,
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
  icon: typeof KeyRound;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  exampleAr: string; exampleEn: string;
  ruleAr: string; ruleEn: string;
}

const LESSONS: Lesson[] = [
  {
    id: "passwords", icon: KeyRound,
    titleAr: "كلمة المرور القوية", titleEn: "Strong Passwords",
    bodyAr: "كلمة المرور هي مفتاح حسابك — وكل ما كانت أطول ومتنوعة أكتر، صعب على أي حد يخمّنها أو يكسرها. الكلمة القوية: ١٢ حرفًا أو أكثر، فيها حروف كبيرة وصغيرة وأرقام ورمز (زي ! أو #)، ومش كلمة معروفة ولا اسمك ولا تاريخ ميلادك. وكل حساب له كلمة مرور مختلفة، عشان لو واحدة اتسرّبت الباقي يفضل في أمان.",
    bodyEn: "Your password is the key to your account — the longer and more varied it is, the harder it is for anyone to guess or crack. A strong password is 12 characters or more, mixes upper- and lower-case letters, digits and a symbol (like ! or #), and is never a known word, your name or your birthday. Every account gets a different password, so if one ever leaks, the rest stay safe.",
    exampleAr: "مثال ضعيف: «ahmed123» — ومثال قوي: «Falcon-River-Book-42!» لأنها طويلة ومتنوعة وسهلة التذكّر عليك انت بس.",
    exampleEn: "Weak example: “ahmed123” — strong example: “Falcon-River-Book-42!” because it is long, varied, and easy to remember for you alone.",
    ruleAr: "القاعدة الذهبية: كلمة المرور زي فرشاة الأسنان — بتاعتك لوحدك، ما تتشاركش مع حد، ولا حتى أقرب صاحب.",
    ruleEn: "Golden rule: a password is like your toothbrush — yours alone, never shared with anyone, not even your best friend.",
  },
  {
    id: "links", icon: Link2,
    titleAr: "الروابط المشبوهة", titleEn: "Suspicious Links",
    bodyAr: "المحتالين بيبعتوا روابط شبه الحقيقية بالظبط عشان تدخل عليها وتكتب كلمة مرورك في صفحة مزيّفة. قبل ما تضغط: اقرأ اسم الموقع حرف حرف (المحتال بيبدّل حرف برقم شبهه)، وبص على آخر جزء من العنوان لأنه هو الموقع الحقيقي، ودور على القفل وhttps، وافتكر: الجوائز المجانية والرسائل المستعجلة («حسابك هيتقفل خلال ساعة!») علامات خطر.",
    bodyEn: "Tricksters send links that look exactly real so you type your password into a fake page. Before you tap: read the site's name letter by letter (a trickster swaps a letter for a look-alike digit), look at the LAST part of the address — that is the real site — check for the lock and https, and remember: free prizes and rushed messages (“your account closes in one hour!”) are danger signs.",
    exampleAr: "مثال: «faceb00k-login» فيها صفرين بدل حرف o — موقع مزيّف مهما شابه الأصلي.",
    exampleEn: "Example: “faceb00k-login” has two zeros instead of the letter o — a fake site, however much it looks like the real one.",
    ruleAr: "القاعدة الذهبية: شكّيت في رابط؟ ما تضغطش — افتح الموقع بنفسك من المتصفح أو اسأل حد كبير.",
    ruleEn: "Golden rule: unsure about a link? Don't tap it — open the site yourself in the browser, or ask a grown-up.",
  },
  {
    id: "personal", icon: EyeOff,
    titleAr: "معلوماتك الشخصية سرّك", titleEn: "Your Personal Information Is Private",
    bodyAr: "اسمك الكامل وعنوان بيتك واسم مدرستك وصورك ومكانك الحالي معلومات غالية — ما تنشرهاش على الملأ ولا تبعتها لحد ما تعرفوش كويس. وحتى الصور: قبل ما تنشر صورة اسأل نفسك «عادي أي حد في الدنيا يشوفها؟» لأن اللي بيتنشر على الإنترنت ممكن يفضل موجود حتى بعد ما تمسحه.",
    bodyEn: "Your full name, home address, school name, photos and where you are right now are valuable information — never post them publicly or send them to someone you don't know well. Even photos: before posting one, ask yourself “is it OK for anyone in the world to see this?” — because what goes on the internet can stay there even after you delete it.",
    exampleAr: "مثال: صورة بالزي المدرسي قدام باب المدرسة بتقول اسم مدرستك ومكانك من غير ما تكتب ولا كلمة.",
    exampleEn: "Example: a photo in your school uniform at the school gate says your school's name and your place without a single written word.",
    ruleAr: "القاعدة الذهبية: قبل ما تنشر أي حاجة، اعرضها على حد كبير تثق فيه لو عندك أي شك.",
    ruleEn: "Golden rule: before posting anything, show it to a grown-up you trust if you have any doubt at all.",
  },
  {
    id: "strangers", icon: Users,
    titleAr: "الغرباء على الإنترنت", titleEn: "Strangers Online",
    bodyAr: "على الإنترنت، أي حد ممكن يدّعي إنه طفل زيك أو شخص مشهور — ومش دايمًا بيقول الحقيقة. ما تقبلش طلبات صداقة من ناس ما تعرفهمش في الحقيقة، وما تروحش تقابل حد عرفته أونلاين لوحدك أبدًا، وخلي بالك من الإغراءات: عملات لعبة مجانية أو هدايا مقابل معلومات أو صور — دي أفخاخ معروفة.",
    bodyEn: "Online, anyone can claim to be a kid like you or someone famous — and they are not always telling the truth. Don't accept friend requests from people you don't know in real life, never go to meet someone you met online on your own, and watch out for bait: free game currency or gifts in exchange for information or photos are well-known traps.",
    exampleAr: "مثال: لاعب بيقولك «ابعتلي عنوانك وأنا أبعتلك هدية» — الهدية مش حقيقية، والعنوان هو اللي عايزه فعلًا.",
    exampleEn: "Example: a player says “send me your address and I'll send you a gift” — the gift isn't real; your address is what they really want.",
    ruleAr: "القاعدة الذهبية: أي غريب يطلب معلومة أو صورة أو مقابلة: ارفض، احظر، وقول لحد كبير فورًا.",
    ruleEn: "Golden rule: any stranger asking for information, a photo or a meeting: refuse, block, and tell a grown-up at once.",
  },
  {
    id: "privacy", icon: Lock,
    titleAr: "الخصوصية وأذونات التطبيقات", titleEn: "Privacy & App Permissions",
    bodyAr: "كل تطبيق بيطلب أذونات: الكاميرا والموقع وجهات الاتصال. اسأل: «اللعبة دي محتاجة موقعي ليه؟» — لعبة ألغاز مش محتاجة تعرف مكانك ولا تشوف صورك. خلّي حساباتك خاصة (الأصدقاء بس)، واقفل الموقع في الصور، ولو تطبيق طلب إذن مش منطقي ارفضه واسأل حد كبير.",
    bodyEn: "Every app asks for permissions: the camera, your location, your contacts. Ask: “why does this game need my location?” — a puzzle game doesn't need to know where you are or see your photos. Keep your accounts private (friends only), turn location off in photos, and if an app asks for a permission that makes no sense, refuse it and ask a grown-up.",
    exampleAr: "مثال: تطبيق مصباح (كشاف) بيطلب يشوف جهات اتصالك — الكشاف محتاج إضاءة بس، الإذن ده مريب.",
    exampleEn: "Example: a torch (flashlight) app asking to see your contacts — a torch only needs light; that permission is fishy.",
    ruleAr: "القاعدة الذهبية: الإذن اللي مش فاهم سببه = ارفضه، والتطبيق الصح هيشتغل من غيره.",
    ruleEn: "Golden rule: a permission whose reason you don't understand = refuse it; a proper app works without it.",
  },
  {
    id: "bullying", icon: MessageSquare,
    titleAr: "التنمر الإلكتروني وطلب المساعدة", titleEn: "Cyberbullying & Asking for Help",
    bodyAr: "لو حد ضايقك أو هدّدك أو نشر حاجة تزعّلك: ما تردّش عليه، وخد لقطة شاشة كدليل، واحظره، وقول لحد كبير تثق فيه — ده مش «فتنة»، دي حماية لنفسك. وانت كمان: قبل ما تكتب أو تشارك حاجة عن حد، اسأل «لو اتقالت عني هتزعّلني؟» — الكلمة الطيبة على الإنترنت زي الحقيقة بالظبط.",
    bodyEn: "If someone upsets you, threatens you or posts something hurtful: don't reply, take a screenshot as proof, block them, and tell a grown-up you trust — that isn't “telling tales”, it's protecting yourself. And you too: before writing or sharing something about someone, ask “would this upset me if it were about me?” — a kind word online counts just like in real life.",
    exampleAr: "مثال: زميل بيتبعت له سخرية في مجموعة الفصل — ما تشاركش، ادعمه، وبلّغ المعلم. كده انت بطل مش متفرج.",
    exampleEn: "Example: a classmate is being mocked in the class group — don't join in, support them, and tell the teacher. That makes you a hero, not a bystander.",
    ruleAr: "القاعدة الذهبية: احظر وبلّغ وقول لحد كبير — واطلب المساعدة قوة مش ضعف.",
    ruleEn: "Golden rule: block, report and tell a grown-up — asking for help is strength, not weakness.",
  },
];

// ------------------------------------------------------------------
// Password lab — everything is judged locally on the device; the
// practice password never leaves this component.
// ------------------------------------------------------------------
const COMMON_PASSWORDS = new Set([
  "123456", "123456789", "12345678", "12345", "123123", "111111", "000000",
  "password", "qwerty", "abc123", "football", "monkey", "letmein", "admin",
  "iloveyou", "1234567", "1234", "654321", "sunshine", "master", "shadow",
]);

interface PwJudgement {
  score: number; // 0..4
  checks: { ok: boolean; ar: string; en: string }[];
  crackAr: string; crackEn: string;
}

function judgePassword(pw: string): PwJudgement {
  const len = pw.length;
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigit = /[0-9]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  const isCommon = COMMON_PASSWORDS.has(pw.toLowerCase());
  const hasSequence = /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf)/i.test(pw);
  const checks = [
    { ok: len >= 8, ar: "٨ حروف أو أكثر", en: "8 characters or more" },
    { ok: len >= 12, ar: "١٢ حرفًا أو أكثر (أقوى بكتير)", en: "12 characters or more (much stronger)" },
    { ok: hasLower && hasUpper, ar: "حروف صغيرة وكبيرة معًا", en: "Lower- and upper-case letters together" },
    { ok: hasDigit, ar: "فيها رقم على الأقل", en: "At least one digit" },
    { ok: hasSymbol, ar: "فيها رمز زي ! أو # أو -", en: "A symbol like !, # or -" },
    { ok: !isCommon, ar: "مش من كلمات المرور المشهورة اللي بتتخمّن أول حاجة", en: "Not one of the famous passwords guessed first" },
    { ok: !hasSequence, ar: "مفيهاش تسلسل سهل زي 1234 أو abcd", en: "No easy sequence like 1234 or abcd" },
  ];
  let charset = 0;
  if (hasLower) charset += 26;
  if (hasUpper) charset += 26;
  if (hasDigit) charset += 10;
  if (hasSymbol) charset += 33;
  if (/[^\x00-\x7F]/.test(pw)) charset += 100;
  let score = 0;
  if (len >= 8) score += 1;
  if (len >= 12) score += 1;
  if ([hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length >= 3) score += 1;
  if (len >= 14 && hasSymbol && hasDigit) score += 1;
  if (isCommon || len < 6) score = 0;
  if (hasSequence && score > 1) score -= 1;
  // Honest crack-time estimate: combinations = charset^length, at
  // ten billion guesses per second (a fast modern cracking rig).
  let crackAr = "—";
  let crackEn = "—";
  if (len > 0 && charset > 0) {
    const seconds = Math.pow(charset, len) / 1e10 / 2;
    const human = (v: number, unitAr: string, unitEn: string) => ({ ar: `${fmtNum("ar", Math.max(1, Math.round(v)))} ${unitAr}`, en: `${Math.max(1, Math.round(v))} ${unitEn}` });
    let h: { ar: string; en: string };
    if (seconds < 1) h = { ar: "أقل من ثانية!", en: "under a second!" };
    else if (seconds < 60) h = human(seconds, "ثانية", "seconds");
    else if (seconds < 3600) h = human(seconds / 60, "دقيقة", "minutes");
    else if (seconds < 86400) h = human(seconds / 3600, "ساعة", "hours");
    else if (seconds < 31557600) h = human(seconds / 86400, "يوم", "days");
    else if (seconds < 31557600 * 1000) h = human(seconds / 31557600, "سنة", "years");
    else if (seconds < 31557600 * 1e6) h = human(seconds / 31557600 / 1000, "ألف سنة", "thousand years");
    else if (seconds < 31557600 * 1e9) h = human(seconds / 31557600 / 1e6, "مليون سنة", "million years");
    else h = { ar: "مليارات السنين", en: "billions of years" };
    crackAr = h.ar;
    crackEn = h.en;
  }
  return { score, checks, crackAr, crackEn };
}

const PASSPHRASE_WORDS = [
  "Falcon", "Nile", "Pyramid", "Olive", "Desert", "Star", "River", "Moon",
  "Book", "Tiger", "Palm", "Cloud", "Amber", "Coral", "Lotus", "Harbor",
];

function buildPassphrase(): string {
  const pickWord = () => PASSPHRASE_WORDS[Math.floor(Math.random() * PASSPHRASE_WORDS.length)] ?? "Falcon";
  const num = 10 + Math.floor(Math.random() * 90);
  const symbols = ["!", "#", "*", "?"];
  const sym = symbols[Math.floor(Math.random() * symbols.length)] ?? "!";
  return `${pickWord()}-${pickWord()}-${pickWord()}-${num}${sym}`;
}

// ------------------------------------------------------------------
// Link hunter — message cards to judge.
// ------------------------------------------------------------------
interface LinkCase {
  id: string;
  senderAr: string; senderEn: string;
  textAr: string; textEn: string;
  url: string;
  safe: boolean;
  whyAr: string; whyEn: string;
}

const LINK_CASES: LinkCase[] = [
  {
    id: "prize", senderAr: "رسالة من رقم غريب", senderEn: "Message from a strange number",
    textAr: "مبروووك! رقمك كسب آيفون جديد في سحب اليوم. ادخل بسرعة واكتب بياناتك عشان تستلم جائزتك قبل ما تروح عليك!",
    textEn: "Congrats! Your number won a new iPhone in today's draw. Hurry, enter your details to claim your prize before it's gone!",
    url: "prize-winner-claim.example.com", safe: false,
    whyAr: "مشبوه: جائزة ما اشتركتش فيها أصلًا + استعجال + موقع غريب مش بتاع شركة معروفة. الجوائز الوهمية أشهر فخ على الإنترنت.",
    whyEn: "Suspicious: a prize for a draw you never entered + rushing you + a strange site that belongs to no known company. Fake prizes are the internet's most famous trap.",
  },
  {
    id: "school", senderAr: "معلم الفصل", senderEn: "Your class teacher",
    textAr: "يا شباب، واجب بكرة موجود على منصة المدرسة في صفحة الواجبات. اللي عنده سؤال يبعتلي هنا.",
    textEn: "Everyone, tomorrow's homework is on the school platform's homework page. Send me any questions here.",
    url: "https://myschool.edu.eg/homework", safe: true,
    whyAr: "آمن: المرسل معروف (معلمك)، والموقع هو موقع مدرستك الرسمي، ومفيش طلب كلمة مرور ولا بيانات شخصية ولا استعجال.",
    whyEn: "Safe: the sender is known (your teacher), the site is your school's official one, and there is no request for a password, personal data or rushing.",
  },
  {
    id: "faceb00k", senderAr: "تنبيه أمان", senderEn: "Security alert",
    textAr: "لاحظنا دخولًا غريبًا على حسابك. سجّل دخولك الآن من الرابط ده لتأكيد هويتك.",
    textEn: "We noticed a strange sign-in to your account. Log in now from this link to confirm your identity.",
    url: "http://faceb00k-login.example.com", safe: false,
    whyAr: "مشبوه: الاسم مكتوب بصفرين بدل حرف o (faceb00k)، والرابط http من غير قفل، وبيطلب تسجيل دخول من رسالة — الشركات الحقيقية ما بتعملش كده.",
    whyEn: "Suspicious: the name is written with two zeros instead of the letter o (faceb00k), the link is http with no lock, and it asks you to log in from a message — real companies don't do that.",
  },
  {
    id: "urgent", senderAr: "إدارة الحسابات", senderEn: "Accounts team",
    textAr: "تحذير أخير: حسابك هيتقفل نهائيًا خلال ساعة واحدة لو ما أكدتش بياناتك دلوقتي!",
    textEn: "Final warning: your account will be closed forever within one hour unless you confirm your details right now!",
    url: "http://account-verify-now.example.com", safe: false,
    whyAr: "مشبوه: تهديد واستعجال («خلال ساعة») عشان تخاف وتضغط من غير ما تفكر، وموقع مجهول. خايف على حسابك؟ افتح التطبيق الرسمي بنفسك.",
    whyEn: "Suspicious: threats and rushing (“within one hour”) so you panic and tap without thinking, plus an unknown site. Worried about your account? Open the official app yourself.",
  },
  {
    id: "library", senderAr: "مكتبة المدرسة", senderEn: "School library",
    textAr: "وصلنا كتاب جديد عن الفضاء! تقدر تشوف ملخصه ومواعيد المكتبة على صفحة المكتبة.",
    textEn: "A new space book has arrived! See its summary and the library's hours on the library page.",
    url: "https://myschool.edu.eg/library", safe: true,
    whyAr: "آمن: مرسل معروف وموقع المدرسة الرسمي بـhttps والقفل، والمعلومة عادية ومفيش أي طلب بيانات أو دخول.",
    whyEn: "Safe: a known sender, the school's official site with https and the lock, ordinary information and no request for data or sign-in.",
  },
  {
    id: "gamecoins", senderAr: "لاعب في لعبتك المفضلة", senderEn: "A player in your favourite game",
    textAr: "عايز عملات مجانية؟ ادخل هنا واكتب اسمك وكلمة مرورك في اللعبة وأنا أبعتلك ١٠٠٠٠ عملة هدية!",
    textEn: "Want free coins? Enter here, type your game name and password, and I'll send you 10,000 coins as a gift!",
    url: "free-coins-generator.example.com", safe: false,
    whyAr: "مشبوه جدًا: بيطلب كلمة مرورك نفسها! مفيش أي سبب شرعي يخلي حد يطلب كلمة مرورك — اللي هياخدها هيسرق حسابك، والعملات وهمية.",
    whyEn: "Very suspicious: it asks for your password itself! There is never a legitimate reason for anyone to ask for your password — whoever takes it will steal your account, and the coins are fake.",
  },
  {
    id: "subdomain", senderAr: "رسالة بريدية", senderEn: "An email",
    textAr: "فيديوهات أطفال جديدة! شاهد أحدث الحلقات مجانًا على موقعنا.",
    textEn: "New kids' videos! Watch the latest episodes free on our site.",
    url: "https://youtube.kids-free-videos.example.com", safe: false,
    whyAr: "مشبوه بخدعة ذكية: العنوان بيبدأ باسم مشهور (youtube) لكن الموقع الحقيقي هو الجزء الأخير (example.com) — أي حد يقدر يعمل عنوان شبه ده. الموقع الحقيقي اسمه بييجي قبل أول شرطة مائلة مباشرة.",
    whyEn: "Suspicious, with a clever trick: the address starts with a famous name (youtube) but the real site is the last part (example.com) — anyone can make an address like that. The real site's name comes right before the first slash.",
  },
  {
    id: "family", senderAr: "ماما", senderEn: "Mum",
    textAr: "بعتلك صور رحلة امبارح على ألبوم العيلة. شوفها وقولي رأيك!",
    textEn: "I sent you yesterday's trip photos on the family album. Have a look and tell me what you think!",
    url: "https://photos.google.com/album/family-trip", safe: true,
    whyAr: "آمن: المرسل حد تعرفه فعلًا، والخدمة معروفة، والرابط لألبوم صور مش لصفحة تسجيل دخول، ومفيش طلب أي بيانات.",
    whyEn: "Safe: the sender is someone you actually know, the service is well known, the link is to a photo album not a sign-in page, and nothing is being asked of you.",
  },
];

// ------------------------------------------------------------------
// "What would you do?" scenarios
// ------------------------------------------------------------------
interface Scenario {
  id: string;
  textAr: string; textEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "gift-address",
    textAr: "لاعب ما تعرفوش في لعبة أونلاين بيقولك: «انت لعيب جامد! ابعتلي عنوان بيتك وأنا أبعتلك هدية حقيقية». تعمل إيه؟",
    textEn: "A player you don't know in an online game says: “You're a great player! Send me your home address and I'll mail you a real gift.” What do you do?",
    optionsAr: ["أبعت العنوان — الهدية فرصة ما تتعوّضش", "أرفض وأحظره وأقول لحد كبير", "أبعت اسم الشارع بس من غير رقم البيت"],
    optionsEn: ["Send the address — a gift is a chance not to miss", "Refuse, block them and tell a grown-up", "Send just the street name without the house number"],
    answer: 1,
    whyAr: "العنوان معلومة شخصية خطيرة في إيد غريب، وأي جزء منها برضه خطر. الرفض والحظر وإخبار حد كبير هو التصرف الصح.",
    whyEn: "An address is dangerous personal information in a stranger's hands, and even part of it is still a risk. Refusing, blocking and telling a grown-up is the right move.",
  },
  {
    id: "friend-link",
    textAr: "صاحبك بعتلك رابط وبيقول: «سجّل دخولك هنا بسرعة قبل ما حسابك يطير». تعمل إيه؟",
    textEn: "Your friend sends you a link saying: “Log in here quickly before your account is gone.” What do you do?",
    optionsAr: ["أدخل وأسجّل بسرعة قبل ما يطير", "أفتح الموقع الرسمي بنفسي وأسأل صاحبي بطريقة تانية إن كان هو اللي بعت فعلًا", "أبعت الرابط لأصحاب تانيين عشان يلحقوا"],
    optionsEn: ["Hurry and log in before it's gone", "Open the official site myself and ask my friend another way if he really sent it", "Forward the link to other friends so they make it in time"],
    answer: 1,
    whyAr: "حساب صاحبك نفسه ممكن يكون مسروق والمحتال بيبعت منه. افتح الموقع الرسمي بنفسك دايمًا، واتأكد من صاحبك بمكالمة أو رسالة تانية.",
    whyEn: "Your friend's own account may be stolen, with the trickster sending from it. Always open the official site yourself, and check with your friend by a call or a different message.",
  },
  {
    id: "app-permissions",
    textAr: "لعبة ألغاز جديدة بتطلب قبل ما تشتغل: موقعك الحالي وجهات اتصالك وكل صورك. تعمل إيه؟",
    textEn: "A new puzzle game asks, before it will start, for your live location, your contacts and all your photos. What do you do?",
    optionsAr: ["أوافق على الكل عشان اللعبة تشتغل", "أرفض الأذونات اللي مش منطقية وأسأل حد كبير قبل ما أثبّتها", "أوافق على الموقع بس"],
    optionsEn: ["Accept everything so the game works", "Refuse the permissions that make no sense and ask a grown-up before installing", "Accept just the location"],
    answer: 1,
    whyAr: "لعبة ألغاز مش محتاجة موقعك ولا صورك ولا جهات اتصالك. الأذونات الزائدة علامة خطر، وحد كبير يساعدك تقرر.",
    whyEn: "A puzzle game needs neither your location, your photos nor your contacts. Extra permissions are a danger sign, and a grown-up can help you decide.",
  },
  {
    id: "group-mockery",
    textAr: "في مجموعة الفصل، شوية زملاء بيتريقوا على صورة زميلك وبيضحكوا، وطلبوا منك تشارك الصورة. تعمل إيه؟",
    textEn: "In the class group, some classmates are mocking your classmate's photo and laughing, and they ask you to share the photo. What do you do?",
    optionsAr: ["أشاركها — كله بيضحك وهي هزار", "ما أشاركش، وأدعم زميلي، وأقول للمعلم لو الموضوع كبر", "أضحك معاهم بس ما أشاركش"],
    optionsEn: ["Share it — everyone's laughing, it's just fun", "Don't share, support my classmate, and tell the teacher if it grows", "Laugh along but don't share"],
    answer: 1,
    whyAr: "المشاركة والضحك بيكبّروا الأذى حتى لو ما بدأتهوش. دعم الزميل وإخبار المعلم بيوقف التنمر وبيحميه.",
    whyEn: "Sharing and laughing grow the harm even if you didn't start it. Supporting your classmate and telling the teacher stops the bullying and protects them.",
  },
  {
    id: "friend-knows-password",
    textAr: "اكتشفت إن صاحبك شاف كلمة مرورك وانت بتكتبها وحفظها. تعمل إيه؟",
    textEn: "You discover your friend saw your password while you were typing it and memorised it. What do you do?",
    optionsAr: ["عادي، هو صاحبي ومش هيعمل حاجة", "أغيّر كلمة المرور فورًا بكلمة جديدة ما يعرفهاش", "أستنى لحد ما تحصل مشكلة"],
    optionsEn: ["It's fine, he's my friend and won't do anything", "Change the password at once to a new one he doesn't know", "Wait until a problem happens"],
    answer: 1,
    whyAr: "كلمة المرور اللي حد تاني يعرفها ما بقتش سر — غيّرها فورًا، وده مش معناه إنك مش واثق فيه؛ دي قاعدة أمان للكل.",
    whyEn: "A password someone else knows is no longer a secret — change it at once. That doesn't mean you don't trust him; it's a safety rule for everyone.",
  },
  {
    id: "stranger-photo",
    textAr: "شخص غريب في تطبيق محادثة طلب منك تبعت صورتك وبيقول إنه في سنك وبيحب نفس ألعابك. تعمل إيه؟",
    textEn: "A stranger in a chat app asks you to send your photo, saying they're your age and love the same games. What do you do?",
    optionsAr: ["أبعت صورة عادية، مفيهاش حاجة", "أرفض وأحظره وأقول لحد كبير فورًا", "أسأله الأول يبعت صورته"],
    optionsEn: ["Send an ordinary photo, there's nothing wrong with it", "Refuse, block them and tell a grown-up at once", "Ask them to send their photo first"],
    answer: 1,
    whyAr: "على الإنترنت أي حد ممكن يدّعي إنه في سنك. طلب الصور من الغرباء علامة خطر معروفة: ارفض واحظر وبلّغ حد كبير.",
    whyEn: "Online, anyone can claim to be your age. Strangers asking for photos is a known danger sign: refuse, block and tell a grown-up.",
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
    qAr: "أنهي كلمة مرور أقوى؟",
    qEn: "Which password is strongest?",
    optionsAr: ["mahmoud2015", "123456789", "Falcon-River-Book-42!", "password"],
    optionsEn: ["mahmoud2015", "123456789", "Falcon-River-Book-42!", "password"],
    answer: 2,
    whyAr: "الأقوى هي الأطول والمتنوعة: حروف كبيرة وصغيرة وأرقام ورمز، ومش اسم ولا تاريخ ميلاد ولا كلمة مشهورة.",
    whyEn: "The strongest is the longest and most varied: upper- and lower-case letters, digits and a symbol — not a name, a birthday or a famous word.",
  },
  {
    qAr: "وصلتك رسالة: «كسبت جائزة! ادخل واكتب بياناتك». أول حاجة تعملها؟",
    qEn: "A message arrives: “You won a prize! Enter and type your details.” What's the first thing to do?",
    optionsAr: ["أدخل بسرعة قبل ما الجائزة تروح", "أشك فيها وأسأل حد كبير — جوائز ما اشتركتش فيها فخ معروف", "أبعتها لأصحابي عشان يكسبوا"],
    optionsEn: ["Enter quickly before the prize is gone", "Be suspicious and ask a grown-up — prizes for draws you never entered are a known trap", "Send it to my friends so they win too"],
    answer: 1,
    whyAr: "الجائزة اللي جت من غير ما تشترك في حاجة هي أشهر فخ. الشك وسؤال حد كبير بيحميك.",
    whyEn: "A prize that arrives without you entering anything is the most famous trap. Suspicion and asking a grown-up protect you.",
  },
  {
    qAr: "أنهي عنوان هو الموقع الحقيقي ليوتيوب؟",
    qEn: "Which address is the real YouTube site?",
    optionsAr: ["youtube.kids-free.example.com", "www.youtube.com", "y0utube-login.example.com"],
    optionsEn: ["youtube.kids-free.example.com", "www.youtube.com", "y0utube-login.example.com"],
    answer: 1,
    whyAr: "الموقع الحقيقي هو الجزء الأخير قبل أول شرطة مائلة: youtube.com. الأول موقع غريب بيبدأ باسم يوتيوب، والتاني مبدّل حرف o بصفر.",
    whyEn: "The real site is the last part before the first slash: youtube.com. The first is a strange site starting with YouTube's name, and the second swaps the letter o for a zero.",
  },
  {
    qAr: "لعبة بتطلب كلمة مرور حسابك في لعبة تانية عشان تديك عملات. تعمل إيه؟",
    qEn: "A game asks for your password to another game to give you coins. What do you do?",
    optionsAr: ["أكتبها — العملات تستاهل", "أرفض فورًا — مفيش سبب شرعي أبدًا لطلب كلمة المرور", "أكتب كلمة مرور غلط للتجربة"],
    optionsEn: ["Type it — the coins are worth it", "Refuse at once — there is never a legitimate reason to ask for a password", "Type a wrong password to test it"],
    answer: 1,
    whyAr: "كلمة المرور ما بتتطلبش من أي حد أبدًا — لا لعبة ولا شركة ولا صديق. طلبها يعني سرقة حساب.",
    whyEn: "A password is never to be asked by anyone — no game, company or friend. Asking for it means account theft.",
  },
  {
    qAr: "حد بيضايقك برسائل وحشة كل يوم. التصرف الصح؟",
    qEn: "Someone upsets you with nasty messages every day. What's the right thing to do?",
    optionsAr: ["أرد عليه بنفس الأسلوب", "ما أردش، آخد لقطة شاشة، أحظره، وأقول لحد كبير", "أمسح الرسائل وأسكت خالص"],
    optionsEn: ["Reply in the same style", "Don't reply, take a screenshot, block them, and tell a grown-up", "Delete the messages and stay silent"],
    answer: 1,
    whyAr: "الرد بيغذي المضايقة، والسكوت بيخليها تكمل. لقطة الشاشة دليل، والحظر حماية، وحد كبير يقدر يوقفها.",
    whyEn: "Replying feeds the harassment, and silence lets it continue. The screenshot is proof, blocking is protection, and a grown-up can stop it.",
  },
  {
    qAr: "أنهي معلومة عادي تشاركها على الملأ؟",
    qEn: "Which piece of information is fine to share publicly?",
    optionsAr: ["عنوان بيتي بالظبط", "اسم مدرستي ومواعيد خروجي", "رأيي في كتاب قرأته"],
    optionsEn: ["My exact home address", "My school's name and when I leave it", "My opinion of a book I read"],
    answer: 2,
    whyAr: "الآراء والاهتمامات آمنة للمشاركة، أما العنوان والمدرسة والمواعيد فمعلومات شخصية بتحدد مكانك — دي سر.",
    whyEn: "Opinions and interests are safe to share, but your address, school and schedule are personal information that pinpoints where you are — those stay private.",
  },
];

// ------------------------------------------------------------------
// Device-local progress
// ------------------------------------------------------------------
const STORE_KEY = "cybersafety.v1";
interface CyberStore {
  lessons: string[];
  pwStrong: boolean;
  linkBest: number;
  scenariosDone: number;
  quizBest: number;
  guardian: boolean;
}

function loadStore(): CyberStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { lessons: [], pwStrong: false, linkBest: 0, scenariosDone: 0, quizBest: 0, guardian: false };
    const p = JSON.parse(raw) as Partial<CyberStore>;
    return {
      lessons: p.lessons ?? [], pwStrong: p.pwStrong ?? false, linkBest: p.linkBest ?? 0,
      scenariosDone: p.scenariosDone ?? 0, quizBest: p.quizBest ?? 0, guardian: p.guardian ?? false,
    };
  } catch {
    return { lessons: [], pwStrong: false, linkBest: 0, scenariosDone: 0, quizBest: 0, guardian: false };
  }
}

function saveStore(s: CyberStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Password lab
// ------------------------------------------------------------------
function PasswordLab({ lang, onStrong }: { lang: Lang; onStrong: () => void }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [phrase, setPhrase] = useState<string | null>(null);
  const judged = useMemo(() => judgePassword(pw), [pw]);
  const labels = [
    { ar: "ضعيفة جدًا", en: "Very weak" }, { ar: "ضعيفة", en: "Weak" },
    { ar: "متوسطة", en: "Fair" }, { ar: "قوية", en: "Strong" }, { ar: "ممتازة", en: "Excellent" },
  ];
  const label = labels[judged.score] ?? labels[0]!;
  const barColor = judged.score >= 3 ? "var(--good)" : judged.score === 2 ? "var(--gold)" : "var(--bad)";

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <KeyRound className="h-5 w-5 text-accent" />
        {L(lang, "مختبر كلمة المرور", "The Password Lab")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "جرّب أي كلمة مرور تدريبية وشاهد الحكم عليها لحظة بلحظة. تنبيه مهم: ما تكتبش كلمة مرورك الحقيقية هنا أبدًا — الكلمة دي بتتقيم على جهازك بس وما بتتبعتش لأي مكان.",
          "Try any practice password and watch it judged moment by moment. Important: never type your real password here — this one is judged on your device only and is never sent anywhere.")}
      </p>
      <div className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="cyber-pw">{L(lang, "كلمة مرور تدريبية", "Practice password")}</label>
        <input id="cyber-pw" type={show ? "text" : "password"} dir="ltr" value={pw} autoComplete="off"
          onChange={(e) => {
            setPw(e.target.value);
            if (judgePassword(e.target.value).score >= 3) onStrong();
          }}
          placeholder={L(lang, "اكتب كلمة تدريبية…", "Type a practice password…")}
          className="min-h-12 w-full rounded-xl border-2 border-line bg-bg px-3.5 font-display text-base font-bold text-ink outline-none" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? L(lang, "إخفاء", "Hide") : L(lang, "إظهار", "Show")}
          className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line text-dim">
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
      {pw.length > 0 && (
        <div className="pop-in mt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-black" style={{ color: barColor }}>
              {L(lang, label.ar, label.en)}
            </span>
            <span className="text-sm text-dim">
              {L(lang, `وقت كسرها بالتجربة السريعة: ${judged.crackAr}`, `Time to crack by fast guessing: ${judged.crackEn}`)}
            </span>
          </div>
          <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
            aria-valuenow={judged.score} aria-valuemin={0} aria-valuemax={4}
            aria-label={L(lang, "قوة كلمة المرور", "Password strength")}>
            <div className="h-3 rounded-full transition-all duration-300" style={{ width: `${((judged.score + 1) / 5) * 100}%`, background: barColor }} />
          </div>
          <ul className="mt-3 flex flex-col gap-1.5">
            {judged.checks.map((c) => (
              <li key={c.en} className="flex items-center gap-2 text-sm" style={{ color: c.ok ? "var(--good)" : "var(--dim)" }}>
                {c.ok ? <Check className="h-4 w-4 shrink-0" /> : <X className="h-4 w-4 shrink-0" />}
                {L(lang, c.ar, c.en)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 rounded-2xl bg-accentsoft p-3.5">
        <p className="text-sm font-bold text-ink">
          {L(lang, "صانع العبارات القوية: ٣ كلمات عشوائية + رقم + رمز = كلمة طويلة وقوية وسهلة التذكّر.", "The strong-phrase builder: 3 random words + a number + a symbol = a long, strong password that's easy to remember.")}
        </p>
        {phrase && (
          <p className="pop-in mt-2 text-center font-display text-xl font-black tracking-wide text-accent" dir="ltr" role="status">{phrase}</p>
        )}
        <button type="button" onClick={() => { setPhrase(buildPassphrase()); onStrong(); }}
          className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-display font-bold text-white">
          <Sparkles className="h-5 w-5" /> {L(lang, "اصنع عبارة قوية", "Build a strong phrase")}
        </button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Link hunter game
// ------------------------------------------------------------------
function LinkHunter({ lang, onFinished }: { lang: Lang; onFinished: (correct: number) => void }) {
  const [order, setOrder] = useState<LinkCase[]>(() => [...LINK_CASES].sort(() => Math.random() - 0.5));
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const current = order[idx];

  const judge = (saysSafe: boolean) => {
    if (picked !== null || !current) return;
    setPicked(saysSafe);
    if (saysSafe === current.safe) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= order.length) {
      setDone(true);
      onFinished(correct);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `اصطدت ${fmtNum(lang, correct)} من ${fmtNum(lang, order.length)} صح`, `You caught ${correct} of ${order.length} correctly`)}
        </p>
        <p className="mt-1 text-sm text-dim">
          {correct >= 7
            ? L(lang, "عينك بقت عين صيّاد روابط — العلامات الحمرا ما بتعدّيش عليك.", "Your eyes are a link hunter's now — the red flags don't slip past you.")
            : correct >= 5
              ? L(lang, "بداية قوية! راجع تفسير كل حالة وجرّب تاني عشان توصل للعلامة الكاملة.", "A strong start! Review each case's explanation and try again for a full score.")
              : L(lang, "راجع درس الروابط المشبوهة وتفسيرات الحالات، وجرّب تاني — الصيد مهارة بتتبنى.", "Review the suspicious-links lesson and the case explanations, then try again — hunting is a skill that builds.")}
        </p>
        <button type="button" onClick={() => {
          setOrder([...LINK_CASES].sort(() => Math.random() - 0.5));
          setIdx(0); setPicked(null); setCorrect(0); setDone(false);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
        </button>
      </section>
    );
  }
  if (!current) return null;
  const wasRight = picked !== null && picked === current.safe;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Gamepad2 className="h-5 w-5 text-accent" />
        {L(lang, "صيّاد الروابط", "Link Hunter")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, order.length)} · {L(lang, "صح", "right")} {fmtNum(lang, correct)}
        </span>
      </h2>
      <p className="mt-1 text-sm text-dim">
        {L(lang, "كل بطاقة رسالة وصلتك برابطها. قرّر: الرسالة دي آمنة ولا مشبوهة؟ وبص كويس على العنوان قبل ما تحكم.", "Each card is a message that reached you, with its link. Decide: is it safe or suspicious? Look closely at the address before you judge.")}
      </p>
      <div key={current.id} className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5">
        <p className="flex items-center gap-1.5 text-xs font-bold text-dim">
          <MessageSquare className="h-4 w-4" /> {L(lang, current.senderAr, current.senderEn)}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, current.textAr, current.textEn)}</p>
        <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 font-display text-sm font-bold text-accent" dir="ltr">
          <Link2 className="h-4 w-4 shrink-0" /> <span className="break-all">{current.url}</span>
        </p>
      </div>
      {picked === null ? (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => judge(true)}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white" style={{ background: "var(--good)" }}>
            <ShieldCheck className="h-5 w-5" /> {L(lang, "آمنة", "Safe")}
          </button>
          <button type="button" onClick={() => judge(false)}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white" style={{ background: "var(--bad)" }}>
            <ShieldAlert className="h-5 w-5" /> {L(lang, "مشبوهة", "Suspicious")}
          </button>
        </div>
      ) : (
        <div className="pop-in mt-3">
          <p className="flex items-center gap-1.5 font-display font-bold" style={{ color: wasRight ? "var(--good)" : "var(--bad)" }} role="status">
            {wasRight ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
            {wasRight
              ? L(lang, "حكم صح!", "Right call!")
              : current.safe
                ? L(lang, "دي كانت آمنة فعلًا.", "That one was actually safe.")
                : L(lang, "دي كانت مشبوهة فعلًا.", "That one was actually suspicious.")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, current.whyAr, current.whyEn)}</p>
          <button type="button" onClick={next}
            className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
            {idx + 1 >= order.length ? L(lang, "النتيجة", "See the result") : L(lang, "الرسالة اللي بعدها", "Next message")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Scenarios
// ------------------------------------------------------------------
function Scenarios({ lang, doneCount, onAnswered }: { lang: Lang; doneCount: number; onAnswered: (total: number) => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const answer = (s: Scenario, i: number) => {
    if (answers[s.id] !== undefined) return;
    const next = { ...answers, [s.id]: i };
    setAnswers(next);
    onAnswered(Object.keys(next).length);
  };
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Lightbulb className="h-5 w-5 text-accent" />
        {L(lang, "مواقف: هتعمل إيه؟", "Situations: What Would You Do?")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, SCENARIOS.length)}</span>
      </h2>
      <div className="mt-3 flex flex-col gap-3">
        {SCENARIOS.map((s, si) => {
          const picked = answers[s.id];
          return (
            <article key={s.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <p className="text-sm font-bold leading-relaxed text-ink">
                <span className="text-accent">{fmtNum(lang, si + 1)}. </span>{L(lang, s.textAr, s.textEn)}
              </p>
              <div className="mt-2.5 flex flex-col gap-2">
                {(lang === "ar" ? s.optionsAr : s.optionsEn).map((opt, i) => {
                  const isPicked = picked === i;
                  const isAnswer = s.answer === i;
                  const revealed = picked !== undefined;
                  return (
                    <button key={i} type="button" disabled={revealed} onClick={() => answer(s, i)}
                      aria-label={opt}
                      className="min-h-11 rounded-xl border-2 px-3 py-2 text-start text-sm font-bold transition disabled:opacity-100"
                      style={{
                        borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                        background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--surface)",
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
              {picked !== undefined && (
                <p className="pop-in mt-2 text-sm leading-relaxed text-dim" role="status">{L(lang, s.whyAr, s.whyEn)}</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "cyber").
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "cyber", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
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
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — and every correct answer earns 2 real points on your account.")}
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
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt} dir={/^[A-Za-z0-9]/.test(opt) ? "ltr" : undefined}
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
export function CyberSafetyScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<CyberStore>(() => loadStore());
  const [openLesson, setOpenLesson] = useState<string | null>(null);

  const update = (patch: Partial<CyberStore>) => {
    setStore((prev) => {
      const next = { ...prev, ...patch };
      const complete =
        next.lessons.length >= LESSONS.length && next.pwStrong &&
        next.linkBest > 0 && next.scenariosDone >= SCENARIOS.length && next.quizBest >= 5;
      next.guardian = complete;
      saveStore(next);
      return next;
    });
  };

  const milestones = [
    store.lessons.length >= LESSONS.length,
    store.pwStrong,
    store.linkBest > 0,
    store.scenariosDone >= SCENARIOS.length,
    store.quizBest >= 5,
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
          <ShieldCheck className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "الأمن السيبراني للأطفال", "Cyber Safety for Kids")}</span>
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
            {L(lang, "الإنترنت مكان رائع للتعلم واللعب — وأمانك فيه مهارة بتتعلمها زي أي مهارة. هنا هتتعلم تحمي حساباتك ومعلوماتك: كلمات مرور قوية، صيد الروابط المشبوهة، التعامل مع الغرباء والأذونات والتنمر — بدروس قصيرة وألعاب ومواقف حقيقية واختبار ختامي بنقاط حقيقية. خلّص الخمس محطات واكسب شارة «حارس الإنترنت».",
              "The internet is a wonderful place to learn and play — and staying safe on it is a skill you learn like any other. Here you'll learn to protect your accounts and your information: strong passwords, hunting suspicious links, dealing with strangers, permissions and bullying — with short lessons, games, real-life situations and a final quiz for real points. Finish all five stations to earn the “Internet Guardian” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.guardian
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة حارس الإنترنت — كسبتها!", "Internet Guardian badge — earned!")}</>
                  : <><ShieldCheck className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة حارس الإنترنت", "Your road to the Internet Guardian badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة حارس الإنترنت", "Internet Guardian badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.guardian ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `الدروس: ${fmtNum(lang, store.lessons.length)}/${fmtNum(lang, LESSONS.length)} · كلمة قوية في المختبر: ${store.pwStrong ? "تم" : "لسه"} · أحسن صيد روابط: ${fmtNum(lang, store.linkBest)}/${fmtNum(lang, LINK_CASES.length)} · المواقف: ${fmtNum(lang, store.scenariosDone)}/${fmtNum(lang, SCENARIOS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر)`,
                `Lessons: ${store.lessons.length}/${LESSONS.length} · a strong password in the lab: ${store.pwStrong ? "done" : "not yet"} · best link hunt: ${store.linkBest}/${LINK_CASES.length} · situations: ${store.scenariosDone}/${SCENARIOS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more)`)}
            </p>
          </div>
        </section>

        {/* Lessons */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "دروس الحماية الستة", "The Six Safety Lessons")}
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

        <PasswordLab lang={lang} onStrong={() => { if (!store.pwStrong) update({ pwStrong: true }); }} />

        <LinkHunter lang={lang} onFinished={(correct) => update({ linkBest: Math.max(store.linkBest, correct) })} />

        <Scenarios lang={lang} doneCount={store.scenariosDone}
          onAnswered={(total) => update({ scenariosDone: Math.max(store.scenariosDone, total) })} />

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => update({ quizBest: Math.max(store.quizBest, correct) })} />
      </div>
    </main>
  );
}
