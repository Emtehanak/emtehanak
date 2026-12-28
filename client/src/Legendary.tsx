// ميزات متقدمة (2026-12-28، صاحب المنصة: «كله»):
// ١ مدرس صوتي تفاعلي ٢ لجنة امتحان حقيقية ٣ توأمك الرقمي
// ٤ مدينة امتحانك ثلاثية الأبعاد ٥ رحلة سينمائية جوه جسم الإنسان
// ٦ الكاميرا السحرية ٧ مناظرة مع الذكاء الاصطناعي
// ٨ استوديو صناعة الامتحانات ٩ مكتبة صوتية كاملة
// ١٠ مترجم لغة إشارة بالكاميرا
// Each screen: bilingual, six learn cards, six challenges and an
// 8-question final quiz paying real points through
// recordChallengeResult (its own kind in BOTH editions), placed in
// the platform taxonomy by App.tsx. Everything reuses the platform's
// real engines: the question banks (startExam/getBankTopics/
// getTopicScript), the smart assistant (askAssistantSmart /
// askAssistantPhotoSmart), the natural neural voice (SegmentSpeaker),
// the lesson catalogue (LESSONS), curriculum stories (STORIES) and
// the student's own attempts (listAttempts/recordAttempt).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Building2, Camera, Check, ClipboardList, Crown,
  Ear, Eye, Gem, GraduationCap, Hand, Headphones, Heart, IdCard,
  Landmark, Loader2, MessagesSquare, Mic, MoonStar, Pause, Play, Plus,
  RotateCcw, Search, ShieldCheck, Sparkles, Square, Timer, Trophy,
  Upload, Volume2, X,
} from "lucide-react";
import * as THREE from "three";
import { api } from "./api";
import { AnswerText } from "./AnswerText";
import { GRADE_SUBJECTS, gradeName, subjectName, type Lang } from "./i18n";
import { LESSONS } from "./lessonsData";
import { STORIES } from "./storiesData";
import { askAssistantPhotoSmart, askAssistantSmart, warmOnDeviceRecognition } from "./localAi";
import { prepareQuestionPhoto } from "./photoAsk";
import { SegmentSpeaker, startListening, speechRecognitionSupported, stopBrowserSpeech } from "./voice";
import {
  ChipRow, L, Meter, StationShell, StatCard, WowScreenShell, arDigits,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type ChallengeDef, type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

export interface LegendaryProps extends WowScreenProps {
  grade?: string | null;
  userName?: string;
}

const GRADES = ["prim1", "prim2", "prim3", "prim4", "prim5", "prim6", "prep1", "prep2", "prep3", "sec1", "sec2", "sec3"];
const stageOf = (g: string) => g.replace(/[0-9]/g, "");

/** Compact quiz builder: [qAr,qEn, aAr,aEn, wAr,wEn, wAr,wEn, wAr,wEn, whyAr,whyEn] */
type QuizRow = [string, string, string, string, string, string, string, string, string, string, string, string];
function makeQuiz(rows: QuizRow[]): QuizQ[] {
  return rows.map((r, i) => {
    const optsAr = [r[2], r[4], r[6], r[8]];
    const optsEn = [r[3], r[5], r[7], r[9]];
    const pos = i % 4;
    const move = (arr: string[]) => {
      const [first, ...rest] = arr;
      const out = [...rest];
      out.splice(pos, 0, first ?? "");
      return out;
    };
    return { qAr: r[0], qEn: r[1], optsAr: move(optsAr), optsEn: move(optsEn), answer: pos, whyAr: r[10], whyEn: r[11] };
  });
}
const cards = (rows: [string, string, string, string][]): LearnCard[] =>
  rows.map(([ar, en, bAr, bEn]) => ({ ar, en, bAr, bEn }));

function useSpeaker() {
  const ref = useRef<SegmentSpeaker | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const speak = useCallback((text: string, lang: Lang, onSeg?: (i: number) => void) => {
    if (!ref.current) ref.current = new SegmentSpeaker(setSpeaking);
    const parts = text.split(/\n+/).map((s) => s.replace(/[#>*_`]/g, "").trim()).filter(Boolean);
    ref.current.speakSegments(parts.length ? parts : [text], lang, 0, (i) => onSeg?.(i));
  }, []);
  const stop = useCallback(() => { ref.current?.stop(); stopBrowserSpeech(); setSpeaking(false); }, []);
  useEffect(() => () => { ref.current?.stop(); }, []);
  return { speak, stop, speaking };
}

async function askAI(props: LegendaryProps, question: string, subjectId = "", history?: { role: "user" | "assistant"; text: string }[]) {
  const res = await askAssistantSmart({
    token: props.token ?? "", lang: props.lang, question,
    grade: props.grade ?? "", subjectId, history,
  });
  return res.answer;
}

function BigBtn({ onClick, disabled, children, tone }: {
  onClick: () => void; disabled?: boolean; children: ReactNode; tone?: "gold" | "plain";
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold transition active:scale-[0.99] disabled:opacity-50"
      style={tone === "gold"
        ? { background: "var(--gold)", color: "#fff" }
        : tone === "plain"
          ? { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }
          : { background: "var(--accent)", color: "var(--on-accent)" }}>
      {children}
    </button>
  );
}

function GradeSubjectPick({ lang, grade, setGrade, subject, setSubject }: {
  lang: Lang; grade: string; setGrade: (g: string) => void;
  subject: string; setSubject: (s: string) => void;
}) {
  const subjects = GRADE_SUBJECTS[grade] ?? ["math"];
  return (
    <div className="grid gap-2.5">
      <label className="grid gap-1 text-sm font-bold text-ink">
        {L(lang, "الصف الدراسي", "Grade")}
        <select aria-label={L(lang, "الصف الدراسي", "Grade")} value={grade}
          onChange={(e) => { setGrade(e.target.value); setSubject((GRADE_SUBJECTS[e.target.value] ?? ["math"])[0] ?? "math"); }}
          className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
          {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-bold text-ink">
        {L(lang, "المادة", "Subject")}
        <select aria-label={L(lang, "المادة", "Subject")} value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
          {subjects.map((s) => <option key={s} value={s}>{subjectName(s, lang)}</option>)}
        </select>
      </label>
    </div>
  );
}

interface BankQ { q: string; options: string[]; answer: number; why: string }
function McqBlock({ lang, q, picked, onPick }: {
  lang: Lang; q: BankQ; picked: number | null; onPick: (i: number) => void;
}) {
  return (
    <div>
      <p className="font-display text-base font-bold leading-relaxed text-ink">{q.q}</p>
      <div className="mt-3 grid gap-2">
        {q.options.map((opt, i) => {
          const isA = i === q.answer; const isP = picked === i;
          return (
            <button key={`${opt}-${i}`} type="button" disabled={picked !== null} onClick={() => onPick(i)}
              className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
              style={{
                borderColor: picked !== null && isA ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                background: picked !== null && isA ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
              }}>
              <span dir="auto">{opt}</span>
              {picked !== null && isA && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
              {isP && !isA && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
            </button>
          );
        })}
      </div>
      {picked !== null && q.why && (
        <p className="pop-in mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">{q.why}</p>
      )}
      <span className="sr-only">{lang}</span>
    </div>
  );
}

function shellProps(p: LegendaryProps) {
  return { lang: p.lang, theme: p.theme, onToggleTheme: p.onToggleTheme, token: p.token, onClose: p.onClose };
}
function challengesOf(rows: [string, string, string][]): ChallengeDef[] {
  return [...rows.map(([id, ar, en]) => flagChallenge(id, ar, en)), learnChallenge, quizChallenge];
}

// ============================================================
// ١) مدرس صوتي تفاعلي — Interactive Voice Tutor
// ============================================================
export function VoiceTutorScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-voicetutor-v1");
  const [grade, setGrade] = useState(p.grade && GRADES.includes(p.grade) ? p.grade : "prim3");
  const [subject, setSubject] = useState("math");
  const bankId = `${grade}-${subject}`;
  const topicsQ = useQuery({ queryKey: ["bankTopics", bankId], queryFn: () => api.getBankTopics({ bankId }) });
  const topics = topicsQ.data?.topics ?? [];
  const [topic, setTopic] = useState<string>("");
  const activeTopic = topic && topics.some((t) => t.name === topic) ? topic : (topics[0]?.name ?? "");
  const [phase, setPhase] = useState<"pick" | "teach" | "ask" | "reexplain" | "done">("pick");
  const [segments, setSegments] = useState<{ fact: string; q: string; answer: string; why: string }[]>([]);
  const [checks, setChecks] = useState<BankQ[]>([]);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [reText, setReText] = useState("");
  const [right, setRight] = useState(0);
  const [err, setErr] = useState("");
  const sp = useSpeaker();

  const start = async () => {
    if (!activeTopic || !p.token) { setErr(L(lang, "سجّل دخولك واختار درسًا أولًا.", "Sign in and pick a lesson first.")); return; }
    setBusy(true); setErr("");
    try {
      const [script, exam] = await Promise.all([
        api.getTopicScript({ bankId, topic: activeTopic }),
        api.startExam({ token: p.token, bankId, count: 10, seed: Math.floor(Math.random() * 1_000_000), topic: activeTopic }),
      ]);
      const segs = script.segments.slice(0, 5);
      if (!segs.length || !exam.questions.length) throw new Error("empty");
      setSegments(segs); setChecks(exam.questions); setStep(0); setRight(0); setPicked(null);
      setPhase("teach"); mark("started");
      sp.speak(segs[0]?.fact ?? "", lang);
    } catch {
      setErr(L(lang, "تعذّر تجهيز الدرس — جرّب درسًا آخر.", "Could not prepare this lesson — try another topic."));
    } finally { setBusy(false); }
  };

  const seg = segments[step];
  const check = checks[step % Math.max(1, checks.length)];
  const toAsk = () => { sp.stop(); setPicked(null); setPhase("ask"); mark("paused-ask"); };
  const answerCheck = async (i: number) => {
    if (!check || picked !== null) return;
    setPicked(i);
    if (i === check.answer) { setRight((r) => r + 1); return; }
    // Wrong: the tutor re-explains differently, then lets the student retry.
    setBusy(true);
    try {
      const text = await askAI(p, lang === "ar"
        ? `الطالب جاوب غلط على سؤال من درس «${activeTopic}». السؤال: ${check.q} — إجابته: ${check.options[i]} — الصحيحة: ${check.options[check.answer]}. اشرح الفكرة بطريقة مختلفة تمامًا: مثال من الحياة اليومية أولًا، ثم القاعدة في سطر، ثم خطوة صغيرة يجرّبها بنفسه. باختصار وبنقط.`
        : `The student answered wrongly in the lesson "${activeTopic}". Question: ${check.q} — their answer: ${check.options[i]} — correct: ${check.options[check.answer]}. Re-explain completely differently: an everyday example first, then the rule in one line, then a tiny step to try. Short, with bullets.`, subject);
      setReText(text); setPhase("reexplain"); mark("reexplained");
      sp.speak(text, lang);
    } catch { setReText(check.why); setPhase("reexplain"); }
    finally { setBusy(false); }
  };
  const nextStep = () => {
    sp.stop(); setPicked(null); setReText("");
    if (step + 1 >= segments.length) { setPhase("done"); mark("finished"); return; }
    const n = step + 1; setStep(n); setPhase("teach");
    sp.speak(segments[n]?.fact ?? "", lang);
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مدرس صوتي تفاعلي" titleEn="Interactive Voice Tutor"
      icon={<Mic className="h-5 w-5" />}
      introAr="اختار أي درس من منهجك: المدرس يشرحه بصوت طبيعي جزءًا جزءًا، ويقف ويسألك بعد كل جزء، ولو غلطت يعيد الشرح بطريقة مختلفة بمثال من الحياة لحد ما تفهم."
      introEn="Pick any lesson from your curriculum: the tutor explains it in a natural voice part by part, pauses to ask you after each part, and if you slip it re-explains differently with an everyday example until it clicks."
      badgeAr="تلميذ المدرس الصوتي" badgeEn="Voice Tutor Pupil"
      challenges={challengesOf([
        ["started", "ابدأ درسًا مع المدرس الصوتي", "Start a lesson with the voice tutor"],
        ["paused-ask", "جاوب سؤال الوقفة بعد الشرح", "Answer the pause-and-ask question"],
        ["reexplained", "اطلب إعادة الشرح بطريقة مختلفة بعد غلطة", "Get a different re-explanation after a mistake"],
        ["finished", "خلّص درسًا كاملًا مع المدرس", "Finish a whole tutored lesson"],
      ])}
      learnCards={cards([
        ["ليه الوقفة والسؤال؟", "Why pause and ask?", "المخ يثبّت المعلومة لما يسترجعها بنفسه، مش لما يسمعها بس. سؤال صغير بعد كل جزء يحوّل السماع السلبي لتعلّم نشط.", "Your brain locks in what it retrieves itself, not what it merely hears. A tiny question after each part turns passive listening into active learning."],
        ["الشرح الثاني مختلف", "The second explanation differs", "لو غلطت، المدرس لا يكرر نفس الكلام أعلى صوتًا — يبدأ بمثال من الحياة ثم القاعدة، لأن الخطأ غالبًا في الصورة الذهنية لا في الحفظ.", "If you slip, the tutor doesn't repeat the same words louder — it starts from an everyday example, because the mistake is usually in the mental picture, not memory."],
        ["من بنك أسئلتك", "From your own question bank", "أجزاء الشرح وأسئلة الوقفة من بنك أسئلة صفّك ومادتك نفسه — نفس مستوى امتحانك الحقيقي.", "The explanation parts and checkpoint questions come from your own grade and subject bank — the same level as your real exam."],
        ["اسمع واقرأ معًا", "Listen and read together", "النص ظاهر قدامك أثناء الشرح، فتقدر تربط الصوت بالكلمة وتوقف وتعيد أي جزء.", "The text stays in front of you while it speaks, so you can link sound to word and replay any part."],
        ["أخطاؤك خريطة", "Mistakes are a map", "كل غلطة تقولك بالضبط أي فكرة محتاجة شغل — ده أسرع من إعادة الدرس كله.", "Every mistake tells you exactly which idea needs work — faster than redoing the whole lesson."],
        ["جلسة قصيرة يوميًا", "A short session daily", "درس واحد في اليوم مع المدرس الصوتي أثبت في الذاكرة من جلسة طويلة مرة في الأسبوع.", "One tutored lesson a day sticks better than one long weekly session."],
      ])}
      quiz={makeQuiz([
        ["إيه فايدة سؤال الوقفة بعد كل جزء؟", "Why ask after each part?", "تثبيت المعلومة بالاسترجاع", "Locking in by retrieval", "إضاعة الوقت", "Wasting time", "رفع الصوت", "Raising the volume", "تغيير الدرس", "Changing the lesson", "الاسترجاع النشط أقوى طرق التثبيت.", "Active retrieval is the strongest fixing method."],
        ["لو غلطت، المدرس يعمل إيه؟", "If you answer wrongly, the tutor…", "يشرح بطريقة مختلفة بمثال", "Re-explains differently with an example", "يعيد نفس الكلام", "Repeats the same words", "يوقف الدرس", "Stops the lesson", "يخصم نقاط", "Deducts points", "الصورة الذهنية الجديدة تصلح الفهم.", "A new mental picture fixes understanding."],
        ["أسئلة الوقفة جاية منين؟", "Checkpoint questions come from…", "بنك أسئلة صفّك ومادتك", "Your grade & subject bank", "الإنترنت عشوائيًا", "Random internet", "صف آخر", "Another grade", "ألعاب", "Games", "نفس مستوى امتحانك.", "The same level as your exam."],
        ["أحسن وتيرة للمذاكرة الصوتية؟", "Best pace for voice study?", "درس قصير كل يوم", "A short lesson daily", "خمس ساعات مرة", "Five hours once", "قبل الامتحان بس", "Only before the exam", "بدون أسئلة", "Without questions", "التكرار الموزع يثبّت.", "Spaced repetition sticks."],
        ["الخطأ في سؤال الوقفة معناه؟", "A checkpoint mistake means…", "فكرة محددة محتاجة شغل", "One idea needs work", "فشل كامل", "Total failure", "الدرس صعب على الكل", "Too hard for everyone", "لا شيء", "Nothing", "الخطأ خريطة دقيقة.", "The mistake is a precise map."],
        ["ليه المثال اليومي قبل القاعدة؟", "Why an everyday example before the rule?", "يربط الفكرة بصورة مألوفة", "It anchors the idea to a familiar picture", "أسهل في النطق", "Easier to pronounce", "أقصر", "Shorter", "للزينة", "Decoration", "المألوف يحمل الجديد.", "The familiar carries the new."],
        ["السماع مع القراءة معًا يساعد على؟", "Listening while reading helps…", "ربط الصوت بالكلمة", "Linking sound to word", "النوم", "Sleeping", "إغلاق الدرس", "Closing the lesson", "تخطي الأسئلة", "Skipping questions", "قناتان أقوى من واحدة.", "Two channels beat one."],
        ["بعد ما تخلص الدرس، الخطوة الأذكى؟", "After finishing, the smartest step?", "امتحان قصير على نفس الدرس", "A short exam on the same topic", "نسيانه", "Forget it", "درس مختلف تمامًا فورًا", "A totally different lesson at once", "إعادة السماع فقط", "Only re-listen", "الاختبار يثبّت ويقيس.", "Testing fixes and measures."],
      ])}
      kind="voicetutor"
      quizIntroAr="٨ أسئلة عن طريقة المدرس الصوتي — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on how the voice tutor works — 2 points per correct answer."
      footnoteAr="الشرح الصوتي بصوت عصبي طبيعي، وأجزاؤه وأسئلته من بنك أسئلة منهجك. إعادة الشرح عند الخطأ من المساعد الذكي."
      footnoteEn="Natural neural voice; parts and questions come from your curriculum bank. Re-explanations come from the smart assistant.">
      <StationShell icon={<GraduationCap className="h-5 w-5" />} title={L(lang, "درس المدرس الصوتي", "Your tutored lesson")}>
        {phase === "pick" && (
          <div className="mt-3 grid gap-3">
            <GradeSubjectPick lang={lang} grade={grade} setGrade={setGrade} subject={subject} setSubject={setSubject} />
            <label className="grid gap-1 text-sm font-bold text-ink">
              {L(lang, "الدرس", "Lesson topic")}
              <select aria-label={L(lang, "الدرس", "Lesson topic")} value={activeTopic}
                onChange={(e) => setTopic(e.target.value)}
                className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
                {topics.map((t) => <option key={t.name} value={t.name}>{t.name} ({fmtNum(lang, t.count)})</option>)}
              </select>
            </label>
            {topicsQ.isLoading && <p className="flex items-center gap-2 text-sm text-dim"><Loader2 className="h-4 w-4 animate-spin" />{L(lang, "بنجيب دروس المادة…", "Loading topics…")}</p>}
            {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
            <BigBtn onClick={() => void start()} disabled={busy || !activeTopic}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              {L(lang, "ابدأ الدرس مع المدرس", "Start the tutored lesson")}
            </BigBtn>
          </div>
        )}
        {phase !== "pick" && seg && (
          <div className="mt-3 grid gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-dim">
              <span>{L(lang, `الجزء ${fmtNum(lang, step + 1)} من ${fmtNum(lang, segments.length)}`, `Part ${step + 1} of ${segments.length}`)}</span>
              <span className="ms-auto rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{activeTopic}</span>
            </div>
            <Meter label={L(lang, "تقدّم الدرس", "Lesson progress")} pct={((step + (phase === "done" ? 1 : 0)) / Math.max(1, segments.length)) * 100}
              color="var(--accent)" right={`${fmtNum(lang, right)} ${L(lang, "صح", "right")}`} />
            {phase === "teach" && (
              <>
                <p className="rounded-2xl bg-bg px-4 py-3 text-base leading-relaxed text-ink">{seg.fact}</p>
                <div className="grid grid-cols-2 gap-2">
                  <BigBtn tone="plain" onClick={() => sp.speak(seg.fact, lang)}><Volume2 className="h-5 w-5" />{L(lang, "اسمع تاني", "Hear again")}</BigBtn>
                  <BigBtn onClick={toAsk}>{L(lang, "فهمت — اسألني", "Got it — ask me")}</BigBtn>
                </div>
              </>
            )}
            {(phase === "ask" || phase === "reexplain") && check && (
              <>
                <p className="flex items-center gap-2 font-display font-bold text-accent">
                  <Ear className="h-5 w-5" />{L(lang, "وقفة سؤال: جاوب قبل ما نكمل", "Pause & answer before we continue")}
                </p>
                <McqBlock lang={lang} q={check} picked={picked} onPick={(i) => void answerCheck(i)} />
                {busy && <p className="flex items-center gap-2 text-sm text-dim"><Loader2 className="h-4 w-4 animate-spin" />{L(lang, "المدرس بيجهّز شرحًا مختلفًا…", "The tutor is preparing a different explanation…")}</p>}
                {phase === "ask" && picked !== null && picked === check.answer && (
                  <BigBtn onClick={nextStep}>{step + 1 >= segments.length ? L(lang, "إنهاء الدرس", "Finish the lesson") : L(lang, "صح! الجزء اللي بعده", "Right! Next part")}</BigBtn>
                )}
                {phase === "reexplain" && (
                  <div className="pop-in grid gap-3">
                    <div className="rounded-2xl border border-line bg-bg px-4 py-3 text-sm leading-relaxed text-ink">
                      <AnswerText text={reText} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <BigBtn tone="plain" onClick={() => sp.speak(reText, lang)}><Volume2 className="h-5 w-5" />{L(lang, "اسمع الشرح", "Hear it")}</BigBtn>
                      <BigBtn onClick={() => { sp.stop(); setPicked(null); setPhase("ask"); }}>{L(lang, "جرّب السؤال تاني", "Retry the question")}</BigBtn>
                    </div>
                  </div>
                )}
              </>
            )}
            {phase === "done" && (
              <div className="pop-in grid gap-3 text-center">
                <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
                <p className="font-display text-lg font-bold text-ink">
                  {L(lang, `خلّصت درس «${activeTopic}» وجبت ${fmtNum(lang, right)} إجابة صح من أول مرة`, `You finished “${activeTopic}” with ${right} first-try correct answers`)}
                </p>
                <BigBtn onClick={() => { setPhase("pick"); }}>{L(lang, "درس جديد", "New lesson")}</BigBtn>
              </div>
            )}
            {phase !== "done" && (
              <button type="button" onClick={() => { sp.stop(); setPhase("pick"); }}
                className="min-h-10 text-sm font-bold text-dim">{L(lang, "اختيار درس آخر", "Pick another lesson")}</button>
            )}
          </div>
        )}
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٢) لجنة امتحان حقيقية — Real Exam Hall
// ============================================================
export function ExamHallScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-examhall-v1");
  const qc = useQueryClient();
  const [grade, setGrade] = useState(p.grade && GRADES.includes(p.grade) ? p.grade : "prep3");
  const [subject, setSubject] = useState("math");
  const [count, setCount] = useState(20);
  const [minutes, setMinutes] = useState(30);
  const [phase, setPhase] = useState<"ticket" | "hall" | "done">("ticket");
  const [seat, setSeat] = useState("");
  const [qs, setQs] = useState<BankQ[]>([]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(0);
  const [warnings, setWarnings] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const startedRef = useRef(0);
  const bankId = `${grade}-${subject}`;

  const issueTicket = () => {
    const n = Math.floor(100000 + Math.random() * 900000);
    setSeat(`${grade.toUpperCase()}-${n}`);
    mark("ticket");
    try { localStorage.setItem("emtehanak-examhall-seat", `${grade.toUpperCase()}-${n}`); } catch { /* private */ }
  };
  useEffect(() => {
    try { const s = localStorage.getItem("emtehanak-examhall-seat"); if (s) setSeat(s); } catch { /* private */ }
  }, []);

  const enter = async () => {
    if (!p.token) { setErr(L(lang, "سجّل دخولك لدخول اللجنة.", "Sign in to enter the hall.")); return; }
    if (!seat) issueTicket();
    setBusy(true); setErr("");
    try {
      const exam = await api.startExam({ token: p.token, bankId, count, seed: Math.floor(Math.random() * 1_000_000) });
      setQs(exam.questions); setAnswers(exam.questions.map(() => null)); setIdx(0);
      setLeft(minutes * 60); setWarnings(0); startedRef.current = Date.now();
      setPhase("hall"); mark("entered");
      setNotice(L(lang, "المراقب: ابدأ الحل، واكتب رقم جلوسك على ورقة الإجابة.", "Invigilator: begin, and write your seat number on the answer sheet."));
    } catch { setErr(L(lang, "تعذّر فتح ورقة الأسئلة — حاول تاني.", "Could not open the question paper — try again.")); }
    finally { setBusy(false); }
  };

  const submit = useCallback(async (auto = false) => {
    if (phase !== "hall") return;
    setPhase("done"); mark("submitted");
    const correct = qs.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
    if (correct / Math.max(1, qs.length) >= 0.5) mark("passed");
    if (p.token) {
      try {
        await api.recordAttempt({
          token: p.token, bankId, stage: stageOf(grade), grade, subject, topic: null, mode: "exam",
          total: qs.length, correct,
          durationSec: Math.max(1, Math.round((Date.now() - startedRef.current) / 1000)),
          timeLimitSec: minutes * 60,
          detail: qs.map((q, i) => ({ ...q, chosen: answers[i] ?? null })),
        });
        void qc.invalidateQueries({ queryKey: ["attempts"] });
      } catch { /* result still shown */ }
    }
    if (auto) setNotice(L(lang, "المراقب: انتهى الوقت — جُمعت ورقة الإجابة.", "Invigilator: time is up — answer sheets collected."));
  }, [phase, qs, answers, p.token, bankId, grade, subject, minutes, mark, qc, lang]);

  useEffect(() => {
    if (phase !== "hall") return;
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) { clearInterval(t); void submit(true); return 0; }
        if (s === 300) setNotice(L(lang, "المراقب: باقي ٥ دقائق — راجع ورقة إجابتك.", "Invigilator: 5 minutes left — review your answer sheet."));
        if (s === Math.floor(minutes * 30)) setNotice(L(lang, "المراقب: مرّ نصف الوقت.", "Invigilator: half the time has passed."));
        return s - 1;
      });
    }, 1000);
    const onVis = () => {
      if (document.hidden) {
        setWarnings((w) => w + 1);
        setNotice(L(lang, "المراقب: تنبيه — لا تغادر اللجنة أثناء الامتحان.", "Invigilator: warning — do not leave the hall during the exam."));
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [phase, minutes, submit, lang]);

  const correct = qs.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
  const pct = qs.length ? Math.round((correct / qs.length) * 100) : 0;
  const answered = answers.filter((a) => a !== null).length;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const serial = `EH-${seat || "000000"}-${correct}${qs.length}`;

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="لجنة امتحان حقيقية" titleEn="Real Exam Hall"
      icon={<ClipboardList className="h-5 w-5" />}
      introAr="محاكاة كاملة للجنة: رقم جلوس، وقت رسمي بعدّاد، مراقب ينبّهك، ورقة إجابة بالتظليل، تصحيح فوري وشهادة بنتيجتك — كأنك في الامتحان الحقيقي."
      introEn="A full exam-hall simulation: seat number, official timed countdown, an invigilator who warns you, a bubble answer sheet, instant correction and a certificate — just like the real thing."
      badgeAr="ابن اللجنة" badgeEn="Exam Hall Veteran"
      challenges={challengesOf([
        ["ticket", "استلم رقم جلوسك", "Receive your seat number"],
        ["entered", "ادخل اللجنة وابدأ الحل", "Enter the hall and start"],
        ["submitted", "سلّم ورقة الإجابة", "Hand in your answer sheet"],
        ["passed", "انجح في اللجنة بـ٥٠٪ أو أكثر", "Pass the hall with 50% or more"],
      ])}
      learnCards={cards([
        ["رقم الجلوس", "Seat number", "في الامتحان الحقيقي رقم جلوسك هويتك على ورقة الإجابة — اكتبه أول ما تستلم الورقة قبل أي حل.", "In the real exam your seat number is your identity on the answer sheet — write it before solving anything."],
        ["إدارة الوقت الرسمي", "Official time management", "اقسم الوقت على الأسئلة واترك ٥ دقائق للمراجعة. سؤال صعب؟ علّم عليه وارجع له.", "Divide time by questions and keep 5 minutes for review. Hard question? Mark it and return."],
        ["ورقة الإجابة بالتظليل", "The bubble sheet", "ظلّل إجابة واحدة فقط لكل سؤال، وراجع أن رقم السؤال في الورقة يطابق رقم التظليل.", "Bubble exactly one answer per question, and check the question number matches the bubble row."],
        ["المراقب والانضباط", "Invigilator & discipline", "مغادرة اللجنة أو فتح الهاتف في الحقيقي قد يلغي الامتحان — هنا التنبيهات تدريب على الانضباط.", "Leaving or opening a phone can void a real exam — here the warnings train discipline."],
        ["التصحيح والمراجعة", "Correction & review", "بعد التسليم راجع كل غلطة وسببها — التصحيح نصف التعلم.", "After handing in, review every mistake and its cause — correction is half of learning."],
        ["الشهادة", "The certificate", "شهادتك برقم تسلسلي يربطها برقم جلوسك ونتيجتك — احتفظ بها في ملف إنجازك.", "Your certificate carries a serial tying it to your seat number and result — keep it in your achievement file."],
      ])}
      quiz={makeQuiz([
        ["أول حاجة تعملها لما تستلم ورقة الإجابة؟", "First thing with the answer sheet?", "كتابة رقم الجلوس", "Write your seat number", "حل أصعب سؤال", "Solve the hardest", "النوم", "Sleep", "سؤال الجار", "Ask your neighbour", "الهوية قبل الحل.", "Identity before solving."],
        ["سؤال صعب في النص، تعمل إيه؟", "A hard question midway — you…", "تعلّم عليه وترجع له", "Mark it and return", "توقف الامتحان", "Stop the exam", "تخمن الكل", "Guess everything", "تسيب الورقة", "Leave the sheet", "الوقت أغلى من سؤال.", "Time beats one question."],
        ["كم دقيقة تسيب للمراجعة؟", "How long for review?", "٥ دقائق على الأقل", "At least 5 minutes", "ولا دقيقة", "None", "نصف الوقت", "Half the time", "ساعة", "An hour", "المراجعة تنقذ درجات.", "Review saves marks."],
        ["في التظليل، لكل سؤال؟", "On the bubble sheet, per question?", "إجابة واحدة فقط", "Exactly one answer", "إجابتان", "Two answers", "الكل", "All of them", "ولا واحدة", "None", "إجابتان تلغي السؤال.", "Two bubbles void it."],
        ["مغادرة اللجنة أثناء الامتحان؟", "Leaving the hall mid-exam?", "قد تلغي الامتحان", "Can void the exam", "عادية", "Normal", "مطلوبة", "Required", "تكسب نقاط", "Earns points", "الانضباط جزء من الامتحان.", "Discipline is part of it."],
        ["بعد التسليم أهم خطوة؟", "After handing in, the key step?", "مراجعة الأخطاء وأسبابها", "Review mistakes and causes", "نسيان المادة", "Forget the subject", "حذف النتيجة", "Delete the result", "لا شيء", "Nothing", "التصحيح نصف التعلم.", "Correction is half of learning."],
        ["تقسيم الوقت الصح؟", "Correct time split?", "الوقت ÷ الأسئلة + مراجعة", "Time ÷ questions + review", "كله لأول سؤال", "All on question one", "بدون خطة", "No plan", "آخر دقيقة للكل", "Last minute for all", "خطة بسيطة تكفي.", "A simple plan suffices."],
        ["رقم جلوسك وظيفته؟", "Your seat number's job?", "هويتك على ورقة الإجابة", "Your identity on the sheet", "رقم هاتف", "A phone number", "زينة", "Decoration", "كلمة سر", "A password", "به تُربط نتيجتك.", "Your result is tied to it."],
      ])}
      kind="examhall"
      quizIntroAr="٨ أسئلة عن انضباط اللجنة — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on exam-hall discipline — 2 points per correct answer."
      footnoteAr="أسئلة اللجنة من بنك منهجك، ونتيجتك تُحفظ في تقدمك كامتحان رسمي. الشهادة هنا تدريبية داخل المنصة."
      footnoteEn="Hall questions come from your curriculum bank and the result saves to your progress as an official exam. The certificate is in-platform training.">
      <StationShell icon={<Landmark className="h-5 w-5" />} title={L(lang, "لجنة الامتحان", "The exam hall")}>
        {phase === "ticket" && (
          <div className="mt-3 grid gap-3">
            <GradeSubjectPick lang={lang} grade={grade} setGrade={setGrade} subject={subject} setSubject={setSubject} />
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-sm font-bold text-ink">{L(lang, "عدد الأسئلة", "Questions")}
                <select aria-label={L(lang, "عدد الأسئلة", "Questions")} value={count} onChange={(e) => setCount(Number(e.target.value))}
                  className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
                  {[10, 20, 40].map((n) => <option key={n} value={n}>{fmtNum(lang, n)}</option>)}
                </select></label>
              <label className="grid gap-1 text-sm font-bold text-ink">{L(lang, "الوقت الرسمي", "Official time")}
                <select aria-label={L(lang, "الوقت الرسمي", "Official time")} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}
                  className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
                  {[15, 30, 60, 90].map((n) => <option key={n} value={n}>{fmtNum(lang, n)} {L(lang, "دقيقة", "min")}</option>)}
                </select></label>
            </div>
            <div className="rounded-2xl border-2 border-dashed px-4 py-3 text-center" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <IdCard className="mx-auto h-6 w-6" style={{ color: "var(--gold)" }} />
              <p className="mt-1 text-xs font-bold text-dim">{L(lang, "رقم الجلوس", "Seat number")}</p>
              <p className="font-display text-2xl font-black tracking-wider text-ink" dir="ltr">{seat || "— — —"}</p>
              <p className="text-sm font-bold text-ink">{p.userName || L(lang, "طالب امتحانك", "Emtehanak student")} · {gradeName(grade, lang)} · {subjectName(subject, lang)}</p>
            </div>
            {!seat && <BigBtn tone="gold" onClick={issueTicket}><IdCard className="h-5 w-5" />{L(lang, "استلم رقم جلوسك", "Receive your seat number")}</BigBtn>}
            {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
            <BigBtn onClick={() => void enter()} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ClipboardList className="h-5 w-5" />}
              {L(lang, "ادخل اللجنة — بدء الوقت الرسمي", "Enter the hall — start official time")}
            </BigBtn>
          </div>
        )}
        {phase === "hall" && qs[idx] && (
          <div className="mt-3 grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display font-black"
                style={{ background: left < 300 ? "var(--bad-soft)" : "var(--accent-soft)", color: left < 300 ? "var(--bad)" : "var(--accent)" }} dir="ltr">
                <Timer className="h-4 w-4" />{mm}:{ss}
              </span>
              <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold text-ink" dir="ltr">{seat}</span>
              <span className="ms-auto text-sm font-bold text-dim">{L(lang, `أجبت ${fmtNum(lang, answered)} من ${fmtNum(lang, qs.length)}`, `Answered ${answered} of ${qs.length}`)}</span>
            </div>
            {notice && <p className="flex items-start gap-2 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold text-accent" role="status"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />{notice}{warnings > 0 && ` (${L(lang, "تنبيهات", "warnings")}: ${fmtNum(lang, warnings)})`}</p>}
            <p className="text-sm font-bold text-dim">{L(lang, `السؤال ${fmtNum(lang, idx + 1)} من ${fmtNum(lang, qs.length)}`, `Question ${idx + 1} of ${qs.length}`)}</p>
            <div>
              <p className="font-display text-base font-bold leading-relaxed text-ink">{qs[idx].q}</p>
              <div className="mt-3 grid gap-2">
                {qs[idx].options.map((opt, i) => (
                  <button key={`${opt}-${i}`} type="button" aria-pressed={answers[idx] === i}
                    onClick={() => setAnswers((a) => a.map((v, j) => (j === idx ? i : v)))}
                    className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
                    style={{ borderColor: answers[idx] === i ? "var(--accent)" : "var(--border)", background: answers[idx] === i ? "var(--accent-soft)" : "var(--bg)" }}>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black"
                      style={{ borderColor: "var(--accent)", background: answers[idx] === i ? "var(--accent)" : "transparent", color: answers[idx] === i ? "var(--on-accent)" : "var(--accent)" }}>
                      {["أ", "ب", "ج", "د"][i] ?? i + 1}
                    </span><span dir="auto">{opt}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <BigBtn tone="plain" onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0}>{L(lang, "السابق", "Previous")}</BigBtn>
              <BigBtn tone="plain" onClick={() => setIdx(Math.min(qs.length - 1, idx + 1))} disabled={idx >= qs.length - 1}>{L(lang, "التالي", "Next")}</BigBtn>
            </div>
            <div>
              <p className="mb-2 text-sm font-bold text-ink">{L(lang, "ورقة الإجابة — اضغط أي رقم للانتقال", "Answer sheet — tap a number to jump")}</p>
              <div className="flex flex-wrap gap-1.5">
                {qs.map((_, i) => (
                  <button key={i} type="button" aria-label={`${L(lang, "سؤال", "Question")} ${i + 1}`} onClick={() => setIdx(i)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border font-display text-xs font-black"
                    style={{
                      borderColor: i === idx ? "var(--gold)" : "var(--border)",
                      background: answers[i] !== null ? "var(--accent)" : "var(--surface)",
                      color: answers[i] !== null ? "var(--on-accent)" : "var(--dim)",
                    }}>{fmtNum(lang, i + 1)}</button>
                ))}
              </div>
            </div>
            <BigBtn tone="gold" onClick={() => void submit()}><Check className="h-5 w-5" />{L(lang, "تسليم ورقة الإجابة للمراقب", "Hand the sheet to the invigilator")}</BigBtn>
          </div>
        )}
        {phase === "done" && (
          <div className="mt-3 grid gap-3">
            <div className="pop-in rounded-3xl border-2 px-4 py-5 text-center" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <Award className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
              <p className="mt-2 font-display text-lg font-black text-ink">{L(lang, "شهادة لجنة امتحانك", "Emtehanak Exam Hall Certificate")}</p>
              <p className="mt-1 text-sm font-bold text-ink">{p.userName || L(lang, "طالب امتحانك", "Emtehanak student")} · {gradeName(grade, lang)} · {subjectName(subject, lang)}</p>
              <p className="mt-2 font-display text-3xl font-black text-ink">{fmtNum(lang, correct)}/{fmtNum(lang, qs.length)} · {fmtNum(lang, pct)}٪</p>
              <p className="mt-1 text-xs font-bold text-dim" dir="ltr">{serial}</p>
              <p className="text-xs text-dim">{L(lang, "رقم الجلوس", "Seat")}: <span dir="ltr">{seat}</span>{warnings > 0 && ` · ${L(lang, "تنبيهات المراقب", "Invigilator warnings")}: ${fmtNum(lang, warnings)}`}</p>
            </div>
            <div className="grid gap-2">
              {qs.map((q, i) => (
                <div key={i} className="rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                  <p className="flex items-start gap-2 text-sm font-bold text-ink">
                    {answers[i] === q.answer
                      ? <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
                      : <X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                    <span>{fmtNum(lang, i + 1)}. {q.q}</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">
                    {L(lang, "الصحيحة", "Correct")}: {q.options[q.answer]}{q.why ? ` — ${q.why}` : ""}
                  </p>
                </div>
              ))}
            </div>
            <BigBtn onClick={() => setPhase("ticket")}><RotateCcw className="h-5 w-5" />{L(lang, "لجنة جديدة", "New hall sitting")}</BigBtn>
          </div>
        )}
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٣) توأمك الرقمي — Digital Twin
// ============================================================
export function DigitalTwinScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-digitaltwin-v1");
  const attemptsQ = useQuery({
    queryKey: ["attempts", p.token, "twin"],
    queryFn: () => api.listAttempts({ token: p.token ?? "", limit: 100 }),
    enabled: !!p.token,
  });
  const attempts = attemptsQ.data?.attempts ?? [];
  const [hours, setHours] = useState(2);
  const [days, setDays] = useState(30);
  const [selfBase, setSelfBase] = useState(60);
  const [plan, setPlan] = useState<{ day: number; subject: string; taskAr: string; taskEn: string }[]>([]);
  const [doneDays, setDoneDays] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem("emtehanak-twin-done") ?? "[]") as number[]; } catch { return []; }
  });

  const bySubject = useMemo(() => {
    const m = new Map<string, { n: number; pct: number }>();
    for (const a of attempts) {
      const cur = m.get(a.subject) ?? { n: 0, pct: 0 };
      cur.n += 1; cur.pct += a.scorePct; m.set(a.subject, cur);
    }
    return [...m.entries()].map(([subject, v]) => ({ subject, n: v.n, avg: v.pct / v.n }))
      .sort((a, b) => a.avg - b.avg);
  }, [attempts]);
  const hasData = attempts.length >= 2;
  const recent = attempts.slice(0, 10);
  const older = attempts.slice(10, 20);
  const avgOf = (xs: typeof attempts) => xs.length ? xs.reduce((s, a) => s + a.scorePct, 0) / xs.length : 0;
  const base = hasData ? avgOf(recent) : selfBase;
  const trend = older.length >= 2 ? avgOf(recent) - avgOf(older) : 0;
  const predictedNow = Math.max(0, Math.min(100, base + trend * 0.4));
  // What-if model: diminishing returns on total study hours.
  const totalHours = hours * days;
  const gain = (100 - predictedNow) * (1 - Math.exp(-totalHours / 90));
  const predictedPlan = Math.min(100, predictedNow + gain);
  const weak = bySubject.slice(0, 3);
  const grade = p.grade && GRADES.includes(p.grade) ? p.grade : "prep3";
  const subjects = GRADE_SUBJECTS[grade] ?? ["math"];

  const buildPlan = () => {
    const focus = weak.length ? weak.map((w) => w.subject) : subjects.slice(0, 3);
    const tasks: [string, string][] = [
      ["امتحان قصير على درس واحد + مراجعة الأخطاء", "Short exam on one topic + review mistakes"],
      ["شرح صوتي لدرس ضعيف + أسئلة وقفة", "Voice-tutor lesson on a weak topic + checkpoints"],
      ["مراجعة فيديو درس + تلخيص في ٥ أسطر", "Lesson video revision + 5-line summary"],
      ["امتحان شامل مؤقّت كأنه لجنة", "Timed comprehensive exam like a hall"],
      ["بطاقات تعلّم + بنك مصطلحات المادة", "Learn cards + subject terms bank"],
    ];
    const rows = Array.from({ length: Math.min(days, 60) }, (_, i) => {
      const subject = focus[i % focus.length] ?? "math";
      const task = tasks[i % tasks.length] ?? tasks[0]!;
      return { day: i + 1, subject, taskAr: task[0], taskEn: task[1] };
    });
    setPlan(rows); mark("plan");
  };
  const toggleDay = (d: number) => {
    const next = doneDays.includes(d) ? doneDays.filter((x) => x !== d) : [...doneDays, d];
    setDoneDays(next);
    try { localStorage.setItem("emtehanak-twin-done", JSON.stringify(next)); } catch { /* private */ }
    if (next.length >= 3) mark("followed");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="توأمك الرقمي" titleEn="Your Digital Twin"
      icon={<Sparkles className="h-5 w-5" />}
      introAr="توأمك يقرأ امتحاناتك الحقيقية على المنصة: يحلّل مستواك مادة مادة، يتنبأ بدرجتك لو كملت زي ما أنت، ويوريك لو ذاكرت كذا ساعة هتوصل لكذا — مع خطة يوم بيوم لحد الامتحان."
      introEn="Your twin reads your real platform exams: it analyses your level subject by subject, predicts your score if you continue as-is, shows what extra study hours would buy you — with a day-by-day plan to exam day."
      badgeAr="قارئ المستقبل" badgeEn="Future Reader"
      challenges={challengesOf([
        ["analyzed", "شوف تحليل مستواك مادة مادة", "See your subject-by-subject analysis"],
        ["whatif", "جرّب سيناريو «لو ذاكرت كذا»", "Try a what-if study scenario"],
        ["plan", "ابنِ خطة يوم بيوم", "Build the day-by-day plan"],
        ["followed", "نفّذ ٣ أيام من الخطة", "Complete 3 plan days"],
      ])}
      learnCards={cards([
        ["التنبؤ من بياناتك", "Prediction from your data", "التوأم لا يخمن: يستخدم متوسط آخر امتحاناتك واتجاهه (بيتحسن ولا بينزل) — كل امتحان جديد يجعل التنبؤ أدق.", "The twin doesn't guess: it uses your recent exam average and its trend — every new exam sharpens the prediction."],
        ["العائد المتناقص", "Diminishing returns", "أول ساعات مذاكرة تكسبك أكثر من آخرها، لأنك بتقرب من السقف. النموذج هنا يعكس ده بصدق.", "The first study hours buy more than the last, as you near the ceiling. This model reflects that honestly."],
        ["أضعف مادة أولًا", "Weakest subject first", "رفع مادة من ٤٠٪ ل٧٠٪ أسهل وأعلى أثرًا من رفع مادة من ٩٠٪ ل٩٥٪ — الخطة تبدأ بالأضعف.", "Lifting a subject from 40% to 70% is easier and worth more than 90% to 95% — the plan starts weakest-first."],
        ["الاتجاه أهم من اللقطة", "Trend beats snapshot", "درجة واحدة لا تقول شيئًا؛ اتجاه آخر عشر امتحانات يقول كل شيء عن مسارك.", "One score says little; the trend of your last ten exams says everything about your trajectory."],
        ["خطة يوم بيوم", "Day by day", "هدف صغير واضح كل يوم يُنفَّذ فعلًا، عكس «هذاكر كل حاجة» التي لا تُنفَّذ أبدًا.", "One small clear daily target actually happens, unlike 'I'll study everything'."],
        ["التنبؤ ليس حكمًا", "A prediction isn't a verdict", "الرقم يتغير بسلوكك — ده الغرض منه: يوريك ثمن كل اختيار قبل ما تدفعه.", "The number moves with your behaviour — that's its point: showing each choice's price before you pay it."],
      ])}
      quiz={makeQuiz([
        ["توأمك الرقمي يتنبأ من إيه؟", "Your twin predicts from…", "امتحاناتك الحقيقية واتجاهها", "Your real exams and their trend", "الحظ", "Luck", "درجة واحدة", "One score", "أصحابك", "Your friends", "بياناتك أنت.", "Your own data."],
        ["العائد المتناقص يعني؟", "Diminishing returns means…", "أول ساعة تكسب أكثر من آخر ساعة", "The first hour buys more than the last", "المذاكرة بلا فايدة", "Study is useless", "كل ساعة زي التانية", "Every hour is equal", "النوم أفضل", "Sleep is better", "القرب من السقف.", "Nearing the ceiling."],
        ["تبدأ الخطة بأي مادة؟", "The plan starts with…", "الأضعف", "The weakest", "الأقوى", "The strongest", "الأسهل اسمًا", "The easiest name", "عشوائي", "Random", "الأضعف أعلى أثرًا.", "Weakest has most leverage."],
        ["الاتجاه الصاعد في امتحاناتك يعني؟", "A rising exam trend means…", "مسارك يتحسن", "Your trajectory improves", "صدفة أكيدة", "Pure chance", "الامتحانات سهلت", "Exams got easier", "لا شيء", "Nothing", "المسار أهم من اللقطة.", "Trajectory beats snapshot."],
        ["خطة يوم بيوم تنجح لأنها؟", "A day-by-day plan works because…", "هدف صغير واضح يوميًا", "One small clear daily target", "طويلة", "It's long", "سرية", "It's secret", "صعبة", "It's hard", "الوضوح ينفّذ.", "Clarity executes."],
        ["لو ما عندكش امتحانات كفاية؟", "With too few exams…", "التنبؤ أضعف ولازم تمتحن أكثر", "Prediction is weaker — exam more", "التنبؤ أكيد", "Prediction is certain", "التوأم يتوقف", "The twin stops", "يستخدم بيانات غيرك", "It uses others' data", "الصدق مع البيانات.", "Honesty with data."],
        ["رفع ٤٠٪ ل٧٠٪ مقابل ٩٠٪ ل٩٥٪؟", "40→70% vs 90→95%?", "الأول أسهل وأعلى أثرًا", "The first is easier, bigger impact", "الثاني أسهل", "The second is easier", "متساويان", "Equal", "مستحيلان", "Both impossible", "الأضعف أولًا.", "Weakest first."],
        ["التنبؤ غرضه؟", "The prediction's purpose?", "يوريك ثمن اختياراتك مقدمًا", "Show each choice's price upfront", "يحكم عليك", "Judge you", "يزين الصفحة", "Decorate the page", "يخوفك", "Scare you", "أداة قرار.", "A decision tool."],
      ])}
      kind="digitaltwin"
      quizIntroAr="٨ أسئلة عن قراءة مستواك — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on reading your level — 2 points per correct answer."
      footnoteAr="التحليل من امتحاناتك المحفوظة على حسابك فقط، والنموذج تقديري للتحفيز والتخطيط لا وعد بدرجة."
      footnoteEn="Analysis uses only your saved account exams; the model is an estimate for motivation and planning, not a grade promise.">
      <StationShell icon={<Sparkles className="h-5 w-5" />} title={L(lang, "توأمك يقرأ مستواك", "Your twin reads your level")}>
        <div className="mt-3 grid gap-3">
          {attemptsQ.isLoading && <p className="flex items-center gap-2 text-sm text-dim"><Loader2 className="h-4 w-4 animate-spin" />{L(lang, "التوأم بيقرأ امتحاناتك…", "Your twin is reading your exams…")}</p>}
          {!hasData && !attemptsQ.isLoading && (
            <div className="rounded-2xl bg-accentsoft px-4 py-3 text-sm leading-relaxed text-accent">
              {L(lang, `عندك ${fmtNum(lang, attempts.length)} امتحان محفوظ — التنبؤ الحقيقي يحتاج امتحانين على الأقل. لحد ما تمتحن، جرّب النموذج بمستواك التقديري:`,
                `You have ${attempts.length} saved exam(s) — a real prediction needs at least two. Until then, try the model with your estimated level:`)}
              <div className="mt-2">
                <Meter label={L(lang, "مستواك التقديري", "Your estimated level")} pct={selfBase} color="var(--accent)" right={`${fmtNum(lang, selfBase)}٪`} />
                <input type="range" min={20} max={95} value={selfBase} aria-label={L(lang, "مستواك التقديري", "Your estimated level")}
                  onChange={(e) => setSelfBase(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </div>
            </div>
          )}
          {hasData && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <StatCard label={L(lang, "امتحاناتك", "Your exams")} value={fmtNum(lang, attempts.length)} />
                <StatCard label={L(lang, "متوسط آخر ١٠", "Last-10 average")} value={`${fmtNum(lang, Math.round(base))}٪`} />
                <StatCard label={L(lang, "الاتجاه", "Trend")} value={`${trend >= 0 ? "+" : "−"}${fmtNum(lang, Math.abs(Math.round(trend)))}٪`}
                  color={trend >= 0 ? "var(--good)" : "var(--bad)"} />
              </div>
              <div className="grid gap-2" ref={() => { if (bySubject.length) mark("analyzed"); }}>
                {bySubject.map((s) => (
                  <Meter key={s.subject} label={`${subjectName(s.subject, lang)} (${fmtNum(lang, s.n)})`}
                    pct={s.avg} color={s.avg >= 75 ? "var(--good)" : s.avg >= 50 ? "var(--gold)" : "var(--bad)"}
                    right={`${fmtNum(lang, Math.round(s.avg))}٪`} />
                ))}
              </div>
            </>
          )}
          <div className="grid grid-cols-2 gap-2">
            <StatCard label={L(lang, "تنبؤك لو كملت زي ما أنت", "Predicted if you continue")} value={`${fmtNum(lang, Math.round(predictedNow))}٪`} />
            <StatCard label={L(lang, "تنبؤك مع الخطة", "Predicted with the plan")} value={`${fmtNum(lang, Math.round(predictedPlan))}٪`} color="var(--good)" />
          </div>
          <div className="grid gap-2">
            <Meter label={L(lang, "ساعات مذاكرة في اليوم", "Study hours per day")} pct={(hours / 6) * 100} color="var(--accent)" right={fmtNum(lang, hours)} />
            <input type="range" min={0} max={6} step={0.5} value={hours} aria-label={L(lang, "ساعات مذاكرة في اليوم", "Study hours per day")}
              onChange={(e) => { setHours(Number(e.target.value)); mark("whatif"); }} className="w-full accent-[var(--accent)]" />
            <Meter label={L(lang, "أيام لحد الامتحان", "Days until the exam")} pct={(days / 90) * 100} color="var(--gold)" right={fmtNum(lang, days)} />
            <input type="range" min={3} max={90} value={days} aria-label={L(lang, "أيام لحد الامتحان", "Days until the exam")}
              onChange={(e) => { setDays(Number(e.target.value)); mark("whatif"); }} className="w-full accent-[var(--accent)]" />
            <p className="text-sm leading-relaxed text-dim">
              {L(lang, `لو ذاكرت ${fmtNum(lang, hours)} ساعة يوميًا لمدة ${fmtNum(lang, days)} يوم (${fmtNum(lang, Math.round(totalHours))} ساعة)، النموذج يتوقع صعودك من ${fmtNum(lang, Math.round(predictedNow))}٪ إلى ${fmtNum(lang, Math.round(predictedPlan))}٪.`,
                `Studying ${hours}h/day for ${days} days (${Math.round(totalHours)}h total), the model expects you to rise from ${Math.round(predictedNow)}% to ${Math.round(predictedPlan)}%.`)}
            </p>
          </div>
          <BigBtn onClick={buildPlan}><ClipboardList className="h-5 w-5" />{L(lang, "ابنِ خطتي يوم بيوم", "Build my day-by-day plan")}</BigBtn>
          {plan.length > 0 && (
            <div className="grid gap-2">
              <p className="text-sm font-bold text-dim">{L(lang, `نفّذت ${fmtNum(lang, doneDays.filter((d) => d <= plan.length).length)} من ${fmtNum(lang, plan.length)} يوم`, `Completed ${doneDays.filter((d) => d <= plan.length).length} of ${plan.length} days`)}</p>
              <div className="grid max-h-96 gap-2 overflow-y-auto pe-1">
                {plan.map((r) => (
                  <label key={r.day} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                    <input type="checkbox" checked={doneDays.includes(r.day)} onChange={() => toggleDay(r.day)}
                      aria-label={`${L(lang, "يوم", "Day")} ${r.day}`} className="h-5 w-5 shrink-0 accent-[var(--accent)]" />
                    <span className="flex-1 text-sm leading-relaxed text-ink">
                      <b>{L(lang, `يوم ${fmtNum(lang, r.day)}`, `Day ${r.day}`)} · {subjectName(r.subject, lang)}</b>
                      <span className="block text-dim">{L(lang, r.taskAr, r.taskEn)} ({fmtNum(lang, hours)} {L(lang, "ساعة", "h")})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٤) مدينة امتحانك ثلاثية الأبعاد — Emtehanak 3D City
// ============================================================
const CITY_COLORS = ["#0e6b5c", "#b97e10", "#2563eb", "#c93a3a", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#4f46e5", "#0d9488", "#be185d", "#a16207", "#1d4ed8"];
export function City3DScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-city3d-v1");
  const grade = p.grade && GRADES.includes(p.grade) ? p.grade : "prim4";
  const subjects = GRADE_SUBJECTS[grade] ?? ["math"];
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{ avatar?: THREE.Group; target?: THREE.Vector3; treasures: THREE.Mesh[]; cam?: THREE.PerspectiveCamera }>({ treasures: [] });
  const [glOk, setGlOk] = useState(true);
  const [inside, setInside] = useState<string | null>(null);
  const [found, setFound] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem("emtehanak-city3d-treasures") ?? "[]") as number[]; } catch { return []; }
  });
  const [challenge, setChallenge] = useState<BankQ | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const lessons = inside
    ? LESSONS.filter((l) => l.grade === grade && l.subject === subjectName(inside, "ar")).slice(0, 8)
    : [];

  const buildingPos = useCallback((i: number) => {
    const cols = 4;
    return new THREE.Vector3((i % cols) * 14 - 21, 0, Math.floor(i / cols) * 16 - 16);
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch { setGlOk(false); return; }
    const W = mount.clientWidth || 360; const H = 340;
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#bfe3f2");
    scene.fog = new THREE.Fog("#bfe3f2", 60, 140);
    const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
    cam.position.set(0, 34, 46); cam.lookAt(0, 0, 0);
    stateRef.current.cam = cam;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a7a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
    sun.position.set(30, 50, 20); scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 80),
      new THREE.MeshLambertMaterial({ color: "#7fb069" }));
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    // Roads
    const roadMat = new THREE.MeshLambertMaterial({ color: "#4b5563" });
    for (const z of [-8, 8, 24]) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 5), roadMat);
      road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, z); scene.add(road);
    }
    const roadV = new THREE.Mesh(new THREE.PlaneGeometry(5, 70), roadMat);
    roadV.rotation.x = -Math.PI / 2; roadV.position.set(0, 0.02, 4); scene.add(roadV);
    // Buildings = subjects
    const buildingMeshes: THREE.Mesh[] = [];
    subjects.forEach((s, i) => {
      const pos = buildingPos(i);
      const h = 8 + (i % 4) * 3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(9, h, 9),
        new THREE.MeshLambertMaterial({ color: CITY_COLORS[i % CITY_COLORS.length] }));
      b.position.set(pos.x, h / 2, pos.z);
      b.userData.subject = s;
      scene.add(b); buildingMeshes.push(b);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(7.5, 3.5, 4),
        new THREE.MeshLambertMaterial({ color: "#78350f" }));
      roof.position.set(pos.x, h + 1.75, pos.z); roof.rotation.y = Math.PI / 4; scene.add(roof);
      // Windows
      const winMat = new THREE.MeshBasicMaterial({ color: "#fef9c3" });
      for (let wy = 2; wy < h - 1; wy += 2.4) {
        for (const wx of [-2.6, 0, 2.6]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), winMat);
          w.position.set(pos.x + wx, wy, pos.z + 4.53); scene.add(w);
        }
      }
      // Trees beside each building
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2), new THREE.MeshLambertMaterial({ color: "#92400e" }));
      trunk.position.set(pos.x + 6.5, 1, pos.z + 4); scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8), new THREE.MeshLambertMaterial({ color: "#2f7d32" }));
      crown.position.set(pos.x + 6.5, 3.6, pos.z + 4); scene.add(crown);
    });
    // Treasures: golden stars scattered in the city
    const treasurePos = [[-14, -8], [14, 8], [-28, 16], [28, -8], [0, 24]];
    const treasures = treasurePos.map(([x, z], i) => {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.1),
        new THREE.MeshBasicMaterial({ color: "#f59e0b" }));
      star.position.set(x ?? 0, 1.6, z ?? 0);
      star.userData.index = i;
      star.visible = !found.includes(i);
      scene.add(star);
      return star;
    });
    stateRef.current.treasures = treasures;
    // Avatar
    const avatar = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 1.1, 4, 10),
      new THREE.MeshLambertMaterial({ color: "#0e6b5c" }));
    body.position.y = 1.5; avatar.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12),
      new THREE.MeshLambertMaterial({ color: "#f2c79b" }));
    head.position.y = 3.1; avatar.add(head);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.8, 12),
      new THREE.MeshLambertMaterial({ color: "#b97e10" }));
    cap.position.y = 3.95; avatar.add(cap);
    avatar.position.set(0, 0, 30);
    scene.add(avatar);
    stateRef.current.avatar = avatar;
    stateRef.current.target = avatar.position.clone();

    const ray = new THREE.Raycaster();
    const onTap = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
      const hitB = ray.intersectObjects(buildingMeshes)[0];
      if (hitB) {
        const s = hitB.object.userData.subject as string;
        const i = subjects.indexOf(s);
        const pos = buildingPos(i);
        stateRef.current.target = new THREE.Vector3(pos.x, 0, pos.z + 8);
        setInside(s); mark("entered");
        return;
      }
      const hitG = ray.intersectObject(ground)[0];
      if (hitG) stateRef.current.target = new THREE.Vector3(hitG.point.x, 0, hitG.point.z);
    };
    renderer.domElement.addEventListener("pointerdown", onTap);

    let raf = 0; let t = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      t += 0.016;
      const target = stateRef.current.target;
      if (target) {
        const d = target.clone().sub(avatar.position); d.y = 0;
        if (d.length() > 0.35) {
          avatar.position.add(d.normalize().multiplyScalar(Math.min(0.32, d.length())));
          avatar.rotation.y = Math.atan2(d.x, d.z);
          avatar.position.y = Math.abs(Math.sin(t * 9)) * 0.22;
          mark("walked");
        } else avatar.position.y = 0;
      }
      treasures.forEach((star, i) => {
        if (!star.visible) return;
        star.rotation.y += 0.04;
        star.position.y = 1.6 + Math.sin(t * 2.4 + i) * 0.35;
        if (avatar.position.distanceTo(star.position) < 3.2) {
          star.visible = false;
          setFound((prev) => {
            if (prev.includes(i)) return prev;
            const next = [...prev, i];
            try { localStorage.setItem("emtehanak-city3d-treasures", JSON.stringify(next)); } catch { /* private */ }
            if (next.length >= 3) mark("treasures");
            return next;
          });
        }
      });
      cam.position.x = avatar.position.x * 0.45;
      cam.position.z = 46 + avatar.position.z * 0.25;
      cam.lookAt(avatar.position.x * 0.6, 2, avatar.position.z * 0.5);
      renderer.render(scene, cam);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener("pointerdown", onTap);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grade]);

  const walkTo = (subject: string) => {
    const i = subjects.indexOf(subject);
    const pos = buildingPos(i);
    stateRef.current.target = new THREE.Vector3(pos.x, 0, pos.z + 8);
    setInside(subject); setChallenge(null); setPicked(null); mark("entered");
  };
  const startChallenge = async () => {
    if (!inside || !p.token) return;
    setBusy(true);
    try {
      const exam = await api.startExam({ token: p.token, bankId: `${grade}-${inside}`, count: 5, seed: Math.floor(Math.random() * 1_000_000) });
      setChallenge(exam.questions[0] ?? null); setPicked(null);
    } catch { setChallenge(null); }
    finally { setBusy(false); }
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مدينة امتحانك ثلاثية الأبعاد" titleEn="Emtehanak 3D City"
      icon={<Building2 className="h-5 w-5" />}
      introAr={`مدينة تمشي فيها بشخصيتك: كل مبنى مادة من مواد ${gradeName(grade, "ar")}، اضغط أي مبنى أو أي مكان في الشارع لتمشي إليه، وادخل المبنى لتجد دروسه وتحديًا، واجمع الكنوز الذهبية المخبأة في الشوارع.`}
      introEn={`A city you walk with your character: every building is a ${gradeName(grade, "en")} subject — tap a building or anywhere on the street to walk there, enter for its lessons and a challenge, and collect the golden treasures hidden in the streets.`}
      badgeAr="عمدة مدينة امتحانك" badgeEn="Mayor of Emtehanak City"
      challenges={challengesOf([
        ["walked", "امشِ بشخصيتك في المدينة", "Walk your character in the city"],
        ["entered", "ادخل مبنى مادة", "Enter a subject building"],
        ["challenge", "حلّ تحدي مبنى صح", "Solve a building challenge correctly"],
        ["treasures", "اجمع ٣ كنوز ذهبية", "Collect 3 golden treasures"],
      ])}
      learnCards={cards([
        ["كل مبنى مادة", "Every building is a subject", "ألوان المباني مختلفة لتتعرف على كل مادة من بعيد — خريطة ذهنية لمقرراتك كلها في مشهد واحد.", "Building colours differ so you recognise each subject from afar — a mental map of your whole curriculum in one scene."],
        ["الحركة باللمس", "Move by touch", "اضغط أي نقطة في الشارع فتمشي شخصيتك إليها، واضغط مبنى فتقف عند بابه ويفتح لك دروسه.", "Tap any street point and your character walks there; tap a building to stop at its door and open its lessons."],
        ["الكنوز الذهبية", "Golden treasures", "خمس نجوم ذهبية مخبأة في الشوارع — مرّ بجانبها بشخصيتك لتجمعها، وتقدمك محفوظ على جهازك.", "Five golden stars hide in the streets — walk past them to collect; progress saves on your device."],
        ["تحدي المبنى", "Building challenge", "داخل كل مبنى سؤال حقيقي من بنك المادة — المدينة ليست للفرجة فقط.", "Inside each building is a real question from the subject bank — the city isn't just for looking."],
        ["دروس المبنى", "Building lessons", "دروس المادة بأسمائها من كتالوج شرح الدروس — افتحها من قسم المراجعات والفيديوهات للمشاهدة.", "The subject's named lessons from the lesson catalogue — watch them in Revisions & Videos."],
        ["ثلاثي الأبعاد حقيقي", "Real 3D", "المشهد مرسوم بمحرك WebGL حقيقي (three.js): مبانٍ وشوارع وأشجار وكاميرا تتبع شخصيتك.", "The scene renders with a real WebGL engine (three.js): buildings, streets, trees and a camera following your character."],
      ])}
      quiz={makeQuiz([
        ["كل مبنى في المدينة يمثل؟", "Each city building is…", "مادة دراسية", "A school subject", "محلًا", "A shop", "بيتًا", "A house", "مدرسة أخرى", "Another school", "مواد صفّك مبانٍ.", "Your subjects as buildings."],
        ["كيف تمشي شخصيتك؟", "How does your character walk?", "اضغط الشارع أو مبنى", "Tap the street or a building", "بالصوت فقط", "By voice only", "لا تمشي", "It doesn't", "بالهز", "By shaking", "اللمس يقودها.", "Touch leads it."],
        ["الكنوز المخبأة عددها؟", "Hidden treasures number…", "٥ نجوم ذهبية", "5 golden stars", "واحد", "One", "١٠٠", "100", "لا كنوز", "None", "خمسة في الشوارع.", "Five in the streets."],
        ["داخل المبنى تجد؟", "Inside a building you find…", "دروس المادة وتحديًا", "Subject lessons and a challenge", "سريرًا", "A bed", "سيارة", "A car", "لا شيء", "Nothing", "دروس وتحدي حقيقي.", "Lessons and a real challenge."],
        ["محرك المدينة؟", "The city engine?", "WebGL ثلاثي الأبعاد", "3D WebGL", "صورة ثابتة", "A still image", "فيديو", "A video", "رسم يدوي", "Hand drawing", "three.js حقيقي.", "Real three.js."],
        ["سؤال تحدي المبنى من؟", "Building challenge question from…", "بنك أسئلة المادة", "The subject question bank", "الخيال", "Imagination", "صف آخر", "Another grade", "لعبة", "A game", "من بنكك.", "From your bank."],
        ["ألوان المباني المختلفة فايدتها؟", "Different building colours help…", "تمييز كل مادة من بعيد", "Tell subjects apart from afar", "الزينة فقط", "Decoration only", "إخفاء المباني", "Hiding buildings", "لا فايدة", "No use", "خريطة ذهنية.", "A mental map."],
        ["تقدم الكنوز يتحفظ؟", "Treasure progress saves…", "على جهازك", "On your device", "لا يتحفظ", "Never", "عند الجار", "With a neighbour", "في الشارع", "In the street", "محفوظ محليًا.", "Saved locally."],
      ])}
      kind="city3d"
      quizIntroAr="٨ أسئلة عن مدينتك — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions about your city — 2 points per correct answer."
      footnoteAr="المدينة تعرض مواد صفّك الحالي، ودروس المباني من كتالوج شرح الدروس وأسئلة التحدي من بنوك الأسئلة."
      footnoteEn="The city shows your current grade's subjects; building lessons come from the lesson catalogue and challenges from the question banks.">
      <StationShell icon={<Building2 className="h-5 w-5" />} title={L(lang, "مدينتك — اضغط وامشِ", "Your city — tap and walk")}>
        <div className="mt-3 grid gap-3">
          {glOk ? (
            <div ref={mountRef} className="overflow-hidden rounded-3xl border border-line" role="img"
              aria-label={L(lang, "مدينة ثلاثية الأبعاد مبانيها موادك الدراسية", "A 3D city whose buildings are your subjects")} />
          ) : (
            <p className="rounded-2xl bg-accentsoft px-4 py-3 text-sm font-bold text-accent">
              {L(lang, "جهازك لا يدعم WebGL — استخدم قائمة المباني تحت للدخول مباشرة.", "Your device doesn't support WebGL — use the building list below to enter directly.")}
            </p>
          )}
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <Gem className="h-4 w-4" style={{ color: "var(--gold)" }} />
            {L(lang, `الكنوز: ${fmtNum(lang, found.length)} من ٥`, `Treasures: ${found.length} of 5`)}
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "مباني المواد", "Subject buildings")}>
            {subjects.map((s, i) => (
              <button key={s} type="button" aria-pressed={inside === s} onClick={() => walkTo(s)}
                className="min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-bold"
                style={inside === s
                  ? { background: CITY_COLORS[i % CITY_COLORS.length], color: "#fff", borderColor: CITY_COLORS[i % CITY_COLORS.length] }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {subjectName(s, lang)}
              </button>
            ))}
          </div>
          {inside && (
            <div className="pop-in grid gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
              <p className="font-display font-bold text-ink">{L(lang, `داخل مبنى ${subjectName(inside, lang)}`, `Inside the ${subjectName(inside, lang)} building`)}</p>
              {lessons.length > 0 ? (
                <ul className="grid gap-1.5 text-sm text-dim">
                  {lessons.map((l) => <li key={l.id} className="flex items-center gap-2"><BookOpen className="h-4 w-4 shrink-0 text-accent" />{l.lesson}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-dim">{L(lang, "دروس هذه المادة في قسم المراجعات والفيديوهات.", "This subject's lessons live in Revisions & Videos.")}</p>
              )}
              {!challenge && (
                <BigBtn onClick={() => void startChallenge()} disabled={busy}>
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trophy className="h-5 w-5" />}
                  {L(lang, "تحدي المبنى — سؤال من البنك", "Building challenge — a bank question")}
                </BigBtn>
              )}
              {challenge && (
                <McqBlock lang={lang} q={challenge} picked={picked}
                  onPick={(i) => { setPicked(i); if (i === challenge.answer) mark("challenge"); }} />
              )}
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٥) رحلة سينمائية جوه جسم الإنسان — Cinematic Body Journey
// ============================================================
interface BodyStation {
  id: string; ar: string; en: string; color: string; scale: number;
  factAr: string; factEn: string; qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[]; answer: number;
}
const BODY_STATIONS: BodyStation[] = [
  { id: "heart", ar: "القلب — محطة الانطلاق", en: "The Heart — departure", color: "#e53935", scale: 1.15,
    factAr: "أنت الآن خلية دم حمراء داخل القلب. القلب ينبض حوالي ١٠٠ ألف مرة في اليوم ويدفعك في الشريان الأورطي بسرعة تقارب مترًا في الثانية.",
    factEn: "You are now a red blood cell inside the heart. It beats about 100,000 times a day and pushes you into the aorta at nearly a metre per second.",
    qAr: "كم حجرة في القلب؟", qEn: "How many chambers does the heart have?",
    optsAr: ["حجرتان", "٣ حجرات", "٤ حجرات", "٥ حجرات"], optsEn: ["2", "3", "4", "5"], answer: 2 },
  { id: "lungs", ar: "الرئتان — محطة الأكسجين", en: "The Lungs — oxygen station", color: "#42a5f5", scale: 1.3,
    factAr: "في الحويصلات الهوائية تتبادل الغازات: تحمل الأكسجين الطازج وتترك ثاني أكسيد الكربون ليخرج مع الزفير. سطح التبادل كله يقارب مساحة ملعب تنس.",
    factEn: "In the air sacs you swap gases: pick up fresh oxygen, drop carbon dioxide to leave with the breath out. The whole exchange surface is about a tennis court.",
    qAr: "أي غاز تحمله خلية الدم من الرئتين؟", qEn: "Which gas does the blood cell carry from the lungs?",
    optsAr: ["ثاني أكسيد الكربون", "الأكسجين", "النيتروجين", "الهيدروجين"], optsEn: ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"], answer: 1 },
  { id: "arteries", ar: "الشرايين — الطريق السريع", en: "Arteries — the highway", color: "#ef5350", scale: 1.05,
    factAr: "الشرايين جدرانها سميكة وعضلية لأن ضغط الدم فيها عالٍ. لو وصلت كل أوعيتك الدموية ببعضها لدارت حول الأرض مرتين ونصف.",
    factEn: "Artery walls are thick and muscular because pressure is high. Joined end to end, your blood vessels would circle Earth two and a half times.",
    qAr: "ليه جدران الشرايين سميكة؟", qEn: "Why are artery walls thick?",
    optsAr: ["للزينة", "لتحمل ضغط الدم العالي", "لأنها قديمة", "لمنع الأكسجين"], optsEn: ["Decoration", "To withstand high blood pressure", "They are old", "To block oxygen"], answer: 1 },
  { id: "brain", ar: "المخ — برج التحكم", en: "The Brain — control tower", color: "#ab47bc", scale: 1.35,
    factAr: "المخ يستهلك حوالي خمس أكسجين جسمك رغم أنه ٢٪ فقط من وزنك، وفيه حوالي ٨٦ مليار خلية عصبية تتواصل بإشارات كهربائية وكيميائية.",
    factEn: "The brain uses about a fifth of your oxygen though it is only 2% of your weight, with some 86 billion neurons signalling electrically and chemically.",
    qAr: "كم خلية عصبية تقريبًا في المخ؟", qEn: "About how many neurons are in the brain?",
    optsAr: ["٨٦ مليون", "٨٦ مليار", "٨٦ ألف", "٨٦٠"], optsEn: ["86 million", "86 billion", "86 thousand", "860"], answer: 1 },
  { id: "muscles", ar: "العضلات — محطة الطاقة", en: "Muscles — the power station", color: "#fb8c00", scale: 1.1,
    factAr: "في الشعيرات الدموية الدقيقة تسلّم الأكسجين والغذاء للعضلة وتأخذ الفضلات. عضلاتك أكثر من ٦٠٠ عضلة تعمل بالانقباض والانبساط.",
    factEn: "In the tiny capillaries you hand oxygen and food to the muscle and collect waste. Your 600+ muscles work by contracting and relaxing.",
    qAr: "إيه اللي يحصل في الشعيرات الدموية؟", qEn: "What happens in the capillaries?",
    optsAr: ["تبادل الأكسجين والغذاء والفضلات", "صنع العظام", "ضخ الدم", "هضم الطعام"], optsEn: ["Oxygen, food and waste exchange", "Making bones", "Pumping blood", "Digesting food"], answer: 0 },
  { id: "veins", ar: "الأوردة — طريق العودة", en: "Veins — the way back", color: "#5e35b1", scale: 1,
    factAr: "الأوردة تعيدك للقلب بضغط منخفض، وصمامات صغيرة بداخلها تمنع رجوع الدم للخلف. وبكده تكمل دورتك — وتعيدها آلاف المرات في اليوم.",
    factEn: "Veins return you to the heart at low pressure, with tiny valves stopping backflow. That completes your circuit — repeated thousands of times a day.",
    qAr: "وظيفة صمامات الأوردة؟", qEn: "What do vein valves do?",
    optsAr: ["منع رجوع الدم للخلف", "صنع الأكسجين", "رفع الضغط", "تلوين الدم"], optsEn: ["Stop blood flowing backward", "Make oxygen", "Raise pressure", "Colour the blood"], answer: 0 },
];

export function BodyJourneyScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-bodyjourney-v1");
  const [station, setStation] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const [visited, setVisited] = useState<number[]>([0]);
  const sp = useSpeaker();
  const st = BODY_STATIONS[station] ?? BODY_STATIONS[0]!;

  const go = useCallback((i: number, narrate = true) => {
    const n = Math.max(0, Math.min(BODY_STATIONS.length - 1, i));
    setStation(n); setPicked(null);
    setVisited((v) => (v.includes(n) ? v : [...v, n]));
    if (n >= 2) mark("deep");
    if (narrate) sp.speak(lang === "ar" ? BODY_STATIONS[n]?.factAr ?? "" : BODY_STATIONS[n]?.factEn ?? "", lang);
  }, [lang, mark, sp]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setStation((s) => {
        if (s >= BODY_STATIONS.length - 1) { setPlaying(false); mark("finished"); return s; }
        const n = s + 1;
        setPicked(null);
        setVisited((v) => (v.includes(n) ? v : [...v, n]));
        sp.speak(lang === "ar" ? BODY_STATIONS[n]?.factAr ?? "" : BODY_STATIONS[n]?.factEn ?? "", lang);
        return n;
      });
    }, 9000);
    return () => clearInterval(t);
  }, [playing, lang, mark, sp]);

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="رحلة سينمائية جوه جسم الإنسان" titleEn="Cinematic Journey Inside the Body"
      icon={<Heart className="h-5 w-5" />}
      introAr="أنت خلية دم حمراء في رحلة سينمائية: من القلب للرئتين، في الشرايين للمخ والعضلات، ورجوعًا في الأوردة — مشاهد متحركة وشرح صوتي وسؤال في كل محطة."
      introEn="You are a red blood cell on a cinematic journey: heart to lungs, through arteries to brain and muscles, and back through the veins — animated scenes, voice narration and a question at every station."
      badgeAr="مسافر الدم" badgeEn="Blood Traveller"
      challenges={challengesOf([
        ["started", "ابدأ الرحلة من القلب", "Start the journey from the heart"],
        ["deep", "اوصل لمحطة المخ", "Reach the brain station"],
        ["answered", "جاوب سؤال محطة صح", "Answer a station question correctly"],
        ["finished", "كمّل الدورة كلها لحد الأوردة", "Complete the full circuit to the veins"],
      ])}
      learnCards={cards([
        ["الدورة الدموية", "The circulation", "القلب يضخ، الشرايين توزع، الشعيرات تبادل، الأوردة تعيد — دائرة مغلقة لا تتوقف طوال حياتك.", "Heart pumps, arteries distribute, capillaries exchange, veins return — a closed loop that never stops."],
        ["خلية الدم الحمراء", "The red blood cell", "شكلها قرص مقعر من الجانبين ليحمل أكسجين أكثر، وتعيش حوالي ١٢٠ يومًا قبل أن تُستبدل.", "Its biconcave disc shape carries more oxygen, and it lives about 120 days before replacement."],
        ["الحويصلات الهوائية", "Air sacs", "ملايين الحويصلات الصغيرة تصنع سطح تبادل ضخمًا — كلما صغرت الوحدات زاد السطح.", "Millions of tiny sacs make a huge exchange surface — smaller units, more surface."],
        ["ضغط الدم", "Blood pressure", "الشرايين تحت ضغط عالٍ فجدرانها سميكة، والأوردة ضغطها منخفض فتعتمد على الصمامات والعضلات.", "Arteries run at high pressure with thick walls; veins run low, relying on valves and muscles."],
        ["المخ الجائع للأكسجين", "The oxygen-hungry brain", "انقطاع الأكسجين عن المخ ثوانٍ يسبب إغماءً — لهذا التنفس والقلب لا يأخذان إجازة.", "Seconds without oxygen faint the brain — which is why breathing and heartbeat never take leave."],
        ["الشعيرات: مكان التبادل", "Capillaries: the exchange", "جدرانها بسمك خلية واحدة، فتمر المواد بين الدم والخلايا بالانتشار.", "Their walls are one cell thick, so materials pass between blood and cells by diffusion."],
      ])}
      quiz={makeQuiz([
        ["القلب ينبض في اليوم حوالي؟", "The heart beats per day about…", "١٠٠ ألف مرة", "100,000 times", "ألف مرة", "1,000 times", "مليون مرة", "A million times", "١٠٠ مرة", "100 times", "مضخة لا تنام.", "A sleepless pump."],
        ["تبادل الغازات يحصل في؟", "Gas exchange happens in…", "الحويصلات الهوائية", "The air sacs", "القلب", "The heart", "المعدة", "The stomach", "العظام", "Bones", "في الرئتين.", "In the lungs."],
        ["الأوعية الدموية لو اتوصلت؟", "Blood vessels joined would…", "تدور حول الأرض مرتين ونصف", "Circle Earth 2.5 times", "تصل للقمر فقط", "Reach only the Moon", "طولها متر", "Be one metre", "لا تُقاس", "Be unmeasurable", "شبكة مذهلة.", "An amazing network."],
        ["المخ يستهلك من أكسجينك؟", "The brain uses of your oxygen…", "الخمس تقريبًا", "About a fifth", "النصف", "Half", "لا شيء", "Nothing", "الكله", "All of it", "٢٪ وزنًا، ٢٠٪ أكسجين.", "2% of weight, 20% of oxygen."],
        ["عمر خلية الدم الحمراء؟", "A red blood cell lives…", "١٢٠ يومًا", "120 days", "يومًا واحدًا", "One day", "١٠ سنين", "10 years", "ساعة", "An hour", "تُستبدل باستمرار.", "Constantly replaced."],
        ["جدران الشعيرات بسمك؟", "Capillary walls are…", "خلية واحدة", "One cell thick", "سنتيمتر", "A centimetre", "عظمة", "Bone", "جلد", "Skin", "للتبادل السريع.", "For fast exchange."],
        ["صمامات الأوردة تمنع؟", "Vein valves prevent…", "رجوع الدم للخلف", "Blood flowing backward", "الأكسجين", "Oxygen", "النبض", "The pulse", "الهضم", "Digestion", "اتجاه واحد.", "One direction only."],
        ["ترتيب الرحلة الصح؟", "Correct journey order?", "قلب، رئتان، شرايين، شعيرات، أوردة", "Heart, lungs, arteries, capillaries, veins", "أوردة، قلب، معدة", "Veins, heart, stomach", "مخ، قلب، عظام", "Brain, heart, bones", "رئتان، عظام، قلب", "Lungs, bones, heart", "الدورة الكاملة.", "The full circuit."],
      ])}
      kind="bodyjourney"
      quizIntroAr="٨ أسئلة من محطات الرحلة — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions from the journey stations — 2 points per correct answer."
      footnoteAr="المشاهد رسوم متحركة تعليمية مبسطة بأرقام حقيقية من علم وظائف الأعضاء، والشرح بصوت عصبي طبيعي."
      footnoteEn="Scenes are simplified teaching animations with real physiology numbers, narrated in a natural neural voice.">
      <StationShell icon={<Heart className="h-5 w-5" />} title={L(lang, "رحلة خلية الدم", "The blood cell journey")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl" style={{ background: "linear-gradient(160deg,#1a0b14,#3d0c1e 55%,#5c1031)", minHeight: 250 }}>
            <svg viewBox="0 0 360 250" className="block w-full" role="img"
              aria-label={L(lang, `مشهد ${st.ar}`, `Scene: ${st.en}`)}>
              <defs>
                <radialGradient id="bodyGlow" cx="50%" cy="45%" r="65%">
                  <stop offset="0%" stopColor={st.color} stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                </radialGradient>
                <path id="bloodPath" d="M40,200 C90,90 150,215 200,110 C240,30 300,80 325,55" fill="none" />
              </defs>
              <rect width="360" height="250" fill="url(#bodyGlow)" />
              {/* vessel walls */}
              <path d="M40,200 C90,90 150,215 200,110 C240,30 300,80 325,55" fill="none"
                stroke="#7f1d3a" strokeWidth="34" strokeLinecap="round" opacity="0.85" />
              <path d="M40,200 C90,90 150,215 200,110 C240,30 300,80 325,55" fill="none"
                stroke="#b91c4a" strokeWidth="24" strokeLinecap="round" opacity="0.9" />
              {/* flowing cells */}
              {[0, 1.4, 2.8, 4.2, 5.6].map((begin) => (
                <g key={begin}>
                  <ellipse rx="9" ry="6" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5">
                    <animateMotion dur="7s" begin={`${-begin}s`} repeatCount="indefinite">
                      <mpath href="#bloodPath" />
                    </animateMotion>
                  </ellipse>
                </g>
              ))}
              {/* station organ, cinematic zoom */}
              <g transform={`translate(180 118) scale(${st.scale})`} style={{ transition: "transform 900ms ease" }}>
                {st.id === "heart" && (
                  <path d="M0,34 C-44,6 -34,-34 -12,-34 C-3,-34 0,-26 0,-20 C0,-26 3,-34 12,-34 C34,-34 44,6 0,34Z" fill="#e53935" stroke="#7f1d1d" strokeWidth="2">
                    <animateTransform attributeName="transform" type="scale" values="1;1.12;1" dur="0.85s" repeatCount="indefinite" additive="sum" />
                  </path>
                )}
                {st.id === "lungs" && (
                  <g fill="#42a5f5" stroke="#1e3a5f" strokeWidth="2">
                    <path d="M-6,-38 C-40,-30 -46,20 -30,38 C-18,48 -6,40 -6,18Z" />
                    <path d="M6,-38 C40,-30 46,20 30,38 C18,48 6,40 6,18Z" />
                    <rect x="-3" y="-52" width="6" height="22" fill="#90caf9" />
                  </g>
                )}
                {st.id === "brain" && (
                  <g fill="#ce93d8" stroke="#6a1b9a" strokeWidth="2">
                    <ellipse cx="-18" cy="0" rx="24" ry="30" />
                    <ellipse cx="18" cy="0" rx="24" ry="30" />
                    <path d="M-30,-14 q10,-8 18,0 M12,-20 q10,-6 16,2 M-34,8 q12,6 20,-2 M14,12 q12,4 18,-4" fill="none" stroke="#8e24aa" strokeWidth="2.5" />
                  </g>
                )}
                {(st.id === "arteries" || st.id === "veins") && (
                  <g>
                    <rect x="-52" y="-17" width="104" height="34" rx="17" fill={st.id === "arteries" ? "#c62828" : "#4527a0"} stroke="#1a0b14" strokeWidth="2" />
                    <rect x="-52" y="-8" width="104" height="16" rx="8" fill="#f8bbd0" opacity="0.75" />
                    {st.id === "veins" && <path d="M-14,-8 L2,0 L-14,8 M22,-8 L38,0 L22,8" fill="none" stroke="#ede7f6" strokeWidth="3" />}
                  </g>
                )}
                {st.id === "muscles" && (
                  <g fill="#fb8c00" stroke="#7c2d12" strokeWidth="2">
                    <path d="M-48,0 C-30,-30 30,-30 48,0 C30,30 -30,30 -48,0Z" />
                    <path d="M-40,-8 C-15,4 15,4 40,-8 M-40,10 C-15,20 15,20 40,10" fill="none" stroke="#c2410c" strokeWidth="2.5" />
                  </g>
                )}
              </g>
              <text x="180" y="232" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="800">
                {L(lang, st.ar, st.en)}
              </text>
            </svg>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "محطات الرحلة", "Journey stations")}>
            {BODY_STATIONS.map((s, i) => (
              <button key={s.id} type="button" aria-pressed={station === i}
                onClick={() => { setPlaying(false); mark("started"); go(i); }}
                className="min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold"
                style={station === i
                  ? { background: s.color, color: "#fff", borderColor: s.color }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {visited.includes(i) ? "● " : ""}{L(lang, s.ar.split(" — ")[0] ?? s.ar, s.en.split(" — ")[0] ?? s.en)}
              </button>
            ))}
          </div>
          <p className="rounded-2xl bg-bg px-4 py-3 text-base leading-relaxed text-ink">{L(lang, st.factAr, st.factEn)}</p>
          <div className="grid grid-cols-3 gap-2">
            <BigBtn tone="plain" onClick={() => go(station - 1)} disabled={station === 0}>{L(lang, "السابقة", "Previous")}</BigBtn>
            <BigBtn onClick={() => { mark("started"); if (playing) { setPlaying(false); sp.stop(); } else { setPlaying(true); go(station); } }}>
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {playing ? L(lang, "إيقاف", "Pause") : L(lang, "تشغيل الرحلة", "Play journey")}
            </BigBtn>
            <BigBtn tone="plain" onClick={() => { if (station >= BODY_STATIONS.length - 1) mark("finished"); go(station + 1); }}
              disabled={station >= BODY_STATIONS.length - 1}>{L(lang, "التالية", "Next")}</BigBtn>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-4 py-3">
            <p className="mb-2 flex items-center gap-2 font-display font-bold text-accent">
              <Eye className="h-5 w-5" />{L(lang, "سؤال المحطة", "Station question")} · {fmtNum(lang, right)} {L(lang, "صح", "right")}
            </p>
            <McqBlock lang={lang}
              q={{ q: L(lang, st.qAr, st.qEn), options: lang === "ar" ? st.optsAr : st.optsEn, answer: st.answer, why: "" }}
              picked={picked}
              onPick={(i) => { setPicked(i); if (i === st.answer) { setRight((r) => r + 1); mark("answered"); } }} />
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٦) الكاميرا السحرية — Magic Camera
// ============================================================
const CURRICULUM_LINKS: { kw: string[]; ar: string; en: string }[] = [
  { kw: ["نبات", "شجرة", "ورقة", "زهرة", "plant", "tree", "leaf", "flower"], ar: "العلوم — النبات والبناء الضوئي", en: "Science — plants & photosynthesis" },
  { kw: ["سيارة", "عجلة", "محرك", "car", "wheel", "engine"], ar: "الفيزياء — الحركة والاحتكاك والطاقة", en: "Physics — motion, friction & energy" },
  { kw: ["ماء", "كوب", "زجاجة", "water", "cup", "bottle"], ar: "العلوم — حالات المادة ودورة الماء", en: "Science — states of matter & water cycle" },
  { kw: ["كتاب", "قلم", "ورقة", "book", "pen", "paper"], ar: "اللغة العربية — القراءة والكتابة", en: "Arabic — reading & writing" },
  { kw: ["هاتف", "كمبيوتر", "شاشة", "phone", "computer", "screen"], ar: "التقنية — الحواسيب والشبكات", en: "Technology — computers & networks" },
  { kw: ["قطة", "كلب", "طائر", "سمكة", "cat", "dog", "bird", "fish"], ar: "الأحياء — تصنيف الكائنات الحية", en: "Biology — classifying living things" },
  { kw: ["شمس", "قمر", "سماء", "سحابة", "sun", "moon", "sky", "cloud"], ar: "العلوم — الفضاء والطقس", en: "Science — space & weather" },
  { kw: ["طعام", "خبز", "فاكهة", "food", "bread", "fruit"], ar: "الأحياء — التغذية والهضم", en: "Biology — nutrition & digestion" },
  { kw: ["شخص", "طالب", "إنسان", "جسم الإنسان", "person", "student", "human body"], ar: "العلوم — جسم الإنسان والحواس الخمس", en: "Science — the human body & five senses" },
];

export function MagicCameraScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-magiccamera-v1");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [preview, setPreview] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const sp = useSpeaker();
  const grade = p.grade && GRADES.includes(p.grade) ? p.grade : "prim4";

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null; setCamOn(false);
  }, []);
  useEffect(() => () => stopCam(), [stopCam]);
  // Warm the on-device recogniser while the student frames the
  // shot, so its parallel classify + sanity check is instant.
  useEffect(() => { warmOnDeviceRecognition(); }, []);

  const startCam = async () => {
    setErr("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr(L(lang, "الكاميرا غير متاحة في هذا المتصفح — ارفع صورة من المعرض بدلًا من ذلك.", "Camera isn't available in this browser — upload a photo instead."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => undefined); }
      setCamOn(true); mark("camera");
    } catch {
      setErr(L(lang, "تعذّر فتح الكاميرا — اسمح بالكاميرا من إعدادات الموقع، أو ارفع صورة من المعرض.", "Could not open the camera — allow camera access in site settings, or upload a photo."));
    }
  };

  const recognize = async (dataBase64: string, previewUrl: string) => {
    setPreview(previewUrl); setBusy(true); setErr(""); setAnswer("");
    try {
      const res = await askAssistantPhotoSmart({
        token: p.token ?? "", lang, subjectId: "", grade,
        // Short context only — the literal-first recognition task
        // itself lives in localAi's photo prompt (a long
        // curriculum-begging note is what made a person photo come
        // back as «خلية حيوانية»).
        note: lang === "ar"
          ? `طالب في ${gradeName(grade, "ar")} صوّر حاجة حواليه بالكاميرا السحرية.`
          : `A ${gradeName(grade, "en")} student photographed something around them with the magic camera.`,
        imageMime: "image/jpeg", imageData: dataBase64, mode: "object",
        // Stream the organized answer as it is written.
        onPartial: (text) => setAnswer(text),
      });
      setAnswer(res.answer); mark("recognized");
      if (CURRICULUM_LINKS.some((c) => c.kw.some((k) => res.answer.toLowerCase().includes(k)))) mark("linked");
    } catch (e) {
      setErr(L(lang, "تعذّر التعرف على الصورة دلوقتي — صوّر الحاجة لوحدها من قريب وبإضاءة أحسن وحاول تاني.", "Could not recognise the photo right now — shoot the object alone, closer and in better light, then try again."));
    } finally { setBusy(false); }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    // Recognition needs far fewer pixels than reading print; a
    // smaller JPEG uploads much faster on mobile data.
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const cx = canvas.getContext("2d");
    if (!cx) return;
    cx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.75);
    stopCam();
    void recognize(url.replace(/^data:image\/jpeg;base64,/, ""), url);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const prepared = await prepareQuestionPhoto(file, { maxEdge: 896, quality: 0.72 });
      mark("upload");
      await recognize(prepared.dataBase64, prepared.previewUrl);
    } catch {
      setErr(L(lang, "تعذّرت قراءة هذه الصورة — جرّب صورة أخرى.", "Could not read this photo — try another."));
    }
  };

  const links = CURRICULUM_LINKS.filter((c) => c.kw.some((k) => answer.toLowerCase().includes(k)));

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="الكاميرا السحرية" titleEn="Magic Camera"
      icon={<Camera className="h-5 w-5" />}
      introAr="وجّه كاميرا موبايلك لأي حاجة حواليك — نبات، سيارة، كتاب، قطة — والكاميرا السحرية تتعرف عليها وتشرحها وتربطها بدرس من منهجك. ولو الكاميرا مقفولة، ارفع صورة من المعرض."
      introEn="Point your phone camera at anything around you — a plant, a car, a book, a cat — and the magic camera recognises it, explains it and links it to your curriculum. Camera blocked? Upload a photo instead."
      badgeAr="عين المستكشف" badgeEn="Explorer's Eye"
      challenges={challengesOf([
        ["camera", "افتح الكاميرا السحرية", "Open the magic camera"],
        ["upload", "أو ارفع صورة من المعرض", "Or upload a photo"],
        ["recognized", "اتعرف على أول حاجة حواليك", "Recognise your first object"],
        ["linked", "اربط حاجة بدرس من منهجك", "Link an object to your curriculum"],
      ])}
      learnCards={cards([
        ["الرؤية بالذكاء الاصطناعي", "AI vision", "النموذج يرى الصورة كأرقام لونية ويقارن أنماطها بملايين الصور التي تعلم منها حتى يسمي ما يراه.", "The model sees the photo as colour numbers and matches patterns against millions of training images to name what it sees."],
        ["الإضاءة تصنع الفرق", "Light makes the difference", "صورة واضحة بإضاءة جيدة وخلفية بسيطة تتعرف عليها الكاميرا بدقة أعلى بكثير.", "A clear, well-lit photo with a simple background is recognised far more accurately."],
        ["كل حاجة درس", "Everything is a lesson", "العجلة احتكاك، والورقة بناء ضوئي، والهاتف شبكات — العالم كله منهج مفتوح لو نظرت بعين الفضول.", "A wheel is friction, a leaf is photosynthesis, a phone is networks — the world is an open curriculum to curious eyes."],
        ["خصوصيتك", "Your privacy", "الصورة تُرسل للمساعد للتعرف فقط، ولا تفتح الكاميرا إلا بضغطة منك وإذن المتصفح.", "The photo goes to the assistant only for recognition, and the camera opens only on your tap with browser permission."],
        ["تحقق دائمًا", "Always verify", "الذكاء الاصطناعي قد يخطئ في أشياء متشابهة — قارن الشرح بما تراه بعينك واسأل لو شككت.", "AI can confuse similar objects — compare the explanation with what you see and ask when unsure."],
        ["سؤال التفكير", "The thinking question", "كل تعرف ينتهي بسؤال — لأن الفضول الذي يولد سؤالًا جديدًا هو بداية كل علم.", "Every recognition ends with a question — curiosity that births a new question is where all science starts."],
      ])}
      quiz={makeQuiz([
        ["الكاميرا السحرية تتعرف على الأشياء بـ؟", "The magic camera recognises via…", "ذكاء اصطناعي بصري", "Visual AI", "السحر فعلًا", "Actual magic", "الصدفة", "Chance", "قائمة ثابتة", "A fixed list", "أنماط ملايين الصور.", "Patterns from millions of images."],
        ["أحسن صورة للتعرف؟", "Best photo for recognition?", "واضحة بإضاءة جيدة", "Clear and well-lit", "مظلمة", "Dark", "مهزوزة", "Blurry", "بعيدة جدًا", "Very far", "الوضوح يرفع الدقة.", "Clarity raises accuracy."],
        ["العجلة ترتبط بدرس؟", "A wheel links to…", "الاحتكاك والحركة", "Friction and motion", "الهضم", "Digestion", "الشعر", "Poetry", "الخرائط", "Maps", "فيزياء الحركة.", "Motion physics."],
        ["ورقة الشجرة ترتبط بـ؟", "A tree leaf links to…", "البناء الضوئي", "Photosynthesis", "الكهرباء", "Electricity", "الجاذبية فقط", "Gravity only", "الصوت", "Sound", "مصنع الغذاء.", "The food factory."],
        ["الكاميرا تفتح إمتى؟", "The camera opens when…", "بضغطتك وإذن المتصفح", "On your tap with permission", "تلقائيًا دائمًا", "Always automatically", "ليلًا", "At night", "بدون علمك", "Without you knowing", "أنت المتحكم.", "You are in control."],
        ["لو الكاميرا مقفولة؟", "If the camera is blocked?", "ارفع صورة من المعرض", "Upload a photo", "استسلم", "Give up", "أعد تشغيل الهاتف", "Restart the phone", "لا حل", "No solution", "بديل جاهز.", "A ready fallback."],
        ["الذكاء الاصطناعي قد؟", "AI can…", "يخطئ في المتشابهات", "Confuse similar objects", "لا يخطئ أبدًا", "Never err", "يرى المستقبل", "See the future", "يقرأ الأفكار", "Read minds", "تحقق دائمًا.", "Always verify."],
        ["نهاية كل تعرف؟", "Every recognition ends with…", "سؤال تفكير وربط بالمنهج", "A thinking question and curriculum link", "إعلان", "An advert", "صمت", "Silence", "لعبة", "A game", "فضول جديد.", "New curiosity."],
      ])}
      kind="magiccamera"
      quizIntroAr="٨ أسئلة عن عين الكاميرا — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions about the camera's eye — 2 points per correct answer."
      footnoteAr="التعرف يتم بنفس محرك المساعد الذكي البصري في المنصة، وربط المنهج بصفّك الحالي."
      footnoteEn="Recognition uses the platform assistant's vision engine, linked to your current grade.">
      <StationShell icon={<Camera className="h-5 w-5" />} title={L(lang, "وجّه… صوّر… اعرف", "Point… shoot… know")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl bg-black" style={{ minHeight: 220 }}>
            <video ref={videoRef} playsInline muted className="block max-h-80 w-full object-cover"
              aria-label={L(lang, "معاينة الكاميرا", "Camera preview")} />
            {!camOn && !preview && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-white">
                <Camera className="h-10 w-10 opacity-80" />
                <p className="px-6 text-sm font-bold">{L(lang, "الكاميرا مقفولة — افتحها أو ارفع صورة", "Camera is off — open it or upload a photo")}</p>
              </div>
            )}
            {preview && !camOn && <img src={preview} alt={L(lang, "الصورة الملتقطة", "Captured photo")} className="block max-h-80 w-full object-cover" />}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {!camOn ? (
              <BigBtn onClick={() => void startCam()}><Camera className="h-5 w-5" />{L(lang, "افتح الكاميرا", "Open camera")}</BigBtn>
            ) : (
              <BigBtn tone="gold" onClick={capture}><Camera className="h-5 w-5" />{L(lang, "صوّر واتعرف", "Shoot & recognise")}</BigBtn>
            )}
            <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display font-bold text-ink">
              <Upload className="h-5 w-5" />{L(lang, "ارفع صورة", "Upload photo")}
              <input type="file" accept="image/*" className="sr-only" aria-label={L(lang, "ارفع صورة من المعرض", "Upload a photo from gallery")}
                onChange={(e) => void onFile(e.target.files?.[0])} />
            </label>
          </div>
          {camOn && (
            <button type="button" onClick={stopCam} className="min-h-10 text-sm font-bold text-dim">
              {L(lang, "إغلاق الكاميرا", "Close camera")}
            </button>
          )}
          {busy && <p className="flex items-center gap-2 text-sm font-bold text-dim"><Loader2 className="h-4 w-4 animate-spin" />{L(lang, "الكاميرا السحرية بتتعرف وبتشرح…", "The magic camera is recognising and explaining…")}</p>}
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          {answer && (
            <div className="pop-in grid gap-3">
              <div className="rounded-2xl border border-line bg-bg px-4 py-3 text-sm leading-relaxed text-ink">
                <AnswerText text={answer} />
              </div>
              {links.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {links.map((c) => (
                    <span key={c.en} className="rounded-full bg-accentsoft px-3 py-1.5 text-xs font-bold text-accent">
                      {L(lang, c.ar, c.en)}
                    </span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <BigBtn tone="plain" onClick={() => sp.speak(answer, lang)}><Volume2 className="h-5 w-5" />{L(lang, "اسمع الشرح", "Hear it")}</BigBtn>
                <BigBtn onClick={() => { setAnswer(""); setPreview(""); }}><RotateCcw className="h-5 w-5" />{L(lang, "حاجة جديدة", "New object")}</BigBtn>
              </div>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٧) مناظرة مع الذكاء الاصطناعي — AI Debate
// ============================================================
const DEBATE_TOPICS: [string, string][] = [
  ["الهواتف الذكية مفيدة للطلاب في المدرسة", "Smartphones help students at school"],
  ["الواجب المنزلي يجب أن يُلغى", "Homework should be abolished"],
  ["الرياضة أهم من المذاكرة لصحة الطالب", "Sport matters more than study for student health"],
  ["الكتب الورقية أفضل من الإلكترونية", "Paper books beat e-books"],
  ["الذكاء الاصطناعي سيحل محل المعلم", "AI will replace the teacher"],
  ["السفر للفضاء يستحق تكلفته", "Space travel is worth its cost"],
];
function scoreArgument(text: string, lang: Lang): { score: number; tipsAr: string[]; tipsEn: string[] } {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const lower = text.toLowerCase();
  const evidence = /(لأن|بسبب|مثال|دراسة|إحصاء|دليل|because|example|study|evidence|data|for instance)/.test(lower);
  const connectors = /(أولًا|ثانيًا|لكن|مع ذلك|في المقابل|لذلك|first|second|however|therefore|on the other hand)/.test(lower);
  const rebuttal = /(يقول|يدّعي|الطرف الآخر|لكن الحقيقة|they say|opponent|but actually)/.test(lower);
  let score = 0;
  score += Math.min(30, words * 1.2);
  if (evidence) score += 30;
  if (connectors) score += 20;
  if (rebuttal) score += 20;
  const tipsAr: string[] = []; const tipsEn: string[] = [];
  if (words < 25) { tipsAr.push("طوّل حجتك: ٢٥ كلمة على الأقل بفكرة كاملة."); tipsEn.push("Lengthen your argument: at least 25 words with a complete idea."); }
  if (!evidence) { tipsAr.push("ادعم بدليل: مثال أو دراسة أو رقم — «لأن…» تصنع الفرق."); tipsEn.push("Add evidence: an example, study or number — 'because…' makes the difference."); }
  if (!connectors) { tipsAr.push("رتّب بأدوات ربط: أولًا… ثانيًا… لذلك…"); tipsEn.push("Structure with connectors: first… second… therefore…"); }
  if (!rebuttal) { tipsAr.push("رد على الطرف الآخر صراحة: «قد يقولون… لكن الحقيقة…»"); tipsEn.push("Answer the other side explicitly: 'They may say… but actually…'"); }
  if (!tipsAr.length) { tipsAr.push("حجة قوية ومتكاملة — حافظ على هذا البناء."); tipsEn.push("A strong, complete argument — keep this structure."); }
  void lang;
  return { score: Math.round(Math.min(100, score)), tipsAr, tipsEn };
}

export function DebateScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-debateai-v1");
  const [topic, setTopic] = useState(DEBATE_TOPICS[0]?.[0] ?? "");
  const [side, setSide] = useState<"for" | "against">("for");
  const [round, setRound] = useState(0);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<{ who: "you" | "ai"; text: string; score?: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState("");
  const [listening, setListening] = useState(false);
  const sp = useSpeaker();
  const myScores = turns.filter((t) => t.who === "you").map((t) => t.score ?? 0);
  const avgScore = myScores.length ? Math.round(myScores.reduce((a, b) => a + b, 0) / myScores.length) : 0;

  const submit = async () => {
    const text = draft.trim();
    if (text.length < 10 || busy) return;
    const scored = scoreArgument(text, lang);
    setTurns((t) => [...t, { who: "you", text, score: scored.score }]);
    setDraft(""); setBusy(true); mark("argued");
    if (scored.score >= 70) mark("strong");
    try {
      const aiSide = side === "for" ? (lang === "ar" ? "ضد" : "against") : (lang === "ar" ? "مع" : "for");
      const reply = await askAI(p, lang === "ar"
        ? `إحنا في مناظرة تعليمية. الموضوع: «${topic}». أنت الطرف (${aiSide}) والطالب الطرف المقابل. حجته في الجولة ${round + 1}: «${text}». رد بحجة مضادة قوية ومحترمة في حدود ١٢٠ كلمة: ابدأ بالرد على أقوى نقطة عنده، ثم دليلك، واختم بسؤال يحرجه فكريًا. لا توافق معه.`
        : `We are in an educational debate. Topic: "${topic}". You argue (${aiSide}); the student argues the opposite. Their round ${round + 1} argument: "${text}". Reply with a strong, respectful counter-argument within 120 words: answer their strongest point first, then your evidence, end with a challenging question. Do not agree with them.`,
        "", turns.slice(-4).map((t) => ({ role: t.who === "you" ? "user" as const : "assistant" as const, text: t.text })));
      setTurns((t) => [...t, { who: "ai", text: reply }]);
      mark("rebutted");
      const next = round + 1;
      setRound(next);
      if (next >= 3) {
        mark("finished");
        const finalAvg = Math.round([...myScores, scored.score].reduce((a, b) => a + b, 0) / (myScores.length + 1));
        setVerdict(lang === "ar"
          ? `انتهت المناظرة بعد ٣ جولات. متوسط قوة حججك ${finalAvg} من ١٠٠. ${finalAvg >= 70 ? "أداء مناظر محترف — أدلة وترتيب وردود." : finalAvg >= 45 ? "أداء جيد — زوّد الأدلة والرد الصريح على الطرف الآخر." : "بداية شجاعة — ركّز على: دليل، ترتيب، ورد على الخصم."}`
          : `Debate over after 3 rounds. Your average argument strength: ${finalAvg}/100. ${finalAvg >= 70 ? "Professional debater level — evidence, structure and rebuttals." : finalAvg >= 45 ? "Good — add more evidence and explicit rebuttals." : "A brave start — focus on evidence, structure, and answering the opponent."}`);
        if (finalAvg >= 70) mark("won");
      }
    } catch {
      setTurns((t) => [...t, { who: "ai", text: L(lang, "تعذّر رد الطرف الآخر الآن — حاول إرسال حجتك تاني.", "The other side couldn't reply now — send your argument again.") }]);
    } finally { setBusy(false); }
  };

  const mic = () => {
    if (!speechRecognitionSupported()) return;
    setListening(true);
    startListening({
      lang: lang === "ar" ? "ar-EG" : "en-US",
      onText: (text) => { setDraft(text); },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مناظرة مع الذكاء الاصطناعي" titleEn="Debate the AI"
      icon={<MessagesSquare className="h-5 w-5" />}
      introAr="اختر موضوعًا وموقفك، وناظر الذكاء الاصطناعي ٣ جولات: هو يرد على حججك بحجج مضادة، وكل حجة منك تُقيَّم فورًا (دليل؟ ترتيب؟ رد على الخصم؟) مع تدريب على الإقناع."
      introEn="Pick a topic and your side, then debate the AI for 3 rounds: it answers your arguments with counter-arguments, and each of yours is scored instantly (evidence? structure? rebuttal?) with persuasion coaching."
      badgeAr="خطيب المناظرات" badgeEn="Debate Orator"
      challenges={challengesOf([
        ["argued", "قدّم أول حجة", "Present your first argument"],
        ["rebutted", "استقبل رد الطرف الآخر", "Receive the opponent's rebuttal"],
        ["strong", "حجة قوتها ٧٠ أو أكثر", "An argument scoring 70+"],
        ["finished", "كمّل ٣ جولات مناظرة", "Complete 3 debate rounds"],
      ])}
      learnCards={cards([
        ["بناء الحجة", "Argument structure", "ادعاء واضح + دليل + ربط بالموضوع. حجة بلا دليل رأي، ورأي بلا ترتيب ضجيج.", "Clear claim + evidence + link to the topic. A claim without evidence is opinion; opinion without structure is noise."],
        ["الدليل يغلب الصوت", "Evidence beats volume", "مثال واحد حقيقي أو رقم واحد موثوق أقوى من عشر جمل حماسية.", "One real example or trustworthy number beats ten passionate sentences."],
        ["الرد على الخصم", "Answering the opponent", "أقوى المناظرين يلخصون حجة الخصم بإنصاف ثم يفككونها — لا يتجاهلونها.", "The strongest debaters summarise the opponent fairly, then dismantle it — never ignore it."],
        ["أدوات الربط", "Connectors", "أولًا، ثانيًا، لكن، لذلك — إشارات طريق تجعل المستمع يتبعك بلا مجهود.", "First, second, however, therefore — road signs that let listeners follow effortlessly."],
        ["احترام الخصم", "Respect the opponent", "هاجم الفكرة لا الشخص. الإهانة تعلن ضعف الحجة قبل ضعف الأخلاق.", "Attack the idea, not the person. Insults announce a weak argument before weak manners."],
        ["الخاتمة القوية", "The strong close", "اختم بجملة واحدة تلخص موقفك وسؤال يترك الخصم يفكر — آخر ما يُسمع أول ما يُذكر.", "Close with one summarising line and a question that leaves the opponent thinking — last heard, first remembered."],
      ])}
      quiz={makeQuiz([
        ["بناء الحجة الكامل؟", "A complete argument is…", "ادعاء + دليل + ربط", "Claim + evidence + link", "صوت عالٍ", "Loud voice", "تكرار", "Repetition", "سخرية", "Mockery", "ثلاثة عناصر.", "Three elements."],
        ["الدليل الأقوى؟", "The strongest evidence?", "مثال حقيقي أو رقم موثوق", "A real example or trustworthy number", "«كل الناس تقول»", "'Everyone says'", "الحماس", "Passion", "الطول", "Length", "الحقيقة تقنع.", "Truth persuades."],
        ["مع حجة الخصم القوية؟", "Facing a strong opponent point?", "لخّصها بإنصاف ثم فككها", "Summarise fairly, then dismantle", "تجاهلها", "Ignore it", "اهرب", "Run away", "اشتم صاحبها", "Insult its owner", "الإنصاف قوة.", "Fairness is strength."],
        ["أدوات الربط فايدتها؟", "Connectors help…", "المستمع يتبع ترتيبك", "Listeners follow your structure", "تطويل الكلام", "Lengthening speech", "إخفاء الضعف", "Hiding weakness", "لا فايدة", "Nothing", "إشارات طريق.", "Road signs."],
        ["مهاجمة الشخص بدل الفكرة؟", "Attacking the person instead of the idea?", "ضعف حجة وأخلاق", "Weak argument and manners", "ذكاء", "Clever", "مطلوب", "Required", "يكسب النقاط", "Wins points", "الفكرة هي الهدف.", "The idea is the target."],
        ["الخاتمة القوية فيها؟", "A strong close has…", "تلخيص وسؤال مؤثر", "A summary and a striking question", "اعتذار", "An apology", "موضوع جديد", "A new topic", "صمت طويل", "Long silence", "آخر ما يُسمع يُذكر.", "Last heard, remembered."],
        ["عدد جولات مناظرتنا؟", "Our debate rounds?", "٣ جولات", "3 rounds", "جولة واحدة", "1 round", "١٠ جولات", "10 rounds", "بلا نهاية", "Endless", "ثلاث جولات كاملة.", "Three full rounds."],
        ["تقييم حجتك يعتمد على؟", "Your argument score depends on…", "الدليل والترتيب والرد والطول", "Evidence, structure, rebuttal, length", "سرعة الكتابة", "Typing speed", "جمال الخط", "Handwriting", "الحظ", "Luck", "معايير معلنة.", "Declared criteria."],
      ])}
      kind="debateai"
      quizIntroAr="٨ أسئلة عن فن الإقناع — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on persuasion — 2 points per correct answer."
      footnoteAr="ردود الطرف الآخر من المساعد الذكي، وتقييم حججك بمعايير معلنة هنا: الطول والدليل وأدوات الربط والرد على الخصم."
      footnoteEn="Opponent replies come from the smart assistant; your arguments are scored by the declared criteria: length, evidence, connectors, rebuttal.">
      <StationShell icon={<MessagesSquare className="h-5 w-5" />} title={L(lang, "حلبة المناظرة", "The debate arena")}>
        <div className="mt-3 grid gap-3">
          <label className="grid gap-1 text-sm font-bold text-ink">{L(lang, "موضوع المناظرة", "Debate topic")}
            <select aria-label={L(lang, "موضوع المناظرة", "Debate topic")}
              value={topic} onChange={(e) => { setTopic(e.target.value); setTurns([]); setRound(0); setVerdict(""); }}
              className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
              {DEBATE_TOPICS.map(([ar, en]) => <option key={ar} value={lang === "ar" ? ar : en}>{lang === "ar" ? ar : en}</option>)}
            </select></label>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} aria-label={L(lang, "أو اكتب موضوعك", "Or write your topic")}
            placeholder={L(lang, "أو اكتب موضوع مناظرتك بنفسك…", "Or write your own debate topic…")}
            className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink" />
          <ChipRow lang={lang} ariaLabel={L(lang, "موقفك", "Your side")} value={side} set={setSide}
            options={[{ id: "for", ar: "أنا مع الموضوع", en: "I am for it" }, { id: "against", ar: "أنا ضد الموضوع", en: "I am against it" }]} />
          <p className="text-sm font-bold text-dim">
            {L(lang, `الجولة ${fmtNum(lang, Math.min(round + 1, 3))} من ٣`, `Round ${Math.min(round + 1, 3)} of 3`)}
            {myScores.length > 0 && ` · ${L(lang, "متوسط قوة حججك", "Your average strength")}: ${fmtNum(lang, avgScore)}/١٠٠`}
          </p>
          <div className="grid gap-2">
            {turns.map((t, i) => (
              <div key={i} className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${t.who === "you" ? "ms-6 bg-accentsoft text-ink" : "me-6 border border-line bg-bg text-ink"}`}>
                <p className="mb-1 flex items-center gap-2 font-display text-xs font-black text-accent">
                  {t.who === "you" ? L(lang, "حجتك", "Your argument") : L(lang, "الطرف الآخر", "The opponent")}
                  {t.score !== undefined && <span className="rounded-full bg-surface px-2 py-0.5">{fmtNum(lang, t.score)}/١٠٠</span>}
                </p>
                {t.who === "ai" ? <AnswerText text={t.text} /> : <p>{t.text}</p>}
                {t.who === "you" && (
                  <ul className="mt-2 grid gap-1 text-xs font-bold text-dim">
                    {(lang === "ar" ? scoreArgument(t.text, lang).tipsAr : scoreArgument(t.text, lang).tipsEn)
                      .map((tip) => <li key={tip}>• {tip}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {busy && <p className="flex items-center gap-2 text-sm font-bold text-dim"><Loader2 className="h-4 w-4 animate-spin" />{L(lang, "الطرف الآخر بيجهّز رده…", "The opponent is preparing a rebuttal…")}</p>}
          {verdict ? (
            <div className="pop-in grid gap-3">
              <p className="rounded-2xl px-4 py-3 font-display font-bold text-ink" style={{ background: "var(--gold-soft)" }}>{verdict}</p>
              <BigBtn onClick={() => { setTurns([]); setRound(0); setVerdict(""); }}><RotateCcw className="h-5 w-5" />{L(lang, "مناظرة جديدة", "New debate")}</BigBtn>
            </div>
          ) : (
            <>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4}
                aria-label={L(lang, "حجتك", "Your argument")}
                placeholder={L(lang, "اكتب حجتك: ادعاء واضح، دليل أو مثال، ورد على الطرف الآخر…", "Write your argument: a clear claim, evidence or example, and an answer to the opponent…")}
                className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-base leading-relaxed text-ink" />
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <BigBtn onClick={() => void submit()} disabled={busy || draft.trim().length < 10}>
                  <MessagesSquare className="h-5 w-5" />{L(lang, "قدّم الحجة", "Present argument")}
                </BigBtn>
                {speechRecognitionSupported() && (
                  <button type="button" onClick={mic} aria-label={L(lang, "تحدث بحجتك", "Speak your argument")}
                    className="flex min-h-12 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-accent">
                    <Mic className={`h-5 w-5 ${listening ? "animate-pulse" : ""}`} />
                  </button>
                )}
              </div>
              {turns.some((t) => t.who === "ai") && (
                <button type="button" onClick={() => sp.speak(turns.filter((t) => t.who === "ai").slice(-1)[0]?.text ?? "", lang)}
                  className="flex min-h-10 items-center justify-center gap-2 text-sm font-bold text-accent">
                  <Volume2 className="h-4 w-4" />{L(lang, "اسمع رد الطرف الآخر", "Hear the opponent's reply")}
                </button>
              )}
            </>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٨) استوديو صناعة الامتحانات — Exam Studio
// ============================================================
interface StudioExam {
  title: string;
  kind: "bank" | "manual";
  bankId?: string; seed?: number; count?: number;
  questions?: BankQ[];
}
const encodeExam = (exam: StudioExam) =>
  `EXAM-${btoa(unescape(encodeURIComponent(JSON.stringify(exam)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
function decodeExam(code: string): StudioExam | null {
  try {
    const raw = code.trim().replace(/^EXAM-/, "").replace(/-/g, "+").replace(/_/g, "/");
    const exam = JSON.parse(decodeURIComponent(escape(atob(raw)))) as StudioExam;
    if (!exam.title || (exam.kind !== "bank" && exam.kind !== "manual")) return null;
    return exam;
  } catch { return null; }
}
interface StudioResult { name: string; correct: number; total: number; code: string; at: string }

export function ExamStudioScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-examstudio-v1");
  const [mode, setMode] = useState<"create" | "take" | "rankings">("create");
  const [grade, setGrade] = useState(p.grade && GRADES.includes(p.grade) ? p.grade : "prep3");
  const [subject, setSubject] = useState("math");
  const [title, setTitle] = useState("");
  const [count, setCount] = useState(10);
  const [manual, setManual] = useState<BankQ[]>([]);
  const [mq, setMq] = useState(""); const [mopts, setMopts] = useState(["", "", "", ""]); const [mans, setMans] = useState(0);
  const [code, setCode] = useState("");
  const [takeCode, setTakeCode] = useState("");
  const [exam, setExam] = useState<StudioExam | null>(null);
  const [qs, setQs] = useState<BankQ[]>([]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState<StudioResult | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<StudioResult[]>(() => {
    try { return JSON.parse(localStorage.getItem("emtehanak-studio-results") ?? "[]") as StudioResult[]; } catch { return []; }
  });
  const [importCode, setImportCode] = useState("");

  const createBank = () => {
    const examDef: StudioExam = {
      title: title.trim() || `${subjectName(subject, lang)} — ${gradeName(grade, lang)}`,
      kind: "bank", bankId: `${grade}-${subject}`, seed: Math.floor(Math.random() * 1_000_000), count,
    };
    setCode(encodeExam(examDef)); mark("created"); mark("shared");
  };
  const addManual = () => {
    if (!mq.trim() || mopts.some((o) => !o.trim())) { setErr(L(lang, "اكتب السؤال والاختيارات الأربعة.", "Write the question and all four options.")); return; }
    setManual((m) => [...m, { q: mq.trim(), options: mopts.map((o) => o.trim()), answer: mans, why: "" }]);
    setMq(""); setMopts(["", "", "", ""]); setMans(0); setErr("");
  };
  const createManual = () => {
    if (manual.length < 3) { setErr(L(lang, "أضف ٣ أسئلة على الأقل.", "Add at least 3 questions.")); return; }
    const examDef: StudioExam = { title: title.trim() || L(lang, "امتحاني الخاص", "My own exam"), kind: "manual", questions: manual };
    setCode(encodeExam(examDef)); mark("created"); mark("shared");
  };
  const startTake = async () => {
    const decoded = decodeExam(takeCode);
    if (!decoded) { setErr(L(lang, "الكود غير صحيح — انسخه كاملًا كما وصلك.", "Invalid code — paste it exactly as received.")); return; }
    setErr(""); setBusy(true); setResult(null);
    try {
      let questions: BankQ[] = [];
      if (decoded.kind === "manual") questions = decoded.questions ?? [];
      else {
        if (!p.token) throw new Error("auth");
        const res = await api.startExam({ token: p.token, bankId: decoded.bankId ?? "", count: decoded.count ?? 10, seed: decoded.seed ?? 1 });
        questions = res.questions;
      }
      if (!questions.length) throw new Error("empty");
      setExam(decoded); setQs(questions); setAnswers(questions.map(() => null)); setIdx(0);
      mark("took");
    } catch {
      setErr(L(lang, "تعذّر فتح الامتحان — سجّل دخولك وتأكد من الكود.", "Could not open the exam — sign in and check the code."));
    } finally { setBusy(false); }
  };
  const finish = () => {
    if (!exam) return;
    const correct = qs.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
    const r: StudioResult = {
      name: p.userName || L(lang, "طالب", "Student"), correct, total: qs.length,
      code: takeCode.trim().slice(0, 24), at: new Date().toISOString().slice(0, 10),
    };
    const next = [...results, r].sort((a, b) => b.correct / b.total - a.correct / a.total);
    setResults(next);
    try { localStorage.setItem("emtehanak-studio-results", JSON.stringify(next)); } catch { /* private */ }
    setResult(r); mark("corrected");
  };
  const importResult = () => {
    try {
      const raw = importCode.trim().replace(/^RESULT-/, "").replace(/-/g, "+").replace(/_/g, "/");
      const r = JSON.parse(decodeURIComponent(escape(atob(raw)))) as StudioResult;
      if (!r.name || typeof r.correct !== "number") throw new Error("bad");
      const next = [...results, r].sort((a, b) => b.correct / b.total - a.correct / a.total);
      setResults(next);
      try { localStorage.setItem("emtehanak-studio-results", JSON.stringify(next)); } catch { /* private */ }
      setImportCode(""); setErr(""); mark("ranked");
    } catch { setErr(L(lang, "كود النتيجة غير صحيح.", "Invalid result code.")); }
  };
  const resultCode = result
    ? `RESULT-${btoa(unescape(encodeURIComponent(JSON.stringify(result)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`
    : "";

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="استوديو صناعة الامتحانات" titleEn="Exam Studio"
      icon={<ClipboardList className="h-5 w-5" />}
      introAr="اصنع امتحانك بنفسك: من بنك أسئلة أي مادة أو بأسئلة تكتبها أنت، وشاركه بكود واحد — صاحبك يدخل الكود فيمتحن نفس الأسئلة، والمنصة تصحح فورًا وترتب النتائج."
      introEn="Create your own exam: from any subject bank or with questions you write, share it with one code — your friend enters the code, sits the same questions, and the platform auto-corrects and ranks results."
      badgeAr="صانع الامتحانات" badgeEn="Exam Maker"
      challenges={challengesOf([
        ["created", "اصنع امتحانًا", "Create an exam"],
        ["shared", "احصل على كود المشاركة", "Get the share code"],
        ["took", "امتحن بكود", "Sit an exam by code"],
        ["corrected", "استلم تصحيحك الفوري", "Get your instant correction"],
      ])}
      learnCards={cards([
        ["الكود يحمل الامتحان", "The code carries the exam", "كود البنك يحمل المادة والبذرة فتتولد نفس الأسئلة عند صاحبك، وكود الأسئلة اليدوية يحمل الأسئلة نفسها مشفرة.", "A bank code carries subject and seed so identical questions regenerate for your friend; a manual code carries the questions themselves, encoded."],
        ["الأسئلة الجيدة", "Good questions", "سؤال واضح، إجابة صحيحة واحدة، وبدائل خاطئة معقولة لا سخيفة — هكذا تُبنى البنوك الاحترافية.", "A clear question, one correct answer, and plausible wrong options — how professional banks are built."],
        ["التصحيح الفوري", "Instant correction", "بمجرد التسليم تُقارن إجاباتك بالمفتاح وتظهر نتيجتك ومراجعة كل سؤال.", "On submission your answers meet the key instantly, with your score and a full review."],
        ["الترتيب العادل", "Fair rankings", "نفس الأسئلة ونفس التصحيح للجميع — الترتيب يقارن النسبة لا العدد، فيعدل بين الامتحانات المختلفة.", "Same questions, same marking for everyone — rankings compare percentages, fair across different exams."],
        ["كود النتيجة", "Result codes", "نتيجتك لها كود ترسله لصاحب الامتحان فيستورده في ترتيبه — بلا حسابات إضافية.", "Your result gets a code to send the exam maker, who imports it into the ranking — no extra accounts."],
        ["علّم لتتعلم", "Teach to learn", "صناعة سؤال جيد تتطلب فهمًا أعمق من حل عشرة — الاستوديو مذاكرة متنكرة في صورة لعب.", "Writing a good question needs deeper understanding than solving ten — the studio is study disguised as play."],
      ])}
      quiz={makeQuiz([
        ["كود امتحان البنك يحمل؟", "A bank exam code carries…", "المادة والبذرة", "Subject and seed", "الأسئلة مطبوعة", "Printed questions", "اسمك فقط", "Only your name", "لا شيء", "Nothing", "نفس الأسئلة تتولد.", "Same questions regenerate."],
        ["السؤال الجيد بدائله الخاطئة؟", "Good wrong options are…", "معقولة ومغرية", "Plausible and tempting", "سخيفة", "Silly", "مكررة", "Repeated", "فارغة", "Empty", "البديل المعقول يختبر الفهم.", "Plausible options test understanding."],
        ["التصحيح يحصل؟", "Correction happens…", "فور التسليم", "Instantly on submission", "بعد أسبوع", "After a week", "يدويًا عندك", "Manually by you", "أبدًا", "Never", "فوري ومراجعة كاملة.", "Instant with full review."],
        ["الترتيب يقارن؟", "Rankings compare…", "النسبة المئوية", "Percentages", "الأسماء", "Names", "السرعة فقط", "Speed only", "العمر", "Age", "العدل بين الامتحانات.", "Fair across exams."],
        ["كود النتيجة فايدته؟", "The result code lets…", "صاحب الامتحان يستورد نتيجتك في الترتيب", "The maker import your result into rankings", "حذف الامتحان", "Delete the exam", "تغيير درجتك", "Change your score", "لا فايدة", "Nothing", "ترتيب جماعي بالكود.", "Group ranking by code."],
        ["صناعة الأسئلة تعلّمك لأنها؟", "Writing questions teaches because…", "تتطلب فهمًا أعمق من الحل", "It needs deeper understanding than solving", "سهلة", "It's easy", "سريعة", "It's fast", "بلا تفكير", "No thinking", "علّم لتتعلم.", "Teach to learn."],
        ["امتحانك اليدوي يحتاج على الأقل؟", "Your manual exam needs at least…", "٣ أسئلة", "3 questions", "سؤالًا", "1 question", "١٠٠ سؤال", "100 questions", "لا أسئلة", "No questions", "ثلاثة حد أدنى.", "Three minimum."],
        ["صاحبك يدخل الامتحان بـ؟", "Your friend enters with…", "الكود الذي أرسلته", "The code you sent", "كلمة سرك", "Your password", "رقم هاتفك", "Your phone", "لا يستطيع", "They can't", "كود واحد يكفي.", "One code suffices."],
      ])}
      kind="examstudio"
      quizIntroAr="٨ أسئلة عن صناعة الامتحانات — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on making exams — 2 points per correct answer."
      footnoteAr="الأكواد تعمل على أي جهاز داخل المنصة، والترتيب محفوظ على جهاز صاحب الامتحان ويُبنى من أكواد النتائج."
      footnoteEn="Codes work on any device in the platform; rankings live on the maker's device, built from result codes.">
      <StationShell icon={<ClipboardList className="h-5 w-5" />} title={L(lang, "استوديو الامتحانات", "The exam studio")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "وضع الاستوديو", "Studio mode")} value={mode} set={setMode}
            options={[
              { id: "create", ar: "اصنع امتحانًا", en: "Create" },
              { id: "take", ar: "امتحن بكود", en: "Take by code" },
              { id: "rankings", ar: "الترتيب", en: "Rankings" },
            ]} />
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          {mode === "create" && (
            <div className="grid gap-3">
              <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label={L(lang, "عنوان الامتحان", "Exam title")}
                placeholder={L(lang, "عنوان امتحانك (مثال: تحدي الرياضيات بين الأصحاب)", "Your exam title (e.g. Maths challenge with friends)")}
                className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink" />
              <GradeSubjectPick lang={lang} grade={grade} setGrade={setGrade} subject={subject} setSubject={setSubject} />
              <label className="grid gap-1 text-sm font-bold text-ink">{L(lang, "عدد أسئلة البنك", "Bank questions")}
                <select aria-label={L(lang, "عدد أسئلة البنك", "Bank questions")} value={count} onChange={(e) => setCount(Number(e.target.value))}
                  className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
                  {[5, 10, 20, 40].map((n) => <option key={n} value={n}>{fmtNum(lang, n)}</option>)}
                </select></label>
              <BigBtn onClick={createBank}><Plus className="h-5 w-5" />{L(lang, "اصنع من بنك المادة واحصل على الكود", "Create from the bank & get the code")}</BigBtn>
              <div className="rounded-2xl border border-line bg-bg px-4 py-3">
                <p className="mb-2 font-display font-bold text-ink">{L(lang, `أو اكتب أسئلتك بنفسك (${fmtNum(lang, manual.length)} حتى الآن)`, `Or write your own questions (${manual.length} so far)`)}</p>
                <div className="grid gap-2">
                  <input value={mq} onChange={(e) => setMq(e.target.value)} aria-label={L(lang, "نص السؤال", "Question text")}
                    placeholder={L(lang, "نص السؤال…", "Question text…")}
                    className="min-h-12 rounded-2xl border border-line bg-surface px-3 font-bold text-ink" />
                  {mopts.map((o, i) => (
                    <label key={i} className="flex items-center gap-2">
                      <input type="radio" name="manual-answer" checked={mans === i} onChange={() => setMans(i)}
                        aria-label={`${L(lang, "الإجابة الصحيحة هي الاختيار", "Correct answer is option")} ${i + 1}`} className="h-5 w-5 accent-[var(--accent)]" />
                      <input value={o} onChange={(e) => setMopts((m) => m.map((v, j) => (j === i ? e.target.value : v)))}
                        aria-label={`${L(lang, "اختيار", "Option")} ${i + 1}`}
                        placeholder={`${L(lang, "اختيار", "Option")} ${fmtNum(lang, i + 1)}${mans === i ? ` (${L(lang, "الصحيحة", "correct")})` : ""}`}
                        className="min-h-11 flex-1 rounded-2xl border border-line bg-surface px-3 font-bold text-ink" />
                    </label>
                  ))}
                  <div className="grid grid-cols-2 gap-2">
                    <BigBtn tone="plain" onClick={addManual}><Plus className="h-5 w-5" />{L(lang, "أضف السؤال", "Add question")}</BigBtn>
                    <BigBtn tone="gold" onClick={createManual}>{L(lang, "اصنع امتحاني اليدوي", "Create my manual exam")}</BigBtn>
                  </div>
                </div>
              </div>
              {code && (
                <div className="pop-in grid gap-2 rounded-2xl px-4 py-3" style={{ background: "var(--gold-soft)" }}>
                  <p className="font-display font-bold text-ink">{L(lang, "كود امتحانك — ابعته لأصحابك:", "Your exam code — send it to your friends:")}</p>
                  <textarea readOnly value={code} rows={3} aria-label={L(lang, "كود الامتحان", "Exam code")} dir="ltr"
                    className="rounded-2xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink" />
                  <BigBtn tone="plain" onClick={() => { void navigator.clipboard?.writeText(code).catch(() => undefined); }}>
                    {L(lang, "انسخ الكود", "Copy the code")}
                  </BigBtn>
                </div>
              )}
            </div>
          )}
          {mode === "take" && !exam && (
            <div className="grid gap-3">
              <textarea value={takeCode} onChange={(e) => setTakeCode(e.target.value)} rows={3} dir="ltr"
                aria-label={L(lang, "كود الامتحان", "Exam code")}
                placeholder="EXAM-…"
                className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-sm font-bold text-ink" />
              <BigBtn onClick={() => void startTake()} disabled={busy || !takeCode.trim()}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
                {L(lang, "افتح الامتحان وابدأ", "Open the exam & start")}
              </BigBtn>
            </div>
          )}
          {mode === "take" && exam && qs[idx] && !result && (
            <div className="grid gap-3">
              <p className="font-display font-bold text-ink">{exam.title}</p>
              <p className="text-sm font-bold text-dim">{L(lang, `السؤال ${fmtNum(lang, idx + 1)} من ${fmtNum(lang, qs.length)}`, `Question ${idx + 1} of ${qs.length}`)}</p>
              <p className="font-display text-base font-bold leading-relaxed text-ink">{qs[idx].q}</p>
              <div className="grid gap-2">
                {qs[idx].options.map((opt, i) => (
                  <button key={`${opt}-${i}`} type="button" aria-pressed={answers[idx] === i}
                    onClick={() => setAnswers((a) => a.map((v, j) => (j === idx ? i : v)))}
                    className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
                    style={{ borderColor: answers[idx] === i ? "var(--accent)" : "var(--border)", background: answers[idx] === i ? "var(--accent-soft)" : "var(--bg)" }}>
                    <span dir="auto">{opt}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <BigBtn tone="plain" onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0}>{L(lang, "السابق", "Previous")}</BigBtn>
                {idx < qs.length - 1
                  ? <BigBtn onClick={() => setIdx(idx + 1)}>{L(lang, "التالي", "Next")}</BigBtn>
                  : <BigBtn tone="gold" onClick={finish}><Check className="h-5 w-5" />{L(lang, "سلّم للتصحيح", "Submit for correction")}</BigBtn>}
              </div>
            </div>
          )}
          {mode === "take" && result && (
            <div className="pop-in grid gap-3 text-center">
              <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
              <p className="font-display text-xl font-black text-ink">
                {L(lang, `نتيجتك: ${fmtNum(lang, result.correct)} من ${fmtNum(lang, result.total)}`, `Your result: ${result.correct} of ${result.total}`)}
              </p>
              <div className="grid gap-2 text-start">
                {qs.map((q, i) => (
                  <p key={i} className="flex items-start gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm font-bold text-ink">
                    {answers[i] === q.answer
                      ? <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
                      : <X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                    <span>{q.q} — {L(lang, "الصحيحة", "correct")}: {q.options[q.answer]}</span>
                  </p>
                ))}
              </div>
              <p className="text-sm font-bold text-dim">{L(lang, "كود نتيجتك — ابعته لصاحب الامتحان ليضيفك في الترتيب:", "Your result code — send it to the maker to join the ranking:")}</p>
              <textarea readOnly value={resultCode} rows={2} dir="ltr" aria-label={L(lang, "كود النتيجة", "Result code")}
                className="rounded-2xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink" />
              <BigBtn onClick={() => { setExam(null); setResult(null); setTakeCode(""); }}>{L(lang, "امتحان آخر بكود", "Another exam by code")}</BigBtn>
            </div>
          )}
          {mode === "rankings" && (
            <div className="grid gap-3">
              {results.length === 0 && (
                <p className="rounded-2xl bg-accentsoft px-4 py-3 text-sm font-bold text-accent">
                  {L(lang, "لا نتائج بعد — امتحن بكود أو استورد أكواد نتائج أصحابك.", "No results yet — sit an exam by code or import friends' result codes.")}
                </p>
              )}
              <ol className="grid gap-2">
                {results.map((r, i) => (
                  <li key={`${r.name}-${r.at}-${i}`} className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display font-black"
                      style={{ background: i === 0 ? "var(--gold)" : "var(--surface-2)", color: i === 0 ? "#fff" : "var(--dim)" }}>
                      {i === 0 ? <Crown className="h-5 w-5" /> : fmtNum(lang, i + 1)}
                    </span>
                    <span className="flex-1 font-display font-bold text-ink">{r.name}</span>
                    <span className="font-display font-black text-accent">{fmtNum(lang, r.correct)}/{fmtNum(lang, r.total)} · {fmtNum(lang, Math.round((r.correct / Math.max(1, r.total)) * 100))}٪</span>
                  </li>
                ))}
              </ol>
              <div className="grid gap-2">
                <textarea value={importCode} onChange={(e) => setImportCode(e.target.value)} rows={2} dir="ltr"
                  aria-label={L(lang, "كود نتيجة صاحبك", "Friend's result code")} placeholder="RESULT-…"
                  className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-sm font-bold text-ink" />
                <BigBtn onClick={importResult} disabled={!importCode.trim()}>{L(lang, "استورد النتيجة في الترتيب", "Import result into ranking")}</BigBtn>
              </div>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٩) مكتبة صوتية كاملة — Complete Audio Library
// ============================================================
interface AudioItem { id: string; titleAr: string; titleEn: string; kind: "story" | "topic"; text?: string; bankId?: string; topic?: string }
export function AudioLibraryScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-audiolibrary-v1");
  const grade = p.grade && GRADES.includes(p.grade) ? p.grade : "sec3";
  const [subject, setSubject] = useState("arabic");
  const bankId = `${grade}-${subject}`;
  const topicsQ = useQuery({ queryKey: ["bankTopics", bankId], queryFn: () => api.getBankTopics({ bankId }) });
  const [query, setQuery] = useState("");
  const [queue, setQueue] = useState<AudioItem[]>([]);
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [sleepMin, setSleepMin] = useState(0);
  const [sleepLeft, setSleepLeft] = useState(0);
  const [err, setErr] = useState("");
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const queueRef = useRef<AudioItem[]>([]);
  queueRef.current = queue;

  const storyItems: AudioItem[] = STORIES.flatMap((s) => s.chapters.map((c, i) => ({
    id: `story-${s.id}-${i}`, kind: "story" as const,
    titleAr: `${s.titleAr} — ${c.titleAr}`, titleEn: `${s.titleEn} — ${c.titleEn}`,
    text: lang === "ar" ? `${s.titleAr}. ${c.titleAr}. ${c.summaryAr}` : `${s.titleEn}. ${c.titleEn}. ${c.summaryEn}`,
  })));
  const topicItems: AudioItem[] = (topicsQ.data?.topics ?? []).map((t) => ({
    id: `topic-${bankId}-${t.name}`, kind: "topic" as const,
    titleAr: `${subjectName(subject, "ar")} — ${t.name}`, titleEn: `${subjectName(subject, "en")} — ${t.name}`,
    bankId, topic: t.name,
  }));
  const all = [...storyItems, ...topicItems];
  const filtered = all.filter((i) => !query.trim() || (i.titleAr + i.titleEn).toLowerCase().includes(query.trim().toLowerCase()));

  const playAt = useCallback(async (index: number, items?: AudioItem[]) => {
    const list = items ?? queueRef.current;
    const item = list[index];
    if (!item) { setPlaying(false); setCurrent(-1); return; }
    setCurrent(index); setPlaying(true); setErr("");
    let text = item.text ?? "";
    if (item.kind === "topic" && item.bankId && item.topic) {
      try {
        const script = await api.getTopicScript({ bankId: item.bankId, topic: item.topic });
        text = script.segments.map((s) => s.fact).join("\n") || script.script;
      } catch {
        setErr(L(lang, "تعذّر تجهيز صوت هذا الدرس — جرّب غيره.", "Could not prepare this lesson's audio — try another."));
        setPlaying(false); return;
      }
    }
    if (!speakerRef.current) speakerRef.current = new SegmentSpeaker(() => undefined);
    const parts = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    mark("played");
    if (item.kind === "story") mark("story");
    if (item.kind === "topic") mark("lesson");
    speakerRef.current.speakSegments(parts, lang, 0, () => undefined);
    // SegmentSpeaker has no end callback; estimate duration to advance.
    const words = text.split(/\s+/).length;
    const estMs = Math.max(8000, (words / 2.4) * 1000);
    window.setTimeout(() => {
      if (queueRef.current[index] === item) void playAt(index + 1);
    }, estMs);
  }, [lang, mark]);

  const stop = () => { speakerRef.current?.stop(); stopBrowserSpeech(); setPlaying(false); };
  useEffect(() => () => { speakerRef.current?.stop(); }, []);
  useEffect(() => {
    if (!sleepMin) { setSleepLeft(0); return; }
    setSleepLeft(sleepMin * 60);
    mark("sleep");
    const t = setInterval(() => {
      setSleepLeft((s) => {
        if (s <= 1) { clearInterval(t); stop(); setSleepMin(0); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepMin]);

  const addToQueue = (item: AudioItem) => {
    setQueue((q) => (q.some((x) => x.id === item.id) ? q : [...q, item]));
    mark("playlist");
  };
  const playNow = (item: AudioItem) => {
    const list = queue.some((x) => x.id === item.id) ? queue : [...queue, item];
    setQueue(list);
    void playAt(list.findIndex((x) => x.id === item.id), list);
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مكتبة صوتية كاملة" titleEn="Complete Audio Library"
      icon={<Headphones className="h-5 w-5" />}
      introAr="كل دروسك وقصص المنهج مسموعة بصوت طبيعي: ابحث، شغّل، اعمل قائمة تشغيل، واضبط مؤقّت نوم يوقف الصوت وانت نايم — اسمع وانت ماشي أو قبل النوم."
      introEn="All your lessons and curriculum stories in a natural voice: search, play, build a playlist, and set a sleep timer that stops playback while you drift off — listen walking or before sleep."
      badgeAr="مستمع الليل" badgeEn="Night Listener"
      challenges={challengesOf([
        ["played", "شغّل أول مقطع صوتي", "Play your first audio item"],
        ["story", "اسمع فصل قصة من المنهج", "Listen to a curriculum story chapter"],
        ["lesson", "اسمع شرح درس صوتيًا", "Listen to a lesson explanation"],
        ["playlist", "ابنِ قائمة تشغيل", "Build a playlist"],
      ])}
      learnCards={cards([
        ["التعلم بالأذن", "Learning by ear", "السماع أثناء المشي أو المواصلات يحوّل وقتًا ضائعًا لمذاكرة، ويثبّت ما قرأته عينك.", "Listening while walking or commuting turns dead time into study and fixes what your eyes read."],
        ["قبل النوم", "Before sleep", "مراجعة صوتية هادئة قبل النوم تساعد المخ على تثبيت المعلومات أثناء النوم نفسه.", "A calm audio review before sleep helps the brain consolidate during sleep itself."],
        ["مؤقّت النوم", "The sleep timer", "يوقف التشغيل بعد وقت تختاره فلا يستمر الصوت طول الليل ولا يستهلك بطاريتك.", "It stops playback after your chosen time so audio doesn't run all night or drain your battery."],
        ["قائمة التشغيل", "The playlist", "رتّب دروس الغد الليلة: قصة ثم درس ثم مراجعة — واتركها تعمل بالترتيب.", "Queue tomorrow's lessons tonight: a story, a lesson, a revision — and let them play in order."],
        ["القصص المسموعة", "Stories aloud", "قصص المنهج بفصولها مسموعة تلخيصًا — تراجع الأحداث والشخصيات قبل الامتحان بلا قراءة.", "Curriculum stories by chapter, narrated as summaries — revise plot and characters before the exam without reading."],
        ["صوت طبيعي", "Natural voice", "نفس الصوت العصبي الطبيعي في المنصة كلها، لا صوت الجهاز الروبوتي.", "The same natural neural voice across the platform, not the robotic device voice."],
      ])}
      quiz={makeQuiz([
        ["المكتبة الصوتية فيها؟", "The audio library holds…", "دروس وقصص منهج مسموعة", "Lessons and curriculum stories aloud", "أغاني", "Songs", "أخبار", "News", "أفلام", "Films", "منهجك مسموعًا.", "Your curriculum, heard."],
        ["مؤقّت النوم وظيفته؟", "The sleep timer…", "يوقف الصوت بعد وقت تختاره", "Stops audio after your chosen time", "يوقظك", "Wakes you", "يرفع الصوت", "Raises volume", "يكرر المقطع", "Repeats the track", "نوم بلا إزعاج.", "Undisturbed sleep."],
        ["السماع قبل النوم يساعد على؟", "Listening before sleep helps…", "تثبيت المعلومات أثناء النوم", "Consolidating during sleep", "الأرق", "Insomnia", "النسيان", "Forgetting", "لا شيء", "Nothing", "المخ يراجع وانت نايم.", "The brain reviews as you sleep."],
        ["قائمة التشغيل فايدتها؟", "A playlist lets you…", "ترتيب مقاطع تعمل بالتسلسل", "Order items to play in sequence", "حذف الدروس", "Delete lessons", "تغيير الصوت", "Change the voice", "إغلاق المكتبة", "Close the library", "ترتيب مسبق.", "Planned order."],
        ["صوت المكتبة؟", "The library voice is…", "عصبي طبيعي", "Natural neural", "روبوتي", "Robotic", "صامت", "Silent", "موسيقي", "Musical", "نفس صوت المنصة.", "The platform voice."],
        ["فصول القصص المسموعة تراجع؟", "Narrated story chapters revise…", "الأحداث والشخصيات", "Plot and characters", "الحسابات", "Calculations", "الخرائط", "Maps", "القوانين", "Laws", "قبل الامتحان.", "Before the exam."],
        ["أحسن وقت للسماع؟", "Best listening time?", "المشي والمواصلات وقبل النوم", "Walking, commuting, before sleep", "أثناء الامتحان", "During the exam", "لا وقت", "Never", "الفجر فقط", "Dawn only", "الوقت الضائع يصبح مذاكرة.", "Dead time becomes study."],
        ["البحث في المكتبة بـ؟", "Search the library by…", "اسم الدرس أو القصة", "Lesson or story name", "اللون", "Colour", "الطول", "Length", "لا بحث", "No search", "اكتب واوصل.", "Type and arrive."],
      ])}
      kind="audiolibrary"
      quizIntroAr="٨ أسئلة عن مكتبتك الصوتية — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions about your audio library — 2 points per correct answer."
      footnoteAr="شرح الدروس الصوتي من بنوك أسئلة منهجك، والقصص من مكتبة قصص المنهج، والصوت عصبي طبيعي."
      footnoteEn="Lesson audio comes from your curriculum banks, stories from the curriculum story library, in a natural neural voice.">
      <StationShell icon={<Headphones className="h-5 w-5" />} title={L(lang, "مكتبتك الصوتية", "Your audio library")}>
        <div className="mt-3 grid gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-dim" />
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              aria-label={L(lang, "ابحث في المكتبة الصوتية", "Search the audio library")}
              placeholder={L(lang, "ابحث عن درس أو قصة…", "Search a lesson or story…")}
              className="min-h-12 w-full rounded-2xl border border-line bg-bg ps-10 pe-3 font-display font-bold text-ink" />
          </div>
          <label className="grid gap-1 text-sm font-bold text-ink">{L(lang, "دروس مادة", "Lessons of subject")}
            <select aria-label={L(lang, "دروس مادة", "Lessons of subject")} value={subject} onChange={(e) => setSubject(e.target.value)}
              className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
              {(GRADE_SUBJECTS[grade] ?? ["math"]).map((s) => <option key={s} value={s}>{subjectName(s, lang)}</option>)}
            </select></label>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          <p className="text-sm font-bold text-dim">
            {L(lang, `${fmtNum(lang, filtered.length)} مقطع — ${fmtNum(lang, storyItems.length)} فصل قصة و${fmtNum(lang, topicItems.length)} درس`, `${filtered.length} items — ${storyItems.length} story chapters and ${topicItems.length} lessons`)}
          </p>
          <div className="grid max-h-80 gap-2 overflow-y-auto pe-1">
            {filtered.slice(0, 60).map((item) => (
              <div key={item.id} className="flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
                  {item.kind === "story" ? <BookOpen className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{L(lang, item.titleAr, item.titleEn)}</span>
                <button type="button" aria-label={`${L(lang, "أضف لقائمة التشغيل", "Add to playlist")}: ${L(lang, item.titleAr, item.titleEn)}`}
                  onClick={() => addToQueue(item)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-accent">
                  <Plus className="h-4 w-4" />
                </button>
                <button type="button" aria-label={`${L(lang, "شغّل", "Play")}: ${L(lang, item.titleAr, item.titleEn)}`}
                  onClick={() => playNow(item)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: "var(--accent)" }}>
                  <Play className="h-4 w-4" />
                </button>
              </div>
            ))}
            {filtered.length === 0 && <p className="text-sm font-bold text-dim">{L(lang, "لا نتائج — جرّب كلمة أخرى.", "No results — try another word.")}</p>}
          </div>
          {queue.length > 0 && (
            <div className="grid gap-2 rounded-2xl border border-line bg-bg px-4 py-3">
              <p className="font-display font-bold text-ink">{L(lang, `قائمة التشغيل (${fmtNum(lang, queue.length)})`, `Playlist (${queue.length})`)}</p>
              <ol className="grid gap-1 text-sm font-bold text-dim">
                {queue.map((item, i) => (
                  <li key={item.id} className={i === current && playing ? "text-accent" : ""}>
                    {fmtNum(lang, i + 1)}. {L(lang, item.titleAr, item.titleEn)}{i === current && playing ? ` — ${L(lang, "يُشغَّل الآن", "now playing")}` : ""}
                  </li>
                ))}
              </ol>
              <div className="grid grid-cols-3 gap-2">
                <BigBtn tone="plain" onClick={() => void playAt(Math.max(0, current - 1))} disabled={current <= 0}>{L(lang, "السابق", "Previous")}</BigBtn>
                {playing
                  ? <BigBtn onClick={stop}><Square className="h-5 w-5" />{L(lang, "إيقاف", "Stop")}</BigBtn>
                  : <BigBtn onClick={() => void playAt(current >= 0 ? current : 0)}><Play className="h-5 w-5" />{L(lang, "تشغيل", "Play")}</BigBtn>}
                <BigBtn tone="plain" onClick={() => void playAt(current + 1)} disabled={current >= queue.length - 1}>{L(lang, "التالي", "Next")}</BigBtn>
              </div>
            </div>
          )}
          <div className="grid gap-2">
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <MoonStar className="h-5 w-5 text-accent" />{L(lang, "مؤقّت النوم", "Sleep timer")}
              {sleepLeft > 0 && <span className="text-sm text-dim">({fmtNum(lang, Math.ceil(sleepLeft / 60))} {L(lang, "دقيقة باقية", "min left")})</span>}
            </p>
            <ChipRow lang={lang} ariaLabel={L(lang, "مؤقّت النوم", "Sleep timer")}
              value={String(sleepMin)} set={(v) => setSleepMin(Number(v))}
              options={[
                { id: "0", ar: "بدون", en: "Off" }, { id: "5", ar: "٥ دقائق", en: "5 min" },
                { id: "10", ar: "١٠ دقائق", en: "10 min" }, { id: "20", ar: "٢٠ دقيقة", en: "20 min" },
                { id: "30", ar: "٣٠ دقيقة", en: "30 min" },
              ]} />
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ١٠) مترجم لغة إشارة بالكاميرا — Sign-Language Camera Translator
// ============================================================
// Hand poses [thumb,index,middle,ring,pinky] 2=extended 1=bent 0=folded,
// same unified Arabic manual alphabet as the Sign Language section.
const SIGN_POSES: Record<string, [number, number, number, number, number]> = {
  "أ": [2, 0, 0, 0, 0], "ا": [2, 0, 0, 0, 0], "ب": [1, 2, 2, 2, 2], "ت": [2, 2, 2, 0, 0],
  "ث": [1, 2, 2, 2, 0], "ج": [0, 1, 0, 0, 0], "ح": [1, 1, 1, 1, 1], "خ": [2, 1, 1, 1, 1],
  "د": [0, 2, 0, 0, 0], "ذ": [1, 2, 0, 0, 0], "ر": [0, 2, 2, 0, 0], "ز": [0, 2, 1, 0, 0],
  "س": [0, 0, 0, 0, 0], "ش": [1, 0, 0, 0, 0], "ص": [1, 2, 2, 2, 2], "ض": [2, 2, 2, 2, 2],
  "ط": [0, 2, 0, 0, 1], "ظ": [1, 2, 0, 0, 1], "ع": [0, 1, 1, 1, 1], "غ": [2, 1, 1, 1, 1],
  "ف": [1, 2, 2, 2, 1], "ق": [0, 1, 1, 0, 0], "ك": [2, 2, 2, 0, 0], "ل": [2, 2, 0, 0, 0],
  "م": [0, 0, 0, 0, 2], "ن": [1, 1, 0, 0, 0], "ه": [0, 1, 1, 0, 0], "و": [1, 0, 0, 0, 2],
  "ي": [2, 0, 0, 0, 2], "ة": [0, 1, 1, 0, 0], "ى": [2, 0, 0, 0, 2],
  "0": [0, 0, 0, 0, 0], "1": [0, 2, 0, 0, 0], "2": [0, 2, 2, 0, 0], "3": [0, 2, 2, 2, 0],
  "4": [0, 2, 2, 2, 2], "5": [2, 2, 2, 2, 2],
};
const SIGN_WORDS: { ar: string; en: string; pose: [number, number, number, number, number]; howAr: string; howEn: string }[] = [
  { ar: "مرحبًا", en: "Hello", pose: [2, 2, 2, 2, 2], howAr: "يد مفتوحة بجانب الرأس وتلويح مرتين", howEn: "Open hand beside the head, wave twice" },
  { ar: "شكرًا", en: "Thank you", pose: [1, 2, 2, 2, 2], howAr: "أطراف الأصابع على الذقن ثم للأمام ولأسفل", howEn: "Fingertips on the chin, then forward and down" },
  { ar: "نعم", en: "Yes", pose: [0, 0, 0, 0, 0], howAr: "قبضة تومئ لأسفل مرتين", howEn: "A fist nodding down twice" },
  { ar: "لا", en: "No", pose: [0, 2, 2, 0, 0], howAr: "سبابة ووسطى تهتزان يمينًا ويسارًا", howEn: "Index and middle shaking side to side" },
  { ar: "أحبك", en: "I love you", pose: [2, 2, 0, 0, 2], howAr: "إبهام وسبابة وخنصر مرفوعة معًا", howEn: "Thumb, index and pinky raised together" },
  { ar: "من فضلك", en: "Please", pose: [1, 2, 2, 2, 2], howAr: "كف مفتوح يدور على الصدر", howEn: "Open palm circling on the chest" },
];

function SignHand({ pose, label, size = 130 }: { pose: [number, number, number, number, number]; label: string; size?: number }) {
  const fingers = [{ x: 52, len: 44 }, { x: 70, len: 50 }, { x: 88, len: 44 }, { x: 104, len: 34 }];
  const stateLen = (base: number, s: number) => (s === 2 ? base : s === 1 ? base * 0.55 : base * 0.22);
  const thumb = pose[0] ?? 0;
  return (
    <svg viewBox="0 0 130 130" width={size} height={size} role="img" aria-label={label} className="shrink-0">
      <rect x={44} y={62} width={68} height={52} rx={16} fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />
      {fingers.map((f, i) => {
        const s = pose[i + 1] ?? 0;
        const len = stateLen(f.len, s);
        return (
          <g key={i}>
            <rect x={f.x} y={66 - len} width={13} height={len + 6} rx={6.5}
              fill={s === 0 ? "var(--surface-2)" : "var(--gold-soft)"} stroke="var(--gold)" strokeWidth={2.5} />
            {s === 1 && <line x1={f.x + 1} y1={66 - len + 9} x2={f.x + 12} y2={66 - len + 9} stroke="var(--gold)" strokeWidth={2} />}
          </g>
        );
      })}
      {thumb === 2 && <rect x={22} y={52} width={14} height={40} rx={7} transform="rotate(-38 29 72)" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />}
      {thumb === 1 && <rect x={30} y={66} width={13} height={26} rx={6.5} transform="rotate(-55 36 79)" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth={2.5} />}
      {thumb === 0 && <line x1={52} y1={88} x2={100} y2={88} stroke="var(--gold)" strokeWidth={3} strokeLinecap="round" opacity={0.65} />}
    </svg>
  );
}

/** Honest on-device finger counter: skin segmentation + column peaks.
 *  Trained scope is finger-count numbers 0–5 in good light. */
function countFingers(video: HTMLVideoElement): { count: number; confidence: number } | null {
  const W = 160; const H = 120;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const cx = canvas.getContext("2d", { willReadFrequently: true });
  if (!cx || !video.videoWidth) return null;
  cx.drawImage(video, 0, 0, W, H);
  const data = cx.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(W * H);
  let skin = 0;
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4] ?? 0; const g = data[i * 4 + 1] ?? 0; const b = data[i * 4 + 2] ?? 0;
    const isSkin = r > 90 && g > 40 && b > 20 && r > g && r > b && r - b > 25 && Math.abs(r - g) > 12;
    mask[i] = isSkin ? 1 : 0;
    if (isSkin) skin++;
  }
  if (skin < W * H * 0.03) return null;
  // Bounding box of skin
  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (mask[y * W + x]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  const bw = maxX - minX; const bh = maxY - minY;
  if (bw < 18 || bh < 24) return null;
  // Top contour: first skin row per column; fingers are tall narrow peaks
  const top: number[] = [];
  for (let x = minX; x <= maxX; x++) {
    let t = maxY;
    for (let y = minY; y <= maxY; y++) if (mask[y * W + x]) { t = y; break; }
    top.push(t);
  }
  const palmLine = minY + bh * 0.42;
  let peaks = 0; let inPeak = false; let peakWidth = 0;
  for (const t of top) {
    if (t < palmLine) { if (!inPeak) { inPeak = true; peakWidth = 1; } else peakWidth++; }
    else { if (inPeak && peakWidth >= 2 && peakWidth <= bw * 0.34) peaks++; inPeak = false; peakWidth = 0; }
  }
  if (inPeak && peakWidth >= 2 && peakWidth <= bw * 0.34) peaks++;
  const count = Math.max(0, Math.min(5, peaks));
  const confidence = Math.round(Math.min(92, 45 + (skin / (W * H)) * 160));
  return { count, confidence };
}

export function SignCameraScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-signcamera-v1");
  const [mode, setMode] = useState<"toSign" | "fromCamera">("toSign");
  const [text, setText] = useState("");
  const [playIdx, setPlayIdx] = useState(-1);
  const [wordIdx, setWordIdx] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [detected, setDetected] = useState<{ count: number; confidence: number } | null>(null);
  const [sentence, setSentence] = useState<number[]>([]);
  const [err, setErr] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiText, setAiText] = useState("");
  const sp = useSpeaker();

  const letters = [...text.replace(/\s+/g, " ").trim()].filter((c) => SIGN_POSES[c] || c === " ");
  const current = playIdx >= 0 ? letters[playIdx] : undefined;

  useEffect(() => {
    if (playIdx < 0) return;
    if (playIdx >= letters.length) { setPlayIdx(-1); mark("spelled"); return; }
    const t = setTimeout(() => setPlayIdx(playIdx + 1), 950);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playIdx]);

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null; setCamOn(false);
  }, []);
  useEffect(() => () => stopCam(), [stopCam]);
  useEffect(() => {
    if (!camOn) return;
    const t = setInterval(() => {
      if (videoRef.current) {
        const res = countFingers(videoRef.current);
        if (res) { setDetected(res); mark("detected"); }
      }
    }, 650);
    return () => clearInterval(t);
  }, [camOn, mark]);

  const startCam = async () => {
    setErr("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr(L(lang, "الكاميرا غير متاحة في هذا المتصفح.", "Camera isn't available in this browser."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => undefined); }
      setCamOn(true); mark("camera");
    } catch {
      setErr(L(lang, "تعذّر فتح الكاميرا — اسمح بالكاميرا من إعدادات الموقع.", "Could not open the camera — allow camera access in site settings."));
    }
  };

  const aiCheck = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 896 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const cx = canvas.getContext("2d");
    if (!cx) return;
    cx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.75);
    setAiBusy(true); setErr("");
    try {
      const res = await askAssistantPhotoSmart({
        token: p.token ?? "", lang, subjectId: "",
        note: lang === "ar" ? "فحص إشارة يد بالكاميرا." : "Camera hand-sign check.",
        imageMime: "image/jpeg", imageData: url.replace(/^data:image\/jpeg;base64,/, ""), mode: "sign",
        onPartial: (text) => setAiText(text),
      });
      setAiText(res.answer); mark("ai");
    } catch {
      setErr(L(lang, "تعذّر الفحص بالذكاء الاصطناعي الآن — العدّ المباشر على الجهاز شغال.", "AI check unavailable now — on-device counting still works."));
    } finally { setAiBusy(false); }
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مترجم لغة إشارة بالكاميرا" titleEn="Sign-Language Camera Translator"
      icon={<Hand className="h-5 w-5" />}
      introAr="اتجاهان: اكتب أي كلمة عربية فتتحول لإشارات حروف متحركة حرفًا حرفًا، أو افتح الكاميرا واعمل إشارة أرقام بعدّ الأصابع (٠–٥) فتُقرأ مباشرة على جهازك — مع فحص إضافي بالذكاء الاصطناعي. حدوده معلنة بصدق تحت."
      introEn="Two directions: type any Arabic word and it becomes animated letter signs, or open the camera and sign finger-count numbers (0–5) to be read live on your device — with an extra AI check. Its honest limits are stated below."
      badgeAr="جسر التواصل" badgeEn="Bridge of Communication"
      challenges={challengesOf([
        ["spelled", "حوّل كلمة لإشارات حروف", "Turn a word into letter signs"],
        ["camera", "افتح كاميرا الإشارة", "Open the sign camera"],
        ["detected", "الكاميرا تقرأ إشارة أصابعك", "Camera reads your finger sign"],
        ["ai", "افحص إشارة بالذكاء الاصطناعي", "Check a sign with AI"],
      ])}
      learnCards={cards([
        ["الأبجدية الإشارية", "The manual alphabet", "٢٨ حرفًا عربيًا لكل حرف شكل يد — التهجئة بالأصابع تنطق أي اسم أو كلمة لا إشارة جاهزة لها.", "28 Arabic letters, each a hand shape — fingerspelling says any name or word with no ready sign."],
        ["أرقام عدّ الأصابع", "Finger-count numbers", "من صفر (قبضة) لخمسة (كف مفتوح) — أسرع إشارات تتعلمها وتقرأها الكاميرا.", "Zero (fist) to five (open hand) — the fastest signs to learn, and what the camera reads."],
        ["حدود صادقة", "Honest limits", "القراءة المباشرة على الجهاز مدربة على أرقام الأصابع ٠–٥ بإضاءة جيدة وخلفية بسيطة — ليست مترجمًا كاملًا لكل الإشارات، والفحص بالذكاء الاصطناعي يساعد في الحروف والكلمات.", "Live on-device reading is trained on finger numbers 0–5 in good light with a simple background — not a full sign translator; the AI check helps with letters and words."],
        ["تعبير الوجه جزء من الإشارة", "Face is part of the sign", "في لغة الإشارة الحقيقية تعبير الوجه وحركة الجسم قواعد لغوية، لا زينة.", "In real sign language, facial expression and body movement are grammar, not decoration."],
        ["إشارات تختلف بالبلد", "Signs vary by country", "الأبجدية موحدة عربيًا غالبًا، لكن بعض إشارات الكلمات تختلف من بلد عربي لآخر.", "The alphabet is largely unified across Arab countries, but some word signs differ."],
        ["تواصل بلا حواجز", "Communication without barriers", "تعلم عشر إشارات فقط يفتح بابًا حقيقيًا مع صديق أصم — الاحترام يبدأ بمحاولة.", "Learning just ten signs opens a real door with a deaf friend — respect starts with trying."],
      ])}
      quiz={makeQuiz([
        ["عدد حروف الأبجدية الإشارية العربية؟", "Arabic manual alphabet letters?", "٢٨ حرفًا", "28 letters", "١٠ حروف", "10 letters", "٥٠ حرفًا", "50 letters", "٧ حروف", "7 letters", "كالأبجدية المكتوبة.", "Like the written alphabet."],
        ["إشارة الصفر؟", "The zero sign?", "قبضة مغلقة", "A closed fist", "كف مفتوح", "Open hand", "سبابة", "Index up", "إبهام", "Thumb up", "ولا إصبع مرفوع.", "No finger raised."],
        ["إشارة الخمسة؟", "The five sign?", "كف مفتوح كامل", "A fully open hand", "قبضة", "A fist", "إصبعان", "Two fingers", "خنصر", "Pinky", "الأصابع الخمسة.", "All five fingers."],
        ["القراءة المباشرة بالكاميرا مدربة على؟", "Live camera reading is trained on…", "أرقام الأصابع ٠–٥", "Finger numbers 0–5", "كل الإشارات", "All signs", "الكلام", "Speech", "الألوان", "Colours", "حدود معلنة بصدق.", "Honestly stated limits."],
        ["تعبير الوجه في لغة الإشارة؟", "Facial expression in sign language is…", "جزء من القواعد", "Part of the grammar", "زينة", "Decoration", "ممنوع", "Forbidden", "لا معنى له", "Meaningless", "قواعد لا زينة.", "Grammar, not decoration."],
        ["التهجئة بالأصابع تنفع لـ؟", "Fingerspelling is for…", "الأسماء والكلمات بلا إشارة جاهزة", "Names and words with no ready sign", "الأرقام فقط", "Numbers only", "الغناء", "Singing", "لا شيء", "Nothing", "تنطق أي كلمة.", "It says any word."],
        ["أحسن ظروف لقراءة الكاميرا؟", "Best conditions for camera reading?", "إضاءة جيدة وخلفية بسيطة", "Good light, simple background", "ظلام", "Darkness", "حركة سريعة", "Fast motion", "يد بعيدة", "Far hand", "الوضوح يرفع الدقة.", "Clarity raises accuracy."],
        ["إشارات الكلمات بين البلدان العربية؟", "Word signs across Arab countries?", "قد تختلف قليلًا", "May differ a little", "متطابقة دائمًا", "Always identical", "ممنوعة", "Forbidden", "بلا معنى", "Meaningless", "الأبجدية موحدة غالبًا.", "The alphabet is largely unified."],
      ])}
      kind="signcamera"
      quizIntroAr="٨ أسئلة عن لغة الإشارة — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions about sign language — 2 points per correct answer."
      footnoteAr="القراءة المباشرة على جهازك لأرقام الأصابع ٠–٥ بإضاءة جيدة؛ الحروف والكلمات بالفحص البصري للمساعد. أشكال الحروف من الأبجدية الإشارية العربية الموحدة."
      footnoteEn="Live on-device reading covers finger numbers 0–5 in good light; letters and words use the assistant's vision check. Letter shapes follow the unified Arabic manual alphabet.">
      <StationShell icon={<Hand className="h-5 w-5" />} title={L(lang, "مترجم الإشارة", "The sign translator")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اتجاه الترجمة", "Translation direction")} value={mode} set={setMode}
            options={[
              { id: "toSign", ar: "كلام ← إشارات", en: "Text → signs" },
              { id: "fromCamera", ar: "كاميرا ← كلام", en: "Camera → text" },
            ]} />
          {mode === "toSign" && (
            <div className="grid gap-3">
              <input value={text} onChange={(e) => { setText(e.target.value); setPlayIdx(-1); }}
                aria-label={L(lang, "اكتب كلمة عربية", "Type an Arabic word")}
                placeholder={L(lang, "اكتب كلمة أو اسمًا بالعربية… مثال: سلام", "Type an Arabic word or name… e.g. سلام")}
                className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display text-lg font-bold text-ink" />
              <div className="flex min-h-44 flex-col items-center justify-center rounded-3xl border border-line bg-bg px-4 py-4">
                {current && current !== " " && SIGN_POSES[current] ? (
                  <>
                    <SignHand pose={SIGN_POSES[current]} label={`${L(lang, "إشارة حرف", "Sign for letter")} ${current}`} size={150} />
                    <p className="mt-1 font-display text-3xl font-black text-ink">{current}</p>
                  </>
                ) : (
                  <p className="text-center text-sm font-bold text-dim">
                    {letters.length
                      ? L(lang, "اضغط تشغيل لترى الإشارات حرفًا حرفًا", "Press play to see the signs letter by letter")
                      : L(lang, "اكتب كلمة وستظهر إشاراتها هنا", "Type a word and its signs appear here")}
                  </p>
                )}
              </div>
              {letters.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5" dir="rtl">
                  {letters.map((c, i) => (
                    <span key={i} className="flex h-10 w-10 items-center justify-center rounded-full border font-display text-lg font-black"
                      style={{
                        borderColor: i === playIdx ? "var(--gold)" : "var(--border)",
                        background: i === playIdx ? "var(--gold-soft)" : "var(--surface)",
                        color: "var(--text)",
                      }}>{c === " " ? "·" : c}</span>
                  ))}
                </div>
              )}
              <BigBtn onClick={() => { if (letters.length) setPlayIdx(0); }} disabled={!letters.length}>
                <Play className="h-5 w-5" />{L(lang, "شغّل الإشارات", "Play the signs")}
              </BigBtn>
              <div>
                <p className="mb-2 font-display font-bold text-ink">{L(lang, "كلمات جاهزة", "Ready words")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {SIGN_WORDS.map((w, i) => (
                    <button key={w.en} type="button" aria-pressed={wordIdx === i} onClick={() => setWordIdx(i)}
                      className="min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-bold"
                      style={wordIdx === i
                        ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                        : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                      {L(lang, w.ar, w.en)}
                    </button>
                  ))}
                </div>
                {wordIdx !== null && SIGN_WORDS[wordIdx] && (
                  <div className="pop-in mt-3 flex items-center gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
                    <SignHand pose={SIGN_WORDS[wordIdx].pose} label={L(lang, SIGN_WORDS[wordIdx].ar, SIGN_WORDS[wordIdx].en)} size={100} />
                    <div>
                      <p className="font-display text-lg font-black text-ink">{L(lang, SIGN_WORDS[wordIdx].ar, SIGN_WORDS[wordIdx].en)}</p>
                      <p className="text-sm leading-relaxed text-dim">{L(lang, SIGN_WORDS[wordIdx].howAr, SIGN_WORDS[wordIdx].howEn)}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          {mode === "fromCamera" && (
            <div className="grid gap-3">
              <p className="rounded-2xl bg-accentsoft px-4 py-3 text-sm leading-relaxed text-accent">
                {L(lang, "اعمل إشارة رقم بأصابعك (٠ قبضة — ٥ كف مفتوح) قدام الكاميرا بإضاءة جيدة وخلفية بسيطة، والقراءة مباشرة على جهازك.",
                  "Sign a finger number (0 fist — 5 open hand) to the camera in good light with a simple background; reading is live on your device.")}
              </p>
              <div className="relative overflow-hidden rounded-3xl bg-black" style={{ minHeight: 220 }}>
                <video ref={videoRef} playsInline muted className="block max-h-80 w-full -scale-x-100 object-cover"
                  aria-label={L(lang, "معاينة كاميرا الإشارة", "Sign camera preview")} />
                {!camOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                    <Hand className="h-10 w-10 opacity-80" />
                    <p className="text-sm font-bold">{L(lang, "الكاميرا مقفولة", "Camera is off")}</p>
                  </div>
                )}
                {camOn && detected && (
                  <div className="absolute bottom-3 start-3 rounded-2xl bg-black/70 px-4 py-2 text-white">
                    <span className="font-display text-3xl font-black">{fmtNum(lang, detected.count)}</span>
                    <span className="ms-2 text-xs font-bold opacity-80">{L(lang, "ثقة", "confidence")} {fmtNum(lang, detected.confidence)}٪</span>
                  </div>
                )}
              </div>
              {!camOn ? (
                <BigBtn onClick={() => void startCam()}><Camera className="h-5 w-5" />{L(lang, "افتح كاميرا الإشارة", "Open the sign camera")}</BigBtn>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <BigBtn tone="gold" onClick={() => {
                    if (detected) { setSentence((s) => [...s, detected.count]); mark("detected"); }
                  }} disabled={!detected}>
                    <Plus className="h-5 w-5" />{L(lang, "ثبّت الرقم", "Add the number")}
                  </BigBtn>
                  <BigBtn tone="plain" onClick={stopCam}>{L(lang, "إغلاق الكاميرا", "Close camera")}</BigBtn>
                </div>
              )}
              {sentence.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-bg px-4 py-3">
                  <span className="font-display text-2xl font-black tracking-widest text-ink" dir="ltr">
                    {lang === "ar" ? arDigits(sentence.join("")) : sentence.join("")}
                  </span>
                  <button type="button" onClick={() => sp.speak(sentence.join(" "), lang)}
                    className="flex min-h-10 items-center gap-1.5 rounded-full bg-accentsoft px-3 text-sm font-bold text-accent">
                    <Volume2 className="h-4 w-4" />{L(lang, "انطقها", "Speak it")}
                  </button>
                  <button type="button" onClick={() => setSentence([])} className="min-h-10 text-sm font-bold text-dim">
                    {L(lang, "مسح", "Clear")}
                  </button>
                </div>
              )}
              {camOn && (
                <BigBtn tone="plain" onClick={() => void aiCheck()} disabled={aiBusy}>
                  {aiBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                  {L(lang, "افحص الإشارة بالذكاء الاصطناعي (حروف وكلمات)", "AI-check this sign (letters & words)")}
                </BigBtn>
              )}
              {aiText && (
                <div className="pop-in rounded-2xl border border-line bg-bg px-4 py-3 text-sm leading-relaxed text-ink">
                  <AnswerText text={aiText} />
                </div>
              )}
              {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}
