// المساعد الذكي — AI study assistant.
//
// The student asks about any lesson or question; the server-side
// assistant action (askAssistant) answers with a simple explanation and
// an example. An optional subject context (the subjects of the
// student's grade) sharpens the answer. The conversation is kept in
// this screen's state for the session; nothing is invented client-side.

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
Bot, Camera, ChevronLeft, ChevronRight, ImagePlus, Mic, Moon, Plus, Send,
Sparkles, Square, Sun, Volume2, VolumeX, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
GRADE_SUBJECTS, gradeName, subjectName, t, type DictKey, type Lang,
} from "./i18n";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import {
AnswerSpeaker, BrowserSpeaker, browserSpeechSupported,
} from "./voice";
import { useVoiceInput, VoiceInputBar } from "./VoiceInput";
import {
askAssistantPhotoSmart, askAssistantSmart, type AiUsedSource,
} from "./localAi";
import { AiSettingsButton, AiSettingsPanel, AiSourceBadge } from "./AiSettings";
import { PronunciationPanel } from "./Pronunciation";
import { AnswerText, PendingAnswer } from "./AnswerText";
import { robotAnimClass, robotArtOf, robotColorFilter, robotColorFilterAnim, robotDanceOf, robotOutfitImage } from "./robotCustom";
import { RobotFigure } from "./RobotFigure";
import robotWave from "./assets/robot-wave.webp";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;

interface Msg {
  role: "user" | "assistant";
  text: string;
  answerId?: number;
  imageUrl?: string;
  recognized?: string;
  /** Which engine produced this answer (server / local / Gemini) — badged under the answer. */
  source?: AiUsedSource;
}

const SUGGESTION_KEYS: DictKey[] = ["assistantSug1", "assistantSug2", "assistantSug3"];

export interface AssistantSeed {
  question: string;
  why: string;
  answerText: string;
  subject?: string;
}

