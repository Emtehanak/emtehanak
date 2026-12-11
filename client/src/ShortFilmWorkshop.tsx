// ورشة صناعة فيلم قصير — the short film workshop.
// (Life-skills queue #7 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// Plan a short film end to end on your phone: write the script
// (title, genre, logline and the classic three acts) and build a
// storyboard scene by scene — each scene carries its shot type,
// planned seconds and dialogue line, with a live runtime estimate
// and dialogue speaking-time. Then learn the camera's language in
// an interactive frame: 7 shot types (extreme wide to extreme
// close-up, over-the-shoulder and POV) and 5 camera angles, with
// the rule-of-thirds grid. A phone-shooting station covers the
// 10-point pre-shoot checklist, a lighting-direction simulator
// (front / side / back / top) and a resolution + frame-rate
// storage calculator. The editing station turns the storyboard
// into a proportional timeline and lets you pick transitions, a
// colour grade (previewed live), music, subtitles and export
// quality with a file-size estimate. Six learn cards, six
// challenges and an 8-question final quiz paying real account
// points through recordChallengeResult (kind "shortfilm", 2 points
// per correct answer). The film plan and progress persist on the
// device; finishing all six challenges earns the «المخرج الصغير»
// (Little Director) badge. Bitrates and speaking rates are
// teaching approximations; the safety card covers permissions,
// privacy and music rights.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Camera, Check, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Clapperboard, Clock3, Dices, Film,
  GraduationCap, Lightbulb, Moon, Music, Plus, RotateCcw,
  Scissors, ShieldCheck, Smartphone, Sparkles, Sun, Target,
  Trash2, Trophy, Type, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtClock = (lang: Lang, secs: number) => {
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  const raw = `${m}:${String(s).padStart(2, "0")}`;
  return lang === "ar" ? arDigits(raw) : raw;
};

// ------------------------------------------------------------------
// Shot types and camera angles — the camera's language.
// ------------------------------------------------------------------
type ShotId = "ews" | "ws" | "ms" | "cu" | "ecu" | "ots" | "pov";
interface ShotDef {
  id: ShotId; abbr: string;
  ar: string; en: string;
  descAr: string; descEn: string;
  useAr: string; useEn: string;
  scale: number; // figure scale inside the frame
  y: number; // figure vertical offset, % of frame height
}
const SHOTS: ShotDef[] = [
  { id: "ews", abbr: "EWS", ar: "لقطة واسعة جدًا", en: "Extreme Wide Shot", scale: 0.34, y: 34,
    descAr: "المكان هو البطل: الشخص صغير جدًا وسط المنظر كله.",
    descEn: "The place is the hero: the person is tiny inside the whole view.",
    useAr: "افتتاحية الفيلم: نعرّف المشاهد إحنا فين — مدينة، صحراء، مدرسة من بعيد.",
    useEn: "The film's opening: tell the viewer where we are — a city, a desert, a school from afar." },
  { id: "ws", abbr: "WS", ar: "لقطة واسعة", en: "Wide Shot", scale: 0.62, y: 18,
    descAr: "الشخص كامل من رأسه لقدميه مع مساحة حوله.",
    descEn: "The whole person, head to feet, with space around them.",
    useAr: "الحركة والمشي والرقص وعلاقة الشخص بالمكان اللي حواليه.",
    useEn: "Movement, walking, dancing, and how the person relates to the space around them." },
  { id: "ms", abbr: "MS", ar: "لقطة متوسطة", en: "Medium Shot", scale: 1.05, y: 2,
    descAr: "من الوسط لفوق: نشوف الوش والإيدين وحركة الجسم.",
    descEn: "From the waist up: we see the face, hands and body language.",
    useAr: "الحوار العادي بين شخصين — أكتر لقطة مستخدمة في الأفلام.",
    useEn: "Ordinary dialogue between two people — the most used shot in films." },
  { id: "cu", abbr: "CU", ar: "لقطة قريبة", en: "Close-Up", scale: 1.9, y: -16,
    descAr: "الوش بيملأ الشاشة: كل تعبير باين.",
    descEn: "The face fills the screen: every expression shows.",
    useAr: "المشاعر القوية: فرحة، خوف، دمعة — لحظة ما المشاهد يحس بالبطل.",
    useEn: "Strong feelings: joy, fear, a tear — the moment the viewer feels with the hero." },
  { id: "ecu", abbr: "ECU", ar: "لقطة قريبة جدًا", en: "Extreme Close-Up", scale: 3.4, y: -42,
    descAr: "تفصيلة واحدة بس: عين، إيد بترتعش، عقرب ساعة.",
    descEn: "One single detail: an eye, a trembling hand, a clock's hand.",
    useAr: "التشويق والتفاصيل المهمة اللي عايز المشاهد ما يفوّتهاش.",
    useEn: "Suspense and the crucial detail you don't want the viewer to miss." },
  { id: "ots", abbr: "OTS", ar: "من فوق الكتف", en: "Over-the-Shoulder", scale: 1.25, y: -4,
    descAr: "كتف ورأس شخص في المقدمة، ووش اللي بيكلمه قدامنا.",
    descEn: "One person's shoulder and head in front, the face they're talking to beyond.",
    useAr: "المحادثات: نحس إننا واقفين معاهم في نفس المكان.",
    useEn: "Conversations: we feel like we're standing right there with them." },
  { id: "pov", abbr: "POV", ar: "وجهة نظر البطل", en: "Point of View", scale: 0.8, y: 10,
    descAr: "الكاميرا هي عين البطل: بنشوف اللي هو شايفه بالظبط.",
    descEn: "The camera is the hero's eye: we see exactly what they see.",
    useAr: "الاندماج الكامل: جري، اكتشاف، أو مفاجأة بتحصل للبطل.",
    useEn: "Total immersion: running, discovering, or a surprise hitting the hero." },
];
type AngleId = "eye" | "high" | "low" | "dutch" | "bird";
const ANGLES: { id: AngleId; ar: string; en: string; descAr: string; descEn: string }[] = [
  { id: "eye", ar: "مستوى العين", en: "Eye Level",
    descAr: "الكاميرا في مستوى عين الشخص: طبيعي وصادق، كأننا بنكلمه وش لوش.",
    descEn: "The camera at the person's eye level: natural and honest, like talking face to face." },
  { id: "high", ar: "زاوية عالية", en: "High Angle",
    descAr: "الكاميرا فوق وباصة لتحت: الشخص يبان أصغر وأضعف أو تايه.",
    descEn: "The camera above looking down: the person looks smaller, weaker or lost." },
  { id: "low", ar: "زاوية منخفضة", en: "Low Angle",
    descAr: "الكاميرا تحت وباصة لفوق: الشخص يبان ضخم وقوي وبطل.",
    descEn: "The camera below looking up: the person looks huge, powerful, heroic." },
  { id: "dutch", ar: "زاوية مائلة", en: "Dutch Angle",
    descAr: "الكاميرا مايلة على جنب: إحساس بالقلق والتوتر وإن في حاجة غلط.",
    descEn: "The camera tilted sideways: a feeling of unease, tension, something is wrong." },
  { id: "bird", ar: "من فوق خالص", en: "Bird's-Eye View",
    descAr: "من أعلى نقطة لتحت مباشرة: خريطة حية للمكان وحركة الناس فيه.",
    descEn: "From directly overhead: a living map of the place and the people moving in it." },
];

const GENRES: { id: string; ar: string; en: string }[] = [
  { id: "comedy", ar: "كوميدي", en: "Comedy" },
  { id: "drama", ar: "دراما", en: "Drama" },
  { id: "adventure", ar: "مغامرة", en: "Adventure" },
  { id: "mystery", ar: "غموض", en: "Mystery" },
  { id: "documentary", ar: "وثائقي", en: "Documentary" },
  { id: "animation", ar: "رسوم متحركة", en: "Animation" },
];
const IDEAS: { ar: string; en: string }[] = [
  { ar: "قطة الشارع اللي بتسرق ساندويتش البطل كل يوم، لحد ما يكتشف إنها بتأكّل عيالها.",
    en: "The street cat that steals the hero's sandwich every day — until he discovers she feeds her kittens." },
  { ar: "ولد بيخاف يتكلم قدام الفصل، ويلاقي صوته وهو بيعلّق على ماتش كورة في الحوش.",
    en: "A boy afraid to speak in class finds his voice commentating a football match in the schoolyard." },
  { ar: "جدّة بتعلم حفيدتها وصفة سرية، وكل خطوة في الوصفة بتحكي ذكرى من زمان.",
    en: "A grandmother teaches her granddaughter a secret recipe, and every step tells an old memory." },
  { ar: "رسالة في إزازة بتوصل لشط النيل بعد ٥٠ سنة، وطفل بيحاول يوصلها لصاحبها.",
    en: "A message in a bottle reaches the Nile bank after 50 years, and a child tries to deliver it." },
  { ar: "روبوت صغير في ورشة بيحلم يطير، وبيجمع قطع من كل جار في الشارع.",
    en: "A little robot in a workshop dreams of flying and collects a part from every neighbour." },
  { ar: "فريق حيّ صغير بيتدرب في زقاق ضيق وبيكسب بطولة الحواري بالذكاء مش بالقوة.",
    en: "A small neighbourhood team trains in a narrow alley and wins the street league with brains, not muscle." },
];

