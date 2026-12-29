// المراجعات والفيديوهات — video learning section (2026-12-27;
// شرح الدروس became the full lesson catalogue 2026-12-28;
// 2026-12-29 owner: «انت جايب فيديوهات للمدرسين محدش يعرفهم
// غيرك ضيف فيديوهات جديدة ضيف مثلا 3 أضعاف دول ونظم قسم
// الفيديوهات جدا خليه اسطوري وضيف افضل واشهر مدرس في كل مادة
// لكل مرحلة تعليمية مثلا محمد صلاح عربي وخالد صقر ومحمد
// عبد المعبود ومحمود مجدي وقسم قسم الفيديوهات على حسب اسامي
// المدرسين أو الكل»).
//
// شرح الدروس now merges the original catalogue (lessonsData.ts)
// with the famous-teacher catalogue (famousLessonsData.ts:
// محمد صلاح/بسطتهالك، خالد صقر، محمد عبد المعبود، محمود
// مجدي، محمد أيمن، أحمد الجوهري، رضا الفاروق، لطفي زهران،
// إنجلشاوي، عبقري لغة، مهاب سلامة، عطا زكي، محمد إبراهيم،
// مستر إنجليزي، الخطة التعليمية، مدرستنا، نفهم …) — every
// video embed-verified playable inside the site with the site
// as Referer (the Error 153 check), teacher name on every row.
// Browse by teacher (cards with photo, subject, stage,
// subscribers, honest counts) OR all, with stage/grade/subject/
// term/kind/teacher filters, search by lesson or teacher,
// continue watching and favorites (device-local).
//
// Playback stays INSIDE the site: youtube-nocookie iframe with
// the site origin as referrer, no watch-on-YouTube link, and a
// big fullscreen button that TOGGLES (Maximize/Minimize, state
// synced via fullscreenchange).

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clapperboard, Code2,
  GraduationCap, Heart, History, Languages as LanguagesIcon, Maximize,
  Minimize, Moon, Play, RotateCcw, School, Search, Smartphone, Sun,
  Trophy, Users, X, type LucideIcon,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import { VIDEOS, type VideoCat, type VideoItem } from "./videosData";
import { LESSONS } from "./lessonsData";
import {
  FAMOUS_LESSONS, TEACHERS, TEACHER_BY_CHANNEL, type TeacherInfo,
} from "./famousLessonsData";
import { TEACHER_AVATARS } from "./teacherAvatars";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) =>
  lang === "ar" ? arDigits(n.toLocaleString("en-US")) : n.toLocaleString("en-US");

const CATS: { id: VideoCat; ar: string; en: string; icon: LucideIcon; grad: string }[] = [
  { id: "lessons", ar: "شرح الدروس", en: "Lesson Explanations", icon: BookOpen,
    grad: "linear-gradient(135deg,#0e6b5c,#2fbfa3)" },
  { id: "revisions", ar: "مراجعات نهائية", en: "Final Revisions", icon: Trophy,
    grad: "linear-gradient(135deg,#b97e10,#e0a83a)" },
  { id: "languages", ar: "تعليم اللغات", en: "Learn Languages", icon: LanguagesIcon,
    grad: "linear-gradient(135deg,#1d4ed8,#38bdf8)" },
  { id: "programming", ar: "تعليم البرمجة", en: "Programming", icon: Code2,
    grad: "linear-gradient(135deg,#6d28d9,#c026d3)" },
  { id: "lang-schools", ar: "مدارس اللغات", en: "Language Schools", icon: School,
    grad: "linear-gradient(135deg,#be123c,#fb7185)" },
];

export const GRADE_AR: Record<string, string> = {
  prim1: "الأول الابتدائي", prim2: "الثاني الابتدائي", prim3: "الثالث الابتدائي",
  prim4: "الرابع الابتدائي", prim5: "الخامس الابتدائي", prim6: "السادس الابتدائي",
  prep1: "الأول الإعدادي", prep2: "الثاني الإعدادي", prep3: "الثالث الإعدادي",
  sec1: "الأول الثانوي", sec2: "الثاني الثانوي", sec3: "الثالث الثانوي",
};
const GRADE_EN: Record<string, string> = {
  prim1: "Primary 1", prim2: "Primary 2", prim3: "Primary 3",
  prim4: "Primary 4", prim5: "Primary 5", prim6: "Primary 6",
  prep1: "Prep 1", prep2: "Prep 2", prep3: "Prep 3",
  sec1: "Secondary 1", sec2: "Secondary 2", sec3: "Secondary 3",
};
const GRADE_ORDER = Object.keys(GRADE_AR);
const STAGES: { id: string; ar: string; en: string; grades: string[] }[] = [
  { id: "prim", ar: "ابتدائي", en: "Primary", grades: GRADE_ORDER.slice(0, 6) },
  { id: "prep", ar: "إعدادي", en: "Prep", grades: GRADE_ORDER.slice(6, 9) },
  { id: "sec", ar: "ثانوي", en: "Secondary", grades: GRADE_ORDER.slice(9) },
];
const stageOf = (grade: string) =>
  grade.startsWith("prim") ? "prim" : grade.startsWith("prep") ? "prep" : "sec";
const PAGE = 40;

interface UnifiedLesson {
  grade: string; subject: string; term: 0 | 1 | 2; unit: string;
  lesson: string; title: string; channel: string; teacher: string;
  kind: string; id: string; length: string; famous: boolean;
  seq: number;
  branch: string | null;
  groupType: GroupType | null;
  groupNum: number;
  lessonNum: number;
}
/* ---- curriculum classification: branch / unit / chapter / lesson no. ----
   Derived from the catalogue's own unit field and the real lesson/title
   text (الوحدة الثانية، الباب الثالث، الفصل الأول، Unit 2، الدرس
   الخامس، المحاضرة ٣، فرع الجبر/الهندسة/حساب المثلثات/التفاضل…), so
   lessons can be ordered unit → chapter → lesson and filtered by each. */

const ORDINALS: Record<string, number> = {
  "الاول": 1, "الاولي": 1, "الاولى": 1, "اول": 1,
  "الثاني": 2, "الثانيه": 2, "التاني": 2, "التانيه": 2, "الثانية": 2,
  "الثالث": 3, "الثالثه": 3, "التالت": 3, "التالته": 3, "الثالثة": 3,
  "الرابع": 4, "الرابعه": 4, "الرابعة": 4,
  "الخامس": 5, "الخامسه": 5, "الخامسة": 5,
  "السادس": 6, "السادسه": 6, "السادسة": 6,
  "السابع": 7, "السابعه": 7, "السابعة": 7,
  "الثامن": 8, "الثامنه": 8, "الثامنة": 8,
  "التاسع": 9, "التاسعه": 9, "التاسعة": 9,
  "العاشر": 10, "العاشره": 10, "العاشرة": 10,
  "الحادي": 11, "الاخير": 99, "الاخيرة": 99, "الاخيره": 99,
};
const ORDINAL_RE = Object.keys(ORDINALS).sort((a, b) => b.length - a.length).join("|");

function normAr(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();
}
const numOf = (tok: string): number =>
  /^\d+$/.test(tok) ? Number(tok) : (ORDINALS[tok] ?? 0);

type GroupType = "unit" | "chapter";
interface LessonClass {
  branch: string | null;
  groupType: GroupType | null;
  groupNum: number;
  lessonNum: number;
}

