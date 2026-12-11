// أستوديو دبلجة كرتون — cartoon dubbing studio.
// (Wow queue #12 of 14, 2026-12-11.) Silent animated cartoon scenes
// play with timed dialogue lines; you record YOUR voice over them
// with the real microphone (graceful fallback: clear explanation,
// practice timer and audio upload, like the podcast workshop),
// apply character voice effects (chipmunk / giant / robot-speed),
// and save dubbed scenes to a device library (metadata in
// localStorage, audio blobs in IndexedDB). Six learn cards, six
// challenges, 8-question final quiz (kind "dubbing"),
// badge «نجم الدبلجة».
import { useEffect, useRef, useState } from "react";
import {
  Clapperboard, Drama, Mic, Play, Square, Trash2, Upload, Volume2,
} from "lucide-react";
import {
  ChipRow, L, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Line { at: number; who: 0 | 1; ar: string; en: string }
interface Scene {
  id: string; ar: string; en: string; duration: number;
  bg: string; ground: string;
  chars: [{ ar: string; en: string; color: string; glyph: string },
          { ar: string; en: string; color: string; glyph: string }];
  lines: Line[];
}
const SCENES: Scene[] = [
  { id: "rocket", ar: "انطلاق الصاروخ", en: "Rocket Launch", duration: 14,
    bg: "#16233d", ground: "#3a4a6b",
    chars: [
      { ar: "القبطان نجم", en: "Captain Najm", color: "#2471a3", glyph: "🧑‍🚀" },
      { ar: "الروبوت زيزو", en: "Zizo the Robot", color: "#7c8da6", glyph: "🤖" },
    ],
    lines: [
      { at: 0, who: 0, ar: "كل الأنظمة جاهزة يا زيزو؟", en: "All systems ready, Zizo?" },
      { at: 3.5, who: 1, ar: "جاهزة مية في المية يا قبطان!", en: "One hundred percent ready, Captain!" },
      { at: 7, who: 0, ar: "العد التنازلي… تلاتة، اتنين، واحد!", en: "Countdown… three, two, one!" },
      { at: 10.5, who: 1, ar: "انطلاق! إحنا طايرين للقمر!", en: "Liftoff! We are flying to the Moon!" },
    ] },
  { id: "treasure", ar: "كنز الجزيرة", en: "Island Treasure", duration: 14,
    bg: "#aee2f5", ground: "#ecd9a0",
    chars: [
      { ar: "القرصان سيف", en: "Saif the Pirate", color: "#c93a3a", glyph: "🏴‍☠️" },
      { ar: "الببغاء كوكو", en: "Koko the Parrot", color: "#2e7d46", glyph: "🦜" },
    ],
    lines: [
      { at: 0, who: 0, ar: "الخريطة بتقول الكنز تحت النخلة دي!", en: "The map says the treasure is under this palm!" },
      { at: 3.5, who: 1, ar: "احفر احفر! كوكو شايف حاجة بتلمع!", en: "Dig dig! Koko sees something shining!" },
      { at: 7, who: 0, ar: "صندوق! صندوق دهب حقيقي!", en: "A chest! A real gold chest!" },
      { at: 10.5, who: 1, ar: "إحنا أغنية! إحنا أغنية!", en: "We are rich! We are rich!" },
    ] },
  { id: "catdog", ar: "القط والكلب", en: "Cat and Dog", duration: 14,
    bg: "#f7e3b0", ground: "#9ccb86",
    chars: [
      { ar: "القط مشمش", en: "Mishmish the Cat", color: "#c97b12", glyph: "🐱" },
      { ar: "الكلب بندق", en: "Bunduq the Dog", color: "#8a5a2b", glyph: "🐶" },
    ],
    lines: [
      { at: 0, who: 0, ar: "بندق! إنت أكلت سمكتي تاني؟", en: "Bunduq! Did you eat my fish again?" },
      { at: 3.5, who: 1, ar: "أنا؟ أبدًا! دي كانت… بتتحرك لوحدها!", en: "Me? Never! It was… moving by itself!" },
      { at: 7, who: 0, ar: "السمكة بتتحرك لوحدها؟ يا سلام!", en: "The fish moved by itself? Oh really!" },
      { at: 10.5, who: 1, ar: "طيب خلاص، هعزمك على عظمة.", en: "Okay fine, I will treat you to a bone." },
    ] },
  { id: "chef", ar: "مطبخ الشيف", en: "The Chef's Kitchen", duration: 14,
    bg: "#fbe7e4", ground: "#e8c9a8",
    chars: [
      { ar: "الشيف فلفل", en: "Chef Filfil", color: "#c93a3a", glyph: "👨‍🍳" },
      { ar: "المساعد سكر", en: "Sukkar the Helper", color: "#b97e10", glyph: "🧑‍🍳" },
    ],
    lines: [
      { at: 0, who: 0, ar: "سكر! فين الملح؟ الشوربة محتاجة ملح!", en: "Sukkar! Where is the salt? The soup needs salt!" },
      { at: 3.5, who: 1, ar: "حاضر يا شيف… ده سكر ولا ملح؟", en: "Coming Chef… is this sugar or salt?" },
      { at: 7, who: 0, ar: "يا نهار! حطيت سكر في الشوربة!", en: "Oh no! You put sugar in the soup!" },
      { at: 10.5, who: 1, ar: "شوربة حلوة… اختراع جديد يا شيف!", en: "Sweet soup… a new invention, Chef!" },
    ] },
];
type Effect = "normal" | "chipmunk" | "giant" | "fast";
const EFFECT_RATES: Record<Effect, number> = {
  normal: 1, chipmunk: 1.55, giant: 0.68, fast: 1.3,
};
interface Dub {
  id: string; sceneId: string; effect: Effect;
  durationSec: number; createdAt: string; mime: string;
}
const META_KEY = "emtehanak-dubbing-library-v1";
const IDB_NAME = "emtehanak-dubbing";
function loadDubs(): Dub[] {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as Dub[];
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}
function idbOpen(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("audio"))
        req.result.createObjectStore("audio");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb"));
  });
}
async function idbPut(key: string, blob: Blob): Promise<boolean> {
  try {
    const db = await idbOpen();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction("audio", "readwrite");
      tx.objectStore("audio").put(blob, key);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); resolve(false); };
    });
  } catch { return false; }
}
async function idbGet(key: string): Promise<Blob | null> {
  try {
    const db = await idbOpen();
    return await new Promise<Blob | null>((resolve) => {
      const req = db.transaction("audio", "readonly").objectStore("audio").get(key);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => { db.close(); resolve(null); };
    });
  } catch { return null; }
}
async function idbDelete(key: string): Promise<void> {
  try {
    const db = await idbOpen();
    await new Promise<void>((resolve) => {
      const tx = db.transaction("audio", "readwrite");
      tx.objectStore("audio").delete(key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    });
  } catch { /* nothing to clean */ }
}

const LEARN: LearnCard[] = [
  { ar: "إيه هي الدبلجة؟", en: "What is dubbing?",
    bAr: "الدبلجة هي استبدال أصوات عمل فني بأصوات بلغة أو أداء تاني، بحيث الكلام يطابق حركة الشفايف والمشاعر. المدبلج الشاطر ممثل صوتي: بيضحك ويزعل ويخاف بصوته بس.",
    bEn: "Dubbing replaces a work's voices with another language or performance, matching lip movement and emotion. A great dubbing artist is a voice actor: laughing, grieving and fearing with voice alone." },
  { ar: "مزامنة الشفايف", en: "Lip sync",
    bAr: "أصعب جزء في الدبلجة إن الجملة تخلص مع قفل الشفايف بالظبط. عشان كده المترجم بيختار كلمات بنفس الطول والإيقاع، والمدبلج بيتمرن على المشهد قبل التسجيل.",
    bEn: "The hardest part is ending the line exactly as the lips close. Translators choose words of matching length and rhythm, and actors rehearse the scene before recording." },
  { ar: "التمثيل بالصوت", en: "Acting with voice",
    bAr: "من غير وش ولا جسم، الصوت شايل كل المشاعر: نبرة وسرعة ووقفات ونفس. ابتسم وانت بتتكلم هيسمع المستمع ابتسامتك، وحرّك جسمك زي الشخصية هيطلع صوتك حي أكتر.",
    bEn: "Without face or body, voice carries all emotion: tone, speed, pauses, breath. Smile while speaking and listeners hear it; move like the character and your voice comes alive." },
  { ar: "أصوات الشخصيات", en: "Character voices",
    bAr: "كل شخصية ليها بصمة صوتية: طبقة وسرعة ولازمة كلامية. تغيير الطبقة لفوق يعمل صوت صغير مرح، ولتحت يعمل صوت عملاق — بس حافظ على صوتك وما تزعقش من حنجرتك.",
    bEn: "Every character has a voice fingerprint: pitch, speed and catchphrases. Raising pitch makes a small cheerful voice; lowering makes a giant — but protect your voice and never shout from the throat." },
  { ar: "تسجيل نضيف", en: "Clean recording",
    bAr: "أوضة هادية وهدوم حوالينك بتمتص الصدى، وميكروفون قريب من بُقك بمسافة قبضة إيد. سجّل وانت واقف هتتنفس أحسن، واسمع التسجيل بسماعات قبل ما تعتمده.",
    bEn: "A quiet room with soft furnishings absorbs echo; keep the microphone a fist's distance from your mouth. Record standing for better breath, and listen back on headphones before approving." },
  { ar: "حقوق الأعمال", en: "Rights and respect",
    bAr: "دبلجة مشاهد للتعلم والمتعة في البيت شيء، ونشر أعمال غيرك بأصواتهم أو من غير إذن شيء تاني. احترم حقوق صناع الكرتون الأصليين ومدبلجينهم.",
    bEn: "Dubbing scenes at home for learning and fun is one thing; publishing others' work without permission is another. Respect the rights of the original creators and their voice actors." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الدبلجة هي…", qEn: "Dubbing is…",
    optsAr: ["رسم الكرتون", "استبدال الأصوات بأداء يطابق الشفايف والمشاعر", "ترجمة مكتوبة بس", "تلوين المشاهد"], optsEn: ["Drawing the cartoon", "Replacing voices with a performance matching lips and emotion", "Only written translation", "Colouring scenes"],
    answer: 1, whyAr: "صوت جديد بنفس التوقيت والمشاعر وحركة الشفايف.", whyEn: "A new voice with the same timing, emotion and lip movement." },
  { qAr: "أصعب جزء في الدبلجة؟", qEn: "The hardest part of dubbing?",
    optsAr: ["اختيار الميكروفون", "مزامنة الجملة مع حركة الشفايف", "رسم الخلفية", "حفظ الأسماء"], optsEn: ["Choosing a microphone", "Syncing the line with lip movement", "Drawing backgrounds", "Memorising names"],
    answer: 1, whyAr: "الجملة لازم تخلص مع قفل الشفايف بالظبط.", whyEn: "The line must end exactly as the lips close." },
  { qAr: "إزاي صوتك يبان مبتسم؟", qEn: "How does your voice sound smiling?",
    optsAr: ["تصرخ", "تبتسم فعلًا وانت بتتكلم", "تتكلم بسرعة", "تغطي بُقك"], optsEn: ["Shout", "Actually smile while speaking", "Speak fast", "Cover your mouth"],
    answer: 1, whyAr: "ابتسامة الوش بتغيّر نبرة الصوت وبتتسمع.", whyEn: "A facial smile changes vocal tone and is heard." },
  { qAr: "صوت عملاق يتعمل إزاي بأمان؟", qEn: "How do you make a giant voice safely?",
    optsAr: ["تزعق من حنجرتك", "تنزّل طبقة صوتك بهدوء أو تستخدم مؤثر", "تبلع هوا", "تضغط على رقبتك"], optsEn: ["Shout from your throat", "Lower your pitch gently or use an effect", "Swallow air", "Press your neck"],
    answer: 1, whyAr: "حماية الأحبال الصوتية أهم من أي مؤثر.", whyEn: "Protecting your vocal cords matters more than any effect." },
  { qAr: "مسافة الميكروفون الصح؟", qEn: "The right microphone distance?",
    optsAr: ["ملزوق في بُقك", "حوالي قبضة إيد", "مترين", "ورا ضهرك"], optsEn: ["Touching your mouth", "About a fist away", "Two metres", "Behind your back"],
    answer: 1, whyAr: "قريب كفاية للوضوح وبعيد عن فرقعة الحروف.", whyEn: "Close enough for clarity, far enough to avoid pops." },
  { qAr: "ليه الأوضة المفروشة أحسن للتسجيل؟", qEn: "Why is a furnished room better for recording?",
    optsAr: ["أجمل", "القماش بيمتص الصدى", "أدفى", "أوسع"], optsEn: ["Prettier", "Fabric absorbs echo", "Warmer", "Bigger"],
    answer: 1, whyAr: "الأسطح الناعمة بتقلل انعكاس الصوت والصدى.", whyEn: "Soft surfaces reduce sound reflection and echo." },
  { qAr: "بصمة صوت الشخصية بتتكون من…", qEn: "A character's voice fingerprint is…",
    optsAr: ["اسمها بس", "طبقة وسرعة ولازمة كلامية", "لون هدومها", "طولها"], optsEn: ["Just their name", "Pitch, speed and catchphrases", "Clothing colour", "Height"],
    answer: 1, whyAr: "عشان كده بتعرف الشخصية من أول كلمة.", whyEn: "That is why you recognise a character from the first word." },
  { qAr: "نشر دبلجة لكرتون غيرك من غير إذن…", qEn: "Publishing a dub of someone else's cartoon without permission…",
    optsAr: ["عادي دايمًا", "بيخالف حقوق الصناع الأصليين", "مطلوب", "بيزود المشاهدات قانونيًا"], optsEn: ["Always fine", "Violates the original creators' rights", "Required", "Legally boosts views"],
    answer: 1, whyAr: "التعلم في البيت شيء، والنشر من غير إذن شيء تاني.", whyEn: "Learning at home is one thing; publishing without permission is another." },
];

export function DubbingStudioScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-dubbing-v1");
  const [sceneId, setSceneId] = useState("rocket");
  const [effect, setEffect] = useState<Effect>("normal");
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState("");
  const [dubs, setDubs] = useState<Dub[]>(() => loadDubs());
  const [status, setStatus] = useState("");
  const timerRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0]!;
  const activeLine = [...scene.lines].reverse().find((l) => elapsed >= l.at) ?? null;

  const stopScene = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(false);
  };
  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const playScene = () => {
    stopScene();
    setElapsed(0);
    setPlaying(true);
    const start = Date.now();
    timerRef.current = window.setInterval(() => {
      const t = (Date.now() - start) / 1000;
      setElapsed(t);
      if (t >= scene.duration) {
        stopScene();
        setElapsed(scene.duration);
        if (recorderRef.current && recorderRef.current.state === "recording")
          recorderRef.current.stop();
      }
    }, 100);
  };

  const saveDub = async (blob: Blob, mime: string) => {
    const dub: Dub = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sceneId, effect,
      durationSec: Math.max(1, Math.round((Date.now() - startedRef.current) / 1000)),
      createdAt: new Date().toISOString(), mime,
    };
    const ok = await idbPut(dub.id, blob);
    const next = [dub, ...dubs];
    setDubs(next);
    try { localStorage.setItem(META_KEY, JSON.stringify(next)); } catch { /* quota */ }
    mark("recorded");
    if (new Set(next.map((d) => d.sceneId)).size >= 2) mark("twoScenes");
    if (effect !== "normal") mark("effect");
    if (next.length >= 2) mark("library2");
    setStatus(ok
      ? L(lang, "اتحفظت دبلجتك في مكتبتك على الجهاز ✓", "Your dub is saved in your device library ✓")
      : L(lang, "اتسجلت بس الحفظ على الجهاز فشل — جرّب تاني.", "Recorded, but saving on device failed — try again."));
  };

  const startRecording = async () => {
    setMicError(""); setStatus("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError(L(lang,
        "الميكروفون مش متاح في المتصفح ده. تقدر تتمرن على المشهد بصوت عالي، أو ترفع تسجيل جاهز من جهازك تحت.",
        "The microphone is not available in this browser. You can practise the scene aloud, or upload a ready recording from your device below."));
      playScene();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]
        .find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } });
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 0) void saveDub(blob, blob.type);
      };
      startedRef.current = Date.now();
      recorder.start();
      setRecording(true);
      playScene();
    } catch {
      setMicError(L(lang,
        "الميكروفون مقفول أو اترفض الإذن. فعّل إذن الميكروفون للموقع من إعدادات المتصفح، أو اتمرن على المشهد وارفع تسجيل جاهز تحت.",
        "Microphone is blocked or permission was denied. Enable microphone permission for this site in browser settings, or practise and upload a ready recording below."));
      playScene();
    }
  };
  const stopRecording = () => {
    stopScene();
    if (recorderRef.current && recorderRef.current.state === "recording")
      recorderRef.current.stop();
  };

  const onUpload = (file: File | undefined) => {
    if (!file) return;
    startedRef.current = Date.now() - scene.duration * 1000;
    void saveDub(file, file.type || "audio/*");
  };

  const playDub = async (dub: Dub) => {
    const blob = await idbGet(dub.id);
    if (!blob) {
      setStatus(L(lang, "ملف الصوت مش موجود على الجهاز ده.", "Audio file is not on this device."));
      return;
    }
    const url = URL.createObjectURL(blob);
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(url);
    audio.playbackRate = EFFECT_RATES[dub.effect];
    (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = false;
    audioRef.current = audio;
    void audio.play();
    setSceneId(dub.sceneId);
    setEffect(dub.effect);
    playScene();
  };
  const deleteDub = async (dub: Dub) => {
    await idbDelete(dub.id);
    const next = dubs.filter((d) => d.id !== dub.id);
    setDubs(next);
    try { localStorage.setItem(META_KEY, JSON.stringify(next)); } catch { /* quota */ }
  };

  const challenges = [
    flagChallenge("recorded", "سجّل دبلجة مشهد كامل بصوتك", "Record a full scene dub in your voice"),
    flagChallenge("twoScenes", "دبلج مشهدين مختلفين", "Dub two different scenes"),
    flagChallenge("effect", "احفظ دبلجة بمؤثر صوتي (سنجاب/عملاق/سريع)", "Save a dub with a voice effect (chipmunk/giant/fast)"),
    flagChallenge("library2", "اجمع دبلجتين في مكتبتك", "Collect two dubs in your library"),
    learnChallenge, quizChallenge,
  ];

  const charX = [118, 282];
  const bounce = (who: 0 | 1) =>
    playing && activeLine?.who === who ? Math.abs(Math.sin(elapsed * 9)) * 9 : 0;

  return (
    <WowScreenShell {...props}
      titleAr="أستوديو دبلجة كرتون" titleEn="Cartoon Dubbing Studio"
      icon={<Drama className="h-5 w-5" />}
      introAr="مشاهد كرتون صامتة بتتحرك قدامك وجمل الحوار بتظهر بتوقيتها — وانت الممثل الصوتي: سجّل بصوتك الحقيقي فوق المشهد، جرّب مؤثرات صوت السنجاب والعملاق، واحفظ دبلجاتك في مكتبة على جهازك واسمعها مع المشهد. خلّص التحديات الستة واكسب شارة «نجم الدبلجة»."
      introEn="Silent cartoon scenes animate in front of you with dialogue lines appearing on cue — and you are the voice actor: record your real voice over the scene, try chipmunk and giant voice effects, and save your dubs to a device library to replay with the scene. Finish all six challenges and earn the “Dubbing Star” badge."
      badgeAr="نجم الدبلجة" badgeEn="Dubbing Star"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="dubbing"
      quizIntroAr="٨ أسئلة عن الدبلجة ومزامنة الشفايف والتمثيل بالصوت والتسجيل النضيف — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on dubbing, lip sync, voice acting and clean recording — every correct answer earns 2 real account points."
      footnoteAr="تسجيلاتك بتتحفظ على جهازك بس ومش بتتبعت لأي مكان. المشاهد والجمل أصلية مكتوبة للورشة دي للتعلم والمتعة."
      footnoteEn="Your recordings are saved only on your device and sent nowhere. Scenes and lines are original, written for this workshop for learning and fun.">
      <StationShell icon={<Clapperboard className="h-5 w-5" />}
        title={L(lang, "المشهد الصامت", "The Silent Scene")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={sceneId}
            set={(v) => { setSceneId(v); stopScene(); setElapsed(0); }}
            ariaLabel={L(lang, "المشهد", "Scene")}
            options={SCENES.map((s) => ({ id: s.id, ar: s.ar, en: s.en }))} />
        </div>
        <svg viewBox="0 0 400 230" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, `مشهد ${scene.ar}`, `${scene.en} scene`)}>
          <rect x="0" y="0" width="400" height="230" fill={scene.bg} />
          <rect x="0" y="182" width="400" height="48" fill={scene.ground} />
          {scene.id === "rocket" && (
            <g>
              {[[40,30],[90,55],[330,42],[370,80],[200,24]].map(([x,y],i) => (
                <circle key={i} cx={x} cy={y} r="2.6" fill="#fff" opacity="0.9" />
              ))}
              <g transform={`translate(200 ${118 - Math.max(0, elapsed - 10.5) * 16})`}>
                <path d="M0 -52 Q20 -22 16 22 L-16 22 Q-20 -22 0 -52Z" fill="#f4f1ea" />
                <circle cx="0" cy="-16" r="10" fill="#2471a3" />
                <path d="M-16 8 L-34 34 L-14 30Z M16 8 L34 34 L14 30Z" fill="#c93a3a" />
                {elapsed > 10.5 && (
                  <path d="M-9 24 Q0 58 9 24 Q0 36 -9 24Z" fill="#f28c28" />
                )}
              </g>
            </g>
          )}
          {scene.id === "treasure" && (
            <g>
              <path d="M322 182 Q316 128 336 100" stroke="#8a5a2b" strokeWidth="9" fill="none" strokeLinecap="round" />
              <path d="M336 100 Q306 78 282 92 M336 100 Q338 70 364 62 M336 100 Q366 84 386 100"
                stroke="#2e7d46" strokeWidth="8" fill="none" strokeLinecap="round" />
              <rect x="176" y="156" width="52" height="30" rx="5" fill="#8a5a2b" />
              <path d="M176 158 Q202 138 228 158Z" fill="#a8733a" />
              <rect x="196" y="152" width="12" height="14" rx="2" fill="#f5c542" />
            </g>
          )}
          {scene.id === "chef" && (
            <g>
              <rect x="150" y="150" width="100" height="36" rx="6" fill="#8a5a2b" />
              <ellipse cx="200" cy="148" rx="42" ry="13" fill="#5d7169" />
              <path d="M182 138 Q176 122 186 110 M202 138 Q196 120 206 108 M220 138 Q214 124 224 112"
                stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.85" strokeLinecap="round" />
            </g>
          )}
          {scene.chars.map((c, i) => {
            const who = i as 0 | 1;
            const speaking = playing && activeLine?.who === who;
            return (
              <g key={c.en} transform={`translate(${charX[i]} ${158 - bounce(who)})`}>
                <ellipse cx="0" cy="28" rx="30" ry="6" fill="#000" opacity="0.16" />
                <circle cx="0" cy="-16" r="27" fill={c.color} opacity="0.2" />
                <text x="0" y="2" textAnchor="middle" fontSize="42">{c.glyph}</text>
                {speaking && (
                  <ellipse cx="0" cy="12" rx="7"
                    ry={3 + Math.abs(Math.sin(elapsed * 14)) * 5} fill="#7a2c2c" />
                )}
                <text x="0" y="48" textAnchor="middle" fontSize="12.5" fontWeight="900"
                  fill={scene.id === "rocket" ? "#ffffff" : "#17352d"}>
                  {L(lang, c.ar, c.en)}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
          <div className="h-full transition-all duration-100"
            style={{ width: `${Math.min(100, (elapsed / scene.duration) * 100)}%`,
              background: "var(--accent)" }} />
        </div>
        <div className="mt-3 grid gap-1.5" aria-live="polite">
          {scene.lines.map((line, i) => {
            const active = playing && activeLine === line;
            const doneLine = elapsed > line.at + 3.4;
            return (
              <p key={i} className="rounded-2xl px-3.5 py-2 text-sm font-bold leading-relaxed transition"
                style={{
                  background: active ? "var(--accent-soft)" : "var(--bg)",
                  color: active ? "var(--accent)" : doneLine ? "var(--dim)" : "var(--text)",
                  border: `2px solid ${active ? "var(--accent)" : "var(--border)"}`,
                }}>
                <span className="text-xs font-black">
                  {L(lang, scene.chars[line.who].ar, scene.chars[line.who].en)}:{" "}
                </span>
                {L(lang, line.ar, line.en)}
              </p>
            );
          })}
        </div>

        <p className="mt-3.5 text-xs font-bold text-dim">
          {L(lang, "مؤثر الصوت عند التشغيل", "Voice effect on playback")}
        </p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={effect} set={setEffect}
            ariaLabel={L(lang, "مؤثر الصوت", "Voice effect")}
            options={[
              { id: "normal", ar: "صوتي الطبيعي", en: "My natural voice" },
              { id: "chipmunk", ar: "سنجاب صغير", en: "Chipmunk" },
              { id: "giant", ar: "عملاق", en: "Giant" },
              { id: "fast", ar: "سريع مرح", en: "Fast & funny" },
            ]} />
        </div>

        {micError && (
          <p className="pop-in mt-3 rounded-2xl bg-goldsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-gold" role="alert">
            {micError}
          </p>
        )}
        {status && (
          <p className="pop-in mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold text-accent" role="status">
            {status}
          </p>
        )}
        <div className="mt-3 flex gap-2">
          {recording ? (
            <button type="button" onClick={stopRecording}
              className="flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display font-bold text-white"
              style={{ background: "var(--bad)" }}>
              <Square className="h-5 w-5" /> {L(lang, "وقف التسجيل", "Stop recording")}
            </button>
          ) : (
            <button type="button" onClick={() => void startRecording()}
              className="flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white">
              <Mic className="h-5 w-5" /> {L(lang, "سجّل دبلجتك", "Record your dub")}
            </button>
          )}
          <button type="button" onClick={playScene} disabled={playing}
            className="flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 font-display text-sm font-bold text-ink disabled:opacity-50">
            <Play className="h-5 w-5" /> {L(lang, "شاهد المشهد", "Watch scene")}
          </button>
        </div>
        <button type="button" onClick={() => fileRef.current?.click()}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <Upload className="h-4 w-4" />
          {L(lang, "أو ارفع تسجيل صوتي جاهز من جهازك", "Or upload a ready audio recording")}
        </button>
        <input ref={fileRef} type="file" accept="audio/*" className="hidden"
          aria-label={L(lang, "ارفع تسجيل صوتي", "Upload audio recording")}
          onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
        {recording && (
          <p className="mt-2 flex items-center justify-center gap-2 text-sm font-black text-bad" role="status">
            <span className="h-3 w-3 animate-pulse rounded-full bg-bad" />
            {L(lang, "بيتسجل… مثّل بصوتك مع الجمل!", "Recording… act with your voice along the lines!")}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Volume2 className="h-5 w-5" />}
        title={L(lang, "مكتبة دبلجاتك", "Your Dub Library")}>
        {dubs.length === 0 ? (
          <p className="mt-2.5 text-sm text-dim">
            {L(lang, "لسه مفيش دبلجات محفوظة — سجّل أول مشهد بصوتك.",
              "No saved dubs yet — record your first scene in your voice.")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {dubs.map((dub) => {
              const sc = SCENES.find((s) => s.id === dub.sceneId);
              return (
                <li key={dub.id}
                  className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                  <Drama className="h-4 w-4 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-bold text-ink">
                      {sc ? L(lang, sc.ar, sc.en) : dub.sceneId}
                    </span>
                    <span className="block text-xs text-dim">
                      {dub.effect === "normal" ? L(lang, "صوت طبيعي", "Natural voice")
                        : dub.effect === "chipmunk" ? L(lang, "سنجاب", "Chipmunk")
                        : dub.effect === "giant" ? L(lang, "عملاق", "Giant")
                        : L(lang, "سريع مرح", "Fast & funny")}
                      {" · "}{fmtNum(lang, dub.durationSec)} {L(lang, "ثانية", "sec")}
                    </span>
                  </span>
                  <button type="button" onClick={() => void playDub(dub)}
                    className="flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-3.5 text-xs font-bold text-white">
                    <Play className="h-3.5 w-3.5" /> {L(lang, "اسمع مع المشهد", "Play with scene")}
                  </button>
                  <button type="button" onClick={() => void deleteDub(dub)}
                    aria-label={L(lang, "امسح الدبلجة", "Delete dub")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-bad">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
