// المراجعات والفيديوهات — video learning section (2026-12-27,
// owner's requests; reworked 2026-12-28 after «ضيف كل الدروس مش 6
// بس في كل مادة يعني رياضيات تالتة فيها لوحدها حوالي 40 درس»).
//
// شرح الدروس is now the FULL lesson catalogue (lessonsData.ts):
// every core subject for prim1-sec3, both terms, lessons in
// curriculum order grouped grade → subject → term → unit → lesson
// with counts at every level and search by lesson name. Each
// lesson carries an embed-verified in-site video (see
// lessonsData.ts header). The other tabs (مراجعات نهائية / تعليم
// اللغات / تعليم البرمجة / مدارس اللغات) keep their curated
// catalogue in videosData.ts.
//
// Playback stays INSIDE the site (owner: «مش عايز الفيديو على
// اليوتيوب عايز الفيديو يكون على الموقع»): youtube-nocookie iframe
// with the site origin as referrer (the Error 153 fix — the player
// refuses to embed without a Referer), no watch-on-YouTube link,
// and a big fullscreen button that TOGGLES: same button enters
// fullscreen, then shrinks/exits it again (icon swaps
// Maximize/Minimize, state synced via fullscreenchange so Esc /
// phone back stay truthful).

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clapperboard, Code2,
  GraduationCap, Languages as LanguagesIcon, Maximize, Minimize, Moon,
  Play, RotateCcw, School, Search, Smartphone, Sun, Trophy, X,
  type LucideIcon,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import { VIDEOS, type VideoCat, type VideoItem } from "./videosData";
import { LESSONS, type LessonItem } from "./lessonsData";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) =>
  lang === "ar" ? arDigits(String(n)) : String(n);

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
const PAGE = 24;
const SEARCH_PAGE = 60;