export function AssistantScreen({ lang, theme, onToggleTheme, token, user, onClose, seed }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  /** When opened from an exam review ("explain this question"), the
   * question is posted at once with the bank's own explanation as
   * grounding for the assistant's answer. */
  seed?: AssistantSeed | null;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const grade = user?.grade ?? "prim1";
  const subjects = GRADE_SUBJECTS[grade] ?? [];
  const [subject, setSubject] = useState<string>("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [partial, setPartial] = useState("");
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // ONE tools menu for camera + gallery + voice (same pattern as the
  // floating widget): a single composer button opens it as a panel
  // on the right side of the screen.
  const [toolsMenu, setToolsMenu] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [pronOpen, setPronOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [photoNeedsGemini, setPhotoNeedsGemini] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const speakerRef = useRef<AnswerSpeaker | null>(null);
  if (!speakerRef.current) {
    speakerRef.current = new AnswerSpeaker((on) => setSpeaking(on));
  }
  // Browser-voice speaker for local/Gemini answers (no server audio):
  // the device's own speech synthesis, best voice for the language.
  const browserSpeakerRef = useRef<BrowserSpeaker | null>(null);
  if (!browserSpeakerRef.current) {
    browserSpeakerRef.current = new BrowserSpeaker((on) => setSpeaking(on));
  }

  useEffect(() => () => {
    speakerRef.current?.stop();
    browserSpeakerRef.current?.stop();
  }, []);

  /** Speaks an answer: the platform voice for server answers, the browser voice otherwise. */
  const speakAnswer = (res: { answerId?: number; answer: string }) => {
    if (res.answerId !== undefined && token) {
      void speakerRef.current?.play(token, res.answerId, lang);
    } else {
      browserSpeakerRef.current?.speak(res.answer, lang);
    }
  };
  const stopSpeaking = () => {
    speakerRef.current?.stop();
    browserSpeakerRef.current?.stop();
  };

  const askM = useMutation({
    mutationFn: async (args: { question: string; referenceWhy?: string; referenceAnswer?: string; subjectName?: string; history?: { role: "user" | "assistant"; text: string }[] }) =>
      await askAssistantSmart({
        token: token ?? "",
        lang,
        question: args.question,
        grade,
        subjectId: subject,
        subjectLabel: args.subjectName,
        referenceWhy: args.referenceWhy,
        referenceAnswer: args.referenceAnswer,
        history: args.history,
        onPartial: setPartial,
      }),
    onSuccess: (res) => {
      setPartial("");
      setMessages((m) => [...m, { role: "assistant", text: res.answer, answerId: res.answerId, source: res.source }]);
      if (voiceOn) speakAnswer(res);
    },
    onError: () => { setPartial(""); setFailed(true); },
  });

  const photoM = useMutation({
    mutationFn: async (args: { photo: PreparedPhoto; note: string }) =>
      await askAssistantPhotoSmart({
        token: token ?? "",
        lang,
        subjectId: subject,
        grade,
        note: args.note || undefined,
        imageMime: args.photo.mimeType,
        imageData: args.photo.dataBase64,
        onPartial: setPartial,
      }),
    onSuccess: (res) => {
      setPartial("");
      setMessages((m) => [...m, {
        role: "assistant",
        text: res.answer,
        answerId: res.answerId,
        recognized: res.questionText,
        source: res.source,
      }]);
      if (voiceOn) speakAnswer(res);
    },
    onError: (e) => {
      setPartial("");
      if (e instanceof Error && e.message === "photo_unavailable") setPhotoNeedsGemini(true);
      else setFailed(true);
    },
  });

  const pending = askM.isPending || photoM.isPending;

  const send = (raw?: string) => {
    const question = (raw ?? input).trim();
    if (pending) return;
    if (photo) {
      if (question.length > 0 && question.length < 2) return;
      setFailed(false);
      setPhotoNeedsGemini(false);
      setMessages((m) => [...m, {
        role: "user",
        text: question || t(lang, "assistantPhoto"),
        imageUrl: photo.previewUrl,
      }]);
      const current = photo;
      setPhoto(null);
      setInput("");
      photoM.mutate({ photo: current, note: question });
      return;
    }
    if (question.length < 2) return;
    setFailed(false);
    setPartial("");
    setPhotoNeedsGemini(false);
    const history = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    askM.mutate({ question, history });
  };

  // Voice input («اسأل بصوتك»): permission prompt + live transcript
  // into the composer + auto-send, with a clear explanation and a
  // type-instead fallback for every failure — never a silent no-op
  // (see VoiceInput.tsx).
  const voice = useVoiceInput({
    lang,
    onTranscript: (text) => setInput(text),
    onFinal: (q) => { if (!photo) send(q); },
  });

  const onPhotoFile = async (file: File | undefined) => {
    setToolsMenu(false);
    if (!file) return;
    setPhotoError(false);
    try {
      setPhoto(await prepareQuestionPhoto(file));
    } catch {
      setPhotoError(true);
    }
  };


  // Seeded from an exam review: ask about that exact question once.
  const seedAskedRef = useRef(false);
  useEffect(() => {
    if (!seed || seedAskedRef.current) return;
    seedAskedRef.current = true;
    setMessages([{ role: "user", text: seed.question }]);
    askM.mutate({
      question: lang === "ar"
        ? "اشرح لي السؤال ده ببساطة وبمثال، وليه الإجابة الصحيحة هي دي؟"
        : "Explain this question simply, with an example — and why is this the correct answer?",
      referenceWhy: seed.why,
      referenceAnswer: seed.answerText,
      subjectName: seed.subject,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, partial]);

  return (
    <main className="screen-in relative mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-4 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Bot className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "assistantTitle")}</span>
        </h1>
        <button type="button"
          onClick={() => { if (speaking) stopSpeaking(); setVoiceOn((v) => !v); }}
          aria-pressed={voiceOn}
          aria-label={voiceOn ? t(lang, "assistantVoiceOn") : t(lang, "assistantVoiceOff")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
          style={voiceOn
            ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
            : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
          {voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <AiSettingsButton lang={lang} open={aiSettingsOpen} onToggle={() => setAiSettingsOpen((v) => !v)} />
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <section className="interior-hero world-hero mb-4 min-h-56">
        <div className="hero-aurora absolute inset-0" aria-hidden="true" />
        <span className="hero-orb" style={{ width: 100, height: 100, top: -40, insetInlineEnd: -25, background: "rgba(140,220,255,.35)" }} aria-hidden="true" />
        <div className="relative flex items-center gap-3 p-4">
          <span className="icon-medallion h-12 w-12 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><Bot className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-black leading-tight">{t(lang, "assistantTitle")}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-white/85">{t(lang, "assistantDesc")}</p>
          </div>
        </div>
      </section>

      <div className="mb-3">
        <p className="mb-1.5 text-xs font-bold text-dim">
          {t(lang, "assistantContext")} · {gradeName(grade, lang)}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setSubject("")} aria-pressed={subject === ""}
            className="min-h-9 rounded-full border-2 px-3 text-xs font-bold"
            style={subject === ""
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            —
          </button>
          {subjects.map((s) => (
            <button key={s} type="button" onClick={() => setSubject(s)} aria-pressed={subject === s}
              className="min-h-9 rounded-full border-2 px-3 text-xs font-bold"
              style={subject === s
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--ink)" }}>
              {subjectName(s, lang)}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setPronOpen((v) => !v)} aria-pressed={pronOpen}
          className="mt-2.5 flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold"
          style={pronOpen
            ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
            : { borderColor: "var(--border)", color: "var(--ink)" }}>
          <Mic className="h-4 w-4" />
          {lang === "ar" ? "تدريب نطق الإنجليزية" : "English pronunciation training"}
        </button>
      </div>

      {aiSettingsOpen && (
        <div className="mb-3">
          <AiSettingsPanel lang={lang} onClose={() => setAiSettingsOpen(false)} />
        </div>
      )}

      {pronOpen && token && (
        <div className="mb-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <PronunciationPanel lang={lang} token={token} />
        </div>
      )}

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto pb-2" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="mb-3 flex justify-center">
              <span className="block h-44">
                <RobotFigure src={robotOutfitImage(user?.robotOutfit) ?? robotWave}
                  filter={robotColorFilter(user?.robotColor) || undefined}
                  filterAnim={robotColorFilterAnim(user?.robotColor)}
                  animClass={robotAnimClass(user?.robotAnim) ?? "anim-bot-float"}
                  dance={robotDanceOf(user?.robotAnim)}
                  hat={robotArtOf(user?.robotHat)}
                  accessory={robotArtOf(user?.robotAccessory)}
                  effect={robotArtOf(user?.robotEffect)}
                  shadow="drop-shadow(0 10px 12px rgba(9, 38, 30, 0.30))"
                  className="h-full"
                  imgClassName="h-full w-auto" />
              </span>
            </div>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-ink">
              <Sparkles className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
              {t(lang, "assistantWelcome")}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {SUGGESTION_KEYS.map((k) => (
                <button key={k} type="button" onClick={() => send(t(lang, k))}
                  className="min-h-11 rounded-2xl border border-line bg-bg px-3.5 text-start text-sm font-bold text-ink transition active:scale-[0.99]">
                  {t(lang, k)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-start"}`}>
              <div
                className={`${m.role === "assistant" ? "w-full max-w-[97%]" : "max-w-[92%] whitespace-pre-wrap"} rounded-3xl px-4 py-3 text-sm leading-loose shadow-sm`}
                style={m.role === "user"
                  ? { background: "var(--accent)", color: "#fff", borderStartEndRadius: 8 }
                  : { background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderStartStartRadius: 8 }}>
                {m.role === "assistant" && (
                  <span className="mb-1 flex items-center gap-1.5 text-xs font-black text-accent">
                    <Bot className="h-4 w-4" /> {t(lang, "assistantTitle")}
                  </span>
                )}
                {m.imageUrl && (
                  <img src={m.imageUrl} alt={t(lang, "assistantPhoto")}
                    className="mb-2 max-h-52 w-auto rounded-2xl border border-white/40 object-contain" />
                )}
                {m.recognized && (
                  <span className="mb-1.5 block rounded-xl bg-bg px-2.5 py-1.5 text-xs font-bold leading-relaxed text-dim">
                    {t(lang, "assistantRecognizedQ")}: {m.recognized}
                  </span>
                )}
                {m.role === "assistant" ? <AnswerText text={m.text} /> : m.text}
                {m.role === "assistant" && m.source && (
                  <span className="block"><AiSourceBadge lang={lang} source={m.source} /></span>
                )}
                {m.role === "assistant" && (m.answerId !== undefined || browserSpeechSupported()) && (
                  <span className="mt-2 block">
                    <button type="button"
                      onClick={() => {
                        if (speaking) stopSpeaking();
                        else speakAnswer({ answerId: m.answerId, answer: m.text });
                      }}
                      aria-label={speaking ? t(lang, "assistantStopAnswer") : t(lang, "assistantSpeakAnswer")}
                      className="flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-bg px-3 text-xs font-bold text-accent">
                      {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      {speaking ? t(lang, "assistantStopAnswer") : t(lang, "assistantSpeakAnswer")}
                    </button>
                  </span>
                )}
              </div>
            </div>
          ))}
          {pending && (
            <PendingAnswer
              partial={partial}
              thinkingLabel={photoM.isPending ? t(lang, "assistantReadingPhoto") : t(lang, "assistantThinking")}
              stillLabel={t(lang, "assistantStillWorking")}
            />
          )}
          {failed && (
            <p className="rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {t(lang, "assistantError")}
            </p>
          )}
        </div>
      </div>

      {/* Camera / gallery file inputs, opened from the tools menu */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
        aria-hidden="true" tabIndex={-1}
        onChange={(e) => { void onPhotoFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden"
        aria-hidden="true" tabIndex={-1}
        onChange={(e) => { void onPhotoFile(e.target.files?.[0]); e.target.value = ""; }} />
      {photo && (
        <div className="flex items-center gap-2 pt-2">
          <img src={photo.previewUrl} alt={t(lang, "assistantPhoto")} className="h-14 w-14 rounded-xl border border-line object-cover" />
          <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-dim">{t(lang, "assistantPhoto")}</p>
          <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "assistantPhotoRemove")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {photoError && (
        <p className="pt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "assistantPhotoInvalid")}</p>
      )}
      {photoNeedsGemini && (
        <p className="pt-2 text-xs font-bold" style={{ color: "var(--gold)" }} role="alert">{t(lang, "aiPhotoNeedsGemini")}</p>
      )}
      {(voice.active || voice.error) && (
        <div className="pt-2">
          <VoiceInputBar lang={lang} voice={voice}
            onTypeInstead={() => document.getElementById("assistant-input")?.focus()} />
        </div>
      )}
      {speaking && (
        <p className="flex items-center gap-2 pt-2 text-xs font-black text-accent" role="status">
          <Volume2 className="h-4 w-4 animate-pulse" /> {t(lang, "assistantSpeaking")}
        </p>
      )}

      {/* The camera + voice tools menu: opens on the RIGHT side of
          the screen, above the composer (the box the owner marked
          on their screenshot), from the single tools button. */}
      {toolsMenu && (
        <div
          dir={lang === "ar" ? "rtl" : "ltr"}
          role="menu"
          aria-label={t(lang, "assistantTools")}
          className="anim-chat-panel absolute bottom-28 right-4 z-40 flex w-60 flex-col gap-2 rounded-[1.75rem] border border-line bg-surface p-2.5 shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl bg-accent px-3 text-start text-sm font-bold text-white transition active:scale-[0.98]"
          >
            <Camera className="h-5 w-5 shrink-0" />
            <span className="min-w-0 leading-snug">{t(lang, "assistantTakePhoto")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => galleryRef.current?.click()}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-line bg-bg px-3 text-start text-sm font-bold text-ink transition active:scale-[0.98]"
          >
            <ImagePlus className="h-5 w-5 shrink-0 text-accent" />
            <span className="min-w-0 leading-snug">{t(lang, "assistantPickPhoto")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setToolsMenu(false); voice.toggle(); }}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-line bg-bg px-3 text-start text-sm font-bold text-ink transition active:scale-[0.98]"
          >
            <Mic className="h-5 w-5 shrink-0 text-accent" />
            <span className="min-w-0 leading-snug">{t(lang, "assistantMicLabel")}</span>
          </button>
        </div>
      )}

      <form
        className="mt-2 flex items-end gap-2 border-t border-line pt-3"
        onSubmit={(e) => { e.preventDefault(); send(); }}>
        {/* ONE button for camera + voice: it opens the tools menu on
            the right. While the robot is listening it turns into the
            red stop button. */}
        <button type="button"
          onClick={() => {
            if (voice.active) { voice.stop(); return; }
            setToolsMenu((v) => !v);
            setPhotoError(false);
          }}
          aria-label={voice.active ? t(lang, "assistantStopAnswer") : t(lang, "assistantTools")}
          aria-expanded={!voice.active && toolsMenu}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition active:scale-95"
          style={voice.active
            ? { background: "var(--bad)", color: "#fff" }
            : { border: "1px solid var(--border)", background: "var(--surface)", color: "var(--accent)" }}>
          {voice.active
            ? <Square className="h-5 w-5" />
            : <Plus className={`h-5 w-5 transition-transform duration-200 ${toolsMenu ? "rotate-45" : ""}`} />}
        </button>
        <label className="sr-only" htmlFor="assistant-input">{t(lang, "assistantPlaceholder")}</label>
        {photo ? (
          <textarea
            id="assistant-input"
            {...FIELDS.askAssistantPhoto.note}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(lang, "assistantPhotoNotePlaceholder")}
            rows={2}
            className="min-h-12 flex-1 resize-none rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent"
          />
        ) : (
          <textarea
            id="assistant-input"
            {...FIELDS.askAssistant.question}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(lang, "assistantPlaceholder")}
            rows={2}
            className="min-h-12 flex-1 resize-none rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent"
          />
        )}
        <button type="submit" disabled={pending || (photo ? false : input.trim().length < 2)}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-bold text-white transition active:scale-[0.98] disabled:opacity-50">
          <Send className="h-4.5 w-4.5" /> {t(lang, "assistantSend")}
        </button>
      </form>
    </main>
  );
}
