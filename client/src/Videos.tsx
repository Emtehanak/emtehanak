// المراجعات والفيديوهات — video learning section (2026-12-27,
// owner's request). Curated free YouTube lessons organized in five
// tabs: final revisions, lesson explanations for every grade
// (prim1-sec3), the 11 languages, programming from kids to
// advanced, and language-school subjects (Math / Science / English
// medium). Every video ID was verified at build time via YouTube
// oEmbed (exists + embeddable) and titles/channels are the real
// ones from oEmbed — see videosData.ts. Playback is lazy: a
// designed cover first, the youtube-nocookie player mounts only on
// tap (no autoplay, no hotlinked thumbnails), with a visible
// watch-on-YouTube link as the fallback layer.

import { useMemo, useState } from "react";
import {
  BookOpen, ChevronLeft, ChevronRight, Clapperboard, Code2, GraduationCap,
  Languages as LanguagesIcon, Moon, Play, RotateCcw, School, Search, Sun,
  Trophy, X, type LucideIcon,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import { VIDEOS, type VideoCat, type VideoItem } from "./videosData";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) =>
  lang === "ar" ? arDigits(String(n)) : String(n);

const CATS: { id: VideoCat; ar: string; en: string; icon: LucideIcon; grad: string }[] = [
  { id: "revisions", ar: "مراجعات نهائية", en: "Final Revisions", icon: Trophy,
    grad: "linear-gradient(135deg,#b97e10,#e0a83a)" },
  { id: "lessons", ar: "شرح الدروس", en: "Lesson Explanations", icon: BookOpen,
    grad: "linear-gradient(135deg,#0e6b5c,#2fbfa3)" },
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

function VideoCard({ lang, video, grad }: {
  lang: Lang; video: VideoItem; grad: string;
}) {
  const [playing, setPlaying] = useState(false);
  const gradeLabel = GRADE_AR[video.grade]
    ? L(lang, `الصف ${GRADE_AR[video.grade]}`, GRADE_EN[video.grade] ?? video.grade)
    : null;
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <div className="relative w-full" style={{ aspectRatio: "16 / 9", background: grad }}>
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            className="absolute inset-0 h-full w-full"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
            referrerPolicy="no-referrer"
            loading="lazy"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)}
            aria-label={L(lang, `تشغيل: ${video.title}`, `Play: ${video.title}`)}
            className="absolute inset-0 flex w-full flex-col items-center justify-center gap-2 p-4 text-white">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 shadow-lg">
              <Play className="h-8 w-8 fill-white" />
            </span>
            <span className="font-display text-base font-black drop-shadow">
              {video.subject}{gradeLabel ? ` · ${gradeLabel}` : ""}
            </span>
            <span className="text-xs font-bold opacity-90">
              {L(lang, "اضغط للتشغيل هنا", "Tap to play here")}
            </span>
          </button>
        )}
      </div>
      <div className="p-3.5">
        <h3 className="font-display text-sm font-black leading-relaxed text-ink">
          {video.title}
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-dim">
          <span>{video.channel}</span>
          <span aria-hidden>·</span>
          <span>{video.subject}</span>
          {gradeLabel && <><span aria-hidden>·</span><span>{gradeLabel}</span></>}
        </p>
        <a href={`https://www.youtube.com/watch?v=${video.id}`}
          target="_blank" rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs font-black text-accent">
          <Clapperboard className="h-3.5 w-3.5" />
          {L(lang, "شاهده على يوتيوب", "Watch on YouTube")}
        </a>
      </div>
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
  const [cat, setCat] = useState<VideoCat>("revisions");
  const [grade, setGrade] = useState<string>("all");
  const [subject, setSubject] = useState<string>("all");
  const [search, setSearch] = useState("");

  const inCat = useMemo(() => VIDEOS.filter((v) => v.cat === cat), [cat]);
  const grades = useMemo(() => {
    const present = [...new Set(inCat.map((v) => v.grade))];
    return present.sort((a, b) => {
      const ia = GRADE_ORDER.indexOf(a), ib = GRADE_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [inCat]);
  const subjects = useMemo(
    () => [...new Set(inCat.map((v) => v.subject))], [inCat]);
  const q = search.trim().toLowerCase();
  const visible = inCat.filter((v) =>
    (grade === "all" || v.grade === grade) &&
    (subject === "all" || v.subject === subject) &&
    (!q || v.title.toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      v.subject.toLowerCase().includes(q) ||
      (GRADE_AR[v.grade] ?? "").includes(search.trim())));
  const activeCat = CATS.find((c) => c.id === cat) ?? CATS[0]!;

  const chip = (active: boolean) => ({
    background: active ? "var(--accent)" : "var(--surface-2)",
    color: active ? "var(--on-accent, #fff)" : "var(--dim)",
  });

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
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-dim">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            {L(lang,
              `${fmtNum(lang, VIDEOS.length)} فيديو شرح ومراجعة مجاني من قنوات تعليمية معروفة: مراجعات نهائية وشرح دروس لكل الصفوف من أولى ابتدائي لثالثة ثانوي، وفيديوهات للغات الإحدى عشرة والبرمجة ومدارس اللغات (Math وScience). اختر القسم وصفّي بصفك ومادتك، واضغط أي فيديو لتشغيله هنا.`,
              `${VIDEOS.length} free explanation and revision videos from well-known educational channels: final revisions and lesson explanations for every grade from Primary 1 to Secondary 3, plus videos for the 11 languages, programming and language schools (Math & Science). Pick a section, filter by your grade and subject, and tap any video to play it here.`)}
          </p>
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
              <span className="text-xs opacity-80">
                {fmtNum(lang, VIDEOS.filter((v) => v.cat === id).length)}
              </span>
            </button>
          ))}
        </nav>

        <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1">
          <Search className="h-5 w-5 shrink-0 text-dim" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            aria-label={L(lang, "ابحث في الفيديوهات", "Search videos")}
            placeholder={L(lang, "ابحث بعنوان الفيديو أو المادة أو القناة…",
              "Search by title, subject or channel…")}
            className="min-h-11 w-full bg-transparent text-base font-bold text-ink outline-none" />
          {search && (
            <button type="button" aria-label={L(lang, "مسح البحث", "Clear search")}
              onClick={() => setSearch("")} className="shrink-0 text-dim">
              <X className="h-5 w-5" />
            </button>
          )}
        </label>

        {grades.length > 1 && grades.some((g) => GRADE_AR[g]) && (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
            aria-label={L(lang, "الصف", "Grade")}>
            <button type="button" onClick={() => setGrade("all")}
              aria-pressed={grade === "all"}
              className="shrink-0 rounded-full px-3.5 py-2 text-sm font-black"
              style={chip(grade === "all")}>
              {L(lang, "كل الصفوف", "All grades")}
            </button>
            {grades.map((g) => (
              <button key={g} type="button" onClick={() => setGrade(g)}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {visible.map((v) => (
              <VideoCard key={`${v.cat}-${v.id}`} lang={lang} video={v}
                grad={activeCat.grad} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
