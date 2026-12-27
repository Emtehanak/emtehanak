// المساعد الذكي العائم — floating smart-assistant chat (Messenger-style).
//
// The platform's robot mascot (the white/black robot with glowing blue
// eyes from the student's reference picture, drawn full-body in four
// moods, with NO backdrop behind it — the cut-out robot alone) floats
// over the screen above the bottom navigation on every main-shell
// screen. It grows while pressed, and tapping it opens the chat in the
// side-by-side layout the student drew: the tall floating chat window
// stands on the LEFT of the screen and the robot stands BIG on the
// RIGHT, filling its half of the screen, and the student talks to the
// same server-side assistant as the full assistant screen
// (askAssistant) — explanations, examples, any lesson question —
// without leaving the screen they are on.
//
// The robot is alive in small ways: it gently floats while closed;
// beside the panel its picture and motion follow the conversation —
// it waves hello (idle), sways while thinking of an answer, bounces
// with joy when an answer lands, and laughs when the student taps it.
//
// The student can also PHOTOGRAPH a question from their book
// (askAssistantPhoto reads it and explains it step by step), TALK to
// the robot (browser speech recognition in, the platform's natural
// voice out — getAssistantAudio voices the stored answer), and train
// English pronunciation with the robot.
//
// The camera and microphone live behind ONE tools button in the
// composer (owner's annotated screenshot): tapping it opens their
// menu in the space on the RIGHT of the chat — the robot's own spot —
// with three rows: take a photo, pick from the gallery, ask by voice.

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
Camera, ImagePlus, Loader2, Mic, Plus, Send, Shirt, Square, Volume2, VolumeX, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
GRADE_SUBJECTS, gradeName, subjectName, t, type DictKey, type Lang,
} from "./i18n";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import {
AnswerSpeaker, BrowserSpeaker, browserSpeechSupported, speechRecognitionSupported, startListening, type ListenHandle,
} from "./voice";
import {
askAssistantPhotoSmart, askAssistantSmart, type AiUsedSource,
} from "./localAi";
import { AiSettingsButton, AiSettingsPanel, AiSourceBadge } from "./AiSettings";
import { PronunciationPanel } from "./Pronunciation";
import { robotAnimClass, robotArtOf, robotColorFilter, robotColorFilterAnim, robotDanceOf, robotOutfitImage } from "./robotCustom";
import { RobotFigure } from "./RobotFigure";
import { RobotStudio } from "./RobotStudio";
import robotWave from "./assets/robot-wave.webp";
import robotThink from "./assets/robot-think.webp";
import robotHappy from "./assets/robot-happy.webp";
import robotLaugh from "./assets/robot-laugh.webp";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;

type Mood = "wave" | "think" | "happy" | "laugh";

const MOOD_IMG: Record<Mood, string> = {
  wave: robotWave,
  think: robotThink,
  happy: robotHappy,
  laugh: robotLaugh,
};

const MOOD_ANIM: Record<Mood, string> = {
  wave: "anim-bot-float",
  think: "anim-bot-sway",
  happy: "anim-bot-bounce",
  laugh: "anim-bot-wiggle",
};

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

// Distance from the bottom of the screen: clears the fixed bottom
// navigation (min-h-14 + safe-area) with a small gap.
const ABOVE_NAV = "calc(env(safe-area-inset-bottom) + 4.75rem)";

// A soft shadow that follows the robot's own silhouette (the cut-out
// has no backdrop), so it reads as floating over the page.
const BOT_SHADOW = "drop-shadow(0 12px 14px rgba(9, 38, 30, 0.35))";