/** In-site player: tap-to-play cover, fullscreen TOGGLE button. */
function Player({ lang, id, title, grad, coverLabel }: {
  lang: Lang; id: string; title: string; grad: string; coverLabel: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Keep the toggle truthful however fullscreen ends (button, Esc,
  // phone back gesture): the button reflects the real state.
  useEffect(() => {
    const sync = () => setIsFs(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { /* already out */ }
      return;
    }
    setPlaying(true);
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
        <button type="button" onClick={() => setPlaying(true)}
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
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-dim">
          <span>{video.channel}</span>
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

/** One lesson row in the catalogue; expands to the in-site player. */
function LessonRow({ lang, lesson, index, grad, open, onToggle, context }: {
  lang: Lang; lesson: LessonItem; index: number; grad: string;
  open: boolean; onToggle: () => void; context?: string;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <button type="button" onClick={onToggle} aria-expanded={open}
        aria-label={L(lang, `${open ? "إغلاق" : "تشغيل"} درس: ${lesson.lesson}`,
          `${open ? "Close" : "Play"} lesson: ${lesson.lesson}`)}
        className="flex w-full items-center gap-3 p-3 text-start">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-black text-white"
          style={{ background: grad }}>
          {fmtNum(lang, index)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-sm font-black leading-relaxed text-ink">
            {lesson.lesson}
          </span>
          <span className="mt-0.5 block truncate text-xs font-bold text-dim">
            {context ? `${context} · ` : ""}{lesson.channel}
          </span>
        </span>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-accent"
          style={{ background: "var(--accent-soft)" }}>
          {open ? <ChevronDown className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
        </span>
      </button>
      {open && (
        <div className="border-t border-line">
          <Player lang={lang} id={lesson.id} title={lesson.title} grad={grad}
            coverLabel={lesson.lesson} />
          <div className="p-3.5">
            <p className="text-xs font-bold leading-relaxed text-dim">{lesson.title}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90 text-accent" />
              {L(lang,
                "علامة ملء الشاشة بتكبّر الفيديو على الشاشة كلها، ونفس العلامة بتصغّره تاني",
                "The fullscreen button fills the whole screen — the same button shrinks it back")}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}

export function VideosScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [cat, setCat] = useState<VideoCat>("lessons");
  // Lessons catalogue selection (defaults show a full subject at once).
  const [lGrade, setLGrade] = useState<string>("prim3");
  const [lSubject, setLSubject] = useState<string>("الرياضيات");
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  // Curated tabs selection.
  const [grade, setGrade] = useState<string>("all");
  const [subject, setSubject] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => { setShown(PAGE); setOpenLesson(null); },
    [cat, grade, subject, search, lGrade, lSubject]);

  const q = search.trim().toLowerCase();
  const activeCat = CATS.find((c) => c.id === cat) ?? CATS[0]!;
  const catCount = (id: VideoCat) =>
    id === "lessons" ? LESSONS.length : VIDEOS.filter((v) => v.cat === id).length;

  /* ---- lessons catalogue ---- */
  const lessonGrades = useMemo(() =>
    GRADE_ORDER.filter((g) => LESSONS.some((l) => l.grade === g)), []);
  const gradeLessonCount = (g: string) => LESSONS.filter((l) => l.grade === g).length;
  const lessonSubjects = useMemo(() => {
    const seen: string[] = [];
    for (const l of LESSONS) {
      if (l.grade === lGrade && !seen.includes(l.subject)) seen.push(l.subject);
    }
    return seen;
  }, [lGrade]);
  const subjectLessonCount = (s: string) =>
    LESSONS.filter((l) => l.grade === lGrade && l.subject === s).length;
  const catalogue = useMemo(() =>
    LESSONS.filter((l) => l.grade === lGrade && l.subject === lSubject),
    [lGrade, lSubject]);
  const searchResults = useMemo(() => {
    if (!q) return [];
    return LESSONS.filter((l) =>
      l.lesson.toLowerCase().includes(q) ||
      l.title.toLowerCase().includes(q) ||
      l.channel.toLowerCase().includes(q) ||
      l.subject.toLowerCase().includes(q) ||
      (GRADE_AR[l.grade] ?? "").includes(search.trim()));
  }, [q, search]);

  const pickGrade = (g: string) => {
    setLGrade(g);
    const first = LESSONS.find((l) => l.grade === g);
    const keep = LESSONS.some((l) => l.grade === g && l.subject === lSubject);
    if (!keep && first) setLSubject(first.subject);
  };

  /* ---- curated tabs ---- */
  const inCat = useMemo(() => VIDEOS.filter((v) => v.cat === cat), [cat]);
  const grades = useMemo(() => {
    const present = [...new Set(inCat.map((v) => v.grade))];
    return present.sort((a, b) => {
      const ia = GRADE_ORDER.indexOf(a), ib = GRADE_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [inCat]);
  const subjects = useMemo(
    () => [...new Set(inCat
      .filter((v) => grade === "all" || v.grade === grade)
      .map((v) => v.subject))], [inCat, grade]);
  const visible = inCat.filter((v) =>
    (grade === "all" || v.grade === grade) &&
    (subject === "all" || v.subject === subject) &&
    (!q || v.title.toLowerCase().includes(q) ||
      (v.lesson ?? "").toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      v.subject.toLowerCase().includes(q) ||
      (GRADE_AR[v.grade] ?? "").includes(search.trim())));
  const page = visible.slice(0, shown);
  const groups = useMemo(() => {
    const map = new Map<string, VideoItem[]>();
    for (const v of page) {
      const key = `${v.grade}|${v.subject}`;
      const list = map.get(key) ?? [];
      list.push(v);
      map.set(key, list);
    }
    return [...map.entries()].map(([key, items]) => {
      const [g = "", s = ""] = key.split("|");
      return { grade: g, subject: s, items };
    });
  }, [page]);

  const chip = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--surface-2)",
    color: active ? "var(--on-accent, #fff)" : "var(--dim)",
  });

  const renderTerm = (term: 0 | 1 | 2) => {
    const lessons = catalogue.filter((l) => l.term === term);
    if (!lessons.length) return null;
    let lastUnit: string | null = null;
    let n = 0;
    const termLabel = term === 0
      ? L(lang, "المنهج كامل — السنة كلها", "Full year")
      : L(lang, term === 1 ? "الترم الأول" : "الترم الثاني",
          term === 1 ? "First term" : "Second term");
    return (
      <section key={term} aria-label={termLabel}>
        <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 font-display text-base font-black text-ink">
          <span>{termLabel}</span>
          <span className="text-xs font-bold text-dim">
            {fmtNum(lang, lessons.length)} {L(lang, "درس", "lessons")}
          </span>
        </h2>
        <div className="flex flex-col gap-2">
          {lessons.map((lesson) => {
            n += 1;
            const showUnit = lesson.unit && lesson.unit !== lastUnit;
            lastUnit = lesson.unit || lastUnit;
            const key = `${lesson.grade}-${lesson.subject}-${lesson.term}-${lesson.id}`;
            return (
              <div key={key} className="flex flex-col gap-2">
                {showUnit && (
                  <h3 className="mt-2 font-display text-sm font-black text-accent">
                    {lesson.unit}
                  </h3>
                )}
                <LessonRow lang={lang} lesson={lesson} index={n}
                  grad={activeCat.grad} open={openLesson === key}
                  onToggle={() => setOpenLesson(openLesson === key ? null : key)} />
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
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
              `كل الدروس هنا بأسمائها: ${fmtNum(lang, LESSONS.length)} درس شرح في المواد الأساسية لكل الصفوف من أولى ابتدائي لثالثة ثانوي، الترم الأول والثاني، مرتبة بالوحدات والدروس، وكل درس بفيديو بيشتغل هنا على الموقع على طول. وكمان ${fmtNum(lang, VIDEOS.length)} فيديو مراجعات نهائية وتعليم لغات وبرمجة ومدارس لغات (Math وScience). اختر صفك ومادتك أو ابحث باسم الدرس، واضغط أي درس لتشغيله، وعلامة ملء الشاشة بتكبّره وتصغّره.`,
              `Every lesson by name: ${LESSONS.length} lesson explanations in the core subjects for every grade from Primary 1 to Secondary 3, both terms, ordered by unit and lesson, each playing right here on the site. Plus ${VIDEOS.length} final-revision, language, programming and language-school (Math & Science) videos. Pick your grade and subject or search by lesson name, tap any lesson to play it, and the fullscreen button expands and shrinks it.`)}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, LESSONS.length)} {L(lang, "درس شرح", "lessons")}</span>
            <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{fmtNum(lang, VIDEOS.length)} {L(lang, "فيديو مراجعة", "revision videos")}</span>
            <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{L(lang, "بيشتغل هنا على طول", "Plays right here")}</span>
          </div>
          </div>
        </section>

        <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
          aria-label={L(lang, "أقسام الفيديوهات", "Video sections")}>
          {CATS.map(({ id, ar, en, icon: Icon }) => (
            <button key={id} type="button"
              onClick={() => { setCat(id); setGrade("all"); setSubject("all"); }}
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
            placeholder={L(lang, "ابحث باسم الدرس أو المادة أو القناة…",
              "Search by lesson name, subject or channel…")}
            className="min-h-11 w-full bg-transparent text-base font-bold text-ink outline-none" />
          {search && (
            <button type="button" aria-label={L(lang, "مسح البحث", "Clear search")}
              onClick={() => setSearch("")} className="shrink-0 text-dim">
              <X className="h-5 w-5" />
            </button>
          )}
        </label>

        {cat === "lessons" ? (
          q ? (
            <>
              <p className="text-xs font-bold text-dim" role="status">
                {fmtNum(lang, searchResults.length)} {L(lang, "درس مطابق لبحثك في كل الصفوف والمواد", "lessons match your search across all grades and subjects")}
                {searchResults.length > shown &&
                  ` · ${L(lang, `بيعرض ${fmtNum(lang, Math.min(shown, searchResults.length))}`, `showing ${Math.min(shown, searchResults.length)}`)}`}
              </p>
              {searchResults.length === 0 ? (
                <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
                  <Search className="mx-auto h-9 w-9 text-dim" />
                  <p className="mt-2 text-sm font-bold text-dim">
                    {L(lang, "لا توجد دروس مطابقة — جرّب اسم درس آخر أو امسح البحث.",
                      "No matching lessons — try another lesson name or clear the search.")}
                  </p>
                  <button type="button" onClick={() => setSearch("")}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-sm font-black"
                    style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                    <RotateCcw className="h-4 w-4" />
                    {L(lang, "عرض كل الدروس", "Show all lessons")}
                  </button>
                </section>
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    {searchResults.slice(0, Math.max(shown, SEARCH_PAGE)).map((lesson, i) => {
                      const key = `search-${lesson.grade}-${lesson.subject}-${lesson.term}-${lesson.id}`;
                      return (
                        <LessonRow key={key} lang={lang} lesson={lesson} index={i + 1}
                          grad={activeCat.grad} open={openLesson === key}
                          onToggle={() => setOpenLesson(openLesson === key ? null : key)}
                          context={`${lesson.subject} · ${L(lang, `الصف ${GRADE_AR[lesson.grade] ?? ""}`, GRADE_EN[lesson.grade] ?? lesson.grade)} · ${lesson.term === 0 ? L(lang, "السنة كلها", "Full year") : L(lang, lesson.term === 1 ? "الترم الأول" : "الترم الثاني", lesson.term === 1 ? "Term 1" : "Term 2")}${lesson.unit ? ` · ${lesson.unit}` : ""}`} />
                      );
                    })}
                  </div>
                  {searchResults.length > Math.max(shown, SEARCH_PAGE) && (
                    <button type="button" onClick={() => setShown((n) => Math.max(n, SEARCH_PAGE) + SEARCH_PAGE)}
                      className="mx-auto rounded-full px-6 py-3 font-display text-sm font-black"
                      style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                      {L(lang,
                        `عرض المزيد (${fmtNum(lang, searchResults.length - Math.max(shown, SEARCH_PAGE))} درس باقي)`,
                        `Show more (${searchResults.length - Math.max(shown, SEARCH_PAGE)} lessons left)`)}
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
                aria-label={L(lang, "الصف", "Grade")}>
                {lessonGrades.map((g) => (
                  <button key={g} type="button" onClick={() => pickGrade(g)}
                    aria-pressed={lGrade === g}
                    className="shrink-0 rounded-full px-3.5 py-2 text-sm font-black"
                    style={chip(lGrade === g)}>
                    {L(lang, GRADE_AR[g] ?? g, GRADE_EN[g] ?? g)}
                    <span className="text-xs opacity-80"> {fmtNum(lang, gradeLessonCount(g))}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5" aria-label={L(lang, "المادة", "Subject")}>
                {lessonSubjects.map((s) => (
                  <button key={s} type="button" onClick={() => setLSubject(s)}
                    aria-pressed={lSubject === s}
                    className="rounded-full px-3.5 py-2 text-sm font-black"
                    style={chip(lSubject === s)}>
                    {s}
                    <span className="text-xs opacity-80"> {fmtNum(lang, subjectLessonCount(s))}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs font-bold text-dim" role="status">
                {lSubject} · {L(lang, `الصف ${GRADE_AR[lGrade] ?? ""}`, GRADE_EN[lGrade] ?? lGrade)}
                {" · "}{fmtNum(lang, catalogue.length)} {L(lang, "درس", "lessons")}
              </p>
              {catalogue.length === 0 ? (
                <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
                  <BookOpen className="mx-auto h-9 w-9 text-dim" />
                  <p className="mt-2 text-sm font-bold text-dim">
                    {L(lang, "لا توجد دروس لهذه المادة بعد — جرّب مادة أو صفًا آخر.",
                      "No lessons for this subject yet — try another subject or grade.")}
                  </p>
                </section>
              ) : (
                <>
                  {renderTerm(0)}
                  {renderTerm(1)}
                  {renderTerm(2)}
                </>
              )}
            </>
          )
        ) : (
          <>
            {grades.length > 1 && grades.some((g) => GRADE_AR[g]) && (
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
                aria-label={L(lang, "الصف", "Grade")}>
                <button type="button" onClick={() => { setGrade("all"); setSubject("all"); }}
                  aria-pressed={grade === "all"}
                  className="shrink-0 rounded-full px-3.5 py-2 text-sm font-black"
                  style={chip(grade === "all")}>
                  {L(lang, "كل الصفوف", "All grades")}
                </button>
                {grades.map((g) => (
                  <button key={g} type="button"
                    onClick={() => { setGrade(g); setSubject("all"); }}
                    aria-pressed={grade === g}
                    className="shrink-0 rounded-full px-3.5 py-2 text-sm font-black"
                    style={chip(grade === g)}>
                    {GRADE_AR[g] ? L(lang, GRADE_AR[g], GRADE_EN[g] ?? g) : g}
                  </button>
                ))}
              </div>
            )}

            {subjects.length > 1 && (
              <div className="flex flex-wrap gap-1.5" aria-label={L(lang, "المادة", "Subject")}>
                <button type="button" onClick={() => setSubject("all")}
                  aria-pressed={subject === "all"}
                  className="rounded-full px-3.5 py-2 text-sm font-black"
                  style={chip(subject === "all")}>
                  {L(lang, "كل المواد", "All subjects")}
                </button>
                {subjects.map((s) => (
                  <button key={s} type="button" onClick={() => setSubject(s)}
                    aria-pressed={subject === s}
                    className="rounded-full px-3.5 py-2 text-sm font-black"
                    style={chip(subject === s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            <p className="text-xs font-bold text-dim" role="status">
              {fmtNum(lang, visible.length)} {L(lang, "فيديو", "videos")}
              {" · "}{L(lang, activeCat.ar, activeCat.en)}
              {visible.length > page.length &&
                ` · ${L(lang, `بيعرض ${fmtNum(lang, page.length)}`, `showing ${page.length}`)}`}
            </p>

            {visible.length === 0 ? (
              <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
                <Search className="mx-auto h-9 w-9 text-dim" />
                <p className="mt-2 text-sm font-bold text-dim">
                  {L(lang, "لا توجد فيديوهات مطابقة — جرّب صفًا أو مادة أخرى أو امسح البحث.",
                    "No matching videos — try another grade or subject, or clear the search.")}
                </p>
                <button type="button"
                  onClick={() => { setGrade("all"); setSubject("all"); setSearch(""); }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-display text-sm font-black"
                  style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                  <RotateCcw className="h-4 w-4" />
                  {L(lang, "عرض الكل", "Show all")}
                </button>
              </section>
            ) : (
              <>
                {groups.map((group) => (
                  <section key={`${group.grade}|${group.subject}`}
                    aria-label={`${group.subject} ${GRADE_AR[group.grade] ?? ""}`}>
                    <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 font-display text-base font-black text-ink">
                      <span>{group.subject}</span>
                      {GRADE_AR[group.grade] && (
                        <span className="text-sm font-bold text-dim">
                          {L(lang, `الصف ${GRADE_AR[group.grade]}`,
                            GRADE_EN[group.grade] ?? group.grade)}
                        </span>
                      )}
                      <span className="text-xs font-bold text-dim">
                        {fmtNum(lang, group.items.length)} {L(lang, "فيديو", "videos")}
                      </span>
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {group.items.map((v) => (
                        <VideoCard key={`${v.cat}-${v.id}`} lang={lang} video={v}
                          grad={activeCat.grad} />
                      ))}
                    </div>
                  </section>
                ))}
                {visible.length > page.length && (
                  <button type="button" onClick={() => setShown((n) => n + PAGE)}
                    className="mx-auto rounded-full px-6 py-3 font-display text-sm font-black"
                    style={{ background: "var(--accent)", color: "var(--on-accent, #fff)" }}>
                    {L(lang,
                      `عرض المزيد (${fmtNum(lang, visible.length - page.length)} فيديو باقي)`,
                      `Show more (${visible.length - page.length} videos left)`)}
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