const BRANCH_ORDER = [
  "الحساب", "الجبر", "الجبر والهندسة الفراغية", "الهندسة", "حساب المثلثات",
  "التفاضل والتكامل", "الاستاتيكا", "الديناميكا", "الميكانيكا",
  "الإحصاء والاحتمالات",
];

function mathBranch(text: string, grade: string): string | null {
  const t = normAr(text);
  // Misclassified non-math rows that slipped into the math catalogue
  // (الهندسة الوراثية = biology, العلوم المتكاملة…) get no branch.
  if (/وراثي|بيولوج|احياء|متكامله|فيزياء|كيمياء|غلاف جوي/.test(t)) return null;
  if (/الجبر والهندسه الفراغيه/.test(t)) return "الجبر والهندسة الفراغية";
  if (/استاتيكا|اتزان|عزوم|احتكاك/.test(t)) return "الاستاتيكا";
  if (/ديناميكا|نيوتن|قذيفه|مقذوف/.test(t)) return "الديناميكا";
  if (/تفاضل|تكامل|اشتقاق|مشتقه|مشتقات|نهايه الداله|نهايات|معدل التغير|قيم عظمي وصغري/.test(t)) {
    return "التفاضل والتكامل";
  }
  if (/حساب مثلثات|المثلثات|مثلثات|دوال مثلثيه|زاويه موجهه|قياس الزاويه/.test(t)) {
    return "حساب المثلثات";
  }
  if (/احصاء|احتمال|انحراف معياري|تباين|وسيط|منوال|جدول تكراري|تكراري/.test(t)) {
    return "الإحصاء والاحتمالات";
  }
  if (/ميكانيكا/.test(t)) return "الميكانيكا";
  if (grade === "sec3" && /متجهات|هندسه فراغيه|معادله المستوي|ذات الحدين|اعداد مركبه|مصفوفات|محددات/.test(t)) {
    return "الجبر والهندسة الفراغية";
  }
  if (/هندسه|زوايا|زاويه|مثلث|دائره|متوازي|تشابه|تطابق|فيثاغورس|مضلع|رباعي|انعكاس|دوران|مساحه|محيط|حجم|اسطوانه|مخروط|كره|منشور|هرم|احداثي|ميل المستقيم|معادله المستقيم|معادله الدائره|اشكال|قياس الطول|قياس الكتله|القياس/.test(t)) {
    return "الهندسة";
  }
  if (grade.startsWith("prim") &&
      /جمع|طرح|ضرب|قسمه|كسور|كسر|اعداد|العدد|قيمه مكانيه|تقريب|تقدير|عد|ترتيب|مقارنه|وقت|ساعه|نقود|بيانات|رسم بياني|انماط|نمط/.test(t)) {
    return "الحساب";
  }
  if (grade.startsWith("prim")) return "الحساب";
  if (/(^|\s)(ال)?جبر(\s|:|$)|تحليل|معادله|معادلات|متباينه|متباينات|داله|دوال|حدود|مصفوفات|محددات|اعداد مركبه|متتابعات|متسلسلات|لوغاريتم|كسور جبريه|تعبيرات نسبيه|كسور جزئيه|مقدار جبري|تناسب|مجموعات|اعداد حقيقيه|جذور|اسس|قوي|نسبه|معدل/.test(t)) {
    return "الجبر";
  }
  return null;
}

function classifyLesson(l: {
  grade: string; subject: string; unit: string; lesson: string; title: string;
}): LessonClass {
  const branch = l.subject === "الرياضيات"
    ? mathBranch(`${l.unit} ${l.lesson} ${l.title}`, l.grade) : null;
  // Unit/chapter: the catalogue unit field first, then the lesson text.
  let groupType: GroupType | null = null;
  let groupNum = 0;
  for (const raw of [l.unit, `${l.lesson} ${l.title}`]) {
    if (!raw) continue;
    const t = normAr(raw);
    const m = t.match(new RegExp(
      `(الوحده|وحده|المحور|محور|unit|chapter|الباب|باب|الفصل|فصل)\\s*(?:رقم\\s*)?[:\\-]?\\s*(\\d+|${ORDINAL_RE})(?=$|[\\s:،,.()\\-])`));
    if (m && !((m[1] === "الفصل" || m[1] === "فصل") && /الفصل الدراسي|فصل دراسي/.test(t.slice(m.index ?? 0, (m.index ?? 0) + 14)))) {
      groupType = ["الوحده", "وحده", "المحور", "محور", "unit"].includes(m[1] ?? "") ? "unit" : "chapter";
      groupNum = numOf(m[2] ?? "");
      if (groupNum > 0) break;
      groupType = null;
    }
  }
  // Lesson sequence number: الدرس/المحاضرة/الحصة/الجزء + number or
  // ordinal, a leading "12-" or an English "Lesson 3".
  const t = normAr(`${l.lesson} ${l.title}`);
  let lessonNum = 0;
  const lm = t.match(new RegExp(
    `(?:الدرس|درس|المحاضره|محاضره|الحصه|حصه|الجزء|جزء|الفيديو|فيديو|lesson|part)\\s*(?:رقم\\s*)?[:\\-]?\\s*(\\d+|${ORDINAL_RE})(?=$|[\\s:،,.()\\-])`));
  if (lm) lessonNum = numOf(lm[1] ?? "");
  if (lessonNum === 99) lessonNum = 0; // المحاضرة الأخيرة: no sequence number
  if (!lessonNum) {
    const lead = normAr(l.lesson).match(/^\s*(\d{1,2})\s*[-–.]/);
    if (lead) lessonNum = Number(lead[1]);
  }
  return { branch, groupType, groupNum, lessonNum };
}

const SUBJECT_ORDER = [
  "اللغة العربية", "اللغة الإنجليزية", "الرياضيات", "العلوم",
  "العلوم المتكاملة", "الدراسات الاجتماعية", "الفيزياء", "الكيمياء",
  "الأحياء", "التاريخ", "الجغرافيا", "التربية الوطنية",
];
const KIND_ORDER: Record<string, number> = { "شرح": 0, "حل وتدريبات": 1, "مراجعة": 2 };

/** Curriculum order: grade → subject → term → math branch → unit/chapter
 *  number → lesson number → شرح before حل before مراجعة → catalogue
 *  sequence (the original catalogue is textbook-ordered). Lessons with
 *  no unit/chapter or lesson number keep their relative place at the
 *  end of their group instead of jumping ahead. */
export function compareLessons(a: UnifiedLesson, b: UnifiedLesson): number {
  const g = GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade);
  if (g) return g;
  const s = (SUBJECT_ORDER.indexOf(a.subject) === -1 ? 99 : SUBJECT_ORDER.indexOf(a.subject))
    - (SUBJECT_ORDER.indexOf(b.subject) === -1 ? 99 : SUBJECT_ORDER.indexOf(b.subject));
  if (s) return s;
  // Classified lessons (branch/unit/chapter known) always come before
  // unclassified general ones, so «دروس ومراجعات عامة» ends the sequence.
  const cls = (x: UnifiedLesson) => (x.branch || x.groupType ? 0 : 1);
  const cl = cls(a) - cls(b);
  if (cl) return cl;
  const termRank = (x: number) => (x === 0 ? 3 : x);
  const tm = termRank(a.term) - termRank(b.term);
  if (tm) return tm;
  const br = (x: string | null) => (x === null ? 99 : BRANCH_ORDER.indexOf(x));
  const brr = br(a.branch) - br(b.branch);
  if (brr) return brr;
  const grp = (x: UnifiedLesson) => (x.groupType === null ? 999 : x.groupNum);
  const gr = grp(a) - grp(b);
  if (gr) return gr;
  const ln = (x: UnifiedLesson) => (x.lessonNum === 0 ? 999 : x.lessonNum);
  const lnn = ln(a) - ln(b);
  if (lnn) return lnn;
  const k = (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3);
  if (k) return k;
  return a.seq - b.seq;
}