// ------------------------------------------------------------------
// Persistent store: the film plan + progress.
// ------------------------------------------------------------------
interface Scene {
  id: string; desc: string; shot: ShotId; secs: number; dialogue: string;
}
interface FilmStore {
  title: string; genre: string; logline: string;
  act1: string; act2: string; act3: string;
  scenes: Scene[];
  viewedShots: string[]; viewedAngles: string[];
  checklist: string[];
  transition: string; grade: string; music: string;
  subtitles: string; exportRes: string;
  storyboard: boolean; shotsExplored: boolean;
  shootReady: boolean; editPlan: boolean;
  cardsRead: number[]; quizBest: number;
}
const STORE_KEY = "emtehanak-shortfilm-v1";
let sceneSeq = 0;
const newSceneId = () => `sc-${Date.now()}-${sceneSeq++}`;
function starterScenes(): Scene[] {
  return [
    { id: newSceneId(), desc: "", shot: "ews", secs: 8, dialogue: "" },
    { id: newSceneId(), desc: "", shot: "ms", secs: 12, dialogue: "" },
    { id: newSceneId(), desc: "", shot: "cu", secs: 6, dialogue: "" },
  ];
}
function emptyStore(): FilmStore {
  return {
    title: "", genre: "drama", logline: "", act1: "", act2: "", act3: "",
    scenes: starterScenes(),
    viewedShots: [], viewedAngles: [], checklist: [],
    transition: "", grade: "", music: "", subtitles: "", exportRes: "",
    storyboard: false, shotsExplored: false, shootReady: false, editPlan: false,
    cardsRead: [], quizBest: 0,
  };
}
function loadStore(): FilmStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const p = JSON.parse(raw) as Partial<FilmStore>;
    const base = emptyStore();
    const shotIds = new Set(SHOTS.map((s) => s.id));
    const scenes = Array.isArray(p.scenes)
      ? p.scenes.filter((s): s is Scene =>
          !!s && typeof s === "object" && typeof s.desc === "string")
          .map((s) => ({
            id: typeof s.id === "string" ? s.id : newSceneId(),
            desc: s.desc.slice(0, 200),
            shot: shotIds.has(s.shot) ? s.shot : "ms",
            secs: Math.min(60, Math.max(2, Math.round(s.secs) || 8)),
            dialogue: typeof s.dialogue === "string" ? s.dialogue.slice(0, 200) : "",
          }))
      : base.scenes;
    return {
      ...base, ...p,
      title: typeof p.title === "string" ? p.title.slice(0, 80) : "",
      logline: typeof p.logline === "string" ? p.logline.slice(0, 300) : "",
      act1: typeof p.act1 === "string" ? p.act1.slice(0, 300) : "",
      act2: typeof p.act2 === "string" ? p.act2.slice(0, 300) : "",
      act3: typeof p.act3 === "string" ? p.act3.slice(0, 300) : "",
      scenes: scenes.length > 0 ? scenes : base.scenes,
      viewedShots: Array.isArray(p.viewedShots) ? p.viewedShots.filter((x) => typeof x === "string") : [],
      viewedAngles: Array.isArray(p.viewedAngles) ? p.viewedAngles.filter((x) => typeof x === "string") : [],
      checklist: Array.isArray(p.checklist) ? p.checklist.filter((x) => typeof x === "string") : [],
      cardsRead: Array.isArray(p.cardsRead) ? p.cardsRead.filter((x) => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return emptyStore();
  }
}
function saveStore(s: FilmStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

const CHECKLIST: { id: string; ar: string; en: string }[] = [
  { id: "lens", ar: "نضّفت عدسة الكاميرا بقطعة قماش ناعمة", en: "Cleaned the camera lens with a soft cloth" },
  { id: "horizontal", ar: "بصوّر بالعرض (أفقي) زي شاشة السينما", en: "Shooting horizontally, like a cinema screen" },
  { id: "focus", ar: "ثبّت التركيز والإضاءة بالضغط المطوّل على وش البطل", en: "Locked focus and exposure with a long press on the hero's face" },
  { id: "light", ar: "النور جاي على وش الممثل مش وراه", en: "Light falls on the actor's face, not behind them" },
  { id: "stable", ar: "الموبايل ثابت: حامل أو مسنود على حاجة تقيلة", en: "Phone is steady: a tripod or resting on something heavy" },
  { id: "quiet", ar: "المكان هادي وقريب من الممثل عشان الصوت يبقى واضح", en: "Quiet place, close to the actor so voices are clear" },
  { id: "airplane", ar: "وضع الطيران شغال عشان مكالمة ما تبوّظش اللقطة", en: "Airplane mode on, so a call can't ruin the take" },
  { id: "storage", ar: "فيه مساحة فاضية وبطارية مشحونة", en: "Free storage space and a charged battery" },
  { id: "clap", ar: "هبدأ كل لقطة بتصفيقة عشان أزامن الصوت في المونتاج", en: "I'll start each take with a clap to sync sound in editing" },
  { id: "permission", ar: "استأذنت الناس اللي هتظهر وصاحب المكان", en: "Asked permission from the people filming and the place's owner" },
];

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: FilmStore) => boolean;
  progress: (s: FilmStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "storyboard",
    ar: "اكتب فيلمك: عنوان و٣ فصول وستوري بورد ٦ مشاهد على الأقل بـ٣ أنواع لقطات مختلفة",
    en: "Write your film: a title, 3 acts and a storyboard of at least 6 scenes using 3 different shot types",
    done: (s) => s.storyboard,
    progress: (s) => s.storyboard ? "1/1"
      : `${Math.min(s.scenes.filter((x) => x.desc.trim()).length, 6)}/6`,
  },
  {
    id: "shots",
    ar: "اتعرّف على لغة الكاميرا: جرّب أنواع اللقطات السبعة والزوايا الخمس كلها",
    en: "Learn the camera's language: try all 7 shot types and all 5 angles",
    done: (s) => s.shotsExplored,
    progress: (s) => s.shotsExplored ? "1/1"
      : `${Math.min(s.viewedShots.length, 7) + Math.min(s.viewedAngles.length, 5)}/12`,
  },
  {
    id: "shoot",
    ar: "جهّز للتصوير: علّم على ٨ بنود على الأقل من قائمة التصوير بالموبايل",
    en: "Get shoot-ready: tick at least 8 items on the phone-shooting checklist",
    done: (s) => s.shootReady,
    progress: (s) => `${Math.min(s.checklist.length, 8)}/8`,
  },
  {
    id: "edit",
    ar: "خطة مونتاج كاملة: انتقال وتدرّج لوني وموسيقى وترجمة وجودة تصدير",
    en: "A complete editing plan: transition, colour grade, music, subtitles and export quality",
    done: (s) => s.editPlan,
    progress: (s) => s.editPlan ? "1/1"
      : `${[s.transition, s.grade, s.music, s.subtitles, s.exportRes].filter(Boolean).length}/5`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

function StationShell({ icon, title, children }: {
  icon: React.ReactNode; title: string; children: React.ReactNode;
}) {
  return (
    <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function StatCard({ label, value, color }: {
  label: string; value: string; color?: string;
}) {
  return (
    <div className="rounded-2xl bg-accentsoft px-2 py-2.5 text-center">
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}

function Chip({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className="min-h-10 rounded-full border-2 px-3 py-1.5 font-display text-sm font-bold"
      style={{
        borderColor: active ? "var(--accent)" : "var(--border)",
        background: active ? "var(--accent-soft)" : "var(--bg)",
        color: active ? "var(--accent)" : "var(--text)",
      }}>
      {children}
    </button>
  );
}

// ------------------------------------------------------------------
// Station 1: script & storyboard.
// ------------------------------------------------------------------
function ScriptStation({ lang, store, update }: {
  lang: Lang; store: FilmStore;
  update: (fn: (s: FilmStore) => FilmStore) => void;
}) {
  const [newDesc, setNewDesc] = useState("");
  const [newShot, setNewShot] = useState<ShotId>("ms");
  const [newSecs, setNewSecs] = useState(8);
  const [newDialogue, setNewDialogue] = useState("");
  const [formError, setFormError] = useState("");
  const [ideaIdx, setIdeaIdx] = useState<number | null>(null);

  const totalSecs = store.scenes.reduce((sum, s) => sum + s.secs, 0);
  const dialogueWords = store.scenes.reduce(
    (sum, s) => sum + s.dialogue.trim().split(/\s+/).filter(Boolean).length, 0);
  // Speaking pace teaching estimate: ~130 words a minute.
  const speakSecs = Math.round((dialogueWords / 130) * 60);
  const distinctShots = new Set(store.scenes.map((s) => s.shot)).size;
  const written = store.scenes.filter((s) => s.desc.trim()).length;

  const rollIdea = () => {
    let next = Math.floor(Math.random() * IDEAS.length);
    if (next === ideaIdx) next = (next + 1) % IDEAS.length;
    setIdeaIdx(next);
    const idea = IDEAS[next];
    if (idea) update((s) => ({ ...s, logline: lang === "ar" ? idea.ar : idea.en }));
  };

  const addScene = () => {
    if (!newDesc.trim()) {
      setFormError(L(lang, "اكتب وصف المشهد الأول — إيه اللي هيحصل قدام الكاميرا؟",
        "Write the scene description first — what happens in front of the camera?"));
      return;
    }
    setFormError("");
    update((s) => ({
      ...s,
      scenes: [...s.scenes, {
        id: newSceneId(), desc: newDesc.trim().slice(0, 200),
        shot: newShot, secs: newSecs, dialogue: newDialogue.trim().slice(0, 200),
      }],
    }));
    setNewDesc(""); setNewDialogue("");
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    update((s) => {
      const scenes = [...s.scenes];
      const target = idx + dir;
      if (target < 0 || target >= scenes.length) return s;
      const a = scenes[idx]; const b = scenes[target];
      if (!a || !b) return s;
      scenes[idx] = b; scenes[target] = a;
      return { ...s, scenes };
    });
  };

  const patchScene = (id: string, patch: Partial<Scene>) =>
    update((s) => ({ ...s, scenes: s.scenes.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const inputCls = "w-full rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm font-bold text-ink outline-none focus:border-[var(--accent)]";
  const acts: { key: "act1" | "act2" | "act3"; ar: string; en: string; phAr: string; phEn: string }[] = [
    { key: "act1", ar: "الفصل الأول — البداية والمشكلة", en: "Act 1 — Setup & problem",
      phAr: "نعرّف البطل وعالمه، وبعدين تحصل المشكلة اللي هتحرّك الفيلم…",
      phEn: "Meet the hero and their world, then the problem that drives the film…" },
    { key: "act2", ar: "الفصل الثاني — المحاولات والعقبات", en: "Act 2 — Attempts & obstacles",
      phAr: "البطل بيحاول وبيفشل وبيتعلم، وكل مرة الموضوع بيصعب أكتر…",
      phEn: "The hero tries, fails and learns, and it keeps getting harder…" },
    { key: "act3", ar: "الفصل الثالث — الذروة والحل", en: "Act 3 — Climax & resolution",
      phAr: "أكبر لحظة توتر، وبعدها الحل — والبطل اتغير إزاي؟",
      phEn: "The biggest moment of tension, then the resolution — how has the hero changed?" },
  ];

  return (
    <StationShell icon={<Clapperboard className="h-5 w-5" />}
      title={L(lang, "السيناريو والستوري بورد", "Script & Storyboard")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل فيلم عظيم بيبدأ على الورق: فكرة في سطر واحد، وثلاثة فصول، وبعدين ستوري بورد — كل مشهد مرسوم في خيالك قبل ما الكاميرا تشتغل، بنوع لقطته ومدته وحوارُه. كده يوم التصوير بيبقى تنفيذ، مش تخبط.",
          "Every great film starts on paper: a one-line idea, three acts, then a storyboard — every scene pictured before the camera rolls, with its shot type, duration and dialogue. Shoot day becomes execution, not guessing.")}
      </p>

      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="film-title">
        {L(lang, "عنوان فيلمك", "Your film's title")}
      </label>
      <input id="film-title" className={`${inputCls} mt-1`} value={store.title} maxLength={80}
        placeholder={L(lang, "مثال: ساندويتش القطة", "e.g. The Cat's Sandwich")}
        onChange={(e) => update((s) => ({ ...s, title: e.target.value }))} />

      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "النوع", "Genre")}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {GENRES.map((g) => (
          <Chip key={g.id} active={store.genre === g.id}
            onClick={() => update((s) => ({ ...s, genre: g.id }))}>
            {L(lang, g.ar, g.en)}
          </Chip>
        ))}
      </div>

      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="film-logline">
        {L(lang, "الفكرة في سطر واحد (Logline)", "The idea in one line (logline)")}
      </label>
      <div className="mt-1 flex gap-2">
        <input id="film-logline" className={inputCls} value={store.logline} maxLength={300}
          placeholder={L(lang, "مين البطل؟ عايز إيه؟ وإيه اللي واقف في طريقه؟",
            "Who is the hero? What do they want? What stands in their way?")}
          onChange={(e) => update((s) => ({ ...s, logline: e.target.value }))} />
        <button type="button" onClick={rollIdea}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-line bg-bg px-3 font-display text-sm font-bold text-ink">
          <Dices className="h-4 w-4 text-accent" />
          {L(lang, "فكرة جاهزة", "Idea dice")}
        </button>
      </div>

      <div className="mt-3 grid gap-2.5">
        {acts.map((a) => (
          <div key={a.key}>
            <label className="block text-sm font-bold text-ink" htmlFor={`film-${a.key}`}>
              {L(lang, a.ar, a.en)}
            </label>
            <textarea id={`film-${a.key}`} rows={2} maxLength={300}
              className={`${inputCls} mt-1 resize-none`} value={store[a.key]}
              placeholder={L(lang, a.phAr, a.phEn)}
              onChange={(e) => update((s) => ({ ...s, [a.key]: e.target.value }))} />
          </div>
        ))}
      </div>

      <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-bold text-ink">
        <Film className="h-4 w-4 text-accent" />
        {L(lang, "الستوري بورد — مشهد مشهد", "The storyboard — scene by scene")}
      </h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "مشاهد مكتوبة", "Scenes written")}
          value={`${fmtNum(lang, written)}/${fmtNum(lang, store.scenes.length)}`} />
        <StatCard label={L(lang, "مدة الفيلم المتوقعة", "Estimated runtime")}
          value={fmtClock(lang, totalSecs)} />
        <StatCard label={L(lang, "أنواع لقطات مستخدمة", "Shot types used")}
          value={fmtNum(lang, distinctShots)} />
        <StatCard label={L(lang, "وقت الحوار تقريبًا", "Dialogue time ≈")}
          value={fmtClock(lang, speakSecs)} />
      </div>
      {speakSecs > totalSecs && dialogueWords > 0 && (
        <p className="pop-in mt-2 rounded-2xl px-3 py-2 text-sm font-bold"
          style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">
          {L(lang,
            "خلي بالك: الحوار أطول من مدة المشاهد — زوّد ثواني المشاهد أو اختصر الكلام.",
            "Careful: the dialogue is longer than the scenes — add seconds or trim the lines.")}
        </p>
      )}

      <ol className="mt-3 grid gap-2.5">
        {store.scenes.map((scene, idx) => {
          const shot = SHOTS.find((s) => s.id === scene.shot);
          return (
            <li key={scene.id} className="rounded-2xl border border-line bg-bg p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-black text-white">
                  {fmtNum(lang, idx + 1)}
                </span>
                <span className="rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-black text-accent" dir="ltr">
                  {shot?.abbr}
                </span>
                <span className="text-xs font-bold text-dim">
                  {shot ? L(lang, shot.ar, shot.en) : ""} · {fmtNum(lang, scene.secs)}{L(lang, " ث", "s")}
                </span>
                <span className="ms-auto flex shrink-0 gap-1">
                  <button type="button" aria-label={L(lang, "انقل المشهد لأعلى", "Move scene up")}
                    onClick={() => moveScene(idx, -1)} disabled={idx === 0}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink disabled:opacity-35">
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={L(lang, "انقل المشهد لأسفل", "Move scene down")}
                    onClick={() => moveScene(idx, 1)} disabled={idx === store.scenes.length - 1}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink disabled:opacity-35">
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={L(lang, "احذف المشهد", "Delete scene")}
                    onClick={() => update((s) => ({ ...s, scenes: s.scenes.filter((x) => x.id !== scene.id) }))}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface"
                    style={{ color: "var(--bad)" }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </div>
              <input aria-label={L(lang, `وصف المشهد ${idx + 1}`, `Scene ${idx + 1} description`)}
                className={`${inputCls} mt-2`} value={scene.desc} maxLength={200}
                placeholder={L(lang, "إيه اللي هيحصل قدام الكاميرا في المشهد ده؟",
                  "What happens in front of the camera in this scene?")}
                onChange={(e) => patchScene(scene.id, { desc: e.target.value })} />
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {SHOTS.map((s) => (
                  <button key={s.id} type="button" aria-pressed={scene.shot === s.id}
                    aria-label={L(lang, s.ar, s.en)}
                    onClick={() => patchScene(scene.id, { shot: s.id })}
                    className="min-h-9 rounded-full border-2 px-2.5 py-1 text-xs font-black"
                    style={{
                      borderColor: scene.shot === s.id ? "var(--accent)" : "var(--border)",
                      background: scene.shot === s.id ? "var(--accent-soft)" : "var(--surface)",
                      color: scene.shot === s.id ? "var(--accent)" : "var(--dim)",
                    }} dir="ltr">
                    {s.abbr}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Clock3 className="h-4 w-4 shrink-0 text-accent" />
                <input type="range" min={2} max={60} step={1} value={scene.secs}
                  aria-label={L(lang, `مدة المشهد ${idx + 1} بالثواني`, `Scene ${idx + 1} duration in seconds`)}
                  className="flex-1 accent-[var(--accent)]"
                  onChange={(e) => patchScene(scene.id, { secs: Number(e.target.value) })} />
                <span className="w-14 shrink-0 text-center text-sm font-black text-ink">
                  {fmtNum(lang, scene.secs)}{L(lang, " ثانية", " sec")}
                </span>
              </div>
              <input aria-label={L(lang, `حوار المشهد ${idx + 1}`, `Scene ${idx + 1} dialogue`)}
                className={`${inputCls} mt-1`} value={scene.dialogue} maxLength={200}
                placeholder={L(lang, "جملة الحوار في المشهد (اختياري)…",
                  "The dialogue line in this scene (optional)…")}
                onChange={(e) => patchScene(scene.id, { dialogue: e.target.value })} />
            </li>
          );
        })}
      </ol>

      <div className="mt-3 rounded-2xl border-2 border-dashed border-line p-3">
        <p className="font-display text-sm font-bold text-ink">
          {L(lang, "ضيف مشهد جديد", "Add a new scene")}
        </p>
        <input aria-label={L(lang, "وصف المشهد الجديد", "New scene description")}
          className={`${inputCls} mt-2`} value={newDesc} maxLength={200}
          placeholder={L(lang, "وصف المشهد…", "Scene description…")}
          onChange={(e) => setNewDesc(e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SHOTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={newShot === s.id}
              aria-label={L(lang, s.ar, s.en)} onClick={() => setNewShot(s.id)}
              className="min-h-9 rounded-full border-2 px-2.5 py-1 text-xs font-black"
              style={{
                borderColor: newShot === s.id ? "var(--accent)" : "var(--border)",
                background: newShot === s.id ? "var(--accent-soft)" : "var(--bg)",
                color: newShot === s.id ? "var(--accent)" : "var(--dim)",
              }} dir="ltr">
              {s.abbr}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Clock3 className="h-4 w-4 shrink-0 text-accent" />
          <input type="range" min={2} max={60} step={1} value={newSecs}
            aria-label={L(lang, "مدة المشهد الجديد بالثواني", "New scene duration in seconds")}
            className="flex-1 accent-[var(--accent)]"
            onChange={(e) => setNewSecs(Number(e.target.value))} />
          <span className="w-14 shrink-0 text-center text-sm font-black text-ink">
            {fmtNum(lang, newSecs)}{L(lang, " ثانية", " sec")}
          </span>
        </div>
        <input aria-label={L(lang, "حوار المشهد الجديد", "New scene dialogue")}
          className={`${inputCls} mt-1`} value={newDialogue} maxLength={200}
          placeholder={L(lang, "جملة الحوار (اختياري)…", "Dialogue line (optional)…")}
          onChange={(e) => setNewDialogue(e.target.value)} />
        {formError && (
          <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>
        )}
        <button type="button" onClick={addScene}
          className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Plus className="h-5 w-5" /> {L(lang, "ضيف المشهد للستوري بورد", "Add scene to storyboard")}
        </button>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2: shot types & camera angles in an interactive frame.
// ------------------------------------------------------------------
function Figure({ color = "#17352d" }: { color?: string }) {
  return (
    <svg viewBox="0 0 100 220" className="h-full w-full" aria-hidden="true">
      <circle cx="50" cy="26" r="20" fill="#f2c79b" />
      <path d="M30 22a20 20 0 0 1 40 0l0-6a20 14 0 0 0-40 0z" fill="#3a2a1c" />
      <circle cx="43" cy="26" r="2.4" fill="#17352d" />
      <circle cx="57" cy="26" r="2.4" fill="#17352d" />
      <path d="M43 36q7 5 14 0" stroke="#17352d" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M28 58q22-12 44 0l6 62-16 2-4-44-2 82-12 0-4-70-4 70-12 0-2-82-4 44-16-2z" fill={color} />
      <rect x="34" y="196" width="14" height="8" rx="3" fill="#3a2a1c" />
      <rect x="54" y="196" width="14" height="8" rx="3" fill="#3a2a1c" />
    </svg>
  );
}

function ShotStation({ lang, store, update }: {
  lang: Lang; store: FilmStore;
  update: (fn: (s: FilmStore) => FilmStore) => void;
}) {
  const [shotId, setShotId] = useState<ShotId>("ms");
  const [angleId, setAngleId] = useState<AngleId>("eye");
  const [grid, setGrid] = useState(true);
  const shot = SHOTS.find((s) => s.id === shotId) ?? SHOTS[2]!;
  const angle = ANGLES.find((a) => a.id === angleId) ?? ANGLES[0]!;

  const pickShot = (id: ShotId) => {
    setShotId(id);
    update((s) => s.viewedShots.includes(id) ? s : { ...s, viewedShots: [...s.viewedShots, id] });
  };
  const pickAngle = (id: AngleId) => {
    setAngleId(id);
    update((s) => s.viewedAngles.includes(id) ? s : { ...s, viewedAngles: [...s.viewedAngles, id] });
  };

  const angleTransform =
    angleId === "dutch" ? "rotate(-7deg)"
    : angleId === "low" ? "scaleY(1.08) translateY(3%)"
    : angleId === "high" ? "scaleY(0.86) translateY(-4%)"
    : angleId === "bird" ? "scaleY(0.55) translateY(-16%)"
    : "none";

  return (
    <StationShell icon={<Camera className="h-5 w-5" />}
      title={L(lang, "أنواع اللقطات وزوايا الكاميرا", "Shot Types & Camera Angles")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "الكاميرا بتتكلم: قربها وبعدها وزاويتها بيقولوا للمشاهد يحس بإيه من غير ولا كلمة. جرّب اللقطات السبعة والزوايا الخمس وشوف البطل بيكبر ويصغر ويقوى ويضعف إزاي جوه الكادر.",
          "The camera talks: its distance and angle tell the viewer what to feel without a single word. Try all 7 shots and 5 angles and watch the hero grow, shrink, gain power or lose it inside the frame.")}
      </p>

      <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl border border-line"
        style={{ background: "linear-gradient(180deg,#bfe3f2 0%,#e8f4e4 62%,#9cc184 62.5%,#7da864 100%)" }}
        role="img"
        aria-label={L(lang,
          `كادر تجريبي: ${shot.ar} بزاوية ${angle.ar}`,
          `Preview frame: ${shot.en} at a ${angle.en} angle`)}>
        <div className="absolute inset-0 transition-transform duration-500" style={{ transform: angleTransform }}>
          <div className="absolute rounded-full" style={{
            width: "11%", aspectRatio: "1", top: "9%", insetInlineStart: "7%",
            background: "#ffd94d", boxShadow: "0 0 24px 8px rgba(255,217,77,.55)",
          }} />
          <div className="absolute" style={{ bottom: "36%", insetInlineStart: "4%", width: "16%", height: "26%" }}>
            <svg viewBox="0 0 100 120" className="h-full w-full" aria-hidden="true">
              <rect x="44" y="70" width="12" height="50" fill="#7a5a3a" />
              <circle cx="50" cy="42" r="36" fill="#4e8a4a" />
              <circle cx="26" cy="60" r="22" fill="#5d9c55" />
              <circle cx="74" cy="60" r="22" fill="#437a40" />
            </svg>
          </div>
          <div className="absolute" style={{ bottom: "37%", insetInlineEnd: "5%", width: "20%", height: "24%" }}>
            <svg viewBox="0 0 120 100" className="h-full w-full" aria-hidden="true">
              <path d="M10 45 L60 8 L110 45z" fill="#b5533c" />
              <rect x="22" y="45" width="76" height="55" fill="#f4e3c2" />
              <rect x="50" y="66" width="20" height="34" fill="#7a5a3a" />
              <rect x="28" y="54" width="16" height="16" fill="#9fd4e8" />
              <rect x="76" y="54" width="16" height="16" fill="#9fd4e8" />
            </svg>
          </div>
          {shotId === "pov" ? (
            <>
              <div className="absolute" style={{ bottom: "30%", insetInlineStart: "38%", width: "24%", height: "34%" }}>
                <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
                  <circle cx="50" cy="34" r="24" fill="#e8a13a" />
                  <path d="M50 12q4-12 16-14" stroke="#4e8a4a" strokeWidth="6" fill="none" strokeLinecap="round" />
                  <ellipse cx="38" cy="26" rx="7" ry="11" fill="#fff" opacity=".45" transform="rotate(-18 38 26)" />
                </svg>
              </div>
              <div className="absolute bottom-0" style={{ insetInlineStart: "16%", width: "20%", height: "30%" }}>
                <svg viewBox="0 0 80 100" className="h-full w-full" aria-hidden="true">
                  <path d="M8 100 L34 34 q4-10 14-6 l14 8 q8 5 4 14 L44 100z" fill="#f2c79b" />
                </svg>
              </div>
              <div className="absolute bottom-0" style={{ insetInlineEnd: "16%", width: "20%", height: "30%", transform: "scaleX(-1)" }}>
                <svg viewBox="0 0 80 100" className="h-full w-full" aria-hidden="true">
                  <path d="M8 100 L34 34 q4-10 14-6 l14 8 q8 5 4 14 L44 100z" fill="#f2c79b" />
                </svg>
              </div>
            </>
          ) : (
            <div className="absolute transition-all duration-500" style={{
              height: `${shot.scale * 52}%`,
              aspectRatio: "100 / 220",
              bottom: `${shot.y - 14}%`,
              insetInlineStart: shotId === "ots" ? "56%" : "50%",
              transform: "translateX(-50%)",
            }}>
              <Figure />
            </div>
          )}
          {shotId === "ots" && (
            <div className="absolute bottom-0 transition-all duration-500" style={{
              height: "96%", aspectRatio: "100 / 220", insetInlineStart: "6%",
              filter: "blur(1.5px)", opacity: 0.92,
            }}>
              <Figure color="#5b4a8a" />
            </div>
          )}
        </div>
        {grid && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-y-0" style={{ insetInlineStart: "33.3%", width: 1, background: "rgba(255,255,255,.75)" }} />
            <div className="absolute inset-y-0" style={{ insetInlineStart: "66.6%", width: 1, background: "rgba(255,255,255,.75)" }} />
            <div className="absolute inset-x-0" style={{ top: "33.3%", height: 1, background: "rgba(255,255,255,.75)" }} />
            <div className="absolute inset-x-0" style={{ top: "66.6%", height: 1, background: "rgba(255,255,255,.75)" }} />
          </div>
        )}
        <span className="absolute bottom-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-black text-white" dir="ltr"
          style={{ insetInlineStart: 8 }}>
          {shot.abbr} · {angle.en}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SHOTS.map((s) => (
          <Chip key={s.id} active={shotId === s.id} onClick={() => pickShot(s.id)}>
            <span dir="ltr">{s.abbr}</span> {L(lang, s.ar, s.en)}
            {store.viewedShots.includes(s.id) && <Check className="ms-1 inline h-3.5 w-3.5" />}
          </Chip>
        ))}
      </div>
      <div className="pop-in mt-2.5 rounded-2xl bg-accentsoft px-3.5 py-3" key={shot.id}>
        <p className="font-display text-sm font-bold text-ink">{L(lang, shot.ar, shot.en)}</p>
        <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, shot.descAr, shot.descEn)}</p>
        <p className="mt-1 text-sm leading-relaxed text-accent">
          <strong>{L(lang, "تتستخدم إمتى؟ ", "When to use it: ")}</strong>
          {L(lang, shot.useAr, shot.useEn)}
        </p>
      </div>

      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "زاوية الكاميرا", "Camera angle")}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {ANGLES.map((a) => (
          <Chip key={a.id} active={angleId === a.id} onClick={() => pickAngle(a.id)}>
            {L(lang, a.ar, a.en)}
            {store.viewedAngles.includes(a.id) && <Check className="ms-1 inline h-3.5 w-3.5" />}
          </Chip>
        ))}
      </div>
      <p className="pop-in mt-2.5 rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-dim" key={angle.id}>
        <strong className="text-ink">{L(lang, angle.ar, angle.en)}: </strong>
        {L(lang, angle.descAr, angle.descEn)}
      </p>

      <button type="button" onClick={() => setGrid((g) => !g)} aria-pressed={grid}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line bg-bg px-4 font-display text-sm font-bold text-ink">
        {grid
          ? L(lang, "اخفي شبكة قاعدة الأثلاث", "Hide the rule-of-thirds grid")
          : L(lang, "اظهر شبكة قاعدة الأثلاث", "Show the rule-of-thirds grid")}
      </button>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          "قاعدة الأثلاث: قسّم الكادر ٣×٣ وحط عين البطل أو الأفق على الخطوط أو تقاطعاتها — الصورة بتبقى أريح للعين من التوسيط الكامل.",
          "The rule of thirds: split the frame 3×3 and place the hero's eyes or the horizon on the lines or their crossings — it rests the eye better than dead-centre framing.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3: shooting with a phone — checklist, light, settings.
// ------------------------------------------------------------------
const LIGHTS: { id: string; ar: string; en: string; grad: string; verdictAr: string; verdictEn: string }[] = [
  { id: "front", ar: "نور أمامي", en: "Front light",
    grad: "radial-gradient(circle at 50% 42%, #ffe3c2 0%, #f2c79b 55%, #d99a63 100%)",
    verdictAr: "الوش منوّر وواضح كله — آمن وجميل للمبتدئين، بس ممكن يبقى مسطّح شوية.",
    verdictEn: "The whole face is lit and clear — safe and pretty for beginners, though a little flat." },
  { id: "side", ar: "نور جانبي", en: "Side light",
    grad: "linear-gradient(90deg, #ffe3c2 0%, #f2c79b 45%, #8a5a33 100%)",
    verdictAr: "نص منوّر ونص ضل: عمق ودراما — اختيار المخرجين المفضل للوجوه.",
    verdictEn: "Half lit, half shadow: depth and drama — directors' favourite for faces." },
  { id: "back", ar: "نور خلفي", en: "Back light",
    grad: "radial-gradient(circle at 50% 42%, #6b4a2f 0%, #4a3220 60%, #2e1f13 100%)",
    verdictAr: "الوش ضلمة والخلفية منوّرة: صورة ظلية (سيلويت) غامضة — حلوة بقصد، وحشة بالصدفة قدام شباك.",
    verdictEn: "Dark face, bright background: a mysterious silhouette — beautiful on purpose, ugly by accident in front of a window." },
  { id: "top", ar: "نور علوي", en: "Top light",
    grad: "linear-gradient(180deg, #ffe3c2 0%, #e8b183 40%, #7a4a26 100%)",
    verdictAr: "ضل تحت العين والمناخير زي شمس الضهر: متعب وقاسي — صوّر الصبح بدري أو قبل المغرب.",
    verdictEn: "Shadows under eyes and nose like midday sun: harsh and tiring — shoot early morning or before sunset." },
];
const RESOLUTIONS: { id: string; ar: string; en: string; mbps: number }[] = [
  { id: "720", ar: "٧٢٠p — خفيفة", en: "720p — light", mbps: 8 },
  { id: "1080", ar: "١٠٨٠p — الأفضل للفيلم", en: "1080p — best for film", mbps: 16 },
  { id: "4k", ar: "٤K — تقيلة جدًا", en: "4K — very heavy", mbps: 45 },
];
const FPS_OPTIONS: { fps: number; ar: string; en: string; mult: number }[] = [
  { fps: 24, ar: "٢٤ — إحساس السينما", en: "24 — the cinema feel", mult: 1 },
  { fps: 30, ar: "٣٠ — فيديو عادي", en: "30 — ordinary video", mult: 1.15 },
  { fps: 60, ar: "٦٠ — حركة بطيئة ناعمة", en: "60 — smooth slow motion", mult: 1.6 },
];

function ShootStation({ lang, store, update }: {
  lang: Lang; store: FilmStore;
  update: (fn: (s: FilmStore) => FilmStore) => void;
}) {
  const [lightId, setLightId] = useState("front");
  const [resId, setResId] = useState("1080");
  const [fps, setFps] = useState(24);
  const [minutes, setMinutes] = useState(10);
  const light = LIGHTS.find((x) => x.id === lightId) ?? LIGHTS[0]!;
  const res = RESOLUTIONS.find((x) => x.id === resId) ?? RESOLUTIONS[1]!;
  const fpsOpt = FPS_OPTIONS.find((x) => x.fps === fps) ?? FPS_OPTIONS[0]!;
  // Storage estimate: megabits/sec × seconds ÷ 8 = megabytes.
  const sizeMB = (res.mbps * fpsOpt.mult * minutes * 60) / 8;
  const sizeText = sizeMB >= 1024
    ? `${lang === "ar" ? arDigits((sizeMB / 1024).toFixed(1)).replace(".", "٫") : (sizeMB / 1024).toFixed(1)} ${L(lang, "جيجا", "GB")}`
    : `${fmtNum(lang, sizeMB)} ${L(lang, "ميجا", "MB")}`;

  const toggleItem = (id: string) =>
    update((s) => ({
      ...s,
      checklist: s.checklist.includes(id)
        ? s.checklist.filter((x) => x !== id)
        : [...s.checklist, id],
    }));

  return (
    <StationShell icon={<Smartphone className="h-5 w-5" />}
      title={L(lang, "التصوير بالموبايل", "Shooting with Your Phone")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "موبايلك كاميرا سينما صغيرة لو استخدمته صح. علّم على قائمة التحضير قبل ما تدوس تسجيل، وجرّب اتجاهات النور على الوش، واحسب إعداداتك هتاكل مساحة قد إيه قبل ما تمتلئ الذاكرة في نص المشهد.",
          "Your phone is a small cinema camera if you use it right. Tick the prep checklist before you press record, try the light directions on a face, and calculate how much storage your settings will eat before memory fills mid-scene.")}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <Target className="h-4 w-4 shrink-0 text-accent" />
        <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
          <div className="h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${(store.checklist.length / CHECKLIST.length) * 100}%`, background: "var(--accent)" }} />
        </div>
        <span className="text-sm font-bold text-dim">
          {fmtNum(lang, store.checklist.length)}/{fmtNum(lang, CHECKLIST.length)}
        </span>
      </div>
      <ul className="mt-2.5 grid gap-2">
        {CHECKLIST.map((item) => {
          const on = store.checklist.includes(item.id);
          return (
            <li key={item.id}>
              <button type="button" onClick={() => toggleItem(item.id)} aria-pressed={on}
                className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-start"
                style={{
                  borderColor: on ? "var(--good)" : "var(--border)",
                  background: on ? "var(--good-soft)" : "var(--bg)",
                }}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: on ? "var(--good)" : "var(--surface-2)",
                    color: on ? "#fff" : "var(--dim)",
                  }}>
                  {on ? <Check className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                </span>
                <span className="flex-1 text-sm font-bold text-ink">{L(lang, item.ar, item.en)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-bold text-ink">
        <Lightbulb className="h-4 w-4 text-accent" />
        {L(lang, "اتجاه النور بيغيّر المشهد كله", "Light direction changes the whole scene")}
      </h3>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border border-line"
          style={{ background: light.grad }} role="img"
          aria-label={L(lang, `وش مضاء بـ${light.ar}`, `A face lit by ${light.en}`)}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d="M22 30a28 28 0 0 1 56 0l0-8a28 18 0 0 0-56 0z" fill="#3a2a1c" opacity=".85" />
            <circle cx="38" cy="46" r="3" fill="#17352d" />
            <circle cx="62" cy="46" r="3" fill="#17352d" />
            <path d="M40 64q10 7 20 0" stroke="#17352d" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        </div>
        <p className="pop-in flex-1 text-sm leading-relaxed text-dim" key={light.id}>
          <strong className="text-ink">{L(lang, light.ar, light.en)}: </strong>
          {L(lang, light.verdictAr, light.verdictEn)}
        </p>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {LIGHTS.map((x) => (
          <Chip key={x.id} active={lightId === x.id} onClick={() => setLightId(x.id)}>
            {L(lang, x.ar, x.en)}
          </Chip>
        ))}
      </div>

      <h3 className="mt-4 font-display text-sm font-bold text-ink">
        {L(lang, "إعدادات الكاميرا والمساحة", "Camera settings & storage")}
      </h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {RESOLUTIONS.map((r) => (
          <Chip key={r.id} active={resId === r.id} onClick={() => setResId(r.id)}>
            {L(lang, r.ar, r.en)}
          </Chip>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {FPS_OPTIONS.map((f) => (
          <Chip key={f.fps} active={fps === f.fps} onClick={() => setFps(f.fps)}>
            {L(lang, f.ar, f.en)}
          </Chip>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Clock3 className="h-4 w-4 shrink-0 text-accent" />
        <input type="range" min={1} max={60} step={1} value={minutes}
          aria-label={L(lang, "دقائق التصوير الخام", "Minutes of raw footage")}
          className="flex-1 accent-[var(--accent)]"
          onChange={(e) => setMinutes(Number(e.target.value))} />
        <span className="w-20 shrink-0 text-center text-sm font-black text-ink">
          {fmtNum(lang, minutes)} {L(lang, "دقيقة", "min")}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <StatCard label={L(lang, "مساحة التصوير الخام تقريبًا", "Raw footage size ≈")} value={sizeText} />
        <StatCard label={L(lang, "معدل البيانات", "Data rate")}
          value={`${fmtNum(lang, res.mbps * fpsOpt.mult)} ${L(lang, "ميجابت/ث", "Mbps")}`} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          "الأرقام تقريبية وبتختلف من موبايل للتاني. والقاعدة الذهبية: صوّر كل مشهد ٣ مرات على الأقل — في المونتاج هتشكر نفسك.",
          "Figures are approximate and vary by phone. And the golden rule: shoot every scene at least 3 takes — in editing, you'll thank yourself.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4: editing & effects — timeline, transitions, grade.
// ------------------------------------------------------------------
const TRANSITIONS: { id: string; ar: string; en: string; descAr: string; descEn: string }[] = [
  { id: "cut", ar: "قطع مباشر", en: "Hard cut",
    descAr: "من مشهد لمشهد فورًا — الأسرع والأقوى، و٩٠٪ من مونتاج الأفلام كده.",
    descEn: "Scene to scene instantly — the fastest and strongest; 90% of film editing is this." },
  { id: "fade", ar: "تلاشي للأسود", en: "Fade to black",
    descAr: "الصورة تختفي في السواد وتظهر من جديد: وقت عدّى أو فصل خلص.",
    descEn: "The picture melts into black and returns: time has passed, or a chapter ended." },
  { id: "dissolve", ar: "ذوبان", en: "Cross dissolve",
    descAr: "مشهد يذوب في اللي بعده: ذكريات وأحلام ومرور هادي للوقت.",
    descEn: "One scene dissolves into the next: memories, dreams, gentle time passing." },
  { id: "wipe", ar: "مسح", en: "Wipe",
    descAr: "مشهد يزق اللي قبله بره الشاشة: مرح وطاقة، زي أفلام المغامرات.",
    descEn: "One scene pushes the previous off-screen: playful energy, like adventure films." },
];
const GRADES: { id: string; ar: string; en: string; filter: string }[] = [
  { id: "natural", ar: "طبيعي", en: "Natural", filter: "none" },
  { id: "warm", ar: "دافئ ذهبي", en: "Warm golden", filter: "sepia(.45) saturate(1.35) hue-rotate(-8deg) brightness(1.05)" },
  { id: "cool", ar: "بارد أزرق", en: "Cool blue", filter: "saturate(.85) hue-rotate(18deg) brightness(.96) contrast(1.08)" },
  { id: "bw", ar: "أبيض وأسود", en: "Black & white", filter: "grayscale(1) contrast(1.15)" },
  { id: "vivid", ar: "ألوان صارخة", en: "Vivid pop", filter: "saturate(1.8) contrast(1.12)" },
];
const MUSIC: { id: string; ar: string; en: string }[] = [
  { id: "cheerful", ar: "موسيقى مرحة", en: "Cheerful music" },
  { id: "calm", ar: "موسيقى هادية", en: "Calm music" },
  { id: "dramatic", ar: "موسيقى درامية", en: "Dramatic music" },
  { id: "silence", ar: "صمت مقصود", en: "Deliberate silence" },
];
const EDIT_STEPS: { ar: string; en: string }[] = [
  { ar: "اجمع اللقطات ورتّبها على خط الزمن بترتيب الستوري بورد", en: "Gather the takes and lay them on the timeline in storyboard order" },
  { ar: "قصّ البدايات والنهايات الزايدة — ادخل المشهد متأخر واخرج بدري", en: "Trim the spare heads and tails — enter scenes late, leave early" },
  { ar: "اختار أفضل لقطة من كل مشهد (عشان كده صوّرنا ٣ مرات)", en: "Pick the best take of each scene (that's why we shot 3)" },
  { ar: "ظبّط الصوت الأول: حوار واضح، وبعده الموسيقى تحته بهدوء", en: "Fix sound first: clear dialogue, then music quietly underneath" },
  { ar: "ضيف التدرّج اللوني والعناوين والترجمة", en: "Add the colour grade, titles and subtitles" },
  { ar: "صدّر نسخة نهائية واتفرج عليها على موبايل تاني قبل النشر", en: "Export the final cut and watch it on another phone before publishing" },
];

function EditStation({ lang, store, update }: {
  lang: Lang; store: FilmStore;
  update: (fn: (s: FilmStore) => FilmStore) => void;
}) {
  const totalSecs = Math.max(1, store.scenes.reduce((sum, s) => sum + s.secs, 0));
  const grade = GRADES.find((g) => g.id === store.grade);
  const transition = TRANSITIONS.find((x) => x.id === store.transition);
  const exportRes = RESOLUTIONS.find((r) => r.id === store.exportRes);
  const exportMB = exportRes ? (exportRes.mbps * totalSecs) / 8 : 0;
  const barColors = ["#0e6b5c", "#e8a13a", "#d94f70", "#5b8dd9", "#7a5aa8", "#3fae6a", "#c96a2e", "#4a7a8a"];

  return (
    <StationShell icon={<Scissors className="h-5 w-5" />}
      title={L(lang, "المونتاج والمؤثرات", "Editing & Effects")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "المونتاج هو كتابة الفيلم مرة تانية: ترتيب المشاهد وإيقاعها بيغيّر المعنى. ده خط زمن فيلمك من الستوري بورد — كل شريط مشهد بطوله الحقيقي — واختار انتقالاتك وتدرّجك اللوني وموسيقاك وجودة التصدير.",
          "Editing is writing the film a second time: scene order and rhythm change the meaning. This is your film's timeline from the storyboard — each bar a scene at its real length — now choose your transitions, grade, music and export quality.")}
      </p>

      <div className="mt-3 flex w-full overflow-hidden rounded-2xl border border-line" dir="ltr"
        role="img"
        aria-label={L(lang,
          `خط زمن من ${store.scenes.length} مشاهد، المدة الكلية ${fmtClock(lang, totalSecs)}`,
          `Timeline of ${store.scenes.length} scenes, total ${fmtClock(lang, totalSecs)}`)}>
        {store.scenes.map((scene, idx) => (
          <div key={scene.id} className="flex min-h-14 flex-col items-center justify-center px-0.5 py-1.5 text-white"
            style={{
              width: `${(scene.secs / totalSecs) * 100}%`,
              background: barColors[idx % barColors.length],
              minWidth: 26,
            }}>
            <span className="font-display text-xs font-black">{fmtNum(lang, idx + 1)}</span>
            <span className="text-[10px] font-bold opacity-90" dir="ltr">
              {SHOTS.find((s) => s.id === scene.shot)?.abbr} · {scene.secs}s
            </span>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-center text-xs font-bold text-dim">
        {L(lang, `المدة الكلية: ${fmtClock(lang, totalSecs)} — الفيلم القصير المثالي من دقيقة لخمس دقائق.`,
          `Total runtime: ${fmtClock(lang, totalSecs)} — the ideal short film runs one to five minutes.`)}
      </p>

      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "الانتقال بين المشاهد", "Transition between scenes")}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {TRANSITIONS.map((x) => (
          <Chip key={x.id} active={store.transition === x.id}
            onClick={() => update((s) => ({ ...s, transition: x.id }))}>
            {L(lang, x.ar, x.en)}
          </Chip>
        ))}
      </div>
      {transition && (
        <p className="pop-in mt-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-dim" key={transition.id}>
          {L(lang, transition.descAr, transition.descEn)}
        </p>
      )}

      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "التدرّج اللوني", "Colour grade")}</p>
      <div className="relative mt-1.5 aspect-video w-full overflow-hidden rounded-2xl border border-line"
        style={{ background: "linear-gradient(180deg,#f7b267 0%,#f4845f 45%,#7a4a6b 75%,#3d2c4e 100%)" }}
        role="img" aria-label={L(lang, "معاينة التدرّج اللوني على مشهد غروب", "Colour grade preview on a sunset scene")}>
        <div className="absolute inset-0 transition-all duration-500" style={{ filter: grade?.filter ?? "none" }}>
          <div className="absolute rounded-full" style={{
            width: "17%", aspectRatio: "1", top: "34%", insetInlineStart: "41.5%",
            background: "#ffe9b0", boxShadow: "0 0 30px 10px rgba(255,220,150,.6)",
          }} />
          <svg viewBox="0 0 400 90" preserveAspectRatio="none" className="absolute bottom-0 h-[38%] w-full" aria-hidden="true">
            <path d="M0 90 L0 55 L70 30 L140 58 L210 22 L290 52 L350 34 L400 56 L400 90z" fill="#2e2138" />
          </svg>
          <div className="absolute" style={{ bottom: "16%", insetInlineStart: "47%", height: "34%", aspectRatio: "100 / 220" }}>
            <Figure color="#1d1426" />
          </div>
        </div>
        {store.subtitles === "on" && (
          <p className="absolute inset-x-0 bottom-2 text-center">
            <span className="rounded-md bg-black/65 px-2.5 py-1 font-display text-sm font-bold text-white">
              {store.title.trim() || L(lang, "عنوان فيلمك هنا", "Your film title here")}
            </span>
          </p>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {GRADES.map((g) => (
          <Chip key={g.id} active={store.grade === g.id}
            onClick={() => update((s) => ({ ...s, grade: g.id }))}>
            {L(lang, g.ar, g.en)}
          </Chip>
        ))}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-ink">
        <Music className="h-4 w-4 text-accent" /> {L(lang, "الموسيقى والصوت", "Music & sound")}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MUSIC.map((m) => (
          <Chip key={m.id} active={store.music === m.id}
            onClick={() => update((s) => ({ ...s, music: m.id }))}>
            {L(lang, m.ar, m.en)}
          </Chip>
        ))}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-dim">
        {L(lang,
          "استخدم موسيقى مجانية الحقوق أو من صنعك — أغنية مشهورة من غير إذن ممكن تخلي الفيديو يتمسح.",
          "Use royalty-free music or your own — a famous song without permission can get the video taken down.")}
      </p>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-ink">
        <Type className="h-4 w-4 text-accent" /> {L(lang, "الترجمة المكتوبة", "Subtitles")}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <Chip active={store.subtitles === "on"}
          onClick={() => update((s) => ({ ...s, subtitles: "on" }))}>
          {L(lang, "مع ترجمة — توصل لناس أكتر", "With subtitles — reaches more people")}
        </Chip>
        <Chip active={store.subtitles === "off"}
          onClick={() => update((s) => ({ ...s, subtitles: "off" }))}>
          {L(lang, "من غير ترجمة", "No subtitles")}
        </Chip>
      </div>

      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "جودة التصدير", "Export quality")}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {RESOLUTIONS.map((r) => (
          <Chip key={r.id} active={store.exportRes === r.id}
            onClick={() => update((s) => ({ ...s, exportRes: r.id }))}>
            {L(lang, r.ar, r.en)}
          </Chip>
        ))}
      </div>
      {exportRes && (
        <p className="pop-in mt-2 text-sm font-bold text-accent" role="status">
          {L(lang,
            `حجم الفيلم النهائي تقريبًا: ${fmtNum(lang, exportMB)} ميجا لمدة ${fmtClock(lang, totalSecs)}.`,
            `Final film size ≈ ${fmtNum(lang, exportMB)} MB for ${fmtClock(lang, totalSecs)}.`)}
        </p>
      )}

      <ol className="mt-3 grid gap-2">
        {EDIT_STEPS.map((step, i) => (
          <li key={step.en} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accentsoft font-display text-sm font-black text-accent">
              {fmtNum(lang, i + 1)}
            </span>
            <span className="flex-1 text-sm font-bold text-ink">{L(lang, step.ar, step.en)}</span>
          </li>
        ))}
      </ol>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "الفصول الثلاثة: هيكل كل قصة",
    en: "The three acts: every story's skeleton",
    bAr: "من آلاف السنين والقصص بتتبني بنفس الهيكل: بداية نعرف فيها البطل وعالمه وبعدين تحصل مشكلة تقلب حياته، ووسط بيحاول فيه ويفشل ويتعلم وكل عقبة أصعب من اللي قبلها، ونهاية فيها أكبر لحظة توتر (الذروة) وبعدها الحل. في فيلم قصير ٣ دقائق: دقيقة بداية، ودقيقة ونص وسط، ونص دقيقة نهاية. لو قصتك مفيهاش مشكلة، مفيش فيلم — البطل لازم عايز حاجة وفيه حاجة واقفة في طريقه.",
    bEn: "For thousands of years stories have shared one skeleton: a beginning where we meet the hero and their world before a problem turns life upside down, a middle of attempts, failures and learning with each obstacle harder than the last, and an ending with the biggest moment of tension (the climax) then the resolution. In a 3-minute short: one minute of setup, ninety seconds of middle, thirty seconds of ending. No problem, no film — the hero must want something, with something standing in the way.",
  },
  {
    ar: "ورّي ما تحكيش (Show, Don't Tell)",
    en: "Show, don't tell",
    bAr: "السينما لغة صور: بدل ما البطل يقول «أنا زعلان»، ورّينا إيده بترتعش وطبق الأكل مليان ما لمسوش. بدل «عدى وقت طويل»، ورّي شمعة بتقصر أو شجرة بتكبر. المشاهد بيصدق اللي بيشوفه بعينه وبيحس بيه أكتر من اللي بيتقاله. كل ما قلّ الحوار وزادت الصورة المعبرة، بقى فيلمك أقوى — وده سر إن الأفلام الصامتة القديمة لسه بتأثر فينا.",
    bEn: "Cinema is a language of pictures: instead of the hero saying “I'm sad”, show a trembling hand and a full plate untouched. Instead of “much time passed”, show a candle shrinking or a tree growing. Viewers believe and feel what they see far more than what they're told. The less dialogue and the stronger the image, the stronger your film — which is why old silent films still move us.",
  },
  {
    ar: "لغة اللقطات: القرب بيقول المشاعر",
    en: "Shot language: closeness speaks feelings",
    bAr: "كل لقطة لها وظيفة: الواسعة جدًا تقول «إحنا فين»، والواسعة تورّي الحركة والجسم كله، والمتوسطة للحوار، والقريبة للمشاعر، والقريبة جدًا للتفصيلة اللي ما ينفعش تفوت. المخرج الشاطر بيبدّل بينهم زي الموسيقى: يبدأ واسع، ويقرب كل ما التوتر يعلى، لحد لقطة قريبة في لحظة الذروة. لو صورت كل حاجة من نفس البعد، الفيلم بيبقى ممل حتى لو القصة حلوة.",
    bEn: "Every shot has a job: the extreme wide says “where are we”, the wide shows movement and the whole body, the medium carries dialogue, the close-up carries feelings, and the extreme close-up the detail that must not be missed. A good director varies them like music: start wide, move closer as tension rises, land on a close-up at the climax. Shoot everything from one distance and the film turns dull, however good the story.",
  },
  {
    ar: "قاعدة الـ١٨٠ درجة والاستمرارية",
    en: "The 180-degree rule & continuity",
    bAr: "لما شخصين بيتكلموا، تخيل خط وهمي بينهم وخلي الكاميرا دايمًا على ناحية واحدة منه. لو عديت الخط، الشخص اللي كان باصص يمين هيبقى باصص شمال فجأة والمشاهد هيتلخبط مين بيكلم مين. والاستمرارية أختها: الكوباية اللي كانت مليانة في لقطة ما تبقاش فاضية في اللي بعدها، وهدوم الممثل وتسريحة شعره ثابتة طول المشهد. صوّر صورة بالموبايل قبل كل لقطة عشان ترجع لنفس الوضع.",
    bEn: "When two people talk, imagine a line between them and keep the camera always on one side of it. Cross the line and the person who faced right suddenly faces left, and viewers lose track of who is talking to whom. Continuity is its sister: a full cup in one shot must not be empty in the next, and clothes and hairstyle stay fixed through a scene. Snap a phone photo before each take so you can return to the same setup.",
  },
  {
    ar: "الصوت نصف الفيلم",
    en: "Sound is half the film",
    bAr: "المشاهد ممكن يسامح صورة مهزوزة شوية، بس صوت وحش بيخليه يقفل فورًا. قرّب الموبايل من اللي بيتكلم (الصوت بيضعف بسرعة مع البعد)، وصوّر في مكان هادي بعيد عن الشارع والمروحة، واسمع بسماعات قبل ما تكمّل. والموسيقى تحت الحوار لازم تبقى واطية عشان الكلام يبقى واضح. جرّب تتفرج على مشهد مرعب من غير صوت — هتلاقي الرعب راح نصه.",
    bEn: "Viewers forgive a slightly shaky picture, but bad sound makes them switch off instantly. Keep the phone close to whoever speaks (sound fades fast with distance), shoot somewhere quiet away from streets and fans, and listen with earphones before moving on. Music under dialogue must stay low so words remain clear. Try watching a scary scene muted — half the fear is gone.",
  },
  {
    ar: "الأمان والحقوق والخصوصية",
    en: "Safety, rights & privacy",
    bAr: "قبل ما تنشر فيلمك: استأذن كل شخص ظهر فيه (وولي أمره لو طفل)، وما تصوّرش في أماكن خاصة أو ممنوعة من غير إذن صاحبها، وما تعرّضش نفسك ولا فريقك لخطر عشان لقطة — مفيش لقطة تستاهل إصابة. واستخدم موسيقى مجانية الحقوق أو من صنعك، لأن الأغاني المشهورة محمية وممكن تخلي الفيديو يتمسح. ولو الفيلم فيه معلومات شخصية زي عنوان البيت أو رقم الموبايل، شيلها قبل النشر.",
    bEn: "Before publishing: get permission from everyone who appears (and a parent's for a child), don't film in private or restricted places without the owner's permission, and never risk yourself or your team for a shot — no shot is worth an injury. Use royalty-free or self-made music, because famous songs are protected and can get the video removed. And if the film shows personal details like a home address or phone number, cut them before publishing.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "عايز تبدأ فيلمك بلقطة تعرّف المشاهد بالمكان كله — قرية كاملة من بعيد. تختار إيه؟",
    qEn: "You want to open your film by showing the whole place — an entire village from afar. What do you choose?",
    optsAr: ["لقطة قريبة جدًا", "لقطة واسعة جدًا", "من فوق الكتف", "وجهة نظر البطل"],
    optsEn: ["Extreme close-up", "Extreme wide shot", "Over-the-shoulder", "Point of view"],
    answer: 1,
    whyAr: "اللقطة الواسعة جدًا هي لقطة التأسيس: المكان بطلها، وبتقول للمشاهد «إحنا فين» قبل ما نقرب من الشخصيات.",
    whyEn: "The extreme wide is the establishing shot: the place is its hero, telling viewers “where we are” before we move closer to the characters.",
  },
  {
    qAr: "البطل سمع خبر حزين وعايز المشاهد يحس بدمعته. أنهي لقطة أقوى؟",
    qEn: "The hero hears sad news and you want viewers to feel the tear. Which shot is strongest?",
    optsAr: ["لقطة واسعة", "لقطة متوسطة", "لقطة قريبة على الوش", "زاوية من فوق خالص"],
    optsEn: ["Wide shot", "Medium shot", "Close-up on the face", "Bird's-eye view"],
    answer: 2,
    whyAr: "اللقطة القريبة بتملأ الشاشة بالوش فكل تعبير بيبان — هي لقطة المشاعر الأولى في السينما.",
    whyEn: "The close-up fills the screen with the face so every expression shows — cinema's number-one feelings shot.",
  },
  {
    qAr: "عايز البطل يبان ضخم وقوي وهو واقف قدام الخصم. تصوّره من أنهي زاوية؟",
    qEn: "You want the hero to look huge and powerful facing the rival. From which angle do you shoot?",
    optsAr: ["زاوية عالية من فوق", "زاوية منخفضة من تحت", "مستوى العين", "زاوية مائلة"],
    optsEn: ["High angle from above", "Low angle from below", "Eye level", "Dutch angle"],
    answer: 1,
    whyAr: "الزاوية المنخفضة بتصوّر لفوق فالشخص يبان أضخم وأقوى، والعكس: العالية بتصغّره وتضعفه.",
    whyEn: "A low angle shoots upward so the person looks bigger and stronger; a high angle does the opposite, shrinking and weakening them.",
  },
  {
    qAr: "ستوري بورد فيه ٦ مشاهد، كل مشهد ١٠ ثواني. مدة الفيلم المتوقعة قد إيه؟",
    qEn: "A storyboard has 6 scenes of 10 seconds each. What is the expected runtime?",
    optsAr: ["٣٠ ثانية", "٦٠ ثانية", "١٠٠ ثانية", "٦ دقائق"],
    optsEn: ["30 seconds", "60 seconds", "100 seconds", "6 minutes"],
    answer: 1,
    whyAr: "٦ × ١٠ = ٦٠ ثانية، يعني دقيقة واحدة — عشان كده الستوري بورد بيحسب مدة فيلمك قبل التصوير.",
    whyEn: "6 × 10 = 60 seconds, one minute — that's why the storyboard calculates your runtime before shooting.",
  },
  {
    qAr: "بتصوّر ١٠٨٠p بمعدل بيانات ١٦ ميجابت/ثانية لمدة ٦٠ ثانية. حجم الملف تقريبًا؟",
    qEn: "You shoot 1080p at a 16 Mbps data rate for 60 seconds. Roughly how big is the file?",
    optsAr: ["١٦ ميجا", "٦٠ ميجا", "١٢٠ ميجا", "٩٦٠ ميجا"],
    optsEn: ["16 MB", "60 MB", "120 MB", "960 MB"],
    answer: 2,
    whyAr: "١٦ × ٦٠ = ٩٦٠ ميجابت، ونقسم على ٨ عشان نحوّل لميجابايت: ١٢٠ ميجا. عشان كده الجودة العالية بتاكل المساحة بسرعة.",
    whyEn: "16 × 60 = 960 megabits, divided by 8 to get megabytes: 120 MB. That's why high quality eats storage fast.",
  },
  {
    qAr: "شخصين بيتكلموا، وفجأة في اللقطة اللي بعدها اتبدلت أماكنهم يمين وشمال والمشاهد اتلخبط. كسرت أنهي قاعدة؟",
    qEn: "Two people talk, then suddenly swap left and right in the next shot and viewers are confused. Which rule did you break?",
    optsAr: ["قاعدة الأثلاث", "قاعدة الـ١٨٠ درجة", "قاعدة الفصول الثلاثة", "قاعدة ٢٤ إطار"],
    optsEn: ["The rule of thirds", "The 180-degree rule", "The three-act rule", "The 24-frame rule"],
    answer: 1,
    whyAr: "قاعدة الـ١٨٠ درجة: الكاميرا تفضل على ناحية واحدة من الخط الوهمي بين الشخصين عشان اتجاهات النظر ما تتلخبطش.",
    whyEn: "The 180-degree rule: keep the camera on one side of the imaginary line between the two people so eyelines never flip.",
  },
  {
    qAr: "ليه أفلام السينما بتتصور غالبًا بـ٢٤ إطار في الثانية؟",
    qEn: "Why are cinema films usually shot at 24 frames per second?",
    optsAr: ["لأنه أسرع معدل ممكن", "لأنه بيدي إحساس وحركة السينما المألوفة", "لأنه بيوفّر البطارية تمامًا", "لأنه بيخلي الصوت أوضح"],
    optsEn: ["It's the fastest possible rate", "It gives the familiar cinema motion feel", "It saves the battery completely", "It makes sound clearer"],
    answer: 1,
    whyAr: "٢٤ إطار هو معدل السينما من قرن تقريبًا، وحركته الناعمة المألوفة هي «إحساس الفيلم» — و٦٠ إطار بنستخدمه للحركة البطيئة.",
    whyEn: "24 fps has been cinema's rate for about a century, and its familiar motion is the “film feel” — 60 fps is for slow motion.",
  },
  {
    qAr: "قبل ما تنشر فيلمك على الإنترنت، أنهي خطوة أمان وحقوق لازم تعملها؟",
    qEn: "Before publishing your film online, which safety-and-rights step must you take?",
    optsAr: [
      "تستخدم أغنية مشهورة عشان الفيلم ينتشر",
      "تستأذن اللي ظهروا في الفيلم وتستخدم موسيقى مجانية الحقوق",
      "تنشر عنوان بيتك عشان الناس تزورك",
      "تصوّر في مكان ممنوع عشان اللقطة تبقى أجرأ",
    ],
    optsEn: [
      "Use a famous song so the film spreads",
      "Get permission from everyone in the film and use royalty-free music",
      "Publish your home address so people can visit",
      "Film somewhere forbidden for a bolder shot",
    ],
    answer: 1,
    whyAr: "إذن الناس اللي ظهروا وموسيقى مجانية الحقوق بيحموا فيلمك من المسح وبيحموا خصوصية الكل — ومفيش لقطة تستاهل خطر أو انتهاك خصوصية.",
    whyEn: "Permission from the people filmed and royalty-free music protect your film from takedown and protect everyone's privacy — no shot is worth danger or a privacy violation.",
  },
];

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= QUIZ.length;
  const q = QUIZ[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "shortfilm",
        correct: args.correct,
        total: QUIZ.length,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= QUIZ.length) {
      onScore(score);
      if (token) {
        const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
        recordM.mutate({ correct: score, durationSec: dur });
      }
    }
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن اللقطات والزوايا والستوري بورد وحسابات المدة والمساحة وقاعدة الـ١٨٠ درجة والأمان والحقوق — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on shots, angles, storyboards, runtime and storage maths, the 180-degree rule, safety and rights — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Clapperboard className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.qAr, q.qEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{opt}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
                {L(lang, q.whyAr, q.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= QUIZ.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "السؤال اللي بعده", "Next question")}
              </button>
            </div>
          )}
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, QUIZ.length)}`,
              `You scored ${score} of ${QUIZ.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function ShortFilmWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<FilmStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: FilmStore) => FilmStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };

  // Challenge detectors over the live film plan.
  useEffect(() => {
    const written = store.scenes.filter((s) => s.desc.trim()).length;
    const distinct = new Set(store.scenes.filter((s) => s.desc.trim()).map((s) => s.shot)).size;
    if (store.title.trim() && store.act1.trim() && store.act2.trim() && store.act3.trim()
        && written >= 6 && distinct >= 3) {
      update((s) => (s.storyboard ? s : { ...s, storyboard: true }));
    }
    if (store.viewedShots.length >= SHOTS.length && store.viewedAngles.length >= ANGLES.length) {
      update((s) => (s.shotsExplored ? s : { ...s, shotsExplored: true }));
    }
    if (store.checklist.length >= 8) {
      update((s) => (s.shootReady ? s : { ...s, shootReady: true }));
    }
    if (store.transition && store.grade && store.music && store.subtitles && store.exportRes) {
      update((s) => (s.editPlan ? s : { ...s, editPlan: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Clapperboard className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة صناعة فيلم قصير", "Short Film Workshop")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "اصنع فيلمك القصير من أول فكرة لحد التصدير: اكتب السيناريو بثلاثة فصول وابنِ ستوري بورد مشهد مشهد بنوع اللقطة والمدة والحوار ومدة الفيلم المتوقعة، واتعلم لغة الكاميرا في كادر تفاعلي — ٧ لقطات و٥ زوايا وقاعدة الأثلاث — وجهّز تصويرك بالموبايل بقائمة تحضير ومحاكاة نور وحاسبة مساحة، وبعدين مونتاجك: خط زمن وانتقالات وتدرّج لوني وموسيقى وترجمة وجودة تصدير. خلّص التحديات الستة واكسب شارة «المخرج الصغير».",
              "Make your short film from first idea to export: write the script in three acts and build a scene-by-scene storyboard with shot types, durations, dialogue and an estimated runtime, learn the camera's language in an interactive frame — 7 shots, 5 angles and the rule of thirds — prep your phone shoot with a checklist, lighting simulator and storage calculator, then edit: timeline, transitions, colour grade, music, subtitles and export quality. Finish all six challenges and earn the “Little Director” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Target className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang,
                "شارة «المخرج الصغير» — خلّصت التحديات الستة كلها!",
                "The “Little Director” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Clapperboard className="h-3.5 w-3.5" /> {L(lang, "سيناريو وستوري بورد", "Script & storyboard")}</span>
            <span className="flex items-center gap-1"><Camera className="h-3.5 w-3.5" /> {L(lang, "٧ لقطات و٥ زوايا", "7 shots & 5 angles")}</span>
            <span className="flex items-center gap-1"><Smartphone className="h-3.5 w-3.5" /> {L(lang, "تصوير بالموبايل", "Phone shooting")}</span>
            <span className="flex items-center gap-1"><Scissors className="h-3.5 w-3.5" /> {L(lang, "مونتاج ومؤثرات", "Editing & effects")}</span>
          </p>
        </section>

        <ScriptStation lang={lang} store={store} update={update} />
        <ShotStation lang={lang} store={store} update={update} />
        <ShootStation lang={lang} store={store} update={update} />
        <EditStation lang={lang} store={store} update={update} />

        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
          <div className="mt-3 grid gap-2.5">
            {LEARN_CARDS.map((c, i) => {
              const read = store.cardsRead.includes(i);
              const open = openCard === i;
              return (
                <div key={c.en} className="rounded-2xl border border-line bg-bg">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : i);
                      if (!read) update((s) =>
                        s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] });
                    }}
                    className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2.5 text-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: read ? "var(--good-soft)" : "var(--surface-2)",
                        color: read ? "var(--good)" : "var(--dim)",
                      }}>
                      {read ? <Check className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                    </span>
                    <span className="flex-1 font-display text-sm font-bold text-ink">
                      {L(lang, c.ar, c.en)}
                    </span>
                  </button>
                  {open && (
                    <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                      {L(lang, c.bAr, c.bEn)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StationShell>

        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}>
                    {done ? <Check className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {lang === "ar" ? arDigits(c.progress(store)) : c.progress(store)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "أحجام الملفات ووقت الحوار هنا تقديرات تعليمية تقريبية وبتختلف من موبايل للتاني. واستأذن دايمًا الناس اللي بتصورهم وصاحب المكان، وما تعرّضش نفسك لخطر عشان لقطة، واستخدم موسيقى مجانية الحقوق.",
                "File sizes and dialogue times here are approximate teaching estimates that vary by phone. Always ask permission from the people you film and the place's owner, never risk yourself for a shot, and use royalty-free music.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Sparkles className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: فيلمك الأول خليه دقيقة واحدة ومشهد واحد وممثل واحد — فيلم صغير مكتمل أحسن من فيلم كبير ما بيخلصش.",
              "Tip: make your first film one minute, one scene, one actor — a small finished film beats a big unfinished one.")}
          </p>
        </section>
      </div>
    </main>
  );
}