export function AssistantWidget({ lang, token, user }: {
  lang: Lang;
  token: string;
  user: MeUser;
}) {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood>("wave");
  const grade = user.grade ?? "prim1";
  const subjects = GRADE_SUBJECTS[grade] ?? [];
  const [subject, setSubject] = useState<string>("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // ONE tools menu for camera + gallery + voice, opened from the
  // single composer button and shown on the right, over the robot's
  // spot (the box the owner marked on their screenshot).
  const [toolsMenu, setToolsMenu] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState(false);
  const [pronOpen, setPronOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [photoNeedsGemini, setPhotoNeedsGemini] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const moodTimer = useRef<number | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const listenRef = useRef<ListenHandle | null>(null);
  const transcriptRef = useRef("");
  const speakerRef = useRef<AnswerSpeaker | null>(null);
  if (!speakerRef.current) {
    speakerRef.current = new AnswerSpeaker((on) => setSpeaking(on));
  }
  // Browser-voice speaker for local/Gemini answers (no server audio).
  const browserSpeakerRef = useRef<BrowserSpeaker | null>(null);
  if (!browserSpeakerRef.current) {
    browserSpeakerRef.current = new BrowserSpeaker((on) => setSpeaking(on));
  }

  // Robot customization (تخصيص الروبوت): the equipped outfit artwork
  // replaces the robot's picture in every mood, the equipped color
  // tints its glow, and the equipped motion replaces its idle float.
  const outfitImg = robotOutfitImage(user.robotOutfit);
  const colorFilter = robotColorFilter(user.robotColor);
  const customAnim = robotAnimClass(user.robotAnim);
  // Wave-2 customization: an equipped DANCE is performed by the
  // articulated portrait layers (hand + feet move), and the hat /
  // accessory / effect drawings ride on the waving pose.
  const dance = robotDanceOf(user.robotAnim);
  const filterAnim = robotColorFilterAnim(user.robotColor);
  const hatArt = robotArtOf(user.robotHat);
  const accArt = robotArtOf(user.robotAccessory);
  const fxArt = robotArtOf(user.robotEffect);

  const settleMood = (next: Mood, holdMs: number) => {
    setMood(next);
    if (moodTimer.current) window.clearTimeout(moodTimer.current);
    moodTimer.current = window.setTimeout(() => setMood("wave"), holdMs);
  };

  useEffect(() => () => {
    if (moodTimer.current) window.clearTimeout(moodTimer.current);
    listenRef.current?.stop();
    speakerRef.current?.stop();
    browserSpeakerRef.current?.stop();
  }, []);

  /** Speaks an answer: the platform voice for server answers, the browser voice otherwise. */
  const speakAnswer = (res: { answerId?: number; answer: string }) => {
    if (res.answerId !== undefined) {
      void speakerRef.current?.play(token, res.answerId, lang);
    } else {
      browserSpeakerRef.current?.speak(res.answer, lang);
    }
  };
  const stopSpeaking = () => {
    speakerRef.current?.stop();
    browserSpeakerRef.current?.stop();
  };

  const celebrate = (res: { answerId?: number; answer: string }) => {
    settleMood("happy", 3500);
    if (voiceOn) speakAnswer(res);
  };

  const askM = useMutation({
    mutationFn: async (args: { question: string; history?: { role: "user" | "assistant"; text: string }[] }) =>
      await askAssistantSmart({
        token,
        lang,
        question: args.question,
        grade,
        subjectId: subject,
        history: args.history,
      }),
    onSuccess: (res) => {
      setMessages((m) => [...m, { role: "assistant", text: res.answer, answerId: res.answerId, source: res.source }]);
      celebrate(res);
    },
    onError: () => {
      setFailed(true);
      setMood("wave");
    },
  });

  const photoM = useMutation({
    mutationFn: async (args: { photo: PreparedPhoto; note: string }) =>
      await askAssistantPhotoSmart({
        token,
        lang,
        subjectId: subject,
        note: args.note || undefined,
        imageMime: args.photo.mimeType,
        imageData: args.photo.dataBase64,
      }),
    onSuccess: (res) => {
      setMessages((m) => [...m, {
        role: "assistant",
        text: res.answer,
        answerId: res.answerId,
        recognized: res.questionText,
        source: res.source,
      }]);
      celebrate(res);
    },
    onError: (e) => {
      if (e instanceof Error && e.message === "photo_needs_gemini") setPhotoNeedsGemini(true);
      else setFailed(true);
      setMood("wave");
    },
  });

  const pending = askM.isPending || photoM.isPending;
  const shownMood: Mood = pending ? "think" : mood;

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
    setPhotoNeedsGemini(false);
    const history = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    askM.mutate({ question, history });
  };

  const onPhotoFile = async (file: File | undefined) => {
    setToolsMenu(false);
    if (!file) return;
    setPhotoError(false);
    try {
      const prepared = await prepareQuestionPhoto(file);
      setPhoto(prepared);
    } catch {
      setPhotoError(true);
    }
  };

  const toggleMic = () => {
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    if (!speechRecognitionSupported()) {
      setVoiceNote(true);
      return;
    }
    setVoiceNote(false);
    transcriptRef.current = "";
    const handle = startListening({
      lang: lang === "ar" ? "ar-EG" : "en-US",
      onText: (text) => {
        transcriptRef.current = text;
        setInput(text);
      },
      onEnd: () => {
        setListening(false);
        listenRef.current = null;
        // A spoken question is sent at once — that is the voice
        // conversation: talk, and the robot answers (aloud when the
        // voice-reply toggle is on).
        const q = transcriptRef.current.trim();
        if (q.length >= 2 && !photo) send(q);
      },
    });
    if (handle) {
      listenRef.current = handle;
      setListening(true);
    } else {
      setVoiceNote(true);
    }
  };

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, open]);

  // Escape closes the panel, like every chat popover.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open ]);

  if (!open) {
    // Closed: the cut-out robot alone, floating over the screen on the
    // RIGHT side (physical right in both languages — the side it
    // stands on when the chat opens) — no circle, no ring, no backdrop
    // behind it. It grows while pressed.
    return (
      <button
        type="button"
        onClick={() => { setMood("wave"); setOpen(true); }}
        aria-label={t(lang, "assistantOpenChat")}
        className={`${dance ? "" : (customAnim ?? "anim-bot-float")} fixed right-3 z-50 block transition-transform duration-200 hover:scale-110 active:scale-125`}
        style={{ bottom: ABOVE_NAV }}
      >
        <RobotFigure src={outfitImg ?? robotWave}
          filter={colorFilter || undefined} filterAnim={filterAnim}
          dance={dance} hat={hatArt} accessory={accArt} effect={fxArt}
          shadow={BOT_SHADOW}
          imgClassName="h-24 w-auto sm:h-28" />
        <span aria-hidden="true" className="absolute bottom-1 right-0 h-3.5 w-3.5 rounded-full border-2 border-white" style={{ background: "var(--good)" }} />
      </button>
    );
  }

  // The big robot beside the chat: the equipped outfit's artwork (or
  // the mood cut-outs), bouncing while it speaks; an equipped
  // signature motion replaces the plain wave-mood animation.
  const bigRobotSrc = outfitImg ?? MOOD_IMG[shownMood];
  const bigRobotAnim = speaking
    ? "anim-bot-bounce"
    : shownMood === "wave" && customAnim
      ? customAnim
      : MOOD_ANIM[shownMood];
  // The dance layers and the hat/accessory drawings are calibrated
  // for the waving pose: they apply whenever the shown picture IS
  // that pose (an equipped outfit in every mood, or the wave mood).
  const wavePose = Boolean(outfitImg) || shownMood === "wave";
  // The equipped DANCE, though, is the robot's IDLE performance
  // only: the mood states (thinking sway, tap laugh, the bounce of
  // celebration and of speaking) always take the stage, with or
  // without an outfit. Passing the dance in every mood broke
  // exactly those states whenever an outfit was equipped — an
  // outfit makes wavePose true in EVERY mood, so the dance layers
  // replaced the portrait around the clock and the mood animation
  // class never reached the figure (owner's report, 2026-12-05:
  // «الرقصات تقف: رقصة الضحك عند الضغط على الروبوت والتفكير
  // والاحتفال بعد الإجابة»). While a state is showing, the outfit
  // artwork itself carries it via bigRobotAnim, exactly like the
  // classic robot pauses its dance for a mood.
  const dancing = shownMood === "wave" && !speaking;

  // Open layout (the student's drawing): a row locked to physical
  // left/right with dir="ltr" on the wrapper — the tall chat window on
  // the LEFT, the big robot on the RIGHT — whatever the page language.
  // The chat section re-declares the page direction so its Arabic /
  // English content keeps reading correctly inside the LTR row.
  return (
    <>
    <div
      dir="ltr"
      className="fixed inset-x-2 z-50 flex items-start gap-2 sm:inset-x-auto sm:right-4 sm:gap-3"
      style={{ bottom: ABOVE_NAV }}
    >
      {/* Floating chat window: tall, on the left beside the robot */}
      <section
        dir={lang === "ar" ? "rtl" : "ltr"}
        role="dialog"
        aria-label={t(lang, "assistantTitle")}
        className="anim-chat-panel flex min-w-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] border border-line shadow-2xl sm:w-[400px] sm:flex-none"
        style={{
          height: "min(680px, calc(100dvh - 9rem))",
          background: "color-mix(in srgb, var(--surface) 94%, transparent)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
        }}
      >
        {/* Header: title + live status + voice toggle + subject chips + close */}
        <div className="border-b border-line px-3.5 pb-2.5 pt-3"
          style={{ background: "color-mix(in srgb, var(--accent-soft) 82%, transparent)" }}>
          <div className="flex flex-wrap items-start gap-2">
            <div className="min-w-[9.5rem] flex-1">
              <h2 className="font-display text-base font-black leading-snug text-ink">
                {t(lang, "assistantTitle")}
              </h2>
              <p className="mt-0.5 text-xs font-bold leading-relaxed text-dim" role="status">
                {speaking
                  ? t(lang, "assistantSpeaking")
                  : pending
                    ? photoM.isPending
                      ? t(lang, "assistantReadingPhoto")
                      : t(lang, "assistantThinking")
                    : t(lang, "assistantStatus")}
              </p>
            </div>
            <AiSettingsButton lang={lang} open={aiSettingsOpen} onToggle={() => { setAiSettingsOpen((v) => !v); setPronOpen(false); }} />
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              aria-label={lang === "ar" ? "تخصيص الروبوت" : "Customize the robot"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition active:scale-95"
            >
              <Shirt className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (speaking) stopSpeaking();
                setVoiceOn((v) => !v);
              }}
              aria-pressed={voiceOn}
              aria-label={voiceOn ? t(lang, "assistantVoiceOn") : t(lang, "assistantVoiceOff")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
              style={voiceOn
                ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
                : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}
            >
              {voiceOn ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t(lang, "close")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition active:scale-95"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          {/* Subject context chips (same grounding as the full screen) */}
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5" aria-label={`${t(lang, "assistantContext")} · ${gradeName(grade, lang)}`}>
            <button type="button" onClick={() => setSubject("")} aria-pressed={subject === ""}
              className="min-h-8 shrink-0 rounded-full border-2 px-2.5 text-[11px] font-bold"
              style={subject === ""
                ? { borderColor: "var(--accent)", background: "var(--surface)", color: "var(--accent)" }
                : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
              —
            </button>
            {subjects.map((s) => (
              <button key={s} type="button" onClick={() => setSubject(s)} aria-pressed={subject === s}
                className="min-h-8 shrink-0 rounded-full border-2 px-2.5 text-[11px] font-bold"
                style={subject === s
                  ? { borderColor: "var(--accent)", background: "var(--surface)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                {subjectName(s, lang)}
              </button>
            ))}
          </div>
          {/* Pronunciation training toggle */}
          <button type="button" onClick={() => setPronOpen((v) => !v)} aria-pressed={pronOpen}
            className="mt-2 flex min-h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-[11px] font-bold"
            style={pronOpen
              ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
              : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
            <Mic className="h-3.5 w-3.5" />
            {lang === "ar" ? "تدريب نطق الإنجليزية" : "English pronunciation training"}
          </button>
        </div>

        {aiSettingsOpen ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3"
            style={{ background: "color-mix(in srgb, var(--bg) 68%, transparent)" }}>
            <AiSettingsPanel lang={lang} onClose={() => setAiSettingsOpen(false)} />
          </div>
        ) : pronOpen ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3"
            style={{ background: "color-mix(in srgb, var(--bg) 68%, transparent)" }}>
            <PronunciationPanel lang={lang} token={token} />
          </div>
        ) : (
          /* Messages */
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-live="polite"
            style={{ background: "color-mix(in srgb, var(--bg) 68%, transparent)" }}>
            {messages.length === 0 && (
              <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                <p className="text-sm leading-relaxed text-ink">{t(lang, "assistantWelcome")}</p>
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
                <div key={i} className="flex items-end gap-1.5">
                  {m.role === "assistant" && (
                    <img src={outfitImg ?? robotWave} alt="" className="h-9 w-auto shrink-0 select-none" draggable={false}
                      style={colorFilter ? { filter: colorFilter } : undefined} />
                  )}
                  <div
                    className="max-w-[88%] whitespace-pre-wrap rounded-3xl px-3.5 py-2.5 text-sm leading-loose shadow-sm"
                    style={m.role === "user"
                      ? { background: "var(--accent)", color: "#fff", borderStartEndRadius: 8, marginInlineStart: "auto" }
                      : { background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderStartStartRadius: 8 }}>
                    {m.imageUrl && (
                      <img src={m.imageUrl} alt={t(lang, "assistantPhoto")}
                        className="mb-2 max-h-44 w-auto rounded-2xl border border-white/40 object-contain" />
                    )}
                    {m.recognized && (
                      <span className="mb-1.5 block rounded-xl bg-bg px-2.5 py-1.5 text-xs font-bold leading-relaxed text-dim">
                        {t(lang, "assistantRecognizedQ")}: {m.recognized}
                      </span>
                    )}
                    {m.text}
                    {m.role === "assistant" && m.source && (
                      <span className="block"><AiSourceBadge lang={lang} source={m.source} /></span>
                    )}
                    {m.role === "assistant" && (m.answerId !== undefined || browserSpeechSupported()) && (
                      <span className="mt-1.5 block">
                        <button type="button"
                          onClick={() => {
                            if (speaking) stopSpeaking();
                            else speakAnswer({ answerId: m.answerId, answer: m.text });
                          }}
                          aria-label={speaking ? t(lang, "assistantStopAnswer") : t(lang, "assistantSpeakAnswer")}
                          className="flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 text-[11px] font-bold text-accent">
                          {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                          {speaking ? t(lang, "assistantStopAnswer") : t(lang, "assistantSpeakAnswer")}
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {pending && (
                <p className="flex items-center gap-2 px-1 text-sm font-bold text-dim" role="status">
                  <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />
                  {photoM.isPending ? t(lang, "assistantReadingPhoto") : t(lang, "assistantThinking")}
                </p>
              )}
              {failed && (
                <p className="rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                  {t(lang, "assistantError")}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Camera / gallery file inputs, opened from the tools menu */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
          aria-hidden="true" tabIndex={-1}
          onChange={(e) => { void onPhotoFile(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept="image/*" className="hidden"
          aria-hidden="true" tabIndex={-1}
          onChange={(e) => { void onPhotoFile(e.target.files?.[0]); e.target.value = ""; }} />

        {/* Attached photo preview */}
        {photo && (
          <div className="flex items-center gap-2 border-t border-line bg-surface px-3 pt-2.5">
            <img src={photo.previewUrl} alt={t(lang, "assistantPhoto")} className="h-12 w-12 rounded-xl border border-line object-cover" />
            <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-dim">{t(lang, "assistantPhoto")}</p>
            <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "assistantPhotoRemove")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-bg text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {photoError && (
          <p className="border-t border-line bg-surface px-3 pt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">
            {t(lang, "assistantPhotoInvalid")}
          </p>
        )}
        {voiceNote && (
          <p className="border-t border-line bg-surface px-3 pt-2 text-xs font-bold" style={{ color: "var(--gold)" }} role="alert">
            {t(lang, "assistantVoiceUnsupported")}
          </p>
        )}
        {photoNeedsGemini && (
          <p className="border-t border-line bg-surface px-3 pt-2 text-xs font-bold" style={{ color: "var(--gold)" }} role="alert">
            {t(lang, "aiPhotoNeedsGemini")}
          </p>
        )}
        {listening && (
          <p className="flex items-center gap-2 border-t border-line bg-surface px-3 pt-2 text-xs font-black text-accent" role="status">
            <Mic className="h-4 w-4 animate-pulse" /> {t(lang, "assistantListening")}
          </p>
        )}

        {/* Input */}
        <form
          className="flex items-end gap-2 border-t border-line bg-surface px-3 py-2.5"
          onSubmit={(e) => { e.preventDefault(); send(); }}>
          {/* ONE button for camera + voice: it opens the tools menu
              on the right, in the robot's spot. While the robot is
              listening it turns into the red stop button. */}
          <button type="button"
            onClick={() => {
              if (listening) { toggleMic(); return; }
              setToolsMenu((v) => !v);
              setPhotoError(false);
            }}
            aria-label={listening ? t(lang, "assistantStopAnswer") : t(lang, "assistantTools")}
            aria-expanded={!listening && toolsMenu}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95"
            style={listening
              ? { background: "var(--bad)", color: "#fff" }
              : { border: "1px solid var(--border)", background: "var(--bg)", color: "var(--accent)" }}>
            {listening
              ? <Square className="h-5 w-5" />
              : <Plus className={`h-5 w-5 transition-transform duration-200 ${toolsMenu ? "rotate-45" : ""}`} />}
          </button>
          <label className="sr-only" htmlFor="assistant-widget-input">{t(lang, "assistantPlaceholder")}</label>
          {photo ? (
            <textarea
              id="assistant-widget-input"
              {...FIELDS.askAssistantPhoto.note}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(lang, "assistantPhotoNotePlaceholder")}
              rows={1}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent"
            />
          ) : (
            <textarea
              id="assistant-widget-input"
              {...FIELDS.askAssistant.question}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(lang, "assistantPlaceholder")}
              rows={1}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent"
            />
          )}
          <button type="submit" disabled={pending || (photo ? false : input.trim().length < 2)}
            aria-label={t(lang, "assistantSend")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-95 disabled:opacity-50">
            <Send className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </form>
      </section>

      {/* The robot, standing on the right beside the chat (the
          rectangle the student drew, kept a touch smaller at their
          request so the chat gets a little more room): sized by
          width so every mood fills the same box. Tapping it makes
          it laugh. The camera + voice tools menu opens HERE, in
          this same spot on the right, covering the robot while it
          is open (owner's annotated screenshot). */}
      <div className="relative w-[36vw] max-w-[170px] shrink-0 sm:w-[196px] sm:max-w-none">
        <button
          type="button"
          onClick={() => { if (!pending) settleMood("laugh", 2000); }}
          aria-label={t(lang, "assistantTapRobot")}
          className="anim-bot-grow block w-full transition-transform duration-200 active:scale-110"
        >
          <RobotFigure
            key={shownMood}
            src={bigRobotSrc}
            filter={colorFilter || undefined} filterAnim={filterAnim}
            animClass={bigRobotAnim}
            dance={dancing ? dance : null}
            hat={wavePose ? hatArt : null}
            accessory={wavePose ? accArt : null}
            effect={fxArt}
            shadow={BOT_SHADOW}
            className="w-full"
            imgClassName="pop-in h-auto w-full"
          />
        </button>
        {toolsMenu && (
          <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="menu"
            aria-label={t(lang, "assistantTools")}
            className="anim-chat-panel absolute inset-0 flex flex-col justify-center gap-2 rounded-[1.75rem] border border-line p-2.5 shadow-2xl"
            style={{ background: "var(--surface)" }}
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
              onClick={() => { setToolsMenu(false); toggleMic(); }}
              className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-line bg-bg px-3 text-start text-sm font-bold text-ink transition active:scale-[0.98]"
            >
              <Mic className="h-5 w-5 shrink-0 text-accent" />
              <span className="min-w-0 leading-snug">{t(lang, "assistantMicLabel")}</span>
            </button>
          </div>
        )}
      </div>
    </div>
    {studioOpen && (
      <RobotStudio lang={lang} token={token} user={user} onClose={() => setStudioOpen(false)} />
    )}
    </>
  );
}