/** A few catalogue rows sit under الرياضيات while their own title names
 *  another subject outright (العلوم المتكاملة / الهندسة الوراثية);
 *  file them where their title says they belong. */
function correctedSubject(l: { subject: string; lesson: string; title: string }): string {
  if (l.subject !== "الرياضيات") return l.subject;
  const t = normAr(`${l.lesson} ${l.title}`);
  if (/علوم المتكامله|علوم متكامله/.test(t)) return "العلوم المتكاملة";
  if (/هندسه وراثيه|البيولوجيا|علم الاحياء|منهج الاحياء/.test(t)) return "الأحياء";
  return l.subject;
}

export const ALL_LESSONS: UnifiedLesson[] = [
  ...LESSONS.map((l, i) => ({
    grade: l.grade, subject: correctedSubject(l), term: l.term, unit: l.unit,
    lesson: l.lesson, title: l.title, channel: l.channel,
    teacher: TEACHER_BY_CHANNEL[l.channel.trim()] ?? l.channel.trim(),
    kind: "شرح", id: l.id, length: "", famous: false, seq: i,
    ...classifyLesson(l),
  })),
  ...FAMOUS_LESSONS.map((l, i) => ({
    ...l, subject: correctedSubject(l), famous: true, seq: 100000 + i,
    ...classifyLesson({ ...l, subject: correctedSubject(l) }),
  })),
];

const TEACHER_INFO = new Map<string, TeacherInfo>(
  TEACHERS.map((x) => [x.name, x]),
);

function initials(name: string): string {
  const parts = name.replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0] ?? "").join("");
}
const AVATAR_GRADS = [
  "linear-gradient(135deg,#0e6b5c,#2fbfa3)", "linear-gradient(135deg,#b97e10,#e0a83a)",
  "linear-gradient(135deg,#1d4ed8,#38bdf8)", "linear-gradient(135deg,#6d28d9,#c026d3)",
  "linear-gradient(135deg,#be123c,#fb7185)", "linear-gradient(135deg,#0f766e,#84cc16)",
];
function gradFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) % 997;
  return AVATAR_GRADS[h % AVATAR_GRADS.length]!;
}

function TeacherAvatar({ name, size }: { name: string; size: number }) {
  const info = TEACHER_INFO.get(name);
  const src = info ? TEACHER_AVATARS[info.cid] : undefined;
  if (src) {
    return (
      <img src={src} alt={name} width={size} height={size} loading="lazy"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }} />
    );
  }
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-display font-black text-white"
      style={{ width: size, height: size, background: gradFor(name), fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

/** In-site player: tap-to-play cover, fullscreen TOGGLE button. */
function Player({ lang, id, title, grad, coverLabel, onPlay }: {
  lang: Lang; id: string; title: string; grad: string; coverLabel: string;
  onPlay?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setIsFs(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const start = () => { setPlaying(true); onPlay?.(); };
  const toggleFullscreen = async () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { /* already out */ }
      return;
    }
    start();
    try {
      if (el.requestFullscreen) await el.requestFullscreen();
      else {
        const frame = el.querySelector("iframe") as
          (HTMLIFrameElement & { webkitRequestFullscreen?: () => void }) | null;
        frame?.webkitRequestFullscreen?.();
      }
    } catch { /* fullscreen refused: the in-page player still plays */ }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      await orientation.lock?.("landscape");
    } catch { /* rotation lock unsupported (e.g. iOS): hint text covers it */ }
  };

  const fsLabel = isFs
    ? L(lang, "تصغير الشاشة", "Exit fullscreen")
    : L(lang, "ملء الشاشة", "Fullscreen");

  return (
    <div ref={wrapRef} className="relative w-full bg-black"
      style={{ aspectRatio: "16 / 9" }}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title={title}
          className="absolute inset-0 h-full w-full"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={start}
          aria-label={L(lang, `تشغيل: ${title}`, `Play: ${title}`)}
          className="absolute inset-0 flex w-full flex-col items-center justify-center gap-2 p-4 text-white"
          style={{ background: grad }}>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 shadow-lg">
            <Play className="h-8 w-8 fill-white" />
          </span>
          <span className="font-display text-base font-black drop-shadow">
            {coverLabel}
          </span>
          <span className="text-xs font-bold opacity-90">
            {L(lang, "اضغط للتشغيل هنا على الموقع", "Tap to play here on the site")}
          </span>
        </button>
      )}
      <button type="button" onClick={toggleFullscreen}
        aria-label={fsLabel} title={fsLabel} aria-pressed={isFs}
        className="absolute bottom-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-lg"
        style={{ insetInlineEnd: "0.625rem" }}>
        {isFs ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
      </button>
    </div>
  );
}

function VideoCard({ lang, video, grad }: {
  lang: Lang; video: VideoItem; grad: string;
}) {
  const gradeLabel = GRADE_AR[video.grade]
    ? L(lang, `الصف ${GRADE_AR[video.grade]}`, GRADE_EN[video.grade] ?? video.grade)
    : null;
  const teacher = TEACHER_BY_CHANNEL[video.channel.trim()] ?? video.channel.trim();
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <Player lang={lang} id={video.id} title={video.title} grad={grad}
        coverLabel={`${video.subject}${gradeLabel ? ` · ${gradeLabel}` : ""}`} />
      <div className="p-3.5">
        <h3 className="font-display text-sm font-black leading-relaxed text-ink">
          {video.lesson || video.title}
        </h3>
        {video.lesson && video.lesson !== video.title && (
          <p className="mt-0.5 text-xs font-bold leading-relaxed text-dim">
            {video.title}
          </p>
        )}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-dim">
          <TeacherAvatar name={teacher} size={22} />
          <span className="font-black text-ink">{teacher}</span>
          {teacher !== video.channel.trim() && <span>{video.channel}</span>}
          <span aria-hidden>·</span>
          <span>{video.subject}</span>
          {gradeLabel && <><span aria-hidden>·</span><span>{gradeLabel}</span></>}
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90 text-accent" />
          {L(lang,
            "لأفضل مشاهدة: اضغط علامة ملء الشاشة ولفّ الموبايل بالعرض، ونفس العلامة بتصغّر الشاشة تاني",
            "Best view: tap the fullscreen button and turn your phone sideways — the same button shrinks it back")}
        </p>
      </div>
    </article>
  );
}

