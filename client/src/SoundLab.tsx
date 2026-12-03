// مختبر الصوت والموجات — the sound & waves lab.
//
// A hands-on acoustics bench: the student steers a real tone — its
// frequency (pitch), its amplitude (loudness) and its waveform
// (sine / triangle / square / sawtooth) — and watches the wave draw
// itself live on an oscilloscope while the device actually plays the
// tone through the Web Audio API, so the ear and the eye learn the
// same lesson at once: more waves per second = a higher pitch, a
// taller wave = a louder sound, and the wave's shape = the tone's
// character. Live readouts translate the settings into the physics
// of the lesson (nearest musical note, wavelength in air, period),
// a hearing-range strip places the tone between infrasound and
// ultrasound, and a "match the wave" challenge turns the controls
// into a game: reproduce the ghost target wave by ear and by eye.
// A short quiz closes the screen. All content is built-in curriculum
// physics; the sound is synthesised on the device, nothing fetched.

import { useEffect, useMemo, useRef, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Ear, Gauge, Moon, Music, Play,
RotateCcw, Ruler, Square, Sun, Target, Timer, Trophy, Volume2,
VolumeX, Waves, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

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
// Concepts
// ------------------------------------------------------------------
interface Concept {
  icon: typeof Gauge;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  factAr: string; factEn: string;
}

const CONCEPTS: Concept[] = [
  {
    icon: Gauge,
    titleAr: "التردد والحدّة", titleEn: "Frequency & pitch",
    descAr: "التردد هو عدد الموجات الكاملة في الثانية الواحدة، ووحدته الهرتز (Hz). كل ما التردد زاد، اتضغطت الموجات جنب بعضها وبقى الصوت أحدّ وأرفع — وكل ما قلّ بقى الصوت أغلظ وأعمق.",
    descEn: "Frequency is the number of complete waves per second, measured in hertz (Hz). The higher the frequency, the more the waves squeeze together and the higher and sharper the pitch — the lower it is, the deeper and heavier the sound.",
    factAr: "صوت الرجل البالغ تردده الأساسي حوالي ١٠٠–١٥٠ هرتز، وصوت الطفل قد يصل إلى ٣٠٠ هرتز — عشان كده صوت الأطفال أرفع.",
    factEn: "An adult man's voice has a basic frequency of about 100–150 Hz, while a child's can reach 300 Hz — that is why children's voices sound higher.",
  },
  {
    icon: Volume2,
    titleAr: "السعة وعلوّ الصوت", titleEn: "Amplitude & loudness",
    descAr: "السعة هي ارتفاع الموجة عن خط الوسط — يعني مقدار اهتزاز جزيئات الهواء. كل ما السعة كبرت، وصلت طاقة أكبر لأذنك وبقى الصوت أعلى. السعة لا تغيّر الحدّة أبدًا: تقدر تصفّر بصوت واطي أو عالي بنفس النغمة.",
    descEn: "Amplitude is the wave's height from the middle line — how far the air particles swing. The bigger the amplitude, the more energy reaches your ear and the louder the sound. Amplitude never changes the pitch: you can whistle the same note quietly or loudly.",
    factAr: "الهمس حوالي ٢٠–٣٠ ديسيبل، والمحادثة العادية حوالي ٦٠، أما الصوت فوق ٨٥ ديسيبل لفترة طويلة فيضرّ السمع — عشان كده المختبر بيبدأ دايمًا بصوت واطي.",
    factEn: "A whisper is about 20–30 decibels, normal conversation about 60, and sound above 85 decibels for a long time damages hearing — which is why this lab always starts quietly.",
  },
  {
    icon: Waves,
    titleAr: "شكل الموجة وطابع الصوت", titleEn: "Waveform & timbre",
    descAr: "نفس النغمة وبنفس العلو ممكن تطلع من بيانو أو كمان أو صوتك — والفرق هو شكل الموجة، واسمه «طابع الصوت» أو الجرس. الموجة الجيبية نقية لأنها تردد واحد، وباقي الأشكال خليط من التردد الأساسي وتوافقيات فوقه.",
    descEn: "The same note at the same loudness can come from a piano, a violin or your voice — the difference is the wave's shape, called timbre. A sine wave is pure because it is a single frequency; the other shapes mix the basic frequency with harmonics above it.",
    factAr: "أذنك بتتعرف على صوت صاحبك في التليفون من طابع صوته مش من حدّته — الطابع بصمة كل مصدر صوت.",
    factEn: "Your ear recognises a friend's voice on the phone by its timbre, not its pitch — timbre is every sound source's fingerprint.",
  },
  {
    icon: Ear,
    titleAr: "الصوت يحتاج وسطًا", titleEn: "Sound needs a medium",
    descAr: "الصوت اهتزاز بينتقل من جزيء لجزيء في الهواء أو الماء أو الأجسام الصلبة. في الفراغ — زي الفضاء الخارجي — مفيش جزيئات تهتز، فالصوت ما بينتقلش خالص مهما كان عاليًا.",
    descEn: "Sound is a vibration passed from particle to particle through air, water or solids. In a vacuum — like outer space — there are no particles to vibrate, so sound cannot travel at all, however loud it is.",
    factAr: "الصوت أسرع في الماء (حوالي ١٥٠٠ م/ث) وفي الحديد (حوالي ٥٠٠٠ م/ث) منه في الهواء (٣٤٣ م/ث) — لأن الجزيئات أقرب لبعضها.",
    factEn: "Sound is faster in water (about 1,500 m/s) and in iron (about 5,000 m/s) than in air (343 m/s) — because the particles sit closer together.",
  },
];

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
    qAr: "وحدة قياس التردد هي…",
    qEn: "The unit of frequency is the…",
    optsAr: ["الديسيبل", "الهرتز", "المتر", "النيوتن"],
    optsEn: ["Decibel", "Hertz", "Metre", "Newton"],
    answer: 1,
    whyAr: "الهرتز (Hz) يعني موجة كاملة واحدة في الثانية. أما الديسيبل فوحدة شدة الصوت وعلوّه.",
    whyEn: "One hertz (Hz) is one complete wave per second. The decibel measures sound intensity and loudness instead.",
  },
  {
    qAr: "الصوت ما يقدرش ينتقل في…",
    qEn: "Sound cannot travel through…",
    optsAr: ["الماء", "الهواء", "الحديد", "الفراغ"],
    optsEn: ["Water", "Air", "Iron", "A vacuum"],
    answer: 3,
    whyAr: "الصوت اهتزاز جزيئات — والفراغ مفيهوش جزيئات تهتز وتنقل الاهتزاز، فبيسود الصمت.",
    whyEn: "Sound is particles vibrating — a vacuum has no particles to vibrate and pass the vibration on, so it stays silent.",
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

const BEST_KEY = "emtehanak-soundlab-best-v1";

function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

// Challenge targets: pleasant, reachable settings.
const TARGET_FREQS = [80, 130, 220, 330, 520, 760, 1050];
const TARGET_AMPS = [30, 45, 60, 75, 90];
const TARGET_TYPES: WaveType[] = ["sine", "triangle", "square", "sawtooth"];

export function SoundLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  // --- tone state -------------------------------------------------
  const [fslider, setFslider] = useState(68);
  const freq = freqOfSlider(fslider);
  const [amp, setAmp] = useState(45); // percent
  const [waveType, setWaveType] = useState<WaveType>("sine");
  const [playing, setPlaying] = useState(false);
  const [audioOk, setAudioOk] = useState(true);
  const [phase, setPhase] = useState(0);
  const phaseRef = useRef(0);

  // --- Web Audio bench --------------------------------------------
  const actxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stopSound = () => {
    try { oscRef.current?.stop(); } catch { /* already stopped */ }
    try { oscRef.current?.disconnect(); } catch { /* noop */ }
    try { gainRef.current?.disconnect(); } catch { /* noop */ }
    oscRef.current = null;
    gainRef.current = null;
    if (actxRef.current) {
      const ctx = actxRef.current;
      actxRef.current = null;
      void ctx.close().catch(() => undefined);
    }
    setPlaying(false);
  };

  const startSound = () => {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) { setAudioOk(false); return; }
    stopSound();
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType;
    osc.frequency.value = freq;
    // Cap the real output: full slider = a firm but safe level.
    gain.gain.value = (amp / 100) * 0.22;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    actxRef.current = ctx;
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

  // Never leave a tone running after the screen closes.
  useEffect(() => () => {
    try { oscRef.current?.stop(); } catch { /* noop */ }
    if (actxRef.current) void actxRef.current.close().catch(() => undefined);
  }, []);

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

  // --- readouts ----------------------------------------------------
  const wavelength = 343 / freq;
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

  // --- match-the-wave challenge ------------------------------------
  const [target, setTarget] = useState<{ freq: number; amp: number; type: WaveType } | null>(null);
  const [verdict, setVerdict] = useState<"none" | "win" | "miss">("none");
  const [score, setScore] = useState(0);
  const [matches, setMatches] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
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
      setMatches((m) => m + 1);
      setScore((s) => {
        const next = s + 100;
        setBest((b) => {
          const nb = Math.max(b, next);
          try { localStorage.setItem(BEST_KEY, String(nb)); } catch { /* private mode */ }
          return nb;
        });
        return next;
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

  // --- quiz ---------------------------------------------------------
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;

  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => { stopSound(); onClose(); }} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Waves className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الصوت والموجات", "Sound & Waves Lab")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل صوت في الدنيا هو موجة اهتزاز بتنتقل في الهواء. هنا انت اللي بتصنع الموجة: اتحكم في ترددها وسعتها وشكلها، وشاهدها وهي بتترسم قدامك واسمعها في نفس اللحظة — عينك وودنك هيتعلموا الدرس مع بعض.",
          "Every sound in the world is a vibration wave travelling through the air. Here you build the wave yourself: control its frequency, amplitude and shape, watch it draw itself in front of you and hear it at the same moment — your eyes and ears learn the lesson together.")}
      </p>

      {/* ---------- the oscilloscope ---------- */}
      <section aria-label={L(lang, "شاشة رسم الموجة الصوتية", "Sound wave oscilloscope")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div className="relative">
          <svg viewBox="0 0 360 190" className="block w-full" role="img"
            aria-label={L(lang, `موجة صوتية ${lang === "ar" ? (WAVES.find((w) => w.id === waveType)?.nameAr ?? "") : waveType} بتردد ${freq} هرتز`, `A ${waveType} sound wave at ${freq} hertz`)}>
            <rect x="0" y="0" width="360" height="190" fill="var(--accent-soft)" opacity="0.45" />
            {/* grid */}
            {[47.5, 95, 142.5].map((y) => (
              <line key={`h${y}`} x1="0" y1={y} x2="360" y2={y} stroke="var(--border)" strokeWidth="1" opacity="0.8" />
            ))}
            {[60, 120, 180, 240, 300].map((x) => (
              <line key={`v${x}`} x1={x} y1="0" x2={x} y2="190" stroke="var(--border)" strokeWidth="1" opacity="0.55" />
            ))}
            <line x1="0" y1="95" x2="360" y2="95" stroke="var(--dim)" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.7" />
            {/* amplitude guide lines */}
            <line x1="0" y1={95 - ampPx} x2="360" y2={95 - ampPx} stroke="var(--gold)" strokeWidth="1" strokeDasharray="3 4" opacity="0.8" />
            <line x1="0" y1={95 + ampPx} x2="360" y2={95 + ampPx} stroke="var(--gold)" strokeWidth="1" strokeDasharray="3 4" opacity="0.8" />
            {/* challenge ghost target */}
            {target && (
              <path d={ghostPath} fill="none" stroke="var(--gold)" strokeWidth="2.4"
                strokeDasharray="7 5" strokeLinecap="round" opacity="0.9" />
            )}
            {/* the student's live wave */}
            <path d={myPath} fill="none" stroke="var(--accent)" strokeWidth="3"
              strokeLinecap="round" strokeLinejoin="round" />
            <text x="8" y="18" fontSize="10" fontWeight="700" fill="var(--dim)">
              {L(lang, "الزمن ←", "Time →")}
            </text>
            <text x="8" y={88 - ampPx} fontSize="9" fontWeight="700" fill="var(--gold)">
              {L(lang, "السعة", "Amplitude")}
            </text>
          </svg>
          {/* speaker with sound rings while playing */}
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

        {/* live readouts */}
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

      {/* ---------- controls ---------- */}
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
        {!audioOk && (
          <p className="mt-3 rounded-2xl bg-badsoft px-3 py-2 text-xs leading-relaxed text-bad">
            {L(lang, "المتصفح ده مش بيدعم تشغيل الصوت، لكن تقدر تكمل تجربة رسم الموجات والتحكم فيها عادي.",
              "This browser cannot play audio, but you can still experiment with drawing and steering the waves.")}
          </p>
        )}
        <p className="mt-3 rounded-2xl bg-goldsoft px-3 py-2 text-xs leading-relaxed text-gold">
          {L(lang, "نصيحة لودنك: ابدأ دايمًا بسعة واطية وارفعها بالتدريج — الصوت العالي لفترة طويلة بيضر السمع.",
            "A tip for your ears: always start with a low amplitude and raise it gradually — loud sound for a long time harms hearing.")}
        </p>

        <label className="mt-4 block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
            <span className="flex items-center gap-1.5">
              <Gauge className="h-4 w-4 text-accent" />
              {L(lang, "التردد — حدّة الصوت", "Frequency — the pitch")}
            </span>
            <span className="text-xs font-bold text-dim" dir="ltr">{freq} Hz</span>
          </span>
          <input type="range" min={0} max={100} step={1} value={fslider}
            onChange={(e) => setFslider(Number(e.target.value))}
            aria-label={L(lang, "التردد بالهرتز", "Frequency in hertz")}
            className="w-full accent-[var(--accent)]" />
          <span className="mt-0.5 flex justify-between text-[11px] font-bold text-dim">
            <span>{L(lang, "غليظ ٥٠ هرتز", "Deep · 50 Hz")}</span>
            <span>{L(lang, "حاد ١٢٠٠ هرتز", "High · 1,200 Hz")}</span>
          </span>
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-4 w-4 text-accent" />
              {L(lang, "السعة — علوّ الصوت", "Amplitude — the loudness")}
            </span>
            <span className="text-xs font-bold text-dim">{amp}٪ · {loudTxt}</span>
          </span>
          <input type="range" min={5} max={100} step={1} value={amp}
            onChange={(e) => setAmp(Number(e.target.value))}
            aria-label={L(lang, "سعة الموجة", "Wave amplitude")}
            className="w-full accent-[var(--accent)]" />
        </label>

        {/* waveform picker */}
        <p className="mb-2 mt-4 text-sm font-bold text-ink">
          {L(lang, "شكل الموجة — طابع الصوت", "Waveform — the timbre")}
        </p>
        <div className="grid grid-cols-4 gap-2" role="tablist"
          aria-label={L(lang, "أشكال الموجات الصوتية", "Sound waveform shapes")}>
          {WAVES.map((w) => {
            const on = waveType === w.id;
            return (
              <button key={w.id} type="button" role="tab" aria-selected={on}
                onClick={() => setWaveType(w.id)}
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

        {/* presets */}
        <p className="mb-2 mt-4 text-sm font-bold text-ink">
          {L(lang, "جرّب أصوات جاهزة", "Try ready-made sounds")}
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.freq} type="button"
              onClick={() => { setFslider(sliderOfFreq(p.freq)); setAmp(p.amp); setWaveType(p.type); }}
              className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink">
              {lang === "ar" ? p.nameAr : p.nameEn}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- hearing range strip ---------- */}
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

      {/* ---------- match-the-wave challenge ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Target className="h-5 w-5 text-accent" />
        {L(lang, "تحدي: طابِق الموجة الذهبية", "Challenge: match the golden wave")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {!target ? (
          <>
            <p className="text-sm leading-relaxed text-dim">
              {L(lang,
                "هنرسم لك موجة هدف متقطعة بالدهبي فوق شاشة الرسم. مهمتك: حرّك التردد والسعة واختار شكل الموجة الصح لحد ما موجتك الخضراء تطابق الهدف بالضبط — كل مطابقة بـ١٠٠ نقطة.",
                "We will draw a dashed golden target wave on the scope. Your job: steer the frequency and amplitude and pick the right waveform until your green wave matches the target exactly — every match earns 100 points.")}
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
                {L(lang, `نقاطك: ${score}`, `Your score: ${score}`)} · {L(lang, `مطابقات: ${matches}`, `Matches: ${matches}`)}
              </span>
              {best > 0 && (
                <span className="flex items-center gap-1 text-gold">
                  <Trophy className="h-3.5 w-3.5" />
                  {L(lang, `الأفضل: ${best}`, `Best: ${best}`)}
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

      {/* ---------- concepts ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Waves className="h-5 w-5 text-accent" />
        {L(lang, "افهم الصوت بعمق", "Understand sound deeply")}
      </h2>
      <div className="grid gap-3">
        {CONCEPTS.map((c) => (
          <article key={c.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                <c.icon className="h-5 w-5" />
              </span>
              {lang === "ar" ? c.titleAr : c.titleEn}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-dim">
              {lang === "ar" ? c.descAr : c.descEn}
            </p>
            <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
              {L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? c.factAr : c.factEn}
            </p>
          </article>
        ))}
      </div>

      {/* ---------- quick quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع", "Quick quiz")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! بقيت تتحكم في الصوت بعينك وودنك.", "Excellent! You now steer sound with your eyes and your ears.")
                : L(lang, "ارجع للمختبر وجرّب الموجات بنفسك، وبعدين حاول تاني.", "Go back to the bench, play with the waves yourself, then try again.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-dim">
              {L(lang, `سؤال ${quizIdx + 1} من ${QUIZ.length}`, `Question ${quizIdx + 1} of ${QUIZ.length}`)}
              {" · "}{L(lang, `النقاط: ${quizScore}`, `Score: ${quizScore}`)}
            </p>
            <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
              {lang === "ar" ? quizQ.qAr : quizQ.qEn}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                const picked = quizPicked === i;
                const correct = quizPicked !== null && i === quizQ.answer;
                const wrong = picked && i !== quizQ.answer;
                return (
                  <button key={i} type="button" onClick={() => pickAnswer(i)}
                    disabled={quizPicked !== null}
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
            {quizPicked !== null && (
              <div className="pop-in mt-3">
                <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
