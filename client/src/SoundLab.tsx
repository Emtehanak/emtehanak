// مختبر الصوت والموجات المتقدم — the ADVANCED sound & waves lab
// (queue #9 of 14, 2026-12-06).
//
// An interactive acoustics lab in four experiment stations, a
// challenges & learn-cards station and a points-paying final quiz:
//  1) منضدة الموجات — the original wave bench: steer a real tone's
//     frequency (pitch), amplitude (loudness, with an approximate
//     decibel readout) and waveform (sine / triangle / square /
//     sawtooth), watch it draw itself on an oscilloscope and hear
//     it live through the Web Audio API, with the nearest musical
//     note, the wavelength and the period, a human hearing-range
//     strip (infrasound → ultrasound) and the match-the-golden-wave
//     challenge.
//  2) الأوتار المهتزة — a vibrating string on the real string law
//     f = (1/2L)·√(T/μ): set the length, the tension and the
//     string's thickness (linear density), watch the standing wave
//     and its harmonics (nodes and loops), and pluck it to hear the
//     exact note the physics predicts.
//  3) الصدى — clap toward a wall at a distance you choose and
//     hear the echo come back after the true round-trip time
//     t = 2d ÷ 343, the same trick bats and sonar use to measure
//     the world.
//  4) تأثير دوبلر — a siren source speeds past you: approaching,
//     its waves bunch up and the heard pitch rises
//     f′ = f·v/(v−vₛ); receding, they stretch and it falls —
//     played as one real gliding pass-by.
//  5) التحديات وبطاقات التعلّم — six hands-on challenges measured
//     against the stations' own models (match 3 golden waves, try
//     all 4 waveforms, tune the string to A 440, hear echoes from
//     3 distances, push the Doppler approach shift to +18%, play
//     5 different string notes) and six learn cards.
//  6) الاختبار الختامي — eight curriculum questions paying real
//     points through recordChallengeResult (kind "soundwaves").
// Progress persists on the device (localStorage key soundlab.v2,
// migrated from the original lab's v1 best-score record); finishing
// every station (6/6 challenges, 6/6 cards, quiz best ≥ 6/8) earns
// the Sound & Waves Expert badge. All sounds are synthesised on
// the device; nothing is fetched.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Activity, AudioLines, BadgeCheck, BookOpen, Car, Check, ChevronLeft, ChevronRight,
Ear, Gauge, Guitar, Hand, Lightbulb, ListChecks, Moon, Music, Play, RotateCcw,
Ruler, Sparkles, Square, Sun, Target, Timer, Trophy, Volume2, VolumeX, Waves, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(n);

const SPEED = 343; // speed of sound in air, m/s

// ------------------------------------------------------------------
// Waveforms
// ------------------------------------------------------------------
type WaveType = "sine" | "triangle" | "square" | "sawtooth";

interface WaveDef {
  id: WaveType;
  nameAr: string; nameEn: string;
  soundAr: string; soundEn: string;
}

const WAVES: WaveDef[] = [
  {
    id: "sine",
    nameAr: "جيبية", nameEn: "Sine",
    soundAr: "أنقى وأهدأ صوت — مثل الشوكة الرنانة ونغمة ضبط الآلات الموسيقية.",
    soundEn: "The purest, calmest tone — like a tuning fork or an instrument-tuning note.",
  },
  {
    id: "triangle",
    nameAr: "مثلثة", nameEn: "Triangle",
    soundAr: "ناعمة لكن أغنى من الجيبية قليلًا — قريبة من صوت الناي الهادئ.",
    soundEn: "Soft but a little richer than the sine — close to a gentle flute.",
  },
  {
    id: "square",
    nameAr: "مربعة", nameEn: "Square",
    soundAr: "قوية ومجوّفة — صوت ألعاب الفيديو القديمة وأجهزة الإنذار.",
    soundEn: "Strong and hollow — the sound of old video games and alarms.",
  },
  {
    id: "sawtooth",
    nameAr: "منشارية", nameEn: "Sawtooth",
    soundAr: "أغنى وأحدّ الأصوات، مليانة توافقيات — قريبة من الآلات الوترية والنحاسية إلكترونيًا.",
    soundEn: "The richest, sharpest tone, full of harmonics — close to electronic strings and brass.",
  },
];

// One point of a waveform at phase ph (radians), returned in -1..1.
function waveY(type: WaveType, ph: number): number {
  const s = Math.sin(ph);
  switch (type) {
    case "sine": return s;
    case "triangle": return (2 / Math.PI) * Math.asin(s);
    case "square": return s >= 0 ? 0.8 : -0.8;
    case "sawtooth": {
      const cyc = ph / (2 * Math.PI);
      const frac = cyc - Math.floor(cyc);
      return 2 * frac - 1;
    }
  }
}

// Build an SVG path for a wave across a 360-wide scope.
function wavePath(type: WaveType, cycles: number, ampPx: number, phase: number): string {
  const mid = 95;
  let d = "";
  for (let x = 0; x <= 360; x += 3) {
    const ph = phase + (x / 360) * cycles * 2 * Math.PI;
    const y = mid - waveY(type, ph) * ampPx;
    d += `${x === 0 ? "M" : "L"} ${x} ${y.toFixed(1)} `;
  }
  return d;
}

// A tiny 48×24 version of a waveform for the shape-picker chips.
function miniWavePath(type: WaveType): string {
  let d = "";
  for (let x = 0; x <= 48; x += 2) {
    const ph = (x / 48) * 2 * 2 * Math.PI;
    const y = 12 - waveY(type, ph) * 9;
    d += `${x === 0 ? "M" : "L"} ${x} ${y.toFixed(1)} `;
  }
  return d;
}

// How many full waves the scope shows: grows with the frequency so
// the eye sees "more waves squeezed in = higher pitch".
function cyclesFor(freq: number): number {
  return Math.max(2, Math.min(16, Math.round(2 + Math.log2(freq / 50) * 2.6)));
}

const NOTE_EN = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const NOTE_AR = ["دو", "دو♯", "ري", "ري♯", "مي", "فا", "فا♯", "صول", "صول♯", "لا", "لا♯", "سي"];