/** One lesson row; expands to the in-site player. Teacher name always shown. */
function LessonRow({ lang, lesson, index, grad, open, onToggle, context, fav, onFav, onPlay }: {
  lang: Lang; lesson: UnifiedLesson; index: number; grad: string;
  open: boolean; onToggle: () => void; context?: string;
  fav: boolean; onFav: () => void; onPlay: () => void;
}) {
  const info = TEACHER_INFO.get(lesson.teacher);
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex w-full items-center gap-2 p-3">
        <button type="button" onClick={onToggle} aria-expanded={open}
          aria-label={L(lang, `${open ? "إغلاق" : "تشغيل"} درس: ${lesson.lesson} — ${lesson.teacher}`,
            `${open ? "Close" : "Play"} lesson: ${lesson.lesson} — ${lesson.teacher}`)}
          className="flex min-w-0 flex-1 items-center gap-3 text-start">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-black text-white"
            style={{ background: grad }}>
            {fmtNum(lang, index)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-sm font-black leading-relaxed text-ink">
              {lesson.lesson}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-bold text-dim">
              <TeacherAvatar name={lesson.teacher} size={20} />
              <span className="font-black text-accent">{lesson.teacher}</span>
              {info && info.channel !== lesson.teacher && (
                <span>({info.channel})</span>
              )}
              {context && <span>· {context}</span>}
              <span className="rounded-full px-2 py-0.5 text-[11px] font-black"
                style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                {lesson.kind}
              </span>
              {lesson.length && <span dir="ltr">{lesson.length}</span>}
            </span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-accent"
            style={{ background: "var(--accent-soft)" }}>
            {open ? <ChevronDown className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
          </span>
        </button>
        <button type="button" onClick={onFav} aria-pressed={fav}
          aria-label={L(lang, fav ? `إزالة من المفضلة: ${lesson.lesson}` : `إضافة للمفضلة: ${lesson.lesson}`,
            fav ? `Remove from favorites: ${lesson.lesson}` : `Add to favorites: ${lesson.lesson}`)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-dim">
          <Heart className={`h-5 w-5 ${fav ? "fill-rose-500 text-rose-500" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="border-t border-line">
          <Player lang={lang} id={lesson.id} title={lesson.title} grad={grad}
            coverLabel={lesson.lesson} onPlay={onPlay} />
          <div className="p-3.5">
            <p className="text-xs font-bold leading-relaxed text-dim">{lesson.title}</p>
            <p className="mt-1 text-xs font-bold text-dim">
              {L(lang, "المدرس", "Teacher")}: <span className="font-black text-ink">{lesson.teacher}</span>
              {lesson.channel && lesson.channel !== lesson.teacher &&
                <> · {L(lang, "القناة", "Channel")}: {lesson.channel}</>}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90 text-accent" />
              {L(lang,
                "علامة ملء الشاشة بتكبّر الفيديو على الشاشة كلها، ونفس العلامة بتصغّره تاني — والفيديو بيشتغل هنا على الموقع على طول",
                "The fullscreen button fills the whole screen — the same button shrinks it back, and the video plays right here on the site")}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}

const FAV_KEY = "emtehanak.videos.favs";
const RECENT_KEY = "emtehanak.videos.recent";
function loadIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
function saveIds(key: string, ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify(ids.slice(0, 200))); } catch { /* storage unavailable */ }
}

type Mode = "all" | "teachers" | "favs" | "recent";

export function VideosScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [cat, setCat] = useState<VideoCat>("lessons");
  const [mode, setMode] = useState<Mode>("all");
  const [stage, setStage] = useState<string>("all");
  const [grade, setGrade] = useState<string>("all");
  const [subject, setSubject] = useState<string>("all");
  const [term, setTerm] = useState<string>("all");
  const [kind, setKind] = useState<string>("all");
  const [branch, setBranch] = useState<string>("all");
  const [unitF, setUnitF] = useState<string>("all");
  const [chapterF, setChapterF] = useState<string>("all");
  const [teacher, setTeacher] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [favs, setFavs] = useState<string[]>(() => loadIds(FAV_KEY));
  const [recent, setRecent] = useState<string[]>(() => loadIds(RECENT_KEY));

  useEffect(() => { setShown(PAGE); setOpenLesson(null); },
    [cat, mode, stage, grade, subject, term, kind, teacher, search,
     branch, unitF, chapterF]);

  const q = search.trim().toLowerCase();
  const activeCat = CATS.find((c) => c.id === cat) ?? CATS[0]!;
  const catCount = (id: VideoCat) =>
    id === "lessons" ? ALL_LESSONS.length : VIDEOS.filter((v) => v.cat === id).length;

  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      saveIds(FAV_KEY, next);
      return next;
    });
  };
  const markRecent = (id: string) => {
    setRecent((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)];
      saveIds(RECENT_KEY, next);
      return next;
    });
  };

  /* ---- teacher aggregation (honest counts from the catalogue) ---- */
  const teacherStats = useMemo(() => {
    const map = new Map<string, {
      name: string; count: number; subjects: Set<string>;
      stages: Set<string>; grades: Set<string>; info?: TeacherInfo;
    }>();
    for (const l of ALL_LESSONS) {
      let s = map.get(l.teacher);
      if (!s) {
        s = { name: l.teacher, count: 0, subjects: new Set(), stages: new Set(),
          grades: new Set(), info: TEACHER_INFO.get(l.teacher) };
        map.set(l.teacher, s);
      }
      s.count += 1;
      s.subjects.add(l.subject);
      s.stages.add(stageOf(l.grade));
      s.grades.add(l.grade);
    }
    return [...map.values()].sort((a, b) =>
      (b.info?.subs ?? 0) - (a.info?.subs ?? 0) || b.count - a.count);
  }, []);
  const famousCount = teacherStats.filter((s) => s.info).length;

  const matchesSearch = (l: UnifiedLesson) =>
    !q || l.lesson.toLowerCase().includes(q) ||
    l.title.toLowerCase().includes(q) ||
    l.teacher.toLowerCase().includes(q) ||
    l.channel.toLowerCase().includes(q) ||
    l.subject.toLowerCase().includes(q) ||
    (GRADE_AR[l.grade] ?? "").includes(search.trim());

  const filtered = useMemo(() => {
    let list = ALL_LESSONS;
    if (mode === "favs") {
      const set = new Set(favs);
      list = list.filter((l) => set.has(l.id));
    } else if (mode === "recent") {
      const order = new Map(recent.map((id, i) => [id, i]));
      list = list.filter((l) => order.has(l.id))
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    const out = list.filter((l) =>
      (stage === "all" || stageOf(l.grade) === stage) &&
      (grade === "all" || l.grade === grade) &&
      (subject === "all" || l.subject === subject) &&
      (term === "all" || String(l.term) === term) &&
      (kind === "all" || l.kind === kind) &&
      (teacher === "all" || l.teacher === teacher) &&
      (branch === "all" || l.branch === branch) &&
      (unitF === "all" || (l.groupType === "unit" && String(l.groupNum) === unitF)) &&
      (chapterF === "all" || (l.groupType === "chapter" && String(l.groupNum) === chapterF)) &&
      matchesSearch(l));
    // ترتيب المنهج دايمًا (الكل وحسب المدرس والمفضلة): صف ← مادة ← ترم
    // ← فرع الرياضيات ← وحدة/باب ← رقم الدرس. «أكمل مشاهدة» بس بترتيب
    // آخر مشاهدة.
    if (mode === "recent") return out;
    return [...out].sort(compareLessons);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, favs, recent, stage, grade, subject, term, kind, teacher,
      branch, unitF, chapterF, q, search]);

  const subjects = useMemo(() => {
    const seen: string[] = [];
    for (const l of ALL_LESSONS) {
      if ((stage === "all" || stageOf(l.grade) === stage) &&
          (grade === "all" || l.grade === grade) && !seen.includes(l.subject)) {
        seen.push(l.subject);
      }
    }
    return seen;
  }, [stage, grade]);

  /* ---- branch / unit / chapter options for the current scope ---- */
  const optionScope = useMemo(() => ALL_LESSONS.filter((l) =>
    (stage === "all" || stageOf(l.grade) === stage) &&
    (grade === "all" || l.grade === grade) &&
    (subject === "all" || l.subject === subject) &&
    (term === "all" || String(l.term) === term) &&
    (teacher === "all" || l.teacher === teacher)),
  [stage, grade, subject, term, teacher]);
  const branchOptions = useMemo(() => {
    if (subject !== "الرياضيات") return [];
    const counts = new Map<string, number>();
    for (const l of optionScope) {
      if (l.branch) counts.set(l.branch, (counts.get(l.branch) ?? 0) + 1);
    }
    return BRANCH_ORDER
      .filter((b) => counts.has(b))
      .map((b) => ({ id: b, count: counts.get(b) ?? 0 }));
  }, [optionScope, subject]);
  const groupOptions = (type: GroupType) => {
    const counts = new Map<number, number>();
    for (const l of optionScope) {
      if (l.groupType === type && l.groupNum > 0 && l.groupNum < 99) {
        counts.set(l.groupNum, (counts.get(l.groupNum) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => a[0] - b[0])
      .map(([num, count]) => ({ num, count }));
  };
  const unitOptions = useMemo(() => groupOptions("unit"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [optionScope]);
  const chapterOptions = useMemo(() => groupOptions("chapter"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [optionScope]);
  const clearGroupFilters = () => {
    setBranch("all"); setUnitF("all"); setChapterF("all");
  };

  const visibleTeachers = useMemo(() => teacherStats.filter((s) =>
    (stage === "all" || s.stages.has(stage)) &&
    (subject === "all" || s.subjects.has(subject)) &&
    (!q || s.name.toLowerCase().includes(q) ||
      (s.info?.channel ?? "").toLowerCase().includes(q) ||
      [...s.subjects].some((x) => x.toLowerCase().includes(q)))),
  [teacherStats, stage, subject, q]);

  const pickTeacher = (name: string) => {
    setTeacher(name);
    setMode("all");
    setSearch("");
    clearGroupFilters();
  };
  const resetFilters = () => {
    setStage("all"); setGrade("all"); setSubject("all"); setTerm("all");
    setKind("all"); setTeacher("all"); setSearch("");
    clearGroupFilters();
  };

  /* ---- curated tabs ---- */
  const inCat = useMemo(() => VIDEOS.filter((v) => v.cat === cat), [cat]);
  const curatedVisible = inCat.filter((v) =>
    (grade === "all" || v.grade === grade) &&
    (subject === "all" || v.subject === subject) &&
    (!q || v.title.toLowerCase().includes(q) ||
      (v.lesson ?? "").toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      (TEACHER_BY_CHANNEL[v.channel.trim()] ?? "").toLowerCase().includes(q) ||
      v.subject.toLowerCase().includes(q) ||
      (GRADE_AR[v.grade] ?? "").includes(search.trim())));
  const curatedPage = curatedVisible.slice(0, shown);
  const curatedGrades = useMemo(() => {
    const present = [...new Set(inCat.map((v) => v.grade))];
    return present.sort((a, b) => {
      const ia = GRADE_ORDER.indexOf(a), ib = GRADE_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [inCat]);
  const curatedSubjects = useMemo(
    () => [...new Set(inCat
      .filter((v) => grade === "all" || v.grade === grade)
      .map((v) => v.subject))], [inCat, grade]);

  const chip = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--surface-2)",
    color: active ? "var(--on-accent, #fff)" : "var(--dim)",
  });
  const chipCls = "shrink-0 rounded-full px-3.5 py-2 text-sm font-black";

  const groupLabel = (l: UnifiedLesson) =>
    l.groupType === "unit"
      ? L(lang, `الوحدة ${fmtNum(lang, l.groupNum)}`, `Unit ${l.groupNum}`)
      : l.groupType === "chapter"
        ? l.groupNum === 99
          ? L(lang, "الفصل الأخير", "Last chapter")
          : L(lang, `الباب/الفصل ${fmtNum(lang, l.groupNum)}`, `Chapter ${l.groupNum}`)
        : null;
  const lessonContext = (l: UnifiedLesson) =>
    `${l.subject} · ${L(lang, `الصف ${GRADE_AR[l.grade] ?? ""}`, GRADE_EN[l.grade] ?? l.grade)} · ${
      l.term === 0 ? L(lang, "السنة كلها", "Full year")
        : L(lang, l.term === 1 ? "الترم الأول" : "الترم الثاني", l.term === 1 ? "Term 1" : "Term 2")}${
      l.branch ? ` · ${L(lang, "فرع", "Branch")} ${l.branch}` : ""}${
      groupLabel(l) ? ` · ${groupLabel(l)}` : l.unit ? ` · ${l.unit}` : ""}`;

  /* Lessons grouped under curriculum headers (grade · subject · term ·
     math branch · unit/chapter), numbered inside each group. */
  const groupHeader = (l: UnifiedLesson): { key: string; label: string } => {
    const parts: string[] = [];
    if (grade === "all") {
      parts.push(L(lang, `الصف ${GRADE_AR[l.grade] ?? ""}`, GRADE_EN[l.grade] ?? l.grade));
    }
    if (subject === "all") parts.push(l.subject);
    if (term === "all" && l.term !== 0) {
      parts.push(L(lang, l.term === 1 ? "الترم الأول" : "الترم الثاني",
        l.term === 1 ? "Term 1" : "Term 2"));
    }
    if (l.branch && branch === "all") {
      parts.push(`${L(lang, "فرع", "Branch")} ${l.branch}`);
    }
    parts.push(groupLabel(l)
      ?? L(lang, "دروس ومراجعات عامة", "General lessons & revisions"));
    return {
      key: [l.grade, l.subject, l.term, l.branch ?? "", l.groupType ?? "", l.groupNum].join("|"),
      label: parts.join(" · "),
    };
  };

  const renderLessonList = (list: UnifiedLesson[], grouped = true) => {
    const page = list.slice(0, shown);
    const groupCounts = new Map<string, number>();
    if (grouped) {
      for (const l of list) {
        const k = groupHeader(l).key;
        groupCounts.set(k, (groupCounts.get(k) ?? 0) + 1);
      }
    }
    const seenInGroup = new Map<string, number>();
    let lastKey = "";
    return (
      <>
        <div className="flex flex-col gap-2">
          {page.map((lesson, i) => {
            const key = `${lesson.grade}-${lesson.subject}-${lesson.term}-${lesson.id}-${i}`;
            const header = grouped ? groupHeader(lesson) : null;
            const showHeader = header !== null && header.key !== lastKey;
            if (header) lastKey = header.key;
            const numInGroup = header
              ? (seenInGroup.get(header.key) ?? 0) + 1 : i + 1;
            if (header) seenInGroup.set(header.key, numInGroup);
            return (
              <div key={key} className="contents">
                {showHeader && header && (
                  <h2 className="mt-3 flex items-center gap-2 font-display text-base font-black text-ink first:mt-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ background: activeCat.grad }}>
                      <BookOpen className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">{header.label}</span>
                    <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-black text-dim">
                      {fmtNum(lang, groupCounts.get(header.key) ?? 0)} {L(lang, "درس", "lessons")}
                    </span>
                  </h2>
                )}
                <LessonRow lang={lang} lesson={lesson} index={numInGroup}
                  grad={activeCat.grad} open={openLesson === key}
                  onToggle={() => setOpenLesson(openLesson === key ? null : key)}
                  context={lessonContext(lesson)}
                  fav={favs.includes(lesson.id)}
                  onFav={() => toggleFav(lesson.id)}
                  onPlay={() => markRecent(lesson.id)} />
              </div>
            );
          })}
        </div>
        {list.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)}
            className="mx-auto rounded-full px-6 py-3 font-display text-sm font-black"
            style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
            {L(lang,
              `عرض المزيد (${fmtNum(lang, list.length - shown)} درس باقي)`,
              `Show more (${list.length - shown} lessons left)`)}
          </button>
        )}
      </>
    );
  };

  const emptyState = (text: string) => (
    <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
      <Search className="mx-auto h-9 w-9 text-dim" />
      <p className="mt-2 text-sm font-bold text-dim">{text}</p>
      <button type="button" onClick={resetFilters}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-sm font-black"
        style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
        <RotateCcw className="h-4 w-4" />
        {L(lang, "عرض الكل", "Show all")}
      </button>
    </section>
  );

  const selectedTeacher = teacher !== "all"
    ? teacherStats.find((s) => s.name === teacher) : undefined;

  return (
    <main className="screen-in mx-auto w-full max-w-3xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Clapperboard className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">
            {L(lang, "المراجعات والفيديوهات", "Revisions & Videos")}
          </span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="interior-hero world-hero min-h-56">
          <div className="hero-aurora absolute inset-0" aria-hidden="true" />
          <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
          <div className="relative p-5">
            <p className="flex items-start gap-2.5 text-sm leading-relaxed text-white/90">
              <span className="icon-medallion h-11 w-11 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><GraduationCap className="h-6 w-6" /></span>
              <span>
                {L(lang,
                  `${fmtNum(lang, ALL_LESSONS.length)} درس شرح ومراجعة بأسماء الدروس والمدرسين، من أشهر مدرس في كل مادة ومرحلة: محمد صلاح (بسطتهالك) في العربي، خالد صقر ومحمد عبد الجواد في الكيمياء، محمد عبد المعبود ومحمود مجدي في الفيزياء، محمد أيمن وأحمد الجوهري في الأحياء، لطفي زهران في الرياضيات، إنجلشاوي وعبقري لغة في الإنجليزي، مهاب سلامة وعطا زكي في الدراسات، ومحمد إبراهيم ومستر إنجليزي لابتدائي وإعدادي — وكل فيديو بيشتغل هنا على الموقع على طول. تصفح بالمدرس أو الكل، وصفّي بمرحلتك وصفك ومادتك والترم، أو ابحث باسم الدرس أو المدرس.`,
                  `${ALL_LESSONS.length} named lessons and revisions with teacher names, from the most famous teacher in every subject and stage — Mohamed Salah (Bassthalk) for Arabic, Khaled Sakr and Mohamed Abdel Gawad for Chemistry, Mohamed Abdel Maaboud and Mahmoud Magdy for Physics, Mohamed Ayman and Ahmed ElGohary for Biology, Lotfy Zahran for Math, Englishawy and Abqary Logha for English, Mohab Salama and Ata Zaky for Social Studies, Mohamed Ibrahim and Mr English for primary and prep — every video plays right here on the site. Browse by teacher or all, filter by stage, grade, subject and term, or search by lesson or teacher.`)}
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, ALL_LESSONS.length)} {L(lang, "درس وفيديو", "lessons & videos")}</span>
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, famousCount)} {L(lang, "مدرس مشهور", "famous teachers")}</span>
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, VIDEOS.length)} {L(lang, "فيديو مراجعة ولغات وبرمجة", "revision, language & coding videos")}</span>
              <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{L(lang, "بيشتغل هنا على طول", "Plays right here")}</span>
            </div>
          </div>
        </section>

        <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
          aria-label={L(lang, "أقسام الفيديوهات", "Video sections")}>
          {CATS.map(({ id, ar, en, icon: Icon }) => (
            <button key={id} type="button"
              onClick={() => { setCat(id); resetFilters(); setMode("all"); }}
              aria-pressed={cat === id}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm font-black"
              style={chip(cat === id)}>
              <Icon className="h-4 w-4" /> {L(lang, ar, en)}
              <span className="text-xs opacity-80">{fmtNum(lang, catCount(id))}</span>
            </button>
          ))}
        </nav>

        <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1">
          <Search className="h-5 w-5 shrink-0 text-dim" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            aria-label={L(lang, "ابحث في الفيديوهات", "Search videos")}
            placeholder={L(lang, "ابحث باسم الدرس أو المدرس أو المادة…",
              "Search by lesson, teacher or subject…")}
            className="min-h-11 w-full bg-transparent text-base font-bold text-ink outline-none" />
          {search && (
            <button type="button" aria-label={L(lang, "مسح البحث", "Clear search")}
              onClick={() => setSearch("")} className="shrink-0 text-dim">
              <X className="h-5 w-5" />
            </button>
          )}
        </label>

        {cat === "lessons" ? (
          <>
            <div className="grid grid-cols-4 gap-1.5" role="tablist"
              aria-label={L(lang, "طريقة التصفح", "Browse mode")}>
              {([
                { id: "all" as Mode, ar: "الكل", en: "All", icon: BookOpen },
                { id: "teachers" as Mode, ar: "حسب المدرس", en: "By teacher", icon: Users },
                { id: "recent" as Mode, ar: "أكمل مشاهدة", en: "Continue", icon: History },
                { id: "favs" as Mode, ar: "مفضلة", en: "Favorites", icon: Heart },
              ]).map(({ id, ar, en, icon: Icon }) => (
                <button key={id} type="button" role="tab" aria-selected={mode === id}
                  onClick={() => { setMode(id); setTeacher("all"); }}
                  className="flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 font-display text-sm font-black"
                  style={chip(mode === id)}>
                  <Icon className="h-5 w-5" />
                  {L(lang, ar, en)}
                  {id === "favs" && favs.length > 0 &&
                    <span className="text-xs opacity-80">{fmtNum(lang, favs.length)}</span>}
                  {id === "recent" && recent.length > 0 &&
                    <span className="text-xs opacity-80">{fmtNum(lang, recent.length)}</span>}
                </button>
              ))}
            </div>

            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
              aria-label={L(lang, "المرحلة", "Stage")}>
              <button type="button" aria-pressed={stage === "all"}
                onClick={() => { setStage("all"); setGrade("all"); setSubject("all"); clearGroupFilters(); }}
                className={chipCls} style={chip(stage === "all")}>
                {L(lang, "كل المراحل", "All stages")}
              </button>
              {STAGES.map((s) => (
                <button key={s.id} type="button" aria-pressed={stage === s.id}
                  onClick={() => { setStage(s.id); setGrade("all"); setSubject("all"); clearGroupFilters(); }}
                  className={chipCls} style={chip(stage === s.id)}>
                  {L(lang, s.ar, s.en)}
                  <span className="text-xs opacity-80"> {fmtNum(lang,
                    ALL_LESSONS.filter((l) => stageOf(l.grade) === s.id).length)}</span>
                </button>
              ))}
            </div>

            {mode !== "teachers" && (
              <>
                <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
                  aria-label={L(lang, "الصف", "Grade")}>
                  <button type="button" aria-pressed={grade === "all"}
                    onClick={() => { setGrade("all"); setSubject("all"); clearGroupFilters(); }}
                    className={chipCls} style={chip(grade === "all")}>
                    {L(lang, "كل الصفوف", "All grades")}
                  </button>
                  {GRADE_ORDER
                    .filter((g) => stage === "all" || stageOf(g) === stage)
                    .map((g) => (
                      <button key={g} type="button" aria-pressed={grade === g}
                        onClick={() => { setGrade(g); setSubject("all"); clearGroupFilters(); }}
                        className={chipCls} style={chip(grade === g)}>
                        {L(lang, GRADE_AR[g] ?? g, GRADE_EN[g] ?? g)}
                        <span className="text-xs opacity-80"> {fmtNum(lang,
                          ALL_LESSONS.filter((l) => l.grade === g).length)}</span>
                      </button>
                    ))}
                </div>
                <div className="flex flex-wrap gap-1.5" aria-label={L(lang, "المادة", "Subject")}>
                  <button type="button" aria-pressed={subject === "all"}
                    onClick={() => setSubject("all")}
                    className={chipCls} style={chip(subject === "all")}>
                    {L(lang, "كل المواد", "All subjects")}
                  </button>
                  {subjects.map((s) => (
                    <button key={s} type="button" aria-pressed={subject === s}
                      onClick={() => { setSubject(s); clearGroupFilters(); }}
                      className={chipCls} style={chip(subject === s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <div className="flex gap-1.5" aria-label={L(lang, "الترم", "Term")}>
                    {[
                      { id: "all", ar: "كل الترمات", en: "All terms" },
                      { id: "1", ar: "الترم الأول", en: "Term 1" },
                      { id: "2", ar: "الترم الثاني", en: "Term 2" },
                      { id: "0", ar: "السنة كلها", en: "Full year" },
                    ].map((x) => (
                      <button key={x.id} type="button" aria-pressed={term === x.id}
                        onClick={() => setTerm(x.id)}
                        className={chipCls} style={chip(term === x.id)}>
                        {L(lang, x.ar, x.en)}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5" aria-label={L(lang, "نوع الفيديو", "Video type")}>
                    {["all", "شرح", "مراجعة", "حل وتدريبات"].map((k) => (
                      <button key={k} type="button" aria-pressed={kind === k}
                        onClick={() => setKind(k)}
                        className={chipCls} style={chip(kind === k)}>
                        {k === "all" ? L(lang, "كل الأنواع", "All types") : k}
                      </button>
                    ))}
                  </div>
                </div>
                {branchOptions.length > 1 && (
                  <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1"
                    aria-label={L(lang, "فرع الرياضيات", "Math branch")}>
                    <span className="shrink-0 text-xs font-black text-dim">
                      {L(lang, "الفرع:", "Branch:")}
                    </span>
                    <button type="button" aria-pressed={branch === "all"}
                      onClick={() => setBranch("all")}
                      className={chipCls} style={chip(branch === "all")}>
                      {L(lang, "كل الفروع", "All branches")}
                    </button>
                    {branchOptions.map((b) => (
                      <button key={b.id} type="button" aria-pressed={branch === b.id}
                        onClick={() => setBranch(b.id)}
                        className={chipCls} style={chip(branch === b.id)}>
                        {b.id}
                        <span className="text-xs opacity-80"> {fmtNum(lang, b.count)}</span>
                      </button>
                    ))}
                  </div>
                )}
                {unitOptions.length > 0 && (
                  <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1"
                    aria-label={L(lang, "الوحدة", "Unit")}>
                    <span className="shrink-0 text-xs font-black text-dim">
                      {L(lang, "الوحدة:", "Unit:")}
                    </span>
                    <button type="button" aria-pressed={unitF === "all"}
                      onClick={() => setUnitF("all")}
                      className={chipCls} style={chip(unitF === "all")}>
                      {L(lang, "كل الوحدات", "All units")}
                    </button>
                    {unitOptions.map((u) => (
                      <button key={u.num} type="button"
                        aria-pressed={unitF === String(u.num)}
                        onClick={() => { setUnitF(String(u.num)); setChapterF("all"); }}
                        className={chipCls} style={chip(unitF === String(u.num))}>
                        {L(lang, `الوحدة ${fmtNum(lang, u.num)}`, `Unit ${u.num}`)}
                        <span className="text-xs opacity-80"> {fmtNum(lang, u.count)}</span>
                      </button>
                    ))}
                  </div>
                )}
                {chapterOptions.length > 0 && (
                  <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1"
                    aria-label={L(lang, "الباب أو الفصل", "Chapter")}>
                    <span className="shrink-0 text-xs font-black text-dim">
                      {L(lang, "الباب/الفصل:", "Chapter:")}
                    </span>
                    <button type="button" aria-pressed={chapterF === "all"}
                      onClick={() => setChapterF("all")}
                      className={chipCls} style={chip(chapterF === "all")}>
                      {L(lang, "كل الأبواب والفصول", "All chapters")}
                    </button>
                    {chapterOptions.map((c) => (
                      <button key={c.num} type="button"
                        aria-pressed={chapterF === String(c.num)}
                        onClick={() => { setChapterF(String(c.num)); setUnitF("all"); }}
                        className={chipCls} style={chip(chapterF === String(c.num))}>
                        {L(lang, `الباب/الفصل ${fmtNum(lang, c.num)}`, `Chapter ${c.num}`)}
                        <span className="text-xs opacity-80"> {fmtNum(lang, c.count)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {mode === "teachers" ? (
              <>
                <div className="flex flex-wrap gap-1.5" aria-label={L(lang, "المادة", "Subject")}>
                  <button type="button" aria-pressed={subject === "all"}
                    onClick={() => setSubject("all")}
                    className={chipCls} style={chip(subject === "all")}>
                    {L(lang, "كل المواد", "All subjects")}
                  </button>
                  {subjects.map((s) => (
                    <button key={s} type="button" aria-pressed={subject === s}
                      onClick={() => { setSubject(s); clearGroupFilters(); }}
                      className={chipCls} style={chip(subject === s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <p className="text-xs font-bold text-dim" role="status">
                  {fmtNum(lang, visibleTeachers.length)} {L(lang, "مدرس", "teachers")}
                  {" · "}{L(lang, "مرتبين بالأشهر (عدد المشتركين) ثم عدد الدروس هنا",
                    "sorted by fame (subscribers), then lessons here")}
                </p>
                {visibleTeachers.length === 0
                  ? emptyState(L(lang, "لا يوجد مدرس مطابق — جرّب مادة أو مرحلة أخرى أو امسح البحث.",
                      "No matching teacher — try another subject or stage, or clear the search."))
                  : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {visibleTeachers.slice(0, shown).map((s) => (
                        <button key={s.name} type="button"
                          onClick={() => pickTeacher(s.name)}
                          aria-label={L(lang, `دروس المدرس: ${s.name}`, `Lessons by: ${s.name}`)}
                          className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm">
                          <TeacherAvatar name={s.name} size={56} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-base font-black text-ink">
                              {s.name}
                            </span>
                            <span className="block truncate text-xs font-bold text-dim">
                              {s.info && s.info.channel !== s.name
                                ? `${s.info.channel} · ` : ""}
                              {[...s.subjects].slice(0, 3).join("، ")}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              <span className="rounded-full px-2 py-0.5 text-[11px] font-black"
                                style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                                {fmtNum(lang, s.count)} {L(lang, "درس هنا", "lessons here")}
                              </span>
                              {s.info?.subsLabel && (
                                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-black text-dim">
                                  {s.info.subsLabel}
                                </span>
                              )}
                              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-black text-dim">
                                {STAGES.filter((x) => s.stages.has(x.id))
                                  .map((x) => L(lang, x.ar, x.en)).join("، ")}
                              </span>
                            </span>
                          </span>
                          <ChevronLeft className="h-5 w-5 shrink-0 text-dim rtl:rotate-180" />
                        </button>
                      ))}
                    </div>
                  )}
                {visibleTeachers.length > shown && (
                  <button type="button" onClick={() => setShown((n) => n + PAGE)}
                    className="mx-auto rounded-full px-6 py-3 font-display text-sm font-black"
                    style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                    {L(lang, `عرض المزيد من المدرسين (${fmtNum(lang, visibleTeachers.length - shown)})`,
                      `Show more teachers (${visibleTeachers.length - shown})`)}
                  </button>
                )}
              </>
            ) : (
              <>
                {selectedTeacher && (
                  <section className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm"
                    aria-label={L(lang, `المدرس: ${selectedTeacher.name}`, `Teacher: ${selectedTeacher.name}`)}>
                    <TeacherAvatar name={selectedTeacher.name} size={64} />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-lg font-black text-ink">
                        {selectedTeacher.name}
                      </h2>
                      <p className="truncate text-xs font-bold text-dim">
                        {selectedTeacher.info && selectedTeacher.info.channel !== selectedTeacher.name
                          ? `${selectedTeacher.info.channel} · ` : ""}
                        {[...selectedTeacher.subjects].join("، ")}
                        {selectedTeacher.info?.subsLabel
                          ? ` · ${selectedTeacher.info.subsLabel}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs font-black text-accent">
                        {fmtNum(lang, selectedTeacher.count)} {L(lang, "درس وفيديو هنا", "lessons & videos here")}
                        {" · "}{STAGES.filter((x) => selectedTeacher.stages.has(x.id))
                          .map((x) => L(lang, x.ar, x.en)).join("، ")}
                      </p>
                    </div>
                    <button type="button" onClick={() => setTeacher("all")}
                      aria-label={L(lang, "عرض كل المدرسين", "Show all teachers")}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-dim">
                      <X className="h-5 w-5" />
                    </button>
                  </section>
                )}
                <p className="text-xs font-bold text-dim" role="status">
                  {fmtNum(lang, filtered.length)} {L(lang, "درس وفيديو", "lessons & videos")}
                  {teacher !== "all" && <> · {teacher}</>}
                  {" · "}{L(lang, "مرتبة بالوحدة والباب/الفصل ورقم الدرس",
                    "ordered by unit, chapter and lesson number")}
                  {filtered.length > shown &&
                    ` · ${L(lang, `بيعرض ${fmtNum(lang, shown)}`, `showing ${shown}`)}`}
                </p>
                {filtered.length === 0
                  ? emptyState(mode === "favs"
                      ? L(lang, "لسه مفيش مفضلة — اضغط القلب على أي درس عشان يظهر هنا.",
                          "No favorites yet — tap the heart on any lesson to see it here.")
                      : mode === "recent"
                        ? L(lang, "لسه ما شفتش دروس — شغّل أي درس وهيظهر هنا عشان تكمل من مكانك.",
                            "Nothing watched yet — play any lesson and it will appear here to continue.")
                        : L(lang, "لا توجد دروس مطابقة — جرّب صفًا أو مادة أو مدرسًا آخر أو امسح البحث.",
                            "No matching lessons — try another grade, subject or teacher, or clear the search."))
                  : renderLessonList(filtered, mode !== "recent")}
              </>
            )}
          </>
        ) : (
          <>
            {curatedGrades.length > 1 && curatedGrades.some((g) => GRADE_AR[g]) && (
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
                aria-label={L(lang, "الصف", "Grade")}>
                <button type="button" onClick={() => { setGrade("all"); setSubject("all"); }}
                  aria-pressed={grade === "all"} className={chipCls} style={chip(grade === "all")}>
                  {L(lang, "كل الصفوف", "All grades")}
                </button>
                {curatedGrades.map((g) => (
                  <button key={g} type="button"
                    onClick={() => { setGrade(g); setSubject("all"); }}
                    aria-pressed={grade === g} className={chipCls} style={chip(grade === g)}>
                    {GRADE_AR[g] ? L(lang, GRADE_AR[g], GRADE_EN[g] ?? g) : g}
                  </button>
                ))}
              </div>
            )}
            {curatedSubjects.length > 1 && (
              <div className="flex flex-wrap gap-1.5" aria-label={L(lang, "المادة", "Subject")}>
                <button type="button" onClick={() => setSubject("all")}
                  aria-pressed={subject === "all"} className={chipCls} style={chip(subject === "all")}>
                  {L(lang, "كل المواد", "All subjects")}
                </button>
                {curatedSubjects.map((s) => (
                  <button key={s} type="button" onClick={() => { setSubject(s); clearGroupFilters(); }}
                    aria-pressed={subject === s} className={chipCls} style={chip(subject === s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs font-bold text-dim" role="status">
              {fmtNum(lang, curatedVisible.length)} {L(lang, "فيديو", "videos")}
              {" · "}{L(lang, activeCat.ar, activeCat.en)}
              {curatedVisible.length > curatedPage.length &&
                ` · ${L(lang, `بيعرض ${fmtNum(lang, curatedPage.length)}`, `showing ${curatedPage.length}`)}`}
            </p>
            {curatedVisible.length === 0
              ? emptyState(L(lang, "لا توجد فيديوهات مطابقة — جرّب صفًا أو مادة أخرى أو امسح البحث.",
                  "No matching videos — try another grade or subject, or clear the search."))
              : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {curatedPage.map((v) => (
                      <VideoCard key={`${v.cat}-${v.id}`} lang={lang} video={v}
                        grad={activeCat.grad} />
                    ))}
                  </div>
                  {curatedVisible.length > curatedPage.length && (
                    <button type="button" onClick={() => setShown((n) => n + PAGE)}
                      className="mx-auto rounded-full px-6 py-3 font-display text-sm font-black"
                      style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                      {L(lang,
                        `عرض المزيد (${fmtNum(lang, curatedVisible.length - curatedPage.length)} فيديو باقي)`,
                        `Show more (${curatedVisible.length - curatedPage.length} videos left)`)}
                    </button>
                  )}
                </>
              )}
          </>
        )}
      </div>
    </main>
  );
}
