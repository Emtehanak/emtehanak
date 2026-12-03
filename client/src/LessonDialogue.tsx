// تحويل الدرس لحوار صوتي — the lesson as an audio dialogue.
//
// The student picks a subject and one of its lessons (topics), and
// the platform turns the lesson into a short, fun dialogue between
// two characters — «نور» the teacher, who explains the ideas, and
// «عمر» the curious student, who asks, tries and sums up. The script
// is written server-side (createLessonDialogue) from the lesson's
// OWN key points and worked examples in the platform bank, saved
// under the student's account, and voiced line by line by the
// platform's natural production voice (getLessonDialogueAudio —
// never the device synthesizer): the line being spoken is
// highlighted and scrolled into view, and any line can be tapped to
// listen from there. Saved dialogues can be reopened and replayed
// from the setup screen without regenerating them.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
AudioLines, BookOpen, ChevronLeft, ChevronRight, GraduationCap, Loader2, Moon,
Pause, Play, RotateCcw, Square, Sun, Trash2, UserRound,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { gradeName, subjectName, t, type Lang } from "./i18n";
import robotWave from "./assets/robot-wave.webp";
import robotHappy from "./assets/robot-happy.webp";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type Dialogue = NonNullable<ApiResponse<typeof api, "createLessonDialogue">["dialogue"]>;

const TEACHER_NAME = { ar: "نور — المعلّمة", en: "Nour — the teacher" } as const;
const STUDENT_NAME = { ar: "عمر — الطالب الفضولي", en: "Omar — the curious student" } as const;

