// ميزات متقدمة — الموجة الرابعة (2026-12-29، صاحب المنصة: «كله»):
// ١ مدرس يعيش معاك ٢ مدرسة افتراضية كاملة ٣ امتحان بصوتك
// ٤ كتاب يتكلم ٥ سفر عبر الزمن التعليمي ٦ معمل بلا حدود
// ٧ مدرب ثانوية عامة ٨ مناظرات عالمية ٩ ذكاء يرسم الدرس
// ١٠ بطل المنصة
// Same contract as waves 1–3: bilingual AR/EN, six learn cards, six
// challenges, 8-question final quiz paying real points (own kind in
// BOTH editions), no student API key anywhere (free/server/local AI
// chain via askAI / askAssistantPhotoSmart), real data where the
// feature promises it (the live teacher reads the student's real
// attempts; the hero's worlds unlock from real exam averages).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fileToBase64 } from "@hatch/space-sdk/client";
import {
  AlarmClock, Bell, BookOpen, Camera, Check, Clapperboard, Crown,
  FlaskConical, Globe, GraduationCap, History, Loader2, Mic, Palette,
  Pause, Play, RotateCcw, School, Sparkles, Speech, Swords, Timer,
  Trophy, Volume2,
} from "lucide-react";
import { api } from "./api";
import { AnswerText } from "./AnswerText";
import { GRADE_SUBJECTS, subjectName } from "./i18n";
import { askAssistantPhotoSmart } from "./localAi";
import wave4DataUrl from "./assets/legendary4-data.txt" with { type: "file" };
import { startListening, type ListenHandle } from "./voice";
import {
  ChipRow, L, Meter, SliderRow, StationShell, StatCard, WowScreenShell,
  fmtNum, useWowStore, type WowKind, type WowStore,
} from "./WowKit";
import {
  BigBtn, GRADES, GradeSubjectPick, askAI, cards, challengesOf, loadJson,
  makeQuiz, saveJson, shellProps, useSpeaker, type LegendaryProps,
  type QuizRow,
} from "./legendaryShared";

// ---------- shared bits ----------
interface ScreenDef {
  p: LegendaryProps; store: WowStore;
  update: (fn: (s: WowStore) => WowStore) => void;
  kind: WowKind; icon: ReactNode;
  titleAr: string; titleEn: string; introAr: string; introEn: string;
  badgeAr: string; badgeEn: string;
  challenges: [string, string, string][];
  quizAr: string; quizEn: string;
  footAr: string; footEn: string; children: ReactNode;
}
// Learn cards + final quizzes live in a data asset fetched on open:
// the single-file client bundle is at its size ceiling, so wave-4
// study content ships as a separate file like the language data.
type Wave4Data = Record<string, {
  learn: [string, string, string, string][]; quiz: QuizRow[];
}>;
let wave4Promise: Promise<Wave4Data> | null = null;
function useWave4Data(kind: WowKind) {
  const [data, setData] = useState<Wave4Data[string] | null>(null);
  useEffect(() => {
    let alive = true;
    if (!wave4Promise) {
      wave4Promise = fetch(wave4DataUrl)
        .then((r) => r.json() as Promise<Wave4Data>)
        .catch(() => ({}));
    }
    void wave4Promise.then((all) => {
      if (alive) setData(all[kind] ?? { learn: [], quiz: [] });
    });
    return () => { alive = false; };
  }, [kind]);
  return data;
}

function Screen(d: ScreenDef) {
  const data = useWave4Data(d.kind);
  if (!data) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-accent" />
          <p className="font-display font-bold text-ink">
            {L(d.p.lang, d.titleAr, d.titleEn)}
          </p>
          <p className="text-sm text-dim">
            {L(d.p.lang, "بنجهز الميزة…", "Preparing the feature…")}
          </p>
        </div>
      </main>
    );
  }
  return (
    <WowScreenShell {...shellProps(d.p)} store={d.store} update={d.update}
      kind={d.kind} icon={d.icon}
      titleAr={d.titleAr} titleEn={d.titleEn}
      introAr={d.introAr} introEn={d.introEn}
      badgeAr={d.badgeAr} badgeEn={d.badgeEn}
      challenges={challengesOf(d.challenges)}
      learnCards={cards(data.learn)} quiz={makeQuiz(data.quiz)}
      quizIntroAr={d.quizAr} quizIntroEn={d.quizEn}
      footnoteAr={d.footAr} footnoteEn={d.footEn}>
      {d.children}
    </WowScreenShell>
  );
}

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const gradeOf = (p: LegendaryProps) =>
  p.grade && GRADES.includes(p.grade) ? p.grade : "prep3";

/** Mic button with typed fallback everywhere it is used. */
function useMic(lang: LegendaryProps["lang"], onText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const [micErr, setMicErr] = useState("");
  const handle = useRef<ListenHandle | null>(null);
  const toggle = () => {
    if (listening) { handle.current?.stop(); return; }
    setMicErr("");
    const h = startListening({
      lang: lang === "ar" ? "ar-EG" : "en-GB",
      onText,
      onEnd: () => setListening(false),
      onError: () => {
        setListening(false);
        setMicErr(L(lang,
          "المايك مش شغال هنا — اكتب إجابتك بدل الصوت، النتيجة واحدة.",
          "The mic is not available here — type instead; it counts the same."));
      },
    });
    if (!h) {
      setMicErr(L(lang,
        "المتصفح ده لا يدعم التعرف على الصوت — اكتب إجابتك بدل الصوت.",
        "This browser has no speech recognition — type instead."));
      return;
    }
    handle.current = h;
    setListening(true);
  };
  useEffect(() => () => handle.current?.stop(), []);
  return { listening, micErr, toggle };
}

