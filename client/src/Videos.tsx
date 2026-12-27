// المراجعات والفيديوهات — video learning section (2026-12-27,
// owner's request; reworked same day after his screenshot showed
// YouTube "Error 153" and he asked for playback INSIDE the site
// with a fullscreen button and many more lesson-by-lesson videos
// named by lesson, not mostly exam solutions/revisions).
//
// Root cause of Error 153: the iframe carried
// referrerPolicy="no-referrer", so YouTube received no Referer and
// refused to embed (PLAYABILITY_ERROR_CODE_EMBEDDER_IDENTITY_
// MISSING_REFERRER — reproduced at build time: the same embed URL
// returns Error 153 without a Referer and plays with one). The
// player now sends the site origin
// (referrerPolicy="strict-origin-when-cross-origin"), drops the
// sandbox attribute, and every catalogue video was verified
// embed-playable at build time by fetching its embed page with the
// site as Referer and requiring playableInEmbed=true with no
// errorCode — see videosData.ts. There is deliberately NO
// watch-on-YouTube link: playback stays on the site, with a big
// fullscreen button (requestFullscreen on the player wrapper,
// landscape lock attempted on phones).

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen, ChevronLeft, ChevronRight, Clapperboard, Code2, GraduationCap,
  Languages as LanguagesIcon, Maximize, Moon, Play, RotateCcw, School,
  Search, Smartphone, Sun, Trophy, X, type LucideIcon,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import { VIDEOS, type VideoCat, type VideoItem } from "./videosData";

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

function VideoCard({ lang, video, grad }: {
  lang: Lang; video: VideoItem; grad: string;
}) {
  const [playing, setPlaying] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const gradeLabel = GRADE_AR[video.grade]
    ? L(lang, `الصف ${GRADE_AR[video.grade]}`, GRADE_EN[video.grade] ?? video.grade)
    : null;

  const goFullscreen = async () => {
    setPlaying(true);
    const el = wrapRef.current;
    if (!el) return;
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

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <div ref={wrapRef} className="relative w-full bg-black"
        style={{ aspectRatio: "16 / 9" }}>
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`}
            title={video.title}
            className="absolute inset-0 h-full w-full"
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)}
            aria-label={L(lang, `تشغيل: ${video.title}`, `Play: ${video.title}`)}
            className="absolute inset-0 flex w-full flex-col items-center justify-center gap-2 p-4 text-white"
            style={{ background: grad }}>
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 shadow-lg">
              <Play className="h-8 w-8 fill-white" />
            </span>
            <span className="font-display text-base font-black drop-shadow">
              {video.subject}{gradeLabel ? ` · ${gradeLabel}` : ""}
            </span>
            <span className="text-xs font-bold opacity-90">
              {L(lang, "اضغط للتشغيل هنا على الموقع", "Tap to play here on the site")}
            </span>
          </button>
        )}
        <button type="button" onClick={goFullscreen}
          aria-label={L(lang, "ملء الشاشة", "Fullscreen")}
          title={L(lang, "ملء الشاشة", "Fullscreen")}
          className="absolute bottom-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-lg"
          style={{ insetInlineEnd: "0.625rem" }}>
          <Maximize className="h-5 w-5" />
        </button>
      </div>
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
            "لأفضل مشاهدة: اضغط علامة ملء الشاشة ولفّ الموبايل بالعرض",
            "Best view: tap the fullscreen button and turn your phone sideways")}
        </p>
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
  const [cat, setCat] = useState<VideoCat>("lessons");
  const [grade, setGrade] = useState<string>("all");
  const [subject, setSubject] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => { setShown(PAGE); }, [cat, grade, subject, search]);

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
  const q = search.trim().toLowerCase();
  const visible = inCat.filter((v) =>
    (grade === "all" || v.grade === grade) &&
    (subject === "all" || v.subject === subject) &&
    (!q || v.title.toLowerCase().includes(q) ||
      (v.lesson ?? "").toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      v.subject.toLowerCase().includes(q) ||
      (GRADE_AR[v.grade] ?? "").includes(search.trim())));
  const page = visible.slice(0, shown);
  const activeCat = CATS.find((c) => c.id === cat) ?? CATS[0]!;

  // Group the visible page grade → subject so lessons read as a
  // curriculum map, each lesson named under its subject heading.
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
              `${fmtNum(lang, VIDEOS.length)} فيديو بيشتغل هنا على الموقع على طول: شرح دروس بأسمائها لكل الصفوف من أولى ابتدائي لثالثة ثانوي في كل المواد، ومراجعات نهائية، وفيديوهات للغات الإحدى عشرة والبرمجة ومدارس اللغات (Math وScience). اختر صفك ومادتك أو ابحث باسم الدرس، واضغط أي فيديو لتشغيله، وعلامة ملء الشاشة بتكبّره على الشاشة كلها.`,
              `${VIDEOS.length} videos that play right here on the site: lesson-by-lesson explanations named by lesson for every grade from Primary 1 to Secondary 3 in all subjects, final revisions, plus videos for the 11 languages, programming and language schools (Math & Science). Pick your grade and subject or search by lesson name, tap any video to play it, and the fullscreen button fills the whole screen.`)}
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
                    {fmtNum(lang, group.items.length)} {L(lang, "درس", "lessons")}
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
      </div>
    </main>
  );
}