function nearestNote(freq: number, lang: Lang): string {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  const names = lang === "ar" ? NOTE_AR : NOTE_EN;
  const name = names[((midi % 12) + 12) % 12] ?? "";
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${lang === "ar" ? "" : " "}${octave}`;
}

const FMIN = 50;
const FMAX = 1200;
const freqOfSlider = (v: number) => Math.round(FMIN * Math.pow(FMAX / FMIN, v / 100));
const sliderOfFreq = (f: number) => Math.round((100 * Math.log(f / FMIN)) / Math.log(FMAX / FMIN));

// An honest educational mapping of the amplitude slider to an
// approximate loudness in decibels (whisper → conversation → loud).
const approxDb = (amp: number) => Math.round(28 + amp * 0.72);

// ------------------------------------------------------------------
// Presets: familiar sounds to jump to
// ------------------------------------------------------------------
interface Preset { freq: number; amp: number; type: WaveType; nameAr: string; nameEn: string }

const PRESETS: Preset[] = [
  { freq: 65, amp: 85, type: "sine", nameAr: "طبل وباص غليظ", nameEn: "Deep drum & bass" },
  { freq: 196, amp: 60, type: "triangle", nameAr: "صوت بشري هادئ", nameEn: "Calm human voice" },
  { freq: 440, amp: 50, type: "sine", nameAr: "نغمة «لا» لضبط الآلات", nameEn: "Note A — tuning pitch" },
  { freq: 1046, amp: 45, type: "sine", nameAr: "صافرة حادة", nameEn: "Sharp whistle" },
];

// ------------------------------------------------------------------
// The vibrating string — f = (1/2L)·√(T/μ)
// ------------------------------------------------------------------
interface StringDef { id: string; mu: number; nameAr: string; nameEn: string }
const STRING_TYPES: StringDef[] = [
  { id: "thin", mu: 0.0012, nameAr: "وتر رفيع", nameEn: "Thin string" },
  { id: "mid", mu: 0.0035, nameAr: "وتر متوسط", nameEn: "Medium string" },
  { id: "thick", mu: 0.008, nameAr: "وتر سميك", nameEn: "Thick string" },
];
function stringFreq(lenCm: number, tension: number, mu: number): number {
  const lenM = lenCm / 100;
  return (1 / (2 * lenM)) * Math.sqrt(tension / mu);
}

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string; icon: typeof Gauge;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  factAr: string; factEn: string;
}
const CARDS: Card[] = [
  {
    id: "freq", icon: Gauge,
    titleAr: "التردد والحدّة", titleEn: "Frequency & pitch",
    bodyAr: "التردد هو عدد الموجات الكاملة في الثانية الواحدة، ووحدته الهرتز (Hz). كل ما التردد زاد، اتضغطت الموجات جنب بعضها وبقى الصوت أحدّ وأرفع — وكل ما قلّ بقى الصوت أغلظ وأعمق. والزمن الدوري (زمن الموجة الواحدة) هو مقلوب التردد: T = 1/f.",
    bodyEn: "Frequency is the number of complete waves per second, measured in hertz (Hz). The higher the frequency, the more the waves squeeze together and the higher the pitch — the lower it is, the deeper the sound. The period (one wave's time) is its reciprocal: T = 1/f.",
    factAr: "صوت الرجل البالغ تردده الأساسي حوالي ١٠٠–١٥٠ هرتز، وصوت الطفل قد يصل إلى ٣٠٠ هرتز — عشان كده صوت الأطفال أرفع.",
    factEn: "An adult man's voice has a basic frequency of about 100–150 Hz, while a child's can reach 300 Hz — that is why children's voices sound higher.",
  },
  {
    id: "amp", icon: Volume2,
    titleAr: "السعة وعلوّ الصوت", titleEn: "Amplitude & loudness",
    bodyAr: "السعة هي ارتفاع الموجة عن خط الوسط — مقدار اهتزاز جزيئات الهواء. كل ما السعة كبرت وصلت طاقة أكبر لأذنك وبقى الصوت أعلى، وتتقاس الشدة بالديسيبل (dB). السعة لا تغيّر الحدّة أبدًا: تقدر تصفّر بصوت واطي أو عالي بنفس النغمة.",
    bodyEn: "Amplitude is the wave's height from the middle line — how far the air particles swing. The bigger the amplitude, the more energy reaches your ear and the louder the sound, whose intensity is measured in decibels (dB). Amplitude never changes the pitch: you can whistle the same note quietly or loudly.",
    factAr: "الهمس حوالي ٢٠–٣٠ ديسيبل، والمحادثة العادية حوالي ٦٠، أما الصوت فوق ٨٥ ديسيبل لفترة طويلة فيضرّ السمع — عشان كده المختبر بيبدأ دايمًا بصوت واطي.",
    factEn: "A whisper is about 20–30 decibels, normal conversation about 60, and sound above 85 decibels for a long time damages hearing — which is why this lab always starts quietly.",
  },
  {
    id: "timbre", icon: Waves,
    titleAr: "شكل الموجة وطابع الصوت", titleEn: "Waveform & timbre",
    bodyAr: "نفس النغمة وبنفس العلو ممكن تطلع من بيانو أو كمان أو صوتك — والفرق هو شكل الموجة، واسمه «طابع الصوت» أو الجرس. الموجة الجيبية نقية لأنها تردد واحد، وباقي الأشكال خليط من التردد الأساسي وتوافقيات فوقه.",
    bodyEn: "The same note at the same loudness can come from a piano, a violin or your voice — the difference is the wave's shape, called timbre. A sine wave is pure because it is a single frequency; the other shapes mix the basic frequency with harmonics above it.",
    factAr: "أذنك بتتعرف على صوت صاحبك في التليفون من طابع صوته مش من حدّته — الطابع بصمة كل مصدر صوت.",
    factEn: "Your ear recognises a friend's voice on the phone by its timbre, not its pitch — timbre is every sound source's fingerprint.",
  },
  {
    id: "string", icon: Guitar,
    titleAr: "الأوتار المهتزة — قانون الوتر", titleEn: "Vibrating strings — the string law",
    bodyAr: "تردد الوتر المشدود بيتبع قانونًا واحدًا: f = (1/2L)·√(T/μ) — بيزيد مع شدّ الوتر (T)، وبيقل مع طوله (L) ومع سمكه وكثافته الخطية (μ). عشان كده أوتار الجيتار الرفيعة القصيرة المشدودة بتعزف نغمات حادة، والسميكة الطويلة بتعزف الغليظة، وضابط الآلات بيشدّ أو يرخي لحد ما يوصل للنغمة المطلوبة.",
    bodyEn: "A stretched string's frequency follows one law: f = (1/2L)·√(T/μ) — it rises with the tension (T) and falls with the length (L) and with the thickness, the linear density (μ). That is why a guitar's thin, short, tight strings play high notes and its thick, long ones the deep notes, and why tuners tighten or loosen to land on the wanted note.",
    factAr: "مضاعفة شدّ الوتر لا تضاعف تردده — التردد بيزيد بجذر الشد بس: شدّ ×٤ = تردد ×٢ بالضبط.",
    factEn: "Doubling a string's tension does not double its frequency — frequency grows with the square root of tension: tension ×4 = frequency ×2 exactly.",
  },
  {
    id: "echo", icon: Ear,
    titleAr: "الصدى والسونار", titleEn: "Echo & sonar",
    bodyAr: "الصوت لما يخبط في سطح صلب بيرتد — ده الصدى. الصوت بيروح ويرجع، فمسافة الحائط = سرعة الصوت × زمن الرجوع ÷ ٢. الخفافيش والدلافين بيقيسوا بيها العالم حوالينهم (تحديد الموقع بالصدى)، والسفن بتقيس عمق البحر بالسونار، والأطباء بيصوروا الجسم من جوه بالموجات فوق الصوتية.",
    bodyEn: "When sound hits a hard surface it bounces back — that is the echo. The sound goes and returns, so the wall's distance = the speed of sound × the return time ÷ 2. Bats and dolphins measure the world around them this way (echolocation), ships measure the sea's depth with sonar, and doctors image the body from inside with ultrasound.",
    factAr: "عشان تسمع صدى منفصل عن صوتك لازم الحائط يبعد ١٧ متر على الأقل — أقل من كده الرجوع بييجي أسرع من عُشر ثانية وبيلزق في الصوت الأصلي.",
    factEn: "To hear an echo separate from your own voice the wall must be at least 17 metres away — any closer and the return comes faster than a tenth of a second and sticks to the original sound.",
  },
  {
    id: "doppler", icon: Car,
    titleAr: "تأثير دوبلر", titleEn: "The Doppler effect",
    bodyAr: "لما مصدر الصوت يتحرك ناحيتك، كل موجة جديدة بتطلع من نقطة أقرب لك، فالموجات بتتضغط والطول الموجي يقصر والتردد اللي بتسمعه يعلى: f′ = f·v/(v−vₛ). ولما يبعد عنك بيحصل العكس وبتسمعه أغلظ. عشان كده صفارة الإسعاف بتعلى وهي جاية وبتنزل وهي ماشية — ورادار السرعة وقياس حركة النجوم بيستخدموا نفس الفكرة.",
    bodyEn: "When a sound source moves toward you, each new wave leaves from a point closer to you, so the waves bunch up, the wavelength shortens and the frequency you hear rises: f′ = f·v/(v−vₛ). Moving away does the opposite and you hear it deeper. That is why an ambulance siren climbs as it comes and drops as it leaves — and speed radar and measuring the stars' motion use the same idea.",
    factAr: "الطيارات اللي بتكسر حاجز الصوت (أسرع من ٣٤٣ م/ث) بتضغط الموجات قدامها لدرجة إنها بتتكوم في مخروط واحد — وده سبب «فرقعة» كسر حاجز الصوت.",
    factEn: "Planes breaking the sound barrier (faster than 343 m/s) compress the waves ahead of them until they pile into a single cone — the cause of the sonic boom.",
  },
];

// ------------------------------------------------------------------
// Challenges — every threshold is reachable in the stations above,
// measured against the stations' own models: golden-wave matches
// and waveform picks happen on the bench; A440 sits inside the
// string model's range (e.g. thin string, L ≈ 26 cm, T = 80 N →
// ≈ 427 Hz, and L = 25 cm → ≈ 444 Hz, so ±10 Hz is reachable);
// echo distances are free slider choices; the Doppler approach
// ratio f′/f = 343/(343−vₛ) reaches 1.212 at the 60 m/s slider max,
// above the 1.18 challenge line (vₛ ≈ 53 m/s); and the string's
// note range spans many octaves for the 5-note challenge.
// ------------------------------------------------------------------
const CHALLENGES: { id: string; titleAr: string; titleEn: string }[] = [
  { id: "c1", titleAr: "أذن ذهبية: طابِق الموجة الذهبية ٣ مرات", titleEn: "Golden ear: match the golden wave 3 times" },
  { id: "c2", titleAr: "مستكشف الأشكال: جرّب أشكال الموجات الأربعة كلها", titleEn: "Shape explorer: try all four waveforms" },
  { id: "c3", titleAr: "ضابط الأوتار: اعزف نغمة «لا» ٤٤٠ هرتز على الوتر (بهامش ±١٠)", titleEn: "String tuner: play note A 440 Hz on the string (±10)" },
  { id: "c4", titleAr: "صياد الصدى: اسمع الصدى من ٣ مسافات مختلفة", titleEn: "Echo hunter: hear the echo from 3 different distances" },
  { id: "c5", titleAr: "مطارد دوبلر: ارفع التردد المسموع ١٨٪ على الأقل والمصدر بيقرّب", titleEn: "Doppler chaser: raise the heard frequency by at least 18% on approach" },
  { id: "c6", titleAr: "عازف: اعزف ٥ نغمات مختلفة على الأوتار", titleEn: "Player: play 5 different notes on the strings" },
];

function challengesOf(s: SoundStore): string[] {
  const done: string[] = [];
  if (s.matches >= 3) done.push("c1");
  if (s.wavesTried.length >= WAVES.length) done.push("c2");
  if (s.hitA440) done.push("c3");
  if (s.echoDistances.length >= 3) done.push("c4");
  if (s.dopplerBest >= 1.18) done.push("c5");
  if (s.stringNotes.length >= 5) done.push("c6");
  return done;
}

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "إيه اللي بيحدد حدّة الصوت — غليظ ولا رفيع؟",
    qEn: "What decides a sound's pitch — deep or high?",
    optsAr: ["سعة الموجة", "تردد الموجة", "شكل الموجة", "سرعة الصوت"],
    optsEn: ["The wave's amplitude", "The wave's frequency", "The wave's shape", "The speed of sound"],
    answer: 1,
    whyAr: "التردد هو عدد الموجات في الثانية: تردد أكبر = صوت أحدّ وأرفع، وتردد أصغر = صوت أغلظ.",
    whyEn: "Frequency is the number of waves per second: a higher frequency means a higher pitch, a lower one a deeper sound.",
  },
  {
    qAr: "لو زوّدنا سعة الموجة بس، الصوت هيبقى…",
    qEn: "If we only raise the wave's amplitude, the sound becomes…",
    optsAr: ["أحدّ", "أغلظ", "أعلى (أقوى)", "أسرع"],
    optsEn: ["Higher", "Deeper", "Louder (stronger)", "Faster"],
    answer: 2,
    whyAr: "السعة هي ارتفاع الموجة، وهي المسؤولة عن علوّ الصوت وشدة الطاقة اللي بتوصل للأذن — من غير ما تغيّر النغمة.",
    whyEn: "Amplitude is the wave's height, responsible for loudness and the energy reaching the ear — without changing the note.",
  },
  {
    qAr: "قصّرنا وترًا مشدودًا لنص طوله (نفس الشد والسمك) — نغمته هتبقى…",
    qEn: "We shorten a stretched string to half its length (same tension and thickness) — its note becomes…",
    optsAr: ["النص بالضبط", "الضعف — أحدّ", "نفس النغمة", "أغلظ شوية"],
    optsEn: ["Exactly half", "Double — higher", "The same note", "A little deeper"],
    answer: 1,
    whyAr: "من قانون الوتر f = (1/2L)·√(T/μ): التردد يتناسب عكسيًا مع الطول، فنص الطول يعني ضعف التردد — وده أساس عزف الجيتار لما الصباع بيضغط الوتر ويقصّره.",
    whyEn: "From the string law f = (1/2L)·√(T/μ): frequency is inversely proportional to length, so half the length means double the frequency — the basis of guitar playing, where a finger presses the string and shortens it.",
  },
  {
    qAr: "زوّدنا شدّ الوتر أربع أضعاف — تردده هيبقى…",
    qEn: "We raise a string's tension four times — its frequency becomes…",
    optsAr: ["أربع أضعاف", "الضعف", "نفس التردد", "النص"],
    optsEn: ["Four times", "Double", "The same", "Half"],
    answer: 1,
    whyAr: "التردد بيزيد مع الجذر التربيعي للشد: √٤ = ٢، فالشد ×٤ يعني تردد ×٢ بالضبط.",
    whyEn: "Frequency grows with the square root of tension: √4 = 2, so tension ×4 means frequency ×2 exactly.",
  },
  {
    qAr: "وتران بنفس الطول والشد، واحد رفيع وواحد سميك — أنهي نغمته أغلظ؟",
    qEn: "Two strings of the same length and tension, one thin and one thick — which sounds deeper?",
    optsAr: ["الرفيع", "السميك", "الاتنين زي بعض", "حسب لون الوتر"],
    optsEn: ["The thin one", "The thick one", "Both the same", "It depends on the string's colour"],
    answer: 1,
    whyAr: "الكثافة الخطية μ في مقام قانون الوتر: الوتر الأسمك أتقل في الاهتزاز فبيهتز أبطأ وبيطلع تردد أقل وصوت أغلظ — عشان كده أوتار الباص في الجيتار هي الأسمك.",
    whyEn: "The linear density μ sits in the string law's denominator: the thicker string is heavier to shake, so it vibrates slower, giving a lower frequency and a deeper sound — which is why a guitar's bass strings are the thickest.",
  },
  {
    qAr: "صفّرت وحائط يبعد عنك ١٧١٫٥ متر — الصدى هيرجع بعد قد إيه؟ (سرعة الصوت ٣٤٣ م/ث)",
    qEn: "You whistle at a wall 171.5 metres away — after how long does the echo return? (Speed of sound 343 m/s)",
    optsAr: ["نص ثانية", "ثانية واحدة", "ثانيتين", "أربع ثوانٍ"],
    optsEn: ["Half a second", "One second", "Two seconds", "Four seconds"],
    answer: 1,
    whyAr: "الصوت بيروح ويرجع: المسافة الكلية ٢ × ١٧١٫٥ = ٣٤٣ متر، وبسرعة ٣٤٣ م/ث يبقى الزمن ثانية واحدة بالضبط.",
    whyEn: "The sound goes and returns: the total distance is 2 × 171.5 = 343 metres, and at 343 m/s the time is exactly one second.",
  },
  {
    qAr: "عربية إسعاف بتقرّب منك بسرعة وصفارتها شغالة — التردد اللي بتسمعه بيكون…",
    qEn: "An ambulance speeds toward you with its siren on — the frequency you hear is…",
    optsAr: ["أقل من تردد الصفارة الحقيقي", "أعلى من تردد الصفارة الحقيقي", "نفس التردد بالضبط", "بيتغير حسب لون العربية"],
    optsEn: ["Lower than the siren's real frequency", "Higher than the siren's real frequency", "Exactly the same frequency", "It depends on the car's colour"],
    answer: 1,
    whyAr: "ده تأثير دوبلر: المصدر وهو بيقرّب بيضغط الموجات قدامه فالطول الموجي يقصر والتردد المسموع يعلى — ولما يبعد بتنعكس الآية.",
    whyEn: "That is the Doppler effect: as the source approaches it compresses the waves ahead of it, so the wavelength shortens and the heard frequency rises — and the reverse happens as it leaves.",
  },
  {
    qAr: "الأصوات اللي ترددها أعلى من ٢٠٬٠٠٠ هرتز والإنسان ما يسمعهاش اسمها…",
    qEn: "Sounds above 20,000 Hz that humans cannot hear are called…",
    optsAr: ["تحت صوتية", "فوق صوتية", "موجات راديو", "صدى"],
    optsEn: ["Infrasound", "Ultrasound", "Radio waves", "Echoes"],
    answer: 1,
    whyAr: "فوق ٢٠٬٠٠٠ هرتز دي الموجات فوق الصوتية — بتسمعها الخفافيش والدلافين، وبيستخدمها الأطباء في السونار. وتحت ٢٠ هرتز اسمها تحت صوتية.",
    whyEn: "Above 20,000 Hz lies ultrasound — heard by bats and dolphins and used by doctors in sonar scans. Below 20 Hz is called infrasound.",
  },
];

// ------------------------------------------------------------------
// Persistence — progress on the device (v2 store; the original
// lab's v1 record held only the best match-game score, which
// migrates forward into matchBest on first load).
// ------------------------------------------------------------------
const STORE_KEY = "soundlab.v2";
const LEGACY_BEST_KEY = "emtehanak-soundlab-best-v1";
interface SoundStore {
  bestQuiz: number; matches: number; matchBest: number; matchScore: number;
  wavesTried: WaveType[]; stringPlays: number; stringNotes: string[];
  hitA440: boolean; echoDistances: number[]; dopplerBest: number;
  cardsRead: string[]; master: boolean;
}
const EMPTY_STORE: SoundStore = {
  bestQuiz: 0, matches: 0, matchBest: 0, matchScore: 0,
  wavesTried: [], stringPlays: 0, stringNotes: [],
  hitA440: false, echoDistances: [], dopplerBest: 0,
  cardsRead: [], master: false,
};
function withMaster(s: SoundStore): SoundStore {
  return {
    ...s,
    master: challengesOf(s).length >= CHALLENGES.length
      && s.cardsRead.length >= CARDS.length
      && s.bestQuiz >= 6,
  };
}
function loadStore(): SoundStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SoundStore>;
      return withMaster({
        bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
        matches: typeof p.matches === "number" ? p.matches : 0,
        matchBest: typeof p.matchBest === "number" ? p.matchBest : 0,
        matchScore: typeof p.matchScore === "number" ? p.matchScore : 0,
        wavesTried: Array.isArray(p.wavesTried) ? p.wavesTried.filter((x): x is WaveType => typeof x === "string" && WAVES.some((w) => w.id === x)) : [],
        stringPlays: typeof p.stringPlays === "number" ? p.stringPlays : 0,
        stringNotes: Array.isArray(p.stringNotes) ? p.stringNotes.filter((x): x is string => typeof x === "string") : [],
        hitA440: p.hitA440 === true,
        echoDistances: Array.isArray(p.echoDistances) ? p.echoDistances.filter((x): x is number => typeof x === "number") : [],
        dopplerBest: typeof p.dopplerBest === "number" ? p.dopplerBest : 0,
        cardsRead: Array.isArray(p.cardsRead) ? p.cardsRead.filter((x): x is string => typeof x === "string") : [],
        master: p.master === true,
      });
    }
    // First v2 load: carry the original lab's best match score over.
    const legacy = Number(localStorage.getItem(LEGACY_BEST_KEY) ?? 0);
    return withMaster({
      ...EMPTY_STORE,
      matchBest: Number.isFinite(legacy) && legacy > 0 ? Math.floor(legacy) : 0,
    });
  } catch { /* private mode */ }
  return { ...EMPTY_STORE };
}
function saveStore(v: SoundStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode */ }
}

// Challenge targets for the golden-wave match game.
const TARGET_FREQS = [80, 130, 220, 330, 520, 760, 1050];
const TARGET_AMPS = [30, 45, 60, 75, 90];
const TARGET_TYPES: WaveType[] = ["sine", "triangle", "square", "sawtooth"];

type TabId = "bench" | "strings" | "echo" | "doppler" | "learn" | "quiz";

export function SoundLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<TabId>("bench");
  const [best, setBest] = useState<SoundStore>(loadStore);
  const bump = (patch: Partial<SoundStore> | ((prev: SoundStore) => Partial<SoundStore>)) => setBest((prev) => {
    const p = typeof patch === "function" ? patch(prev) : patch;
    const next = withMaster({ ...prev, ...p });
    saveStore(next);
    return next;
  });

  // --- shared audio context ---------------------------------------
  const actxRef = useRef<AudioContext | null>(null);
  const [audioOk, setAudioOk] = useState(true);
  const ensureCtx = (): AudioContext | null => {
    if (actxRef.current) return actxRef.current;
    const AC: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) { setAudioOk(false); return null; }
    const ctx = new AC();
    actxRef.current = ctx;
    return ctx;
  };

  // --- bench tone state --------------------------------------------
  const [fslider, setFslider] = useState(68);
  const freq = freqOfSlider(fslider);
  const [amp, setAmp] = useState(45); // percent
  const [waveType, setWaveType] = useState<WaveType>("sine");
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState(0);
  const phaseRef = useRef(0);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stopSound = () => {
    try { oscRef.current?.stop(); } catch { /* already stopped */ }
    try { oscRef.current?.disconnect(); } catch { /* noop */ }
    try { gainRef.current?.disconnect(); } catch { /* noop */ }
    oscRef.current = null;
    gainRef.current = null;
    setPlaying(false);
  };

  const startSound = () => {
    const ctx = ensureCtx();
    if (!ctx) return;
    stopSound();
    void ctx.resume().catch(() => undefined);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType;
    osc.frequency.value = freq;
    // Cap the real output: full slider = a firm but safe level.
    gain.gain.value = (amp / 100) * 0.22;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    oscRef.current = osc;
    gainRef.current = gain;
    setPlaying(true);
  };

  // Live-follow the controls while the tone is playing.
  useEffect(() => {
    if (!playing) return;
    if (oscRef.current) {
      oscRef.current.type = waveType;
      oscRef.current.frequency.value = freq;
    }
    if (gainRef.current) gainRef.current.gain.value = (amp / 100) * 0.22;
  }, [freq, amp, waveType, playing]);

  // Scope animation: the phase advances with the frequency, so a
  // higher tone visibly races across the screen.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      phaseRef.current += 0.25 + freq / 900;
      setPhase(phaseRef.current);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing, freq]);

  // Never leave a tone running after leaving the bench or the screen.
  useEffect(() => { if (tab !== "bench") stopSound(); }, [tab]);
  useEffect(() => () => {
    try { oscRef.current?.stop(); } catch { /* noop */ }
    if (actxRef.current) void actxRef.current.close().catch(() => undefined);
  }, []);

  const pickWave = (w: WaveType) => {
    setWaveType(w);
    if (!best.wavesTried.includes(w)) {
      bump((prev) => ({ wavesTried: [...prev.wavesTried, w] }));
    }
  };

  // --- bench readouts ----------------------------------------------
  const wavelength = SPEED / freq;
  const wavelengthTxt = wavelength >= 1
    ? `${wavelength.toFixed(2)} ${L(lang, "م", "m")}`
    : `${Math.round(wavelength * 100)} ${L(lang, "سم", "cm")}`;
  const periodMs = (1000 / freq).toFixed(freq >= 200 ? 1 : 0);
  const pitchTxt = freq < 150
    ? L(lang, "غليظ وعميق", "Deep and low")
    : freq < 500
      ? L(lang, "متوسط — زي الكلام", "Medium — like speech")
      : L(lang, "حاد ورفيع", "High and sharp");
  const loudTxt = amp <= 25
    ? L(lang, "هامس", "Whisper-quiet")
    : amp <= 55
      ? L(lang, "هادئ", "Quiet")
      : amp <= 80
        ? L(lang, "واضح وقوي", "Clear and strong")
        : L(lang, "عالي جدًا — خلي بالك من ودنك", "Very loud — mind your ears");

  const cycles = cyclesFor(freq);
  const ampPx = 12 + (amp / 100) * 62;
  const myPath = useMemo(
    () => wavePath(waveType, cycles, ampPx, phase),
    [waveType, cycles, ampPx, phase],
  );

  // --- match-the-wave challenge -------------------------------------
  const [target, setTarget] = useState<{ freq: number; amp: number; type: WaveType } | null>(null);
  const [verdict, setVerdict] = useState<"none" | "win" | "miss">("none");
  const targetIdx = useRef(0);

  const newTarget = () => {
    targetIdx.current += 1;
    const i = targetIdx.current;
    setTarget({
      freq: TARGET_FREQS[(i * 3 + 1) % TARGET_FREQS.length] ?? 220,
      amp: TARGET_AMPS[(i * 2 + 1) % TARGET_AMPS.length] ?? 60,
      type: TARGET_TYPES[i % TARGET_TYPES.length] ?? "sine",
    });
    setVerdict("none");
  };

  const checkMatch = () => {
    if (!target) return;
    const freqOk = Math.abs(freq - target.freq) <= target.freq * 0.1;
    const ampOk = Math.abs(amp - target.amp) <= 12;
    const typeOk = waveType === target.type;
    if (freqOk && ampOk && typeOk) {
      setVerdict("win");
      bump((prev) => {
        const score = prev.matchScore + 100;
        return { matches: prev.matches + 1, matchScore: score, matchBest: Math.max(prev.matchBest, score) };
      });
    } else {
      setVerdict("miss");
    }
  };

  const ghostPath = useMemo(() => {
    if (!target) return "";
    return wavePath(target.type, cyclesFor(target.freq), 12 + (target.amp / 100) * 62, phase);
  }, [target, phase]);

  // Hearing-range strip: log scale 10 Hz .. 40 kHz.
  const hearPos = (() => {
    const lo = Math.log10(10);
    const hi = Math.log10(40000);
    return Math.max(0, Math.min(100, ((Math.log10(freq) - lo) / (hi - lo)) * 100));
  })();

  // --- string station -------------------------------------------------
  const [strLen, setStrLen] = useState(65); // cm
  const [strTension, setStrTension] = useState(80); // N
  const [strType, setStrType] = useState<StringDef>(STRING_TYPES[1]!);
  const [harmonic, setHarmonic] = useState(1);
  const [strPhase, setStrPhase] = useState(0);
  const [plucking, setPlucking] = useState(false);
  const strFreq = stringFreq(strLen, strTension, strType.mu);
  const strPlayFreq = Math.max(35, Math.min(1600, strFreq));
  const modeFreq = strFreq * harmonic;

  // The standing wave keeps breathing gently so nodes/loops read.
  useEffect(() => {
    if (tab !== "strings") return;
    const id = window.setInterval(() => setStrPhase((p) => p + (plucking ? 0.55 : 0.12)), 50);
    return () => window.clearInterval(id);
  }, [tab, plucking]);

  const stringPath = useMemo(() => {
    const x0 = 24, x1 = 336, midY = 78;
    const ampS = plucking ? 30 : 20;
    let d = "";
    for (let x = x0; x <= x1; x += 4) {
      const u = (x - x0) / (x1 - x0);
      const y = midY - Math.sin(harmonic * Math.PI * u) * Math.sin(strPhase) * ampS;
      d += `${x === x0 ? "M" : "L"} ${x} ${y.toFixed(1)} `;
    }
    return d;
  }, [harmonic, strPhase, plucking]);

  const pluck = () => {
    const ctx = ensureCtx();
    if (!ctx) return;
    void ctx.resume().catch(() => undefined);
    const t0 = ctx.currentTime;
    // A pluck: the fundamental plus a softer octave, both decaying.
    for (const [mult, level] of [[1, 0.26], [2, 0.1], [3, 0.045]] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = strPlayFreq * mult;
      gain.gain.setValueAtTime(level, t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.45);
    }
    setPlucking(true);
    window.setTimeout(() => setPlucking(false), 1400);
    const noteName = nearestNote(strFreq, "en");
    bump((prev) => ({
      stringPlays: prev.stringPlays + 1,
      stringNotes: prev.stringNotes.includes(noteName) ? prev.stringNotes : [...prev.stringNotes, noteName],
      hitA440: prev.hitA440 || Math.abs(strFreq - 440) <= 10,
    }));
  };

  // --- echo station ---------------------------------------------------
  const [echoDist, setEchoDist] = useState(85); // m
  const echoT = (2 * echoDist) / SPEED;
  const [echoTick, setEchoTick] = useState(-1); // -1 idle; else elapsed seconds of the round trip
  const echoTimer = useRef<number | null>(null);
  useEffect(() => () => { if (echoTimer.current) window.clearInterval(echoTimer.current); }, []);

  const clap = () => {
    const ctx = ensureCtx();
    if (!ctx) return;
    void ctx.resume().catch(() => undefined);
    const t0 = ctx.currentTime + 0.03;
    // One clap = a short filtered noise burst; the echoes are the
    // same burst replayed at the true round-trip delays, decaying.
    const burst = (at: number, level: number) => {
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1700;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.value = level;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(at);
    };
    burst(t0, 0.5);
    burst(t0 + echoT, 0.3);
    if (echoT * 2 <= 4.5) burst(t0 + echoT * 2, 0.15);
    // Visual pulse: tick in 50 ms steps over the round trip.
    if (echoTimer.current) window.clearInterval(echoTimer.current);
    setEchoTick(0);
    echoTimer.current = window.setInterval(() => {
      setEchoTick((tk) => {
        const next = tk + 0.05;
        if (next >= echoT) {
          if (echoTimer.current) window.clearInterval(echoTimer.current);
          return echoT;
        }
        return next;
      });
    }, 50);
    const bucket = Math.round(echoDist / 10);
    if (!best.echoDistances.includes(bucket)) {
      bump((prev) => ({ echoDistances: [...prev.echoDistances, bucket] }));
    }
  };
  // Pulse position along the scene: out to the wall, then back.
  const echoFrac = echoTick < 0 ? 0 : Math.min(1, echoTick / echoT);
  const echoOut = echoFrac <= 0.5 ? echoFrac * 2 : 2 - echoFrac * 2; // 0 at person, 1 at wall
  const wallX = 268;
  const personX = 42;
  const pulseX = personX + (wallX - personX) * echoOut;
  const echoDone = echoTick >= echoT && echoTick >= 0;

  // --- Doppler station --------------------------------------------------
  const [dopFreq, setDopFreq] = useState(520); // Hz
  const [dopSpeed, setDopSpeed] = useState(30); // m/s
  const fApp = (dopFreq * SPEED) / (SPEED - dopSpeed);
  const fRec = (dopFreq * SPEED) / (SPEED + dopSpeed);
  const [passing, setPassing] = useState(false);
  const [passTick, setPassTick] = useState(0); // 0..60 ticks of 50ms = 3s
  const passTimer = useRef<number | null>(null);
  useEffect(() => () => { if (passTimer.current) window.clearInterval(passTimer.current); }, []);

  const playTone = (f: number, durSec: number, level = 0.16) => {
    const ctx = ensureCtx();
    if (!ctx) return;
    void ctx.resume().catch(() => undefined);
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(level, t0 + 0.06);
    gain.gain.setValueAtTime(level, t0 + Math.max(0.06, durSec - 0.12));
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + durSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durSec + 0.05);
  };

  const passBy = () => {
    const ctx = ensureCtx();
    if (!ctx || passing) return;
    void ctx.resume().catch(() => undefined);
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    // One real glide: bunched-up approach pitch, a quick drop as it
    // passes you, then the stretched receding pitch.
    osc.frequency.setValueAtTime(fApp, t0);
    osc.frequency.setValueAtTime(fApp, t0 + 1.25);
    osc.frequency.exponentialRampToValueAtTime(fRec, t0 + 1.75);
    osc.frequency.setValueAtTime(fRec, t0 + 3);
    gain.gain.setValueAtTime(0.05, t0);
    gain.gain.exponentialRampToValueAtTime(0.2, t0 + 1.5);
    gain.gain.exponentialRampToValueAtTime(0.05, t0 + 3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 3.05);
    setPassing(true);
    setPassTick(0);
    if (passTimer.current) window.clearInterval(passTimer.current);
    passTimer.current = window.setInterval(() => {
      setPassTick((tk) => {
        if (tk + 1 >= 60) {
          if (passTimer.current) window.clearInterval(passTimer.current);
          setPassing(false);
          return 60;
        }
        return tk + 1;
      });
    }, 50);
    bump((prev) => ({ dopplerBest: Math.max(prev.dopplerBest, fApp / dopFreq) }));
  };
  const carX = 30 + (passTick / 60) * 300;

  // --- learn cards ------------------------------------------------------
  const [openCard, setOpenCard] = useState<string | null>(null);
  const challengesDone = challengesOf(best);
  const badgeChecks = [
    challengesDone.length >= CHALLENGES.length,
    best.cardsRead.length >= CARDS.length,
    best.bestQuiz >= 6,
  ];
  const progressPct = Math.round((badgeChecks.filter(Boolean).length / badgeChecks.length) * 100);

  // --- quiz — the final quiz pays real points (kind "soundwaves") -------
  const queryClient = useQueryClient();
  const [qIdx, setQIdx] = useState(0);
  const [qPicked, setQPicked] = useState<number | null>(null);
  const [qScore, setQScore] = useState(0);
  const [qDone, setQDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  // Quiz duration is a ticking seconds counter (the sibling labs'
  // pattern): it counts the seconds the quiz tab is actually open,
  // which the server's ≥10-second anti-farming floor is checked
  // against — a Date.now() wall-clock difference proved unreliable
  // in embedded webviews with frozen/skewed page clocks.
  const quizElapsedRef = useRef(0);
  useEffect(() => {
    if (tab !== "quiz" || qDone) return;
    const id = setInterval(() => { quizElapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [tab, qDone]);
  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "soundwaves", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });
  const quizQ = QUIZ[qIdx]!;
  const answerQuiz = (i: number) => {
    if (qPicked !== null) return;
    setQPicked(i);
    if (i === quizQ.answer) setQScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (qIdx + 1 >= QUIZ.length) {
      setQDone(true);
      bump((prev) => ({ bestQuiz: Math.max(prev.bestQuiz, qScore) }));
      const dur = Math.max(1, quizElapsedRef.current);
      if (token && qScore > 0) recordM.mutate({ correct: qScore, durationSec: dur });
    } else {
      setQIdx(qIdx + 1);
      setQPicked(null);
    }
  };
  const restartQuiz = () => {
    setQIdx(0); setQPicked(null); setQScore(0); setQDone(false); setAwarded(null);
    quizElapsedRef.current = 0;
  };

  const tabs: { id: TabId; icon: typeof Waves; ar: string; en: string }[] = [
    { id: "bench", icon: Waves, ar: "منضدة الموجات", en: "Wave Bench" },
    { id: "strings", icon: Guitar, ar: "الأوتار", en: "Strings" },
    { id: "echo", icon: Ear, ar: "الصدى", en: "Echo" },
    { id: "doppler", icon: Car, ar: "دوبلر", en: "Doppler" },
    { id: "learn", icon: ListChecks, ar: "التحديات والبطاقات", en: "Challenges & Cards" },
    { id: "quiz", icon: BookOpen, ar: "اختبار", en: "Quiz" },
  ];

  const sliderRow = (
    id: string, label: string, value: string, min: number, max: number, step: number,
    val: number, set: (n: number) => void, lo: string, hi: string,
  ) => (
    <div>
      <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor={id}>
        <span>{label}</span>
        <span className="text-dim" dir="ltr">{value}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={val}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" aria-label={label} />
      <div className="flex justify-between text-[11px] font-bold text-dim"><span>{lo}</span><span>{hi}</span></div>
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => { stopSound(); onClose(); }} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <AudioLines className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الصوت والموجات المتقدم", "Advanced Sound & Waves Lab")}</span>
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
            "كل صوت في الدنيا هو موجة اهتزاز بتنتقل في الهواء. في المختبر المتقدم ده هتصنع الموجة بنفسك على منضدة المذبذب (التردد والسعة والشكل)، وبعدين تعزف على وتر حقيقي بقانون الأوتار، وتقيس العالم بالصدى زي الخفافيش والسونار، وتسمع تأثير دوبلر وهو بيضغط الموجات ويمدّدها — وبعدين ستة تحديات عملية وست بطاقات تعلّم واختبار ختامي من ٨ أسئلة بنقاط حقيقية. خلّص كل المحطات واكسب شارة «خبير الصوت والموجات».",
            "Every sound in the world is a vibration wave travelling through the air. In this advanced lab you will build the wave yourself on the oscillator bench (frequency, amplitude and shape), then play a real string by the string law, measure the world by echo like bats and sonar, and hear the Doppler effect bunch waves up and stretch them out — then six hands-on challenges, six learn cards and an 8-question final quiz paying real points. Finish every station and earn the “Sound & Waves Expert” badge.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Target className="h-4 w-4" /> {L(lang, `${num(best.matches, lang)} مطابقة ذهبية`, `${best.matches} golden matches`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Guitar className="h-4 w-4" /> {L(lang, `${num(best.stringPlays, lang)} عزفة وتر`, `${best.stringPlays} string plucks`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <ListChecks className="h-4 w-4" /> {L(lang, `التحديات: ${num(challengesDone.length, lang)}/${num(CHALLENGES.length, lang)}`, `Challenges: ${challengesDone.length}/${CHALLENGES.length}`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Trophy className="h-4 w-4" /> {L(lang, `أحسن اختبار: ${num(best.bestQuiz, lang)}/${num(QUIZ.length, lang)}`, `Best quiz: ${best.bestQuiz}/${QUIZ.length}`)}
          </span>
        </p>
      </div>

      {/* ---- station tabs ---- */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label={L(lang, "محطات المختبر", "Lab stations")}>
        {tabs.map((tb) => {
          const on = tab === tb.id;
          return (
            <button key={tb.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(tb.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition active:scale-[0.98]"
              style={on
                ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}>
              <tb.icon className="h-4 w-4" /> {L(lang, tb.ar, tb.en)}
            </button>
          );
        })}
      </div>

      {!audioOk && (
        <p className="mb-4 rounded-2xl bg-badsoft px-3 py-2 text-xs leading-relaxed text-bad">
          {L(lang, "المتصفح ده مش بيدعم تشغيل الصوت، لكن تقدر تكمل تجارب الرسم والتحكم في الموجات والأوتار عادي.",
            "This browser cannot play audio, but you can still experiment with drawing and steering the waves and strings.")}
        </p>
      )}

      {/* ================= 1) WAVE BENCH ================= */}
      {tab === "bench" && (
        <div role="tabpanel">
          <section aria-label={L(lang, "شاشة رسم الموجة الصوتية", "Sound wave oscilloscope")}
            className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
            <div className="relative">
              <svg viewBox="0 0 360 190" className="block w-full" role="img"
                aria-label={L(lang, `موجة صوتية بتردد ${freq} هرتز`, `A sound wave at ${freq} hertz`)}>
                <rect x="0" y="0" width="360" height="190" fill="var(--accent-soft)" opacity="0.45" />
                {[47.5, 95, 142.5].map((y) => (
                  <line key={`h${y}`} x1="0" y1={y} x2="360" y2={y} stroke="var(--border)" strokeWidth="1" opacity="0.8" />
                ))}
                {[60, 120, 180, 240, 300].map((x) => (
                  <line key={`v${x}`} x1={x} y1="0" x2={x} y2="190" stroke="var(--border)" strokeWidth="1" opacity="0.55" />
                ))}
                <line x1="0" y1="95" x2="360" y2="95" stroke="var(--dim)" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.7" />
                <line x1="0" y1={95 - ampPx} x2="360" y2={95 - ampPx} stroke="var(--gold)" strokeWidth="1" strokeDasharray="3 4" opacity="0.8" />
                <line x1="0" y1={95 + ampPx} x2="360" y2={95 + ampPx} stroke="var(--gold)" strokeWidth="1" strokeDasharray="3 4" opacity="0.8" />
                {target && (
                  <path d={ghostPath} fill="none" stroke="var(--gold)" strokeWidth="2.4"
                    strokeDasharray="7 5" strokeLinecap="round" opacity="0.9" />
                )}
                <path d={myPath} fill="none" stroke="var(--accent)" strokeWidth="3"
                  strokeLinecap="round" strokeLinejoin="round" />
                <text x="8" y="18" fontSize="10" fontWeight="700" fill="var(--dim)">
                  {L(lang, "الزمن ←", "Time →")}
                </text>
                <text x="8" y={88 - ampPx} fontSize="9" fontWeight="700" fill="var(--gold)">
                  {L(lang, "السعة", "Amplitude")}
                </text>
              </svg>
              <div className="absolute bottom-2.5 end-3 flex items-center gap-2" aria-hidden="true">
                {playing && (
                  <span className="relative flex h-9 w-9 items-center justify-center">
                    <span className="anim-sound-ring absolute inset-0 rounded-full border-2 border-accent" />
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white">
                      <Volume2 className="h-5 w-5" />
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="flex items-center gap-1 text-[11px] font-bold text-dim">
                  <Gauge className="h-3.5 w-3.5" />{L(lang, "التردد", "Frequency")}
                </p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{freq} Hz</p>
                <p className="text-[11px] font-bold text-accent">{pitchTxt}</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="flex items-center gap-1 text-[11px] font-bold text-dim">
                  <Music className="h-3.5 w-3.5" />{L(lang, "أقرب نغمة موسيقية", "Nearest note")}
                </p>
                <p className="mt-0.5 font-display text-base font-black text-ink">{nearestNote(freq, lang)}</p>
                <p className="text-[11px] font-bold text-accent">{L(lang, "على السلم الموسيقي", "On the musical scale")}</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="flex items-center gap-1 text-[11px] font-bold text-dim">
                  <Ruler className="h-3.5 w-3.5" />{L(lang, "الطول الموجي في الهواء", "Wavelength in air")}
                </p>
                <p className="mt-0.5 font-display text-base font-black text-ink">{wavelengthTxt}</p>
                <p className="text-[11px] font-bold text-accent">{L(lang, "طول موجة كاملة واحدة", "One full wave's length")}</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="flex items-center gap-1 text-[11px] font-bold text-dim">
                  <Timer className="h-3.5 w-3.5" />{L(lang, "زمن الموجة الواحدة", "Period of one wave")}
                </p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{periodMs} ms</p>
                <p className="text-[11px] font-bold text-accent">{loudTxt}</p>
              </div>
            </div>
          </section>

          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              {playing ? (
                <button type="button" onClick={stopSound}
                  className="flex items-center gap-2 rounded-full bg-bad px-5 py-2.5 text-sm font-bold text-white">
                  <Square className="h-4 w-4" />
                  {L(lang, "إيقاف الصوت", "Stop the sound")}
                </button>
              ) : (
                <button type="button" onClick={startSound}
                  className="flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                  <Play className="h-4 w-4" />
                  {L(lang, "شغّل الصوت واسمع الموجة", "Play — hear the wave")}
                </button>
              )}
              <span className="flex items-center gap-1.5 text-xs font-bold text-dim">
                {playing ? <Volume2 className="h-4 w-4 text-accent" /> : <VolumeX className="h-4 w-4" />}
                {playing ? L(lang, "الصوت شغال — حرّك المنزلقات واسمع الفرق فورًا", "Sound is on — move the sliders and hear the change at once")
                  : L(lang, "الصوت واقف — الموجة مرسومة بس", "Sound is off — the wave is drawn only")}
              </span>
            </div>
            <p className="mt-3 rounded-2xl bg-goldsoft px-3 py-2 text-xs leading-relaxed text-gold">
              {L(lang, "نصيحة لودنك: ابدأ دايمًا بسعة واطية وارفعها بالتدريج — الصوت العالي لفترة طويلة بيضر السمع.",
                "A tip for your ears: always start with a low amplitude and raise it gradually — loud sound for a long time harms hearing.")}
            </p>

            <div className="mt-4 grid gap-4">
              {sliderRow("sl-freq", L(lang, "التردد — حدّة الصوت", "Frequency — the pitch"), `${freq} Hz`,
                0, 100, 1, fslider, setFslider,
                L(lang, "غليظ ٥٠ هرتز", "Deep · 50 Hz"), L(lang, "حاد ١٢٠٠ هرتز", "High · 1,200 Hz"))}
              {sliderRow("sl-amp", L(lang, "السعة — علوّ الصوت", "Amplitude — the loudness"), `${amp}% · ≈${approxDb(amp)} dB`,
                5, 100, 1, amp, setAmp,
                L(lang, "هامس", "Whisper"), L(lang, "عالي جدًا", "Very loud"))}
            </div>
            <p className="mt-1 text-[11px] font-bold text-dim">
              {L(lang, `شدة الصوت التقريبية عند السعة دي: حوالي ${num(approxDb(amp), lang)} ديسيبل — زي ${amp <= 30 ? "الهمس" : amp <= 60 ? "الكلام العادي" : amp <= 85 ? "شارع زحمة" : "صوت مؤذٍ لو طال"}.`,
                `The approximate loudness at this amplitude is about ${approxDb(amp)} decibels — like ${amp <= 30 ? "a whisper" : amp <= 60 ? "normal conversation" : amp <= 85 ? "a busy street" : "a harmful level if it lasts"}.`)}
            </p>

            <p className="mb-2 mt-4 text-sm font-bold text-ink">
              {L(lang, "شكل الموجة — طابع الصوت", "Waveform — the timbre")}
            </p>
            <div className="grid grid-cols-4 gap-2" role="tablist"
              aria-label={L(lang, "أشكال الموجات الصوتية", "Sound waveform shapes")}>
              {WAVES.map((w) => {
                const on = waveType === w.id;
                return (
                  <button key={w.id} type="button" role="tab" aria-selected={on}
                    onClick={() => pickWave(w.id)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition ${
                      on ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
                    <svg viewBox="0 0 48 24" className="h-6 w-12" aria-hidden="true">
                      <path d={miniWavePath(w.id)}
                        fill="none" stroke={on ? "var(--accent)" : "var(--dim)"} strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="text-xs font-bold leading-tight text-ink">
                      {lang === "ar" ? w.nameAr : w.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {lang === "ar"
                ? (WAVES.find((w) => w.id === waveType)?.soundAr ?? "")
                : (WAVES.find((w) => w.id === waveType)?.soundEn ?? "")}
            </p>

            <p className="mb-2 mt-4 text-sm font-bold text-ink">
              {L(lang, "جرّب أصوات جاهزة", "Try ready-made sounds")}
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.freq} type="button"
                  onClick={() => { setFslider(sliderOfFreq(p.freq)); setAmp(p.amp); pickWave(p.type); }}
                  className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink">
                  {lang === "ar" ? p.nameAr : p.nameEn}
                </button>
              ))}
            </div>
          </section>

          {/* hearing range strip */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Ear className="h-5 w-5 text-accent" />
              {L(lang, "أذنك فين من الموجة دي؟", "Where does your ear stand with this wave?")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang,
                "الإنسان بيسمع من ٢٠ هرتز لحد ٢٠٬٠٠٠ هرتز بس. اللي تحت كده «تحت صوتية» زي اهتزازات الزلازل، واللي فوق كده «فوق صوتية» بتسمعها الخفافيش والدلافين وبيستخدمها السونار الطبي.",
                "Humans hear only from 20 Hz to 20,000 Hz. Below that is infrasound, like earthquake tremors; above it is ultrasound, heard by bats and dolphins and used in medical sonar.")}
            </p>
            <div className="relative mt-5 pb-1 pt-1" dir="ltr">
              <div className="flex h-4 overflow-hidden rounded-full">
                <div className="bg-bad" style={{ width: "9%" }} />
                <div className="bg-good" style={{ width: "82%" }} />
                <div className="bg-gold" style={{ width: "9%" }} />
              </div>
              <span className="absolute -top-4 flex -translate-x-1/2 flex-col items-center"
                style={{ left: `${hearPos}%` }} aria-hidden="true">
                <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-black text-white" dir="ltr">{freq} Hz</span>
              </span>
              <span className="absolute top-2 -translate-x-1/2 text-accent" style={{ left: `${hearPos}%` }} aria-hidden="true">▼</span>
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
              <span>10 Hz</span><span>20 Hz</span><span>20,000 Hz</span><span>40,000 Hz</span>
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-bold">
              <span className="text-bad">{L(lang, "تحت صوتية", "Infrasound")}</span>
              <span className="text-good">{L(lang, "مسموعة للإنسان", "Audible to humans")}</span>
              <span className="text-gold">{L(lang, "فوق صوتية", "Ultrasound")}</span>
            </div>
          </section>

          {/* match-the-wave challenge */}
          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
            <Target className="h-5 w-5 text-accent" />
            {L(lang, "تحدي: طابِق الموجة الذهبية", "Challenge: match the golden wave")}
          </h2>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            {!target ? (
              <>
                <p className="text-sm leading-relaxed text-dim">
                  {L(lang,
                    "هنرسم لك موجة هدف متقطعة بالدهبي فوق شاشة الرسم. مهمتك: حرّك التردد والسعة واختار شكل الموجة الصح لحد ما موجتك الخضراء تطابق الهدف بالضبط — كل مطابقة بـ١٠٠ نقطة، و٣ مطابقات بتخلّص تحدي «أذن ذهبية».",
                    "We will draw a dashed golden target wave on the scope. Your job: steer the frequency and amplitude and pick the right waveform until your green wave matches the target exactly — every match earns 100 points, and 3 matches complete the “Golden ear” challenge.")}
                </p>
                <button type="button" onClick={newTarget}
                  className="mt-3 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                  {L(lang, "ابدأ التحدي", "Start the challenge")}
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-goldsoft px-2.5 py-1 text-gold">
                    {L(lang, "الهدف: ", "Target: ")}{target.freq} Hz · {target.amp}٪ · {lang === "ar" ? (WAVES.find((w) => w.id === target.type)?.nameAr ?? "") : target.type}
                  </span>
                  <span className="rounded-full bg-accentsoft px-2.5 py-1 text-accent">
                    {L(lang, `نقاطك: ${best.matchScore}`, `Your score: ${best.matchScore}`)} · {L(lang, `مطابقات: ${best.matches}`, `Matches: ${best.matches}`)}
                  </span>
                  {best.matchBest > 0 && (
                    <span className="flex items-center gap-1 text-gold">
                      <Trophy className="h-3.5 w-3.5" />
                      {L(lang, `الأفضل: ${best.matchBest}`, `Best: ${best.matchBest}`)}
                    </span>
                  )}
                </div>
                {verdict === "win" ? (
                  <div className="pop-in mt-3 text-center">
                    <Trophy className="mx-auto h-9 w-9 text-gold" />
                    <p className="mt-1.5 font-display text-base font-bold text-ink">
                      {L(lang, "طابقتها بالضبط! +١٠٠ نقطة", "An exact match! +100 points")}
                    </p>
                    <button type="button" onClick={newTarget}
                      className="mt-2.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                      {L(lang, "هدف جديد", "New target")}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={checkMatch}
                        className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                        {L(lang, "تحقق من المطابقة", "Check the match")}
                      </button>
                      <button type="button" onClick={newTarget}
                        className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                        <RotateCcw className="h-4 w-4" />
                        {L(lang, "هدف آخر", "Another target")}
                      </button>
                    </div>
                    {verdict === "miss" && (
                      <ul className="pop-in mt-3 grid gap-1.5 text-xs leading-relaxed">
                        <li className={`rounded-xl px-3 py-2 font-bold ${Math.abs(freq - target.freq) <= target.freq * 0.1 ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
                          {Math.abs(freq - target.freq) <= target.freq * 0.1
                            ? L(lang, "✓ التردد مضبوط", "✓ Frequency is right")
                            : freq < target.freq
                              ? L(lang, "✗ التردد: الصوت لسه غليظ — زوّد التردد شوية", "✗ Frequency: still too deep — raise it a little")
                              : L(lang, "✗ التردد: الصوت بقى حاد زيادة — قلّل التردد شوية", "✗ Frequency: too high now — lower it a little")}
                        </li>
                        <li className={`rounded-xl px-3 py-2 font-bold ${Math.abs(amp - target.amp) <= 12 ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
                          {Math.abs(amp - target.amp) <= 12
                            ? L(lang, "✓ السعة مضبوطة", "✓ Amplitude is right")
                            : amp < target.amp
                              ? L(lang, "✗ السعة: الموجة قصيرة — كبّر السعة", "✗ Amplitude: the wave is too short — raise it")
                              : L(lang, "✗ السعة: الموجة طويلة زيادة — صغّر السعة", "✗ Amplitude: the wave is too tall — lower it")}
                        </li>
                        <li className={`rounded-xl px-3 py-2 font-bold ${waveType === target.type ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
                          {waveType === target.type
                            ? L(lang, "✓ شكل الموجة صح", "✓ Waveform is right")
                            : L(lang, "✗ شكل الموجة مختلف — جرّب شكل تاني من الأربعة", "✗ The waveform differs — try another of the four shapes")}
                        </li>
                      </ul>
                    )}
                  </>
                )}
              </>
            )}
          </section>

          <button type="button" onClick={() => setTab("strings")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: اعزف على الأوتار", "Next station: play the strings")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 2) STRINGS ================= */}
      {tab === "strings" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Guitar className="h-5 w-5 text-accent" />
              {L(lang, "وتر مشدود بين مسمارين", "A string stretched between two pegs")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang,
                "الوتر بيهتز بموجة واقفة: ثابت عند الطرفين وبيتحرك في النص. تردده بيتحسب بقانون الوتر الحقيقي — جرّب تقصّره أو تشدّه أو تبدّل سمكه واسمع النغمة وهي بتتغير زي ما الفيزياء بتقول بالضبط.",
                "The string vibrates as a standing wave: still at both ends, moving in the middle. Its frequency follows the real string law — try shortening it, tightening it or swapping its thickness and hear the note change exactly as physics predicts.")}
            </p>

            <svg viewBox="0 0 360 156" className="mt-3 block w-full" role="img"
              aria-label={L(lang, `وتر مهتز بنمط التوافقية رقم ${harmonic}`, `A vibrating string in harmonic mode ${harmonic}`)}>
              <rect x="0" y="0" width="360" height="156" fill="var(--accent-soft)" opacity="0.45" />
              {/* pegs */}
              <rect x="14" y="34" width="10" height="88" rx="3" fill="var(--dim)" />
              <rect x="336" y="34" width="10" height="88" rx="3" fill="var(--dim)" />
              {/* envelope of the standing wave */}
              <path d={stringPath} fill="none" stroke="var(--border)" strokeWidth="7" strokeLinecap="round" opacity="0.35" transform="scale(1 -1) translate(0 -156)" />
              <path d={stringPath} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {/* nodes */}
              {Array.from({ length: harmonic - 1 }, (_, i) => {
                const nx = 24 + ((i + 1) / harmonic) * 312;
                return <circle key={i} cx={nx} cy="78" r="4" fill="var(--gold)" stroke="var(--surface)" strokeWidth="1.5" />;
              })}
              <text x="180" y="146" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--dim)">
                {harmonic === 1
                  ? L(lang, "الأساسية: بطن واحد في النص", "Fundamental: one loop in the middle")
                  : L(lang, `التوافقية ${harmonic}: ${harmonic} بطون و${harmonic - 1} عقدة ساكنة`, `Harmonic ${harmonic}: ${harmonic} loops and ${harmonic - 1} still nodes`)}
              </text>
            </svg>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "تردد الوتر", "String frequency")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{Math.round(strFreq)} Hz</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "أقرب نغمة", "Nearest note")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink">{nearestNote(strFreq, lang)}</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "تردد النمط المعروض", "Shown mode's frequency")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{Math.round(modeFreq)} Hz</p>
              </div>
            </div>
            {Math.abs(strFreq - 440) <= 10 && (
              <p className="pop-in mt-2 rounded-2xl bg-goodsoft px-3 py-2 text-xs font-bold text-good">
                {L(lang, "🎯 ضبطتها! الوتر دلوقتي على نغمة «لا» ٤٤٠ هرتز — تحدي «ضابط الأوتار» اكتمل.", "🎯 Tuned! The string is now on note A 440 Hz — the “String tuner” challenge is complete.")}
              </p>
            )}

            <div className="mt-4 grid gap-4">
              {sliderRow("sl-len", L(lang, "طول الوتر", "String length"), `${strLen} cm`,
                20, 120, 1, strLen, setStrLen,
                L(lang, "قصير — أحدّ", "Short — higher"), L(lang, "طويل — أغلظ", "Long — deeper"))}
              {sliderRow("sl-ten", L(lang, "شدّ الوتر (الشدّاد)", "Tension"), `${strTension} N`,
                10, 200, 1, strTension, setStrTension,
                L(lang, "مرخي — أغلظ", "Loose — deeper"), L(lang, "مشدود — أحدّ", "Tight — higher"))}
            </div>

            <p className="mb-2 mt-4 text-sm font-bold text-ink">{L(lang, "سمك الوتر", "String thickness")}</p>
            <div className="grid grid-cols-3 gap-2">
              {STRING_TYPES.map((s) => {
                const on = strType.id === s.id;
                return (
                  <button key={s.id} type="button" aria-pressed={on} onClick={() => setStrType(s)}
                    className={`rounded-2xl border px-2 py-2.5 text-center text-xs font-bold transition ${
                      on ? "border-accent bg-accentsoft text-ink" : "border-line bg-surface text-ink"}`}>
                    {lang === "ar" ? s.nameAr : s.nameEn}
                    <span className="mt-0.5 block text-[10px] font-bold text-dim" dir="ltr">μ = {s.mu} kg/m</span>
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-4 text-sm font-bold text-ink">{L(lang, "نمط الاهتزاز (التوافقيات)", "Vibration mode (harmonics)")}</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((h) => {
                const on = harmonic === h;
                return (
                  <button key={h} type="button" aria-pressed={on} onClick={() => setHarmonic(h)}
                    className={`rounded-2xl border px-2 py-2.5 text-center text-xs font-bold transition ${
                      on ? "border-accent bg-accentsoft text-ink" : "border-line bg-surface text-ink"}`}>
                    {h === 1 ? L(lang, "الأساسية", "Fundamental") : L(lang, `توافقية ${h}`, `Harmonic ${h}`)}
                    <span className="mt-0.5 block text-[10px] font-bold text-dim" dir="ltr">f = {h}·f₁</span>
                  </button>
                );
              })}
            </div>

            <button type="button" onClick={pluck}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-bold text-white">
              <Hand className="h-4 w-4" />
              {L(lang, `انقر الوتر واسمع نغمة ${nearestNote(strFreq, lang)} (${Math.round(strFreq)} هرتز)`, `Pluck the string — hear ${nearestNote(strFreq, lang)} (${Math.round(strFreq)} Hz)`)}
            </button>

            <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-xs leading-relaxed text-accent" dir="ltr" style={{ textAlign: "center" }}>
              f = (1 / 2L) · √(T / μ) = (1 / {num(strLen / 100, lang)}) · √({strTension} / {strType.mu}) ≈ {Math.round(strFreq)} Hz
            </p>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang,
                "تحديات المحطة: قصّر الوتر أو زوّد شدّه لحد ما توصل لنغمة «لا» ٤٤٠ هرتز بالضبط (تحدي ضابط الأوتار)، واعزف ٥ نغمات مختلفة بتغيير الطول والشد والسمك (تحدي العازف).",
                "Station challenges: shorten the string or raise its tension until you land exactly on note A 440 Hz (the String tuner challenge), and play 5 different notes by changing length, tension and thickness (the Player challenge).")}
            </p>
          </section>

          <button type="button" onClick={() => setTab("echo")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: قِس العالم بالصدى", "Next station: measure the world by echo")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 3) ECHO ================= */}
      {tab === "echo" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Ear className="h-5 w-5 text-accent" />
              {L(lang, "صفّق… واسمع العالم بيرد عليك", "Clap… and hear the world answer")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang,
                "الصوت بيجري في الهواء بسرعة ٣٤٣ م/ث، بيخبط في الحائط ويرجع لك صدى. الزمن اللي بياخده في الرحلة رايح جاي بيقولك المسافة بالضبط: المسافة = ٣٤٣ × الزمن ÷ ٢. اختار مسافة وصفّق واسمع الصدى الحقيقي بعد زمنه الحقيقي.",
                "Sound runs through the air at 343 m/s, hits the wall and returns to you as an echo. The time the round trip takes tells you the exact distance: distance = 343 × time ÷ 2. Choose a distance, clap, and hear the real echo after its real delay.")}
            </p>

            <svg viewBox="0 0 360 150" className="mt-3 block w-full" role="img"
              aria-label={L(lang, `نبضة صوت بتسافر لحائط على بعد ${echoDist} متر وترجع`, `A sound pulse travelling to a wall ${echoDist} metres away and back`)}>
              <rect x="0" y="0" width="360" height="150" fill="var(--accent-soft)" opacity="0.45" />
              <rect x="0" y="118" width="360" height="32" fill="var(--surface-2)" />
              {/* the wall (its position is fixed on screen; the distance is the slider's) */}
              <rect x={wallX} y="18" width="16" height="100" rx="2" fill="var(--dim)" />
              <text x={wallX + 8} y="12" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--dim)">
                {L(lang, "الحائط", "Wall")}
              </text>
              {/* the person */}
              <circle cx={personX} cy="66" r="10" fill="var(--accent)" />
              <path d={`M ${personX} 76 v 26 M ${personX} 84 l -12 10 M ${personX} 84 l 12 10 M ${personX} 102 l -9 16 M ${personX} 102 l 9 16`}
                stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" fill="none" />
              {/* the travelling pulse */}
              {echoTick >= 0 && (
                <g>
                  <circle cx={pulseX} cy="66" r="13" fill="none" stroke="var(--gold)" strokeWidth="2.5" opacity="0.55" />
                  <circle cx={pulseX} cy="66" r="6.5" fill="var(--gold)" />
                </g>
              )}
              {/* distance arrow */}
              <line x1={personX} y1="132" x2={wallX} y2="132" stroke="var(--dim)" strokeWidth="1.4" strokeDasharray="4 3" />
              <text x={(personX + wallX) / 2} y="146" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text)">
                {num(echoDist, lang)} {L(lang, "متر", "m")}
              </text>
            </svg>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "زمن رجوع الصدى", "Echo return time")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{echoT.toFixed(2)} s</p>
                <p className="text-[11px] font-bold text-accent">{L(lang, "رايح جاي: ضعف المسافة", "There and back: twice the distance")}</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "المسافة من الزمن", "Distance from the time")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink">{num(echoDist, lang)} {L(lang, "م", "m")}</p>
                <p className="text-[11px] font-bold text-accent" dir="ltr">d = 343 × t ÷ 2</p>
              </div>
            </div>

            <div className="mt-4">
              {sliderRow("sl-echo", L(lang, "بُعد الحائط", "Wall distance"), `${echoDist} m`,
                17, 500, 1, echoDist, setEchoDist,
                L(lang, "١٧ م — أسرع صدى منفصل", "17 m — fastest separate echo"), L(lang, "٥٠٠ م — جبل بعيد", "500 m — a far mountain"))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                { d: 25, ar: "حائط قريب ٢٥ م", en: "Near wall · 25 m" },
                { d: 85, ar: "مبنى كبير ٨٥ م", en: "Big building · 85 m" },
                { d: 172, ar: "وادٍ ١٧٢ م", en: "A valley · 172 m" },
                { d: 343, ar: "جبل ٣٤٣ م", en: "A mountain · 343 m" },
              ].map((p) => (
                <button key={p.d} type="button" onClick={() => setEchoDist(p.d)}
                  className={`rounded-full border px-3.5 py-2 text-xs font-bold ${echoDist === p.d ? "border-accent bg-accentsoft text-ink" : "border-line bg-surface text-ink"}`}>
                  {lang === "ar" ? p.ar : p.en}
                </button>
              ))}
            </div>

            <button type="button" onClick={clap}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-bold text-white">
              <Hand className="h-4 w-4" />
              {L(lang, "صفّق واسمع الصدى", "Clap and hear the echo")}
            </button>
            {echoDone && (
              <p className="pop-in mt-3 rounded-2xl bg-goodsoft px-3 py-2 text-center text-sm font-bold text-good" role="status">
                {L(lang, `رجع الصدى بعد ${num(Number(echoT.toFixed(2)), lang)} ثانية — سافر ${num(echoDist * 2, lang)} متر رايح جاي. مسافات الصدى المختلفة اللي سمعتها: ${num(best.echoDistances.length, lang)}/٣`,
                  `The echo returned after ${echoT.toFixed(2)} seconds — it travelled ${echoDist * 2} metres there and back. Different echo distances heard: ${best.echoDistances.length}/3`)}
              </p>
            )}
            <p className="mt-3 flex items-start gap-1.5 rounded-2xl px-3 py-2.5 text-[13px] font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
              {L(lang, "السفن بتقيس عمق البحر بنفس الفكرة (السونار): نبضة صوت تنزل وترجع، ونص زمنها × سرعة الصوت في الماء (١٥٠٠ م/ث) = العمق.",
                "Ships measure the sea's depth with the same idea (sonar): a sound pulse goes down and returns, and half its time × the speed of sound in water (1,500 m/s) = the depth.")}
            </p>
          </section>

          <button type="button" onClick={() => setTab("doppler")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: تأثير دوبلر", "Next station: the Doppler effect")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 4) DOPPLER ================= */}
      {tab === "doppler" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Car className="h-5 w-5 text-accent" />
              {L(lang, "صفارة بتعدّي من جنبك", "A siren passing you by")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang,
                "المصدر وهو بيتحرك بيغيّر الموجات اللي توصلك: وهو جاي ناحيتك كل موجة بتطلع من أقرب فبتتضغط وبتسمعها أحدّ، وهو ماشي بعيد بتتمدّد وبتسمعها أغلظ. شغّل المرور واسمع النغمة وهي بتنزل لحظة ما يعدّيك — ده تأثير دوبلر الحقيقي.",
                "A moving source changes the waves that reach you: approaching, each wave leaves from closer in, so they bunch up and you hear it higher; leaving, they stretch out and you hear it deeper. Play the pass-by and hear the pitch drop the moment it passes you — the real Doppler effect.")}
            </p>

            <svg viewBox="0 0 360 150" className="mt-3 block w-full" role="img"
              aria-label={L(lang, "مصدر صوت متحرك بيعدي من جنب مستمع", "A moving sound source passing a listener")}>
              <rect x="0" y="0" width="360" height="150" fill="var(--accent-soft)" opacity="0.45" />
              <rect x="0" y="116" width="360" height="34" fill="var(--surface-2)" />
              <line x1="0" y1="116" x2="360" y2="116" stroke="var(--border)" strokeWidth="2" />
              {/* the listener standing at the middle */}
              <circle cx="180" cy="72" r="9" fill="var(--gold)" />
              <path d="M 180 81 v 22 M 180 88 l -10 8 M 180 88 l 10 8 M 180 103 l -8 13 M 180 103 l 8 13"
                stroke="var(--gold)" strokeWidth="4" strokeLinecap="round" fill="none" />
              <text x="180" y="52" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--dim)">
                {L(lang, "انت واقف هنا", "You stand here")}
              </text>
              {/* the moving source */}
              <g transform={`translate(${carX} 0)`}>
                <rect x="-24" y="76" width="48" height="22" rx="6" fill="var(--accent)" />
                <rect x="-12" y="64" width="24" height="14" rx="5" fill="var(--accent)" />
                <rect x="-3" y="58" width="6" height="7" rx="2" fill="var(--bad)" />
                <circle cx="-13" cy="100" r="6" fill="var(--text)" />
                <circle cx="13" cy="100" r="6" fill="var(--text)" />
              </g>
              {/* wavefront spacing hint: compressed ahead, stretched behind */}
              {[-52, -34, -18].map((dx) => (
                <path key={`b${dx}`} d={`M ${carX + dx} 62 q -6 12 0 24`} fill="none" stroke="var(--dim)" strokeWidth="2" opacity="0.55" />
              ))}
              {[18, 38, 62].map((dx) => (
                <path key={`a${dx}`} d={`M ${carX + dx} 62 q 6 12 0 24`} fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0.7" />
              ))}
            </svg>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "تردد الصفارة", "Siren frequency")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{dopFreq} Hz</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "وهي بتقرّب بتسمع", "Approaching, you hear")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{Math.round(fApp)} Hz</p>
                <p className="text-[11px] font-bold text-good">+{Math.round((fApp / dopFreq - 1) * 100)}٪</p>
              </div>
              <div className="rounded-2xl bg-surface2 px-3 py-2">
                <p className="text-[11px] font-bold text-dim">{L(lang, "وهي بتبعد بتسمع", "Receding, you hear")}</p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{Math.round(fRec)} Hz</p>
                <p className="text-[11px] font-bold text-bad">−{Math.round((1 - fRec / dopFreq) * 100)}٪</p>
              </div>
            </div>

            <div className="mt-4 grid gap-4">
              {sliderRow("sl-dopf", L(lang, "تردد الصفارة", "Siren frequency"), `${dopFreq} Hz`,
                200, 900, 5, dopFreq, setDopFreq,
                L(lang, "غليظة ٢٠٠", "Deep · 200"), L(lang, "حادة ٩٠٠", "High · 900"))}
              {sliderRow("sl-dops", L(lang, "سرعة المصدر", "Source speed"), `${dopSpeed} m/s · ${Math.round(dopSpeed * 3.6)} km/h`,
                0, 60, 1, dopSpeed, setDopSpeed,
                L(lang, "واقف — مفيش دوبلر", "Still — no Doppler"), L(lang, "٦٠ م/ث — أقصى انضغاط", "60 m/s — max bunching"))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={passBy} disabled={passing}
                className="flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                <Play className="h-4 w-4" />
                {passing ? L(lang, "بيعدّي دلوقتي…", "Passing now…") : L(lang, "شغّل المرور واسمع دوبلر", "Play the pass-by — hear Doppler")}
              </button>
              <button type="button" onClick={() => playTone(fApp, 1)}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                {L(lang, `اسمع الاقتراب بس (${Math.round(fApp)})`, `Hear approach only (${Math.round(fApp)})`)}
              </button>
              <button type="button" onClick={() => playTone(fRec, 1)}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                {L(lang, `اسمع الابتعاد بس (${Math.round(fRec)})`, `Hear receding only (${Math.round(fRec)})`)}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang,
                `تحدي دوبلر: ارفع سرعة المصدر لحوالي ٥٣ م/ث أو أكتر وشغّل المرور — التردد المسموع في الاقتراب هيزيد ١٨٪ على الأقل (أحسن نسبة وصلتها: +${num(Math.max(0, Math.round((best.dopplerBest - 1) * 100)), lang)}٪).`,
                `Doppler challenge: raise the source speed to about 53 m/s or more and play the pass-by — the heard approach frequency will rise by at least 18% (your best shift so far: +${Math.max(0, Math.round((best.dopplerBest - 1) * 100))}%).`)}
            </p>
            <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-xs leading-relaxed text-accent" dir="ltr" style={{ textAlign: "center" }}>
              f′ = f · v / (v ∓ vₛ) = {dopFreq} · 343 / (343 − {dopSpeed}) ≈ {Math.round(fApp)} Hz
            </p>
          </section>

          <button type="button" onClick={() => setTab("learn")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: التحديات وبطاقات التعلّم", "Next station: challenges & learn cards")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 5) CHALLENGES & LEARN CARDS ================= */}
      {tab === "learn" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              {best.master
                ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة خبير الصوت والموجات — كسبتها!", "Sound & Waves Expert badge — earned!")}</>
                : <><Sparkles className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة خبير الصوت والموجات", "Your road to the Sound & Waves Expert badge")}</>}
            </h2>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة خبير الصوت والموجات", "Sound & Waves Expert badge progress")}>
              <div className="h-full rounded-full" style={{ width: `${progressPct}%`, background: "var(--gold)" }} />
            </div>
            <p className="mt-2 text-sm font-bold text-dim">
              {L(lang, `التحديات: ${num(challengesDone.length, lang)}/${num(CHALLENGES.length, lang)} · بطاقات التعلّم: ${num(best.cardsRead.length, lang)}/${num(CARDS.length, lang)} · أحسن اختبار: ${num(best.bestQuiz, lang)}/${num(QUIZ.length, lang)} (الشارة عند ٦ أو أكثر)`,
                `Challenges: ${challengesDone.length}/${CHALLENGES.length} · learn cards: ${best.cardsRead.length}/${CARDS.length} · best quiz: ${best.bestQuiz}/${QUIZ.length} (the badge needs 6 or more)`)}
            </p>

            <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-black text-ink">
              <ListChecks className="h-4 w-4 text-accent" /> {L(lang, "التحديات العملية", "Hands-on challenges")}
            </h3>
            <ul className="mt-2 grid gap-1.5">
              {CHALLENGES.map((ch) => {
                const done = challengesDone.includes(ch.id);
                return (
                  <li key={ch.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${done ? "bg-goodsoft text-good" : "bg-surface2 text-dim"}`}>
                    {done ? <Check className="h-4 w-4 shrink-0" /> : <Activity className="h-4 w-4 shrink-0" />}
                    {L(lang, ch.titleAr, ch.titleEn)}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang,
                "التحديات بتتفحص من تجاربك في المحطات اللي فاتت: طابِق الموجات على المنضدة، واضبط الوتر واعزف عليه، وصفّق من مسافات مختلفة، وارفع سرعة مصدر دوبلر.",
                "The challenges are checked against your experiments in the stations before: match waves on the bench, tune and pluck the string, clap from different distances, and speed up the Doppler source.")}
            </p>
          </section>

          <h3 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات التعلّم", "Learn cards")}
          </h3>
          <div className="grid gap-3">
            {CARDS.map((c) => {
              const open = openCard === c.id;
              const read = best.cardsRead.includes(c.id);
              return (
                <article key={c.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : c.id);
                      if (!read) bump((prev) => ({ cardsRead: [...prev.cardsRead, c.id] }));
                    }}
                    className="flex w-full items-center gap-2 text-start">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <c.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-base font-bold text-ink">
                      {lang === "ar" ? c.titleAr : c.titleEn}
                    </span>
                    {read && <Check className="h-4 w-4 shrink-0 text-good" />}
                    <ChevronRight className={`h-4 w-4 shrink-0 text-dim transition ${open ? "rotate-90" : ""}`} />
                  </button>
                  {open && (
                    <div className="pop-in mt-2">
                      <p className="text-sm leading-relaxed text-dim">{lang === "ar" ? c.bodyAr : c.bodyEn}</p>
                      <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? c.factAr : c.factEn}</span>
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <button type="button" onClick={() => setTab("quiz")}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الأخيرة: الاختبار الختامي", "Final station: the closing quiz")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 6) FINAL QUIZ ================= */}
      {tab === "quiz" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <BookOpen className="h-5 w-5 text-accent" />
              {L(lang, "الاختبار الختامي — بنقاط حقيقية", "The final quiz — for real points")}
            </h2>
            {qDone ? (
              <div className="pop-in mt-3 text-center">
                <Trophy className="mx-auto h-10 w-10 text-gold" />
                <p className="mt-2 font-display text-lg font-bold text-ink">
                  {L(lang, `جبت ${num(qScore, lang)} من ${num(QUIZ.length, lang)}`, `You scored ${qScore} of ${QUIZ.length}`)}
                </p>
                <p className="mt-2 text-sm font-bold" role="status" style={{ color: awarded !== null && awarded > 0 ? "var(--good)" : "var(--dim)" }}>
                  {token
                    ? awarded !== null
                      ? awarded > 0
                        ? L(lang, `كسبت ${num(awarded, lang)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                        : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
                      : L(lang, "بنسجّل نقاطك…", "Recording your points…")
                    : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
                </p>
                <p className="mt-1 text-sm text-dim">
                  {qScore >= 6
                    ? L(lang, "شغل قوي! راجع المحطات اللي غلطت في أسئلتها وهتلاقي الإجابة بتتشرح هناك بنفسك في التجربة.", "Strong work! Revisit the stations whose questions you missed — the experiments there explain the answers themselves.")
                    : L(lang, "بداية كويسة! ارجع جرّب محطات المنضدة والأوتار والصدى ودوبلر بتركيز، وبعدين حاول الاختبار تاني.", "A good start! Go back and try the bench, strings, echo and Doppler stations with focus, then retake the quiz.")}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={restartQuiz}
                    className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                    <RotateCcw className="h-4 w-4" /> {L(lang, "العب تاني", "Play again")}
                  </button>
                  <button type="button" onClick={() => setTab("bench")}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                    <Waves className="h-4 w-4" /> {L(lang, "ارجع لمحطات المختبر", "Back to the lab stations")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-2 text-xs font-bold text-dim">
                  {L(lang, `سؤال ${num(qIdx + 1, lang)} من ${num(QUIZ.length, lang)}`, `Question ${qIdx + 1} of ${QUIZ.length}`)}
                  {" · "}{L(lang, `النقاط: ${num(qScore, lang)}`, `Score: ${qScore}`)}
                  {" · "}{L(lang, "كل إجابة صح = نقطتين حقيقيتين", "Every correct answer = 2 real points")}
                </p>
                <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
                  {lang === "ar" ? quizQ.qAr : quizQ.qEn}
                </p>
                <div className="mt-3 grid gap-2">
                  {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                    const picked = qPicked === i;
                    const correct = qPicked !== null && i === quizQ.answer;
                    const wrong = picked && i !== quizQ.answer;
                    return (
                      <button key={i} type="button" onClick={() => answerQuiz(i)}
                        disabled={qPicked !== null}
                        className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                          correct ? "border-good bg-goodsoft text-good"
                            : wrong ? "border-bad bg-badsoft text-bad"
                            : "border-line bg-surface text-ink"}`}>
                        <span>{opt}</span>
                        {correct && <Check className="h-4 w-4 shrink-0" />}
                        {wrong && <X className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {qPicked !== null && (
                  <div className="pop-in mt-3">
                    <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                      {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                    </p>
                    <button type="button" onClick={nextQuiz}
                      className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                      {qIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          <p className="mt-3 text-center text-xs leading-relaxed text-dim">
            {L(lang,
              "كل إجابة في الاختبار مشروحة عمليًا في المحطات اللي قبله — التجربة بنفسك أسرع مذاكرة.",
              "Every quiz answer is explained hands-on in the stations before it — experimenting yourself is the fastest revision.")}
          </p>
        </div>
      )}
    </main>
  );
}