function MicBtn({ lang, listening, toggle }: {
  lang: LegendaryProps["lang"]; listening: boolean; toggle: () => void;
}) {
  return (
    <button type="button" onClick={toggle} aria-pressed={listening}
      className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold transition active:scale-[0.99]"
      style={listening
        ? { background: "var(--bad)", color: "#fff" }
        : { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}>
      <Mic className="h-5 w-5" />
      {listening
        ? L(lang, "بسمعك… دوس للإيقاف", "Listening… tap to stop")
        : L(lang, "اتكلم بالمايك", "Speak with the mic")}
    </button>
  );
}

const inputCls =
  "min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-base text-ink outline-none";
const panelCls = "mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm";

// ============================================================
// ١) مدرس يعيش معاك — The Teacher Who Lives With You
// ============================================================
export function LiveTeacherScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-liveteacher-v1");
  const speaker = useSpeaker();
  const attemptsQ = useQuery({
    queryKey: ["attempts", p.token, "liveteacher"],
    queryFn: () => api.listAttempts({ token: p.token ?? "", limit: 100 }),
    enabled: !!p.token,
  });
  const attempts = attemptsQ.data?.attempts ?? [];
  const bySubject = useMemo(() => {
    const m = new Map<string, { n: number; pct: number }>();
    for (const a of attempts) {
      const cur = m.get(a.subject) ?? { n: 0, pct: 0 };
      cur.n += 1; cur.pct += a.scorePct; m.set(a.subject, cur);
    }
    return [...m.entries()]
      .map(([subject, v]) => ({ subject, n: v.n, avg: v.pct / v.n }))
      .sort((a, b) => a.avg - b.avg);
  }, [attempts]);
  const grade = gradeOf(p);
  const subjects = GRADE_SUBJECTS[grade] ?? ["math"];
  const weak = bySubject.slice(0, 2).map((x) => x.subject);
  const planSubjects = weak.length
    ? [...weak, ...subjects.filter((s) => !weak.includes(s))].slice(0, 3)
    : subjects.slice(0, 3);
  const hour = new Date().getHours();
  const greeting = hour < 12
    ? L(lang, "صباح الخير", "Good morning")
    : hour < 18 ? L(lang, "نهارك سعيد", "Good afternoon") : L(lang, "مساء الخير", "Good evening");
  const name = (p.userName ?? "").trim().split(" ")[0] ?? "";
  const tasks = planSubjects.map((s, i) => ({
    id: `${todayKey()}-${s}`,
    ar: i === 0
      ? `ابدأ بأضعف مادة: ${subjectName(s, "ar")} — ٢٠ سؤال تركيز على أخطائك`
      : i === 1
        ? `ثبّت اللي بعده: ${subjectName(s, "ar")} — مراجعة درس + ١٥ سؤال`
        : `اختم بقوة: ${subjectName(s, "ar")} — امتحان قصير ١٠ أسئلة بالوقت`,
    en: i === 0
      ? `Start with your weakest: ${subjectName(s, "en")} — 20 questions on your mistakes`
      : i === 1
        ? `Then consolidate: ${subjectName(s, "en")} — one lesson + 15 questions`
        : `Finish strong: ${subjectName(s, "en")} — a timed 10-question mini exam`,
  }));
  const [done, setDone] = useState<string[]>(() => loadJson("emtehanak-teacher-done-v1", []));
  const toggleTask = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next); saveJson("emtehanak-teacher-done-v1", next);
    if (!done.includes(id)) {
      mark("task");
      if (tasks.every((t) => next.includes(t.id))) mark("all-tasks");
    }
  };
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    if (!question.trim() || busy) return;
    setBusy(true); setAnswer("");
    try {
      const weakTxt = weak.map((s) => subjectName(s, lang)).join("، ");
      const a = await askAI(p,
        `${L(lang, "أنت مدرسي الشخصي اللي يعرف مستواي", "You are my personal teacher who knows my level")}` +
        `${weakTxt ? L(lang, `، وأضعف موادي: ${weakTxt}`, `; my weakest subjects: ${weakTxt}`) : ""}. ` +
        `${L(lang, "جاوبني باختصار وبأسلوب مشجع ثم اسألني سؤال متابعة واحد", "Answer briefly and encouragingly, then ask me one follow-up question")}: ${question}`);
      setAnswer(a); mark("asked");
    } catch {
      setAnswer(L(lang, "حصلت مشكلة في الاتصال — جرّب تاني.", "Connection problem — try again."));
    } finally { setBusy(false); }
  };
  const wake = () => {
    mark("voice");
    const planTxt = tasks.map((t) => L(lang, t.ar, t.en)).join(". ");
    speaker.speak(
      `${greeting}${name ? ` ${name}` : ""}. ${L(lang, "دي خطة النهاردة على قد مستواك الحقيقي", "Here is today's plan, built from your real level")}. ${planTxt}`,
      lang);
  };

  return (
    <Screen p={p} store={store} update={update} kind="liveteacher"
      icon={<Speech className="h-5 w-5" />}
      titleAr="مدرس يعيش معاك" titleEn="The Teacher Who Lives With You"
      introAr="مدرسك الشخصي بيقرأ امتحاناتك الحقيقية، يعرف أضعف موادك، ويصحيك كل يوم بخطة على قد مستواك — صوت وكتابة ومتابعة."
      introEn="Your personal teacher reads your real exams, knows your weakest subjects, and wakes you daily with a plan matched to your level — voice, text and follow-up."
      badgeAr="تلميذ المدرس الحي" badgeEn="Live Teacher's Pupil"
      challenges={[
        ["voice", "اسمع خطة النهاردة بصوت مدرسك", "Hear today's plan in your teacher's voice"],
        ["task", "خلّص مهمة من خطة النهاردة", "Finish a task from today's plan"],
        ["asked", "اسأل مدرسك سؤال متابعة", "Ask your teacher a follow-up question"],
        ["all-tasks", "خلّص خطة النهاردة كلها", "Finish the whole of today's plan"],
      ]}
      quizAr="٨ أسئلة عن المذاكرة الذكية مع مدرسك الحي — كل إجابة صح بنقطتين."
      quizEn="8 questions on smart study with your live teacher — 2 points per correct answer."
      footAr="الخطة بتتحدث تلقائيًا مع كل امتحان جديد تحله على المنصة."
      footEn="The plan updates automatically with every new exam you sit on the platform.">
      <StationShell icon={<AlarmClock className="h-5 w-5" />}
        title={L(lang, "خطة النهاردة من مستواك الحقيقي", "Today's plan from your real level")}>
        <p className="mt-2 text-sm leading-relaxed text-dim">
          {greeting}{name ? ` ${name}` : ""} 👋{" "}
          {attempts.length
            ? L(lang,
              `قرأت ${fmtNum(lang, attempts.length)} امتحان من امتحاناتك. أضعف موادك دلوقتي: ${weak.map((s) => subjectName(s, "ar")).join(" و") || "—"}.`,
              `I read ${attempts.length} of your exams. Your weakest now: ${weak.map((s) => subjectName(s, "en")).join(" and ") || "—"}.`)
            : L(lang,
              "لسه مفيش امتحانات كفاية أقرأ مستواك منها، فالخطة دي من مواد صفك — وكل امتحان تحله هيخليها أدق.",
              "Not enough exams yet to read your level, so this plan uses your grade's subjects — every exam makes it sharper.")}
        </p>
        {bySubject.length > 0 && (
          <div className="mt-3 grid gap-2">
            {bySubject.slice(0, 5).map((x) => (
              <Meter key={x.subject} label={subjectName(x.subject, lang)}
                pct={x.avg} color="var(--accent)"
                right={`${fmtNum(lang, Math.round(x.avg))}٪ · ${fmtNum(lang, x.n)} ${L(lang, "امتحان", "exams")}`} />
            ))}
          </div>
        )}
        <div className="mt-4 grid gap-2">
          {tasks.map((t) => {
            const isDone = done.includes(t.id);
            return (
              <button key={t.id} type="button" aria-pressed={isDone}
                onClick={() => toggleTask(t.id)}
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-start font-display font-bold text-ink">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                  style={isDone
                    ? { background: "var(--good)", color: "#fff" }
                    : { background: "var(--surface-2)", color: "var(--dim)" }}>
                  <Check className="h-4 w-4" />
                </span>
                <span style={isDone ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>
                  {L(lang, t.ar, t.en)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <BigBtn onClick={wake}>
            <Volume2 className="h-5 w-5" />
            {speaker.speaking
              ? L(lang, "مدرسك بيكلمك…", "Your teacher is speaking…")
              : L(lang, "صحّيني بخطة النهاردة صوتًا", "Wake me with today's plan aloud")}
          </BigBtn>
        </div>
      </StationShell>

      <StationShell icon={<Speech className="h-5 w-5" />}
        title={L(lang, "متابعة مدرسك", "Your teacher's follow-up")}>
        <p className="mt-2 text-sm leading-relaxed text-dim">
          {L(lang, "اسأله أي حاجة واقفة معاك — هيجاوبك على قد مستواك ويسألك سؤال متابعة.",
            "Ask anything you are stuck on — he answers at your level and asks a follow-up.")}
        </p>
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)}
          aria-label={L(lang, "سؤالك لمدرسك", "Your question for your teacher")}
          placeholder={L(lang, "مثال: مش فاهم قانون أوم، اشرحهولي بمثال…", "e.g. I don't get Ohm's law, explain it with an example…")}
          className={`${inputCls} mt-3 min-h-24`} />
        <div className="mt-2.5">
          <BigBtn onClick={() => void ask()} disabled={busy || !question.trim()}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {L(lang, "اسأل مدرسك", "Ask your teacher")}
          </BigBtn>
        </div>
        {answer && (
          <div className={`${panelCls} pop-in`}>
            <AnswerText text={answer} />
            <button type="button" onClick={() => { mark("voice"); speaker.speak(answer, lang); }}
              className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-accentsoft px-3.5 font-display font-bold text-accent">
              <Volume2 className="h-4 w-4" /> {L(lang, "اسمع الإجابة", "Hear the answer")}
            </button>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٢) مدرسة افتراضية كاملة — The Complete Virtual School
// ============================================================
export function VirtualSchoolScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-virtualschool-v1");
  const speaker = useSpeaker();
  const grade = gradeOf(p);
  const subjects = (GRADE_SUBJECTS[grade] ?? ["math"]).slice(0, 6);
  const [checkedIn, setCheckedIn] = useState(() =>
    loadJson<string>("emtehanak-school-checkin-v1", "") === todayKey());
  const [bell, setBell] = useState(0);
  const [subject, setSubject] = useState(subjects[0] ?? "math");
  const [lesson, setLesson] = useState("");
  const [busy, setBusy] = useState(false);
  const ringBell = () => {
    mark("bell");
    setBell((b) => b + 1);
    try {
      const Ctx = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [0, 0.35, 0.7].forEach((t) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880; o.type = "sine";
        g.gain.setValueAtTime(0.18, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.32);
      });
    } catch { /* bell stays visual */ }
  };
  const checkIn = () => {
    setCheckedIn(true);
    saveJson("emtehanak-school-checkin-v1", todayKey());
    mark("assembly");
    speaker.speak(L(lang,
      "صباح الخير يا بطل. الطابور بدأ، واليوم الدراسي جاهز. أول حصة على الجدول هي أول مادة في يومك.",
      "Good morning, champion. Assembly has started and the school day is ready. Your first period is on the timetable."), lang);
  };
  const startLesson = async () => {
    if (busy) return;
    setBusy(true); setLesson("");
    try {
      const a = await askAI(p, L(lang,
        `أنت مدرس حصة مباشرة في مدرسة افتراضية. اشرح درسًا قصيرًا مهمًا من مادة ${subjectName(subject, "ar")} لصفي في ٣ أجزاء مرقمة، وبعد كل جزء سؤال سريع للفصل، واختم بملخص سطرين وواجب صغير.`,
        `You are a live-lesson teacher in a virtual school. Teach a short important ${subjectName(subject, "en")} lesson for my grade in 3 numbered parts, a quick class question after each part, ending with a two-line summary and small homework.`), subject);
      setLesson(a); mark("lesson");
    } catch {
      setLesson(L(lang, "الحصة اتقطعت — جرّب تاني.", "The lesson dropped — try again."));
    } finally { setBusy(false); }
  };
  const mates = lang === "ar"
    ? ["أحمد من القاهرة", "سارة من الجيزة", "يوسف من الإسكندرية", "مريم من المنصورة", "عمر من أسيوط", "نور من طنطا"]
    : ["Ahmed, Cairo", "Sara, Giza", "Youssef, Alexandria", "Mariam, Mansoura", "Omar, Assiut", "Nour, Tanta"];

  return (
    <Screen p={p} store={store} update={update} kind="virtualschool"
      icon={<School className="h-5 w-5" />}
      titleAr="مدرسة افتراضية كاملة" titleEn="The Complete Virtual School"
      introAr="طابور صباح وجرس وجدول حصص وفصول مباشرة مع زملاء افتراضيين من محافظات مصر — يوم دراسي كامل من موبايلك."
      introEn="Morning assembly, a bell, a timetable and live-style classes with virtual classmates from Egypt's governorates — a full school day from your phone."
      badgeAr="طالب المدرسة الافتراضية" badgeEn="Virtual School Student"
      challenges={[
        ["assembly", "احضر طابور الصباح", "Attend morning assembly"],
        ["bell", "رن جرس الحصة", "Ring the period bell"],
        ["lesson", "احضر حصة مباشرة كاملة", "Attend a full live-style lesson"],
        ["timetable", "شوف جدول حصص يومك", "View your day's timetable"],
      ]}
      quizAr="٨ أسئلة عن يومك في المدرسة الافتراضية — كل إجابة صح بنقطتين."
      quizEn="8 questions on your virtual school day — 2 points per correct answer."
      footAr="الزملاء هنا افتراضيون للتشجيع، والحصص شرح مباشر الأسلوب من المساعد الذكي من غير مفتاح."
      footEn="Classmates here are virtual encouragers; lessons are live-style teaching from the smart assistant, no key needed.">
      <StationShell icon={<GraduationCap className="h-5 w-5" />}
        title={L(lang, "طابور الصباح والحضور", "Morning assembly & attendance")}>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {mates.map((m) => (
            <span key={m} className="rounded-full bg-accentsoft px-3 py-1.5 text-xs font-bold text-accent">
              ● {m}
            </span>
          ))}
        </div>
        <p className="mt-2 text-sm text-dim" role="status">
          {checkedIn
            ? L(lang, "حضورك اتسجل النهاردة ✅ الطابور خلص، يلا على الحصص.", "Attendance recorded today ✅ Assembly done — off to class.")
            : L(lang, "زملاؤك الافتراضيون وصلوا الطابور — سجّل حضورك.", "Your virtual classmates are at assembly — check in.")}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <BigBtn onClick={checkIn} disabled={checkedIn}>
            <Check className="h-5 w-5" /> {L(lang, "حاضر في الطابور", "Present at assembly")}
          </BigBtn>
          <BigBtn tone="gold" onClick={ringBell}>
            <Bell className="h-5 w-5" />
            {L(lang, `رن الجرس${bell ? ` (${fmtNum(lang, bell)})` : ""}`, `Ring the bell${bell ? ` (${bell})` : ""}`)}
          </BigBtn>
        </div>
      </StationShell>

      <StationShell icon={<School className="h-5 w-5" />}
        title={L(lang, "جدول حصص النهاردة", "Today's timetable")}>
        <div className="mt-3 grid gap-2">
          {subjects.map((s, i) => (
            <button key={s} type="button" aria-pressed={subject === s}
              onClick={() => { setSubject(s); mark("timetable"); }}
              className="flex min-h-12 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-start font-display font-bold text-ink"
              style={subject === s
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--bg)" }}>
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-black text-accent">
                {L(lang, `الحصة ${fmtNum(lang, i + 1)}`, `Period ${i + 1}`)}
              </span>
              {subjectName(s, lang)}
              <span className="ms-auto text-xs text-dim">{fmtNum(lang, 8 + i)}:٠٠</span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <BigBtn onClick={() => void startLesson()} disabled={busy}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            {L(lang, `ادخل حصة ${subjectName(subject, "ar")} المباشرة`, `Enter the live ${subjectName(subject, "en")} lesson`)}
          </BigBtn>
        </div>
        {lesson && (
          <div className={`${panelCls} pop-in`}>
            <AnswerText text={lesson} />
            <button type="button" onClick={() => speaker.speak(lesson, lang)}
              className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-accentsoft px-3.5 font-display font-bold text-accent">
              <Volume2 className="h-4 w-4" /> {L(lang, "اسمع الحصة بصوت المدرس", "Hear the lesson aloud")}
            </button>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٣) امتحان بصوتك — The Voice Exam
// ============================================================
interface OralQ { qAr: string; qEn: string; keysAr: string[]; keysEn: string[]; modelAr: string; modelEn: string }
const ORAL_BANK: Record<string, OralQ[]> = {
  math: [
    { qAr: "اشرح بصوتك: إيه الفرق بين المحيط والمساحة؟", qEn: "Explain aloud: what is the difference between perimeter and area?", keysAr: ["محيط", "حول", "مساحة", "داخل", "مربع"], keysEn: ["perimeter", "around", "area", "inside", "square"], modelAr: "المحيط طول الحد حول الشكل، والمساحة مقدار السطح داخل الشكل وتقاس بوحدات مربعة.", modelEn: "Perimeter is the length around a shape; area is the surface inside it, measured in square units." },
    { qAr: "ليه بنحتاج الكسور في حياتنا؟ ادي مثالين.", qEn: "Why do we need fractions in life? Give two examples.", keysAr: ["نصف", "جزء", "بيتزا", "وقت", "فلوس", "قياس"], keysEn: ["half", "part", "pizza", "time", "money", "measure"], modelAr: "الكسور بتعبر عن أجزاء من كل: نصف ساعة، وربع كيلو، وتقسيم بيتزا أو فلوس بالتساوي.", modelEn: "Fractions express parts of a whole: half an hour, a quarter kilo, sharing pizza or money equally." },
    { qAr: "إزاي تحل معادلة فيها مجهول واحد؟", qEn: "How do you solve an equation with one unknown?", keysAr: ["عزل", "عكس", "طرفين", "قسمة", "طرح"], keysEn: ["isolate", "inverse", "both sides", "divide", "subtract"], modelAr: "بنعزل المجهول بعمليات عكسية على الطرفين لحد ما يبقى لوحده.", modelEn: "Isolate the unknown with inverse operations on both sides until it stands alone." },
    { qAr: "إيه العلاقة بين القطر ونصف القطر في الدائرة؟", qEn: "How are diameter and radius related in a circle?", keysAr: ["ضعف", "مركز", "نصف"], keysEn: ["twice", "centre", "half", "double"], modelAr: "القطر ضعف نصف القطر، ونصف القطر من المركز لأي نقطة على المحيط.", modelEn: "The diameter is twice the radius; the radius runs from centre to the circumference." },
  ],
  science: [
    { qAr: "اشرح دورة الماء في الطبيعة بصوتك.", qEn: "Explain the water cycle aloud.", keysAr: ["تبخر", "تكاثف", "مطر", "سحاب", "شمس"], keysEn: ["evaporat", "condens", "rain", "cloud", "sun"], modelAr: "الشمس تبخر الماء، يصعد ويتكاثف سحابًا، ثم يسقط مطرًا ويتجمع من جديد.", modelEn: "The sun evaporates water, it rises and condenses into clouds, falls as rain and collects again." },
    { qAr: "ليه النبات أخضر؟ وإيه البناء الضوئي؟", qEn: "Why are plants green? What is photosynthesis?", keysAr: ["كلوروفيل", "ضوء", "أكسجين", "غذاء", "ثاني أكسيد"], keysEn: ["chlorophyll", "light", "oxygen", "food", "carbon"], modelAr: "الكلوروفيل الأخضر يمتص ضوء الشمس ليصنع الغذاء من الماء وثاني أكسيد الكربون ويطلق الأكسجين.", modelEn: "Green chlorophyll absorbs sunlight to make food from water and carbon dioxide, releasing oxygen." },
    { qAr: "إيه الفرق بين الكتلة والوزن؟", qEn: "What is the difference between mass and weight?", keysAr: ["جاذبية", "كيلوجرام", "نيوتن", "ثابت"], keysEn: ["gravity", "kilogram", "newton", "constant"], modelAr: "الكتلة مقدار المادة بالكيلوجرام وثابتة، والوزن قوة الجاذبية بالنيوتن وبيتغير من مكان لمكان.", modelEn: "Mass is the amount of matter in kilograms and constant; weight is gravity's force in newtons and varies by place." },
    { qAr: "ليه بنشوف البرق قبل ما نسمع الرعد؟", qEn: "Why do we see lightning before hearing thunder?", keysAr: ["ضوء", "أسرع", "صوت", "سرعة"], keysEn: ["light", "faster", "sound", "speed"], modelAr: "لأن سرعة الضوء أكبر بكتير من سرعة الصوت، فيصل الضوء لعينك قبل الصوت لأذنك.", modelEn: "Light travels far faster than sound, so it reaches your eyes before thunder reaches your ears." },
  ],
  arabic: [
    { qAr: "اشرح الفرق بين الفاعل والمفعول به بمثال.", qEn: "Explain subject vs object in Arabic grammar with an example.", keysAr: ["فاعل", "فعل", "مرفوع", "منصوب", "مفعول"], keysEn: ["subject", "verb", "object", "nominative", "accusative"], modelAr: "الفاعل من قام بالفعل وهو مرفوع، والمفعول به من وقع عليه الفعل وهو منصوب: كتب الطالبُ الدرسَ.", modelEn: "The subject does the verb (nominative); the object receives it (accusative): the student wrote the lesson." },
    { qAr: "إيه علامات الاسم في اللغة العربية؟", qEn: "What are the signs of a noun in Arabic?", keysAr: ["ال", "تنوين", "جر", "نداء"], keysEn: ["al-", "tanwin", "genitive", "vocative"], modelAr: "يقبل ال والتنوين والجر والنداء، زي: الكتابُ، كتابٌ، في الكتابِ، يا طالبُ.", modelEn: "It accepts al-, tanwin, genitive and vocative: al-kitab, kitabun, fi al-kitabi, ya talib." },
    { qAr: "اشرح التشبيه وادي مثال من عندك.", qEn: "Explain simile and give your own example.", keysAr: ["مشبه", "أداة", "كاف", "مثل", "وجه الشبه"], keysEn: ["compared", "like", "as", "similarity"], modelAr: "التشبيه مقارنة بين شيئين بأداة: العلم كالنور يهدي صاحبه، وجه الشبه الهداية.", modelEn: "A simile compares two things with a tool word: knowledge is like light guiding its owner." },
    { qAr: "ليه بنكتب الهمزة على نبرة أحيانًا؟", qEn: "Why is hamza sometimes written on a nabra?", keysAr: ["كسرة", "أقوى", "حركة"], keysEn: ["kasra", "strongest", "vowel"], modelAr: "لأن الكسرة أقوى الحركات، فإذا كانت الهمزة مكسورة أو قبلها كسرة كُتبت على نبرة: سُئل، بِئر.", modelEn: "Kasra is the strongest vowel; a hamza with or after kasra sits on a nabra." },
  ],
  english: [
    { qAr: "اتكلم إنجليزي: عرّف بنفسك في ٣ جمل.", qEn: "Introduce yourself in 3 English sentences.", keysAr: ["my name", "i am", "i live", "school", "years"], keysEn: ["my name", "i am", "i live", "school", "years"], modelAr: "My name is… I am … years old. I live in Egypt and I go to school.", modelEn: "My name is… I am … years old. I live in Egypt and I go to school." },
    { qAr: "اشرح الفرق بين المضارع البسيط والمستمر بالإنجليزية.", qEn: "Explain present simple vs present continuous.", keysAr: ["every", "now", "ing", "habit", "always"], keysEn: ["every", "now", "ing", "habit", "always"], modelAr: "المضارع البسيط للعادات: I play every day، والمستمر للي بيحصل دلوقتي: I am playing now.", modelEn: "Present simple is for habits: I play every day. Continuous is for now: I am playing now." },
    { qAr: "قول ٥ كلمات إنجليزية عن المدرسة في جمل.", qEn: "Say 5 English school words in sentences.", keysAr: ["teacher", "book", "class", "student", "school", "pen", "desk"], keysEn: ["teacher", "book", "class", "student", "school", "pen", "desk"], modelAr: "The teacher is kind. My book is new. The class is big. I am a student. I love my school.", modelEn: "The teacher is kind. My book is new. The class is big. I am a student. I love my school." },
    { qAr: "إزاي تسأل عن الطريق بالإنجليزية؟", qEn: "How do you ask for directions in English?", keysAr: ["where", "excuse", "please", "how"], keysEn: ["where", "excuse", "please", "how"], modelAr: "Excuse me, where is the station, please? / How can I get to the museum?", modelEn: "Excuse me, where is the station, please? / How can I get to the museum?" },
  ],
  social: [
    { qAr: "ليه قامت الحضارة المصرية على ضفاف النيل؟", qEn: "Why did Egyptian civilisation rise on the Nile's banks?", keysAr: ["ماء", "زراعة", "طمي", "فيضان", "خصبة"], keysEn: ["water", "farming", "silt", "flood", "fertile"], modelAr: "لأن النيل وفر الماء والطمي الخصب للزراعة، فاستقر الإنسان وبنى القرى والمدن والحضارة.", modelEn: "The Nile gave water and fertile silt for farming, so people settled and built villages, cities and a civilisation." },
    { qAr: "إيه أهمية قناة السويس لمصر والعالم؟", qEn: "Why does the Suez Canal matter to Egypt and the world?", keysAr: ["تجارة", "سفن", "أوروبا", "آسيا", "دخل"], keysEn: ["trade", "ships", "europe", "asia", "income"], modelAr: "تربط البحرين الأحمر والمتوسط وتختصر طريق التجارة بين أوروبا وآسيا، وهي مصدر دخل قومي مهم.", modelEn: "It links the Red Sea and Mediterranean, shortening Europe–Asia trade, and is a key national income source." },
    { qAr: "اشرح الفرق بين الخريطة والكرة الأرضية.", qEn: "Explain map vs globe.", keysAr: ["مسطحة", "كروية", "تشويه", "تفاصيل"], keysEn: ["flat", "sphere", "distortion", "detail"], modelAr: "الكرة الأرضية نموذج كروي دقيق الشكل، والخريطة مسطحة سهلة الحمل والتفاصيل لكن فيها تشويه.", modelEn: "A globe is an accurate sphere; a map is flat, portable and detailed but distorted." },
    { qAr: "ليه مصر مهمة جغرافيًا؟", qEn: "Why is Egypt geographically important?", keysAr: ["قارتين", "بحرين", "قناة", "موقع"], keysEn: ["continents", "seas", "canal", "location"], modelAr: "تقع بين قارتين أفريقيا وآسيا وتطل على بحرين وفيها قناة السويس، فهي ملتقى طرق العالم.", modelEn: "It sits between Africa and Asia, on two seas, with the Suez Canal — a crossroads of the world." },
  ],
};
const ORAL_SUBJECTS = ["math", "science", "arabic", "english", "social"];

export function VoiceExamScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-voiceexam-v1");
  const speaker = useSpeaker();
  const [subject, setSubject] = useState("science");
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<{ pct: number; hit: string[] } | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const [discuss, setDiscuss] = useState("");
  const [busy, setBusy] = useState(false);
  const bank = ORAL_BANK[subject] ?? ORAL_BANK.science!;
  const q = bank[idx % bank.length]!;
  const mic = useMic(lang, (t) => setAnswer(t));
  const reset = (s: string) => {
    setSubject(s); setIdx(0); setAnswer(""); setVerdict(null); setScores([]); setDiscuss("");
  };
  const grade = () => {
    const keys = lang === "ar" ? q.keysAr : q.keysEn;
    const low = answer.toLowerCase();
    const hit = keys.filter((k) => low.includes(k.toLowerCase()));
    const pct = Math.min(100, Math.round((hit.length / Math.max(3, keys.length - 1)) * 100));
    setVerdict({ pct, hit });
    setScores((s) => [...s, pct]);
    mark("answered");
    if (pct >= 60) mark("good");
    speaker.speak(pct >= 60
      ? L(lang, "إجابة قوية، أحسنت. اسمع الإجابة النموذجية وقارن.", "Strong answer, well done. Hear the model answer and compare.")
      : L(lang, "قربت، بس ناقصك نقاط مهمة. اسمع الإجابة النموذجية.", "Close, but key points are missing. Hear the model answer."), lang);
  };
  const next = () => {
    setIdx((i) => i + 1); setAnswer(""); setVerdict(null); setDiscuss("");
    if (scores.length >= 3) mark("full-exam");
  };
  const askDiscuss = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const a = await askAI(p, L(lang,
        `ناقشني في إجابتي الشفهية. السؤال: ${q.qAr} إجابتي: ${answer}. الإجابة النموذجية: ${q.modelAr}. قولي إيه الصح وإيه الناقص واسألني سؤال متابعة واحد قصير.`,
        `Discuss my oral answer. Question: ${q.qEn} My answer: ${answer}. Model: ${q.modelEn}. Tell me what was right, what was missing, and ask one short follow-up.`), subject);
      setDiscuss(a); mark("discussed");
    } catch {
      setDiscuss(L(lang, "المناقشة اتقطعت — جرّب تاني.", "Discussion dropped — try again."));
    } finally { setBusy(false); }
  };
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  return (
    <Screen p={p} store={store} update={update} kind="voiceexam"
      icon={<Mic className="h-5 w-5" />}
      titleAr="امتحان بصوتك" titleEn="The Voice Exam"
      introAr="تجاوب شفهي بالمايك (أو كتابة لو المايك مش متاح)، والروبوت يصحح إجابتك على النقاط الأساسية ويناقشك فيها."
      introEn="Answer aloud with the mic (or type if no mic), and the robot grades your answer on the key points and discusses it with you."
      badgeAr="المتحدث الواثق" badgeEn="Confident Speaker"
      challenges={[
        ["answered", "جاوب سؤالًا شفهيًا واتصحح", "Answer an oral question and get graded"],
        ["good", "هات ٦٠٪ أو أكثر في إجابة", "Score 60% or more on an answer"],
        ["discussed", "ناقش إجابتك مع الروبوت", "Discuss your answer with the robot"],
        ["full-exam", "خلّص ٤ أسئلة شفهية", "Finish 4 oral questions"],
      ]}
      quizAr="٨ أسئلة عن الامتحان الشفهي ومواده — كل إجابة صح بنقطتين."
      quizEn="8 questions on the oral exam and its subjects — 2 points per correct answer."
      footAr="التصحيح الفوري على النقاط الأساسية، والمناقشة مع المساعد الذكي من غير مفتاح."
      footEn="Instant grading on key points; discussion with the smart assistant, no key needed.">
      <StationShell icon={<Mic className="h-5 w-5" />}
        title={L(lang, "قاعة الامتحان الشفهي", "The oral exam hall")}>
        <div className="mt-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "مادة الامتحان", "Exam subject")}
            value={subject} set={reset}
            options={ORAL_SUBJECTS.map((s) => ({
              id: s, ar: subjectName(s, "ar"), en: subjectName(s, "en"),
            }))} />
        </div>
        <p className="mt-4 font-display text-lg font-black leading-relaxed text-ink">
          {L(lang, q.qAr, q.qEn)}
        </p>
        <button type="button"
          onClick={() => speaker.speak(L(lang, q.qAr, q.qEn), lang)}
          className="mt-2 flex min-h-11 items-center gap-2 rounded-xl bg-accentsoft px-3.5 font-display font-bold text-accent">
          <Volume2 className="h-4 w-4" /> {L(lang, "اسمع السؤال", "Hear the question")}
        </button>
        <textarea value={answer} onChange={(e) => setAnswer(e.target.value)}
          aria-label={L(lang, "إجابتك الشفهية مكتوبة", "Your oral answer as text")}
          placeholder={L(lang, "اتكلم بالمايك أو اكتب إجابتك هنا…", "Speak with the mic or type your answer here…")}
          className={`${inputCls} mt-3 min-h-28`} />
        {mic.micErr && <p className="mt-2 text-sm font-bold text-dim" role="status">{mic.micErr}</p>}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <MicBtn lang={lang} listening={mic.listening} toggle={mic.toggle} />
          <BigBtn onClick={grade} disabled={!answer.trim() || verdict !== null}>
            <Check className="h-5 w-5" /> {L(lang, "صحّح إجابتي", "Grade my answer")}
          </BigBtn>
        </div>
        {verdict && (
          <div className={`${panelCls} pop-in`}>
            <Meter label={L(lang, "درجة إجابتك", "Your answer score")} pct={verdict.pct}
              color={verdict.pct >= 60 ? "var(--good)" : "var(--gold)"}
              right={`${fmtNum(lang, verdict.pct)}٪`} />
            <p className="mt-2 text-sm leading-relaxed text-dim">
              {L(lang, "النقاط اللي ذكرتها: ", "Points you mentioned: ")}
              {verdict.hit.length ? verdict.hit.join("، ") : L(lang, "ولا نقطة أساسية لسه", "none of the key points yet")}
            </p>
            <p className="mt-2 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
              <b>{L(lang, "الإجابة النموذجية: ", "Model answer: ")}</b>
              {L(lang, q.modelAr, q.modelEn)}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <BigBtn tone="plain" onClick={() => void askDiscuss()} disabled={busy}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Speech className="h-5 w-5" />}
                {L(lang, "ناقشني فيها", "Discuss it with me")}
              </BigBtn>
              <BigBtn onClick={next}>
                {L(lang, "السؤال اللي بعده", "Next question")}
              </BigBtn>
            </div>
            {discuss && <div className="mt-3"><AnswerText text={discuss} /></div>}
          </div>
        )}
        {avg !== null && (
          <p className="mt-3 text-sm font-bold text-dim" role="status">
            {L(lang,
              `متوسطك الشفهي لحد دلوقتي: ${fmtNum(lang, avg)}٪ في ${fmtNum(lang, scores.length)} سؤال.`,
              `Your oral average so far: ${avg}% over ${scores.length} questions.`)}
          </p>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٤) كتاب يتكلم — The Talking Book
// ============================================================
export function TalkingBookScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-talkingbook-v1");
  const speaker = useSpeaker();
  const [preview, setPreview] = useState("");
  const [explanation, setExplanation] = useState("");
  const [busy, setBusy] = useState(false);
  const [pageText, setPageText] = useState("");
  const [saved, setSaved] = useState<{ title: string; body: string }[]>(() =>
    loadJson("emtehanak-talkingbook-saved-v1", []));
  const explainPrompt = L(lang,
    "دي صفحة من كتابي المدرسي. اشرحها لي شرحًا تفاعليًا منظمًا: الفكرة الرئيسية، شرح مبسط بأمثلة، أهم ٣ نقاط للحفظ، ثم ٣ أسئلة اختبار قصيرة بإجاباتها في آخر الشرح تحت عنوان «اختبر نفسك».",
    "This is a page from my school book. Explain it interactively: the main idea, a simple explanation with examples, the 3 key points to memorise, then 3 short quiz questions with answers at the end under 'Test yourself'.");
  const onPhoto = async (file: File) => {
    if (busy) return;
    setBusy(true); setExplanation("");
    try {
      const url = URL.createObjectURL(file);
      setPreview(url);
      const encoded = await fileToBase64(file);
      const mime = encoded.mimeType === "image/png" ? "image/png" : "image/jpeg";
      const res = await askAssistantPhotoSmart({
        token: p.token ?? "", lang, subjectId: "", grade: gradeOf(p),
        note: explainPrompt, imageMime: mime, imageData: encoded.dataBase64, mode: "question",
      });
      setExplanation(res.answer); mark("photo");
    } catch {
      setExplanation(L(lang,
        "مقدرتش أقرأ الصفحة دي — جرّب صورة أوضح وإضاءة أحسن، أو الصق نص الصفحة تحت.",
        "I could not read this page — try a clearer, brighter photo, or paste the page text below."));
    } finally { setBusy(false); }
  };
  const explainText = async () => {
    if (!pageText.trim() || busy) return;
    setBusy(true); setExplanation("");
    try {
      const a = await askAI(p, `${explainPrompt}\n\n${L(lang, "نص الصفحة", "Page text")}:\n${pageText.slice(0, 3000)}`);
      setExplanation(a); mark("text");
    } catch {
      setExplanation(L(lang, "حصلت مشكلة — جرّب تاني.", "Something went wrong — try again."));
    } finally { setBusy(false); }
  };
  const save = () => {
    if (!explanation) return;
    const title = explanation.split("\n").find((l) => l.trim())?.slice(0, 60)
      ?? L(lang, "صفحة مشروحة", "Explained page");
    const next = [{ title, body: explanation }, ...saved].slice(0, 10);
    setSaved(next); saveJson("emtehanak-talkingbook-saved-v1", next);
    mark("saved");
  };

  return (
    <Screen p={p} store={store} update={update} kind="talkingbook"
      icon={<BookOpen className="h-5 w-5" />}
      titleAr="كتاب يتكلم" titleEn="The Talking Book"
      introAr="صوّر أي صفحة من كتابك فتتحول لشرح تفاعلي منظم وأسئلة اختبار — من غير أي مفتاح، وبصوت كمان لو حبيت."
      introEn="Photograph any page of your book and it becomes an organised interactive explanation with quiz questions — no key needed, and aloud if you like."
      badgeAr="قارئ الكتاب المتكلم" badgeEn="Talking Book Reader"
      challenges={[
        ["photo", "صوّر صفحة وخليها تتشرح", "Photograph a page and get it explained"],
        ["text", "اشرح صفحة من نصها المكتوب", "Explain a page from its pasted text"],
        ["heard", "اسمع شرح صفحة بصوت الكتاب", "Hear a page explained aloud"],
        ["saved", "احفظ شرحًا في مكتبتك", "Save an explanation to your library"],
      ]}
      quizAr="٨ أسئلة عن الكتاب المتكلم وطريقة المذاكرة منه — كل إجابة صح بنقطتين."
      quizEn="8 questions on the Talking Book and studying from it — 2 points per correct answer."
      footAr="الشرح من المساعد الذكي (خادم المنصة أو المحرك المجاني) — من غير أي مفتاح من الطالب."
      footEn="Explanations come from the smart assistant (platform server or free engine) — no student key.">
      <StationShell icon={<Camera className="h-5 w-5" />}
        title={L(lang, "صوّر صفحة كتابك", "Photograph your book page")}>
        {preview && (
          <img src={preview} alt={L(lang, "صفحة الكتاب المصورة", "Your photographed book page")}
            className="mt-3 max-h-72 w-full rounded-3xl border border-line object-contain" />
        )}
        <label className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
          {busy
            ? L(lang, "الكتاب بيقرأ صفحتك…", "The book is reading your page…")
            : L(lang, "صوّر أو ارفع صفحة", "Photograph or upload a page")}
          <input type="file" accept="image/*" capture="environment" className="hidden"
            aria-label={L(lang, "صورة صفحة الكتاب", "Book page photo")}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void onPhoto(f); }} />
        </label>
        <textarea value={pageText} onChange={(e) => setPageText(e.target.value)}
          aria-label={L(lang, "نص الصفحة مكتوبًا", "Page text")}
          placeholder={L(lang, "أو الصق نص الصفحة هنا لو الصورة مش متاحة…", "Or paste the page text here if no photo…")}
          className={`${inputCls} mt-3 min-h-24`} />
        <div className="mt-2.5">
          <BigBtn tone="plain" onClick={() => void explainText()} disabled={busy || !pageText.trim()}>
            <BookOpen className="h-5 w-5" /> {L(lang, "اشرح النص ده", "Explain this text")}
          </BigBtn>
        </div>
        {explanation && (
          <div className={`${panelCls} pop-in`}>
            <AnswerText text={explanation} />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <BigBtn tone="plain" onClick={() => { mark("heard"); speaker.speak(explanation, lang); }}>
                <Volume2 className="h-5 w-5" /> {L(lang, "اسمع الشرح", "Hear it")}
              </BigBtn>
              <BigBtn onClick={save}>
                <Check className="h-5 w-5" /> {L(lang, "احفظ في مكتبتي", "Save to my library")}
              </BigBtn>
            </div>
          </div>
        )}
      </StationShell>
      {saved.length > 0 && (
        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "مكتبة شروحاتي", "My explanation library")}>
          <div className="mt-3 grid gap-2">
            {saved.map((s, i) => (
              <button key={`${s.title}-${i}`} type="button"
                onClick={() => setExplanation(s.body)}
                className="min-h-12 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-start font-display font-bold text-ink">
                {s.title}
              </button>
            ))}
          </div>
        </StationShell>
      )}
    </Screen>
  );
}

// ============================================================
// ٥) سفر عبر الزمن التعليمي — Educational Time Travel
// ============================================================
interface EraStep {
  sceneAr: string; sceneEn: string;
  choices: { ar: string; en: string; good: boolean; outAr: string; outEn: string }[];
}
interface Era {
  id: string; ar: string; en: string; yearAr: string; yearEn: string;
  steps: EraStep[]; factAr: string; factEn: string;
}
const ERAS: Era[] = [
  { id: "pyramid", ar: "بناء الهرم الأكبر", en: "Building the Great Pyramid", yearAr: "حوالي ٢٥٦٠ ق.م", yearEn: "c. 2560 BC",
    factAr: "الهرم الأكبر ظل أطول بناء صنعه الإنسان لأكثر من ٣٨٠٠ سنة، وعدد أحجاره نحو ٢٫٣ مليون حجر.",
    factEn: "The Great Pyramid was the tallest human-made structure for over 3,800 years, built of about 2.3 million stones.",
    steps: [
      { sceneAr: "أنت مهندس الملك خوفو. الحجر الواحد وزنه أطنان، والنيل بعيد. تنقل الأحجار إزاي؟", sceneEn: "You are King Khufu's engineer. Each stone weighs tonnes and the Nile is far. How do you move them?",
        choices: [
          { ar: "قنوات مائية ومراكب وقت الفيضان", en: "Water channels and boats at flood time", good: true, outAr: "صح تاريخيًا! المصريون حفروا قنوات ومراسي قرب موقع الهرم ونقلوا الأحجار بالمراكب.", outEn: "Historically right! Egyptians dug channels and harbours near the site and shipped stones by boat." },
          { ar: "عجلات حربية تجر الأحجار", en: "War chariots dragging stones", good: false, outAr: "العجلة الحربية وصلت مصر بعد الهرم بقرون، مع الهكسوس.", outEn: "The war chariot reached Egypt centuries after the pyramid, with the Hyksos." },
          { ar: "عمال يشيلوها على ضهرهم", en: "Workers carrying them on their backs", good: false, outAr: "مستحيل عمليًا: أحجار بأطنان تحتاج زحافات ومنحدرات وتنظيم.", outEn: "Impossible in practice: tonne stones need sledges, ramps and organisation." },
        ] },
      { sceneAr: "العمال آلاف، ومحتاجين أكل وتنظيم. تعمل إيه؟", sceneEn: "Thousands of workers need food and organisation. What do you do?",
        choices: [
          { ar: "مدينة عمال بمخابز ومخازن وفرق متناوبة", en: "A workers' city with bakeries, stores and rotating teams", good: true, outAr: "ده اللي حصل فعلًا: آثار مدينة العمال ومخابزها موجودة لحد النهاردة.", outEn: "That is what happened: the workers' city and its bakeries still survive." },
          { ar: "كل عامل يجيب أكله من بيته", en: "Each worker brings food from home", good: false, outAr: "مشروع بالحجم ده محتاج إمداد مركزي منظم من الدولة.", outEn: "A project this size needs organised central state supply." },
          { ar: "نشتغل من غير أكل لحد ما نخلص", en: "Work without food until done", good: false, outAr: "العمال كانوا مصريين أحرارًا بيشتغلوا موسميًا وقت الفيضان وبيتغذوا كويس.", outEn: "Workers were free Egyptians working seasonally at flood time, well fed." },
        ] },
      { sceneAr: "إزاي ترفع الأحجار لارتفاع ١٤٦ مترًا؟", sceneEn: "How do you lift stones to 146 metres?",
        choices: [
          { ar: "منحدرات ترابية وزحافات وحبال", en: "Earthen ramps, sledges and ropes", good: true, outAr: "المنحدرات والزحافات هي التفسير الأقوى عند علماء الآثار لحد النهاردة.", outEn: "Ramps and sledges remain archaeologists' strongest explanation." },
          { ar: "رافعات حديدية بالبخار", en: "Steam iron cranes", good: false, outAr: "البخار والحديد الصناعي بعد الهرم بآلاف السنين.", outEn: "Steam and industrial iron came millennia later." },
          { ar: "نرمي الأحجار من فوق", en: "Throw stones from above", good: false, outAr: "الدقة المذهلة في البناء مستحيلة بالرمي العشوائي.", outEn: "The astonishing precision is impossible by throwing." },
        ] },
    ] },
  { id: "ainjalut", ar: "معركة عين جالوت", en: "Battle of Ain Jalut", yearAr: "١٢٦٠م", yearEn: "1260 AD",
    factAr: "انتصار المماليك بقيادة قطز والظاهر بيبرس في عين جالوت أوقف زحف المغول وحمى مصر والشام.",
    factEn: "The Mamluk victory under Qutuz and Baybars at Ain Jalut halted the Mongol advance and saved Egypt and the Levant.",
    steps: [
      { sceneAr: "المغول دمروا بغداد وزاحفين على مصر. أنت السلطان قطز، قرارك؟", sceneEn: "The Mongols destroyed Baghdad and march on Egypt. You are Sultan Qutuz; your decision?",
        choices: [
          { ar: "نواجههم في الشام قبل ما يوصلوا مصر", en: "Meet them in the Levant before Egypt", good: true, outAr: "ده اللي عمله قطز فعلًا: خرج بجيشه لعين جالوت في فلسطين.", outEn: "That is what Qutuz did: he marched to Ain Jalut in Palestine." },
          { ar: "نستنى ورا أسوار القاهرة", en: "Wait behind Cairo's walls", good: false, outAr: "الانتظار كان هيدي المغول وقتًا وموارد الشام كلها.", outEn: "Waiting would give the Mongols time and all the Levant's resources." },
          { ar: "نبعت هدايا ونستسلم", en: "Send gifts and surrender", good: false, outAr: "قطز قتل رسل المغول وعلّق رؤوسهم على باب زويلة إعلانًا للحرب.", outEn: "Qutuz executed the Mongol envoys, declaring war." },
        ] },
      { sceneAr: "بيبرس يقترح كمينًا: يتظاهر بالانسحاب ويجر المغول لوادي. توافق؟", sceneEn: "Baybars proposes an ambush: feign retreat to draw the Mongols into a valley. Agree?",
        choices: [
          { ar: "أوافق: كمين في التلال حوالين الوادي", en: "Agree: ambush in the hills around the valley", good: true, outAr: "الخطة نجحت: المغول اندفعوا ورا بيبرس فوقعوا في الكمين.", outEn: "It worked: the Mongols chased Baybars into the ambush." },
          { ar: "هجوم مباشر بكل الجيش", en: "Direct attack with the whole army", good: false, outAr: "المغول كانوا متفوقين في القتال المفتوح؛ الكمين قلب الموازين.", outEn: "Mongols excelled in open battle; the ambush turned the tables." },
          { ar: "ننسحب لمصر ونعيد التنظيم", en: "Retreat to Egypt and regroup", good: false, outAr: "الانسحاب كان هيفتح الطريق لمصر بلا مقاومة.", outEn: "Retreat would open the road to Egypt unopposed." },
        ] },
      { sceneAr: "المعركة اشتدت وجناحك الأيسر بيتراجع. تعمل إيه؟", sceneEn: "The battle rages and your left wing falls back. What do you do?",
        choices: [
          { ar: "أنزع خوذتي وأصرخ: وا إسلاماه وأهجم بنفسي", en: "Throw off my helmet, cry out and charge myself", good: true, outAr: "قطز عمل كده فعلًا، فاشتعل حماس الجيش وانقلبت المعركة.", outEn: "Qutuz did exactly that; the army rallied and the battle turned." },
          { ar: "أهرب من الميدان", en: "Flee the field", good: false, outAr: "هروب القائد كان هيحسمها للمغول في دقائق.", outEn: "The leader fleeing would hand it to the Mongols in minutes." },
          { ar: "أطلب هدنة فورية", en: "Ask for an immediate truce", good: false, outAr: "المغول ما كانوش بيقبلوا هدنة وهم منتصرين.", outEn: "The Mongols granted no truce while winning." },
        ] },
    ] },
  { id: "suez", ar: "حفر قناة السويس", en: "Digging the Suez Canal", yearAr: "١٨٥٩–١٨٦٩م", yearEn: "1859–1869 AD",
    factAr: "افتُتحت قناة السويس سنة ١٨٦٩ فاختصرت طريق التجارة بين أوروبا وآسيا، وشارك في حفرها مئات آلاف المصريين.",
    factEn: "Opened in 1869, the Suez Canal shortened Europe–Asia trade; hundreds of thousands of Egyptians dug it.",
    steps: [
      { sceneAr: "أنت مهندس المشروع. البحرين الأحمر والمتوسط بينهم صحراء. تبدأ منين؟", sceneEn: "You engineer the project. Desert lies between the Red Sea and Mediterranean. Where do you start?",
        choices: [
          { ar: "مسح دقيق لمستوى البحرين ومسار الحفر", en: "Precise survey of sea levels and the route", good: true, outAr: "المسح أثبت أن مستوى البحرين متقارب، فالقناة ممكنة من غير أهوسة.", outEn: "Surveys showed the seas' levels are close, so no locks were needed." },
          { ar: "نحفر فورًا من غير مسح", en: "Dig at once with no survey", good: false, outAr: "من غير مسح ممكن الحفر يروح لطريق غلط أو مستوى غلط.", outEn: "Without surveying, the dig could take a wrong route or level." },
          { ar: "نبني جسر بدل القناة", en: "Build a bridge instead", good: false, outAr: "الجسر لا يختصر طريق السفن؛ القناة هي الحل.", outEn: "A bridge does not shorten shipping; a canal does." },
        ] },
      { sceneAr: "الحفر بالفأس والسلال بطيء ومؤلم للعمال. الحل؟", sceneEn: "Digging with picks and baskets is slow and painful. The solution?",
        choices: [
          { ar: "كراكات بخارية ضخمة للحفر تحت الماء", en: "Huge steam dredgers for underwater digging", good: true, outAr: "الكراكات البخارية أنجزت الجزء الأكبر وخففت العبء عن العمال.", outEn: "Steam dredgers did most of the work and eased the workers' burden." },
          { ar: "نزود ساعات العمل بس", en: "Just add more work hours", good: false, outAr: "الإجهاد قتل آلاف العمال؛ الميكنة كانت الحل الإنساني والعملي.", outEn: "Exhaustion killed thousands; mechanisation was the humane, practical answer." },
          { ar: "نوقف المشروع", en: "Stop the project", good: false, outAr: "المشروع اكتمل وغيّر خريطة التجارة العالمية.", outEn: "The project finished and redrew world trade." },
        ] },
      { sceneAr: "سنة ١٨٦٩ والقناة جاهزة. الافتتاح يكون إزاي؟", sceneEn: "It is 1869 and the canal is ready. How do you open it?",
        choices: [
          { ar: "احتفال عالمي وسفن تعبر بين البحرين", en: "A world celebration with ships crossing between the seas", good: true, outAr: "افتتاح أسطوري حضره ملوك أوروبا، وبدأت السفن تعبر فعلًا.", outEn: "A legendary opening attended by Europe's royalty; ships began crossing." },
          { ar: "نقفلها ونخبيها", en: "Close and hide it", good: false, outAr: "القناة اتعملت عشان العالم يستخدمها وتدر دخلًا لمصر.", outEn: "The canal was built for the world to use and to earn Egypt income." },
          { ar: "نردمها ونزرع مكانها", en: "Fill it in and farm over it", good: false, outAr: "ردمها كان هيضيع أعظم مشروع هندسي في عصرها.", outEn: "Filling it would waste the era's greatest engineering project." },
        ] },
      ] },
  { id: "revolution1919", ar: "ثورة ١٩١٩", en: "The 1919 Revolution", yearAr: "١٩١٩م", yearEn: "1919 AD",
    factAr: "ثورة ١٩١٩ قادها سعد زغلول والوفد، وشارك فيها المصريون مسلمين ومسيحيين، وانتهت بتصريح ٢٨ فبراير ١٩٢٢ واستقلال مصر الاسمي.",
    factEn: "Led by Saad Zaghloul and the Wafd, with Muslims and Christians together, the 1919 revolution ended with the 28 February 1922 declaration of Egypt's nominal independence.",
    steps: [
      { sceneAr: "الحرب العالمية خلصت، وسعد زغلول طلب السفر لعرض قضية مصر. الإنجليز رفضوا ونفوه. رد الشعب؟", sceneEn: "WWI ended; Saad Zaghloul asked to present Egypt's case. The British refused and exiled him. The people's response?",
        choices: [
          { ar: "مظاهرات وإضرابات في كل مصر", en: "Demonstrations and strikes across Egypt", good: true, outAr: "ده اللي حصل: ثورة شعبية شاملة من القاهرة للقرى.", outEn: "That happened: a nationwide popular revolution, city to village." },
          { ar: "السكوت والقبول", en: "Silence and acceptance", good: false, outAr: "السكوت كان هيخلي الاحتلال يستمر بلا ضغط.", outEn: "Silence would let occupation continue unpressured." },
          { ar: "كل محافظة لوحدها", en: "Each governorate alone", good: false, outAr: "قوة الثورة كانت في وحدة المصريين كلهم.", outEn: "The revolution's strength was Egyptians' unity." },
        ] },
      { sceneAr: "إزاي تخلي الثورة موحدة وقوية؟", sceneEn: "How do you keep the revolution united and strong?",
        choices: [
          { ar: "مسلمين ومسيحيين إيد واحدة: الدين لله والوطن للجميع", en: "Muslims and Christians together: religion for God, homeland for all", good: true, outAr: "شعار الثورة الخالد، وعلمها حمل الهلال والصليب معًا.", outEn: "The revolution's immortal slogan; its flag carried crescent and cross together." },
          { ar: "كل طائفة بمطالبها لوحدها", en: "Each group with separate demands", good: false, outAr: "التفرقة كانت هتضعف القضية قدام الاحتلال.", outEn: "Division would weaken the cause before the occupation." },
          { ar: "نستنى مساعدة أجنبية", en: "Wait for foreign help", good: false, outAr: "الثورة اعتمدت على الشعب المصري نفسه.", outEn: "The revolution relied on the Egyptian people themselves." },
        ] },
      { sceneAr: "الضغط الشعبي أجبر الإنجليز على التفاوض. النتيجة التاريخية؟", sceneEn: "Popular pressure forced Britain to negotiate. The historic result?",
        choices: [
          { ar: "تصريح ٢٨ فبراير ١٩٢٢ واستقلال مصر ودستور ١٩٢٣", en: "28 Feb 1922 declaration, independence and the 1923 constitution", good: true, outAr: "بالضبط: استقلال اسمي ثم دستور وبرلمان وحكومة وفدية.", outEn: "Exactly: nominal independence, then a constitution, parliament and Wafd government." },
          { ar: "لا شيء تغير أبدًا", en: "Nothing ever changed", good: false, outAr: "الثورة غيرت مصر سياسيًا لعقود.", outEn: "The revolution changed Egypt politically for decades." },
          { ar: "مصر بقت محافظة بريطانية", en: "Egypt became a British county", good: false, outAr: "العكس: مصر أخدت خطوة كبيرة نحو الاستقلال الكامل.", outEn: "The opposite: Egypt took a big step toward full independence." },
        ] },
      ] },
];

export function TimeTravelScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-timetravel-v1");
  const [eraId, setEraId] = useState("pyramid");
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [doneEras, setDoneEras] = useState<string[]>(() => loadJson("emtehanak-time-eras-v1", []));
  const era = ERAS.find((e) => e.id === eraId) ?? ERAS[0]!;
  const finished = step >= era.steps.length;
  const reset = (id: string) => { setEraId(id); setStep(0); setPicked(null); setScore(0); };
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    mark("decision");
    if (era.steps[step]?.choices[i]?.good) { setScore((s) => s + 1); mark("right-call"); }
  };
  const nextStep = () => {
    const ns = step + 1;
    setStep(ns); setPicked(null);
    if (ns >= era.steps.length) {
      mark("era-done");
      if (!doneEras.includes(era.id)) {
        const next = [...doneEras, era.id];
        setDoneEras(next); saveJson("emtehanak-time-eras-v1", next);
        if (next.length >= ERAS.length) mark("all-eras");
      }
    }
  };

  return (
    <Screen p={p} store={store} update={update} kind="timetravel"
      icon={<History className="h-5 w-5" />}
      titleAr="سفر عبر الزمن التعليمي" titleEn="Educational Time Travel"
      introAr="عيش أحداث التاريخ من جوه: أنت صاحب القرار في بناء الهرم وعين جالوت وحفر القناة وثورة ١٩١٩ — وقارن قراراتك بما حدث فعلًا."
      introEn="Live history from inside: you decide at the Pyramid, Ain Jalut, the Suez digging and the 1919 revolution — then compare with what really happened."
      badgeAr="مسافر الزمن" badgeEn="Time Traveller"
      challenges={[
        ["decision", "خد قرارًا تاريخيًا", "Make a historic decision"],
        ["right-call", "خد القرار اللي حصل فعلًا في التاريخ", "Make the call history actually made"],
        ["era-done", "خلّص عصرًا كاملًا", "Finish a whole era"],
        ["all-eras", "سافر في العصور الأربعة كلها", "Travel through all four eras"],
      ]}
      quizAr="٨ أسئلة تاريخية من رحلاتك عبر الزمن — كل إجابة صح بنقطتين."
      quizEn="8 history questions from your time travels — 2 points per correct answer."
      footAr="الأحداث والقرارات الحقيقية من تاريخ مصر المقرر — والبدائل الخاطئة للتعلم بالمقارنة."
      footEn="Real events and decisions from Egypt's curriculum history — wrong options teach by contrast.">
      <StationShell icon={<History className="h-5 w-5" />}
        title={L(lang, "اختر عصر رحلتك", "Choose your era")}>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {ERAS.map((e) => (
            <button key={e.id} type="button" aria-pressed={eraId === e.id}
              onClick={() => reset(e.id)}
              className="min-h-14 rounded-2xl border px-3 py-2.5 text-start font-display font-bold text-ink"
              style={eraId === e.id
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--bg)" }}>
              {L(lang, e.ar, e.en)}
              <span className="block text-xs font-bold text-dim">
                {L(lang, e.yearAr, e.yearEn)}{doneEras.includes(e.id) ? " ✅" : ""}
              </span>
            </button>
          ))}
        </div>
        {!finished ? (
          <div className="pop-in mt-4" key={`${era.id}-${step}`}>
            <p className="text-sm font-bold text-dim">
              {L(lang, `المشهد ${fmtNum(lang, step + 1)} من ${fmtNum(lang, era.steps.length)}`,
                `Scene ${step + 1} of ${era.steps.length}`)}
            </p>
            <p className="mt-1.5 font-display text-lg font-black leading-relaxed text-ink">
              {L(lang, era.steps[step]!.sceneAr, era.steps[step]!.sceneEn)}
            </p>
            <div className="mt-3 grid gap-2">
              {era.steps[step]!.choices.map((c, i) => {
                const isP = picked === i;
                return (
                  <button key={c.ar} type="button" disabled={picked !== null}
                    onClick={() => pick(i)}
                    className="min-h-12 rounded-2xl border-2 px-4 py-2.5 text-start font-display font-bold text-ink"
                    style={{
                      borderColor: picked !== null && c.good ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                      background: picked !== null && c.good ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
                    }}>
                    {L(lang, c.ar, c.en)}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="pop-in mt-3">
                <p className="rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-accent">
                  {L(lang, era.steps[step]!.choices[picked]!.outAr, era.steps[step]!.choices[picked]!.outEn)}
                </p>
                <div className="mt-2.5">
                  <BigBtn onClick={nextStep}>{L(lang, "المشهد اللي بعده", "Next scene")}</BigBtn>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="pop-in mt-4 text-center">
            <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
            <p className="mt-2 font-display text-lg font-black text-ink">
              {L(lang,
                `قراراتك الصح تاريخيًا: ${fmtNum(lang, score)} من ${fmtNum(lang, era.steps.length)}`,
                `Historically right calls: ${score} of ${era.steps.length}`)}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-accent">
              {L(lang, era.factAr, era.factEn)}
            </p>
            <div className="mx-auto mt-3 max-w-xs">
              <BigBtn tone="plain" onClick={() => reset(era.id)}>
                <RotateCcw className="h-5 w-5" /> {L(lang, "عيش العصر من جديد", "Relive this era")}
              </BigBtn>
            </div>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٦) معمل بلا حدود — The Limitless Lab
// ============================================================
interface Experiment {
  id: string; subjectAr: string; subjectEn: string; ar: string; en: string;
  dangerAr: string; dangerEn: string;
  paramAr: string; paramEn: string; min: number; max: number; unitAr: string; unitEn: string;
  outcome: (v: number) => { pct: number; ar: string; en: string };
  scienceAr: string; scienceEn: string;
}
const EXPERIMENTS: Experiment[] = [
  { id: "volcano", subjectAr: "علوم الأرض", subjectEn: "Earth science",
    ar: "بركان ينفجر", en: "Erupting volcano",
    dangerAr: "في الحقيقة: حمم فوق ١٠٠٠° — هنا آمن ١٠٠٪", dangerEn: "In reality: lava over 1000°C — here 100% safe",
    paramAr: "ضغط الصهارة تحت الأرض", paramEn: "Magma pressure underground",
    min: 1, max: 10, unitAr: "درجة ضغط", unitEn: "pressure level",
    outcome: (v) => ({
      pct: v * 10,
      ar: v < 4 ? "فقاعات وغازات بس — البركان بيتنفس بهدوء." : v < 8 ? "انفجار متوسط: رماد وحمم تسيل على الجوانب." : "انفجار عنيف! عمود رماد كيلومترات وحمم في كل اتجاه.",
      en: v < 4 ? "Bubbles and gas only — the volcano breathes quietly." : v < 8 ? "Medium eruption: ash and lava flowing down the sides." : "Violent eruption! An ash column kilometres high, lava everywhere.",
    }),
    scienceAr: "الصهارة تحت الأرض مليانة غازات مذابة؛ لما الضغط يزيد عن قوة الصخور تنفجر وتخرج حممًا ورمادًا.",
    scienceEn: "Underground magma holds dissolved gases; when pressure beats the rock's strength it erupts as lava and ash." },
  { id: "sodium", subjectAr: "كيمياء", subjectEn: "Chemistry",
    ar: "صوديوم في الماء", en: "Sodium in water",
    dangerAr: "في الحقيقة: انفجار ولهب — ممنوع تجربته في البيت", dangerEn: "In reality: explosion and flame — never try at home",
    paramAr: "حجم قطعة الصوديوم", paramEn: "Sodium piece size",
    min: 1, max: 10, unitAr: "جرام", unitEn: "grams",
    outcome: (v) => ({
      pct: Math.min(100, v * 12),
      ar: v < 3 ? "القطعة بتجري على الماء وتصفّر وتطلع غاز هيدروجين." : v < 7 ? "لهب برتقالي وانفجارات صغيرة متتالية!" : "انفجار كبير يكسر الوعاء — عشان كده المعمل الحقيقي بيستخدم قطعًا صغيرة جدًا.",
      en: v < 3 ? "The piece skates on water, fizzing hydrogen gas." : v < 7 ? "Orange flame and repeated small explosions!" : "A big explosion shatters the vessel — real labs use tiny pieces only.",
    }),
    scienceAr: "الصوديوم معدن نشط جدًا: يتفاعل مع الماء فينتج هيدروكسيد الصوديوم وغاز الهيدروجين وحرارة تشعل الغاز.",
    scienceEn: "Sodium is a very reactive metal: with water it makes sodium hydroxide, hydrogen gas and heat that ignites the gas." },
  { id: "toothpaste", subjectAr: "كيمياء", subjectEn: "Chemistry",
    ar: "معجون أسنان الفيل", en: "Elephant toothpaste",
    dangerAr: "في الحقيقة: رغوة ساخنة كاوية — هنا آمن", dangerEn: "In reality: hot caustic foam — safe here",
    paramAr: "تركيز فوق أكسيد الهيدروجين", paramEn: "Hydrogen peroxide concentration",
    min: 3, max: 30, unitAr: "٪", unitEn: "%",
    outcome: (v) => ({
      pct: Math.min(100, v * 3.4),
      ar: v < 10 ? "رغوة هادية بتطلع ببطء من الزجاجة." : v < 20 ? "نافورة رغوة ملونة بارتفاع متر!" : "انفجار رغوي عملاق يغطي الطاولة كلها في ثوانٍ!",
      en: v < 10 ? "Calm foam rising slowly from the bottle." : v < 20 ? "A coloured foam fountain a metre high!" : "A giant foam explosion covering the whole table in seconds!",
    }),
    scienceAr: "الخميرة (عامل حفاز) تفكك فوق أكسيد الهيدروجين لماء وأكسجين بسرعة، والصابون يحبس الأكسجين رغوة عملاقة.",
    scienceEn: "Yeast (a catalyst) breaks hydrogen peroxide into water and oxygen fast; soap traps the oxygen as giant foam." },
  { id: "rocket", subjectAr: "فيزياء", subjectEn: "Physics",
    ar: "صاروخ وقود حقيقي", en: "Real-fuel rocket",
    dangerAr: "في الحقيقة: وقود قابل للانفجار — هنا محاكاة", dangerEn: "In reality: explosive fuel — a simulation here",
    paramAr: "كمية الوقود", paramEn: "Fuel amount",
    min: 10, max: 100, unitAr: "٪ من الخزان", unitEn: "% of tank",
    outcome: (v) => ({
      pct: v,
      ar: v < 35 ? "الصاروخ طلع شوية ووقع — الوقود ما كفاش ضد الجاذبية." : v < 75 ? "إطلاق ناجح! الصاروخ اخترق السحاب." : "إطلاق أسطوري: سرعة هروب ومدار حول الأرض!",
      en: v < 35 ? "It rose a little and fell — not enough fuel against gravity." : v < 75 ? "Successful launch! Through the clouds." : "Legendary launch: escape velocity and Earth orbit!",
    }),
    scienceAr: "قانون نيوتن الثالث: الغازات تندفع لتحت بقوة، فالصاروخ يندفع لفوق بقوة مساوية ومعاكسة.",
    scienceEn: "Newton's third law: gases rush down with force, so the rocket is pushed up with an equal opposite force." },
  { id: "dryice", subjectAr: "فيزياء وكيمياء", subjectEn: "Physics & chemistry",
    ar: "ثلج جاف وضباب", en: "Dry ice fog",
    dangerAr: "في الحقيقة: برودة ‎-٧٨° تحرق الجلد — هنا آمن", dangerEn: "In reality: −78°C burns skin — safe here",
    paramAr: "حرارة الماء", paramEn: "Water temperature",
    min: 10, max: 90, unitAr: "درجة مئوية", unitEn: "°C",
    outcome: (v) => ({
      pct: Math.min(100, v * 1.15),
      ar: v < 30 ? "ضباب خفيف يزحف على الأرض بهدوء." : v < 65 ? "سحابة ضباب كثيفة تملأ المكان زي أفلام الرعب!" : "انفجار ضبابي فوري يغمر كل شيء في ثوانٍ!",
      en: v < 30 ? "Light fog creeping calmly along the floor." : v < 65 ? "A dense fog cloud filling the room like a horror film!" : "An instant fog explosion flooding everything in seconds!",
    }),
    scienceAr: "الثلج الجاف ثاني أكسيد كربون متجمد يتصعّد (من صلب لغاز مباشرة) فيبرد بخار الماء لضباب كثيف.",
    scienceEn: "Dry ice is frozen carbon dioxide that sublimates (solid straight to gas), chilling water vapour into dense fog." },
  { id: "lightning", subjectAr: "كهرباء", subjectEn: "Electricity",
    ar: "برق في المعمل", en: "Lightning in the lab",
    dangerAr: "في الحقيقة: ملايين الفولت قاتلة — هنا محاكاة", dangerEn: "In reality: millions of volts, lethal — simulated here",
    paramAr: "جهد مولد فان دي جراف", paramEn: "Van de Graaff voltage",
    min: 50, max: 500, unitAr: "ألف فولت", unitEn: "kV",
    outcome: (v) => ({
      pct: Math.min(100, v / 5),
      ar: v < 150 ? "شرارات صغيرة تقفز بين الكرتين المعدنيتين." : v < 350 ? "قوس كهربي أزرق يزأر ويشعل ورقة قريبة!" : "برق مصغر كامل: صوت فرقعة وريحة أوزون في الهواء!",
      en: v < 150 ? "Small sparks jumping between the metal spheres." : v < 350 ? "A roaring blue arc that ignites nearby paper!" : "Full miniature lightning: a crack and the smell of ozone!",
    }),
    scienceAr: "لما الجهد يعلى كفاية، الهواء نفسه يتحول لموصل فتقفز الشحنة شرارة — ده البرق المصغر.",
    scienceEn: "When voltage is high enough, air itself becomes a conductor and charge leaps as a spark — miniature lightning." },
];

export function LimitlessLabScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-limitlesslab-v1");
  const [expId, setExpId] = useState("volcano");
  const [value, setValue] = useState(5);
  const [ran, setRan] = useState(false);
  const [tried, setTried] = useState<string[]>(() => loadJson("emtehanak-lab-tried-v1", []));
  const exp = EXPERIMENTS.find((e) => e.id === expId) ?? EXPERIMENTS[0]!;
  const out = exp.outcome(value);
  const choose = (id: string) => {
    const e = EXPERIMENTS.find((x) => x.id === id) ?? EXPERIMENTS[0]!;
    setExpId(id); setValue(Math.round((e.min + e.max) / 2)); setRan(false);
  };
  const run = () => {
    setRan(true); mark("ran");
    if (out.pct >= 85) mark("extreme");
    if (!tried.includes(exp.id)) {
      const next = [...tried, exp.id];
      setTried(next); saveJson("emtehanak-lab-tried-v1", next);
      if (next.length >= 3) mark("three-exp");
      if (next.length >= EXPERIMENTS.length) mark("all-exp");
    }
  };

  return (
    <Screen p={p} store={store} update={update} kind="limitlesslab"
      icon={<FlaskConical className="h-5 w-5" />}
      titleAr="معمل بلا حدود" titleEn="The Limitless Lab"
      introAr="التجارب الخطيرة اللي ممنوعة في أي معمل مدرسي — بركان وصوديوم وبرق وصاروخ — هنا بأمان كامل وبقوانين علمية حقيقية."
      introEn="The dangerous experiments banned in every school lab — volcano, sodium, lightning, rocket — here in complete safety with real science."
      badgeAr="عالم المعمل اللامحدود" badgeEn="Limitless Lab Scientist"
      challenges={[
        ["ran", "شغّل تجربة خطيرة بأمان", "Run a dangerous experiment safely"],
        ["extreme", "وصّل تجربة لقوتها القصوى تقريبًا", "Push an experiment near maximum power"],
        ["three-exp", "جرّب ٣ تجارب مختلفة", "Try 3 different experiments"],
        ["all-exp", "جرّب التجارب الست كلها", "Try all six experiments"],
      ]}
      quizAr="٨ أسئلة علمية من تجارب المعمل اللامحدود — كل إجابة صح بنقطتين."
      quizEn="8 science questions from the limitless lab — 2 points per correct answer."
      footAr="تحذير حقيقي: لا تجرب الصوديوم ولا البرق ولا الوقود في البيت أبدًا — المحاكاة هنا تكفي وتعلّم."
      footEn="Real warning: never try sodium, lightning or fuel at home — this simulation teaches enough.">
      <StationShell icon={<FlaskConical className="h-5 w-5" />}
        title={L(lang, "اختر تجربتك الخطيرة", "Choose your dangerous experiment")}>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {EXPERIMENTS.map((e) => (
            <button key={e.id} type="button" aria-pressed={expId === e.id}
              onClick={() => choose(e.id)}
              className="min-h-14 rounded-2xl border px-3 py-2.5 text-start font-display font-bold text-ink"
              style={expId === e.id
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--bg)" }}>
              {L(lang, e.ar, e.en)}{tried.includes(e.id) ? " ✅" : ""}
              <span className="block text-xs font-bold text-dim">{L(lang, e.subjectAr, e.subjectEn)}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold"
          style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          ⚠️ {L(lang, exp.dangerAr, exp.dangerEn)}
        </p>
        <div className="mt-4">
          <SliderRow label={L(lang, exp.paramAr, exp.paramEn)}
            value={`${fmtNum(lang, value)} ${L(lang, exp.unitAr, exp.unitEn)}`}
            min={exp.min} max={exp.max} step={1} val={value}
            set={(v) => { setValue(v); setRan(false); }}
            ariaLabel={L(lang, exp.paramAr, exp.paramEn)} />
        </div>
        <div className="mt-3">
          <BigBtn tone="gold" onClick={run}>
            <FlaskConical className="h-5 w-5" /> {L(lang, "شغّل التجربة", "Run the experiment")}
          </BigBtn>
        </div>
        {ran && (
          <div className="pop-in mt-4">
            <Meter label={L(lang, "قوة التجربة", "Experiment power")} pct={out.pct}
              color={out.pct >= 85 ? "var(--bad)" : "var(--gold)"}
              right={`${fmtNum(lang, Math.round(out.pct))}٪`} />
            <p className="mt-2.5 font-display text-base font-black leading-relaxed text-ink">
              {L(lang, out.ar, out.en)}
            </p>
            <p className="mt-2 rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-accent">
              <b>{L(lang, "العلم وراها: ", "The science: ")}</b>
              {L(lang, exp.scienceAr, exp.scienceEn)}
            </p>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٧) مدرب ثانوية عامة — Thanaweya Amma Coach
// ============================================================
const THANAWEYA_SUBJECTS: { id: string; ar: string; en: string }[] = [
  { id: "arabic", ar: "اللغة العربية", en: "Arabic" },
  { id: "english", ar: "اللغة الإنجليزية", en: "English" },
  { id: "math", ar: "الرياضيات", en: "Maths" },
  { id: "physics", ar: "الفيزياء", en: "Physics" },
  { id: "chemistry", ar: "الكيمياء", en: "Chemistry" },
  { id: "biology", ar: "الأحياء", en: "Biology" },
  { id: "history", ar: "التاريخ", en: "History" },
  { id: "geography", ar: "الجغرافيا", en: "Geography" },
];

export function ThanaweyaCoachScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-thanaweya-v1");
  const speaker = useSpeaker();
  const [daysLeft, setDaysLeft] = useState(30);
  const [hoursPerDay, setHoursPerDay] = useState(6);
  const [weakIds, setWeakIds] = useState<string[]>(["physics", "math"]);
  const [plan, setPlan] = useState<{ day: number; blocks: string[] }[]>([]);
  const [doneBlocks, setDoneBlocks] = useState<string[]>(() =>
    loadJson("emtehanak-thanaweya-done-v1", []));
  const toggleWeak = (id: string) =>
    setWeakIds((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const buildPlan = () => {
    const ordered = [
      ...THANAWEYA_SUBJECTS.filter((s) => weakIds.includes(s.id)),
      ...THANAWEYA_SUBJECTS.filter((s) => !weakIds.includes(s.id)),
    ];
    const showDays = Math.min(daysLeft, 14);
    const blocksPerDay = Math.max(2, Math.round(hoursPerDay / 2));
    const out: { day: number; blocks: string[] }[] = [];
    for (let d = 0; d < showDays; d++) {
      const blocks: string[] = [];
      for (let b = 0; b < blocksPerDay; b++) {
        const s = ordered[(d * blocksPerDay + b) % ordered.length]!;
        const isWeak = weakIds.includes(s.id);
        const isLastDays = d >= showDays - 2;
        blocks.push(lang === "ar"
          ? `${8 + b * 3}:٠٠ ${s.ar} — ${isLastDays ? "امتحان شامل بالوقت + تصحيح أخطاء" : isWeak ? "مراجعة مركزة + أسئلة امتحانات سابقة" : "مراجعة سريعة + بنك أسئلة"} (ساعتان)`
          : `${8 + b * 3}:00 ${s.en} — ${isLastDays ? "full timed exam + error review" : isWeak ? "focused revision + past-paper questions" : "quick revision + question bank"} (2 hours)`);
      }
      out.push({ day: d + 1, blocks });
    }
    setPlan(out); mark("plan");
  };
  const toggleBlock = (key: string) => {
    const next = doneBlocks.includes(key)
      ? doneBlocks.filter((x) => x !== key) : [...doneBlocks, key];
    setDoneBlocks(next); saveJson("emtehanak-thanaweya-done-v1", next);
    if (!doneBlocks.includes(key)) {
      mark("block");
      if (next.length >= 6) mark("six-blocks");
    }
  };
  const nightPlan = () => {
    mark("night");
    speaker.speak(L(lang,
      "ليلة الامتحان: راجع الملخصات والقوانين بس، حل امتحانًا واحدًا خفيفًا، جهز أدواتك وبطاقتك، ونام بدري. المخ المرتاح بيفتكر أحسن من المخ المنهك.",
      "Exam night: review summaries and formulas only, sit one light exam, prepare your tools and ID, and sleep early. A rested brain recalls better than an exhausted one."), lang);
  };
  const totalHours = daysLeft * hoursPerDay;

  return (
    <Screen p={p} store={store} update={update} kind="thanaweyacoach"
      icon={<Timer className="h-5 w-5" />}
      titleAr="مدرب ثانوية عامة" titleEn="Thanaweya Amma Coach"
      introAr="خطة المراجعة النهائية ساعة بساعة: حدد أيامك وساعاتك وموادك الضعيفة، والمدرب يبني لك جدولًا يوميًا لحد ليلة الامتحان."
      introEn="The final-revision plan hour by hour: set your days, hours and weak subjects, and the coach builds a daily timetable to exam night."
      badgeAr="بطل الثانوية العامة" badgeEn="Thanaweya Champion"
      challenges={[
        ["plan", "ابنِ خطة مراجعة نهائية", "Build a final-revision plan"],
        ["block", "خلّص كتلة مذاكرة من الخطة", "Finish a study block from the plan"],
        ["six-blocks", "خلّص ٦ كتل مذاكرة", "Finish 6 study blocks"],
        ["night", "اسمع خطة ليلة الامتحان", "Hear the exam-night plan"],
      ]}
      quizAr="٨ أسئلة عن المراجعة النهائية للثانوية العامة — كل إجابة صح بنقطتين."
      quizEn="8 questions on Thanaweya final revision — 2 points per correct answer."
      footAr="الخطة بتتولد من أيامك وساعاتك وموادك الضعيفة اللي بتختارها بنفسك."
      footEn="The plan is generated from your days, hours and the weak subjects you choose.">
      <StationShell icon={<Timer className="h-5 w-5" />}
        title={L(lang, "ابنِ خطتك ساعة بساعة", "Build your hour-by-hour plan")}>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "أيام لحد الامتحان", "Days to the exam")}
            value={`${fmtNum(lang, daysLeft)} ${L(lang, "يوم", "days")}`}
            min={3} max={90} step={1} val={daysLeft} set={setDaysLeft}
            ariaLabel={L(lang, "أيام لحد الامتحان", "Days to the exam")} />
          <SliderRow label={L(lang, "ساعات مذاكرة في اليوم", "Study hours per day")}
            value={`${fmtNum(lang, hoursPerDay)} ${L(lang, "ساعات", "hours")}`}
            min={2} max={12} step={1} val={hoursPerDay} set={setHoursPerDay}
            ariaLabel={L(lang, "ساعات مذاكرة في اليوم", "Study hours per day")} />
        </div>
        <p className="mt-3 text-sm font-bold text-dim">
          {L(lang, "موادك الضعيفة (تاخد وقتًا أكثر):", "Your weak subjects (they get more time):")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {THANAWEYA_SUBJECTS.map((s) => {
            const on = weakIds.includes(s.id);
            return (
              <button key={s.id} type="button" aria-pressed={on}
                onClick={() => toggleWeak(s.id)}
                className="min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-bold"
                style={on
                  ? { background: "var(--bad)", color: "#fff", borderColor: "transparent" }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {L(lang, s.ar, s.en)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm font-bold text-dim" role="status">
          {L(lang,
            `إجمالي وقت المراجعة المتاح: ${fmtNum(lang, totalHours)} ساعة.`,
            `Total revision time available: ${totalHours} hours.`)}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <BigBtn onClick={buildPlan}>
            <Timer className="h-5 w-5" /> {L(lang, "ابنِ الخطة", "Build the plan")}
          </BigBtn>
          <BigBtn tone="gold" onClick={nightPlan}>
            <Volume2 className="h-5 w-5" /> {L(lang, "خطة ليلة الامتحان", "Exam-night plan")}
          </BigBtn>
        </div>
        {plan.length > 0 && (
          <div className="pop-in mt-4 grid gap-3">
            {plan.map((d) => (
              <div key={d.day} className="rounded-3xl border border-line bg-bg p-3.5">
                <p className="font-display font-black text-ink">
                  {L(lang, `اليوم ${fmtNum(lang, d.day)}`, `Day ${d.day}`)}
                  {d.day > daysLeft - 2 && daysLeft <= 14
                    ? L(lang, " — محاكاة امتحان شامل", " — full exam simulation") : ""}
                </p>
                <div className="mt-2 grid gap-1.5">
                  {d.blocks.map((b, i) => {
                    const key = `${todayKey()}-d${d.day}-b${i}`;
                    const isDone = doneBlocks.includes(key);
                    return (
                      <button key={key} type="button" aria-pressed={isDone}
                        onClick={() => toggleBlock(key)}
                        className="flex min-h-11 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2 text-start text-sm font-bold text-ink">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                          style={isDone
                            ? { background: "var(--good)", color: "#fff" }
                            : { background: "var(--surface-2)", color: "var(--dim)" }}>
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <span style={isDone ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{b}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {daysLeft > 14 && (
              <p className="text-sm font-bold text-dim">
                {L(lang,
                  `عرضت أول ١٤ يوم من ${fmtNum(lang, daysLeft)} — كرر نفس الإيقاع، وآخر يومين محاكاة شاملة.`,
                  `Showing the first 14 of ${daysLeft} days — repeat the rhythm; last two days are full simulations.`)}
              </p>
            )}
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٨) مناظرات عالمية — Global Debates
// ============================================================
const OPPONENTS: { id: string; ar: string; en: string; styleAr: string; styleEn: string }[] = [
  { id: "cairo", ar: "فريق القاهرة", en: "Team Cairo", styleAr: "حجج سريعة وأمثلة من الحياة اليومية", styleEn: "Fast arguments, everyday examples" },
  { id: "alex", ar: "فريق الإسكندرية", en: "Team Alexandria", styleAr: "منطق هادئ وأدلة مرتبة", styleEn: "Calm logic, ordered evidence" },
  { id: "upper", ar: "فريق الصعيد", en: "Team Upper Egypt", styleAr: "قيم وأصالة وحجج من التاريخ", styleEn: "Values, authenticity, historical arguments" },
  { id: "japan", ar: "فريق اليابان", en: "Team Japan", styleAr: "انضباط وأرقام وإحصائيات", styleEn: "Discipline, numbers and statistics" },
  { id: "germany", ar: "فريق ألمانيا", en: "Team Germany", styleAr: "تنظيم ودقة وخطوات مرقمة", styleEn: "Organisation, precision, numbered steps" },
  { id: "brazil", ar: "فريق البرازيل", en: "Team Brazil", styleAr: "حماس وقصص ملهمة", styleEn: "Passion and inspiring stories" },
];
const DEBATE_TOPICS: { ar: string; en: string }[] = [
  { ar: "التعليم عن بُعد أفضل من الحضور في المدرسة", en: "Online learning is better than attending school" },
  { ar: "الرياضة أهم من المذاكرة لصحة الطالب", en: "Sport matters more than study for student health" },
  { ar: "الذكاء الاصطناعي هيساعد الطلاب أكثر مما هيضرهم", en: "AI will help students more than harm them" },
  { ar: "الواجبات المنزلية لازم تتلغي", en: "Homework should be abolished" },
  { ar: "الكتاب الورقي أفضل من الكتاب الإلكتروني", en: "Paper books are better than e-books" },
];

function scoreArgument(text: string): { evidence: number; structure: number; rebuttal: number } {
  const t = text.toLowerCase();
  const has = (words: string[]) => words.some((w) => t.includes(w));
  const evidence = Math.min(10,
    (has(["مثال", "دليل", "إحصائ", "دراسة", "example", "evidence", "study", "statistics"]) ? 5 : 0)
    + (/\d|٪|%/.test(t) ? 3 : 0)
    + (text.length > 120 ? 2 : 0));
  const structure = Math.min(10,
    (has(["أولًا", "ثانيًا", "أخيرًا", "first", "second", "finally"]) ? 5 : 0)
    + (has(["لأن", "لذلك", "بالتالي", "because", "therefore", "so "]) ? 3 : 0)
    + (text.length > 80 ? 2 : 0));
  const rebuttal = Math.min(10,
    (has(["لكن", "مع ذلك", "الخصم", "يقولون", "however", "but ", "opponent", "they say"]) ? 6 : 0)
    + (has(["رد", "الحقيقة", "في المقابل", "reply", "in fact", "on the other hand"]) ? 4 : 0));
  return { evidence, structure, rebuttal };
}

export function GlobalDebateScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-globaldebate-v1");
  const [opponentId, setOpponentId] = useState("cairo");
  const [topicIdx, setTopicIdx] = useState(0);
  const [side, setSide] = useState<"for" | "against">("for");
  const [round, setRound] = useState(0);
  const [argument, setArgument] = useState("");
  const [reply, setReply] = useState("");
  const [myScore, setMyScore] = useState(0);
  const [oppScore, setOppScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [lastScore, setLastScore] = useState<ReturnType<typeof scoreArgument> | null>(null);
  const opponent = OPPONENTS.find((o) => o.id === opponentId) ?? OPPONENTS[0]!;
  const topic = DEBATE_TOPICS[topicIdx % DEBATE_TOPICS.length]!;
  const mic = useMic(lang, (t) => setArgument(t));
  const reset = () => {
    setRound(0); setArgument(""); setReply(""); setMyScore(0); setOppScore(0); setLastScore(null);
  };
  const submit = async () => {
    if (!argument.trim() || busy || round >= 3) return;
    const s = scoreArgument(argument);
    const mine = s.evidence + s.structure + s.rebuttal;
    setLastScore(s);
    setMyScore((v) => v + mine);
    mark("argued");
    if (mine >= 18) mark("strong");
    setBusy(true); setReply("");
    const oppGain = 12 + ((round * 7 + opponentId.length) % 9);
    try {
      const a = await askAI(p, L(lang,
        `أنت ${opponent.ar} في مناظرة عالمية، أسلوبك: ${opponent.styleAr}. الموضوع: «${topic.ar}». أنا ${side === "for" ? "مع" : "ضد"} الموضوع وحجتي: ${argument}. رد عليّ بحجة مضادة قوية في ٤ جمل كحد أقصى وبأسلوب فريقك.`,
        `You are ${opponent.en} in a global debate; your style: ${opponent.styleEn}. Topic: "${topic.en}". I am ${side === "for" ? "for" : "against"} it; my argument: ${argument}. Reply with a strong counter-argument in at most 4 sentences, in your team's style.`));
      setReply(a);
    } catch {
      setReply(L(lang,
        `فريق الخصم يرد: حجتك فيها نقاط قوية، لكنها تتجاهل الجانب الآخر من الموضوع. الأرقام والتجربة العملية يقولان عكس ما تقول، ولو نظرت للصورة الكاملة لغيرت رأيك.`,
        "The opposing team replies: your argument has strong points but ignores the other side. Numbers and real experience say otherwise; the full picture would change your mind."));
    } finally {
      setBusy(false);
      setOppScore((v) => v + oppGain);
      const nr = round + 1;
      setRound(nr);
      setArgument("");
      if (nr >= 3) {
        mark("finished");
        if (myScore + mine > oppScore + oppGain) mark("won");
      }
    }
  };

  return (
    <Screen p={p} store={store} update={update} kind="globaldebate"
      icon={<Globe className="h-5 w-5" />}
      titleAr="مناظرات عالمية" titleEn="Global Debates"
      introAr="ناظر فرقًا من محافظات مصر ودول العالم في ٣ جولات: حجتك تتقيم على الدليل والترتيب والرد، والخصم يرد عليك بأسلوبه."
      introEn="Debate teams from Egypt's governorates and world countries over 3 rounds: your argument is scored on evidence, structure and rebuttal, and the opponent answers in their style."
      badgeAr="بطل المناظرات العالمية" badgeEn="Global Debate Champion"
      challenges={[
        ["argued", "قدّم حجة في مناظرة عالمية", "Present an argument in a global debate"],
        ["strong", "هات ١٨ نقطة أو أكثر في حجة واحدة", "Score 18+ on a single argument"],
        ["finished", "خلّص مناظرة ٣ جولات كاملة", "Finish a full 3-round debate"],
        ["won", "اكسب مناظرة عالمية", "Win a global debate"],
      ]}
      quizAr="٨ أسئلة عن فن المناظرة العالمية — كل إجابة صح بنقطتين."
      quizEn="8 questions on the art of global debate — 2 points per correct answer."
      footAr="الفرق الخصمة محاكاة بأسلوب كل فريق، والردود من المساعد الذكي من غير مفتاح."
      footEn="Opponent teams are style simulations; replies come from the smart assistant, no key needed.">
      <StationShell icon={<Swords className="h-5 w-5" />}
        title={L(lang, "حلبة المناظرات العالمية", "The global debate arena")}>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {OPPONENTS.map((o) => (
            <button key={o.id} type="button" aria-pressed={opponentId === o.id}
              onClick={() => { setOpponentId(o.id); reset(); }}
              className="min-h-14 rounded-2xl border px-3 py-2.5 text-start font-display font-bold text-ink"
              style={opponentId === o.id
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--bg)" }}>
              {L(lang, o.ar, o.en)}
              <span className="block text-xs font-bold text-dim">{L(lang, o.styleAr, o.styleEn)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button"
            onClick={() => { setTopicIdx((i) => i + 1); reset(); }}
            className="min-h-11 rounded-xl bg-accentsoft px-3.5 font-display font-bold text-accent">
            {L(lang, "موضوع جديد", "New topic")}
          </button>
          <ChipRow lang={lang} ariaLabel={L(lang, "موقفك من الموضوع", "Your side")}
            value={side} set={(v) => { setSide(v); reset(); }}
            options={[
              { id: "for", ar: "أنا مع الموضوع", en: "I am for it" },
              { id: "against", ar: "أنا ضد الموضوع", en: "I am against it" },
            ]} />
        </div>
        <p className="mt-3 rounded-2xl bg-accentsoft px-3.5 py-3 font-display text-base font-black leading-relaxed text-accent">
          {L(lang, "الموضوع: ", "Topic: ")}{L(lang, topic.ar, topic.en)}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "نقاطك", "Your points")} value={fmtNum(lang, myScore)} />
          <StatCard label={L(lang, "الجولة", "Round")} value={`${fmtNum(lang, Math.min(round + 1, 3))}/٣`} />
          <StatCard label={L(lang, opponent.ar, opponent.en)} value={fmtNum(lang, oppScore)} />
        </div>
        {round < 3 ? (
          <>
            <textarea value={argument} onChange={(e) => setArgument(e.target.value)}
              aria-label={L(lang, "حجتك في المناظرة", "Your debate argument")}
              placeholder={L(lang,
                "اكتب حجتك: أولًا… لأن… ومثال على ذلك… ومع ذلك الخصم يقول… لكن الحقيقة…",
                "Write your argument: First… because… for example… however they say… but in fact…")}
              className={`${inputCls} mt-3 min-h-28`} />
            {mic.micErr && <p className="mt-2 text-sm font-bold text-dim" role="status">{mic.micErr}</p>}
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <MicBtn lang={lang} listening={mic.listening} toggle={mic.toggle} />
              <BigBtn onClick={() => void submit()} disabled={busy || !argument.trim()}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
                {L(lang, "قدّم الحجة", "Present argument")}
              </BigBtn>
            </div>
          </>
        ) : (
          <div className="pop-in mt-4 text-center">
            <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
            <p className="mt-2 font-display text-lg font-black text-ink">
              {myScore > oppScore
                ? L(lang, `كسبت المناظرة ${fmtNum(lang, myScore)} مقابل ${fmtNum(lang, oppScore)}! 🏆`,
                    `You won the debate ${myScore} to ${oppScore}! 🏆`)
                : myScore === oppScore
                  ? L(lang, "تعادل بطولي! المناظرة انتهت بالتساوي.", "A heroic draw! The debate ended level.")
                  : L(lang, `الخصم كسب ${fmtNum(lang, oppScore)} مقابل ${fmtNum(lang, myScore)} — راجع حججك وجرّب تاني.`,
                      `Opponent won ${oppScore} to ${myScore} — review your arguments and retry.`)}
            </p>
            <div className="mx-auto mt-3 max-w-xs">
              <BigBtn onClick={reset}>
                <RotateCcw className="h-5 w-5" /> {L(lang, "مناظرة جديدة", "New debate")}
              </BigBtn>
            </div>
          </div>
        )}
        {lastScore && (
          <div className="mt-4 grid gap-2">
            <Meter label={L(lang, "الدليل والأمثلة", "Evidence & examples")} pct={lastScore.evidence * 10}
              color="var(--accent)" right={`${fmtNum(lang, lastScore.evidence)}/١٠`} />
            <Meter label={L(lang, "الترتيب والمنطق", "Structure & logic")} pct={lastScore.structure * 10}
              color="var(--gold)" right={`${fmtNum(lang, lastScore.structure)}/١٠`} />
            <Meter label={L(lang, "الرد على الخصم", "Rebuttal")} pct={lastScore.rebuttal * 10}
              color="var(--good)" right={`${fmtNum(lang, lastScore.rebuttal)}/١٠`} />
          </div>
        )}
        {reply && (
          <div className={`${panelCls} pop-in`}>
            <p className="font-display font-black text-ink">
              {L(lang, `رد ${opponent.ar}:`, `${opponent.en} replies:`)}
            </p>
            <div className="mt-1.5"><AnswerText text={reply} /></div>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ٩) ذكاء يرسم الدرس — AI Draws the Lesson
// ============================================================
interface Scene { captionAr: string; captionEn: string; emoji: string; hue: number }
const SCENE_STYLES: { emoji: string; hue: number }[] = [
  { emoji: "🌅", hue: 35 }, { emoji: "🔍", hue: 200 }, { emoji: "⚙️", hue: 260 },
  { emoji: "💡", hue: 50 }, { emoji: "🎯", hue: 340 }, { emoji: "🏆", hue: 130 },
];

export function DrawLessonScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-drawlesson-v1");
  const speaker = useSpeaker();
  const [idea, setIdea] = useState("");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [savedFilms, setSavedFilms] = useState<{ idea: string; scenes: Scene[] }[]>(() =>
    loadJson("emtehanak-drawlesson-films-v1", []));
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  const generate = async () => {
    if (!idea.trim() || busy) return;
    setBusy(true); setScenes([]); setPlaying(false); setSceneIdx(0);
    try {
      const a = await askAI(p, L(lang,
        `حوّل الفكرة دي لفيلم تعليمي قصير من ٦ مشاهد مرقمة، كل مشهد سطر واحد قصير يشرح خطوة من الفكرة بلغة بسيطة: ${idea}`,
        `Turn this idea into a short educational film of 6 numbered scenes, each one short line explaining a step simply: ${idea}`));
      const lines = a.split("\n").map((l) => l.replace(/^[\d٠-٩]+[.)\-–]\s*/, "").replace(/[#>*_`]/g, "").trim())
        .filter((l) => l.length > 8).slice(0, 6);
      const built: Scene[] = (lines.length >= 3 ? lines : [
        L(lang, `نبدأ من سؤال: إيه هي فكرة «${idea}»؟`, `We start with a question: what is "${idea}"?`),
        L(lang, "نفكك الفكرة لأجزاء صغيرة سهلة.", "We break the idea into small easy parts."),
        L(lang, "كل جزء له مثال من حياتنا اليومية.", "Each part gets an everyday example."),
        L(lang, "نربط الأجزاء ببعضها فتتضح الصورة.", "We connect the parts and the picture clears."),
        L(lang, "نختبر فهمنا بسؤال سريع.", "We test understanding with a quick question."),
        L(lang, "الخلاصة: الفكرة بقت سهلة ومفهومة!", "Conclusion: the idea is now easy and clear!"),
      ]).map((caption, i) => ({
        captionAr: caption, captionEn: caption,
        emoji: SCENE_STYLES[i % SCENE_STYLES.length]!.emoji,
        hue: SCENE_STYLES[i % SCENE_STYLES.length]!.hue,
      }));
      setScenes(built); mark("generated");
    } catch {
      setScenes([]);
    } finally { setBusy(false); }
  };
  const play = () => {
    if (!scenes.length) return;
    mark("played");
    setPlaying(true); setSceneIdx(0);
    speaker.speak(L(lang, scenes[0]!.captionAr, scenes[0]!.captionEn), lang);
    if (timer.current) window.clearInterval(timer.current);
    let i = 0;
    timer.current = window.setInterval(() => {
      i += 1;
      if (i >= scenes.length) {
        if (timer.current) window.clearInterval(timer.current);
        setPlaying(false); mark("watched-all");
        return;
      }
      setSceneIdx(i);
      speaker.speak(L(lang, scenes[i]!.captionAr, scenes[i]!.captionEn), lang);
    }, 4200);
  };
  const stop = () => {
    if (timer.current) window.clearInterval(timer.current);
    setPlaying(false); speaker.stop();
  };
  const saveFilm = () => {
    if (!scenes.length) return;
    const next = [{ idea, scenes }, ...savedFilms].slice(0, 8);
    setSavedFilms(next); saveJson("emtehanak-drawlesson-films-v1", next);
    mark("saved");
  };
  const scene = scenes[sceneIdx];

  return (
    <Screen p={p} store={store} update={update} kind="drawlesson"
      icon={<Palette className="h-5 w-5" />}
      titleAr="ذكاء يرسم الدرس" titleEn="AI Draws the Lesson"
      introAr="اكتب أي فكرة أو درس، والذكاء يحوّله لفيلم قصير متحرك من ٦ مشاهد بصوت وتعليق — واحفظ أفلامك في مكتبتك."
      introEn="Type any idea or lesson and AI turns it into a short animated film of 6 scenes with voice narration — saved to your library."
      badgeAr="مخرج الأفلام التعليمية" badgeEn="Educational Film Director"
      challenges={[
        ["generated", "حوّل فكرة لفيلم مشاهد", "Turn an idea into a scene film"],
        ["played", "شغّل فيلمك المتحرك", "Play your animated film"],
        ["watched-all", "اتفرج على الفيلم لآخر مشهد", "Watch the film to the last scene"],
        ["saved", "احفظ فيلمًا في مكتبتك", "Save a film to your library"],
      ]}
      quizAr="٨ أسئلة عن تحويل الدروس لأفلام — كل إجابة صح بنقطتين."
      quizEn="8 questions on turning lessons into films — 2 points per correct answer."
      footAr="المشاهد والتعليق من المساعد الذكي من غير مفتاح، والحركة والصوت على جهازك."
      footEn="Scenes and narration come from the smart assistant with no key; animation and voice run on your device.">
      <StationShell icon={<Clapperboard className="h-5 w-5" />}
        title={L(lang, "استوديو فيلم فكرتك", "Your idea film studio")}>
        <input value={idea} onChange={(e) => setIdea(e.target.value)}
          aria-label={L(lang, "فكرة أو درس الفيلم", "Film idea or lesson")}
          placeholder={L(lang, "مثال: إزاي بيشتغل القلب؟ / قانون نيوتن الأول / دورة الماء",
            "e.g. How does the heart work? / Newton's first law / The water cycle")}
          className={`${inputCls} mt-3`} />
        <div className="mt-2.5">
          <BigBtn onClick={() => void generate()} disabled={busy || !idea.trim()}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Palette className="h-5 w-5" />}
            {busy
              ? L(lang, "الذكاء بيرسم مشاهدك…", "AI is drawing your scenes…")
              : L(lang, "ارسم فيلم الفكرة", "Draw the idea film")}
          </BigBtn>
        </div>
        {scene && (
          <div className="pop-in mt-4">
            <div className="relative overflow-hidden rounded-[2rem] p-6 text-center text-white"
              style={{ background: `linear-gradient(140deg, hsl(${scene.hue} 75% 42%), hsl(${(scene.hue + 60) % 360} 80% 30%))`, minHeight: 220 }}>
              <span className="hero-orb" style={{ width: 130, height: 130, top: -50, insetInlineEnd: -30, background: "rgba(255,255,255,.25)" }} aria-hidden="true" />
              <div key={sceneIdx} className="pop-in relative">
                <p className="text-7xl" aria-hidden="true">{scene.emoji}</p>
                <p className="mx-auto mt-4 max-w-md font-display text-lg font-black leading-relaxed">
                  {L(lang, scene.captionAr, scene.captionEn)}
                </p>
                <p className="mt-3 text-sm font-bold text-white/85">
                  {L(lang, `المشهد ${fmtNum(lang, sceneIdx + 1)} من ${fmtNum(lang, scenes.length)}`,
                    `Scene ${sceneIdx + 1} of ${scenes.length}`)}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex justify-center gap-1.5" role="group"
              aria-label={L(lang, "مشاهد الفيلم", "Film scenes")}>
              {scenes.map((s, i) => (
                <button key={`${s.emoji}-${i}`} type="button" aria-pressed={sceneIdx === i}
                  aria-label={L(lang, `المشهد ${fmtNum(lang, i + 1)}`, `Scene ${i + 1}`)}
                  onClick={() => { stop(); setSceneIdx(i); }}
                  className="h-3 rounded-full transition-all"
                  style={{
                    width: sceneIdx === i ? 28 : 12,
                    background: sceneIdx === i ? "var(--accent)" : "var(--border)",
                  }} />
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {playing ? (
                <BigBtn tone="plain" onClick={stop}>
                  <Pause className="h-5 w-5" /> {L(lang, "إيقاف الفيلم", "Stop the film")}
                </BigBtn>
              ) : (
                <BigBtn onClick={play}>
                  <Play className="h-5 w-5" /> {L(lang, "شغّل الفيلم بصوت", "Play with voice")}
                </BigBtn>
              )}
              <BigBtn tone="gold" onClick={saveFilm}>
                <Check className="h-5 w-5" /> {L(lang, "احفظ الفيلم", "Save the film")}
              </BigBtn>
            </div>
          </div>
        )}
        {savedFilms.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-bold text-dim">{L(lang, "مكتبة أفلامي:", "My film library:")}</p>
            <div className="mt-2 grid gap-2">
              {savedFilms.map((f, i) => (
                <button key={`${f.idea}-${i}`} type="button"
                  onClick={() => { setIdea(f.idea); setScenes(f.scenes); setSceneIdx(0); stop(); }}
                  className="min-h-12 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-start font-display font-bold text-ink">
                  🎬 {f.idea}
                </button>
              ))}
            </div>
          </div>
        )}
      </StationShell>
    </Screen>
  );
}

// ============================================================
// ١٠) بطل المنصة — Hero of the Platform
// ============================================================
interface World {
  id: string; ar: string; en: string; emoji: string;
  storyAr: string; storyEn: string;
  questions: { qAr: string; qEn: string; optsAr: string[]; optsEn: string[]; answer: number }[];
}
const WORLDS: World[] = [
  { id: "math", ar: "عالم الأرقام", en: "World of Numbers", emoji: "🔢",
    storyAr: "بوابة الأرقام مقفولة بثلاثة ألغاز حسابية. حلها لتفتح الطريق لبقية العوالم.",
    storyEn: "The Numbers Gate is locked by three maths riddles. Solve them to open the way to the other worlds.",
    questions: [
      { qAr: "٧ × ٨ = ؟", qEn: "7 × 8 = ?", optsAr: ["٥٤", "٥٦", "٦٣", "٤٨"], optsEn: ["54", "56", "63", "48"], answer: 1 },
      { qAr: "نصف ٩٠ + ربع ٤٠ = ؟", qEn: "Half of 90 + quarter of 40 = ?", optsAr: ["٥٠", "٥٥", "٦٠", "٤٥"], optsEn: ["50", "55", "60", "45"], answer: 1 },
      { qAr: "العدد الأولي التالي بعد ١٣؟", qEn: "Next prime after 13?", optsAr: ["١٥", "١٦", "١٧", "١٩"], optsEn: ["15", "16", "17", "19"], answer: 2 },
    ] },
  { id: "science", ar: "عالم العلوم", en: "World of Science", emoji: "🧪",
    storyAr: "في مختبر القلعة، ثلاث تجارب تنتظر بطلًا يعرف أسرار الطبيعة.",
    storyEn: "In the castle lab, three experiments await a hero who knows nature's secrets.",
    questions: [
      { qAr: "رمز الماء الكيميائي؟", qEn: "Chemical symbol of water?", optsAr: ["CO2", "H2O", "O2", "NaCl"], optsEn: ["CO2", "H2O", "O2", "NaCl"], answer: 1 },
      { qAr: "أقرب كوكب للشمس؟", qEn: "Closest planet to the Sun?", optsAr: ["الزهرة", "الأرض", "عطارد", "المريخ"], optsEn: ["Venus", "Earth", "Mercury", "Mars"], answer: 2 },
      { qAr: "الغاز اللي بنتنفسه للبقاء؟", qEn: "The gas we breathe to live?", optsAr: ["نيتروجين", "أكسجين", "هيدروجين", "هيليوم"], optsEn: ["Nitrogen", "Oxygen", "Hydrogen", "Helium"], answer: 1 },
    ] },
  { id: "arabic", ar: "عالم اللغة العربية", en: "World of Arabic", emoji: "📜",
    storyAr: "مكتبة المخطوطات القديمة لا تفتح إلا لمن يتقن لغته.",
    storyEn: "The ancient manuscripts library opens only to those who master their language.",
    questions: [
      { qAr: "جمع كلمة «كتاب»؟", qEn: "Plural of 'kitab' (book)?", optsAr: ["كتابات", "كتب", "كاتبون", "مكتبات"], optsEn: ["Kitabat", "Kutub", "Katibun", "Maktabat"], answer: 1 },
      { qAr: "ضد كلمة «شجاع»؟", qEn: "Antonym of 'brave' in Arabic?", optsAr: ["قوي", "جبان", "سريع", "ذكي"], optsEn: ["Strong", "Cowardly", "Fast", "Smart"], answer: 1 },
      { qAr: "الفاعل في «كتب الطالب الدرس»؟", qEn: "The subject in 'the student wrote the lesson'?", optsAr: ["الدرس", "كتب", "الطالب", "لا فاعل"], optsEn: ["The lesson", "Wrote", "The student", "None"], answer: 2 },
    ] },
  { id: "history", ar: "عالم التاريخ", en: "World of History", emoji: "🏺",
    storyAr: "آلة الزمن في القلعة تحتاج بطلًا يعرف ماضي بلده ليصلح الحاضر.",
    storyEn: "The castle time machine needs a hero who knows his country's past to fix the present.",
    questions: [
      { qAr: "مين بنى الهرم الأكبر؟", qEn: "Who built the Great Pyramid?", optsAr: ["رمسيس الثاني", "خوفو", "تحتمس الثالث", "حتشبسوت"], optsEn: ["Ramesses II", "Khufu", "Thutmose III", "Hatshepsut"], answer: 1 },
      { qAr: "قناة السويس افتُتحت سنة؟", qEn: "Suez Canal opened in?", optsAr: ["١٨٦٩", "١٩٥٦", "١٨٠٥", "١٩١٩"], optsEn: ["1869", "1956", "1805", "1919"], answer: 0 },
      { qAr: "قائد ثورة ١٩١٩؟", qEn: "Leader of the 1919 revolution?", optsAr: ["مصطفى كامل", "سعد زغلول", "عرابي", "محمد علي"], optsEn: ["Mustafa Kamel", "Saad Zaghloul", "Urabi", "Muhammad Ali"], answer: 1 },
    ] },
  { id: "english", ar: "عالم الإنجليزية", en: "World of English", emoji: "🌍",
    storyAr: "سفينة العوالم لن تبحر إلا إذا تحدث البطل لغة البحارة.",
    storyEn: "The worlds' ship will not sail unless the hero speaks the sailors' language.",
    questions: [
      { qAr: "معنى كلمة «brave»؟", qEn: "Meaning of 'brave'?", optsAr: ["خائف", "شجاع", "سريع", "هادئ"], optsEn: ["Afraid", "Brave/courageous", "Fast", "Calm"], answer: 1 },
      { qAr: "أكمل: She ___ to school every day.", qEn: "Complete: She ___ to school every day.", optsAr: ["go", "goes", "going", "gone"], optsEn: ["go", "goes", "going", "gone"], answer: 1 },
      { qAr: "عكس كلمة «big»؟", qEn: "Opposite of 'big'?", optsAr: ["tall", "small", "long", "wide"], optsEn: ["tall", "small", "long", "wide"], answer: 1 },
    ] },
  { id: "crown", ar: "عرش بطل المنصة", en: "Throne of the Platform Hero", emoji: "👑",
    storyAr: "العرش الأخير: أسئلة من كل العوالم. من يجتازها يصبح بطل المنصة الأسطوري.",
    storyEn: "The final throne: questions from every world. Pass them to become the legendary Platform Hero.",
    questions: [
      { qAr: "١٢ × ١٢ = ؟", qEn: "12 × 12 = ?", optsAr: ["١٢٤", "١٣٤", "١٤٤", "١٥٤"], optsEn: ["124", "134", "144", "154"], answer: 2 },
      { qAr: "أكبر كوكب في المجموعة الشمسية؟", qEn: "Largest planet in the solar system?", optsAr: ["زحل", "المشتري", "نبتون", "الأرض"], optsEn: ["Saturn", "Jupiter", "Neptune", "Earth"], answer: 1 },
      { qAr: "أطول نهر في العالم؟", qEn: "Longest river in the world?", optsAr: ["الأمازون", "النيل", "الفرات", "الدانوب"], optsEn: ["Amazon", "Nile", "Euphrates", "Danube"], answer: 1 },
    ] },
];

export function PlatformHeroScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-platformhero-v1");
  const attemptsQ = useQuery({
    queryKey: ["attempts", p.token, "hero"],
    queryFn: () => api.listAttempts({ token: p.token ?? "", limit: 100 }),
    enabled: !!p.token,
  });
  const examAvg = useMemo(() => {
    const a = attemptsQ.data?.attempts ?? [];
    return a.length ? Math.round(a.reduce((s, x) => s + x.scorePct, 0) / a.length) : null;
  }, [attemptsQ.data]);
  const [cleared, setCleared] = useState<string[]>(() => loadJson("emtehanak-hero-worlds-v1", []));
  const [worldId, setWorldId] = useState<string | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const world = WORLDS.find((w) => w.id === worldId) ?? null;
  const level = cleared.length + 1;
  const isUnlocked = (i: number) => i === 0 || cleared.includes(WORLDS[i - 1]!.id)
    || (examAvg !== null && examAvg >= 60 && i <= 2);
  const enter = (w: World) => {
    setWorldId(w.id); setQIdx(0); setPicked(null); setCorrect(0);
    mark("entered");
  };
  const pick = (i: number) => {
    if (picked !== null || !world) return;
    setPicked(i);
    if (i === world.questions[qIdx]?.answer) setCorrect((c) => c + 1);
  };
  const nextQ = () => {
    if (!world) return;
    if (qIdx + 1 < world.questions.length) {
      setQIdx((i) => i + 1); setPicked(null);
      return;
    }
    if (correct >= 2 && !cleared.includes(world.id)) {
      const next = [...cleared, world.id];
      setCleared(next); saveJson("emtehanak-hero-worlds-v1", next);
      mark("world-cleared");
      if (next.length >= 3) mark("three-worlds");
      if (next.length >= WORLDS.length) mark("hero-crown");
    }
    setWorldId(null);
  };

  return (
    <Screen p={p} store={store} update={update} kind="platformhero"
      icon={<Crown className="h-5 w-5" />}
      titleAr="بطل المنصة" titleEn="Hero of the Platform"
      introAr="قصة مغامرة من ٦ عوالم منهج: كل عالم يفتح اللي بعده بمستواك، ومتوسط امتحاناتك الحقيقي يفتح عوالم مبكرة — لحد عرش بطل المنصة."
      introEn="An adventure story of 6 curriculum worlds: each world unlocks the next by your level, and your real exam average opens early worlds — up to the Platform Hero's throne."
      badgeAr="بطل المنصة الأسطوري" badgeEn="Legendary Platform Hero"
      challenges={[
        ["entered", "ادخل عالمًا من عوالم المغامرة", "Enter an adventure world"],
        ["world-cleared", "حرّر عالمًا كاملًا", "Liberate a whole world"],
        ["three-worlds", "حرّر ٣ عوالم", "Liberate 3 worlds"],
        ["hero-crown", "اصعد عرش بطل المنصة", "Ascend the Platform Hero's throne"],
      ]}
      quizAr="٨ أسئلة من عوالم المغامرة كلها — كل إجابة صح بنقطتين."
      quizEn="8 questions from all the adventure worlds — 2 points per correct answer."
      footAr="تقدمك محفوظ على جهازك، ومتوسط امتحاناتك الحقيقي من حسابك يفتح عوالم مبكرة."
      footEn="Progress saves on your device; your real account exam average opens early worlds.">
      <StationShell icon={<Crown className="h-5 w-5" />}
        title={L(lang, "خريطة عوالم المغامرة", "Adventure worlds map")}>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "مستوى البطل", "Hero level")} value={fmtNum(lang, level)} />
          <StatCard label={L(lang, "عوالم محررة", "Worlds freed")}
            value={`${fmtNum(lang, cleared.length)}/${fmtNum(lang, WORLDS.length)}`} />
          <StatCard label={L(lang, "متوسط امتحاناتك", "Your exam average")}
            value={examAvg === null ? "—" : `${fmtNum(lang, examAvg)}٪`} />
        </div>
        {examAvg !== null && examAvg >= 60 && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold text-accent">
            {L(lang, "متوسطك العالي فتح لك عوالم مبكرة إضافية — مذاكرتك الحقيقية قوتك هنا!",
              "Your high average opened extra early worlds — real study is your power here!")}
          </p>
        )}
        {!world ? (
          <div className="mt-4 grid gap-2.5">
            {WORLDS.map((w, i) => {
              const unlocked = isUnlocked(i);
              const done = cleared.includes(w.id);
              return (
                <button key={w.id} type="button" disabled={!unlocked}
                  onClick={() => enter(w)}
                  className="flex min-h-16 items-center gap-3 rounded-3xl border px-4 py-3 text-start font-display font-bold text-ink disabled:opacity-55"
                  style={{
                    borderColor: done ? "var(--good)" : "var(--border)",
                    background: done ? "var(--good-soft)" : "var(--bg)",
                  }}>
                  <span className="text-3xl" aria-hidden="true">{unlocked ? w.emoji : "🔒"}</span>
                  <span className="min-w-0 flex-1">
                    {L(lang, w.ar, w.en)}{done ? " ✅" : ""}
                    <span className="block text-xs font-bold leading-relaxed text-dim">
                      {unlocked
                        ? L(lang, w.storyAr, w.storyEn)
                        : L(lang, "حرّر العالم اللي قبله عشان يفتح.", "Liberate the previous world to unlock.")}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pop-in mt-4" key={`${world.id}-${qIdx}`}>
            <p className="font-display text-lg font-black text-ink">
              {world.emoji} {L(lang, world.ar, world.en)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, world.storyAr, world.storyEn)}</p>
            <p className="mt-3 text-sm font-bold text-dim">
              {L(lang, `اللغز ${fmtNum(lang, qIdx + 1)} من ${fmtNum(lang, world.questions.length)} · صح لحد دلوقتي: ${fmtNum(lang, correct)}`,
                `Riddle ${qIdx + 1} of ${world.questions.length} · correct so far: ${correct}`)}
            </p>
            <p className="mt-1.5 font-display text-lg font-black leading-relaxed text-ink">
              {L(lang, world.questions[qIdx]!.qAr, world.questions[qIdx]!.qEn)}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? world.questions[qIdx]!.optsAr : world.questions[qIdx]!.optsEn).map((opt, i) => {
                const isA = i === world.questions[qIdx]!.answer;
                const isP = picked === i;
                return (
                  <button key={`${opt}-${i}`} type="button" disabled={picked !== null}
                    onClick={() => pick(i)}
                    className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
                    style={{
                      borderColor: picked !== null && isA ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                      background: picked !== null && isA ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
                    }}>
                    {opt}
                    {picked !== null && isA && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="mt-3">
                <BigBtn onClick={nextQ}>
                  {qIdx + 1 < world.questions.length
                    ? L(lang, "اللغز اللي بعده", "Next riddle")
                    : correct >= 2
                      ? L(lang, "حرّر العالم وارجع للخريطة", "Liberate the world, back to the map")
                      : L(lang, "ارجع للخريطة وحاول تاني", "Back to the map and retry")}
                </BigBtn>
              </div>
            )}
          </div>
        )}
        {cleared.length >= WORLDS.length && (
          <p className="pop-in mt-4 rounded-3xl px-4 py-4 text-center font-display text-lg font-black"
            style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            👑 {L(lang, "أنت بطل المنصة الأسطوري — كل العوالم محررة!",
              "You are the Legendary Platform Hero — every world liberated!")}
          </p>
        )}
      </StationShell>
    </Screen>
  );
}

// wave 4
