// دفتر ملاحظات ذكي — the smart notebook.
//
// The student writes their study notes or photographs a page of
// their notebook, and the platform turns THOSE notes into study
// material (processSmartNote): a faithful summary, the key points,
// a self-check quiz built only from the notes, and review
// flashcards. Every processed note is saved on the student's account
// (listSmartNotes / getSmartNote / deleteSmartNote), so the notebook
// is a real notebook: reopen any note later, retake its quiz, flip
// its cards again, or delete it.

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Camera, Check, ChevronLeft, ChevronRight, CircleHelp, Layers, ListChecks,
Loader2, Moon, NotebookPen, RotateCcw, Sparkles, Sun, Trash2, X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type Note = NonNullable<ApiResponse<typeof api, "getSmartNote">["note"]>;
type NoteListItem = ApiResponse<typeof api, "listSmartNotes">["notes"][number];

export function SmartNotesScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const queryClient = useQueryClient();
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const df = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric", month: "short", year: "numeric",
  });

  const [openNote, setOpenNote] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const listQ = useQuery({
    queryKey: ["smartNotes", token],
    queryFn: () => api.listSmartNotes({ token: token ?? "" }),
    enabled: Boolean(token) && !openNote,
  });

  const processM = useMutation({
    mutationFn: async () => await api.processSmartNote({
      token: token ?? "",
      lang,
      title: title.trim() ? title.trim() : undefined,
      text: !photo && text.trim() ? text.trim() : undefined,
      imageMime: photo ? photo.mimeType : undefined,
      imageData: photo ? photo.dataBase64 : undefined,
    }),
    onSuccess: (res) => {
      setActionError(false);
      if (!res.ok || !res.note) {
        setUnreadable(true);
        return;
      }
      setUnreadable(false);
      setTitle("");
      setText("");
      setPhoto(null);
      setFormError(null);
      setConfirmDelete(false);
      setOpenNote(res.note);
      void queryClient.invalidateQueries({ queryKey: ["smartNotes"] });
    },
    onError: () => setActionError(true),
  });

  const openM = useMutation({
    mutationFn: async (noteId: number) => await api.getSmartNote({ token: token ?? "", noteId }),
    onSuccess: (res) => {
      if (res.note) {
        setConfirmDelete(false);
        setOpenNote(res.note);
      }
    },
  });

  const deleteM = useMutation({
    mutationFn: async (noteId: number) => await api.deleteSmartNote({ token: token ?? "", noteId }),
    onSuccess: () => {
      setConfirmDelete(false);
      setOpenNote(null);
      void queryClient.invalidateQueries({ queryKey: ["smartNotes"] });
    },
  });

  const submit = () => {
    setUnreadable(false);
    if (!photo && text.trim().length < 30) {
      setFormError(L(lang,
        "اكتب ملاحظاتك الأول (٣٠ حرف على الأقل) أو صوّر صفحة من كراستك.",
        "Write your notes first (at least 30 characters) or photograph a page of your notebook."));
      return;
    }
    setFormError(null);
    processM.mutate();
  };

  const onPickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(false);
    setUnreadable(false);
    try {
      setPhoto(await prepareQuestionPhoto(file));
    } catch {
      setPhotoError(true);
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={() => (openNote ? setOpenNote(null) : onClose())}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <NotebookPen className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">
            {openNote ? openNote.title : L(lang, "دفتر ملاحظات ذكي", "Smart Notebook")}
          </span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {L(lang, "سجّل دخولك الأول عشان دفتر ملاحظاتك يتحفظ على حسابك.", "Sign in first so your notebook is saved on your account.")}
        </p>
      )}

      {openNote ? (
        <NoteView
          lang={lang}
          note={openNote}
          df={df}
          confirmDelete={confirmDelete}
          setConfirmDelete={setConfirmDelete}
          deleting={deleteM.isPending}
          onDelete={() => deleteM.mutate(openNote.id)}
        />
      ) : (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "اكتب ملاحظاتك من الدرس أو صوّر صفحة من كراستك، والمنصة هتلخّصها لك وتطلع أهم النقاط، وتعمل لك اختبار سريع وبطاقات مراجعة — كل ده من ملاحظاتك انت بس، وبيتحفظ في دفترك على حسابك.",
                "Type your lesson notes or photograph a page of your notebook, and the platform will summarize them, pull out the key points, and build you a quick quiz and review flashcards — all from your own notes only, saved in your notebook on your account.")}
            </p>
          </div>

          {/* ---------- new note form ---------- */}
          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="smart-note-title">
            {L(lang, "عنوان الملاحظة (اختياري)", "Note title (optional)")}
          </label>
          <input id="smart-note-title" {...FIELDS.processSmartNote.title} type="text"
            value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder={L(lang, "مثال: درس الكسور — الجمع والطرح", "e.g. Fractions — adding and subtracting")}
            className="mb-4 min-h-12 w-full rounded-2xl border border-line bg-surface px-3.5 py-3 text-sm text-ink outline-none focus:border-accent" />

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="smart-note-text">
            {L(lang, "ملاحظاتك", "Your notes")}
          </label>
          <textarea id="smart-note-text" {...FIELDS.processSmartNote.text} rows={7}
            value={text} onChange={(e) => setText(e.target.value)}
            disabled={Boolean(photo)}
            placeholder={L(lang, "اكتب أو الصق ملاحظات الدرس هنا…", "Write or paste your lesson notes here…")}
            className="w-full resize-y rounded-2xl border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-accent disabled:opacity-50" />

          <div className="mt-3">
            {photo ? (
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
                <img src={photo.previewUrl} alt={L(lang, "صورة صفحة الكراسة", "Photo of the notebook page")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">
                  {L(lang, "الصورة جاهزة — المنصة هتقرأ ملاحظاتك منها.", "The photo is ready — the platform will read your notes from it.")}
                </p>
                <button type="button" onClick={() => setPhoto(null)}
                  aria-label={L(lang, "شيل الصورة", "Remove the photo")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink">
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            ) : (
              <div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-hidden="true" tabIndex={-1}
                  onChange={(e) => { void onPickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface px-4 font-bold text-ink">
                  <Camera className="h-5 w-5 text-accent" />
                  {L(lang, "أو صوّر صفحة من كراستك", "Or photograph a page of your notebook")}
                </button>
                {photoError && (
                  <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
                    {L(lang, "الصورة ما اتقرتش — جرّب صورة تانية أوضح.", "The photo couldn't be read — try a clearer one.")}
                  </p>
                )}
              </div>
            )}
          </div>

          {formError && (
            <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="alert">
              {formError}
            </p>
          )}
          {unreadable && (
            <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang,
                "المنصة ما قدرتش تقرأ ملاحظات واضحة هنا — صوّر الصفحة من قريب وإضاءة كويسة، أو اكتب الملاحظات بنفسك.",
                "The platform couldn't read clear notes here — photograph the page up close in good light, or type the notes yourself.")}
            </p>
          )}
          {actionError && (
            <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang, "حصلت مشكلة واحنا بنجهّز ملاحظتك — حاول تاني.", "Something went wrong while preparing your note — please try again.")}
            </p>
          )}

          <button type="button" onClick={submit} disabled={processM.isPending || !token}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99] disabled:opacity-60">
            {processM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {processM.isPending
              ? L(lang, "بنلخّص ونجهّز الأسئلة والبطاقات…", "Summarizing and building the quiz & cards…")
              : L(lang, "لخّص واعمل أسئلة وبطاقات", "Summarize & build quiz and cards")}
          </button>

          {/* ---------- saved notes ---------- */}
          <h2 className="mb-2 mt-7 flex items-center gap-2 font-display text-base font-bold text-ink">
            <NotebookPen className="h-5 w-5 text-accent" />
            {L(lang, "ملاحظاتي المحفوظة", "My saved notes")}
          </h2>
          {listQ.isPending && token && (
            <p className="flex items-center gap-2 py-4 text-sm text-dim" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> {L(lang, "بنفتح دفترك…", "Opening your notebook…")}
            </p>
          )}
          {listQ.isError && (
            <p className="py-4 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
              {L(lang, "الدفتر ما فتحش — حاول تاني بعد شوية.", "The notebook didn't open — try again in a bit.")}
            </p>
          )}
          {listQ.data && listQ.data.notes.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm leading-relaxed text-dim">
              {L(lang, "لسه مفيش ملاحظات محفوظة — اكتب أول ملاحظة فوق وحوّلها لملخص وأسئلة وبطاقات.",
                "No saved notes yet — write your first note above and turn it into a summary, quiz and cards.")}
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            {(listQ.data?.notes ?? []).map((n: NoteListItem) => (
              <button key={n.id} type="button" onClick={() => openM.mutate(n.id)}
                className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                  <NotebookPen className="h-5.5 w-5.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-base font-bold text-ink">{n.title}</span>
                  <span className="mt-0.5 block text-xs text-dim">
                    {df.format(new Date(n.createdAt))}
                    {" · "}
                    {n.sourceKind === "photo"
                      ? L(lang, "من صورة كراسة", "From a notebook photo")
                      : L(lang, "مكتوبة", "Typed")}
                    {" · "}
                    {nf.format(n.questionCount)} {L(lang, "أسئلة", "questions")}
                    {" · "}
                    {nf.format(n.cardCount)} {L(lang, "بطاقات", "cards")}
                  </span>
                </span>
                {openM.isPending && openM.variables === n.id
                  ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-dim" />
                  : <FwdIcon className="h-5 w-5 shrink-0 text-dim" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}

// ==================== one open note ====================

function NoteView({ lang, note, df, confirmDelete, setConfirmDelete, deleting, onDelete }: {
  lang: Lang;
  note: Note;
  df: Intl.DateTimeFormat;
  confirmDelete: boolean;
  setConfirmDelete: (v: boolean) => void;
  deleting: boolean;
  onDelete: () => void;
}) {
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const PrevIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const NextIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const [showSource, setShowSource] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const answeredCount = Object.keys(answers).length;
  const correctCount = note.questions.reduce(
    (sum, q, i) => sum + ((answers[i] !== undefined && answers[i] === q.answer) ? 1 : 0), 0);
  const card = note.cards[cardIdx] ?? null;

  const moveCard = (dir: 1 | -1) => {
    setFlipped(false);
    setTimeout(() => {
      setCardIdx((i) => Math.max(0, Math.min(note.cards.length - 1, i + dir)));
    }, 120);
  };

  return (
    <div>
      <p className="mb-3 text-xs font-bold text-dim">
        {df.format(new Date(note.createdAt))}
        {" · "}
        {note.sourceKind === "photo"
          ? L(lang, "من صورة كراسة", "From a notebook photo")
          : L(lang, "ملاحظات مكتوبة", "Typed notes")}
      </p>

      {/* summary */}
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Sparkles className="h-5 w-5 text-accent" />
          {L(lang, "الملخص", "Summary")}
        </h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-loose text-ink">{note.summary}</p>
        {note.keyPoints.length > 0 && (
          <>
            <h3 className="mt-4 flex items-center gap-2 text-sm font-black text-ink">
              <ListChecks className="h-4.5 w-4.5 text-accent" />
              {L(lang, "أهم النقاط", "Key points")}
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {note.keyPoints.map((k, i) => (
                <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
                  <span>{k}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" onClick={() => setShowSource((v) => !v)}
          aria-expanded={showSource}
          className="mt-4 min-h-10 rounded-xl border border-line bg-bg px-3 text-sm font-bold text-ink">
          {showSource
            ? L(lang, "اخفي ملاحظاتي الأصلية", "Hide my original notes")
            : L(lang, "شوف ملاحظاتي الأصلية", "See my original notes")}
        </button>
        {showSource && (
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-bg px-3.5 py-3 text-sm leading-loose text-ink">
            {note.sourceText}
          </p>
        )}
      </section>

      {/* self-check quiz */}
      {note.questions.length > 0 && (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <CircleHelp className="h-5 w-5 text-accent" />
              {L(lang, "اختبر نفسك", "Test yourself")}
            </h2>
            {answeredCount > 0 && (
              <span className="rounded-full bg-accentsoft px-3 py-1 text-xs font-black text-accent" role="status">
                {L(lang, `نتيجتك: ${nf.format(correctCount)} من ${nf.format(answeredCount)}`,
                  `Your score: ${correctCount} of ${answeredCount}`)}
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-col gap-4">
            {note.questions.map((q, qi) => {
              const chosen = answers[qi];
              const done = chosen !== undefined;
              return (
                <div key={qi} className="rounded-2xl border border-line bg-bg p-3.5">
                  <p className="text-sm font-bold leading-relaxed text-ink">
                    {nf.format(qi + 1)}. {q.q}
                  </p>
                  <div className="mt-2.5 flex flex-col gap-2" role="radiogroup"
                    aria-label={L(lang, `السؤال ${qi + 1}`, `Question ${qi + 1}`)}>
                    {q.options.map((opt, oi) => {
                      const isCorrect = oi === q.answer;
                      const isChosen = chosen === oi;
                      const style = !done
                        ? { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }
                        : isCorrect
                          ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--ink)" }
                          : isChosen
                            ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--ink)" }
                            : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--dim)" };
                      return (
                        <button key={oi} type="button" role="radio" aria-checked={isChosen}
                          disabled={done}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                          className="flex min-h-11 items-center gap-2 rounded-xl border-2 px-3 py-2 text-start text-sm font-bold disabled:cursor-default"
                          style={style}>
                          <span className="flex-1">{opt}</span>
                          {done && isCorrect && <Check className="h-4.5 w-4.5 shrink-0" style={{ color: "var(--good)" }} />}
                          {done && isChosen && !isCorrect && <X className="h-4.5 w-4.5 shrink-0" style={{ color: "var(--bad)" }} />}
                        </button>
                      );
                    })}
                  </div>
                  {done && (
                    <p className="pop-in mt-2.5 text-sm leading-relaxed text-ink" aria-live="polite">
                      <span className="font-black" style={{ color: chosen === q.answer ? "var(--good)" : "var(--bad)" }}>
                        {chosen === q.answer
                          ? L(lang, "صح! ", "Correct! ")
                          : L(lang, "الإجابة الصح: ", "The right answer: ")}
                      </span>
                      {chosen !== q.answer && <>{q.options[q.answer]} — </>}
                      {q.why}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          {answeredCount === note.questions.length && note.questions.length > 0 && (
            <div className="pop-in mt-4 text-center">
              <p className="font-display text-base font-black text-ink" role="status">
                {correctCount === note.questions.length
                  ? L(lang, "برافو! جاوبت على كل الأسئلة صح 🎉", "Bravo! You got every question right 🎉")
                  : L(lang, `خلّصت الاختبار: ${nf.format(correctCount)} من ${nf.format(note.questions.length)} صح`,
                      `Quiz done: ${correctCount} of ${note.questions.length} correct`)}
              </p>
              <button type="button" onClick={() => setAnswers({})}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 font-bold text-white">
                <RotateCcw className="h-4.5 w-4.5" />
                {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}

      {/* review flashcards */}
      {note.cards.length > 0 && card && (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Layers className="h-5 w-5 text-accent" />
              {L(lang, "بطاقات المراجعة", "Review flashcards")}
            </h2>
            <span className="text-xs font-bold text-dim">
              {nf.format(cardIdx + 1)} / {nf.format(note.cards.length)}
            </span>
          </div>
          <button type="button" onClick={() => setFlipped((v) => !v)}
            aria-label={flipped
              ? L(lang, "بطاقة مراجعة — الإجابة ظاهرة، اضغط لقلبها", "Review card — answer showing, tap to flip back")
              : L(lang, "بطاقة مراجعة — اضغط لعرض الإجابة", "Review card — tap to show the answer")}
            className="flip-scene mt-3 block h-56 w-full text-start">
            <span className={`flip-inner block h-full w-full ${flipped ? "flipped" : ""}`}>
              <span className="flip-face flex flex-col rounded-3xl border-2 border-line bg-bg p-5">
                <span className="mb-2 text-xs font-black text-accent">
                  {L(lang, "السؤال", "Question")}
                </span>
                <span className="flex w-full flex-1 items-center overflow-y-auto font-display text-lg font-bold leading-relaxed text-ink">
                  {card.front}
                </span>
                <span className="mt-2 text-center text-xs font-bold text-dim">
                  {L(lang, "اضغط عشان تشوف الإجابة", "Tap to see the answer")}
                </span>
              </span>
              <span className="flip-face back flex flex-col rounded-3xl border-2 p-5"
                style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
                <span className="mb-2 text-xs font-black text-accent">
                  {L(lang, "الإجابة", "Answer")}
                </span>
                <span className="flex w-full flex-1 items-center overflow-y-auto text-base font-bold leading-loose text-ink">
                  {card.back}
                </span>
                <span className="mt-2 text-center text-xs font-bold text-dim">
                  {L(lang, "اضغط عشان ترجع للسؤال", "Tap to go back to the question")}
                </span>
              </span>
            </span>
          </button>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={() => moveCard(-1)} disabled={cardIdx <= 0}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-bg px-4 font-bold text-ink disabled:opacity-40">
              <PrevIcon className="h-4.5 w-4.5" />
              {L(lang, "السابق", "Previous")}
            </button>
            <button type="button" onClick={() => moveCard(1)} disabled={cardIdx >= note.cards.length - 1}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-bg px-4 font-bold text-ink disabled:opacity-40">
              {L(lang, "التالي", "Next")}
              <NextIcon className="h-4.5 w-4.5" />
            </button>
          </div>
        </section>
      )}

      {/* delete */}
      <div className="mt-5">
        {confirmDelete ? (
          <div className="flex flex-col gap-2.5 rounded-3xl border p-4" style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
            <p className="text-sm font-bold leading-relaxed text-ink">
              {L(lang, "متأكد؟ الملاحظة دي هتتمسح بملخصها وأسئلتها وبطاقاتها، ومش هترجع.",
                "Are you sure? This note will be deleted with its summary, quiz and cards, and it can't come back.")}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={onDelete} disabled={deleting}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 font-bold text-white disabled:opacity-60"
                style={{ background: "var(--bad)" }}>
                {deleting ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Trash2 className="h-4.5 w-4.5" />}
                {L(lang, "أيوه، امسحها", "Yes, delete it")}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)}
                className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-3 font-bold text-ink">
                {L(lang, "لأ، خليها", "No, keep it")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 font-bold"
            style={{ color: "var(--bad)" }}>
            <Trash2 className="h-4.5 w-4.5" />
            {L(lang, "مسح الملاحظة دي", "Delete this note")}
          </button>
        )}
      </div>
    </div>
  );
}