export function LessonDialogueScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string;
  user: MeUser;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const queryClient = useQueryClient();

  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [subject, setSubject] = useState("arabic");
  const bankId = `${grade}-${subject}`;
  const [dialogue, setDialogue] = useState<Dialogue | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  // ---------- playback ----------
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentLine, setCurrentLine] = useState(-1);
  const [loadingLine, setLoadingLine] = useState(-1);
  const [audioFailed, setAudioFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sessionRef = useRef(0);
  const lineRefs = useRef(new Map<number, HTMLDivElement>());

  const stopPlayback = () => {
    sessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
    setPlaying(false);
    setPaused(false);
    setCurrentLine(-1);
    setLoadingLine(-1);
  };

  const playFrom = async (d: Dialogue, startIdx: number) => {
    const session = ++sessionRef.current;
    if (audioRef.current) audioRef.current.pause();
    setAudioFailed(false);
    setPlaying(true);
    setPaused(false);
    const el = audioRef.current ?? new Audio();
    el.preload = "auto";
    audioRef.current = el;
    let anyPlayed = false;
    for (let li = startIdx; li < d.lines.length; li++) {
      if (session !== sessionRef.current) return;
      setCurrentLine(li);
      setLoadingLine(li);
      // Warm the next line's first chunk so the conversation flows.
      if (li + 1 < d.lines.length) {
        void api.getLessonDialogueAudio({ token, dialogueId: d.id, lineIndex: li + 1, part: 0 }).catch(() => undefined);
      }
      let part = 0;
      let total = Number.POSITIVE_INFINITY;
      while (session === sessionRef.current && part < total) {
        let res: { ok: boolean; url: string | null; total: number };
        try {
          res = await api.getLessonDialogueAudio({ token, dialogueId: d.id, lineIndex: li, part });
        } catch {
          res = { ok: false, url: null, total: 0 };
        }
        if (session !== sessionRef.current) return;
        total = res.total;
        if (!res.ok || !res.url) break;
        if (part === 0) setLoadingLine(-1);
        el.src = res.url;
        const done = new Promise<void>((resolve) => {
          el.onended = () => resolve();
          el.onerror = () => resolve();
        });
        try {
          await el.play();
          anyPlayed = true;
        } catch {
          break;
        }
        await done;
        part += 1;
      }
    }
    if (session === sessionRef.current) {
      setPlaying(false);
      setPaused(false);
      setCurrentLine(-1);
      setLoadingLine(-1);
      if (!anyPlayed) setAudioFailed(true);
    }
  };

  const togglePause = () => {
    const el = audioRef.current;
    if (!el || !playing) return;
    if (paused) {
      void el.play().catch(() => undefined);
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  // Keep the line being spoken in view.
  useEffect(() => {
    if (currentLine < 0) return;
    lineRefs.current.get(currentLine)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [currentLine]);

  // Stop the voice if the screen goes away mid-dialogue.
  useEffect(() => () => {
    sessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  }, []);

  // ---------- data ----------
  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
    enabled: dialogue === null,
  });
  const savedQ = useQuery({
    queryKey: ["lessonDialogues", token],
    queryFn: () => api.listLessonDialogues({ token }),
    enabled: dialogue === null,
  });

  const createM = useMutation({
    mutationFn: async (args: { topic: string; bankId: string }) =>
      await api.createLessonDialogue({ token, bankId: args.bankId, topic: args.topic, lang }),
    onSuccess: (res) => {
      if (res.ok && res.dialogue) {
        stopPlayback();
        setCreateError(null);
        setDialogue(res.dialogue);
        void queryClient.invalidateQueries({ queryKey: ["lessonDialogues", token] });
      } else {
        setCreateError(L(lang,
          "الدرس ده مادته قليلة قوي في البنك ومش هينفع يتعمل منه حوار — جرّب درسًا تاني.",
          "This lesson has too little material in the bank to build a dialogue from — try another lesson."));
      }
    },
    onError: () => setCreateError(L(lang, "الحوار ما اتعملش — حاول تاني.", "The dialogue wasn't created — please try again.")),
  });

  const openM = useMutation({
    mutationFn: async (dialogueId: number) => await api.getLessonDialogue({ token, dialogueId }),
    onSuccess: (res) => {
      if (res.dialogue) {
        stopPlayback();
        setCreateError(null);
        setDialogue(res.dialogue);
      }
    },
  });

  const deleteM = useMutation({
    mutationFn: async (dialogueId: number) => await api.deleteLessonDialogue({ token, dialogueId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["lessonDialogues", token] }),
  });

  const backToSetup = () => {
    stopPlayback();
    setDialogue(null);
    setCreateError(null);
  };

  const totalChars = dialogue ? dialogue.lines.reduce((s, l) => s + l.text.length, 0) : 0;
  const estMinutes = Math.max(1, Math.round(totalChars / 750));

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={dialogue ? backToSetup : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <AudioLines className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "الدرس في حوار صوتي", "The Lesson as an Audio Dialogue")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------- setup: pick the lesson ---------- */}
      {!dialogue && (
        <div>
          <div className="mb-4 flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <img src={robotWave} alt="" className="anim-bot-float h-20 w-auto shrink-0 select-none" draggable={false} />
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "اختار الدرس، والمنصة هتحوّله لحوار ممتع بين «نور» المعلّمة و«عمر» الطالب الفضولي — بيشرحوا أفكار الدرس بصوت المنصة، وانت بتسمع وبتقرأ الحوار معاهم. الحوار بيتبني من مادة الدرس نفسه وبيتحفظ في حواراتك.",
                "Pick the lesson and the platform turns it into a fun dialogue between “Nour” the teacher and “Omar” the curious student — they explain the lesson's ideas in the platform voice while you listen and read along. The dialogue is built from the lesson's own material and saved among your dialogues.")}
            </p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{L(lang, "اختر المادة", "Pick the subject")}</p>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />

          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold">
            <BookOpen className="h-5 w-5 text-accent" /> {L(lang, "اختر الدرس", "Pick the lesson")}
          </h2>
          {topicsQ.isPending && <p className="py-6 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {topicsQ.error && (
            <div className="py-6 text-center">
              <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
              <button type="button" onClick={() => void topicsQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                {t(lang, "retry")}
              </button>
            </div>
          )}
          {topicsQ.data && topicsQ.data.topics.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
              {L(lang, "المادة دي مفيهاش دروس متصنفة لسه.", "This subject has no classified lessons yet.")}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {(topicsQ.data?.topics ?? []).map((tp) => (
              <button key={tp.name} type="button" onClick={() => createM.mutate({ topic: tp.name, bankId })}
                disabled={createM.isPending}
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-ink">{tp.name}</span>
                  <span className="block text-xs text-dim">{t(lang, "sumTopicQuestions", { n: tp.count })}</span>
                </span>
                {createM.isPending && createM.variables?.topic === tp.name
                  ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" />
                  : <AudioLines className="h-5 w-5 shrink-0 text-accent" />}
              </button>
            ))}
          </div>
          {createM.isPending && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-sm font-bold text-dim" role="status">
              <Loader2 className="h-4 w-4 animate-spin" />
              {L(lang, "نور وعمر بيكتبوا حوار الدرس…", "Nour and Omar are writing the lesson's dialogue…")}
            </p>
          )}
          {createError && (
            <p className="mt-3 rounded-xl px-3 py-2.5 text-center text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {createError}
            </p>
          )}

          {/* saved dialogues */}
          {savedQ.data && savedQ.data.dialogues.length > 0 && (
            <>
              <h2 className="mb-2.5 mt-7 flex items-center gap-2 font-display text-base font-bold">
                <AudioLines className="h-5 w-5 text-accent" /> {L(lang, "حواراتي المحفوظة", "My saved dialogues")}
              </h2>
              <div className="flex flex-col gap-2">
                {savedQ.data.dialogues.map((d) => {
                  const [g = "", ...rest] = d.bankId.split("-");
                  const subj = rest.join("-");
                  return (
                    <div key={d.id} className="flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
                      <button type="button" onClick={() => openM.mutate(d.id)} disabled={openM.isPending}
                        className="flex min-w-0 flex-1 items-center gap-3 text-start">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold text-ink">{d.topic}</span>
                          <span className="block text-xs text-dim">
                            {subjectName(subj, lang)} · {gradeName(g, lang)} · {L(lang, `${nf.format(d.lineCount)} سطرًا`, `${d.lineCount} lines`)} · {new Date(d.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}
                          </span>
                        </span>
                        {openM.isPending && openM.variables === d.id
                          ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" />
                          : <Play className="h-5 w-5 shrink-0 text-accent" />}
                      </button>
                      <button type="button" onClick={() => deleteM.mutate(d.id)} disabled={deleteM.isPending}
                        aria-label={L(lang, `حذف حوار «${d.topic}»`, `Delete the dialogue “${d.topic}”`)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-dim transition active:scale-95">
                        <Trash2 className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------- the dialogue ---------- */}
      {dialogue && (
        <div>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <img src={robotHappy} alt="" className="anim-bot-float h-16 w-auto shrink-0 select-none" draggable={false} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-black leading-snug text-ink">{dialogue.topic}</p>
                <p className="mt-0.5 text-xs font-bold text-dim">
                  {subjectName(dialogue.bankId.split("-").slice(1).join("-"), lang)} · {gradeName(dialogue.bankId.split("-")[0] ?? "", lang)}
                  {" · "}{L(lang, `${nf.format(dialogue.lines.length)} سطرًا — حوالي ${nf.format(estMinutes)} دقيقة استماع`, `${dialogue.lines.length} lines — about ${estMinutes} min of listening`)}
                </p>
              </div>
            </div>

            {/* transport controls */}
            <div className="mt-3.5 flex gap-2">
              {!playing ? (
                <button type="button" onClick={() => void playFrom(dialogue, 0)}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
                  <Play className="h-5 w-5" /> {L(lang, "شغّل الحوار كله", "Play the whole dialogue")}
                </button>
              ) : (
                <>
                  <button type="button" onClick={togglePause}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
                    {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                    {paused ? L(lang, "كمّل", "Resume") : L(lang, "وقّف شوية", "Pause")}
                  </button>
                  <button type="button" onClick={stopPlayback} aria-label={L(lang, "إيقاف الحوار", "Stop the dialogue")}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-bold text-ink">
                    <Square className="h-5 w-5" /> {L(lang, "إيقاف", "Stop")}
                  </button>
                </>
              )}
            </div>
            {playing && currentLine >= 0 && (
              <p className="mt-2.5 flex items-center gap-2 text-xs font-black text-accent" role="status">
                {loadingLine === currentLine
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <AudioLines className="h-4 w-4 animate-pulse" />}
                {L(lang, `بيتكلم دلوقتي: ${dialogue.lines[currentLine]?.speaker === "teacher" ? "نور" : "عمر"} — سطر ${nf.format(currentLine + 1)} من ${nf.format(dialogue.lines.length)}`,
                  `Now speaking: ${dialogue.lines[currentLine]?.speaker === "teacher" ? "Nour" : "Omar"} — line ${currentLine + 1} of ${dialogue.lines.length}`)}
                {paused && L(lang, " (متوقف)", " (paused)")}
              </p>
            )}
            {audioFailed && (
              <p className="mt-2.5 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="alert">
                {L(lang, "الصوت ما اشتغلش — اقرأ الحوار بعينك أو اضغط تشغيل وحاول تاني.", "The voice didn't play — read the dialogue with your eyes, or tap play and try again.")}
              </p>
            )}
            <p className="mt-2.5 text-xs leading-relaxed text-dim">
              {L(lang, "اضغط على أي سطر عشان تسمع الحوار من عنده.", "Tap any line to hear the dialogue from there.")}
            </p>
          </section>

          {/* the conversation */}
          <div className="mt-4 flex flex-col gap-3">
            {dialogue.lines.map((line, i) => {
              const isTeacher = line.speaker === "teacher";
              const isCurrent = playing && i === currentLine;
              const isDone = playing && i < currentLine;
              return (
                <div key={i} ref={(el) => { if (el) lineRefs.current.set(i, el); else lineRefs.current.delete(i); }}
                  className={`flex w-full ${isTeacher ? "" : "flex-row-reverse"}`}
                  style={{ opacity: isDone ? 0.62 : 1 }}>
                  <button type="button" onClick={() => void playFrom(dialogue, i)}
                    aria-label={L(lang, `اسمع من سطر ${nf.format(i + 1)}: ${isTeacher ? "نور" : "عمر"}`, `Listen from line ${i + 1}: ${isTeacher ? "Nour" : "Omar"}`)}
                    className="flex max-w-[88%] items-start gap-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
                      style={{ background: isTeacher ? "var(--accent)" : "var(--gold)" }}>
                      {isTeacher ? <GraduationCap className="h-5 w-5" /> : <UserRound className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 rounded-3xl border-2 px-3.5 py-2.5 shadow-sm transition"
                      style={isCurrent
                        ? { borderColor: isTeacher ? "var(--accent)" : "var(--gold)", background: isTeacher ? "var(--accent-soft)" : "var(--gold-soft)" }
                        : { borderColor: "var(--border)", background: "var(--surface)" }}>
                      <span className="flex items-center gap-1.5 text-[11px] font-black"
                        style={{ color: isTeacher ? "var(--accent)" : "var(--gold)" }}>
                        {isTeacher ? L(lang, TEACHER_NAME.ar, TEACHER_NAME.en) : L(lang, STUDENT_NAME.ar, STUDENT_NAME.en)}
                        {loadingLine === i && playing
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : isCurrent && <AudioLines className="h-3.5 w-3.5 animate-pulse" />}
                      </span>
                      <span className="mt-0.5 block text-sm font-medium leading-loose text-ink">{line.text}</span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* the ideas the dialogue covers (only on a fresh dialogue) */}
          {dialogue.keyPoints.length > 0 && (
            <section className="mt-5 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <p className="mb-2 flex items-center gap-2 font-display text-sm font-black text-ink">
                <BookOpen className="h-4.5 w-4.5 text-accent" />
                {L(lang, "أفكار الدرس اللي الحوار شرحها", "The lesson ideas this dialogue explained")}
              </p>
              <ol className="flex flex-col gap-2">
                {dialogue.keyPoints.map((k, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accentsoft text-xs font-black text-accent">
                      {nf.format(i + 1)}
                    </span>
                    <span className="text-sm leading-loose text-ink">{k}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            <button type="button" onClick={() => createM.mutate({ topic: dialogue.topic, bankId: dialogue.bankId })} disabled={createM.isPending}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink transition active:scale-[0.99] disabled:opacity-60">
              {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <RotateCcw className="h-5 w-5" />}
              {L(lang, "اعمل حوارًا جديدًا لنفس الدرس", "Make a new dialogue for this lesson")}
            </button>
            {createError && (
              <p className="rounded-xl px-3 py-2.5 text-center text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                {createError}
              </p>
            )}
            <button type="button" onClick={backToSetup}
              className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
              {L(lang, "اختر درسًا آخر", "Pick another lesson")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
